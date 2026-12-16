import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams, useNavigate } from "react-router-dom";
import { FILL_BLANKS, shuffleArray } from "../../lib/gameData";
import { loadGameContent, dbLevelToGameLevel } from "../../lib/gameContentLoader";
import { filterLocalContent, gameLevelFromParam } from "../../lib/levelFilter";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import GameStageShell, { GameOptionButton, GameQuestionCard, GameFeedbackBanner, GameStageButton } from "../../components/games/GameStageShell";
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
  const gameLevel = gameLevelFromParam(searchParams.get("level"), user?.level || 1);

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
    const level = gameLevel;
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
      // 보기 순서도 섞는다 (기본 데이터는 정답이 항상 첫 번째 보기라서)
      setQuestions(shuffleArray(available).slice(0, TOTAL).map(q => ({ ...q, options: shuffleArray(q.options || []) })));
    }
  }, [gameLevel, category, grade]);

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
    if (questions[current]) {
      setWrongWords(prev => [...prev, {
        word: questions[current].answer,
        ko: questions[current].sentence,
        emoji: "📝", userAnswer: t("gc2.timeout") || "시간 초과", correct: questions[current].answer,
        prompt: questions[current].sentence,
        choices: questions[current].options,
        explanation: questions[current].sentence,
        example: `Correct: ${questions[current].sentence.replace(/_{2,}/g, questions[current].answer)}`,
      }]);
    }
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
        prompt: questions[current].sentence,
        choices: questions[current].options,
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
    const wrongQuestions = wrongWords.map(ww => {
      let opts = Array.isArray(ww.choices) && ww.choices.length >= 2
        ? ww.choices
        : [ww.correct, ww.userAnswer, 'wrong1', 'wrong2'];
      opts = Array.from(new Set(opts.filter(Boolean)));
      while (opts.length < 4) opts.push(`보기 ${opts.length + 1}`);
      return { sentence: ww.prompt || ww.explanation, answer: ww.correct, options: shuffleArray(opts.slice(0, 4)), level: 1 };
    });
    setQuestions(wrongQuestions); setWrongWords([]);
  };

  if (noContent) return <NoContentMessage gameName="빈칸 채우기" />;

  if (isComplete) return <GameComplete score={score} correct={correct} total={questions.length} wrongWords={wrongWords} gameType="fill_blank" onRestart={restart} onRestartWrongOnly={restartWrongOnly} />;
  if (!questions.length) return null;

  const q = questions[current];
  const isCorrectSel = selected === q.answer;
  const feedbackNode = selected ? (
    <GameFeedbackBanner
      type={isCorrectSel ? "success" : "danger"}
      title={isCorrectSel ? "정답이에요! 🎉" : `아쉬워요! 정답은 "${q.answer}"`}
      desc={isCorrectSel ? `+${100 + (combo >= 2 ? 50 : 0)}점` : (q.sentence || "").replace(/_{2,}/g, q.answer)}
    />
  ) : null;

  return (
    <GameStageShell
      title="빈칸 채우기" emoji="📝" score={score} combo={combo}
      subtitle="빈칸에 알맞은 표현을 고르세요"
      current={current + 1} total={questions.length}
      correctCount={correct} incorrectCount={incorrect}
      timer={isExamMode ? timer : undefined} isExamMode={isExamMode}
      teamMode={isTeamMode}
      feedback={feedbackNode}
      testId="fillblank-stage"
      footer={isTeamMode ? (
        <GameStageButton variant="danger" onClick={handleTeamLeave}>{t("gc2.leaveTeam")}</GameStageButton>
      ) : (
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--g-sub)" }}>
          {isExamMode ? "제한 시간 안에 정답을 고르세요" : "2×2 보기 중 정답 하나를 고르세요"}
        </span>
      )}
    >
      {isTeamMode && opponentLeft && (
        <GameFeedbackBanner type="danger" title={t("gc2.opponentLeft")} />
      )}
      <AnimatePresence mode="wait">
        <motion.div key={current} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}>
          <GameQuestionCard
            chip="빈칸 채우기"
            chips={[{ label: `Q${current + 1} / ${questions.length}`, plain: true }]}
          >
            <p className="gq-prompt" data-testid="fillblank-prompt">{q.sentence}</p>
          </GameQuestionCard>
          <div className="gopt-grid">
            {q.options.map((opt, idx) => {
              let state = "idle";
              if (selected) {
                if (opt === q.answer) state = "correct";
                else if (opt === selected) state = "wrong";
                else state = "dim";
              }
              return (
                <GameOptionButton
                  key={opt}
                  label={opt}
                  index={idx}
                  state={state}
                  showTag={selected && opt === q.answer ? "정답" : selected && opt === selected ? "내가 고른 답" : undefined}
                  onClick={() => handleSelect(opt)}
                  disabled={!!selected}
                  testId={`fillblank-option-${idx}`}
                />
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </GameStageShell>
  );
}
