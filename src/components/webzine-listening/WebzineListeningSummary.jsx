import React from "react";
import { Clock, Headphones, BookOpen, CalendarDays, Target } from "lucide-react";
import { formatSeconds, formatDate } from "@/lib/listenRepeat/statsFormat";

const CARD = "rounded-2xl border border-border bg-card p-4";

// 📖 일반 교재 듣기 학습 — 요약 지표 (학생 마이페이지 / 관리자 상세 공용)
export default function WebzineListeningSummary({ totals }) {
  if (!totals) return null;
  const items = [
    { label: "누적 학습시간", value: formatSeconds(totals.total_seconds), icon: Clock, tone: "text-secondary" },
    { label: "완료 문장", value: `${totals.completed_sentence_count || 0}문장`, icon: Target, tone: "text-primary" },
    { label: "문장 재생", value: `${totals.total_plays || 0}회`, icon: Headphones, tone: "text-primary" },
    { label: "학습 교재", value: `${totals.book_count || 0}권`, icon: BookOpen, tone: "text-primary" },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className={CARD}>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-1">
              <Icon className={`w-3.5 h-3.5 ${tone}`} /> {label}
            </div>
            <div className="text-xl font-black text-primary">{value}</div>
          </div>
        ))}
      </div>
      <div className={`${CARD} flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground`}>
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="w-3.5 h-3.5" /> 최근 학습일 {formatDate(totals.last_studied_at)}
        </span>
        <span>학습 기록 {totals.session_count || 0}회</span>
        {totals.completion_percent > 0 && <span>완료율 {totals.completion_percent}%</span>}
      </div>
    </div>
  );
}