import React, { useState, useEffect, useRef, useCallback } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Lightbulb, CheckCircle, XCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import GameHeader from "../../components/games/GameHeader";
import GameComplete from "../../components/games/GameComplete";
import { saveGameResult } from "../../lib/saveGameResult";
import { shuffleArray } from "../../lib/gameData";
import { levelToDbLevel } from "../../lib/gameContentLoader";
import { isPdfOnlyMode } from "../../lib/pdfOnlyMode";
import NoContentMessage from "../../components/games/NoContentMessage";
import { useI18n } from "@/lib/i18n";

// ── 샘플 데이터 ────────────────────────────────────────────────────────────
const SAMPLE_SETS = [
  {
    step1_ko:"나는 먹는다.", step1_en:"I eat.",
    step2_ko:"나는 밥을 먹는다.", step2_en:"I eat rice.",
    step3_ko:"나는 식당에서 밥을 먹는다.", step3_en:"I eat rice at a restaurant.",
    step4_ko:"나는 친구랑 식당에서 밥을 먹는다.", step4_en:"I eat rice at a restaurant with my friend.",
    step5_ko:"나는 어제 친구랑 식당에서 밥을 먹었다.", step5_en:"I ate rice at a restaurant with my friend yesterday.",
    korean_pronunciation: "",
  },
  {
    step1_ko:"나는 간다.", step1_en:"I go.",
    step2_ko:"나는 학교에 간다.", step2_en:"I go to school.",
    step3_ko:"나는 매일 학교에 간다.", step3_en:"I go to school every day.",
    step4_ko:"나는 매일 버스로 학교에 간다.", step4_en:"I go to school by bus every day.",
    step5_ko:"나는 매일 아침 버스로 학교에 간다.", step5_en:"I go to school by bus every morning.",
    korean_pronunciation: "",
  },
  {
    step1_ko:"나는 공부한다.", step1_en:"I study.",
    step2_ko:"나는 영어를 공부한다.", step2_en:"I study English.",
    step3_ko:"나는 매일 영어를 공부한다.", step3_en:"I study English every day.",
    step4_ko:"나는 도서관에서 매일 영어를 공부한다.", step4_en:"I study English at the library every day.",
    step5_ko:"나는 시험을 위해 도서관에서 매일 영어를 공부한다.", step5_en:"I study English at the library every day for the exam.",
    korean_pronunciation: "",
  },
];

// DB 레코드를 steps 배열로 변환
function toSteps(rec) {
  return [
    { ko: rec.step1_ko, en: rec.step1_en },
    { ko: rec.step2_ko, en: rec.step2_en },
    { ko: rec.step3_ko, en: rec.step3_en },
    { ko: rec.step4_ko, en: rec.step4_en },
    { ko: rec.step5_ko, en: rec.step5_en },
  ].filter(s => s.ko && s.en);
}

