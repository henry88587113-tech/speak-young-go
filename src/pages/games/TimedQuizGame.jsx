import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { getWordsForLevel, getWordsForGrade, shuffleArray } from "../../lib/gameData";
import { loadGameContent } from "../../lib/gameContentLoader";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import GameStageShell, { GameOptionButton, GameQuestionCard, GameFeedbackBanner } from "../../components/games/GameStageShell";
import { useGameTutorial } from "@/hooks/useGameTutorial";
import GameComplete from "../../components/games/GameComplete";
import { motion, AnimatePresence } from "framer-motion";
import { ref, set } from "firebase/database";
import { db } from "@/lib/firebase";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { loadTestDrafts, loadPrivateGameContent } from "../../lib/adminTestLoader";
import { loadTextbookGameContent } from "../../lib/textbookLoader";
import { useI18n } from "@/lib/i18n";
import { gameLevelFromParam } from "@/lib/levelFilter";
import { splitQuizPrompt } from "@/lib/koreanQuizPrompt";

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
  const gameLevel = gameLevelFromParam(searchParams.get("level"), user?.level || 1);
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
  // 🎮 인터랙티브 튜토리얼 — 첫 문제가 뜰 때 처음 1번 자동 표시 · [?] 다시보기
  const tutorial = useGameTutorial("timed_quiz", {
    ready: !noContent && !isComplete && questions.length > 0,
    liveMatch: Boolean(roomId) || isTeamMode || isSoloMode, // 🎮 실시간 대결방은 자동 팝업 OFF · [?] 수동만
  });

  const generate = useCallback(async () => {
    let words;
    if (isTextbookMode) {
      const tbContents = await loadTextbookGameContent('timed-quiz', textbookId, tbLevel, TOTAL);
      if (tbContents.length === 0) { setNoContent(true); return; }
      words = tbContents.map(c => ({ en: c.answer, ko: c.question, tense: c.tense || '', emoji: getEmoji(c.answer) }));
    } else {
      const dbContents = await loadGameContent({
        gameType: "timed-quiz",
        userLevel: gameLevel,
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
        words = (category === "school" && getWordsForGrade(grade)) || getWordsForLevel(gameLevel);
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
  }, [gameLevel, category, grade, testDataMode, testPrivateMode, testTenseFilter, tenseAwareTest, testLevel, isTextbookMode, textbookId, tbLevel]);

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
      // 🎮 튜토리얼이 열린 동안 제한시간 타이머 일시정지(남은 시간 그대로)
      if (tutorial.isOpenRef.current) return;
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
      prompt: questions[current].word.ko,
      choices: questions[current].options.map(o => o.en),
      wordObj: questions[current].word,
      explanation: t("g.exp.means", { en: questions[current].word.en, ko: questions[current].word.ko }),
      example: `I like ${questions[current].word.en}.`
    }]);
    setTimeout(() => advance(), 800);
  };

  const advance = () => {
    if (current + 1 >= (questions.length || TOTAL)) {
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
        prompt: questions[current].word.ko,
        choices: questions[current].options.map(o => o.en),
        wordObj: questions[current].word,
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
    setSelected(null); setTimeLeft(TIME_LIMIT); setIsComplete(false); setWrongWords([]); generate();
    scoreRef.current = 0; correctRef.current = 0; answersRef.current = [];
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "timed_quiz");
  };

  // [틀린 문제만 다시 풀기] — 방금 틀린 단어·같은 보기로 바로 재도전
  const restartWrongOnly = () => {
    if (wrongWords.length === 0) return;
    const qs = wrongWords.map((ww) => {
      const w = ww.wordObj || { en: ww.correct, ko: ww.ko || "", emoji: ww.emoji || getEmoji(ww.correct) };
      const lives = Array.isArray(ww.choices) && ww.choices.length >= 2
        ? ww.choices
        : [w.en, ...wrongWords.map(x => x.correct).filter(x => x !== w.en)];
      const uniq = Array.from(new Set(lives.filter(Boolean)));
      while (uniq.length < 2) uniq.push(`${w.en} `);
      const opts = shuffleArray(uniq.slice(0, 4)).map((en) => (en === w.en ? w : { en, ko: "", emoji: "📚" }));
      return { word: w, options: opts };
    });
    setQuestions(qs);
    setCurrent(0); setScore(0); setCorrect(0); setIncorrect(0); setCombo(0);
    setSelected(null); setTimeLeft(TIME_LIMIT); setIsComplete(false); setWrongWords([]);
    scoreRef.current = 0; correctRef.current = 0; answersRef.current = [];
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "timed_quiz");
  };

  if (noContent) return <NoContentMessage gameName="시간제한 퀴즈" levelInfo={(testLevel || tbLevel) ? t("gc2.levelEmpty", { lv: testLevel || tbLevel, game: t("game.timed_quiz.name") }) : (isTextbookMode ? t("gc2.levelEmptyTextbook", { lv: testLevel || tbLevel || "", game: t("game.timed_quiz.name") }) : undefined)} />;

  if (isComplete) return <GameComplete score={score} correct={correct} total={questions.length || TOTAL} wrongWords={wrongWords} gameType="timed-quiz" onRestart={restart} onRestartWrongOnly={restartWrongOnly} />;
  if (!questions.length) return null;

  const q = questions[current];
  /* 2026-12-24 테스터 제보 #4 — `delete — 과거형을(를) 고르세요` 를
     핵심 단어(delete)와 한국어 지시문(과거형을 고르세요)으로 나눠 보여 준다.
     (대시가 없는 보통 문제는 null → 예전처럼 통째로 큰 글씨) */
  const promptParts = splitQuizPrompt(q.word.ko);
  const timerPct = Math.max(0, Math.min(100, (timeLeft / TIME_LIMIT) * 100));
  const totalNow = questions.length || TOTAL;
  const isCorrectSel = selected && selected !== "__timeout__" && selected === q.word.en;
  const chosenLabel = selected && selected !== "__timeout__" ? selected : null;
  const feedbackNode = selected ? (
    selected === "__timeout__" ? (
      <GameFeedbackBanner type="danger" title={`시간 초과! 정답은 "${q.word.en}"`} desc={`${q.word.ko} = ${q.word.en}`} />
    ) : isCorrectSel ? (
      <GameFeedbackBanner type="success" title="정답이에요! 🎉" desc={`${q.word.ko} = ${q.word.en}`} />
    ) : (
      <GameFeedbackBanner type="danger" title={`아쉬워요! 정답은 "${q.word.en}"`} desc={`${q.word.ko} = ${q.word.en}`} />
    )
  ) : null;

  return (
    <GameStageShell
      title="시간제한 퀴즈" emoji="⏰" score={score} combo={combo}
      subtitle="뜻에 맞는 영어 단어를 고르세요"
      current={current + 1} total={totalNow}
      correctCount={correct} incorrectCount={incorrect}
      timer={timeLeft} isExamMode={true}
      feedback={feedbackNode}
      gameType="timed-quiz"
      testId="timedquiz-stage"
      tutorial={tutorial}
      footer={<span style={{ fontSize: 13, fontWeight: 700, color: "var(--g-sub)" }}>⏱ 남은 시간 {timeLeft}초 · 빠를수록 점수가 높아요</span>}
    >
      <div className="gtime-track" aria-hidden="true">
        <div className={`gtime-fill ${timeLeft <= 3 ? "is-low" : ""}`} style={{ width: `${timerPct}%` }} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={current} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }}>
          <GameQuestionCard chip="단어 뜻 → 영어" chips={[{ label: `Q${current + 1} / ${totalNow}`, plain: true }]}>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 46, lineHeight: 1 }}>{q.word.emoji}</div>
              {promptParts ? (
                <div data-testid="timedquiz-prompt" data-tutorial="timedquiz-prompt" data-head-lang={promptParts.headIsEnglish ? "en" : "ko"} data-full-prompt={promptParts.full}>
                  <p className="gq-big quiz-keyword" data-testid="timedquiz-prompt-word">{promptParts.head}</p>
                  <p className="gq-instruction" data-testid="timedquiz-prompt-instruction">{promptParts.instruction}</p>
                </div>
              ) : (
                <p className="gq-big" data-testid="timedquiz-prompt" data-tutorial="timedquiz-prompt">{q.word.ko}</p>
              )}
            </div>
          </GameQuestionCard>
          <div className="gopt-grid" data-tutorial="timedquiz-choices">
            {q.options.map((opt, idx) => {
              let state = "idle";
              if (selected === "__timeout__") {
                state = opt.en === q.word.en ? "correct" : "dim";
              } else if (selected) {
                if (opt.en === q.word.en) state = "correct";
                else if (opt.en === selected) state = "wrong";
                else state = "dim";
              }
              return (
                <GameOptionButton
                  key={opt.en}
                  label={opt.en}
                  index={idx}
                  state={state}
                  showTag={selected && opt.en === q.word.en ? "정답" : selected && opt.en === chosenLabel ? "내가 고른 답" : undefined}
                  onClick={() => handleSelect(opt)}
                  disabled={!!selected}
                  testId={`timedquiz-option-${idx}`}
                />
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </GameStageShell>
  );
}
