import React, { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useOutletContext } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import GameComplete from "../../components/games/GameComplete";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { useI18n } from "@/lib/i18n";

const TIME_LIMIT = 10;

const SYNONYM_DATA = {
  high: [
    { word: "abstract", ko: "추상적인", synonym: "theoretical", distractors: ["concrete", "obvious", "simple"] },
    { word: "arbitrary", ko: "임의적인", synonym: "random", distractors: ["planned", "certain", "fixed"] },
    { word: "cognitive", ko: "인지의", synonym: "mental", distractors: ["physical", "emotional", "social"] },
    { word: "empirical", ko: "경험적인", synonym: "experimental", distractors: ["theoretical", "abstract", "imaginary"] },
    { word: "hypothesis", ko: "가설", synonym: "assumption", distractors: ["conclusion", "fact", "result"] },
    { word: "inference", ko: "추론", synonym: "deduction", distractors: ["emotion", "action", "opinion"] },
    { word: "paradox", ko: "역설", synonym: "contradiction", distractors: ["agreement", "solution", "fact"] },
    { word: "rhetoric", ko: "수사학", synonym: "persuasion", distractors: ["silence", "logic", "data"] },
    { word: "skeptical", ko: "회의적인", synonym: "doubtful", distractors: ["confident", "happy", "certain"] },
    { word: "dilemma", ko: "딜레마", synonym: "predicament", distractors: ["solution", "answer", "escape"] },
  ],
  toeic: [
    { word: "although", ko: "비록 ~이지만", synonym: "even though", distractors: ["because", "therefore", "so"] },
    { word: "despite", ko: "~에도 불구하고", synonym: "in spite of", distractors: ["because of", "thanks to", "due to"] },
    { word: "moreover", ko: "더욱이", synonym: "furthermore", distractors: ["however", "but", "yet"] },
    { word: "nevertheless", ko: "그럼에도 불구하고", synonym: "nonetheless", distractors: ["therefore", "moreover", "besides"] },
    { word: "whereas", ko: "반면에", synonym: "while", distractors: ["because", "although", "since"] },
    { word: "therefore", ko: "따라서", synonym: "thus", distractors: ["however", "but", "although"] },
    { word: "otherwise", ko: "그렇지 않으면", synonym: "or else", distractors: ["therefore", "moreover", "indeed"] },
    { word: "however", ko: "그러나", synonym: "but", distractors: ["therefore", "moreover", "because"] },
    { word: "whether", ko: "~인지 아닌지", synonym: "if", distractors: ["because", "although", "unless"] },
    { word: "while", ko: "~하는 동안", synonym: "during", distractors: ["after", "before", "since"] },
  ],
  mid3: [
    { word: "ambiguous", ko: "모호한", synonym: "unclear", distractors: ["obvious", "certain", "simple"] },
    { word: "inevitable", ko: "불가피한", synonym: "unavoidable", distractors: ["optional", "possible", "likely"] },
    { word: "perspective", ko: "관점", synonym: "viewpoint", distractors: ["object", "action", "result"] },
    { word: "overwhelming", ko: "압도적인", synonym: "overpowering", distractors: ["weak", "mild", "gentle"] },
    { word: "fundamental", ko: "근본적인", synonym: "basic", distractors: ["complex", "advanced", "optional"] },
    { word: "notorious", ko: "악명높은", synonym: "infamous", distractors: ["famous", "unknown", "praised"] },
    { word: "deliberate", ko: "의도적인", synonym: "intentional", distractors: ["accidental", "random", "sudden"] },
    { word: "elaborate", ko: "정교한", synonym: "detailed", distractors: ["simple", "plain", "basic"] },
    { word: "contemporary", ko: "현대의", synonym: "modern", distractors: ["ancient", "old", "past"] },
    { word: "magnificent", ko: "장엄한", synonym: "grand", distractors: ["tiny", "plain", "ordinary"] },
  ],
};

function getData(id) {
  return SYNONYM_DATA[id] || SYNONYM_DATA.high;
}