async function loadSets({ userLevel, category, grade }) {
  try {
    const dbLevel = levelToDbLevel(userLevel);
    const query = { game_type: "pattern-expansion", level: dbLevel, is_active: true };
    if (category === "school" && grade) {
      query.category = "school";
      query.grade = grade;
    } else {
      query.category = "english";
    }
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
  const savedRef = useRef(false);
  const gameStartTime = useRef(Date.now());
  const inputRef = useRef(null);

  const generate = useCallback(async () => {
    setLoading(true);
    setNoContent(false);
    const data = await loadSets({ userLevel: user?.level || 1, category, grade });
    if (!data) { setNoContent(true); setLoading(false); return; }
    setSets(data);
    setSetIdx(0); setStepIdx(0); setInput(""); setFeedback(null);
    setShowHint(false); setScore(0); setCorrectCount(0); setWrongCount(0);
    setWrongWords([]); setIsComplete(false);
    scoreRef.current = 0; correctRef.current = 0;
    wrongWordsRef.current = []; savedRef.current = false;
    gameStartTime.current = Date.now();
    setLoading(false);
  }, [user?.level, category, grade]);

  useEffect(() => { generate(); }, [generate]);
  useEffect(() => { if (!feedback && !loading) inputRef.current?.focus(); }, [stepIdx, setIdx, feedback, loading]);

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
      level: String(user?.level || 1),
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

    const userAnswer = input.trim().toLowerCase().replace(/\s+/g, " ");
    const correct = currentStep.en.toLowerCase().replace(/\s+/g, " ");
    const isCorrect = userAnswer === correct;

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

  if (isComplete) return (
    <GameComplete
      score={scoreRef.current}
      correct={correctRef.current}
      total={totalSteps}
      wrongWords={wrongWords}
      gameType="pattern-expansion"
      onRestart={generate}
    />
  );

  if (!currentSet || !currentStep) return null;

  const stepsInSet = currentSet.steps.length;

  return (
    <div>
      <GameHeader
        title="문장 확장 훈련" emoji="📈" score={score}
        current={completedSteps + 1} total={totalSteps}
        correctCount={correctCount} incorrectCount={wrongCount}
      />

      <div className="max-w-lg mx-auto px-4 py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${setIdx}-${stepIdx}`}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            className="bg-white rounded-3xl p-6 shadow-md border border-border"
          >
            {/* 단계 도트 바 */}
            <div className="flex gap-2 mb-4">
              {currentSet.steps.map((_, i) => (
                <div key={i} className={`h-2 flex-1 rounded-full transition-all ${
                  i < stepIdx ? "bg-secondary" : i === stepIdx ? "bg-primary" : "bg-muted"
                }`} />
              ))}
            </div>

            <div className="text-center mb-3">
              <span className="text-xs font-bold text-muted-foreground bg-muted px-3 py-1 rounded-full">
                {t("gc2.stepOf", { a: stepIdx + 1, b: stepsInSet })}
              </span>
            </div>

            {/* 한국어 문장 */}
            <div className="bg-primary/5 border border-primary/20 rounded-2xl px-5 py-4 mb-2 text-center">
              <p className="text-xl font-black text-primary">{currentStep.ko}</p>
            </div>

            {/* 한글 발음 */}
            {currentSet.korean_pronunciation && stepIdx === 0 && (
              <p className="text-center text-sm text-primary/60 font-semibold mb-4">
                🔊 {currentSet.korean_pronunciation}
              </p>
            )}

            {/* 이전 단계 참고 */}
            {stepIdx > 0 && (
              <div className="mb-4 text-center">
                <p className="text-xs text-muted-foreground mb-1">{t("gc2.prevStep")}</p>
                <p className="text-sm font-semibold text-secondary bg-secondary/10 rounded-xl px-4 py-2">
                  {currentSet.steps[stepIdx - 1].en}
                </p>
              </div>
            )}

            {/* 입력 폼 */}
            <form onSubmit={handleSubmit} className="mt-4">
              <Input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder={t("gc2.typeSentence")}
                className={`text-center text-base rounded-2xl py-5 font-semibold mb-3 ${
                  feedback === "correct" ? "border-green-500 bg-green-50 text-green-700" :
                  feedback === "wrong"   ? "border-red-400 bg-red-50 text-red-600" : ""
                }`}
                disabled={!!feedback}
              />
              <Button type="submit" disabled={!!feedback || !input.trim()}
                className="w-full rounded-2xl bg-primary text-white py-5 font-bold text-base">
                {t("gc2.check")}
              </Button>
            </form>

            {/* 피드백 */}
            <AnimatePresence>
              {feedback === "correct" && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  className="flex items-center justify-center gap-2 mt-3 text-green-600 font-bold">
                  <CheckCircle className="w-5 h-5" /> {t("gc2.correctNext")}
                </motion.div>
              )}
              {feedback === "wrong" && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  className="mt-3 text-center">
                  <div className="flex items-center justify-center gap-2 text-red-500 font-bold mb-1">
                    <XCircle className="w-5 h-5" /> {t("gc2.wrong")}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {t("gc2.answerIs", { a: currentStep.en })}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* 힌트 */}
            {!feedback && (
              <div className="mt-4 text-center">
                {showHint ? (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-2">
                    <p className="text-sm text-yellow-700">
                      💡 <span className="font-bold">{currentStep.en.split(" ")[0]}</span>...
                    </p>
                  </motion.div>
                ) : (
                  <button onClick={() => setShowHint(true)}
                    className="text-sm text-muted-foreground hover:text-primary flex items-center gap-1 mx-auto transition-colors">
                    <Lightbulb className="w-4 h-4" /> {t("gc2.showHint")}
                  </button>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}