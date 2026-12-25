import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { getWordsForLevel, getWordsForGrade, shuffleArray } from "../../lib/gameData";
import GameStageShell, { GameOptionButton, GameQuestionCard, GameFeedbackBanner } from "../../components/games/GameStageShell";
import { useGameTutorial } from "@/hooks/useGameTutorial";
import GameComplete from "../../components/games/GameComplete";
import { motion, AnimatePresence } from "framer-motion";
import { base44 } from "@/api/base44Client";
import { saveGameResult } from "../../lib/saveGameResult";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import { ref, set } from "firebase/database";
import { db } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import { emojiFor, themeFor } from "@/lib/wordIllustration";
import { prepareQuestions, gameLevelFromParam } from "@/lib/levelFilter";
import { studyKeyOf, readStudyResume, writeStudyResume, clearStudyResume, useClearStudyOnLeave } from "@/lib/studyResume";

const TOTAL_QUESTIONS = 10;
const EXAM_TIME_LIMIT = 15;


function getEmoji(word, ko) {
  return emojiFor(word, ko);
}

// ── DB에서 문제 불러오기 ────────────────────────────────────────────────────
async function loadQuestions(userId, userLevel, category, grade) {
  try {
    const levelMap = {
      1:"beginner", 2:"beginner", 3:"beginner",
      4:"intermediate", 5:"intermediate", 6:"intermediate",
      7:"advanced", 8:"advanced", 9:"advanced", 10:"advanced",
    };
    const dbLevel = levelMap[userLevel] || "beginner";
    const query = category === "school" && grade
      ? { game_type: "image-click", grade, is_active: true }
      : { game_type: "image-click", level: dbLevel, is_active: true, category: category || "english" };

    const dbContents = await base44.entities.GameContent.filter(query);

    if (dbContents.length > 0) {
      // 난이도 정합성 + 같은 단어 중복 출제 방지
      const prepared = prepareQuestions(dbContents, dbLevel, { skipLevelFilter: category === "school" && !!grade });
      const pool   = shuffleArray(prepared);
      const picked = pool.slice(0, Math.min(pool.length, 30));
      return { words: picked.map(c => ({
        en:                   c.answer,
        ko:                   c.question,
        emoji:                getEmoji(c.answer, c.question),
        hint:                 c.hint                || "",
        korean_pronunciation: c.korean_pronunciation || "",
        image_url:            c.image_url           || "",
        fromDB:               true,
      })), fromDB: true };
    }
  } catch (e) {
    console.warn("DB 로드 실패, 기존 데이터 사용:", e);
  }
  if (isPdfOnlyMode()) return null;
  // 학교교재 모드에서는 학년 단어장(초등3~4·초등5~6 등)을 먼저 쓴다.
  const gradeWords = category === "school" ? getWordsForGrade(grade) : null;
  const words = (gradeWords || getWordsForLevel(userLevel || 1)).map(w => ({
    ...w, emoji: w.emoji || getEmoji(w.en), fromDB: false,
  }));
  return { words, fromDB: false };
}

function buildQuestions(words) {
  const qs   = [];
  const used = new Set();
  const pool = shuffleArray([...words]);
  for (let i = 0; i < Math.min(TOTAL_QUESTIONS, pool.length); i++) {
    const word = pool[i];
    if (used.has(word.en)) continue;
    used.add(word.en);
    const others  = shuffleArray(words.filter(w => w.en !== word.en)).slice(0, 3);
    const options = shuffleArray([word, ...others]);
    qs.push({ word, options });
  }
  return qs;
}

