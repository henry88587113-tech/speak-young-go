import React from "react";
import StatsHeader from "@/components/listen-repeat/StatsHeader";
import LearningEffectCards from "@/components/listen-repeat/LearningEffectCards";
import WeeklyCompareCard from "@/components/listen-repeat/WeeklyCompareCard";
import RecentSessionsList from "@/components/listen-repeat/RecentSessionsList";

// 🎧 듣고 따라 말하기 학습효과 — 학생 마이페이지와 관리자 회원 상세가 같은 컴포넌트를 사용
export default function MemberLearningReport({ report, showUser = false }) {
  if (!report) return null;

  return (
    <div className="space-y-4">
      {showUser && (
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="font-bold text-primary">{report.user?.name || "이름없음"}</div>
          <div className="text-xs text-muted-foreground">{report.user?.email || "-"}</div>
        </div>
      )}

      <StatsHeader totals={report.totals} />
      <LearningEffectCards totals={report.totals} books={report.books} />
      <WeeklyCompareCard totals={report.totals} />
      <RecentSessionsList recent={report.recent} />
    </div>
  );
}