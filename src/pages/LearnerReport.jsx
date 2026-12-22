import React, { useEffect, useState, useMemo } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BarChart2, Calendar, Clock, Target, TrendingUp, Flame,
  BookOpen, AlertCircle, CheckCircle2, Brain,
  ChevronUp, ChevronDown, Minus, Activity, Headphones
} from "lucide-react";
import { motion } from "framer-motion";
import ListenRepeatTab from "@/components/mypage/ListenRepeatTab";
import WebzineListeningTab from "@/components/mypage/WebzineListeningTab";
import YoungGoUnifiedStudyCard from "@/components/mypage/YoungGoUnifiedStudyCard";
import TextbookStudyPanel from "@/components/reports/TextbookStudyPanel";
import { normalizeGameId, gameLabel, gameEmoji } from "@/lib/homeworkStatus";
import { loadWrongNotebook } from "@/lib/wrongAnswerNotebook";

// ─── 상수 ────────────────────────────────────────────────────────────────────
// 게임 이름·이모지는 homeworkStatus 의 gameLabel/gameEmoji(영고 게임 15종)가 단일 원본.
// (예전에는 이 파일의 표가 하이픈 키 10종만 알아 fill_blank 같은 저장값이 그대로 보였다)
const DAY_KOR = ["일","월","화","수","목","금","토"];

