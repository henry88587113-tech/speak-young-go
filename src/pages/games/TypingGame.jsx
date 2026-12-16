import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams, useNavigate } from "react-router-dom";
import { getWordsForLevel, shuffleArray } from "../../lib/gameData";
import GameHeader from "../../components/games/GameHeader";
import GameComplete from "../../components/games/GameComplete";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";
import { saveGameResult } from "../../lib/saveGameResult";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import { base44 } from "@/api/base44Client";
import { loadTestDrafts, loadPrivateGameContent } from "../../lib/adminTestLoader";
import { loadTextbookGameContent } from "../../lib/textbookLoader";
import { ref, set, remove, onValue, off } from "firebase/database";
import { db } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";

const TOTAL           = 10;
const EXAM_TIME_LIMIT = 15;

// ── 학습(study) 모드 새로고침 이어하기 ───────────────────────────
// 리듬 학습게임은 문항이 즉석에서 섞여 나오므로, F5 하면 늘 1번·0점으로 돌아갔다.
// 지금 판의 문제 목록·문항 번호·점수·오답 단어를 브라우저에 남겨 두고 그대로 이어 간다.
const STUDY_KEY_PREFIX = "syg_typing_study_v1";
const STUDY_TTL_MS = 6 * 60 * 60 * 1000;

function studyKeyOf(parts) {
  return `${STUDY_KEY_PREFIX}:${parts.join(":")}`;
}