// ── 단어 그림 컴포넌트 ────────────────────────────────────────────────────────
// 이미지 source 우선순위:
//   stage 0: 고정 image_url (있을 때)
//   stage 1: 단어에 맞는 고해상도 이모지 일러스트 (항상 그려진다)
//
// 예전에는 image_url 이 없으면 한글 단어만 큰 글씨로 나와서 "그림 보고 단어 맞추기"가
// 성립하지 않았다. 이제는 어떤 단어든 반드시 그림(이모지 일러스트 카드)이 나온다.
function WordImage({ word, ko, pronunciation, imageUrl, fromDB }) {
  const [stage, setStage] = useState(imageUrl ? 0 : 1);

  useEffect(() => {
    setStage(imageUrl ? 0 : 1);
  }, [imageUrl, word, fromDB]);

  const emoji = emojiFor(word, ko);
  const theme = themeFor(word);

  if (stage === 0 && imageUrl) {
    return (
      <div className="relative w-52 h-52 mx-auto mb-4 rounded-3xl overflow-hidden border-2 border-primary/20 bg-white shadow-lg">
        <img
          src={imageUrl}
          alt={ko || word}
          loading="eager"
          className="w-full h-full object-cover"
          onError={() => setStage(1)}
        />
      </div>
    );
  }

  return (
    <div
      data-testid="image-click-picture"
      className="relative w-52 h-52 mx-auto mb-4 rounded-3xl overflow-hidden shadow-lg"
      style={{ background: theme.bg, boxShadow: `0 14px 34px -14px ${theme.ring}aa` }}
    >
      {/* 배경 장식 — 그림 카드처럼 보이게 */}
      <div className="absolute -left-6 -top-6 h-20 w-20 rounded-full bg-white/45" />
      <div className="absolute -right-4 top-8 h-12 w-12 rounded-full bg-white/30" />
      <div className="absolute -bottom-8 -right-8 h-24 w-24 rounded-full bg-white/25" />
      <div className="absolute inset-0 flex items-center justify-center">
        <span
          role="img"
          aria-label={ko || word}
          className="select-none leading-none"
          style={{ fontSize: '104px', filter: 'drop-shadow(0 8px 12px rgba(15,23,42,0.18))' }}
        >
          {emoji}
        </span>
      </div>
      {/* 한글 뜻 — 그림 아래 작게 (그림을 대신하지 않는다) */}
      <div className="absolute inset-x-0 bottom-0 flex justify-center pb-2.5">
        <span className="rounded-full bg-white/85 px-3 py-1 text-[13px] font-black text-primary shadow-sm backdrop-blur-sm">
          {ko || word}
        </span>
      </div>
      {pronunciation ? (
        <span className="absolute right-2 top-2 rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold text-primary/70">
          🔊 {pronunciation}
        </span>
      ) : null}
    </div>
  );
}

