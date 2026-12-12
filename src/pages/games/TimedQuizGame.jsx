import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { getWordsForLevel, shuffleArray } from "../../lib/gameData";
import { loadGameContent } from "../../lib/gameContentLoader";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import GameHeader from "../../components/games/GameHeader";
import GameComplete from "../../components/games/GameComplete";
import { motion, AnimatePresence } from "framer-motion";
import { ref, set } from "firebase/database";
import { db } from "@/lib/firebase";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { loadTestDrafts, loadPrivateGameContent } from "../../lib/adminTestLoader";
import { loadTextbookGameContent } from "../../lib/textbookLoader";
import { useI18n } from "@/lib/i18n";

const TOTAL = 10;
const TIME_LIMIT = 10;
// 기능 플래그: 신규 PDF 교재 문제(tense 있음)에만 시제 인식 보기 생성 적용
// false = 기존 동작 유지 (모든 문제가 현재 방식으로 출제)
// true = tense가 있는 문제만 동일 시제 보기 생성, tense 없는 문제는 기존 방식
const TENSE_AWARE_OPTIONS = false;

function getEmoji(word) {
  if (!word) return "📚";
  const defaults = ["📚","🎯","✨","🌟","💡","🎪","🎨","🎭"];
  return defaults[word.toLowerCase().charCodeAt(0) % defaults.length];
}

// 관리자 전용 테스트 데이터 (운영 데이터 영향 없음, test_data=1일 때만 사용)
const TEST_DATA_WITH_TENSE = [
  { en: 'go', ko: '가다', tense: 'present', emoji: '🏃' },
  { en: 'eat', ko: '먹다', tense: 'present', emoji: '🍽️' },
  { en: 'come', ko: '오다', tense: 'present', emoji: '🚶' },
  { en: 'see', ko: '보다', tense: 'present', emoji: '👀' },
  { en: 'run', ko: '달리다', tense: 'present', emoji: '🏃' },
  { en: 'swim', ko: '수영하다', tense: 'present', emoji: '🏊' },
  { en: 'write', ko: '쓰다', tense: 'present', emoji: '✏️' },
  { en: 'play', ko: '놀다', tense: 'present', emoji: '🎮' },
  { en: 'study', ko: '공부하다', tense: 'present', emoji: '📚' },
  { en: 'sleep', ko: '자다', tense: 'present', emoji: '😴' },
  { en: 'drink', ko: '마시다', tense: 'present', emoji: '🥤' },
  { en: 'walk', ko: '걷다', tense: 'present', emoji: '🚶' },
  { en: 'went', ko: '가다', tense: 'past', emoji: '🏃' },
  { en: 'ate', ko: '먹다', tense: 'past', emoji: '🍽️' },
  { en: 'came', ko: '오다', tense: 'past', emoji: '🚶' },
  { en: 'saw', ko: '보다', tense: 'past', emoji: '👀' },
  { en: 'ran', ko: '달리다', tense: 'past', emoji: '🏃' },
  { en: 'swam', ko: '수영하다', tense: 'past', emoji: '🏊' },
  { en: 'wrote', ko: '쓰다', tense: 'past', emoji: '✏️' },
  { en: 'played', ko: '놀다', tense: 'past', emoji: '🎮' },
  { en: 'studied', ko: '공부하다', tense: 'past', emoji: '📚' },
  { en: 'slept', ko: '자다', tense: 'past', emoji: '😴' },
  { en: 'drank', ko: '마시다', tense: 'past', emoji: '🥤' },
  { en: 'walked', ko: '걷다', tense: 'past', emoji: '🚶' },
  { en: 'will go', ko: '가다', tense: 'future', emoji: '🏃' },
  { en: 'will eat', ko: '먹다', tense: 'future', emoji: '🍽️' },
  { en: 'will come', ko: '오다', tense: 'future', emoji: '🚶' },
  { en: 'will see', ko: '보다', tense: 'future', emoji: '👀' },
  { en: 'will run', ko: '달리다', tense: 'future', emoji: '🏃' },
  { en: 'will swim', ko: '수영하다', tense: 'future', emoji: '🏊' },
  { en: 'will write', ko: '쓰다', tense: 'future', emoji: '✏️' },
  { en: 'will play', ko: '놀다', tense: 'future', emoji: '🎮' },
  { en: 'will study', ko: '공부하다', tense: 'future', emoji: '📚' },
  { en: 'will sleep', ko: '자다', tense: 'future', emoji: '😴' },
  { en: 'will drink', ko: '마시다', tense: 'future', emoji: '🥤' },
  { en: 'will walk', ko: '걷다', tense: 'future', emoji: '🚶' },
];