function readStudy(key) {
  if (!key || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (!value || !Array.isArray(value.questions) || !value.questions.length) return null;
    if (!value.at || Date.now() - Number(value.at) > STUDY_TTL_MS) {
      window.localStorage.removeItem(key);
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

function writeStudy(key, value) {
  if (!key || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify({ ...value, at: Date.now() }));
  } catch {
    /* 저장소를 못 써도 이번 판은 그대로 진행된다 */
  }
}

function clearStudy(key) {
  if (!key || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* noop */
  }
}

const EMOJI_MAP = {
  apple:"🍎", banana:"🍌", orange:"🍊", food:"🍱", milk:"🥛", water:"💧",
  bread:"🍞", rice:"🍚", egg:"🥚", cake:"🎂", pizza:"🍕", fish:"🐟",
  cat:"🐱", dog:"🐶", bird:"🐦", rabbit:"🐰", tiger:"🐯", lion:"🦁",
  flower:"🌸", tree:"🌳", sun:"☀️", moon:"🌙", star:"⭐", rain:"🌧️",
  snow:"❄️", house:"🏠", book:"📚", pencil:"✏️", phone:"📱", car:"🚗",
  bus:"🚌", train:"🚆", bike:"🚲", school:"🏫", music:"🎵", love:"❤️",
  happy:"😊", sad:"😢", family:"👨‍👩‍👧‍👦", mother:"👩", father:"👨",
  friend:"🤝", teacher:"👩‍🏫", student:"🧑‍🎓", chair:"🪑", table:"🍽️",
  door:"🚪", window:"🪟", bag:"👜", eat:"🍴",
  drink:"🥤", run:"🏃", walk:"🚶", sleep:"😴", read:"📖", write:"✍️",
  time:"⏰", morning:"🌅", night:"🌃", today:"📅", money:"💰",
};

function getEmoji(word) {
  if (!word) return "📚";
  const lower = word.toLowerCase().trim();
  if (EMOJI_MAP[lower]) return EMOJI_MAP[lower];
  const defaults = ["📚","🎯","✨","🌟","💡","🎪","🎨","🎭"];
  return defaults[lower.charCodeAt(0) % defaults.length];
}

async function loadQuestions(userId, userLevel, category, grade, testDataMode, testPrivateMode, testLevel, textbookId, tbLevel) {
  if (textbookId) {
    const tbContents = await loadTextbookGameContent('typing', textbookId, tbLevel, TOTAL);
    if (tbContents.length === 0) return null;
    return tbContents.map(c => ({
      en: c.answer, ko: c.question, emoji: getEmoji(c.answer),
      hint: c.hint || "", example: c.example || "",
      example_translation: c.example_translation || "",
      korean_pronunciation: c.korean_pronunciation || "",
      fromDB: true, id: 'tb-' + (c.id || ''),
    }));
  }
  if (testPrivateMode) {
    const privateContents = await loadPrivateGameContent('typing', 10, null, testLevel);
    if (privateContents.length === 0) return null;
    return privateContents.map(c => ({
      en: c.answer, ko: c.question, emoji: getEmoji(c.answer),
      hint: c.hint || "", example: c.example || "",
      example_translation: c.example_translation || "",
      korean_pronunciation: c.korean_pronunciation || "",
      fromDB: true, id: 'private-' + (c.id || ''),
    }));
  }
  if (testDataMode) {
    const drafts = await loadTestDrafts('typing', 10, null, testLevel);
    if (drafts.length === 0) return null;
    return drafts.map(d => ({
      en: d.answer, ko: d.question, emoji: getEmoji(d.answer),
      hint: d.hint || "", example: d.example || "",
      example_translation: d.example_translation || "",
      korean_pronunciation: d.korean_pronunciation || "",
      fromDB: true, id: 'test-' + (d.id || ''),
    }));
  }
  try {
    const levelMap = {
      1: "beginner", 2: "beginner", 3: "beginner",
      4: "intermediate", 5: "intermediate", 6: "intermediate",
      7: "advanced", 8: "advanced", 9: "advanced", 10: "advanced",
    };
    const dbLevel = levelMap[userLevel] || "beginner";
    // 학교교재는 학년으로만 고른다(학습자 레벨로 걸러 버리면 업로드 교재가 안 나온다).
    const query = category === "school" && grade
      ? { game_type: "typing", grade, is_active: true }
      : { game_type: "typing", level: dbLevel, is_active: true, category: category || "english" };
    const dbContents = await base44.entities.GameContent.filter(query);
    if (dbContents.length > 0) {
      const recentResults = await base44.entities.LearningResult.filter({ user_id: userId, game_type: "typing" }, "-played_at", 50);
      const recentAnswers = new Set();
      recentResults.forEach(r => (r.wrong_words || []).forEach(w => recentAnswers.add(w)));
      const unseen = dbContents.filter(c => !recentAnswers.has(c.answer));
      const pool   = unseen.length >= TOTAL ? unseen : dbContents;
      const picked = shuffleArray(pool).slice(0, TOTAL);
      const dbQuestions = picked.map(c => ({
        en: c.answer, ko: c.question, emoji: getEmoji(c.answer),
        hint: c.hint || "", example: c.example || "",
        example_translation: c.example_translation || "",
        korean_pronunciation: c.korean_pronunciation || "",
        fromDB: true, id: c.id,
      }));
      // 업로드 교재가 10문항에 모자라면 기본 단어로 채워 게임을 끝까지 진행한다.
      if (dbQuestions.length < TOTAL) {
        const used = new Set(dbQuestions.map(q => (q.en || "").toLowerCase()));
        const fillers = shuffleArray(getWordsForLevel(userLevel || 1))
          .filter(w => !used.has((w.en || "").toLowerCase()))
          .slice(0, TOTAL - dbQuestions.length);
        return [...dbQuestions, ...fillers];
      }
      return dbQuestions;
    }
  } catch (e) {
    console.warn("DB 문제 로드 실패, 기존 데이터 사용:", e);
  }
  if (isPdfOnlyMode()) return null;
  return shuffleArray(getWordsForLevel(userLevel || 1)).slice(0, TOTAL);
}

export default function TypingGame() {
  const { t } = useI18n();
  const { user }       = useOutletContext();
  const [searchParams] = useSearchParams();
  const navigate       = useNavigate();
  const mode           = searchParams.get("mode")       || "study";
  const isTeamMode     = mode === "team";
  const isSoloMode     = mode === "solo";
  const roomId         = searchParams.get("room")       || "";
  const myTeam         = searchParams.get("team")       || "A";
  const category       = searchParams.get("category")   || "english";
  const grade          = searchParams.get("grade")      || "";
  const isExamMode     = mode === "exam";
  const myId           = user?.id || "";
  const isAdmin        = user?.role === 'admin';
  const testDataMode   = isAdmin && searchParams.get('test_data') === '1';
  const testPrivateMode = isAdmin && searchParams.get('test_private') === '1';
  const testLevel       = isAdmin ? (parseInt(searchParams.get('test_level')) || null) : null;
  const textbookId       = searchParams.get('textbook') || '';
  const tbLevel          = textbookId ? (parseInt(searchParams.get('tb_level')) || null) : null;
  const isTextbookMode   = !!textbookId;
  const isTestMode      = testDataMode || testPrivateMode;
  // 학습 모드일 때만 "이어하기"를 저장한다(대결·시험·체험 모드는 판이 섞이면 안 된다).
  const isStudyMode     = mode === "study" && !isTeamMode && !isSoloMode && !isExamMode;
  const studyKey        = isStudyMode
    ? studyKeyOf([myId || "guest", user?.level || 1, category || "english", grade || "-", textbookId || "-", tbLevel || "-"])
    : "";

  const [questions,  setQuestions]  = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [current,    setCurrent]    = useState(0);
  const [input,      setInput]      = useState("");
  const [score,      setScore]      = useState(0);
  const scoreRef                     = useRef(0);
  const [correct,    setCorrect]    = useState(0);
  const correctRef                   = useRef(0);
  const [incorrect,  setIncorrect]  = useState(0);
  const [combo,      setCombo]      = useState(0);
  const [feedback,   setFeedback]   = useState(null);
  const [isComplete, setIsComplete] = useState(false);
  const [timer,      setTimer]      = useState(EXAM_TIME_LIMIT);
  const [wrongWords, setWrongWords] = useState([]);
  const [noContent, setNoContent] = useState(false);
  const [opponentLeft, setOpponentLeft] = useState(false);
  const responseTimesRef             = useRef([]);
  const wrongWordsRef                = useRef([]);
  const inputRef                     = useRef(null);
  const timerRef                     = useRef(null);
  const questionStartTime            = useRef(Date.now());
  const gameStartTime                = useRef(Date.now());
  const savedRef                     = useRef(false);

  // 팀전/개인전: 내 점수 Firebase에 실시간 업데이트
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
      const opponent = players.find(p => p.user_id !== myId);
      if (!opponent && players.length < 2) {
        setOpponentLeft(true);
      }
    });
    return () => off(playersRef);
  }, [roomId, myId]);

  // 팀전: 나가기
  const handleTeamLeave = async () => {
    if (!window.confirm(t("gc2.confirmLeave"))) return;
    try {
      await remove(ref(db, `rooms/${roomId}/players/${myId}`));
    } catch(e) { console.error(e); }
    navigate(-1);
  };

  const generate = useCallback(async () => {
    setLoading(true);
    setNoContent(false);
    const words = await loadQuestions(user?.id, user?.level || 1, category, grade, testDataMode, testPrivateMode, testLevel, textbookId, tbLevel);
    if (!words) { setNoContent(true); setLoading(false); return; }
    // 학습 모드 — 저장된 판이 있으면 같은 문제 목록·문항 번호·점수로 이어 간다.
    const saved = studyKey ? readStudy(studyKey) : null;
    if (saved) {
      setQuestions(saved.questions);
      setCurrent(Math.min(Number(saved.current) || 0, saved.questions.length - 1));
      setScore(Number(saved.score) || 0);
      setCorrect(Number(saved.correct) || 0);
      setIncorrect(Number(saved.incorrect) || 0);
      setCombo(Number(saved.combo) || 0);
      setInput(""); setFeedback(null); setIsComplete(false);
      setTimer(EXAM_TIME_LIMIT);
      setWrongWords(Array.isArray(saved.wrongWords) ? saved.wrongWords : []);
      scoreRef.current = Number(saved.score) || 0;
      correctRef.current = Number(saved.correct) || 0;
      wrongWordsRef.current = Array.isArray(saved.wrongWords) ? saved.wrongWords : [];
      responseTimesRef.current = [];
      savedRef.current = false;
      gameStartTime.current = Number(saved.startedAt) || Date.now();
      setLoading(false);
      return;
    }
    setQuestions(words);
    setCurrent(0); setScore(0); setCorrect(0); setIncorrect(0); setCombo(0);
    setInput(""); setFeedback(null); setIsComplete(false);
    setTimer(EXAM_TIME_LIMIT); setWrongWords([]);
    scoreRef.current = 0; correctRef.current = 0;
    responseTimesRef.current = []; wrongWordsRef.current = [];
    savedRef.current = false; gameStartTime.current = Date.now();
    setLoading(false);
  }, [user?.id, user?.level, category, grade, testDataMode, testPrivateMode, testLevel, textbookId, tbLevel, studyKey]);

  useEffect(() => { generate(); }, [generate]);

  // 학습 모드 진행 저장 — 새로고침해도 같은 판으로 돌아온다. 끝나면 지운다.
  useEffect(() => {
    if (!studyKey) return;
    if (!questions.length) return;
    if (isComplete) {
      clearStudy(studyKey);
      return;
    }
    writeStudy(studyKey, {
      questions,
      current,
      score: scoreRef.current,
      correct: correctRef.current,
      incorrect,
      combo,
      wrongWords: wrongWordsRef.current,
      startedAt: gameStartTime.current,
    });
  }, [studyKey, questions, current, score, correct, incorrect, combo, isComplete]);
  useEffect(() => {
    if (!loading) {
      const focusTimer = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(focusTimer);
    }
  }, [current, loading]);

  useEffect(() => {
    if (!isExamMode || isComplete || questions.length === 0 || loading) return;
    setTimer(EXAM_TIME_LIMIT);
    questionStartTime.current = Date.now();
    timerRef.current = setInterval(() => {
      setTimer(prev => {
        if (prev <= 1) { handleTimeUp(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [current, isExamMode, isComplete, loading]);

  const saveResult = useCallback(() => {
    if (savedRef.current || !user) return;
    if (isTestMode) return;
    savedRef.current = true;
    const times        = responseTimesRef.current;
    const totalSeconds = Math.round((Date.now() - gameStartTime.current) / 1000);
    const avgRT        = times.length > 0 ? Math.round(times.reduce((s,t)=>s+t,0)/times.length) : 0;
    saveGameResult({
      userId: user.id, gameType: "typing", score: scoreRef.current,
      correctCount: correctRef.current, totalCount: TOTAL,
      wrongWords: wrongWordsRef.current.map(w => w.word),
      timeSpentSeconds: totalSeconds, isExam: isExamMode,
      level: String(user?.level || 1), avgResponseTime: avgRT,
    });
  }, [user, isExamMode, isTestMode]);

  const saveFirebaseResult = useCallback(() => {
    if (isTestMode) return;
    if ((!isTeamMode && !isSoloMode) || !roomId || !myId) return;
    const totalSeconds = Math.round((Date.now() - gameStartTime.current) / 1000);
    set(ref(db, `rooms/${roomId}/players/${myId}/score`), scoreRef.current);
    set(ref(db, `rooms/${roomId}/players/${myId}/time_seconds`), totalSeconds);
  }, [isTeamMode, isSoloMode, roomId, myId, isTestMode]);

  const goNext = useCallback((nextIdx) => {
    if (nextIdx >= TOTAL) { setIsComplete(true); saveResult(); saveFirebaseResult(); }
    else { setCurrent(nextIdx); setInput(""); setFeedback(null); }
  }, [saveResult, saveFirebaseResult]);

  const handleTimeUp = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    setCombo(0); setIncorrect(ic => ic + 1);
    responseTimesRef.current = [...responseTimesRef.current, EXAM_TIME_LIMIT];
    setFeedback("wrong");
    setTimeout(() => goNext(current + 1), 1200);
  }, [current, goNext]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (feedback || !questions[current]) return;
    if (timerRef.current) clearInterval(timerRef.current);
    const responseTime = (Date.now() - questionStartTime.current) / 1000;
    responseTimesRef.current = [...responseTimesRef.current, responseTime];
    const q         = questions[current];
    const isCorrect = input.trim().toLowerCase() === q.en.toLowerCase();
    setFeedback(isCorrect ? "correct" : "wrong");
    if (isCorrect) {
      const bonus = combo >= 2 ? 50 : 0;
      scoreRef.current   += 100 + bonus;
      correctRef.current += 1;
      setScore(scoreRef.current);
      setCorrect(correctRef.current);
      setCombo(c => c + 1);
    } else {
      setCombo(0); setIncorrect(ic => ic + 1);
      const newWrong = {
        word: q.en, ko: q.ko, emoji: q.emoji || "📚", userAnswer: input, correct: q.en,
        explanation: q.explanation || t("g.exp.means", { en: q.en, ko: q.ko }),
        example: q.example || `I like ${q.en}.`,
      };
      wrongWordsRef.current = [...wrongWordsRef.current, newWrong];
      setWrongWords([...wrongWordsRef.current]);
    }
    setTimeout(() => goNext(current + 1), isCorrect ? 1200 : 1500);
  };

  const restart = () => { if (studyKey) clearStudy(studyKey); generate(); };

  const restartWrongOnly = () => {
    if (wrongWordsRef.current.length === 0) return;
    const ww = wrongWordsRef.current.map(w => ({
      en: w.word, ko: w.ko, emoji: w.emoji || "📚",
      explanation: w.explanation, example: w.example,
    }));
    setQuestions(ww);
    setCurrent(0); setScore(0); setCorrect(0); setIncorrect(0); setCombo(0);
    setInput(""); setFeedback(null); setIsComplete(false); setTimer(EXAM_TIME_LIMIT);
    setWrongWords([]);
    wrongWordsRef.current = []; responseTimesRef.current = [];
    savedRef.current = false; scoreRef.current = 0; correctRef.current = 0;
    gameStartTime.current = Date.now();
  };

  if (noContent) return <NoContentMessage gameName="타이핑 연습" levelInfo={(testLevel || tbLevel) ? t("gc2.levelEmpty", { lv: testLevel || tbLevel, game: t("game.typing.name") }) : (isTextbookMode ? t("gc2.levelEmptyTextbook", { lv: testLevel || tbLevel || "", game: t("game.typing.name") }) : undefined)} />;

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
      score={scoreRef.current} correct={correctRef.current} total={TOTAL}
      wrongWords={wrongWords} gameType="typing"
      onRestart={restart} onRestartWrongOnly={restartWrongOnly}
    />
  );
  if (!questions.length) return null;

  const q = questions[current];
  return (
    <div>
      {/* 팀전: 상대방 나감 알림 */}
      {isTeamMode && opponentLeft && (
        <div style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.4)", borderRadius: "12px", padding: "12px 16px", margin: "12px", textAlign: "center", color: "#EF4444", fontWeight: 700 }}>
          {t("gc2.opponentLeft")}
        </div>
      )}

      <GameHeader
        title="타이핑 연습" emoji="⌨️" score={score} combo={combo}
        current={current + 1} total={TOTAL}
        correctCount={correct} incorrectCount={incorrect}
        timer={isExamMode ? timer : undefined} isExamMode={isExamMode}
        teamMode={isTeamMode}
      />

      {/* 팀전 나가기 버튼 */}
      {isTeamMode && (
        <div style={{ maxWidth: "512px", margin: "0 auto", padding: "8px 16px 0" }}>
          <button
            onClick={handleTeamLeave}
            style={{ background: "rgba(239,68,68,0.1)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "10px", padding: "7px 16px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
          >
            {t("gc2.leaveTeam")}
          </button>
        </div>
      )}

      <div className="max-w-lg mx-auto px-4 py-10">
        <AnimatePresence mode="wait">
          <motion.div key={current} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center">
            <div className="text-8xl mb-3">{q.emoji || getEmoji(q.en)}</div>
            <p className="text-2xl font-bold text-primary mb-8">{q.ko}</p>
            {q.korean_pronunciation && (
              <p className="text-lg text-primary/60 font-semibold mb-6">🔊 {q.korean_pronunciation}</p>
            )}
            {q.hint && (
              <p className="text-sm text-muted-foreground mb-4">{t("gc2.hint", { h: q.hint })}</p>
            )}
            <form onSubmit={handleSubmit}>
              <Input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder={t("gc2.typeWord")}
                className={`text-center text-xl rounded-2xl py-6 font-bold ${
                  feedback === "correct" ? "border-green-500 bg-green-50 text-green-700" :
                  feedback === "wrong"   ? "border-red-400 bg-red-50 text-red-600" : ""
                }`}
                disabled={!!feedback}
              />
            </form>
            {feedback === "wrong" && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4">
                <p className="text-red-500 font-bold">{t("gc2.answerIs", { a: q.en })}</p>
                {q.example && <p className="text-sm text-muted-foreground mt-1">{t("gc2.exampleIs", { e: q.example })}</p>}
              </motion.div>
            )}
            <p className="mt-6 text-sm text-muted-foreground">{t("gc2.enterToSubmit")}</p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}