import React, { useState, useEffect, useRef, useCallback } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Lightbulb, CheckCircle, XCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import GameStageShell, { GameQuestionCard, GameFeedbackBanner, GameStageButton } from "../../components/games/GameStageShell";
import { useGameTutorial } from "@/hooks/useGameTutorial";
import GameComplete from "../../components/games/GameComplete";
import { saveGameResult } from "../../lib/saveGameResult";
import { shuffleArray } from "../../lib/gameData";
import { levelToDbLevel } from "../../lib/gameContentLoader";
import { gameLevelFromParam } from "../../lib/levelFilter";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import { useI18n } from "@/lib/i18n";
import { studyKeyOf, readStudyResume, writeStudyResume, clearStudyResume, useClearStudyOnLeave } from "@/lib/studyResume";

// ── 샘플 데이터 ────────────────────────────────────────────────────────────
const SAMPLE_SETS = [
  {
    step1_ko:"나는 먹는다.", step1_en:"I eat.", step1_alts:["I am eating."],
    step2_ko:"나는 밥을 먹는다.", step2_en:"I eat rice.", step2_alts:["I am eating rice."],
    step3_ko:"나는 식당에서 밥을 먹는다.", step3_en:"I eat rice at a restaurant.",
    step4_ko:"나는 친구랑 식당에서 밥을 먹는다.", step4_en:"I eat rice at a restaurant with my friend.",
    step5_ko:"나는 어제 친구랑 식당에서 밥을 먹었다.", step5_en:"I ate rice at a restaurant with my friend yesterday.",
    korean_pronunciation: "",
  },
  {
    step1_ko:"나는 간다.", step1_en:"I go.", step1_alts:["I am going.", "I'm going."],
    step2_ko:"나는 학교에 간다.", step2_en:"I go to school.", step2_alts:["I am going to school."],
    step3_ko:"나는 매일 학교에 간다.", step3_en:"I go to school every day.",
    step4_ko:"나는 매일 버스로 학교에 간다.", step4_en:"I go to school by bus every day.",
    step5_ko:"나는 매일 아침 버스로 학교에 간다.", step5_en:"I go to school by bus every morning.",
    korean_pronunciation: "",
  },
  {
    step1_ko:"나는 공부한다.", step1_en:"I study.", step1_alts:["I am studying."],
    step2_ko:"나는 영어를 공부한다.", step2_en:"I study English.", step2_alts:["I am studying English."],
    step3_ko:"나는 매일 영어를 공부한다.", step3_en:"I study English every day.",
    step4_ko:"나는 도서관에서 매일 영어를 공부한다.", step4_en:"I study English at the library every day.",
    step5_ko:"나는 시험을 위해 도서관에서 매일 영어를 공부한다.", step5_en:"I study English at the library every day for the exam.",
    korean_pronunciation: "",
  },
];

// DB 레코드를 steps 배열로 변환
function toSteps(rec) {
  return [
    { ko: rec.step1_ko, en: rec.step1_en, alts: rec.step1_alts || [] },
    { ko: rec.step2_ko, en: rec.step2_en, alts: rec.step2_alts || [] },
    { ko: rec.step3_ko, en: rec.step3_en, alts: rec.step3_alts || [] },
    { ko: rec.step4_ko, en: rec.step4_en, alts: rec.step4_alts || [] },
    { ko: rec.step5_ko, en: rec.step5_en, alts: rec.step5_alts || [] },
  ].filter(s => s.ko && s.en);
}

async function loadSets({ userLevel, category, grade }) {
  try {
    const dbLevel = levelToDbLevel(userLevel);
    const query = category === "school" && grade
      ? { game_type: "pattern-expansion", category: "school", grade, is_active: true }
      : { game_type: "pattern-expansion", level: dbLevel, category: "english", is_active: true };
    const dbData = await base44.entities.GameContent.filter(query);
    if (dbData.length >= 3) {
      return shuffleArray(dbData).map(rec => ({
        ...rec,
        steps: toSteps(rec),
        korean_pronunciation: rec.korean_pronunciation || "",
      }));
    }
  } catch (e) {
    console.warn("DB 로드 실패, 샘플 데이터 사용:", e);
  }
  if (isPdfOnlyMode()) return null;
  return shuffleArray(SAMPLE_SETS).map(rec => ({
    ...rec,
    steps: toSteps(rec),
  }));
}

