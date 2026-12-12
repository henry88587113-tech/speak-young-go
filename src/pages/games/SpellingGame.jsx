import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams, useNavigate } from "react-router-dom";
import { getWordsForLevel, shuffleArray } from "../../lib/gameData";
import { loadGameContent } from "../../lib/gameContentLoader";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import GameHeader from "../../components/games/GameHeader";
import GameComplete from "../../components/games/GameComplete";
import { motion } from "framer-motion";
import { saveGameResult } from "../../lib/saveGameResult";
import { ref, set, remove, onValue, off } from "firebase/database";
import { db } from "@/lib/firebase";
import { loadTestDrafts, loadPrivateGameContent } from "../../lib/adminTestLoader";
import { loadTextbookGameContent } from "../../lib/textbookLoader";
import { useI18n } from "@/lib/i18n";

const TOTAL = 10;
const EXAM_TIME_LIMIT = 15;

const EMOJI_MAP = {
  apple:"🍎", banana:"🍌", orange:"🍊", milk:"🥛", water:"💧",
  bread:"🍞", rice:"🍚", egg:"🥚", cat:"🐱", dog:"🐶", bird:"🐦",
  flower:"🌸", tree:"🌳", sun:"☀️", moon:"🌙", star:"⭐", rain:"🌧️",
  snow:"❄️", house:"🏠", book:"📚", pencil:"✏️", phone:"📱", car:"🚗",
  bus:"🚌", train:"🚆", bike:"🚲", school:"🏫", music:"🎵", love:"❤️",
  happy:"😊", sad:"😢", family:"👨‍👩‍👧‍👦", mother:"👩", father:"👨",
  friend:"🤝", teacher:"👩‍🏫", student:"🧑‍🎓", chair:"🪑", door:"🚪",
  bag:"👜", eat:"🍴", drink:"🥤", run:"🏃", walk:"🚶", sleep:"😴",
  read:"📖", write:"✍️", time:"⏰", morning:"🌅", night:"🌃",
};
function getEmoji(word) {
  if (!word) return "📚";
  const lower = word.toLowerCase().trim();
  if (EMOJI_MAP[lower]) return EMOJI_MAP[lower];
  const defaults = ["📚","🎯","✨","🌟","💡","🎪","🎨","🎭"];
  return defaults[lower.charCodeAt(0) % defaults.length];
}