// ─── 유틸 ─────────────────────────────────────────────────────────────────────
function getWeekKey(dateStr) {
  const d = new Date(dateStr);
  const jan1 = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2,"0")}`;
}
function dayLabel(dateStr) {
  const d = new Date(dateStr);
  return DAY_KOR[d.getDay()];
}
function diffDays(a, b) {
  return Math.round((new Date(b) - new Date(a)) / 86400000);
}

// ─── AI 진단 메시지 생성 ────────────────────────────────────────────────────
function generateAIDiagnosis({ totalGames, avgScore, weeklyAvg, streak, wrongCount, recentTrend, studyDays }) {
  const diligence = Math.min(100, Math.round(
    (weeklyAvg >= 7 ? 40 : weeklyAvg >= 5 ? 30 : weeklyAvg >= 3 ? 20 : weeklyAvg >= 1 ? 10 : 0) +
    (streak >= 14 ? 30 : streak >= 7 ? 20 : streak >= 3 ? 10 : 0) +
    (avgScore >= 90 ? 30 : avgScore >= 80 ? 25 : avgScore >= 70 ? 18 : avgScore >= 60 ? 10 : 5)
  ));

  let studentEmoji, studentTitle, studentMsg, studentColor;
  if (diligence >= 85) {
    studentEmoji = "🏆"; studentTitle = "최우수 학습자!";
    studentColor = "from-amber-400 to-orange-400";
    studentMsg = `와우! ${studyDays}일 동안 정말 꾸준하게 공부했어요! 이 페이스라면 영어 실력이 쑥쑥 늘 거예요. 특히 연속 ${streak}일 학습은 대단해요! 🎉`;
  } else if (diligence >= 65) {
    studentEmoji = "⭐"; studentTitle = "잘하고 있어요!";
    studentColor = "from-green-400 to-emerald-400";
    studentMsg = `꾸준히 열심히 하고 있어요! 조금만 더 매일 학습하면 최우수 학습자가 될 수 있어요. 약한 단어들을 반복 연습해 보세요! 💪`;
  } else if (diligence >= 45) {
    studentEmoji = "📚"; studentTitle = "조금 더 열심히!";
    studentColor = "from-blue-400 to-sky-400";
    studentMsg = `지금도 하고 있지만 좀 더 자주 접속하면 효과가 훨씬 커요! 하루 10분만 더 투자해 보세요. 영어는 꾸준함이 핵심이에요! 🌟`;
  } else {
    studentEmoji = "💤"; studentTitle = "더 노력이 필요해요";
    studentColor = "from-gray-400 to-slate-400";
    studentMsg = `학습 횟수가 조금 부족해요. 매일 조금씩이라도 게임 한 판씩 해보는 건 어떨까요? 작은 습관이 큰 실력을 만들어요! 🔥`;
  }

  let parentEmoji, parentTitle, parentMsg;
  if (diligence >= 85) {
    parentEmoji = "🏆"; parentTitle = "매우 성실하게 학습 중";
    parentMsg = `자녀가 최근 ${studyDays}일 동안 매우 꾸준하게 학습하고 있습니다. 연속 ${streak}일 학습을 이어가며 훌륭한 학습 습관을 보여주고 있습니다. 칭찬해 주세요! 😊`;
  } else if (diligence >= 65) {
    parentEmoji = "📈"; parentTitle = "양호한 학습 진행 중";
    parentMsg = `자녀가 꾸준히 학습에 참여하고 있습니다. 현재 학습 패턴을 유지하고 격려해 주시면 더욱 좋은 결과가 있을 것입니다.`;
  } else if (diligence >= 45) {
    parentEmoji = "📋"; parentTitle = "조금 더 관심이 필요해요";
    parentMsg = `자녀의 학습 빈도가 다소 낮습니다. 매일 규칙적인 학습 시간을 정해주시고, 가정에서도 영어 공부를 독려해 주시면 도움이 됩니다.`;
  } else {
    parentEmoji = "⚠️"; parentTitle = "학습 독려가 필요합니다";
    parentMsg = `자녀의 학습 참여가 저조한 편입니다. 강사 선생님과 상담하시어 학습 동기를 높일 방법을 찾아보시기를 권장드립니다.`;
  }

  let growthMsg = "";
  if (recentTrend > 5) growthMsg = `최근 점수가 평균보다 ${recentTrend}점 높아지고 있어요! 실력이 눈에 띄게 성장 중이에요! 📈`;
  else if (recentTrend > 0) growthMsg = `꾸준히 조금씩 성장하고 있어요. 이 페이스를 유지해요! 🙂`;
  else if (recentTrend < -5) growthMsg = `최근 점수가 약간 내려갔어요. 틀린 단어들을 다시 복습해 보세요! 💡`;

  return { diligence, studentEmoji, studentTitle, studentMsg, studentColor, parentEmoji, parentTitle, parentMsg, growthMsg };
}

// ─── 메인 컴포넌트 ──────────────────────────────────────────────────────────
/* ── 마이페이지 오답노트 진입 카드 ─────────────────────────────────────
 * 게임·방탈출에서 틀린 문제는 기기 오답노트(망각곡선 FSRS)에 자동 저장된다.
 * 방탈출 오답을 마이페이지에서 바로 다시 보고 공부할 수 있게 방탈출 필터 링크를 둔다. */
function MyWrongNotebookCard() {
  const [items, setItems] = useState(() => loadWrongNotebook());
  useEffect(() => {
    const reload = () => setItems(loadWrongNotebook());
    window.addEventListener('yg-wrong-notebook-changed', reload);
    window.addEventListener('storage', reload);
    window.addEventListener('focus', reload);
    return () => {
      window.removeEventListener('yg-wrong-notebook-changed', reload);
      window.removeEventListener('storage', reload);
      window.removeEventListener('focus', reload);
    };
  }, []);
  const escapeCount = items.filter((it) => String(it.gameType || '').startsWith('escape')).length;
  return (
    <Card data-testid="mypage-wrong-notebook-card" className="rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <p className="text-sm font-black text-primary">
              오답노트
              <span data-testid="mypage-wrong-notebook-count" className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-700">전체 {items.length}문항</span>
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              게임·방탈출에서 틀린 문제가 자동으로 쌓여요 ·{' '}
              <b data-testid="mypage-escape-wrong-count" className="text-amber-700">방탈출 {escapeCount}문항</b>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/wrong-notebook?game=escape"
            data-testid="mypage-escape-review-link"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-[12px] font-bold text-white hover:bg-amber-600"
          >
            방탈출 오답 다시 공부하기 →
          </Link>
          <Link
            to="/wrong-notebook"
            data-testid="mypage-all-review-link"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-[12px] font-bold text-primary hover:border-amber-400"
          >
            전체 오답노트
          </Link>
        </div>
      </div>
    </Card>
  );
}

export default function LearnerReport({ targetUserId = null, viewMode = "student" }) {
  const { user } = useOutletContext();
  const userId = targetUserId || user?.id;
  const [period, setPeriod] = useState("30");

  const { data: profile } = useQuery({
    queryKey: ["profile", userId],
    queryFn:  () => base44.entities.UserProfile.filter({ user_id: userId }).then(r => r[0]),
    enabled:  !!userId,
  });

  const { data: results = [], isLoading } = useQuery({
    queryKey: ["results", userId],
    queryFn:  () => base44.entities.LearningResult.filter({ user_id: userId }, "-played_at", 500),
    enabled:  !!userId,
  });

  const { data: hwCompletions = [] } = useQuery({
    queryKey: ["hw-completions", userId],
    queryFn:  () => base44.entities.HomeworkCompletion.filter({ learner_id: userId }, "-completed_at", 100),
    enabled:  !!userId,
  });

  const { data: attendances = [] } = useQuery({
    queryKey: ["attendances-learner", userId],
    queryFn:  () => base44.entities.Attendance.filter({ learner_id: userId }, "-class_date", 60),
    enabled:  !!userId,
  });

  const filteredResults = useMemo(() => {
    if (period === "all") return results;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - Number(period));
    return results.filter(r => r.played_at && new Date(r.played_at) >= cutoff);
  }, [results, period]);

  const stats = useMemo(() => {
    if (filteredResults.length === 0) return null;

    const totalGames  = filteredResults.length;
    const avgScore    = Math.round(filteredResults.reduce((s, r) => s + (r.score || 0), 0) / totalGames);
    const totalCorrect= filteredResults.reduce((s, r) => s + (r.correct_count || 0), 0);
    const totalQ      = filteredResults.reduce((s, r) => s + (r.total_count || 0), 0);
    const accuracy    = totalQ > 0 ? Math.max(0, Math.min(100, Math.round((totalCorrect / totalQ) * 100))) : 0;

    const byDate = {};
    filteredResults.forEach(r => {
      const d = r.played_at?.slice(0, 10);
      if (!d) return;
      if (!byDate[d]) byDate[d] = { count: 0, scores: [], minutes: 0 };
      byDate[d].count++;
      byDate[d].scores.push(r.score || 0);
      byDate[d].minutes += r.duration_minutes || 3;
    });

    const byDay = Array(7).fill(0);
    Object.entries(byDate).forEach(([d, v]) => {
      byDay[new Date(d).getDay()] += v.count;
    });

    const byGame = {};
    filteredResults.forEach(r => {
      const gt = normalizeGameId(r.game_type) || "unknown";
      if (!byGame[gt]) byGame[gt] = { count: 0, scores: [] };
      byGame[gt].count++;
      byGame[gt].scores.push(r.score || 0);
    });
    Object.keys(byGame).forEach(k => {
      const s = byGame[k].scores;
      byGame[k].avg = Math.round(s.reduce((a, b) => a + b, 0) / s.length);
    });

    const byWeek = {};
    Object.entries(byDate).forEach(([d, v]) => {
      const wk = getWeekKey(d);
      byWeek[wk] = (byWeek[wk] || 0) + v.count;
    });
    const weekValues = Object.values(byWeek);
    const weeklyAvg  = weekValues.length > 0
      ? Math.round(weekValues.reduce((a, b) => a + b, 0) / weekValues.length * 10) / 10 : 0;

    const studyDays = Object.keys(byDate).length;
    const totalMinutes = Object.values(byDate).reduce((s, v) => s + v.minutes, 0);

    const wrongMap = {};
    filteredResults.forEach(r => (r.wrong_words || []).forEach(w => { wrongMap[w] = (wrongMap[w] || 0) + 1; }));
    const topWrong = Object.entries(wrongMap).sort((a, b) => b[1] - a[1]).slice(0, 10);

    const streak = profile?.streak_days || 0;

    const sorted = [...filteredResults].sort((a, b) => b.played_at?.localeCompare(a.played_at));
    const recent10  = sorted.slice(0, 10).map(r => r.score || 0);
    const prev10    = sorted.slice(10, 20).map(r => r.score || 0);
    const r10avg = recent10.length > 0 ? Math.round(recent10.reduce((a, b) => a + b, 0) / recent10.length) : 0;
    const p10avg = prev10.length   > 0 ? Math.round(prev10.reduce((a, b) => a + b, 0) / prev10.length)   : r10avg;
    const recentTrend = r10avg - p10avg;

    const firstDate = results.length > 0 ? results[results.length - 1]?.played_at?.slice(0, 10) : null;
    const lastDate  = results.length > 0 ? results[0]?.played_at?.slice(0, 10) : null;
    const totalDays = firstDate && lastDate ? diffDays(firstDate, lastDate) + 1 : 1;

    const calendarData = {};
    for (let i = 29; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      calendarData[key] = byDate[key] || null;
    }

    const ai = generateAIDiagnosis({ totalGames, avgScore, weeklyAvg, streak, wrongCount: topWrong.length, recentTrend, studyDays });

    return {
      totalGames, avgScore, accuracy, byDate, byDay, byGame, byWeek, weeklyAvg,
      studyDays, totalMinutes, topWrong, streak, recentTrend, r10avg, p10avg,
      firstDate, lastDate, totalDays, calendarData, ai,
    };
  }, [filteredResults, profile]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center text-muted-foreground">
          <Activity className="w-10 h-10 mx-auto mb-3 animate-pulse" />
          <p className="text-sm">학습 데이터를 불러오는 중...</p>
        </div>
      </div>
    );
  }

  const isParent     = viewMode === "parent";
  const isInstructor = viewMode === "instructor";
  const name         = profile?.display_name || "학습자";

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">

      {/* ── 헤더 ── */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center font-black text-primary text-2xl">
            {name[0]}
          </div>
          <div>
            <h1 className="text-2xl font-black text-primary">
              {isParent ? `${name} 학습 성적표` : isInstructor ? `${name} 분석 리포트` : "내 학습 성적표"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {stats?.firstDate && `${stats.firstDate} 시작 · 총 ${stats.totalDays}일째 학습 중`}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {[["7","7일"],["30","30일"],["90","3개월"],["all","전체"]].map(([v, label]) => (
            <button
              key={v}
              onClick={() => setPeriod(v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                period === v ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/40"
              }`}
            >{label}</button>
          ))}
        </div>
      </div>

      {/* ── 오답노트(마이페이지) — 방탈출 오답도 여기서 다시 공부 ── */}
      {!isParent && !isInstructor && <MyWrongNotebookCard />}

      {/* ── 📚 내 공부 이력 — 영고 × 영고학원 3D 통합 공부 카드 ── */}
      {!isParent && !isInstructor && (
        <YoungGoUnifiedStudyCard results={results} profile={profile} loading={isLoading} />
      )}

      {/* ── 데이터 없음 ── */}
      {!stats && (
        <Card className="rounded-2xl p-12 text-center">
          <motion.img
            src="https://pub-02149d5eba074d778bfdc75f5af1933f.r2.dev/logo/Character%20Mainsu3.png"
            alt="고고 - 생각중"
            className="w-32 h-auto mx-auto mb-4"
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          />
          <h3 className="text-lg font-bold text-primary mb-2">아직 학습 기록이 없어요</h3>
          <p className="text-sm text-muted-foreground">
            {isParent ? "자녀가 아직 게임을 시작하지 않았습니다." : "첫 게임을 시작해 보세요! 🎮"}
          </p>
        </Card>
      )}

      {stats && (
        <>
          {/* ── AI 진단 카드 ── */}
          <Card className="rounded-2xl overflow-hidden">
            <div className={`bg-gradient-to-r ${stats.ai.studentColor} p-5 text-white`}>
              <div className="flex items-start gap-4">
                <div className="text-4xl">{isParent ? stats.ai.parentEmoji : stats.ai.studentEmoji}</div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Brain className="w-4 h-4" />
                    <span className="text-xs font-semibold opacity-80">AI 학습 진단</span>
                  </div>
                  <h2 className="text-xl font-black mb-2">
                    {isParent ? stats.ai.parentTitle : stats.ai.studentTitle}
                  </h2>
                  <p className="text-sm opacity-90 leading-relaxed">
                    {isParent ? stats.ai.parentMsg : stats.ai.studentMsg}
                  </p>
                  {stats.ai.growthMsg && !isParent && (
                    <p className="text-sm opacity-90 mt-2">{stats.ai.growthMsg}</p>
                  )}
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-3xl font-black">{stats.ai.diligence}</div>
                  <div className="text-xs opacity-80">성실도 점수</div>
                </div>
              </div>
            </div>
            <div className="px-5 py-3 bg-white/50 dark:bg-black/10">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-muted-foreground">성실도</span>
                <span className="font-bold">
                  {stats.ai.diligence >= 85 ? "🏆 최우수" : stats.ai.diligence >= 65 ? "⭐ 우수" : stats.ai.diligence >= 45 ? "📚 보통" : "💤 노력필요"}
                </span>
              </div>
              <div className="h-2 bg-white/40 rounded-full overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-all"
                  style={{ width: `${stats.ai.diligence}%` }}
                />
              </div>
            </div>
          </Card>

          {/* ── 핵심 통계 4칸 ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { icon: BookOpen,   label: "총 게임 수",    value: `${stats.totalGames}회`,   color: "text-primary",    bg: "bg-primary/10"  },
              { icon: Target,     label: "평균 점수",     value: `${stats.avgScore}점`,     color: "text-green-600",  bg: "bg-green-100"   },
              { icon: Clock,      label: "총 학습 시간",  value: `${stats.totalMinutes}분`, color: "text-purple-600", bg: "bg-purple-100"  },
              { icon: Flame,      label: "연속 학습",     value: `${stats.streak}일`,       color: "text-amber-600",  bg: "bg-amber-100"   },
            ].map(s => (
              <Card key={s.label} className="rounded-2xl p-4 text-center">
                <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center mx-auto mb-2`}>
                  <s.icon className={`w-5 h-5 ${s.color}`} />
                </div>
                <div className={`text-xl font-black ${s.color}`}>{s.value}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
              </Card>
            ))}
          </div>

          {/* ── 실력 향상 지수 ── */}
          <Card className="rounded-2xl p-5">
            <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              {isParent ? "자녀 실력 향상 분석" : "나의 실력 향상 분석"}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="bg-muted rounded-xl p-4">
                <div className="text-xs text-muted-foreground mb-1">이전 10회 평균</div>
                <div className="text-2xl font-black text-primary">{stats.p10avg}점</div>
              </div>
              <div className="bg-muted rounded-xl p-4">
                <div className="text-xs text-muted-foreground mb-1">최근 10회 평균</div>
                <div className="text-2xl font-black text-primary">{stats.r10avg}점</div>
              </div>
              <div className={`rounded-xl p-4 ${
                stats.recentTrend > 0 ? "bg-green-100" : stats.recentTrend < 0 ? "bg-red-100" : "bg-gray-100"
              }`}>
                <div className="text-xs text-muted-foreground mb-1">변화</div>
                <div className={`text-2xl font-black flex items-center gap-1 ${
                  stats.recentTrend > 0 ? "text-green-600" : stats.recentTrend < 0 ? "text-red-500" : "text-gray-500"
                }`}>
                  {stats.recentTrend > 0 ? <ChevronUp className="w-6 h-6" /> : stats.recentTrend < 0 ? <ChevronDown className="w-6 h-6" /> : <Minus className="w-6 h-6" />}
                  {Math.abs(stats.recentTrend)}점
                </div>
                <div className="text-xs font-semibold mt-1">
                  {stats.recentTrend > 5 ? "🔥 빠른 성장!" : stats.recentTrend > 0 ? "📈 성장 중" : stats.recentTrend < -5 ? "📉 복습 필요" : "➡️ 유지 중"}
                </div>
              </div>
            </div>
          </Card>

          {/* ── 탭 ── */}
          <Tabs defaultValue="daily">
            <TabsList className="mb-6 flex-wrap h-auto gap-1">
              <TabsTrigger value="daily"    className="gap-1.5"><Calendar    className="w-4 h-4" /> 요일별 학습</TabsTrigger>
              <TabsTrigger value="calendar" className="gap-1.5"><Activity    className="w-4 h-4" /> 학습 캘린더</TabsTrigger>
              <TabsTrigger value="games"    className="gap-1.5"><BarChart2   className="w-4 h-4" /> 게임별 분석</TabsTrigger>
              <TabsTrigger value="words"    className="gap-1.5"><AlertCircle className="w-4 h-4" /> 취약 단어</TabsTrigger>
              <TabsTrigger value="listening" className="gap-1.5"><Headphones className="w-4 h-4" /> 듣고 따라 말하기</TabsTrigger>
              <TabsTrigger value="webzine-listening" className="gap-1.5"><BookOpen className="w-4 h-4" /> 교재 듣기</TabsTrigger>
            </TabsList>

            {/* 요일별 학습 탭 */}
            <TabsContent value="daily">
              <div className="space-y-4">
                <Card className="rounded-2xl p-5">
                  <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                    <Calendar className="w-5 h-5" /> 요일별 학습 횟수
                  </h3>
                  <div className="flex items-end gap-2 justify-around h-32">
                    {DAY_KOR.map((day, i) => {
                      const val  = stats.byDay[i] || 0;
                      const max  = Math.max(...stats.byDay, 1);
                      const pct  = (val / max) * 100;
                      const isWeekend = i === 0 || i === 6;
                      return (
                        <div key={day} className="flex flex-col items-center gap-1 flex-1">
                          <div className="text-xs font-bold text-muted-foreground">{val}</div>
                          <div className="w-full rounded-t-lg relative" style={{ height: "80px" }}>
                            <div
                              className={`absolute bottom-0 w-full rounded-t-lg transition-all ${
                                isWeekend ? "bg-amber-400" : "bg-primary/70"
                              }`}
                              style={{ height: `${Math.max(pct, 2)}%` }}
                            />
                          </div>
                          <div className={`text-xs font-semibold ${isWeekend ? "text-amber-600" : "text-muted-foreground"}`}>{day}</div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground mt-4 text-center">
                    가장 많이 공부한 날:
                    <strong className="text-primary ml-1">
                      {DAY_KOR[stats.byDay.indexOf(Math.max(...stats.byDay))]}요일
                    </strong>
                  </p>
                </Card>

                <Card className="rounded-2xl overflow-hidden">
                  <div className="p-5 border-b">
                    <h3 className="font-bold text-primary flex items-center gap-2">
                      <Clock className="w-5 h-5" /> 일자별 학습 상세
                    </h3>
                  </div>
                  <div className="divide-y max-h-80 overflow-y-auto">
                    {Object.entries(stats.byDate)
                      .sort((a, b) => b[0].localeCompare(a[0]))
                      .map(([date, data]) => {
                        const dayAvg = Math.round(data.scores.reduce((a, b) => a + b, 0) / data.scores.length);
                        return (
                          <div key={date} className="p-4 flex items-center gap-4">
                            <div className="w-16 text-center flex-shrink-0">
                              <div className="text-sm font-bold text-primary">{date.slice(5)}</div>
                              <div className="text-xs text-muted-foreground">{dayLabel(date)}요일</div>
                            </div>
                            <div className="flex-1">
                              <div className="flex gap-2 flex-wrap">
                                <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
                                  {data.count}회 플레이
                                </span>
                                <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-semibold">
                                  약 {data.minutes}분
                                </span>
                              </div>
                            </div>
                            <div className={`text-base font-black ${
                              dayAvg >= 80 ? "text-green-600" : dayAvg >= 60 ? "text-amber-600" : "text-red-500"
                            }`}>
                              {dayAvg}점
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </Card>
              </div>
            </TabsContent>

            {/* 학습 캘린더 탭 */}
            <TabsContent value="calendar">
              <Card className="rounded-2xl p-5">
                <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                  <Activity className="w-5 h-5" /> 최근 30일 학습 캘린더
                </h3>
                <div className="grid grid-cols-7 gap-1 mb-1">
                  {["일","월","화","수","목","금","토"].map(d => (
                    <div key={d} className="text-center text-xs text-muted-foreground py-1 font-semibold">{d}</div>
                  ))}
                </div>
                {(() => {
                  const today = new Date();
                  const days = [];
                  const startDate = new Date(today); startDate.setDate(today.getDate() - 29);
                  const startDay = startDate.getDay();
                  for (let i = 0; i < startDay; i++) days.push(null);
                  for (let i = 29; i >= 0; i--) {
                    const d = new Date(today); d.setDate(today.getDate() - i);
                    days.push(d.toISOString().slice(0, 10));
                  }
                  return (
                    <div className="grid grid-cols-7 gap-1">
                      {days.map((d, i) => {
                        if (!d) return <div key={`pad-${i}`} />;
                        const data  = stats.calendarData[d];
                        const count = data?.count || 0;
                        const isToday = d === new Date().toISOString().slice(0, 10);
                        return (
                          <div
                            key={d}
                            title={d + (count > 0 ? ` · ${count}회` : "")}
                            className={`aspect-square rounded-lg flex flex-col items-center justify-center text-xs font-semibold border transition-all ${
                              isToday ? "border-primary ring-1 ring-primary" : "border-transparent"
                            } ${
                              count === 0   ? "bg-muted text-muted-foreground"
                              : count <= 2  ? "bg-green-100 text-green-700"
                              : count <= 4  ? "bg-green-300 text-green-800"
                              : count <= 6  ? "bg-green-500 text-white"
                              : "bg-green-700 text-white"
                            }`}
                          >
                            <div>{new Date(d).getDate()}</div>
                            {count > 0 && <div className="text-[10px] opacity-80">{count}</div>}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
                <div className="flex items-center gap-2 mt-4 justify-end">
                  <span className="text-xs text-muted-foreground">학습량:</span>
                  {["bg-muted","bg-green-100","bg-green-300","bg-green-500","bg-green-700"].map((c, i) => (
                    <div key={i} className={`w-4 h-4 rounded ${c}`} />
                  ))}
                  <span className="text-xs text-muted-foreground">많음</span>
                </div>
              </Card>
            </TabsContent>

            {/* 게임별 분석 탭 */}
            <TabsContent value="games">
              <div className="space-y-4">
                <Card className="rounded-2xl p-5">
                  <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                    <BarChart2 className="w-5 h-5" /> 게임별 학습 현황
                  </h3>
                  {Object.keys(stats.byGame).length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-6">데이터가 없습니다</p>
                  ) : (
                    <div className="space-y-4">
                      {Object.entries(stats.byGame)
                        .sort((a, b) => b[1].count - a[1].count)
                        .map(([type, data]) => {
                          const maxCount = Math.max(...Object.values(stats.byGame).map(d => d.count));
                          return (
                            <div key={type} className="space-y-1">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="text-lg">{gameEmoji(type)}</span>
                                  <span className="text-sm font-semibold text-primary">
                                    {gameLabel(type)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-3 text-xs">
                                  <span className="text-muted-foreground">{data.count}회</span>
                                  <span className={`font-bold ${
                                    data.avg >= 80 ? "text-green-600" : data.avg >= 60 ? "text-amber-600" : "text-red-500"
                                  }`}>
                                    평균 {data.avg}점
                                  </span>
                                </div>
                              </div>
                              <div className="h-3 bg-muted rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    data.avg >= 80 ? "bg-green-500" : data.avg >= 60 ? "bg-amber-400" : "bg-red-400"
                                  }`}
                                  style={{ width: `${(data.count / maxCount) * 100}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </Card>

                <Card className="rounded-2xl p-5">
                  <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                    <TrendingUp className="w-5 h-5" /> 주별 학습량 추이
                  </h3>
                  {Object.keys(stats.byWeek).length === 0 ? (
                    <p className="text-sm text-muted-foreground">데이터가 없습니다</p>
                  ) : (
                    <div className="space-y-2">
                      {Object.entries(stats.byWeek)
                        .sort((a, b) => a[0].localeCompare(b[0]))
                        .slice(-8)
                        .map(([week, count]) => {
                          const maxW = Math.max(...Object.values(stats.byWeek));
                          return (
                            <div key={week} className="flex items-center gap-3">
                              <span className="text-xs text-muted-foreground w-14 flex-shrink-0">{week.slice(5)}</span>
                              <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-primary/70"
                                  style={{ width: `${(count / maxW) * 100}%` }}
                                />
                              </div>
                              <span className="text-xs font-bold text-primary w-8 text-right">{count}회</span>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </Card>
              </div>
            </TabsContent>

            {/* 취약 단어 탭 */}
            <TabsContent value="words">
              <Card className="rounded-2xl p-5">
                <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-amber-500" />
                  {isParent ? "자녀가 자주 틀리는 단어" : "내가 자주 틀리는 단어"}
                </h3>
                {stats.topWrong.length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-green-400" />
                    <p className="text-sm font-semibold text-green-600">훌륭해요! 틀린 단어 기록이 없어요 🎉</p>
                  </div>
                ) : (
                  <>
                    <p className="text-xs text-muted-foreground mb-4">
                      {isParent
                        ? "자녀가 반복해서 틀린 단어입니다. 강사 선생님께 해당 단어 집중 학습을 요청해 보세요."
                        : "이 단어들을 집중 연습하면 점수가 쑥 올라가요!"}
                    </p>
                    <div className="flex flex-wrap gap-2 mb-6">
                      {stats.topWrong.map(([word, count]) => (
                        <div
                          key={word}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold border ${
                            count >= 3 ? "bg-red-100 text-red-700 border-red-200"
                            : count >= 2 ? "bg-amber-100 text-amber-700 border-amber-200"
                            : "bg-gray-100 text-gray-600 border-gray-200"
                          }`}
                        >
                          {word}
                          <span className="text-xs opacity-70">{count}회</span>
                        </div>
                      ))}
                    </div>
                    <div className={`p-4 rounded-xl border ${isParent ? "bg-rose-50 border-rose-200" : "bg-blue-50 border-blue-200"}`}>
                      <p className={`text-xs font-bold mb-1 ${isParent ? "text-rose-700" : "text-blue-700"}`}>
                        {isParent ? "👩‍👧 학부모님께" : "💡 학습 팁"}
                      </p>
                      <p className={`text-xs leading-relaxed ${isParent ? "text-rose-600" : "text-blue-600"}`}>
                        {isParent
                          ? `빨간색 단어는 3번 이상 틀린 단어입니다. 자녀와 함께 이 단어들을 플래시카드로 복습해 보시거나, 강사 선생님께 집중 숙제를 요청해 주세요.`
                          : `빨간색 단어는 3번 이상 틀렸어요. 카드 뒤집기나 스펠링 게임으로 이 단어들을 집중 연습해 보세요! 💪`}
                      </p>
                    </div>
                  </>
                )}
              </Card>
            </TabsContent>
            {/* 🎧 듣고 따라 말하기 학습이력 · 학습효과 */}
            <TabsContent value="listening">
              <ListenRepeatTab userId={userId} />
            </TabsContent>
            {/* 📖 일반 교재 듣기 학습이력 */}
            <TabsContent value="webzine-listening">
              <WebzineListeningTab userId={userId} />
            </TabsContent>
          </Tabs>

          {/* ── 숙제 & 출석 요약 ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="rounded-2xl p-5">
              <h3 className="font-bold text-primary mb-3 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-500" /> 숙제 완료 현황
              </h3>
              <div className="text-3xl font-black text-green-600 mb-1">{hwCompletions.length}<span className="text-base font-normal text-muted-foreground ml-1">개 완료</span></div>
              {hwCompletions.length > 0 && (
                <div className="mt-3 space-y-1 max-h-32 overflow-y-auto">
                  {hwCompletions.slice(0, 5).map((c, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <CheckCircle2 className="w-3 h-3 text-green-500 flex-shrink-0" />
                      <span className="flex-1 text-foreground truncate">{c.homework_title || "숙제"}</span>
                      <span className="text-muted-foreground">{c.score || "-"}점</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="rounded-2xl p-5">
              <h3 className="font-bold text-primary mb-3 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-blue-500" /> 출석 현황
              </h3>
              {attendances.length === 0 ? (
                <p className="text-sm text-muted-foreground">출석 기록이 없습니다</p>
              ) : (
                <>
                  <div className="text-3xl font-black text-blue-600 mb-1">
                    {attendances.filter(a => a.status === "present").length}
                    <span className="text-base font-normal text-muted-foreground ml-1">/{attendances.length}일 출석</span>
                  </div>
                  <Progress
                    value={(attendances.filter(a => a.status === "present").length / attendances.length) * 100}
                    className="h-2 mt-2"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    출석률 {Math.round((attendances.filter(a => a.status === "present").length / attendances.length) * 100)}%
                  </p>
                </>
              )}
            </Card>
          </div>
        </>
      )}

      {/* 📚 교재 공부 기록 — 게임 기록이 없어도 항상 보인다(읽은 쪽·완료율·공부 시간) */}
      {userId && (
        <div className="mt-6">
          <TextbookStudyPanel mode="self" userId={userId} />
        </div>
      )}
    </div>
  );
}