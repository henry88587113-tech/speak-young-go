import React, { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useOutletContext } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import GameComplete from "../../components/games/GameComplete";
import GameStageShell, { GameOptionButton, GameQuestionCard, GameFeedbackBanner } from "../../components/games/GameStageShell";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { useI18n } from "@/lib/i18n";
import { studyKeyOf, readStudyResume, writeStudyResume, clearStudyResume, useClearStudyOnLeave } from "@/lib/studyResume";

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
  const mode = searchParams.get("mode") || "study";
  const isStudyMode = mode === "study";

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
  // 학습(study) 모드 — 새로고침(F5) 이어하기
  const studyKey = isStudyMode ? studyKeyOf(["synonym-hunt", user?.id || "guest", curriculumId]) : "";
  const resumeRef = useRef(undefined);
  if (resumeRef.current === undefined) resumeRef.current = studyKey ? readStudyResume(studyKey) : null;
  useClearStudyOnLeave(studyKey, isStudyMode);
  const [correctCount, setCorrectCount] = useState(0);
  const [round, setRound] = useState(0);
  const [total, setTotal] = useState(10);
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
    setOptions(next.fixedOptions || buildOptions(next));
    setSelected(null);
    setTimeLeft(TIME_LIMIT);
    setQueue(q.slice(1));
  }, []);

  useEffect(() => {
    const saved = resumeRef.current;
    if (saved && saved.current) {
      resumeRef.current = null;
      setCurrent(saved.current);
      setOptions(Array.isArray(saved.options) ? saved.options : buildOptions(saved.current));
      setQueue(Array.isArray(saved.queue) ? saved.queue : []);
      setRound(Number(saved.round) || 1);
      setTotal(Number(saved.total) || 10);
      setScore(Number(saved.score) || 0); scoreRef.current = Number(saved.score) || 0;
      setCorrectCount(Number(saved.correctCount) || 0); correctRef.current = Number(saved.correctCount) || 0;
      setWrongWords(Array.isArray(saved.wrongWords) ? saved.wrongWords : []);
      setSelected(null);
      setFinished(false);
      setTimeLeft(TIME_LIMIT);
      return;
    }
    const data = getData(curriculumId);
    const shuffled = [...data].sort(() => Math.random() - 0.5).slice(0, total);
    setCurrent(shuffled[0]);
    setOptions(buildOptions(shuffled[0]));
    setQueue(shuffled.slice(1));
    setRound(1);
  }, []);

  // 학습 모드 — 진행 저장/완료 시 삭제
  useEffect(() => {
    if (!studyKey || !isStudyMode) return;
    if (!current) return;
    if (finished) { clearStudyResume(studyKey); return; }
    writeStudyResume(studyKey, { current, options, queue, round, total, score, correctCount, wrongWords });
  }, [studyKey, isStudyMode, current, options, queue, round, total, score, correctCount, wrongWords, finished]);

  useEffect(() => {
    if (!current || selected !== null || finished) return;
    if (isStudyMode) return; // 학습 모드 — 타이머 없음
    if (timeLeft <= 0) {
      setSelected("__timeout__");
      answersRef.current.push({
        question_index: round - 1,
        user_answer: "",
        response_time_ms: TIME_LIMIT * 1000,
        word: current?.word || "",
      });
      setWrongWords(p => [...p, { emoji: "🔎", correct: current.synonym, userAnswer: t("gc2.timeout"), prompt: `"${current.word}" (${current.ko})의 유의어는?`, choices: options, item: current, explanation: `${current.word} (${current.ko}) = ${current.synonym}` }]);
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
      const newScore = score + 100 + (isStudyMode ? 0 : timeLeft * 5);
      scoreRef.current = newScore;
      correctRef.current += 1;
      setScore(newScore);
      setCorrectCount(c => c + 1);
    } else {
      setWrongWords(p => [...p, { emoji: "🔎", correct: current.synonym, userAnswer: opt, prompt: `"${current.word}" (${current.ko})의 유의어는?`, choices: options, item: current, explanation: `${current.word} (${current.ko}) = ${current.synonym}` }]);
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

  const restartWrongOnly = () => {
    if (wrongWords.length === 0) return;
    const retry = wrongWords.map((ww) => {
      const base = ww.item || { word: ww.prompt || "", ko: "", synonym: ww.correct, distractors: [] };
      let opts = Array.isArray(ww.choices) && ww.choices.length >= 2 ? ww.choices : [ww.correct, ww.userAnswer];
      opts = Array.from(new Set(opts.filter(Boolean)));
      while (opts.length < 2) opts.push(`${ww.correct} `);
      return { ...base, fixedOptions: opts.slice(0, 4).sort(() => Math.random() - 0.5) };
    }).sort(() => Math.random() - 0.5);
    setFinished(false);
    if (studyKey) clearStudyResume(studyKey);
    setTotal(retry.length);
    setRound(1);
    setScore(0); scoreRef.current = 0; setCorrectCount(0); correctRef.current = 0;
    setWrongWords([]); setSelected(null); setTimeLeft(TIME_LIMIT);
    setCurrent(retry[0]);
    setOptions(retry[0].fixedOptions || buildOptions(retry[0]));
    setQueue(retry.slice(1));
  };

  if (finished) {
    return (
      <GameComplete
        score={score}
        correct={correctCount}
        total={total}
        wrongWords={wrongWords}
        gameType="synonym-hunt"
        onRestart={() => window.location.reload()}
        onRestartWrongOnly={restartWrongOnly}
      />
    );
  }

  if (!current) return null;

  const isCorrectSel = selected === current.synonym;
  const feedbackNode = selected ? (
    selected === "__timeout__" ? (
      <GameFeedbackBanner type="danger" title={`시간 초과! 정답은 "${current.synonym}"`} desc={`${current.word} (${current.ko}) = ${current.synonym}`} />
    ) : isCorrectSel ? (
      <GameFeedbackBanner type="success" title="정답이에요! 🎉" desc={`${current.word} (${current.ko}) = ${current.synonym}`} />
    ) : (
      <GameFeedbackBanner type="danger" title={`아쉬워요! 정답은 "${current.synonym}"`} desc={`${current.word} (${current.ko}) = ${current.synonym}`} />
    )
  ) : null;

  return (
    <GameStageShell
      title="유의어 사냥" emoji="🔎" score={score}
      subtitle="밑줄 친 단어와 뜻이 가장 비슷한 말을 고르세요"
      current={round} total={total}
      correctCount={correctCount} incorrectCount={Math.max(0, round - 1 - correctCount)}
      timer={isStudyMode ? undefined : timeLeft} isExamMode={!isStudyMode}
      feedback={feedbackNode}
      testId="synonym-stage"
      footer={<span style={{ fontSize: 13, fontWeight: 700, color: "var(--g-sub)" }}>{isStudyMode ? "시간 제한 없이 풀어 보세요" : `⏱ 남은 시간 ${timeLeft}초`}</span>}
    >
      {!isStudyMode && (
        <div className="gtime-track" aria-hidden="true">
          <div className={`gtime-fill ${timeLeft <= 3 ? "is-low" : ""}`} style={{ width: `${(timeLeft / TIME_LIMIT) * 100}%` }} />
        </div>
      )}
      <AnimatePresence mode="wait">
        <motion.div key={current.word} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
          <GameQuestionCard
            chip={t("gc2.pickSynonym")}
            chips={[{ label: `Q${round} / ${total}`, plain: true }]}
          >
            <div style={{ textAlign: "center" }}>
              <p className="gq-big" data-testid="synonym-prompt">{current.word}</p>
              <p className="gq-sub">{current.ko}</p>
            </div>
          </GameQuestionCard>
          <div className="gopt-grid">
            {options.map((opt, idx) => {
              const isCorrect = opt === current.synonym;
              const isSel = selected === opt;
              let state = "idle";
              if (selected !== null) {
                if (isCorrect) state = "correct";
                else if (selected !== "__timeout__" && isSel) state = "wrong";
                else state = "dim";
              }
              return (
                <GameOptionButton
                  key={opt}
                  label={opt}
                  index={idx}
                  state={state}
                  showTag={selected !== null && isCorrect ? "정답" : selected !== null && selected !== "__timeout__" && isSel ? "내가 고른 답" : undefined}
                  onClick={() => handleSelect(opt)}
                  disabled={selected !== null}
                  testId={`synonym-option-${idx}`}
                />
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </GameStageShell>
  );
}
