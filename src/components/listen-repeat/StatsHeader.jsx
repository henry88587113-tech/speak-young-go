import React from "react";
import { Clock, Headphones, CalendarCheck, Flame, Timer } from "lucide-react";
import { formatSeconds } from "@/lib/listenRepeat/statsFormat";

// 🎧 듣고 따라 말하기 상단 요약 — 이번 주 학습 / 총 학습 / 총 재생 / 학습한 날 / 연속 학습
export default function StatsHeader({ totals }) {
  if (!totals) return null;

  const items = [
    { key: "week", label: "이번 주 학습", value: formatSeconds(totals.week_seconds), icon: Clock, tone: "text-secondary" },
    { key: "total", label: "총 학습", value: formatSeconds(totals.total_seconds), icon: Timer, tone: "text-primary" },
    { key: "plays", label: "총 재생", value: `${totals.total_plays || 0}회`, icon: Headphones, tone: "text-primary" },
    { key: "days", label: "학습한 날", value: `${totals.study_days_total || 0}일`, icon: CalendarCheck, tone: "text-primary" },
    { key: "streak", label: "연속 학습", value: `${totals.streak_days || 0}일`, icon: Flame, tone: "text-accent" },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
      {items.map(({ key, label, value, icon: Icon, tone }) => (
        <div key={key} className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-1">
            <Icon className={`w-3.5 h-3.5 ${tone}`} /> {label}
          </div>
          <div className="text-lg font-black text-primary">{value}</div>
        </div>
      ))}
    </div>
  );
}