// ── 메인 컴포넌트 ────────────────────────────────────────────────────────────
export default function ImageClickGame() {
  const { t } = useI18n();
  const { user }       = useOutletContext();
  const [searchParams] = useSearchParams();
  const mode           = searchParams.get("mode")     || "study";
  const gameLevel      = gameLevelFromParam(searchParams.get("level"), user?.level || 1);
  const category       = searchParams.get("category") || "english";
  const grade          = searchParams.get("grade")    || "";
  const isExamMode     = mode === "exam";
  const isTeamMode     = mode === "team";
  const isSoloMode     = mode === "solo";
  const isStudyMode    = mode === "study";
  const roomId         = searchParams.get("room") || "";
  const myId           = user?.id || "";
  // 학습(study) 모드 — 새로고침(F5) 이어하기
  const studyKey = isStudyMode ? studyKeyOf(["image-click", user?.id || "guest", gameLevel, category, grade || "-"]) : "";
  const resumeRef = useRef(undefined);
  if (resumeRef.current === undefined) resumeRef.current = studyKey ? readStudyResume(studyKey) : null;
  const resumePendingRef = useRef(Boolean(resumeRef.current?.questions?.length));
  useClearStudyOnLeave(studyKey, isStudyMode);

  const [wordPool,   setWordPool]   = useState([]);
  const [questions,  setQuestions]  = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [current,    setCurrent]    = useState(0);
  const [score,      setScore]      = useState(0);
  const scoreRef                     = useRef(0);
  const [correct,    setCorrect]    = useState(0);
  const correctRef                   = useRef(0);
  const [incorrect,  setIncorrect]  = useState(0);
  const [combo,      setCombo]      = useState(0);
  const [selected,   setSelected]   = useState(null);
  const [isComplete, setIsComplete] = useState(false);
  const [timer,      setTimer]      = useState(EXAM_TIME_LIMIT);
  const [wrongWords, setWrongWords] = useState([]);
  const [noContent, setNoContent] = useState(false);
  const wrongWordsRef                = useRef([]);
  const responseTimesRef             = useRef([]);
  const timerRef                     = useRef(null);
  const questionStartTime            = useRef(null);
  const gameStartTime                = useRef(Date.now());
  const savedRef                     = useRef(false);
  // 🎮 인터랙티브 튜토리얼 — 첫 그림 문제가 뜰 때 처음 1번 자동 표시 · [?] 다시보기
  const tutorial = useGameTutorial("image_click", {
    ready: !loading && !isComplete && questions.length > 0,
    liveMatch: Boolean(roomId) || isTeamMode || isSoloMode, // 🎮 실시간 대결방은 자동 팝업 OFF · [?] 수동만
  });

  const generate = useCallback(async () => {
    setLoading(true);
    setNoContent(false);
    // 새로고침(F5)으로 돌아온 판 — 저장된 문제·진행도·점수로 이어 간다.
    if (resumePendingRef.current && Array.isArray(resumeRef.current?.questions) && resumeRef.current.questions.length) {
      const saved = resumeRef.current;
      resumePendingRef.current = false;
      const idx = Math.min(Math.max(0, Number(saved.current) || 0), saved.questions.length - 1);
      setWordPool(Array.isArray(saved.wordPool) ? saved.wordPool : []);
      setQuestions(saved.questions);
      setCurrent(idx);
      scoreRef.current = Number(saved.score) || 0; correctRef.current = Number(saved.correct) || 0;
      setScore(scoreRef.current); setCorrect(correctRef.current);
      setIncorrect(Number(saved.incorrect) || 0); setCombo(Number(saved.combo) || 0);
      setSelected(null); setIsComplete(false); setTimer(EXAM_TIME_LIMIT);
      wrongWordsRef.current = Array.isArray(saved.wrongWords) ? saved.wrongWords : [];
      setWrongWords(wrongWordsRef.current);
      responseTimesRef.current = []; savedRef.current = false;
      gameStartTime.current = Date.now();
      setLoading(false);
      return;
    }
    const result = await loadQuestions(user?.id, gameLevel, category, grade);
    if (!result) { setNoContent(true); setLoading(false); return; }
    const { words } = result;
    setWordPool(words);
    const qs = buildQuestions(words);
    setQuestions(qs);
    setCurrent(0); setScore(0); setCorrect(0); setIncorrect(0); setCombo(0);
    setSelected(null); setIsComplete(false); setTimer(EXAM_TIME_LIMIT);
    setWrongWords([]); wrongWordsRef.current = [];
    responseTimesRef.current = []; savedRef.current = false;
    scoreRef.current = 0; correctRef.current = 0;
    gameStartTime.current = Date.now();
    setLoading(false);
  }, [user?.id, gameLevel, category, grade]);

  useEffect(() => { generate(); }, [generate]);

  // 학습 모드 — 진행 저장/완료 시 삭제
  useEffect(() => {
    if (!studyKey || !isStudyMode) return;
    if (!questions.length) return;
    if (isComplete) { clearStudyResume(studyKey); return; }
    writeStudyResume(studyKey, { wordPool, questions, current, score, correct, incorrect, combo, wrongWords });
  }, [studyKey, isStudyMode, wordPool, questions, current, score, correct, incorrect, combo, wrongWords, isComplete]);

  useEffect(() => {
    if (!isExamMode || isComplete || questions.length === 0 || loading) return;
    setTimer(EXAM_TIME_LIMIT);
    questionStartTime.current = Date.now();
    timerRef.current = setInterval(() => {
      // 🎮 튜토리얼이 열린 동안 문제 타이머 일시정지(남은 시간 그대로)
      if (tutorial.isOpenRef.current) return;
      setTimer(prev => {
        if (prev <= 1) { handleTimeUp(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [current, isExamMode, isComplete, loading]);

  const saveFirebaseResult = useCallback(() => {
    if ((!isTeamMode && !isSoloMode) || !roomId || !myId) return;
    const totalSeconds = Math.round((Date.now() - gameStartTime.current) / 1000);
    set(ref(db, `rooms/${roomId}/players/${myId}/score`), scoreRef.current);
    set(ref(db, `rooms/${roomId}/players/${myId}/time_seconds`), totalSeconds);
  }, [isTeamMode, isSoloMode, roomId, myId]);

  const saveResult = useCallback(() => {
    if (savedRef.current || !user) return;
    savedRef.current = true;
    const totalSeconds = Math.round((Date.now() - gameStartTime.current) / 1000);
    const avgRT = responseTimesRef.current.length > 0
      ? Math.round(responseTimesRef.current.reduce((s,t)=>s+t,0)/responseTimesRef.current.length) : 0;
    saveGameResult({
      userId: user.id, gameType: "image-click",
      score: scoreRef.current, correctCount: correctRef.current,
      totalCount: TOTAL_QUESTIONS,
      wrongWords: wrongWordsRef.current.map(w => w.word),
      timeSpentSeconds: totalSeconds, isExam: isExamMode,
      level: String(gameLevel), avgResponseTime: avgRT,
    });
  }, [user, isExamMode]);

  const goNext = useCallback((nextIdx) => {
    if (nextIdx >= TOTAL_QUESTIONS) { setIsComplete(true); saveResult(); saveFirebaseResult(); }
    else { setCurrent(nextIdx); setSelected(null); }
  }, [saveResult, saveFirebaseResult]);

  const handleTimeUp = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    setCombo(0); setIncorrect(ic => ic + 1);
    responseTimesRef.current = [...responseTimesRef.current, EXAM_TIME_LIMIT];
    setTimeout(() => goNext(current + 1), 800);
  }, [current, goNext]);

  const handleSelect = (option) => {
    if (selected) return;
    if (timerRef.current) clearInterval(timerRef.current);
    setSelected(option.en);
    const responseTime = (Date.now() - (questionStartTime.current || Date.now())) / 1000;
    responseTimesRef.current = [...responseTimesRef.current, responseTime];
    const q         = questions[current];
    const isCorrect = option.en === q.word.en;
    if (isCorrect) {
      const bonus = combo >= 2 ? 50 : 0;
      scoreRef.current   += 100 + bonus;
      correctRef.current += 1;
      setScore(scoreRef.current);
      setCorrect(correctRef.current);
      setCombo(c => c + 1);
    } else {
      setCombo(0);
      setIncorrect(ic => ic + 1);
      const newWrong = {
        word:        q.word.en,
        ko:          q.word.ko,
        emoji:       q.word.emoji,
        userAnswer:  option.en,
        correct:     q.word.en,
        prompt:      `그림에 알맞은 영어 단어는? (${q.word.ko})`,
        choices:     q.options.map(o => o.en),
        explanation: t("g.exp.means", { en: q.word.en, ko: q.word.ko }),
        example:     `I like ${q.word.en}.`,
      };
      wrongWordsRef.current = [...wrongWordsRef.current, newWrong];
      setWrongWords([...wrongWordsRef.current]);
    }
    setTimeout(() => goNext(current + 1), isCorrect ? 800 : 1500);
  };

  const restart = () => {
    if (studyKey) clearStudyResume(studyKey);
    resumePendingRef.current = false;
    generate();
  };

  const restartWrongOnly = () => {
    if (wrongWordsRef.current.length === 0) return;
    if (studyKey) clearStudyResume(studyKey);
    resumePendingRef.current = false;
    const ww = wrongWordsRef.current.map(w => ({
      en: w.word, ko: w.ko, emoji: w.emoji || getEmoji(w.word),
    }));
    const qs = buildQuestions(ww.length >= 4 ? ww : [...ww, ...wordPool.filter(w => !ww.find(x=>x.en===w.en))].slice(0, 10));
    setQuestions(qs);
    setCurrent(0); setScore(0); setCorrect(0); setIncorrect(0); setCombo(0);
    setSelected(null); setIsComplete(false); setTimer(EXAM_TIME_LIMIT);
    setWrongWords([]); wrongWordsRef.current = [];
    responseTimesRef.current = []; savedRef.current = false;
    scoreRef.current = 0; correctRef.current = 0;
    gameStartTime.current = Date.now();
  };

  if (noContent) return <NoContentMessage gameName="이미지 단어 맞추기" />;

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
        <p className="text-muted-foreground text-sm">{t("gc2.loading")}</p>
      </div>
    </div>
  );

  if (isComplete) return (
    <GameComplete
      score={scoreRef.current} correct={correctRef.current}
      total={TOTAL_QUESTIONS} wrongWords={wrongWords}
      gameType="image-click" onRestart={restart} onRestartWrongOnly={restartWrongOnly}
    />
  );
  if (!questions.length) return null;

  const q = questions[current];
  const isCorrectSel = selected === q.word.en;
  const totalNow = TOTAL_QUESTIONS;
  const feedbackNode = selected ? (
    <GameFeedbackBanner
      type={isCorrectSel ? "success" : "danger"}
      title={isCorrectSel ? "정답이에요! 🎉" : `아쉬워요! 정답은 "${q.word.en}"`}
      desc={`${q.word.ko} = ${q.word.en}`}
    />
  ) : null;

  return (
    <GameStageShell
      title="이미지 클릭" emoji="🖼️" score={score} combo={combo}
      subtitle="그림을 보고 알맞은 영어 단어를 고르세요"
      current={current + 1} total={totalNow}
      correctCount={correct} incorrectCount={incorrect}
      timer={isExamMode ? timer : undefined} isExamMode={isExamMode}
      feedback={feedbackNode}
      gameType="image-click"
      testId="imageclick-stage"
      tutorial={tutorial}
      narrow
    >
      <AnimatePresence mode="wait">
        <motion.div key={current} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}>
          <GameQuestionCard chip="그림 단어" chips={[{ label: `Q${current + 1} / ${totalNow}`, plain: true }]}>
            <div style={{ display: "flex", justifyContent: "center" }} data-tutorial="ic-prompt">
              <WordImage word={q.word.en} ko={q.word.ko} pronunciation={q.word.korean_pronunciation} imageUrl={q.word.image_url} fromDB={q.word.fromDB} />
            </div>
          </GameQuestionCard>
          <div className="gopt-grid" data-tutorial="ic-choices">
            {q.options.map((opt, idx) => {
              let state = "idle";
              if (selected) {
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
                  showTag={selected && opt.en === q.word.en ? "정답" : selected && opt.en === selected ? "내가 고른 답" : undefined}
                  onClick={() => handleSelect(opt)}
                  disabled={!!selected}
                  testId={`imageclick-option-${idx}`}
                />
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </GameStageShell>
  );
}
