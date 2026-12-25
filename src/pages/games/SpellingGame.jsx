import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams, useNavigate } from "react-router-dom";
import { getWordsForLevel, getWordsForGrade, shuffleArray } from "../../lib/gameData";
import { loadGameContent } from "../../lib/gameContentLoader";
import { gameLevelFromParam } from "../../lib/levelFilter";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import GameStageShell, { GameQuestionCard, GameFeedbackBanner, GameStageButton } from "../../components/games/GameStageShell";
import { useGameTutorial } from "@/hooks/useGameTutorial";
import GameComplete from "../../components/games/GameComplete";
import { motion } from "framer-motion";
import { saveGameResult } from "../../lib/saveGameResult";
import { ref, set, remove, onValue, off } from "firebase/database";
import { db } from "@/lib/firebase";
import { loadTestDrafts, loadPrivateGameContent } from "../../lib/adminTestLoader";
import { loadTextbookGameContent } from "../../lib/textbookLoader";
import { useI18n } from "@/lib/i18n";
import { studyKeyOf, readStudyResume, writeStudyResume, clearStudyResume, useClearStudyOnLeave } from "@/lib/studyResume";

const TOTAL = 10;
const EXAM_TIME_LIMIT = 15;

const EMOJI_MAP = {
  apple:"🍎", banana:"🍌", orange:"🍊", milk:"🥛", water:"💧",
  bread:"🍞", rice:"🍚", egg:"🥚", cat:"🐱", dog:"🐶", bird:"🐦",
  flower:"🌸", tree:"🌳", sun:"☀️", moon:"🌙", star:"⭐", rain:"🌧️",
  snow:"❄️", house:"🏠", book:"📚", pencil:"✏️", phone:"📱", car:"🚗",
  bus:"🚌", train:"🚆", bike:"🚲", school:"🏫", music:"🎵", love:"❤️",
  happy:"😊", sad:"😢", family:"👨‍👩‍👧‍👦", mother:"👩", father:"👨",
  friend:"🤝", teacher:"👩‍🏫", student:"🧑‍🎓", chair:"🪑", table:"🪑", door:"🚪",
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
  const gameLevel = gameLevelFromParam(searchParams.get("level"), user?.level || 1);
  const isAdmin = user?.role === 'admin';
  const testDataMode = isAdmin && searchParams.get('test_data') === '1';
  const testPrivateMode = isAdmin && searchParams.get('test_private') === '1';
  const testLevel = isAdmin ? (parseInt(searchParams.get('test_level')) || null) : null;
  const textbookId = searchParams.get('textbook') || '';
  const tbLevel = textbookId ? (parseInt(searchParams.get('tb_level')) || null) : null;
  const isTextbookMode = !!textbookId;
  const isTestMode = testDataMode || testPrivateMode;
  const isStudyMode = mode === 'study';
  // 학습(study) 모드 — 새로고침(F5) 이어하기
  const studyKey = isStudyMode ? studyKeyOf(["spelling", user?.id || "guest", gameLevel, category, grade || "-", textbookId || "-", tbLevel || "-"]) : "";
  const resumeRef = useRef(undefined);
  if (resumeRef.current === undefined) resumeRef.current = studyKey ? readStudyResume(studyKey) : null;
  const resumePendingRef = useRef(Boolean(resumeRef.current?.questions?.length));
  useClearStudyOnLeave(studyKey, isStudyMode);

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
  // 🎮 인터랙티브 튜토리얼 — 첫 문제가 뜰 때 처음 1번 자동 표시 · [?] 다시보기
  const tutorial = useGameTutorial("spelling", {
    ready: !isComplete && questions.length > 0,
    liveMatch: Boolean(roomId) || isTeamMode || isSoloMode, // 🎮 실시간 대결방은 자동 팝업 OFF · [?] 수동만
  });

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
    // 새로고침(F5)으로 돌아온 판 — 저장된 문제·진행도·점수로 이어 간다.
    if (resumePendingRef.current && Array.isArray(resumeRef.current?.questions) && resumeRef.current.questions.length) {
      const saved = resumeRef.current;
      resumePendingRef.current = false;
      const idx = Math.min(Math.max(0, Number(saved.current) || 0), saved.questions.length - 1);
      questionsRef.current = saved.questions;
      currentRef.current = idx;
      scoreRef.current = Number(saved.score) || 0;
      correctRef.current = Number(saved.correct) || 0;
      gameStartTime.current = Date.now();
      setQuestions(saved.questions); setCurrent(idx);
      setScore(scoreRef.current); setCorrect(correctRef.current);
      setIncorrect(Number(saved.incorrect) || 0); setCombo(Number(saved.combo) || 0);
      setFeedback(null); setIsComplete(false);
      setWrongAnswers(Array.isArray(saved.wrongAnswers) ? saved.wrongAnswers : []);
      setTimer(EXAM_TIME_LIMIT);
      isProcessingRef.current = false;
      setupQuestion(idx, saved.questions);
      return;
    }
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
        userLevel: gameLevel,
        category, grade,
        minCount: TOTAL,
      });
      if (!dbContents && isPdfOnlyMode()) { setNoContent(true); return; }
      words = dbContents
        ? dbContents.slice(0, TOTAL).map(c => ({ en: c.answer, ko: c.question, emoji: getEmoji(c.answer), korean_pronunciation: c.korean_pronunciation || "" }))
        : shuffleArray((category === "school" && getWordsForGrade(grade)) || getWordsForLevel(gameLevel)).slice(0, TOTAL);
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
  }, [gameLevel, setupQuestion, category, grade, testDataMode, testPrivateMode, testLevel, isTextbookMode, textbookId, tbLevel]);

  useEffect(() => { generate(); }, [generate]);

  // 학습 모드 — 진행 저장/완료 시 삭제
  useEffect(() => {
    if (!studyKey || !isStudyMode) return;
    if (!questions.length) return;
    if (isComplete) { clearStudyResume(studyKey); return; }
    writeStudyResume(studyKey, { questions, current, score, correct, incorrect, combo, wrongAnswers });
  }, [studyKey, isStudyMode, questions, current, score, correct, incorrect, combo, wrongAnswers, isComplete]);

  useEffect(() => {
    if (!isExamMode || isComplete || questionsRef.current.length === 0) return;
    if (timerRef.current) clearInterval(timerRef.current);
    setTimer(EXAM_TIME_LIMIT);
    timerRef.current = setInterval(() => {
      // 🎮 튜토리얼이 열린 동안 문제 타이머 일시정지(남은 시간 그대로)
      if (tutorial.isOpenRef.current) return;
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
      timeSpentSeconds, isExam: isExamMode, level: String(gameLevel),
    });
  }, [user, isExamMode, isTestMode]);

  const goToNext = useCallback((currentIdx, currentWrongAnswers) => {
    const nextIdx = currentIdx + 1;
    if (nextIdx >= (questionsRef.current.length || TOTAL)) { setIsComplete(true); saveResult(currentWrongAnswers); saveFirebaseResult(); }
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
    if (studyKey) clearStudyResume(studyKey);
    resumePendingRef.current = false;
    if (timerRef.current) clearInterval(timerRef.current);
    if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    generate();
  };

  if (noContent) return <NoContentMessage gameName="스펠링 맞추기" levelInfo={(testLevel || tbLevel) ? t("gc2.levelEmpty", { lv: testLevel || tbLevel, game: t("game.spelling.name") }) : (isTextbookMode ? t("gc2.levelEmptyTextbook", { lv: testLevel || tbLevel || "", game: t("game.spelling.name") }) : undefined)} />;

  const restartWrongOnly = () => {
    if (wrongAnswers.length === 0) return;
    if (studyKey) clearStudyResume(studyKey);
    resumePendingRef.current = false;
    if (timerRef.current) clearInterval(timerRef.current);
    if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    const words = wrongAnswers.map(w => ({
      en: w.correctAnswer,
      ko: w.question?.ko || "",
      emoji: getEmoji(w.correctAnswer),
      korean_pronunciation: w.question?.korean_pronunciation || "",
    }));
    questionsRef.current = words;
    currentRef.current = 0;
    scoreRef.current = 0; correctRef.current = 0;
    gameStartTime.current = Date.now();
    setQuestions(words); setCurrent(0); setScore(0); setCorrect(0);
    setIncorrect(0); setCombo(0); setFeedback(null); setIsComplete(false);
    setWrongAnswers([]); setTimer(EXAM_TIME_LIMIT);
    isProcessingRef.current = false;
    setupQuestion(0, words);
  };

  if (isComplete) return (
    <GameComplete
      score={scoreRef.current} correct={correctRef.current} total={questions.length || TOTAL}
      onRestart={restart}
      onRestartWrongOnly={restartWrongOnly}
      wrongWords={wrongAnswers.map(w => ({
        word: w.correctAnswer, ko: w.question?.ko || "", emoji: getEmoji(w.correctAnswer),
        userAnswer: w.myAnswer, correct: w.correctAnswer,
        prompt: `${w.question?.ko || ""} — ${w.correctAnswer.split("").join(" ")} (${w.correctAnswer.length}글자)`.trim(),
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

  const totalNow = questions.length || TOTAL;
  const feedbackNode = feedback === "correct" ? (
    <GameFeedbackBanner type="success" title={t("gc2.correctPraise")} />
  ) : feedback === "wrong" ? (
    <GameFeedbackBanner type="danger" title={t("gc2.answerIs", { a: q.en })} desc={q.ko} />
  ) : null;

  return (
    <GameStageShell
      title="스펠링 조합" emoji="🔡" score={score} combo={combo}
      subtitle="뜻에 맞는 영어 단어의 철자를 순서대로 조합하세요"
      current={current + 1} total={totalNow}
      correctCount={correct} incorrectCount={incorrect}
      timer={isExamMode ? timer : undefined} isExamMode={isExamMode}
      teamMode={isTeamMode}
      feedback={feedbackNode}
      gameType="spelling"
      testId="spelling-stage"
      tutorial={tutorial}
      footer={isTeamMode ? (
        <GameStageButton variant="danger" onClick={handleTeamLeave}>{t("gc2.leaveTeam")}</GameStageButton>
      ) : (
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--g-sub)" }}>
          글자 타일을 눌러 단어를 조합하세요 · 조합된 글자를 누르면 되돌아갑니다
        </span>
      )}
    >
      {isTeamMode && opponentLeft && <GameFeedbackBanner type="danger" title={t("gc2.opponentLeft")} />}
      <div key={`q-${current}`}>
        <GameQuestionCard
          chip="스펠링"
          chips={[{ label: `Q${current + 1} / ${totalNow}`, plain: true }]}
        >
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 54, lineHeight: 1 }}>{q.emoji || getEmoji(q.en)}</div>
            <p className="gq-prompt" data-testid="spelling-prompt" data-tutorial="spelling-prompt">{q.ko}</p>
            {q.korean_pronunciation && (
              <p className="gq-sub">🔊 {q.korean_pronunciation}</p>
            )}
          </div>
        </GameQuestionCard>

        {/* 조합 영역 */}
        <div
          style={{
            minHeight: 72,
            display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: 8,
            borderRadius: 18,
            border: "2px solid " + (feedback === "correct" ? "var(--g-success)" : feedback === "wrong" ? "var(--g-danger)" : "var(--g-border)"),
            background: feedback === "correct" ? "var(--g-success-soft)" : feedback === "wrong" ? "var(--g-danger-soft)" : "var(--g-panel-2)",
            padding: 12, marginBottom: 16,
            transition: "all .15s ease",
          }}
          data-testid="spelling-assembled"
          data-tutorial="spelling-assembled"
        >
          {assembled.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => removeLetter(item)}
              className={`gchip ${feedback === "correct" ? "is-correct" : feedback === "wrong" ? "is-wrong" : "is-used"}`}
              style={{ minWidth: 48, padding: "0 12px", fontSize: 22 }}
            >
              {item.letter}
            </button>
          ))}
          {assembled.length === 0 && (
            <span style={{ fontSize: 15, fontWeight: 700, color: "var(--g-sub)" }}>{t("gc2.buildFromLetters")}</span>
          )}
        </div>

        {/* 남은 글자 타일 */}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10 }} data-tutorial="spelling-tiles">
          {remaining.map(item => (
            <motion.button
              key={item.id}
              type="button"
              layout
              onClick={() => addLetter(item)}
              disabled={isProcessingRef.current}
              className="gchip"
              style={{ minWidth: 54, height: 54, fontSize: 22, fontWeight: 900, justifyContent: "center" }}
            >
              {item.letter}
            </motion.button>
          ))}
        </div>
      </div>
    </GameStageShell>
  );
}
