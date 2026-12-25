import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { getWordsForLevel, getWordsForGrade, shuffleArray } from "../../lib/gameData";
import { loadGameContent } from "../../lib/gameContentLoader";
import { gameLevelFromParam } from "../../lib/levelFilter";
import GameStageShell, { GameFeedbackBanner } from "../../components/games/GameStageShell";
import { useGameTutorial } from "@/hooks/useGameTutorial";
import GameComplete from "../../components/games/GameComplete";
import { motion } from "framer-motion";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import { ref, set } from "firebase/database";
import { db } from "@/lib/firebase";
import { loadTestDrafts, loadPrivateGameContent } from "../../lib/adminTestLoader";
import { loadTextbookGameContent } from "../../lib/textbookLoader";
import { useI18n } from "@/lib/i18n";
import { studyKeyOf, readStudyResume, writeStudyResume, clearStudyResume, useClearStudyOnLeave } from "@/lib/studyResume";

const PAIRS = 6;
const EXAM_TIME_LIMIT = 15;

export default function CardFlipGame() {
  const { t } = useI18n();
  const { user } = useOutletContext();
  const [searchParams] = useSearchParams();
  const mode = searchParams.get('mode') || 'study';
  const isExamMode = mode === 'exam';
  const isTeamMode = mode === 'team';
  const isSoloMode = mode === 'solo';
  const isStudyMode = mode === 'study';
  const roomId = searchParams.get("room") || "";
  const myId = user?.id || "";
  const category = searchParams.get("category") || "english";
  const grade = searchParams.get("grade") || "";
  // 주소의 난이도(?level=)를 우선 쓴다 — 없으면 학습자 레벨.
  const gameLevel = gameLevelFromParam(searchParams.get("level"), user?.level || 1);
  const isAdmin = user?.role === 'admin';
  const testDataMode = isAdmin && searchParams.get('test_data') === '1';
  const testPrivateMode = isAdmin && searchParams.get('test_private') === '1';
  const testLevel = isAdmin ? (parseInt(searchParams.get('test_level')) || null) : null;
  const textbookId = searchParams.get('textbook') || '';
  const tbLevel = textbookId ? (parseInt(searchParams.get('tb_level')) || null) : null;
  const isTextbookMode = !!textbookId;
  const isTestMode = testDataMode || testPrivateMode;
  const gameStartTimeRef = useRef(Date.now());
  const scoreRef = useRef(0);
  // 학습(study) 모드 — 새로고침(F5) 이어하기
  const studyKey = isStudyMode ? studyKeyOf(["card-flip", user?.id || "guest", gameLevel, category, grade || "-"]) : "";
  const resumeRef = useRef(undefined);
  if (resumeRef.current === undefined) resumeRef.current = studyKey ? readStudyResume(studyKey) : null;
  const resumePendingRef = useRef(Boolean(resumeRef.current?.cards?.length));
  useClearStudyOnLeave(studyKey, isStudyMode);

  const [cards, setCards] = useState([]);
  const [flipped, setFlipped] = useState([]);
  const [matched, setMatched] = useState(new Set());
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [incorrect, setIncorrect] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [timer, setTimer] = useState(EXAM_TIME_LIMIT);
  const [responseTimes, setResponseTimes] = useState([]);
  const [wrongWords, setWrongWords] = useState([]);
  const [noContent, setNoContent] = useState(false);
  const [mismatched, setMismatched] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const timerRef = useRef(null);
  const questionStartTime = useRef(null);
  const sessionIdRef = useRef("");
  // 🎮 인터랙티브 튜토리얼 — 카드판이 펼쳐졌을 때 처음 1번 자동 표시 · [?] 다시보기
  const tutorial = useGameTutorial("card_flip", {
    ready: !isComplete && cards.length > 0,
    liveMatch: Boolean(roomId) || isTeamMode || isSoloMode, // 🎮 실시간 대결방은 자동 팝업 OFF · [?] 수동만
  });
  const answersRef = useRef([]);

  const generateCards = useCallback(async () => {
    // 새로고침(F5)으로 돌아온 판 — 저장된 카드·짝·점수로 이어 간다.
    if (resumePendingRef.current && Array.isArray(resumeRef.current?.cards) && resumeRef.current.cards.length) {
      const saved = resumeRef.current;
      resumePendingRef.current = false;
      setCards(saved.cards);
      setMatched(new Set(Array.isArray(saved.matched) ? saved.matched : []));
      scoreRef.current = Number(saved.score) || 0;
      setScore(scoreRef.current);
      setCorrect(Number(saved.correct) || 0);
      setIncorrect(Number(saved.incorrect) || 0);
      setAttempts(Number(saved.attempts) || 0);
      setWrongWords(Array.isArray(saved.wrongWords) ? saved.wrongWords : []);
      setFlipped([]); setMismatched([]); setFeedback(null);
      setIsComplete(false); setTimer(EXAM_TIME_LIMIT);
      return;
    }
    let words;
    if (isTextbookMode) {
      const tbContents = await loadTextbookGameContent('card-flip', textbookId, tbLevel, PAIRS);
      if (tbContents.length === 0) { setNoContent(true); return; }
      words = tbContents.map(c => ({ en: c.answer, ko: c.question }));
    } else if (testPrivateMode) {
      const privateContents = await loadPrivateGameContent('card-flip', PAIRS, null, testLevel);
      if (privateContents.length === 0) { setNoContent(true); return; }
      words = privateContents.map(c => ({ en: c.answer, ko: c.question }));
    } else if (testDataMode) {
      const drafts = await loadTestDrafts('card-flip', PAIRS, null, testLevel);
      if (drafts.length === 0) { setNoContent(true); return; }
      words = drafts.map(d => ({ en: d.answer, ko: d.question }));
    } else {
      const dbContents = await loadGameContent({
        gameType: "card-flip",
        userLevel: gameLevel,
        category, grade,
        minCount: PAIRS,
      });
      if (!dbContents && isPdfOnlyMode()) { setNoContent(true); return; }
      words = dbContents
        ? dbContents.slice(0, PAIRS).map(c => ({ en: c.answer, ko: c.question }))
        : shuffleArray((category === "school" && getWordsForGrade(grade)) || getWordsForLevel(gameLevel)).slice(0, PAIRS);
    }
    const cardPairs = words.flatMap(w => [
      { id: `en-${w.en}`, content: w.en, type: "en", pairKey: w.en },
      { id: `ko-${w.en}`, content: w.ko, type: "ko", pairKey: w.en },
    ]);
    setCards(shuffleArray(cardPairs));
  }, [gameLevel, category, grade, testDataMode, testPrivateMode, testLevel, isTextbookMode, textbookId, tbLevel]);

  useEffect(() => { generateCards(); }, [generateCards]);

  // 학습 모드 — 진행 저장/완료 시 삭제
  useEffect(() => {
    if (!studyKey || !isStudyMode) return;
    if (!cards.length) return;
    if (isComplete) { clearStudyResume(studyKey); return; }
    writeStudyResume(studyKey, { cards, matched: [...matched], score, correct, incorrect, attempts, wrongWords });
  }, [studyKey, isStudyMode, cards, matched, score, correct, incorrect, attempts, wrongWords, isComplete]);

  useEffect(() => {
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "card_flip");
    answersRef.current = [];
    if (user && !isTestMode) {
      startGameSession({ userId: user.id, gameType: "card_flip", sessionId: sessionIdRef.current, userName: user?.full_name || "", team: isTeamMode ? "team" : "solo", roomId });
    }
  }, [user?.id, isTestMode]);

  // 모든 모드에서 카드가 새로 깔릴 때 응답 시간의 기준 시각을 잡는다.
  // (예전에는 시험 모드에서만 잡아서, 학습 모드에서는 Date.now() - null 이 응답 시간이 됐다)
  useEffect(() => {
    if (!cards.length || isComplete) return;
    questionStartTime.current = Date.now();
  }, [cards, isComplete]);

  // 시험 모드 타이머 (전체 게임 시간)
  useEffect(() => {
    if (!isExamMode || isComplete || cards.length === 0) return;

    questionStartTime.current = Date.now();

    timerRef.current = setInterval(() => {
      // 🎮 튜토리얼이 열린 동안 시험 모드 타이머 일시정지(남은 시간 그대로)
      if (tutorial.isOpenRef.current) return;
      setTimer(prev => {
        if (prev <= 1) {
          // 시간 초과 - 게임 종료
          handleTimeUp();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isExamMode, isComplete, cards.length]);

  const saveFirebaseResult = (finalScore) => {
    if (isTestMode) return;
    if ((!isTeamMode && !isSoloMode) || !roomId || !myId) return;
    const totalSeconds = Math.round((Date.now() - gameStartTimeRef.current) / 1000);
    set(ref(db, `rooms/${roomId}/players/${myId}/score`), finalScore);
    set(ref(db, `rooms/${roomId}/players/${myId}/time_seconds`), totalSeconds);
  };

  const handleTimeUp = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsComplete(true);
    saveScore(scoreRef.current, correct, responseTimes, wrongWords);
    saveFirebaseResult(scoreRef.current);
  };

  const handleFlip = (idx) => {
    if (flipped.length === 2 || flipped.includes(idx) || matched.has(cards[idx].pairKey)) return;

    const newFlipped = [...flipped, idx];
    setFlipped(newFlipped);

    if (newFlipped.length === 2) {
      setAttempts(a => a + 1);
      const [first, second] = newFlipped;
      if (cards[first].pairKey === cards[second].pairKey && cards[first].type !== cards[second].type) {
        const newMatched = new Set(matched);
        newMatched.add(cards[first].pairKey);
        setMatched(newMatched);
        scoreRef.current += 150;
        setScore(scoreRef.current);
        setCorrect(c => c + 1);
        setFlipped([]);
        setFeedback("correct");
        setTimeout(() => setFeedback(null), 1000);

        if (newMatched.size === PAIRS) {
          if (timerRef.current) clearInterval(timerRef.current);
          const responseTime = (Date.now() - (questionStartTime.current || Date.now())) / 1000;
          setResponseTimes([responseTime]);
          setTimeout(() => {
            setIsComplete(true);
            saveFirebaseResult(scoreRef.current);
            // 모든 짝을 맞춰 끝났을 때도 학습 결과를 저장한다(예전에는 시험 모드 시간초과에서만 저장했다).
            saveScore(scoreRef.current, correct + 1, [responseTime], wrongWords);
          }, 500);
        }
      } else {
        setIncorrect(ic => ic + 1);
        setMismatched([first, second]);
        setFeedback("wrong");
        // 오답노트 저장
        const word = cards[first];
        const matchedWord = cards.find(c => c.pairKey === cards[first].pairKey && c.type !== cards[first].type);
        if (word && matchedWord) {
          setWrongWords(prev => [...prev, {
            word: word.type === "en" ? word.content : matchedWord.content,
            ko: word.type === "ko" ? word.content : matchedWord.content,
            emoji: "🃏",
            prompt: `카드 짝 맞추기 — "${word.type === "ko" ? word.content : matchedWord.content}"`,
            userAnswer: `${word.content} + ${matchedWord.content}`,
            correct: `${word.type === "en" ? word.content : matchedWord.content} + ${word.type === "ko" ? word.content : matchedWord.content}`,
            explanation: t("gc2.matchPair"),
            example: `I know this word!`
          }]);
        }
        // 오답이면 1 초 후 카드 뒤집고 다음 문제 준비
        setTimeout(() => {
          setFlipped([]);
          setMismatched([]);
          setFeedback(null);
        }, 1000);
      }
    }
  };

  const saveScore = async (finalScore = score, finalCorrect = correct, finalTimes = responseTimes, finalWrongWords = wrongWords) => {
    if (!user) return;
    if (isTestMode) return;
    const totalTime = finalTimes.reduce((sum, t) => sum + t, 0);
    const avgResponseTime = finalTimes.length > 0
      ? Math.round(totalTime / finalTimes.length)
      : 0;
    await saveGameResult({
      userId: user.id, gameType: "card_flip", score: finalScore,
      correctCount: finalCorrect, totalCount: PAIRS,
      wrongWords: finalWrongWords, timeSpentSeconds: totalTime,
      isExam: isExamMode, avgResponseTime,
      sessionId: sessionIdRef.current, answers: answersRef.current,
    });
  };

  const calculateGrade = (score) => {
    const maxScore = PAIRS * 150;
    const percentage = (score / maxScore) * 100;
    if (percentage >= 90) return "A+";
    if (percentage >= 80) return "A";
    if (percentage >= 70) return "B";
    if (percentage >= 60) return "C";
    return "D";
  };

  const restart = () => {
    if (studyKey) clearStudyResume(studyKey);
    resumePendingRef.current = false;
    setFlipped([]);
    setMatched(new Set());
    setScore(0);
    setCorrect(0);
    setIncorrect(0);
    setAttempts(0);
    setIsComplete(false);
    setTimer(EXAM_TIME_LIMIT);
    setResponseTimes([]);
    setWrongWords([]);
    setMismatched([]);
    setFeedback(null);
    if (timerRef.current) clearInterval(timerRef.current);
    generateCards();
  };

  const restartWrongOnly = () => {
    if (wrongWords.length === 0) return;
    if (studyKey) clearStudyResume(studyKey);
    resumePendingRef.current = false;
    setFlipped([]);
    setMatched(new Set());
    setScore(0);
    setCorrect(0);
    setIncorrect(0);
    setAttempts(0);
    setIsComplete(false);
    setTimer(EXAM_TIME_LIMIT);
    setResponseTimes([]);
    // 오답 단어만 사용
    const wrongWordList = wrongWords.map(ww => ww.word);
    generateCards();
    setWrongWords([]);
  };

  if (noContent) return <NoContentMessage gameName="카드 뒤집기" levelInfo={(testLevel || tbLevel) ? t("gc2.levelEmpty", { lv: testLevel || tbLevel, game: t("game.card_flip.name") }) : (isTextbookMode ? t("gc2.levelEmptyTextbook", { lv: testLevel || tbLevel || "", game: t("game.card_flip.name") }) : undefined)} />;

  if (isComplete) return <GameComplete score={score} correct={correct} total={PAIRS} wrongWords={wrongWords} gameType="card_flip" onRestart={restart} onRestartWrongOnly={restartWrongOnly} />;

  const feedbackNode = feedback ? (
    <GameFeedbackBanner
      type={feedback === "correct" ? "success" : "danger"}
      title={feedback === "correct" ? t("gc2.cardCorrect") : t("gc2.cardWrong")}
    />
  ) : null;

  return (
    <GameStageShell
      title="카드 뒤집기" emoji="🃏" score={score}
      subtitle="영어 카드와 한국어 카드의 짝을 맞추세요"
      current={matched.size} total={PAIRS}
      correctCount={correct} incorrectCount={incorrect}
      timer={isExamMode ? timer : undefined} isExamMode={isExamMode}
      feedback={feedbackNode}
      gameType="card-flip"
      testId="cardflip-stage"
      tutorial={tutorial}
      narrow
    >
      <div className="gopt-grid cardflip-grid" data-tutorial="cf-grid">
        {cards.map((card, idx) => {
          const isFlipped = flipped.includes(idx);
          const isMatched = matched.has(card.pairKey);
          const isMismatched = mismatched.includes(idx);
          return (
            <motion.button
              type="button"
              key={card.id}
              onClick={() => handleFlip(idx)}
              data-tutorial={idx === 0 ? "cf-card" : undefined}
              animate={isMatched ? { scale: 0.94, opacity: 0.55 } : {}}
              style={{
                aspectRatio: "1 / 1",
                borderRadius: 18,
                display: "flex", alignItems: "center", justifyContent: "center",
                textAlign: "center", padding: 8,
                fontFamily: "inherit",
                fontWeight: 800,
                fontSize: card.type === "en" ? "clamp(13px, 4vw, 19px)" : "clamp(12px, 3.6vw, 17px)",
                cursor: isMatched ? "default" : "pointer",
                border: "2px solid " + (
                  isMatched ? "var(--g-success-border)"
                    : isMismatched ? "var(--g-danger)"
                      : isFlipped ? "var(--g-accent)"
                        : "transparent"
                ),
                background: isMatched ? "var(--g-success-soft)"
                  : isMismatched ? "var(--g-danger-soft)"
                    : isFlipped ? "var(--g-panel)"
                      : "var(--g-btn-bg)",
                color: isMatched ? "var(--g-success-text)"
                  : isMismatched ? "var(--g-danger-text)"
                    : isFlipped ? "var(--g-text)"
                      : "#fff",
                boxShadow: isFlipped && !isMatched ? "0 0 0 4px var(--g-ring)" : "none",
              }}
              disabled={isMatched}
            >
              {isFlipped || isMatched ? (
                <span>{card.content}</span>
              ) : (
                <span style={{ fontSize: 28 }}>?</span>
              )}
            </motion.button>
          );
        })}
      </div>
    </GameStageShell>
  );
}