export default function TimedQuizGame() {
  const { t } = useI18n();
  const { user } = useOutletContext();
  const [searchParams] = useSearchParams();
  const mode = searchParams.get('mode') || 'study';
  const isTeamMode = mode === 'team';
  const isSoloMode = mode === 'solo';
  const roomId = searchParams.get("room") || "";
  const myId = user?.id || "";
  const category = searchParams.get("category") || "english";
  const grade = searchParams.get("grade") || "";
  // 관리자 전용 테스트 파라미터 (운영 플래그 TENSE_AWARE_OPTIONS는 false로 유지)
  // 비관리자가 URL 파라미터를 입력해도 테스트 모드 진입 차단
  const isAdmin = user?.role === 'admin';
  const tenseAwareTest = isAdmin && searchParams.get('tense_aware') === '1';
  const testDataMode = isAdmin && searchParams.get('test_data') === '1';
  const testPrivateMode = isAdmin && searchParams.get('test_private') === '1';
  const isTestMode = testDataMode || testPrivateMode;
  const testTenseFilter = isAdmin ? searchParams.get('test_tense') : null; // present|past|future
  const testLevel = isAdmin ? (parseInt(searchParams.get('test_level')) || null) : null;
  const textbookId = searchParams.get('textbook') || '';
  const tbLevel = textbookId ? (parseInt(searchParams.get('tb_level')) || null) : null;
  const isTextbookMode = !!textbookId;
  const gameStartTimeRef = useRef(Date.now());
  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const sessionIdRef = useRef("");
  const answersRef = useRef([]);
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [incorrect, setIncorrect] = useState(0);
  const [combo, setCombo] = useState(0);
  const [selected, setSelected] = useState(null);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT);
  const [isComplete, setIsComplete] = useState(false);
  const [wrongWords, setWrongWords] = useState([]);
  const [noContent, setNoContent] = useState(false);
  const timerRef = useRef(null);

  const generate = useCallback(async () => {
    let words;
    if (isTextbookMode) {
      const tbContents = await loadTextbookGameContent('timed-quiz', textbookId, tbLevel, TOTAL);
      if (tbContents.length === 0) { setNoContent(true); return; }
      words = tbContents.map(c => ({ en: c.answer, ko: c.question, tense: c.tense || '', emoji: getEmoji(c.answer) }));
    } else {
      const dbContents = await loadGameContent({
        gameType: "timed-quiz",
        userLevel: user?.level || 1,
        category, grade,
        minCount: TOTAL,
      });
      if (!dbContents && !testDataMode && isPdfOnlyMode()) { setNoContent(true); return; }
      if (testPrivateMode) {
      const privateContents = await loadPrivateGameContent('timed-quiz', TOTAL, testTenseFilter, testLevel);
      if (privateContents.length === 0) { setNoContent(true); return; }
      words = privateContents.map(c => ({ en: c.answer, ko: c.question, tense: c.tense || '', emoji: getEmoji(c.answer) }));
    } else if (testDataMode) {
      const drafts = await loadTestDrafts('timed-quiz', TOTAL, testTenseFilter, testLevel);
      if (drafts.length === 0) { setNoContent(true); return; }
      words = drafts.map(d => ({ en: d.answer, ko: d.question, tense: d.tense || '', emoji: getEmoji(d.answer) }));
    } else if (dbContents) {
      words = dbContents.slice(0, TOTAL).map(c => ({ en: c.answer, ko: c.question, tense: c.tense || '', emoji: getEmoji(c.answer) }));
      } else {
        words = getWordsForLevel(user?.level || 1);
      }
    }
    const qs = [];
    const used = new Set();
    for (let i = 0; i < TOTAL; i++) {
      if (used.size >= words.length) break; // 가드: 모든 단어 사용 시 종료 (무한 루프 방지)
      let word;
      do { word = words[Math.floor(Math.random() * words.length)]; } while (used.has(word.en));
      used.add(word.en);
      let others;
      if ((TENSE_AWARE_OPTIONS || tenseAwareTest) && word.tense && word.tense !== 'none') {
        // 신규 교재 문제 (tense 있음): 동일 시제 보기만 생성 (다른 시제 fallback 금지)
        // 한국어 뜻 중복 방지: 정답 및 이미 선택된 보기의 한국어 뜻 모두 제외
        const usedKoreans = new Set([word.ko]);
        const sameTensePool = shuffleArray(words.filter(w => w.en !== word.en && w.tense === word.tense));
        others = [];
        for (const w of sameTensePool) {
          if (others.length >= 3) break;
          if (!usedKoreans.has(w.ko)) {
            others.push(w);
            usedKoreans.add(w.ko);
          }
        }
        // 후보 부족 시 다른 시제에서 보충하지 않음 — 해당 문제 출제 보류
        if (others.length < 3) continue;
      } else {
        // 기존 동작 (tense 없는 문제 또는 플래그 OFF)
        others = shuffleArray(words.filter(w => w.en !== word.en)).slice(0, 3);
      }
      qs.push({ word, options: shuffleArray([word, ...others]) });
    }
    setQuestions(qs);
  }, [user?.level, category, grade, testDataMode, testPrivateMode, testTenseFilter, tenseAwareTest, testLevel, isTextbookMode, textbookId, tbLevel]);

  useEffect(() => {
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "timed_quiz");
    answersRef.current = [];
    if (user && !isTestMode) {
      startGameSession({ userId: user.id, gameType: "timed_quiz", sessionId: sessionIdRef.current, userName: user?.full_name || "", team: isTeamMode ? "team" : "solo", roomId });
    }
  }, [user?.id, isTestMode]);

  useEffect(() => { generate(); }, [generate]);

  useEffect(() => {
    if (isComplete || selected || !questions.length) return;
    setTimeLeft(TIME_LIMIT);
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          handleTimeout();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [current, isComplete, questions.length]);

  const handleTimeout = () => {
    setSelected("__timeout__");
    setCombo(0);
    setIncorrect(ic => ic + 1);
    answersRef.current.push({
      question_index: current,
      user_answer: "",
      response_time_ms: TIME_LIMIT * 1000,
      word: questions[current]?.word?.en || "",
    });
    // 오답노트 저장
    setWrongWords(prev => [...prev, {
      word: questions[current].word.en,
      ko: questions[current].word.ko,
      emoji: questions[current].word.emoji,
      userAnswer: t("gc2.timeoutMark"),
      correct: questions[current].word.en,
      explanation: t("g.exp.means", { en: questions[current].word.en, ko: questions[current].word.ko }),
      example: `I like ${questions[current].word.en}.`
    }]);
    setTimeout(() => advance(), 800);
  };

  const advance = () => {
    if (current + 1 >= TOTAL) {
      setIsComplete(true);
      saveScore();
      if ((isTeamMode || isSoloMode) && roomId && myId && !isTestMode) {
        const totalSeconds = Math.round((Date.now() - gameStartTimeRef.current) / 1000);
        set(ref(db, `rooms/${roomId}/players/${myId}/score`), scoreRef.current);
        set(ref(db, `rooms/${roomId}/players/${myId}/time_seconds`), totalSeconds);
      }
    } else {
      setCurrent(c => c + 1);
      setSelected(null);
    }
  };

  const handleSelect = (option) => {
    if (selected) return;
    clearInterval(timerRef.current);
    setSelected(option.en);
    const responseTime = TIME_LIMIT - timeLeft;
    answersRef.current.push({
      question_index: current,
      user_answer: option.en,
      response_time_ms: Math.round(responseTime * 1000),
      word: questions[current]?.word?.en || "",
    });
    const isCorrect = option.en === questions[current].word.en;
    if (isCorrect) {
      const timeBonus = Math.floor(timeLeft * 10);
      const comboBonus = combo >= 2 ? 50 : 0;
      scoreRef.current += 100 + timeBonus + comboBonus;
      correctRef.current += 1;
      setScore(scoreRef.current);
      setCorrect(c => c + 1);
      setCombo(c => c + 1);
    } else {
      setCombo(0);
      setIncorrect(ic => ic + 1);
      setWrongWords(prev => [...prev, {
        word: questions[current].word.en,
        ko: questions[current].word.ko,
        emoji: questions[current].word.emoji,
        userAnswer: option.en,
        correct: questions[current].word.en,
        explanation: t("g.exp.means", { en: questions[current].word.en, ko: questions[current].word.ko }),
        example: `I like ${questions[current].word.en}.`
      }]);
    }
    setTimeout(() => advance(), 800);
  };

  const saveScore = async () => {
    if (!user) return;
    if (isTestMode) return; // 테스트 모드: 실제 학습 기록·랭킹 저장 금지
    const totalTime = Math.round((Date.now() - gameStartTimeRef.current) / 1000);
    await saveGameResult({
      userId: user.id, gameType: "timed_quiz", score: scoreRef.current,
      correctCount: correctRef.current, totalCount: TOTAL,
      wrongWords, timeSpentSeconds: totalTime,
      level: user?.level ? String(user.level) : "",
      sessionId: sessionIdRef.current, answers: answersRef.current,
    });
  };

  const restart = () => {
    setCurrent(0); setScore(0); setCorrect(0); setIncorrect(0); setCombo(0);
    setSelected(null); setTimeLeft(TIME_LIMIT); setIsComplete(false); generate();
    scoreRef.current = 0; correctRef.current = 0; answersRef.current = [];
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "timed_quiz");
  };

  if (noContent) return <NoContentMessage gameName="시간제한 퀴즈" levelInfo={(testLevel || tbLevel) ? t("gc2.levelEmpty", { lv: testLevel || tbLevel, game: t("game.timed_quiz.name") }) : (isTextbookMode ? t("gc2.levelEmptyTextbook", { lv: testLevel || tbLevel || "", game: t("game.timed_quiz.name") }) : undefined)} />;

  if (isComplete) return <GameComplete score={score} correct={correct} total={TOTAL} wrongWords={wrongWords} onRestart={restart} />;
  if (!questions.length) return null;

  const q = questions[current];
  const timerPct = (timeLeft / TIME_LIMIT) * 100;

  return (
    <div>
      <GameHeader title="시간제한 퀴즈" emoji="⏰" score={score} combo={combo} current={current + 1} total={TOTAL} correctCount={correct} incorrectCount={incorrect} />
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-1">
            <span className={`text-2xl font-black ${timeLeft <= 3 ? "text-destructive animate-pulse" : "text-primary"}`}>
              {t("gc2.seconds", { n: timeLeft })}
            </span>
          </div>
          <div className="w-full h-3 bg-muted rounded-full overflow-hidden">
            <motion.div
              className={`h-full rounded-full ${timeLeft <= 3 ? "bg-destructive" : "bg-secondary"}`}
              animate={{ width: `${timerPct}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={current} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
            <div className="text-6xl mb-2">{q.word.emoji}</div>
            <p className="text-xl font-bold text-primary mb-8">{q.word.ko}</p>
            <div className="grid grid-cols-2 gap-4">
              {q.options.map(opt => {
                let cls = "bg-white border-2 border-border hover:border-secondary text-primary";
                if (selected) {
                  if (opt.en === q.word.en) cls = "bg-green-50 border-2 border-green-500 text-green-700";
                  else if (opt.en === selected) cls = "bg-red-50 border-2 border-red-400 text-red-600";
                }
                return (
                  <button key={opt.en} onClick={() => handleSelect(opt)} disabled={!!selected}
                    className={`${cls} rounded-2xl p-5 text-lg font-bold transition-all`}
                  >
                    {opt.en}
                  </button>
                );
              })}
            </div>
            {selected === "__timeout__" && (
              <p className="mt-4 text-destructive font-bold">{t("gc2.timeOver", { a: q.word.en })}</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}