export default function SpellingGame() {
  const { t } = useI18n();
  const { user } = useOutletContext();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const mode = searchParams.get('mode') || 'study';
  const isTeamMode = mode === 'team';
  const isSoloMode = mode === 'solo';
  const roomId = searchParams.get("room") || "";
  const myId   = user?.id || "";
  const isExamMode = mode === 'exam';
  const category = searchParams.get("category") || "english";
  const grade = searchParams.get("grade") || "";
  const isAdmin = user?.role === 'admin';
  const testDataMode = isAdmin && searchParams.get('test_data') === '1';
  const testPrivateMode = isAdmin && searchParams.get('test_private') === '1';
  const testLevel = isAdmin ? (parseInt(searchParams.get('test_level')) || null) : null;
  const textbookId = searchParams.get('textbook') || '';
  const tbLevel = textbookId ? (parseInt(searchParams.get('tb_level')) || null) : null;
  const isTextbookMode = !!textbookId;
  const isTestMode = testDataMode || testPrivateMode;

  const [questions,       setQuestions]       = useState([]);
  const questionsRef                           = useRef([]);
  const currentRef                             = useRef(0);
  const [current,         setCurrent]         = useState(0);
  const [assembled,       setAssembled]       = useState([]);
  const [remaining,       setRemaining]       = useState([]);
  const [displayQuestion, setDisplayQuestion] = useState(null);
  const [score,           setScore]           = useState(0);
  const scoreRef                               = useRef(0);
  const [correct,         setCorrect]         = useState(0);
  const correctRef                             = useRef(0);
  const [incorrect,       setIncorrect]       = useState(0);
  const [combo,           setCombo]           = useState(0);
  const [feedback,        setFeedback]        = useState(null);
  const [isComplete,      setIsComplete]      = useState(false);
  const [timer,           setTimer]           = useState(EXAM_TIME_LIMIT);
  const [wrongAnswers,    setWrongAnswers]    = useState([]);
  const [opponentLeft,    setOpponentLeft]    = useState(false);
  const [noContent,       setNoContent]       = useState(false);
  const isProcessingRef                        = useRef(false);
  const timerRef                               = useRef(null);
  const nextTimerRef                           = useRef(null);
  const gameStartTime                          = useRef(Date.now());

  // 팀전/개인전: 내 점수 Firebase 업데이트
  useEffect(() => {
    if (isTestMode) return;
    if ((!isTeamMode && !isSoloMode) || !roomId || !myId) return;
    set(ref(db, `rooms/${roomId}/players/${myId}/score`), scoreRef.current);
  }, [score, isTestMode]);

  // 팀전: 상대방 나갔는지 감지
  useEffect(() => {
    if (!isTeamMode || !roomId) return;
    const playersRef = ref(db, `rooms/${roomId}/players`);
    onValue(playersRef, (snap) => {
      const data = snap.val();
      if (!data) return;
      const players = Object.values(data);
      if (players.length < 2) setOpponentLeft(true);
    });
    return () => off(playersRef);
  }, [roomId, myId]);

  // 팀전: 나가기
  const handleTeamLeave = async () => {
    if (!window.confirm(t("gc2.confirmLeave"))) return;
    try { await remove(ref(db, `rooms/${roomId}/players/${myId}`)); } catch(e) { console.error(e); }
    navigate(-1);
  };

  const setupQuestion = useCallback((idx, qs) => {
    const wordList = qs || questionsRef.current;
    if (!wordList || !wordList[idx]) return;
    const word    = wordList[idx];
    const letters = shuffleArray(word.en.split("").map((l, i) => ({ letter: l, id: `${idx}-${i}` })));
    setDisplayQuestion(word);
    setAssembled([]);
    setRemaining(letters);
    setFeedback(null);
    isProcessingRef.current = false;
  }, []);

  const generate = useCallback(async () => {
    let words;
    if (isTextbookMode) {
      const tbContents = await loadTextbookGameContent('spelling', textbookId, tbLevel, TOTAL);
      if (tbContents.length === 0) { setNoContent(true); return; }
      words = tbContents.map(c => ({ en: c.answer, ko: c.question, emoji: getEmoji(c.answer), korean_pronunciation: c.korean_pronunciation || "" }));
    } else if (testPrivateMode) {
      const privateContents = await loadPrivateGameContent('spelling', TOTAL, null, testLevel);
      if (privateContents.length === 0) { setNoContent(true); return; }
      words = privateContents.map(c => ({ en: c.answer, ko: c.question, emoji: getEmoji(c.answer), korean_pronunciation: c.korean_pronunciation || "" }));
    } else if (testDataMode) {
      const drafts = await loadTestDrafts('spelling', TOTAL, null, testLevel);
      if (drafts.length === 0) { setNoContent(true); return; }
      words = drafts.map(d => ({ en: d.answer, ko: d.question, emoji: getEmoji(d.answer), korean_pronunciation: d.korean_pronunciation || "" }));
    } else {
      const dbContents = await loadGameContent({
        gameType: "spelling",
        userLevel: user?.level || 1,
        category, grade,
        minCount: TOTAL,
      });
      if (!dbContents && isPdfOnlyMode()) { setNoContent(true); return; }
      words = dbContents
        ? dbContents.slice(0, TOTAL).map(c => ({ en: c.answer, ko: c.question, emoji: getEmoji(c.answer), korean_pronunciation: c.korean_pronunciation || "" }))
        : shuffleArray(getWordsForLevel(user?.level || 1)).slice(0, TOTAL);
    }
    questionsRef.current  = words;
    currentRef.current    = 0;
    scoreRef.current      = 0;
    correctRef.current    = 0;
    gameStartTime.current = Date.now();
    setQuestions(words); setCurrent(0); setScore(0); setCorrect(0);
    setIncorrect(0); setCombo(0); setFeedback(null); setIsComplete(false);
    setWrongAnswers([]);
    isProcessingRef.current = false;
    setupQuestion(0, words);
  }, [user?.level, setupQuestion, category, grade, testDataMode, testPrivateMode, testLevel, isTextbookMode, textbookId, tbLevel]);

  useEffect(() => { generate(); }, [generate]);

  useEffect(() => {
    if (!isExamMode || isComplete || questionsRef.current.length === 0) return;
    if (timerRef.current) clearInterval(timerRef.current);
    setTimer(EXAM_TIME_LIMIT);
    timerRef.current = setInterval(() => {
      setTimer(prev => {
        if (prev <= 1) { clearInterval(timerRef.current); handleTimeUp(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [current, isExamMode, isComplete]);

  const saveFirebaseResult = useCallback(() => {
    if (isTestMode) return;
    if ((!isTeamMode && !isSoloMode) || !roomId || !myId) return;
    const totalSeconds = Math.round((Date.now() - gameStartTime.current) / 1000);
    set(ref(db, `rooms/${roomId}/players/${myId}/score`), scoreRef.current);
    set(ref(db, `rooms/${roomId}/players/${myId}/time_seconds`), totalSeconds);
  }, [isTeamMode, isSoloMode, roomId, myId, isTestMode]);

  const saveResult = useCallback((finalWrongAnswers) => {
    if (isTestMode) return;
    const timeSpentSeconds = Math.round((Date.now() - gameStartTime.current) / 1000);
    saveGameResult({
      userId: user?.id, gameType: "spelling", score: scoreRef.current,
      correctCount: correctRef.current, totalCount: TOTAL,
      wrongWords: finalWrongAnswers.map(w => w.correctAnswer),
      timeSpentSeconds, isExam: isExamMode, level: String(user?.level || 1),
    });
  }, [user, isExamMode, isTestMode]);

  const goToNext = useCallback((currentIdx, currentWrongAnswers) => {
    const nextIdx = currentIdx + 1;
    if (nextIdx >= TOTAL) { setIsComplete(true); saveResult(currentWrongAnswers); saveFirebaseResult(); }
    else { currentRef.current = nextIdx; setCurrent(nextIdx); setTimer(EXAM_TIME_LIMIT); setupQuestion(nextIdx); }
  }, [saveResult, saveFirebaseResult, setupQuestion]);

  const handleTimeUp = useCallback(() => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    if (timerRef.current) clearInterval(timerRef.current);
    const curIdx      = currentRef.current;
    const curQuestion = questionsRef.current[curIdx];
    setIncorrect(ic => ic + 1); setCombo(0); setFeedback("wrong");
    const newWrong = { question: curQuestion, myAnswer: t("gc2.timeout"), correctAnswer: curQuestion?.en || "", reason: t("gc2.timeout") };
    setWrongAnswers(prev => {
      const updated = [...prev, newWrong];
      if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
      nextTimerRef.current = setTimeout(() => goToNext(curIdx, updated), 1000);
      return updated;
    });
  }, [goToNext]);

  const addLetter = useCallback((item) => {
    if (isProcessingRef.current) return;
    setAssembled(prev => {
      const newAssembled = [...prev, item];
      setRemaining(r => r.filter(r2 => r2.id !== item.id));
      const curIdx      = currentRef.current;
      const curQuestion = questionsRef.current[curIdx];
      if (!curQuestion) return newAssembled;
      if (newAssembled.length === curQuestion.en.length) {
        isProcessingRef.current = true;
        if (timerRef.current) clearInterval(timerRef.current);
        const answer    = newAssembled.map(a => a.letter).join("");
        const isCorrect = answer === curQuestion.en;
        if (isCorrect) {
          setFeedback("correct");
          scoreRef.current += 120; setScore(scoreRef.current);
          correctRef.current += 1; setCorrect(correctRef.current);
          setCombo(c => c + 1);
          if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
          nextTimerRef.current = setTimeout(() => {
            setWrongAnswers(wa => { goToNext(curIdx, wa); return wa; });
          }, 800);
        } else {
          setFeedback("wrong"); setCombo(0); setIncorrect(ic => ic + 1);
          const newWrong = { question: curQuestion, myAnswer: answer, correctAnswer: curQuestion.en, reason: t("g.exp.answerIs", { a: curQuestion.en }) };
          setWrongAnswers(prev2 => {
            const updated = [...prev2, newWrong];
            if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
            nextTimerRef.current = setTimeout(() => goToNext(curIdx, updated), 1500);
            return updated;
          });
        }
      }
      return newAssembled;
    });
  }, [goToNext]);

  const removeLetter = useCallback((item) => {
    if (isProcessingRef.current || feedback) return;
    setRemaining(r => [...r, item]);
    setAssembled(a => a.filter(a2 => a2.id !== item.id));
  }, [feedback]);

  const restart = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    generate();
  };

  if (noContent) return <NoContentMessage gameName="스펠링 맞추기" levelInfo={(testLevel || tbLevel) ? t("gc2.levelEmpty", { lv: testLevel || tbLevel, game: t("game.spelling.name") }) : (isTextbookMode ? t("gc2.levelEmptyTextbook", { lv: testLevel || tbLevel || "", game: t("game.spelling.name") }) : undefined)} />;

  if (isComplete) return (
    <GameComplete
      score={scoreRef.current} correct={correctRef.current} total={TOTAL}
      onRestart={restart}
      wrongWords={wrongAnswers.map(w => ({
        word: w.correctAnswer, ko: w.question?.ko || "", emoji: getEmoji(w.correctAnswer),
        userAnswer: w.myAnswer, correct: w.correctAnswer,
        explanation: w.reason || t("g.exp.answerIs", { a: w.correctAnswer }),
        example: `I can spell ${w.correctAnswer}.`,
      }))}
      isExamMode={isExamMode}
    />
  );

  const q = questions[current] || displayQuestion;
  if (!q) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
        <p className="text-muted-foreground">{t("gc2.preparing")}</p>
      </div>
    </div>
  );

  return (
    <div>
      {isTeamMode && opponentLeft && (
        <div style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.4)", borderRadius: "12px", padding: "12px 16px", margin: "12px", textAlign: "center", color: "#EF4444", fontWeight: 700 }}>
          {t("gc2.opponentLeft")}
        </div>
      )}
      <GameHeader
        title="스펠링 조합" emoji="🔡" score={score} combo={combo}
        current={current + 1} total={TOTAL} correctCount={correct} incorrectCount={incorrect}
        timer={isExamMode ? timer : undefined} isExamMode={isExamMode}
      />
      {isTeamMode && (
        <div style={{ maxWidth: "512px", margin: "0 auto", padding: "8px 16px 0" }}>
          <button onClick={handleTeamLeave}
            style={{ background: "rgba(239,68,68,0.1)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "10px", padding: "7px 16px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>
            {t("gc2.leaveTeam")}
          </button>
        </div>
      )}
      <div className="max-w-lg mx-auto px-4 py-10">
        <div key={`q-${current}`} className="text-center">
          <div className="text-6xl mb-2">{q.emoji || getEmoji(q.en)}</div>
          <p className="text-xl font-bold text-primary mb-8">{q.ko}</p>
          {q.korean_pronunciation && (
            <p className="text-base text-primary/60 font-semibold mb-4">🔊 {q.korean_pronunciation}</p>
          )}
          <div className={`min-h-[56px] flex items-center justify-center gap-1 rounded-2xl border-2 p-3 mb-4 transition-all ${
            feedback === "correct" ? "border-green-500 bg-green-50" :
            feedback === "wrong"   ? "border-red-400 bg-red-50"    : "border-border bg-muted/30"
          }`}>
            {assembled.map(item => (
              <motion.button key={item.id} initial={{ scale: 0 }} animate={{ scale: 1 }}
                onClick={() => removeLetter(item)}
                className={`w-10 h-10 rounded-xl font-bold text-lg transition-colors ${
                  feedback === "correct" ? "bg-green-500 text-white" :
                  feedback === "wrong"   ? "bg-red-400 text-white"   : "bg-primary text-white"
                }`}>{item.letter}</motion.button>
            ))}
            {assembled.length === 0 && (
              <span className="text-muted-foreground text-sm">{t("gc2.buildFromLetters")}</span>
            )}
          </div>
          {feedback === "correct" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-green-600 font-bold text-lg mb-4">{t("gc2.correctPraise")}</motion.div>
          )}
          {feedback === "wrong" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-500 font-bold text-lg mb-4">
              ❌ {t("gc2.answerIs", { a: q.en })}
            </motion.div>
          )}
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            {remaining.map(item => (
              <motion.button key={item.id} layout onClick={() => addLetter(item)}
                disabled={isProcessingRef.current}
                className={`w-12 h-12 rounded-xl border-2 font-bold text-lg transition-colors ${
                  isProcessingRef.current
                    ? "bg-gray-100 border-gray-200 text-gray-300 cursor-not-allowed"
                    : "bg-white border-border hover:border-secondary text-primary cursor-pointer"
                }`}>{item.letter}</motion.button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}