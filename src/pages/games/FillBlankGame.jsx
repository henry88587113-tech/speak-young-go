import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams, useNavigate } from "react-router-dom";
import { FILL_BLANKS, shuffleArray } from "../../lib/gameData";
import { loadGameContent, dbLevelToGameLevel } from "../../lib/gameContentLoader";
import { filterLocalContent } from "../../lib/levelFilter";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import GameHeader from "../../components/games/GameHeader";
import GameComplete from "../../components/games/GameComplete";
import { motion, AnimatePresence } from "framer-motion";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { ref, set, remove, onValue, off } from "firebase/database";
import { db } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";

const TOTAL = 10;
const EXAM_TIME_LIMIT = 15;

export default function FillBlankGame() {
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

  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);
  const [correct, setCorrect] = useState(0);
  const [incorrect, setIncorrect] = useState(0);
  const [combo, setCombo] = useState(0);
  const [selected, setSelected] = useState(null);
  const [isComplete, setIsComplete] = useState(false);
  const [timer, setTimer] = useState(EXAM_TIME_LIMIT);
  const [responseTimes, setResponseTimes] = useState([]);
  const [wrongWords, setWrongWords] = useState([]);
  const [noContent, setNoContent] = useState(false);
  const [opponentLeft, setOpponentLeft] = useState(false);
  const timerRef = useRef(null);
  const questionStartTime = useRef(null);
  const sessionIdRef = useRef("");
  const answersRef = useRef([]);

  // 팀전/개인전: 내 점수 Firebase 업데이트
  useEffect(() => {
    if ((!isTeamMode && !isSoloMode) || !roomId || !myId) return;
    set(ref(db, `rooms/${roomId}/players/${myId}/score`), scoreRef.current);
  }, [score]);

  const gameStartTimeRef = useRef(Date.now());
  useEffect(() => { gameStartTimeRef.current = Date.now(); }, []);

  useEffect(() => {
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "fill_blank");
    answersRef.current = [];
    if (user) {
      startGameSession({ userId: user.id, gameType: "fill_blank", sessionId: sessionIdRef.current, userName: user?.full_name || "", team: isTeamMode ? "team" : "solo", roomId });
    }
  }, [user?.id]);

  // 팀전: 상대방 나갔는지 감지
  useEffect(() => {
    if (!isTeamMode || !roomId) return;
    const playersRef = ref(db, `rooms/${roomId}/players`);
    onValue(playersRef, (snap) => {
      const data = snap.val();
      if (!data) return;
      if (Object.values(data).length < 2) setOpponentLeft(true);
    });
    return () => off(playersRef);
  }, [roomId, myId]);

  // 팀전: 나가기
  const handleTeamLeave = async () => {
    if (!window.confirm(t("gc2.confirmLeave"))) return;
    try { await remove(ref(db, `rooms/${roomId}/players/${myId}`)); } catch(e) { console.error(e); }
    navigate(-1);
  };

  const generate = useCallback(async () => {
    const level = user?.level || 1;
    const dbContents = await loadGameContent({
      gameType: "fill-blank",
      userLevel: level,
      category, grade,
      minCount: TOTAL,
    });
    if (!dbContents && isPdfOnlyMode()) { setNoContent(true); return; }
    // 4지선다라서 서로 다른 보기 4개가 필요하다. 올린 문제가 4개 미만이면 기본 문제로 진행.
    if (dbContents && dbContents.length >= 4) {
      const allAnswers = dbContents.map(c => c.answer);
      const adapted = dbContents.slice(0, TOTAL).map(c => {
        const distractors = shuffleArray(allAnswers.filter(a => a !== c.answer)).slice(0, 3);
        return {
          question_id: c.question_id || "",
          level: dbLevelToGameLevel(c.level),
          sentence: c.question || "",
          answer: c.answer || "",
          options: shuffleArray([c.answer, ...distractors]),
        };
      });
      setQuestions(adapted);
    } else {
      // 초급에게 고급 문법(현재완료·가정법)이 섞이지 않게 난이도까지 확인해 고른다
      const available = filterLocalContent(FILL_BLANKS, level);
      setQuestions(shuffleArray(available).slice(0, TOTAL));
    }
  }, [user?.level, category, grade]);

  useEffect(() => { generate(); }, [generate]);

  useEffect(() => {
    if (!isExamMode || isComplete || questions.length === 0) return;
    setTimer(EXAM_TIME_LIMIT);
    questionStartTime.current = Date.now();
    timerRef.current = setInterval(() => {
      setTimer(prev => {
        if (prev <= 1) { handleTimeUp(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [current, isExamMode, isComplete]);

  const handleTimeUp = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setCombo(0); setIncorrect(ic => ic + 1);
    const responseTime = EXAM_TIME_LIMIT;
    setResponseTimes(prev => [...prev, responseTime]);
    answersRef.current.push({
      question_id: questions[current]?.question_id || "",
      question_index: current,
      user_answer: "",
      response_time_ms: EXAM_TIME_LIMIT * 1000,
      word: questions[current]?.answer || "",
    });
    setTimeout(() => {
      if (current + 1 >= questions.length) { setIsComplete(true); saveScore(); saveFirebaseResult(); }
      else { setCurrent(c => c + 1); setSelected(null); }
    }, 800);
  };

  const handleSelect = (option) => {
    if (selected) return;
    setSelected(option);
    const responseTime = (Date.now() - questionStartTime.current) / 1000;
    setResponseTimes(prev => [...prev, responseTime]);
    answersRef.current.push({
      question_id: questions[current]?.question_id || "",
      question_index: current,
      user_answer: option,
      response_time_ms: Math.round(responseTime * 1000),
      word: questions[current]?.answer || "",
    });
    const isCorrect = option === questions[current].answer;
    if (isCorrect) {
      const newScore = score + 100 + (combo >= 2 ? 50 : 0);
      scoreRef.current = newScore;
      setScore(newScore);
      setCorrect(c => c + 1);
      setCombo(c => c + 1);
    } else {
      setCombo(0); setIncorrect(ic => ic + 1);
      setWrongWords(prev => [...prev, {
        word: questions[current].answer,
        ko: questions[current].sentence.replace(/_{2,}/g, '___'),
        emoji: "📝", userAnswer: option, correct: questions[current].answer,
        explanation: questions[current].sentence,
        example: `Correct: ${questions[current].sentence.replace(/_{2,}/g, questions[current].answer)}`
      }]);
    }
    if (timerRef.current) clearInterval(timerRef.current);
    setTimeout(() => {
      if (current + 1 >= questions.length) { setIsComplete(true); saveScore(); saveFirebaseResult(); }
      else { setCurrent(c => c + 1); setSelected(null); }
    }, isCorrect ? 800 : 1500);
  };

  const saveFirebaseResult = () => {
    if ((!isTeamMode && !isSoloMode) || !roomId || !myId) return;
    const totalSeconds = Math.round((Date.now() - gameStartTimeRef.current) / 1000);
    set(ref(db, `rooms/${roomId}/players/${myId}/score`), scoreRef.current);
    set(ref(db, `rooms/${roomId}/players/${myId}/time_seconds`), totalSeconds);
  };

  const saveScore = async () => {
    if (!user) return;
    const totalTime = responseTimes.reduce((sum, t) => sum + t, 0);
    const avgResponseTime = responseTimes.length > 0
      ? Math.round(responseTimes.reduce((sum, t) => sum + t, 0) / responseTimes.length) : 0;
    await saveGameResult({
      userId: user.id, gameType: "fill_blank", score,
      correctCount: correct, totalCount: TOTAL,
      wrongWords, timeSpentSeconds: totalTime,
      isExam: isExamMode, avgResponseTime,
      sessionId: sessionIdRef.current, answers: answersRef.current,
    });
  };

  const restart = () => {
    setCurrent(0); setScore(0); scoreRef.current = 0; setCorrect(0); setIncorrect(0); setCombo(0);
    setSelected(null); setIsComplete(false); setTimer(EXAM_TIME_LIMIT);
    setResponseTimes([]); setWrongWords([]);
    if (timerRef.current) clearInterval(timerRef.current);
    generate();
  };

  const restartWrongOnly = () => {
    if (wrongWords.length === 0) return;
    setCurrent(0); setScore(0); scoreRef.current = 0; setCorrect(0); setIncorrect(0); setCombo(0);
    setSelected(null); setIsComplete(false); setTimer(EXAM_TIME_LIMIT); setResponseTimes([]);
    const wrongQuestions = wrongWords.map(ww => ({
      sentence: ww.explanation, answer: ww.correct,
      options: [ww.correct, ww.userAnswer, ...shuffleArray(['wrong1', 'wrong2']).slice(0, 2)],
      level: 1
    }));
    setQuestions(wrongQuestions); setWrongWords([]);
  };

  if (noContent) return <NoContentMessage gameName="빈칸 채우기" />;

  if (isComplete) return <GameComplete score={score} correct={correct} total={questions.length} wrongWords={wrongWords} gameType="fill_blank" onRestart={restart} onRestartWrongOnly={restartWrongOnly} />;
  if (!questions.length) return null;

  const q = questions[current];
  return (
    <div>
      {isTeamMode && opponentLeft && (
        <div style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.4)", borderRadius: "12px", padding: "12px 16px", margin: "12px", textAlign: "center", color: "#EF4444", fontWeight: 700 }}>
          {t("gc2.opponentLeft")}
        </div>
      )}
      <GameHeader
        title="빈칸 채우기" emoji="📝" score={score} combo={combo}
        current={current + 1} total={questions.length}
        correctCount={correct} incorrectCount={incorrect}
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
        <AnimatePresence mode="wait">
          <motion.div key={current} initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} className="text-center">
            <div className="bg-white rounded-2xl p-8 border border-border mb-8 shadow-sm">
              <p className="text-2xl font-bold text-primary">{q.sentence}</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {q.options.map(opt => {
                let cls = "bg-white border-2 border-border hover:border-secondary text-primary";
                if (selected) {
                  if (opt === q.answer) cls = "bg-green-50 border-2 border-green-500 text-green-700";
                  else if (opt === selected) cls = "bg-red-50 border-2 border-red-400 text-red-600";
                }
                return (
                  <button key={opt} onClick={() => handleSelect(opt)} disabled={!!selected}
                    className={`${cls} rounded-2xl p-5 text-lg font-bold transition-all`}>
                    {opt}
                  </button>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}