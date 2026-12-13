import React, { useState, useEffect, useCallback, useRef } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { getWordsForLevel, shuffleArray } from "../../lib/gameData";
import GameHeader from "../../components/games/GameHeader";
import GameComplete from "../../components/games/GameComplete";
import { motion, AnimatePresence } from "framer-motion";
import { base44 } from "@/api/base44Client";
import { saveGameResult } from "../../lib/saveGameResult";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import { ref, set } from "firebase/database";
import { db } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";

const TOTAL_QUESTIONS = 10;
const EXAM_TIME_LIMIT = 15;

// ── 이모지 자동 매핑 ────────────────────────────────────────────────────────
const EMOJI_MAP = {
  mother:"👩", father:"👨", sister:"👧", brother:"👦", family:"👨‍👩‍👧‍👦", teacher:"👩‍🏫", student:"🧑‍🎓", friend:"🤝", baby:"👶", doctor:"👨‍⚕️", police:"👮",
  apple:"🍎", banana:"🍌", orange:"🍊", food:"🍽️", milk:"🥛", water:"💧", bread:"🍞", rice:"🍚", egg:"🥚", cake:"🎂", pizza:"🍕", burger:"🍔", fish:"🐟", chicken:"🍗", salad:"🥗", soup:"🍜", coffee:"☕", juice:"🧃", ice:"🧊",
  cat:"🐱", dog:"🐶", bird:"🐦", rabbit:"🐰", tiger:"🐯", lion:"🦁", elephant:"🐘", monkey:"🐵", horse:"🐴", cow:"🐮", pig:"🐷", bear:"🐻", fox:"🦊", wolf:"🐺", deer:"🦌", frog:"🐸",
  flower:"🌸", tree:"🌳", sun:"☀️", moon:"🌙", star:"⭐", sky:"🌌", rain:"🌧️", snow:"❄️", wind:"💨", cloud:"☁️", mountain:"⛰️", sea:"🌊", river:"🏞️", fire:"🔥",
  house:"🏠", room:"🛏️", door:"🚪", window:"🪟", chair:"🪑", table:"🪞", bed:"🛏️", bag:"👜", book:"📚", pencil:"✏️", pen:"🖊️", phone:"📱", computer:"💻", car:"🚗", bus:"🚌", train:"🚆", bike:"🚲", plane:"✈️",
  school:"🏫", study:"📖", math:"📐", science:"🔬", music:"🎵", art:"🎨", sport:"⚽", game:"🎮", test:"📝",
  love:"❤️", happy:"😊", sad:"😢", angry:"😠", smile:"😄", cry:"😭", laugh:"😂", surprise:"😲",
  red:"🔴", blue:"🔵", green:"🟢", yellow:"🟡", black:"⚫", white:"⚪", pink:"🩷", purple:"🟣",
  time:"⏰", morning:"🌅", evening:"🌆", night:"🌃", today:"📅", tomorrow:"📆",
  eat:"🍴", drink:"🥤", run:"🏃", walk:"🚶", sleep:"😴", read:"📖", write:"✍️", play:"🎯", sing:"🎤", dance:"💃", swim:"🏊", fly:"✈️", jump:"🦘", cook:"👨‍🍳",
  big:"🐘", small:"🐜", tall:"📏", short:"📏", hot:"🔥", cold:"🧊", fast:"⚡", slow:"🐢", new:"✨", old:"🏺", good:"👍", bad:"👎", beautiful:"🌺", clean:"🧹",
  money:"💰", work:"💼", home:"🏡", city:"🏙️", park:"🌳", market:"🛒", hospital:"🏥", church:"⛪", hotel:"🏨",
};