export default function SynonymHuntGame() {
  const { t } = useI18n();
  const outletContext = useOutletContext() || {};
  const user = outletContext.user || null;
  const [searchParams] = useSearchParams();
  const curriculumId = searchParams.get("curriculum") || "high";

  const [queue, setQueue] = useState([]);
  const [current, setCurrent] = useState(null);
  const [options, setOptions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const sessionIdRef = useRef("");
  const answersRef = useRef([]);
  const gameStartTimeRef = useRef(Date.now());
  const [correctCount, setCorrectCount] = useState(0);
  const [round, setRound] = useState(0);
  const [total] = useState(10);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT);
  const [finished, setFinished] = useState(false);
  const [wrongWords, setWrongWords] = useState([]);

  useEffect(() => {
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "synonym_hunt");
    answersRef.current = [];
    if (user) {
      startGameSession({ userId: user.id, gameType: "synonym_hunt", sessionId: sessionIdRef.current, userName: user?.full_name || "", team: "solo" });
    }
  }, [user?.id]);

  const buildOptions = (item) => [item.synonym, ...item.distractors].sort(() => Math.random() - 0.5);

  const loadNext = useCallback((q) => {
    if (q.length === 0) { setFinished(true); return; }
    const next = q[0];
    setCurrent(next);
    setOptions(buildOptions(next));
    setSelected(null);
    setTimeLeft(TIME_LIMIT);
    setQueue(q.slice(1));
  }, []);

  useEffect(() => {
    const data = getData(curriculumId);
    const shuffled = [...data].sort(() => Math.random() - 0.5).slice(0, total);
    setCurrent(shuffled[0]);
    setOptions(buildOptions(shuffled[0]));
    setQueue(shuffled.slice(1));
    setRound(1);
  }, []);

  useEffect(() => {
    if (!current || selected !== null || finished) return;
    if (timeLeft <= 0) {
      setSelected("__timeout__");
      answersRef.current.push({
        question_index: round - 1,
        user_answer: "",
        response_time_ms: TIME_LIMIT * 1000,
        word: current?.word || "",
      });
      setWrongWords(p => [...p, { emoji: "🔎", correct: current.synonym, userAnswer: t("gc2.timeout"), explanation: `${current.word} (${current.ko}) = ${current.synonym}` }]);
      setTimeout(() => { setRound(r => r + 1); loadNext(queue); }, 1000);
      return;
    }
    const timerId = setTimeout(() => setTimeLeft(p => p - 1), 1000);
    return () => clearTimeout(timerId);
  }, [timeLeft, current, selected, finished]);

  const handleSelect = (opt) => {
    if (selected !== null) return;
    setSelected(opt);
    if (opt === current.synonym) {
      const newScore = score + 100 + timeLeft * 5;
      scoreRef.current = newScore;
      correctRef.current += 1;
      setScore(newScore);
      setCorrectCount(c => c + 1);
    } else {
      setWrongWords(p => [...p, { emoji: "🔎", correct: current.synonym, userAnswer: opt, explanation: `${current.word} (${current.ko}) = ${current.synonym}` }]);
    }
    answersRef.current.push({
      question_index: round - 1,
      user_answer: opt,
      response_time_ms: (TIME_LIMIT - timeLeft) * 1000,
      word: current?.word || "",
    });
    setTimeout(() => { setRound(r => r + 1); loadNext(queue); }, 900);
  };

  useEffect(() => {
    if (!finished || !user) return;
    const totalTime = Math.round((Date.now() - gameStartTimeRef.current) / 1000);
    saveGameResult({
      userId: user.id, gameType: "synonym_hunt", score: scoreRef.current,
      correctCount: correctRef.current, totalCount: total,
      wrongWords, timeSpentSeconds: totalTime,
      level: user?.level ? String(user.level) : "",
      sessionId: sessionIdRef.current, answers: answersRef.current,
    });
  }, [finished]);

  if (finished) {
    return (
      <GameComplete
        score={score}
        correct={correctCount}
        total={total}
        wrongWords={wrongWords}
        gameType="synonym-hunt"
        onRestart={() => window.location.reload()}
      />
    );
  }

  if (!current) return null;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-md mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => window.history.back()} className="text-muted-foreground hover:text-primary text-sm font-bold">{t("gc2.leave")}</button>
          <span className="font-black text-primary">{round}/{total}</span>
          <span className="font-black text-secondary">{t("gc2.score", { n: score.toLocaleString() })}</span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-3 mb-2 overflow-hidden">
          <motion.div
            className={`h-3 rounded-full ${timeLeft <= 3 ? "bg-red-500" : "bg-purple-500"}`}
            animate={{ width: `${(timeLeft / TIME_LIMIT) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
        <p className={`text-center text-sm font-black mb-6 ${timeLeft <= 3 ? "text-red-500" : "text-muted-foreground"}`}>{t("gc2.seconds", { n: timeLeft })}</p>
        <AnimatePresence mode="wait">
          <motion.div
            key={current.word}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-white rounded-3xl border-2 border-border p-8 text-center mb-6"
          >
            <p className="text-xs font-bold text-muted-foreground mb-3 uppercase">{t("gc2.pickSynonym")}</p>
            <p className="text-3xl font-black text-primary mb-1">{current.word}</p>
            <p className="text-base text-muted-foreground font-semibold">{current.ko}</p>
          </motion.div>
        </AnimatePresence>
        <div className="grid grid-cols-2 gap-3">
          {options.map((opt) => {
            const isCorrect = opt === current.synonym;
            const isSelected = selected === opt;
            let cls = "bg-white border-2 border-border";
            if (selected !== null) {
              if (isCorrect) cls = "bg-purple-50 border-2 border-purple-400";
              else if (isSelected) cls = "bg-red-50 border-2 border-red-400";
            }
            return (
              <motion.button
                key={opt}
                whileTap={{ scale: 0.97 }}
                onClick={() => handleSelect(opt)}
                className={`${cls} rounded-2xl p-4 text-center font-black text-primary text-sm transition-all`}
              >
                {opt}
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}