export default function PatternExpansionGame() {
  const { t } = useI18n();
  const { user } = useOutletContext();
  const [searchParams] = useSearchParams();
  const category = searchParams.get("category") || "english";
  const grade = searchParams.get("grade") || "";
  const gameLevel = gameLevelFromParam(searchParams.get("level"), user?.level || 1);
  // 새로고침(F5) 이어하기
  const studyKey = studyKeyOf(["pattern-expansion", user?.id || "guest", gameLevel, category, grade || "-"]);
  const resumeRef = useRef(undefined);
  if (resumeRef.current === undefined) resumeRef.current = readStudyResume(studyKey);
  const resumePendingRef = useRef(Boolean(resumeRef.current?.sets?.length));
  useClearStudyOnLeave(studyKey, true);

  const [sets, setSets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [setIdx, setSetIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState(null); // null | 'correct' | 'wrong'
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [noContent, setNoContent] = useState(false);
  const [wrongWords, setWrongWords] = useState([]);

  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const wrongWordsRef = useRef([]);
  // 🎮 인터랙티브 튜토리얼 — 첫 문제가 뜰 때 처음 1번 자동 표시 · [?] 다시보기
  const tutorial = useGameTutorial("pattern_expansion", {
    ready: !noContent && !loading && !isComplete && sets.length > 0,
  });
  const savedRef = useRef(false);
  const gameStartTime = useRef(Date.now());
  const inputRef = useRef(null);

  const generate = useCallback(async () => {
    setLoading(true);
    setNoContent(false);
    // 새로고침(F5)으로 돌아온 판 — 저장된 세트·단계·점수로 이어 간다.
    if (resumePendingRef.current && Array.isArray(resumeRef.current?.sets) && resumeRef.current.sets.length) {
      const saved = resumeRef.current;
      resumePendingRef.current = false;
      setSets(saved.sets);
      setSetIdx(Number(saved.setIdx) || 0);
      setStepIdx(Number(saved.stepIdx) || 0);
      setInput(""); setFeedback(null); setShowHint(false);
      setScore(Number(saved.score) || 0); setCorrectCount(Number(saved.correctCount) || 0); setWrongCount(Number(saved.wrongCount) || 0);
      setWrongWords(Array.isArray(saved.wrongWords) ? saved.wrongWords : []); setIsComplete(false);
      scoreRef.current = Number(saved.score) || 0; correctRef.current = Number(saved.correctCount) || 0;
      wrongWordsRef.current = Array.isArray(saved.wrongWords) ? saved.wrongWords : []; savedRef.current = false;
      gameStartTime.current = Date.now();
      setLoading(false);
      return;
    }
    const data = await loadSets({ userLevel: gameLevel, category, grade });
    if (!data) { setNoContent(true); setLoading(false); return; }
    setSets(data);
    setSetIdx(0); setStepIdx(0); setInput(""); setFeedback(null);
    setShowHint(false); setScore(0); setCorrectCount(0); setWrongCount(0);
    setWrongWords([]); setIsComplete(false);
    scoreRef.current = 0; correctRef.current = 0;
    wrongWordsRef.current = []; savedRef.current = false;
    gameStartTime.current = Date.now();
    setLoading(false);
  }, [gameLevel, category, grade]);

  useEffect(() => { generate(); }, [generate]);
  useEffect(() => { if (!feedback && !loading) inputRef.current?.focus(); }, [stepIdx, setIdx, feedback, loading]);

  // 진행 저장/완료 시 삭제
  useEffect(() => {
    if (!studyKey) return;
    if (!sets.length) return;
    if (isComplete) { clearStudyResume(studyKey); return; }
    writeStudyResume(studyKey, { sets, setIdx, stepIdx, score, correctCount, wrongCount, wrongWords });
  }, [studyKey, sets, setIdx, stepIdx, score, correctCount, wrongCount, wrongWords, isComplete]);

  const currentSet = sets[setIdx];
  const currentStep = currentSet?.steps[stepIdx];
  const totalSteps = sets.reduce((s, r) => s + (r.steps?.length || 5), 0);
  const completedSteps = sets.slice(0, setIdx).reduce((s, r) => s + (r.steps?.length || 5), 0) + stepIdx;

  const saveResult = useCallback(() => {
    if (savedRef.current || !user) return;
    savedRef.current = true;
    const timeSpent = Math.round((Date.now() - gameStartTime.current) / 1000);
    saveGameResult({
      userId: user.id,
      gameType: "pattern-expansion",
      score: scoreRef.current,
      correctCount: correctRef.current,
      totalCount: totalSteps,
      wrongWords: wrongWordsRef.current.map(w => w.correct),
      timeSpentSeconds: timeSpent,
      isExam: false,
      level: String(gameLevel),
    });
  }, [user, totalSteps]);

  const goNext = useCallback(() => {
    const nextStep = stepIdx + 1;
    const stepsInSet = currentSet?.steps?.length || 5;
    if (nextStep >= stepsInSet) {
      const nextSet = setIdx + 1;
      if (nextSet >= sets.length) {
        setIsComplete(true);
        saveResult();
      } else {
        setSetIdx(nextSet);
        setStepIdx(0);
      }
    } else {
      setStepIdx(nextStep);
    }
    setInput("");
    setFeedback(null);
    setShowHint(false);
  }, [stepIdx, setIdx, sets, currentSet, saveResult]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (feedback || !currentStep) return;

    // 문장 끝 마침표·대소문자·띄어쓰기 차이와, 뜻이 같은 다른 시제 표현(예: 나는 간다 → I am going.)도 인정한다.
    const normAnswer = (text) => String(text || "").trim().toLowerCase().replace(/\s+/g, " ").replace(/[.!?]+$/, "");
    const accepted = [currentStep.en, ...(currentStep.alts || [])].map(normAnswer);
    const isCorrect = accepted.includes(normAnswer(input));

    setFeedback(isCorrect ? "correct" : "wrong");

    if (isCorrect) {
      const pts = showHint ? 50 : 100;
      scoreRef.current += pts;
      correctRef.current += 1;
      setScore(scoreRef.current);
      setCorrectCount(correctRef.current);
    } else {
      setWrongCount(c => c + 1);
      const newWrong = {
        word: currentStep.ko,
        ko: currentStep.ko,
        emoji: "📈",
        userAnswer: input,
        correct: currentStep.en,
        prompt: `${currentStep.ko} → 영어 문장으로 (문장 늘리기 ${stepIdx + 1}단계)`,
        explanation: `${currentStep.ko} = ${currentStep.en}`,
      };
      wrongWordsRef.current = [...wrongWordsRef.current, newWrong];
      setWrongWords([...wrongWordsRef.current]);
    }

    setTimeout(goNext, isCorrect ? 1000 : 1800);
  };

  if (noContent) return <NoContentMessage gameName="문장 늘리기" />;

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
        <p className="text-muted-foreground text-sm">{t("gc2.loading")}</p>
      </div>
    </div>
  );

  const restartWrongOnly = () => {
    if (wrongWords.length === 0) return;
    if (studyKey) clearStudyResume(studyKey);
    resumePendingRef.current = false;
    const retrySets = wrongWords.map((ww) => ({
      steps: [{ ko: ww.ko || ww.prompt || "", en: ww.correct }],
      korean_pronunciation: "",
    }));
    setSets(retrySets);
    setSetIdx(0); setStepIdx(0); setInput(""); setFeedback(null);
    setShowHint(false); setScore(0); setCorrectCount(0); setWrongCount(0);
    setWrongWords([]); setIsComplete(false);
    scoreRef.current = 0; correctRef.current = 0;
    wrongWordsRef.current = []; savedRef.current = false;
    gameStartTime.current = Date.now();
  };

  if (isComplete) return (
    <GameComplete
      score={scoreRef.current}
      correct={correctRef.current}
      total={totalSteps}
      wrongWords={wrongWords}
      gameType="pattern-expansion"
      onRestart={() => { if (studyKey) clearStudyResume(studyKey); resumePendingRef.current = false; generate(); }}
      onRestartWrongOnly={restartWrongOnly}
    />
  );

  if (!currentSet || !currentStep) return null;

  const stepsInSet = currentSet.steps.length;
  const feedbackNode = feedback === "correct" ? (
    <GameFeedbackBanner type="success" title="정답이에요! 🎉" desc={currentStep.en} />
  ) : feedback === "wrong" ? (
    <GameFeedbackBanner type="danger" title={`아쉬워요! 정답은 "${currentStep.en}"`} desc={currentStep.ko} />
  ) : null;

  return (
    <GameStageShell
      title="문장 확장 훈련" emoji="📈" score={score}
      subtitle="한국어 문장을 영어 문장으로 늘려 써 보세요"
      current={completedSteps + 1} total={totalSteps}
      correctCount={correctCount} incorrectCount={wrongCount}
      feedback={feedbackNode}
      gameType="pattern-expansion"
      testId="patternexpansion-stage"
      tutorial={tutorial}
      footer={<span style={{ fontSize: 13, fontWeight: 700, color: "var(--g-sub)" }}>한국어 뜻과 이전 단계 문장을 참고해 영어 문장을 완성하세요</span>}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={`${setIdx}-${stepIdx}`}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
        >
          {/* 단계 도트 바 */}
          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            {currentSet.steps.map((_, i) => (
              <div key={i} style={{
                height: 8, flex: 1, borderRadius: 99,
                background: i < stepIdx ? "var(--g-accent)" : i === stepIdx ? "var(--g-accent-2)" : "var(--g-border)",
              }} />
            ))}
          </div>

          <GameQuestionCard
            chip={t("gc2.stepOf", { a: stepIdx + 1, b: stepsInSet })}
            chips={[{ label: `Q${completedSteps + 1} / ${totalSteps}`, plain: true }]}
          >
            <p className="gq-prompt" data-testid="patternexpansion-prompt" data-tutorial="patternexpansion-prompt" style={{ textAlign: "center" }}>{currentStep.ko}</p>
            {currentSet.korean_pronunciation && stepIdx === 0 && (
              <p className="gq-sub" style={{ textAlign: "center" }}>🔊 {currentSet.korean_pronunciation}</p>
            )}
            {stepIdx > 0 && (
              <div style={{ marginTop: 14, textAlign: "center" }}>
                <p style={{ fontSize: 12, fontWeight: 700, color: "var(--g-sub)", margin: "0 0 4px" }}>{t("gc2.prevStep")}</p>
                <p style={{ display: "inline-block", fontSize: 16, fontWeight: 700, color: "var(--g-accent-text)", background: "var(--g-accent-soft)", borderRadius: 12, padding: "8px 14px", margin: 0 }}>
                  {currentSet.steps[stepIdx - 1].en}
                </p>
              </div>
            )}
          </GameQuestionCard>

          <form onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder={t("gc2.typeSentence")}
              className={`ginput ${feedback === "correct" ? "is-correct" : feedback === "wrong" ? "is-wrong" : ""}`}
              disabled={!!feedback}
              data-testid="patternexpansion-input"
              data-tutorial="patternexpansion-input"
            />
            <GameStageButton type="submit" variant="primary" size="lg" block disabled={!!feedback || !input.trim()} style={{ marginTop: 12 }}>
              {t("gc2.check")}
            </GameStageButton>
          </form>

          {!feedback && (
            <div style={{ marginTop: 14, textAlign: "center" }}>
              {showHint ? (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className="gfb is-info" style={{ textAlign: "left" }}>
                  <span className="gfb-icon">💡</span>
                  <div><p className="gfb-title" style={{ fontSize: 15 }}>{currentStep.en.split(" ")[0]} ...</p></div>
                </motion.div>
              ) : (
                <button type="button" onClick={() => setShowHint(true)}
                  style={{ background: "none", border: "none", color: "var(--g-sub)", fontWeight: 700, fontSize: 14, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <Lightbulb className="w-4 h-4" /> {t("gc2.showHint")}
                </button>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </GameStageShell>
  );
}
