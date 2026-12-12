import React from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { formatSeconds, formatDelta, deltaTone } from "@/lib/listenRepeat/statsFormat";

// 이번 주 vs 지난 주 — 학습시간 / 재생횟수 / 학습일 (향상률 같은 근거 없는 표현은 사용하지 않음)
export default function WeeklyCompareCard({ totals }) {
  if (!totals) return null;

  const rows = [
    {
      label: "학습시간",
      current: formatSeconds(totals.week_seconds),
      previous: formatSeconds(totals.prev_week_seconds),
      delta: formatDelta(totals.week_seconds, totals.prev_week_seconds, "초"),
      tone: deltaTone(totals.week_seconds, totals.prev_week_seconds),
    },
    {
      label: "재생횟수",
      current: `${totals.week_plays || 0}회`,
      previous: `${totals.prev_week_plays || 0}회`,
      delta: formatDelta(totals.week_plays, totals.prev_week_plays, "회"),
      tone: deltaTone(totals.week_plays, totals.prev_week_plays),
    },
    {
      label: "학습일",
      current: `${totals.week_days || 0}일`,
      previous: `${totals.prev_week_days || 0}일`,
      delta: formatDelta(totals.week_days, totals.prev_week_days, "일"),
      tone: deltaTone(totals.week_days, totals.prev_week_days),
    },
  ];

  const icons = { up: TrendingUp, down: TrendingDown, same: Minus };
  const tones = { up: "text-secondary", down: "text-red-500", same: "text-muted-foreground" };

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <h3 className="font-bold text-primary mb-3">이번 주 vs 지난 주</h3>
      <div className="grid grid-cols-3 gap-3">
        {rows.map((row) => {
          const Icon = icons[row.tone];
          return (
            <div key={row.label} className="rounded-xl bg-muted/40 p-3 text-center">
              <div className="text-xs font-semibold text-muted-foreground mb-1">{row.label}</div>
              <div className="text-sm font-black text-primary">{row.current}</div>
              <div className="text-xs text-muted-foreground">지난 주 {row.previous}</div>
              <div className={`flex items-center justify-center gap-1 text-xs font-bold mt-1 ${tones[row.tone]}`}>
                <Icon className="w-3 h-3" /> {row.delta}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}