import React, { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useOutletContext } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import GameComplete from "../../components/games/GameComplete";
import GameStageShell, { GameOptionButton, GameQuestionCard, GameFeedbackBanner } from "../../components/games/GameStageShell";
import { useGameTutorial } from "@/hooks/useGameTutorial";
import { saveGameResult, generateGameSessionId, startGameSession } from "@/lib/saveGameResult";
import { useI18n } from "@/lib/i18n";
import { gameLevelFromParam } from "@/lib/levelFilter";
import { studyKeyOf, readStudyResume, writeStudyResume, clearStudyResume, useClearStudyOnLeave } from "@/lib/studyResume";

const TIME_LIMIT = 10;

const SYNONYM_DATA = {
  // 초등 3~4 / 5~6 · 중1·중2 — GameHub 난이도(초급/중급)에서 온 학생에게 고등 단어가 나오지 않게
  // 학년·난이도별 세트를 둔다. (2026-12-18: 예전에는 ?level=beginner 여도 늘 high(수능) 단어가 나왔다)
  elem34: [
    { word: "happy", ko: "행복한", synonym: "glad", distractors: ["sad", "angry", "tired"] },
    { word: "big", ko: "큰", synonym: "large", distractors: ["small", "short", "thin"] },
    { word: "small", ko: "작은", synonym: "little", distractors: ["big", "large", "tall"] },
    { word: "fast", ko: "빠른", synonym: "quick", distractors: ["slow", "late", "weak"] },
    { word: "smart", ko: "똑똑한", synonym: "clever", distractors: ["silly", "slow", "lazy"] },
    { word: "begin", ko: "시작하다", synonym: "start", distractors: ["finish", "stop", "end"] },
    { word: "talk", ko: "말하다", synonym: "speak", distractors: ["listen", "hear", "walk"] },
    { word: "look", ko: "보다", synonym: "see", distractors: ["smell", "touch", "taste"] },
    { word: "like", ko: "좋아하다", synonym: "enjoy", distractors: ["hate", "dislike", "miss"] },
    { word: "close", ko: "닫다", synonym: "shut", distractors: ["open", "push", "pull"] },
  ],
  elem56: [
    { word: "beautiful", ko: "아름다운", synonym: "pretty", distractors: ["ugly", "dirty", "noisy"] },
    { word: "difficult", ko: "어려운", synonym: "hard", distractors: ["easy", "simple", "soft"] },
    { word: "discover", ko: "발견하다", synonym: "find", distractors: ["hide", "lose", "forget"] },
    { word: "journey", ko: "여행", synonym: "trip", distractors: ["rest", "meal", "game"] },
    { word: "quiet", ko: "조용한", synonym: "silent", distractors: ["loud", "noisy", "fast"] },
    { word: "answer", ko: "대답하다", synonym: "reply", distractors: ["ask", "question", "talk"] },
    { word: "choose", ko: "고르다", synonym: "pick", distractors: ["drop", "throw", "lose"] },
    { word: "mistake", ko: "실수", synonym: "error", distractors: ["success", "prize", "plan"] },
    { word: "protect", ko: "보호하다", synonym: "guard", distractors: ["hurt", "break", "waste"] },
    { word: "begin", ko: "시작하다", synonym: "start", distractors: ["finish", "stop", "end"] },
  ],
  mid1: [
    { word: "achieve", ko: "성취하다", synonym: "accomplish", distractors: ["fail", "forget", "lose"] },
    { word: "believe", ko: "믿다", synonym: "trust", distractors: ["doubt", "deny", "ignore"] },
    { word: "challenge", ko: "도전", synonym: "difficulty", distractors: ["ease", "rest", "prize"] },
    { word: "develop", ko: "발전시키다", synonym: "grow", distractors: ["shrink", "stop", "break"] },
    { word: "encourage", ko: "격려하다", synonym: "support", distractors: ["discourage", "blame", "stop"] },
    { word: "fantastic", ko: "환상적인", synonym: "wonderful", distractors: ["terrible", "boring", "awful"] },
    { word: "grateful", ko: "감사하는", synonym: "thankful", distractors: ["ungrateful", "angry", "sad"] },
    { word: "honest", ko: "정직한", synonym: "truthful", distractors: ["dishonest", "false", "rude"] },
    { word: "important", ko: "중요한", synonym: "significant", distractors: ["minor", "useless", "silly"] },
    { word: "journey", ko: "여정", synonym: "trip", distractors: ["rest", "meal", "game"] },
  ],
  mid2: [
    { word: "accomplish", ko: "성취하다", synonym: "achieve", distractors: ["fail", "lose", "forget"] },
    { word: "brilliant", ko: "훌륭한", synonym: "excellent", distractors: ["dull", "awful", "weak"] },
    { word: "consequence", ko: "결과", synonym: "result", distractors: ["choice", "plan", "dream"] },
    { word: "demonstrate", ko: "증명하다", synonym: "show", distractors: ["hide", "forget", "refuse"] },
    { word: "enthusiasm", ko: "열정", synonym: "passion", distractors: ["boredom", "sadness", "anger"] },
    { word: "fascinating", ko: "매혹적인", synonym: "interesting", distractors: ["boring", "awful", "plain"] },
    { word: "generous", ko: "관대한", synonym: "unselfish", distractors: ["selfish", "mean", "greedy"] },
    { word: "highlight", ko: "강조하다", synonym: "emphasize", distractors: ["hide", "ignore", "delete"] },
    { word: "innovative", ko: "혁신적인", synonym: "creative", distractors: ["old", "common", "dull"] },
    { word: "justify", ko: "정당화하다", synonym: "defend", distractors: ["blame", "ask", "tell"] },
  ],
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
  const grade = searchParams.get("grade") || "";
  const mode = searchParams.get("mode") || "study";
  const isStudyMode = mode === "study";
  // 팀 대결의 curriculum 이 우선, 없으면 학교교재 학년(grade), 그것도 없으면 난이도(?level)로 학년 세트를 고른다.
  const levelNum = gameLevelFromParam(searchParams.get("level"), user?.level || 1);
  const curriculumId = searchParams.get("curriculum")
    || (SYNONYM_DATA[grade] ? grade : "")
    || (levelNum <= 2 ? "elem34" : levelNum <= 3 ? "elem56" : levelNum <= 4 ? "mid1" : levelNum <= 5 ? "mid2" : levelNum <= 6 ? "mid3" : levelNum <= 8 ? "high" : "toeic");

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
  // 🎮 인터랙티브 튜토리얼 — 첫 문제가 뜰 때 처음 1번 자동 표시 · [?] 다시보기 (게임 완료 화면은 ready=false)
  const tutorial = useGameTutorial("synonym_hunt", { ready: !finished && Boolean(current) });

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
    if (tutorial.open) return; // 🎮 튜토리얼이 열린 동안 제한시간 타이머 일시정지(닫힌 뒤 남은 시간부터)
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
  }, [timeLeft, current, selected, finished, tutorial.open]);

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
      gameType="synonym-hunt"
      testId="synonym-stage"
      tutorial={tutorial}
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
              <p className="gq-big" data-testid="synonym-prompt" data-tutorial="synonym-prompt"><u className="underline underline-offset-4 decoration-2">{current.word}</u></p>
              {/* 🃏 2026-12-26 TOP5 #4 — 한국어 뜻은 답을 고른 뒤에만 공개(답 전에는 단어만 보여 준다). */}
              {selected ? <p className="gq-sub" data-testid="synonym-meaning">{current.ko}</p> : null}
            </div>
          </GameQuestionCard>
          <div className="gopt-grid" data-tutorial="synonym-choices">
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
