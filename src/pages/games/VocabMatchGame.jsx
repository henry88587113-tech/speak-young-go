import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useOutletContext } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { CURRICULUM, getWordsForGrade } from "../../lib/gameData";
import GameComplete from "../../components/games/GameComplete";
import GameStageShell, { GameOptionButton, GameQuestionCard, GameFeedbackBanner } from "../../components/games/GameStageShell";
import { useGameTutorial } from "@/hooks/useGameTutorial";
import { ref, set, remove, onValue, off } from "firebase/database";
import { db } from "@/lib/firebase";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { useI18n } from "@/lib/i18n";
import { gameLevelFromParam } from "@/lib/levelFilter";
import { studyKeyOf, readStudyResume, writeStudyResume, clearStudyResume, useClearStudyOnLeave } from "@/lib/studyResume";

const TIME_LIMIT = 7;

// ?level=beginner|intermediate|advanced 로 고른 난이도의 단어 풀을 연결한다.
// (예전에는 ?level 을 무시하고 늘 elem34 초급 단어만 내보냈다 — 2026-12-17 수정)
function wordsForGameLevel(level) {
  if (level <= 3) return [...CURRICULUM.elem34.words];
  if (level <= 6) return [...CURRICULUM.mid1.words, ...CURRICULUM.mid2.words, ...CURRICULUM.mid3.words];
  return [...CURRICULUM.high.words, ...CURRICULUM.toeic.words];
}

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
  const curriculumId = searchParams.get("curriculum") || "";
  const grade = searchParams.get("grade") || "";
  const mode = searchParams.get("mode") || "study";
  const isTeamMode = mode === "team";
  const isSoloMode = mode === "solo";
  const isStudyMode = mode === "study";
  const roomId = searchParams.get("room") || "";
  const myId   = user?.id || "";
  const levelNum = gameLevelFromParam(searchParams.get("level"), user?.level || 1);
  // 학교교재 탭에서 온 경우(?category=school&grade=elem34|elem56…)는 그 학년 단어장을 그대로 쓴다.
  // (예전에는 grade 를 무시해 초등 5~6 탭에서도 초등 3~4 단어만 나왔다 — 2026-12-18 수정)
  const curr = curriculumId ? CURRICULUM[curriculumId] : (getWordsForGrade(grade) ? CURRICULUM[grade] : null);
  const words = useMemo(
    () => (curr?.words?.length ? curr.words : wordsForGameLevel(levelNum)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [curriculumId, grade, levelNum],
  );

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
  const [incorrect, setIncorrect] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT);
  const [round, setRound] = useState(0);
  const [total, setTotal] = useState(10);
  const [finished, setFinished] = useState(false);
  const [wrongWords, setWrongWords] = useState([]);
  const [opponentLeft, setOpponentLeft] = useState(false);
  // 🎮 인터랙티브 튜토리얼 — 첫 문제가 뜰 때 처음 1번 자동 표시 · [?] 다시보기
  const tutorial = useGameTutorial("vocab_match", {
    ready: !finished && Boolean(current),
    liveMatch: Boolean(roomId) || isTeamMode || isSoloMode, // 🎮 실시간 대결방은 자동 팝업 OFF · [?] 수동만
  });

  const gameStartTimeRef = useRef(Date.now());
  // 학습(study) 모드 — 새로고침(F5) 이어하기
  const studyKey = isStudyMode ? studyKeyOf(["vocab-match", user?.id || "guest", curriculumId || grade || levelNum]) : "";
  const resumeRef = useRef(undefined);
  if (resumeRef.current === undefined) resumeRef.current = studyKey ? readStudyResume(studyKey) : null;
  useClearStudyOnLeave(studyKey, isStudyMode);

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
    setOptions(next.fixedOptions || makeOptions(next, words));
    setSelected(null);
    setTimeLeft(TIME_LIMIT);
    setQueue(q.slice(1));
  }, [words]);

  useEffect(() => {
    const saved = resumeRef.current;
    if (saved && saved.current) {
      resumeRef.current = null;
      setCurrent(saved.current);
      setOptions(Array.isArray(saved.options) ? saved.options : (saved.current.fixedOptions || makeOptions(saved.current, words)));
      setQueue(Array.isArray(saved.queue) ? saved.queue : []);
      setRound(Number(saved.round) || 1);
      setTotal(Number(saved.total) || 10);
      setScore(Number(saved.score) || 0); scoreRef.current = Number(saved.score) || 0;
      setCorrect(Number(saved.correct) || 0); correctRef.current = Number(saved.correct) || 0;
      setIncorrect(Number(saved.incorrect) || 0);
      setCombo(Number(saved.combo) || 0);
      setWrongWords(Array.isArray(saved.wrongWords) ? saved.wrongWords : []);
      setSelected(null);
      setFinished(false);
      setTimeLeft(TIME_LIMIT);
      return;
    }
    const shuffled = [...words].sort(() => Math.random() - 0.5).slice(0, total);
    const q = shuffled.slice(1);
    setCurrent(shuffled[0]);
    setOptions(makeOptions(shuffled[0], words));
    setQueue(q);
    setRound(1);
  }, []);

  // 학습 모드 — 진행 저장/완료 시 삭제
  useEffect(() => {
    if (!studyKey || !isStudyMode) return;
    if (!current) return;
    if (finished) { clearStudyResume(studyKey); return; }
    writeStudyResume(studyKey, { current, options, queue, round, total, score, correct, incorrect, combo, wrongWords });
  }, [studyKey, isStudyMode, current, options, queue, round, total, score, correct, incorrect, combo, wrongWords, finished]);

  useEffect(() => {
    if (!current || selected !== null || finished) return;
    if (isStudyMode) return; // 학습 모드 — 타이머 없음
    if (tutorial.open) return; // 🎮 튜토리얼이 열린 동안 제한시간 타이머 일시정지(닫힌 뒤 남은 시간부터)
    if (timeLeft <= 0) {
      setSelected("__timeout__");
      setCombo(0);
      setIncorrect((n) => n + 1);
      answersRef.current.push({
        question_index: round - 1,
        user_answer: "",
        response_time_ms: TIME_LIMIT * 1000,
        word: current?.en || "",
      });
      setWrongWords(p => [...p, { emoji: current.emoji, correct: current.en, userAnswer: t("gc2.timeout"), prompt: current.ko, choices: options.map(o => o.en), item: current, explanation: `${current.ko} = ${current.en}` }]);
      setTimeout(() => { setRound(r => r + 1); loadNext(queue); }, 1000);
      return;
    }
    const timerId = setTimeout(() => setTimeLeft(p => p - 1), 1000);
    return () => clearTimeout(timerId);
  }, [timeLeft, current, selected, finished, tutorial.open]);

  const handleSelect = (opt) => {
    if (selected !== null) return;
    setSelected(opt.en);
    const isCorrect = opt.en === current.en;
    if (isCorrect) {
      const newCombo = combo + 1;
      setCombo(newCombo);
      const bonus = newCombo >= 3 ? 30 : 0;
      const newScore = score + 100 + bonus + (isStudyMode ? 0 : timeLeft * 5);
      scoreRef.current = newScore;
      correctRef.current += 1;
      setScore(newScore);
      setCorrect(c => c + 1);
    } else {
      setCombo(0);
      setIncorrect((n) => n + 1);
      setWrongWords(p => [...p, { emoji: current.emoji, correct: current.en, userAnswer: opt.en, prompt: current.ko, choices: options.map(o => o.en), item: current, explanation: `${current.ko} = ${current.en}` }]);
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

  const restartWrongOnly = () => {
    if (wrongWords.length === 0) return;
    const retry = wrongWords.map((ww) => {
      const base = ww.item || { en: ww.correct, ko: ww.prompt || "", emoji: ww.emoji || "📚" };
      let names = Array.isArray(ww.choices) && ww.choices.length >= 2 ? ww.choices : [ww.correct, ww.userAnswer];
      names = Array.from(new Set(names.filter(Boolean)));
      while (names.length < 2) names.push(`${ww.correct} `);
      const fixedOptions = names.slice(0, 4).map((en) => (en === base.en ? base : { en, ko: "", emoji: "📚" }));
      return { ...base, fixedOptions: fixedOptions.sort(() => Math.random() - 0.5) };
    }).sort(() => Math.random() - 0.5);
    setFinished(false);
    if (studyKey) clearStudyResume(studyKey);
    setTotal(retry.length);
    setRound(1);
    setScore(0); scoreRef.current = 0; setCorrect(0); correctRef.current = 0; setIncorrect(0); setCombo(0);
    setWrongWords([]); setSelected(null); setTimeLeft(TIME_LIMIT);
    setCurrent(retry[0]);
    setOptions(retry[0].fixedOptions || makeOptions(retry[0], words));
    setQueue(retry.slice(1));
  };

  if (finished) {
    return (
      <GameComplete
        score={score} correct={correct} total={total}
        wrongWords={wrongWords} gameType="vocab-match"
        onRestart={() => window.location.reload()}
        onRestartWrongOnly={restartWrongOnly}
      />
    );
  }

  if (!current) return null;

  const isCorrectSel = selected === current.en;
  const feedbackNode = selected ? (
    <GameFeedbackBanner
      type={isCorrectSel ? "success" : "danger"}
      title={isCorrectSel ? "정답이에요! 🎉" : `아쉬워요! 정답은 "${current.en}"`}
      desc={`${current.ko} = ${current.en}`}
    />
  ) : null;

  return (
    <GameStageShell
      title="단어 매치" emoji="🎯" score={score} combo={combo}
      subtitle="뜻에 맞는 영어 단어를 고르세요"
      current={round} total={total}
      correctCount={correct} incorrectCount={incorrect}
      timer={isStudyMode ? undefined : timeLeft} isExamMode={!isStudyMode}
      feedback={feedbackNode}
      gameType="vocab-match"
      testId="vocabmatch-stage"
      tutorial={tutorial}
      footer={<span style={{ fontSize: 13, fontWeight: 700, color: "var(--g-sub)" }}>{isStudyMode ? "시간 제한 없이 풀어 보세요" : `⏱ 남은 시간 ${timeLeft}초`}</span>}
    >
      {isTeamMode && opponentLeft && <GameFeedbackBanner type="danger" title={t("gc2.opponentLeft")} />}
      {!isStudyMode && (
        <div className="gtime-track" aria-hidden="true">
          <div className={`gtime-fill ${timeLeft <= 2 ? "is-low" : ""}`} style={{ width: `${(timeLeft / TIME_LIMIT) * 100}%` }} />
        </div>
      )}
      <AnimatePresence mode="wait">
        <motion.div key={current.en} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
          <GameQuestionCard
            chip={t("gc2.pickByMeaning")}
            chips={[{ label: `Q${round} / ${total}`, plain: true }]}
          >
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 52, lineHeight: 1 }}>{current.emoji}</div>
              <p className="gq-big" data-testid="vocabmatch-prompt" data-tutorial="vocabmatch-prompt">{current.ko}</p>
            </div>
          </GameQuestionCard>
          <div className="gopt-grid" data-tutorial="vocabmatch-choices">
            {options.map((opt, idx) => {
              const isCorrect = opt.en === current.en;
              const isSel = selected === opt.en;
              let state = "idle";
              if (selected !== null) {
                if (isCorrect) state = "correct";
                else if (isSel) state = "wrong";
                else state = "dim";
              }
              return (
                <GameOptionButton
                  key={opt.en}
                  label={opt.en}
                  index={idx}
                  state={state}
                  showTag={selected !== null && isCorrect ? "정답" : selected !== null && isSel ? "내가 고른 답" : undefined}
                  onClick={() => handleSelect(opt)}
                  disabled={selected !== null}
                  testId={`vocabmatch-option-${idx}`}
                />
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </GameStageShell>
  );
}
