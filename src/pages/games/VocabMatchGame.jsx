import React, { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useOutletContext } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { CURRICULUM } from "../../lib/gameData";
import GameComplete from "../../components/games/GameComplete";
import { ref, set, remove, onValue, off } from "firebase/database";
import { db } from "@/lib/firebase";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { useI18n } from "@/lib/i18n";

const TIME_LIMIT = 7;

function makeOptions(correct, allWords) {
  const others = allWords.filter(w => w.en !== correct.en);
  const shuffled = [...others].sort(() => Math.random() - 0.5).slice(0, 3);
  return [...shuffled, correct].sort(() => Math.random() - 0.5);
}

export default function VocabMatchGame() {
  const { t } = useI18n();
  const outletContext = useOutletContext() || {};
  const user = outletContext.user || null;
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const curriculumId = searchParams.get("curriculum") || "elem34";
  const mode = searchParams.get("mode") || "study";
  const isTeamMode = mode === "team";
  const isSoloMode = mode === "solo";
  const roomId = searchParams.get("room") || "";
  const myId   = user?.id || "";
  const curr = CURRICULUM[curriculumId];
  const words = curr?.words || [];

  const [queue, setQueue] = useState([]);
  const [current, setCurrent] = useState(null);
  const [options, setOptions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const sessionIdRef = useRef("");
  const answersRef = useRef([]);
  const [correct, setCorrect] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT);
  const [round, setRound] = useState(0);
  const [total] = useState(10);
  const [finished, setFinished] = useState(false);
  const [wrongWords, setWrongWords] = useState([]);
  const [opponentLeft, setOpponentLeft] = useState(false);

  const gameStartTimeRef = useRef(Date.now());

  useEffect(() => {
    sessionIdRef.current = generateGameSessionId(user?.id || "anon", "vocab_match");
    answersRef.current = [];
    if (user) {
      startGameSession({ userId: user.id, gameType: "vocab_match", sessionId: sessionIdRef.current, userName: user?.full_name || "", team: isTeamMode ? "team" : "solo", roomId });
    }
  }, [user?.id]);

  // 팀전/개인전: 내 점수 Firebase 업데이트
  useEffect(() => {
    if ((!isTeamMode && !isSoloMode) || !roomId || !myId) return;
    set(ref(db, `rooms/${roomId}/players/${myId}/score`), scoreRef.current);
  }, [score]);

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

  const loadNext = useCallback((q) => {
    if (q.length === 0) { setFinished(true); return; }
    const next = q[0];
    setCurrent(next);
    setOptions(makeOptions(next, words));
    setSelected(null);
    setTimeLeft(TIME_LIMIT);
    setQueue(q.slice(1));
  }, [words]);

  useEffect(() => {
    const shuffled = [...words].sort(() => Math.random() - 0.5).slice(0, total);
    const q = shuffled.slice(1);
    setCurrent(shuffled[0]);
    setOptions(makeOptions(shuffled[0], words));
    setQueue(q);
    setRound(1);
  }, []);

  useEffect(() => {
    if (!current || selected !== null || finished) return;
    if (timeLeft <= 0) {
      setSelected("__timeout__");
      setCombo(0);
      answersRef.current.push({
        question_index: round - 1,
        user_answer: "",
        response_time_ms: TIME_LIMIT * 1000,
        word: current?.en || "",
      });
      setWrongWords(p => [...p, { emoji: current.emoji, correct: current.en, userAnswer: t("gc2.timeout"), explanation: `${current.ko} = ${current.en}` }]);
      setTimeout(() => { setRound(r => r + 1); loadNext(queue); }, 1000);
      return;
    }
    const timerId = setTimeout(() => setTimeLeft(p => p - 1), 1000);
    return () => clearTimeout(timerId);
  }, [timeLeft, current, selected, finished]);

  const handleSelect = (opt) => {
    if (selected !== null) return;
    setSelected(opt.en);
    const isCorrect = opt.en === current.en;
    if (isCorrect) {
      const newCombo = combo + 1;
      setCombo(newCombo);
      const bonus = newCombo >= 3 ? 30 : 0;
      const newScore = score + 100 + bonus + timeLeft * 5;
      scoreRef.current = newScore;
      correctRef.current += 1;
      setScore(newScore);
      setCorrect(c => c + 1);
    } else {
      setCombo(0);
      setWrongWords(p => [...p, { emoji: current.emoji, correct: current.en, userAnswer: opt.en, explanation: `${current.ko} = ${current.en}` }]);
    }
    answersRef.current.push({
      question_index: round - 1,
      user_answer: opt.en,
      response_time_ms: (TIME_LIMIT - timeLeft) * 1000,
      word: current?.en || "",
    });
    setTimeout(() => { setRound(r => r + 1); loadNext(queue); }, 900);
  };

  useEffect(() => {
    if (!finished) return;
    const totalTime = Math.round((Date.now() - gameStartTimeRef.current) / 1000);
    if (user) {
      saveGameResult({
        userId: user.id, gameType: "vocab_match", score: scoreRef.current,
        correctCount: correctRef.current, totalCount: total,
        wrongWords, timeSpentSeconds: totalTime,
        level: user?.level ? String(user.level) : "",
        sessionId: sessionIdRef.current, answers: answersRef.current,
      });
    }
    if ((isTeamMode || isSoloMode) && roomId && myId) {
      set(ref(db, `rooms/${roomId}/players/${myId}/score`), scoreRef.current);
      set(ref(db, `rooms/${roomId}/players/${myId}/time_seconds`), totalTime);
    }
  }, [finished]);

  if (finished) {
    return (
      <GameComplete
        score={score} correct={correct} total={total}
        wrongWords={wrongWords} gameType="vocab-match"
        onRestart={() => window.location.reload()}
      />
    );
  }

  if (!current) return null;

  return (
    <div className="min-h-screen bg-background">
      {isTeamMode && opponentLeft && (
        <div style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.4)", borderRadius: "12px", padding: "12px 16px", margin: "12px", textAlign: "center", color: "#EF4444", fontWeight: 700 }}>
          {t("gc2.opponentLeft")}
        </div>
      )}
      <div className="max-w-md mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          {isTeamMode ? (
            <button onClick={handleTeamLeave}
              style={{ background: "rgba(239,68,68,0.1)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "10px", padding: "7px 16px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>
              {t("gc2.leaveTeam")}
            </button>
          ) : (
            <button onClick={() => window.history.back()} className="text-muted-foreground hover:text-primary text-sm font-bold">{t("gc2.leave")}</button>
          )}
          <span className="font-black text-primary">{round}/{total}</span>
          <span className="font-black text-secondary">{t("gc2.score", { n: score.toLocaleString() })}</span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-3 mb-2 overflow-hidden">
          <motion.div
            className={`h-3 rounded-full ${timeLeft <= 2 ? "bg-red-500" : "bg-green-500"}`}
            animate={{ width: `${(timeLeft / TIME_LIMIT) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
        <p className={`text-center text-sm font-black mb-6 ${timeLeft <= 2 ? "text-red-500" : "text-muted-foreground"}`}>{t("gc2.seconds", { n: timeLeft })}</p>
        {combo >= 2 && (
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-center mb-3">
            <span className="text-xs bg-yellow-100 text-yellow-700 font-black px-3 py-1 rounded-full">{t("gc2.comboStreak", { n: combo })}</span>
          </motion.div>
        )}
        <AnimatePresence mode="wait">
          <motion.div key={current.en} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="bg-white rounded-3xl border-2 border-border p-8 text-center mb-6 shadow-sm">
            <p className="text-xs font-bold text-muted-foreground mb-2 uppercase">{t("gc2.pickByMeaning")}</p>
            <p className="text-4xl mb-2">{current.emoji}</p>
            <p className="text-2xl font-black text-primary">{current.ko}</p>
          </motion.div>
        </AnimatePresence>
        <div className="grid grid-cols-2 gap-3">
          {options.map((opt) => {
            const isCorrect = opt.en === current.en;
            const isSelected = selected === opt.en;
            let cls = "bg-white border-2 border-border";
            if (selected !== null) {
              if (isCorrect) cls = "bg-green-50 border-2 border-green-400";
              else if (isSelected) cls = "bg-red-50 border-2 border-red-400";
            }
            return (
              <motion.button key={opt.en} whileTap={{ scale: 0.97 }} onClick={() => handleSelect(opt)}
                className={`${cls} rounded-2xl p-4 text-center font-black text-primary text-base transition-all`}>
                {opt.en}
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}