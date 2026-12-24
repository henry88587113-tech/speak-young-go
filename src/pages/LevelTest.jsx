import React, { useState, useCallback, useEffect } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import { LEVEL_TEST_QUESTIONS } from "../lib/gameData";
import { spreadChoiceOptions, mulberry32, hashString } from "../lib/choiceSpread";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { motion, AnimatePresence } from "framer-motion";
import { base44 } from "@/api/base44Client";
import { fireWinConfetti } from "@/lib/confetti";
import { useI18n } from "@/lib/i18n";
import { trackLiveActivity } from "@/lib/liveActivityTracker";

const PARTS = ["part1", "part2", "part3", "part4", "part5"];
const PART_NAMES = ["lvt.part1", "lvt.part2", "lvt.part3", "lvt.part4", "lvt.part5"];
const TOTAL = 50;

// 🎲 정답 셔플(2026-12-24): 원본 보기는 정답이 모두 ①(50/50) → 시드 고정 Fisher–Yates + 정답 위치 균등 배치.
//    채점은 문자열(option === q.answer) 비교 그대로라 해설·결과 계산은 변하지 않고, 새로고침해도 같은 순서.
//    파트별(10문항)로 따로 배치해 어느 파트를 풀어도 ①~④가 고르게 퍼지고(max 연속 2, 파트 경계 포함 4 < 5).
const SPREAD_QUESTIONS = (() => {
  const byPart = {};
  PARTS.forEach((p) => {
    byPart[p] = spreadChoiceOptions(
      LEVEL_TEST_QUESTIONS[p] || [],
      mulberry32(hashString(`younggo-level-test-v1-${p}`)),
      { maxRun: 2 },
    );
  });
  return byPart;
})();

function calculateTestLevel(correctByPart) {
  const total = Object.values(correctByPart).reduce((a, b) => a + b, 0);
  const pct = (total / TOTAL) * 100;
  if (pct >= 90) return 10;
  if (pct >= 80) return 8;
  if (pct >= 70) return 7;
  if (pct >= 60) return 6;
  if (pct >= 50) return 5;
  if (pct >= 40) return 4;
  if (pct >= 30) return 3;
  if (pct >= 20) return 2;
  return 1;
}