function getEmoji(word) {
  if (!word) return "📚";
  const lower = word.toLowerCase().trim();
  if (EMOJI_MAP[lower]) return EMOJI_MAP[lower];
  for (const [key, emoji] of Object.entries(EMOJI_MAP)) {
    if (lower.includes(key) || key.includes(lower)) return emoji;
  }
  const defaults = ["📚","🎯","✨","🌟","💡","🎪","🎨","🎭","🎬","🎤","🎸","🎹","🎺","🎻","🥁"];
  return defaults[lower.charCodeAt(0) % defaults.length];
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
      const pool   = shuffleArray(dbContents);
      const picked = pool.slice(0, Math.min(pool.length, 30));
      return { words: picked.map(c => ({
        en:                   c.answer,
        ko:                   c.question,
        emoji:                getEmoji(c.answer),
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
  const words = getWordsForLevel(userLevel || 1).map(w => ({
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

// ── 단어 이미지 컴포넌트 ──────────────────────────────────────────────────────
// 이미지 source 우선순위:
//   stage 0: 고정 image_url (있을 때)
//   stage 1: loremflickr 키워드 이미지
//   stage 2: 한국어 gradient fallback
function WordImage({ word, ko, pronunciation, imageUrl, fromDB }) {
  const { t } = useI18n();
  const [stage, setStage] = useState(imageUrl ? 0 : 2);

  useEffect(() => {
    setStage(imageUrl ? 0 : 2);
  }, [imageUrl, word, fromDB]);

  if (stage >= 2) {
    return (
      <div className="w-52 h-52 mx-auto mb-4 rounded-3xl flex items-center justify-center"
        style={{ background: "linear-gradient(135deg, #1D3D6B, #2D5A9E)" }}>
        <div className="text-center px-4">
          <div className="text-4xl font-black text-white mb-2">{ko}</div>
          {pronunciation && (
            <p className="text-base text-white/60 font-semibold mb-1">🔊 {pronunciation}</p>
          )}
          <div className="text-sm text-white/60">{t("gc2.askEnglish")}</div>
        </div>
      </div>
    );
  }

  const src = imageUrl;

  return (
    <div className="w-52 h-52 mx-auto mb-4 rounded-3xl overflow-hidden border-2 border-primary/20">
      <img
        src={src}
        alt={ko}
        loading="lazy"
        className="w-full h-full object-cover"
        onError={() => setStage(2)}
      />
    </div>
  );
}

// ── 메인 컴포넌트 ────────────────────────────────────────────────────────────
export default function ImageClickGame() {
  const { t } = useI18n();
  const { user }       = useOutletContext();
  const [searchParams] = useSearchParams();
  const mode           = searchParams.get("mode")     || "study";
  const category       = searchParams.get("category") || "english";
  const grade          = searchParams.get("grade")    || "";
  const isExamMode     = mode === "exam";
  const isTeamMode     = mode === "team";
  const isSoloMode     = mode === "solo";
  const roomId         = searchParams.get("room") || "";
  const myId           = user?.id || "";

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

  const generate = useCallback(async () => {
    setLoading(true);
    setNoContent(false);
    const result = await loadQuestions(user?.id, user?.level || 1, category, grade);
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
  }, [user?.id, user?.level, category, grade]);

  useEffect(() => { generate(); }, [generate]);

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
      level: String(user?.level || 1), avgResponseTime: avgRT,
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
        explanation: t("g.exp.means", { en: q.word.en, ko: q.word.ko }),
        example:     `I like ${q.word.en}.`,
      };
      wrongWordsRef.current = [...wrongWordsRef.current, newWrong];
      setWrongWords([...wrongWordsRef.current]);
    }
    setTimeout(() => goNext(current + 1), isCorrect ? 800 : 1500);
  };

  const restart = () => { generate(); };

  const restartWrongOnly = () => {
    if (wrongWordsRef.current.length === 0) return;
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
  return (
    <div>
      <GameHeader
        title="이미지 클릭" emoji="🖼️" score={score} combo={combo}
        current={current + 1} total={TOTAL_QUESTIONS}
        correctCount={correct} incorrectCount={incorrect}
        timer={isExamMode ? timer : undefined} isExamMode={isExamMode}
      />
      <div className="max-w-lg mx-auto px-4 py-10">
        <AnimatePresence mode="wait">
          <motion.div key={current}
            initial={{ opacity:0, x:50 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-50 }}
            className="text-center">
            <WordImage word={q.word.en} ko={q.word.ko} pronunciation={q.word.korean_pronunciation} imageUrl={q.word.image_url} fromDB={q.word.fromDB} />
            <div className="grid grid-cols-2 gap-4">
              {q.options.map((opt) => {
                let btnClass = "bg-white border-2 border-border hover:border-primary hover:bg-primary/5 text-primary";
                if (selected) {
                  if (opt.en === q.word.en) btnClass = "bg-green-50 border-2 border-green-500 text-green-700";
                  else if (opt.en === selected) btnClass = "bg-red-50 border-2 border-red-400 text-red-600";
                  else btnClass = "bg-white border-2 border-border text-muted-foreground opacity-50";
                }
                return (
                  <button key={opt.en} onClick={() => handleSelect(opt)} disabled={!!selected}
                    className={`${btnClass} rounded-2xl p-6 text-xl font-bold transition-all duration-200`}>
                    {opt.en}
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