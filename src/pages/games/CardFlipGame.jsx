import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { getWordsForLevel, shuffleArray } from "../../lib/gameData";
import { loadGameContent } from "../../lib/gameContentLoader";
import { gameLevelFromParam } from "../../lib/levelFilter";
import GameStageShell, { GameFeedbackBanner } from "../../components/games/GameStageShell";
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
  const answersRef = useRef([]);

  const generateCards = useCallback(async () => {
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
        : shuffleArray(getWordsForLevel(gameLevel)).slice(0, PAIRS);
    }
    const cardPairs = words.flatMap(w => [
      { id: `en-${w.en}`, content: w.en, type: "en", pairKey: w.en },
      { id: `ko-${w.en}`, content: w.ko, type: "ko", pairKey: w.en },
    ]);
    setCards(shuffleArray(cardPairs));
  }, [gameLevel, category, grade, testDataMode, testPrivateMode, testLevel, isTextbookMode, textbookId, tbLevel]);

  useEffect(() => { generateCards(); }, [generateCards]);

  useEffect(() => {
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "card_flip");
    answersRef.current = [];
    if (user && !isTestMode) {
      startGameSession({ userId: user.id, gameType: "card_flip", sessionId: sessionIdRef.current, userName: user?.full_name || "", team: isTeamMode ? "team" : "solo", roomId });
    }
  }, [user?.id, isTestMode]);

  // 시험 모드 타이머 (전체 게임 시간)
  useEffect(() => {
    if (!isExamMode || isComplete || cards.length === 0) return;

    questionStartTime.current = Date.now();

    timerRef.current = setInterval(() => {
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
    saveScore();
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
          const responseTime = (Date.now() - questionStartTime.current) / 1000;
          setResponseTimes([responseTime]);
          setTimeout(() => {
            setIsComplete(true);
            saveFirebaseResult(scoreRef.current);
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

  const saveScore = async () => {
    if (!user) return;
    if (isTestMode) return;
    const totalTime = responseTimes.reduce((sum, t) => sum + t, 0);
    const avgResponseTime = responseTimes.length > 0
      ? Math.round(responseTimes.reduce((sum, t) => sum + t, 0) / responseTimes.length)
      : 0;
    await saveGameResult({
      userId: user.id, gameType: "card_flip", score,
      correctCount: correct, totalCount: PAIRS,
      wrongWords, timeSpentSeconds: totalTime,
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
      testId="cardflip-stage"
      narrow
    >
      <div className="gopt-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))" }}>
        {cards.map((card, idx) => {
          const isFlipped = flipped.includes(idx);
          const isMatched = matched.has(card.pairKey);
          const isMismatched = mismatched.includes(idx);
          return (
            <motion.button
              type="button"
              key={card.id}
              onClick={() => handleFlip(idx)}
              animate={isMatched ? { scale: 0.94, opacity: 0.55 } : {}}
              style={{
                aspectRatio: "1 / 1",
                borderRadius: 18,
                display: "flex", alignItems: "center", justifyContent: "center",
                textAlign: "center", padding: 8,
                fontFamily: "inherit",
                fontWeight: 800,
                fontSize: card.type === "en" ? 19 : 17,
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
