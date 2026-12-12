import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { getWordsForLevel, shuffleArray } from "../../lib/gameData";
import { loadGameContent } from "../../lib/gameContentLoader";
import GameHeader from "../../components/games/GameHeader";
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
        userLevel: user?.level || 1,
        category, grade,
        minCount: PAIRS,
      });
      if (!dbContents && isPdfOnlyMode()) { setNoContent(true); return; }
      words = dbContents
        ? dbContents.slice(0, PAIRS).map(c => ({ en: c.answer, ko: c.question }))
        : shuffleArray(getWordsForLevel(user?.level || 1)).slice(0, PAIRS);
    }
    const cardPairs = words.flatMap(w => [
      { id: `en-${w.en}`, content: w.en, type: "en", pairKey: w.en },
      { id: `ko-${w.en}`, content: w.ko, type: "ko", pairKey: w.en },
    ]);
    setCards(shuffleArray(cardPairs));
  }, [user?.level, category, grade, testDataMode, testPrivateMode, testLevel, isTextbookMode, textbookId, tbLevel]);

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

  return (
    <div>
      <GameHeader 
        title="카드 뒤집기" 
        emoji="🃏" 
        score={score} 
        combo={0} 
        current={matched.size + 1} 
        total={PAIRS} 
        correctCount={correct} 
        incorrectCount={incorrect}
        timer={isExamMode ? timer : undefined}
        isExamMode={isExamMode}
      />
      <div className="max-w-xl mx-auto px-4 py-8">
        {feedback && (
          <div className={`text-center font-bold text-lg rounded-xl py-2 mb-4 ${
            feedback === "correct" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"
          }`}>
            {feedback === "correct" ? t("gc2.cardCorrect") : t("gc2.cardWrong")}
          </div>
        )}
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {cards.map((card, idx) => {
            const isFlipped = flipped.includes(idx);
            const isMatched = matched.has(card.pairKey);
            const isMismatched = mismatched.includes(idx);

            return (
              <motion.button
                key={card.id}
                onClick={() => handleFlip(idx)}
                animate={isMatched ? { scale: 0.9, opacity: 0.5 } : {}}
                className={`aspect-square rounded-2xl text-center flex items-center justify-center font-bold transition-all duration-300 ${
                  isMatched
                    ? "bg-green-100 border-2 border-green-400 text-green-700"
                    : isMismatched
                    ? "bg-red-50 border-2 border-red-500 text-red-600"
                    : isFlipped
                    ? "bg-white border-2 border-secondary text-primary"
                    : "bg-primary text-white cursor-pointer hover:bg-primary/80"
                }`}
                disabled={isMatched}
              >
                {isFlipped || isMatched ? (
                  <span className={`${card.type === "en" ? "text-base" : "text-sm"}`}>{card.content}</span>
                ) : (
                  <span className="text-2xl">?</span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}