export default function LevelTest() {
  const { t, tCategory } = useI18n();
  const { user, setUser } = useOutletContext();
  const navigate = useNavigate();
  const [partIdx, setPartIdx] = useState(0);
  const [qIdx, setQIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [correctByPart, setCorrectByPart] = useState({ part1: 0, part2: 0, part3: 0, part4: 0, part5: 0 });
  const [showResult, setShowResult] = useState(false);
  // 👥 관제탑 「실제 사람 실시간 활동」 — 레벨 테스트 결과 화면이 뜨면 완주 1건 (화면당 세션 1번 · QA·로봇 제외)
  useEffect(() => {
    if (showResult) { try { trackLiveActivity('game_complete'); } catch (e) { /* 무시 */ } }
  }, [showResult]);
  const [resultLevel, setResultLevel] = useState(1);

  const globalIdx = partIdx * 10 + qIdx + 1;
  const currentPart = PARTS[partIdx];
  const questions = SPREAD_QUESTIONS[currentPart];
  const q = questions?.[qIdx];

  const handleSelect = (option) => {
    if (selected) return;
    setSelected(option);
    const isCorrect = option === q.answer;
    if (isCorrect) {
      setCorrectByPart(prev => ({ ...prev, [currentPart]: prev[currentPart] + 1 }));
    }

    setTimeout(() => {
      if (qIdx + 1 >= 10) {
        if (partIdx + 1 >= 5) {
          finishTest();
        } else {
          setPartIdx(p => p + 1);
          setQIdx(0);
        }
      } else {
        setQIdx(qi => qi + 1);
      }
      setSelected(null);
    }, 600);
  };

  const finishTest = async () => {
    const level = calculateTestLevel(correctByPart);
    setResultLevel(level);
    setShowResult(true);
    fireWinConfetti();

    if (user) {
      // 1. UserProfile.level 저장 (영고클릭 실제 레벨 source)
      const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
      if (profiles.length > 0) {
        await base44.entities.UserProfile.update(profiles[0].id, { level });
      }
      // 2. 기존 auth User 완료 상태 저장 (유지)
      const toeic = Math.min(990, Math.round(level * 99));
      await base44.auth.updateMe({
        level,
        level_test_completed: true,
        onboarding_completed: true,
        toeic_estimated: toeic,
        toeic_lc: Math.round(toeic * 0.5),
        toeic_rc: Math.round(toeic * 0.5),
        accuracy_word: (correctByPart.part1 / 10) * 100,
        accuracy_sentence: (correctByPart.part4 / 10) * 100,
        accuracy_pattern: (correctByPart.part5 / 10) * 100,
      });
      const updatedUser = await base44.auth.me();
      setUser(updatedUser);
    }
  };

  if (showResult) {
    const totalCorrect = Object.values(correctByPart).reduce((a, b) => a + b, 0);
    const strengths = [];
    const weaknesses = [];
    PARTS.forEach((p, i) => {
      if (correctByPart[p] >= 7) strengths.push(PART_NAMES[i]);
      else if (correctByPart[p] <= 4) weaknesses.push(PART_NAMES[i]);
    });

    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-3xl p-10 shadow-lg border border-border">
          <h2 className="text-2xl font-black text-primary mb-6">{t("lvt.resultTitle")}</h2>
          <div className="w-32 h-32 mx-auto rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center mb-6">
            <span className="text-4xl font-black text-white">Lv.{resultLevel}</span>
          </div>
          <p className="text-lg text-muted-foreground mb-2">{t("lvt.correct", { a: totalCorrect, b: 50 })}</p>
          <div className="bg-muted rounded-2xl p-5 mb-6 text-left">
            <p className="text-sm font-bold text-primary mb-1">{t("lvt.toeic")}</p>
            <p className="text-3xl font-black text-secondary">{t("lvt.points", { n: Math.min(990, resultLevel * 99) })}</p>
          </div>
          {strengths.length > 0 && (
            <div className="bg-green-50 rounded-xl p-4 mb-3 text-left">
              <p className="text-sm font-bold text-green-700 mb-1">{t("lvt.strengths")}</p>
              <p className="text-sm text-green-600">{strengths.join(", ")}</p>
            </div>
          )}
          {weaknesses.length > 0 && (
            <div className="bg-red-50 rounded-xl p-4 mb-6 text-left">
              <p className="text-sm font-bold text-red-600 mb-1">{t("lvt.weaknesses")}</p>
              <p className="text-sm text-red-500">{weaknesses.join(", ")}</p>
            </div>
          )}
          <Button onClick={() => navigate("/games")} size="lg" className="w-full rounded-2xl bg-secondary hover:bg-secondary/90 text-white text-lg py-6 font-bold">
            {t("lvt.start")}
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-10">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-bold text-primary">{t("lvt.partLabel", { n: partIdx + 1, name: t(PART_NAMES[partIdx]) })}</span>
          <span className="text-sm text-muted-foreground">{globalIdx}/{TOTAL}</span>
        </div>
        <Progress value={(globalIdx / TOTAL) * 100} className="h-3" />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={globalIdx} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }}>
          <div className="bg-white rounded-2xl p-8 border border-border shadow-sm mb-6">
            <p className="text-sm text-muted-foreground mb-3">{t("lvt.question", { a: qIdx + 1, b: 10 })}</p>
            <p className="text-xl font-bold text-primary">{q?.question}</p>
          </div>
          <div className="grid grid-cols-1 gap-3">
            {q?.options.map(opt => {
              let cls = "bg-white border-2 border-border hover:border-secondary text-primary text-left";
              if (selected) {
                if (opt === q.answer) cls = "bg-green-50 border-2 border-green-500 text-green-700 text-left";
                else if (opt === selected) cls = "bg-red-50 border-2 border-red-400 text-red-600 text-left";
              }
              return (
                <button key={opt} onClick={() => handleSelect(opt)} disabled={!!selected}
                  className={`${cls} rounded-2xl p-5 font-semibold transition-all`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}