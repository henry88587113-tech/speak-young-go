import React from "react";
import { Users, Headphones, Timer, Repeat, Activity } from "lucide-react";
import { formatSeconds } from "@/lib/listenRepeat/statsFormat";

const PERIODS = [
  ["today", "오늘"],
  ["7d", "7일"],
  ["30d", "30일"],
  ["all", "전체"],
];

// 🎧 관리자 듣기 학습 분석 — 상단 전체 현황 (기간 필터 포함)
export default function OverviewCards({ overview, period, onPeriod }) {
  const stats = [
    { key: "members", label: "듣기 학습 회원 수", value: `${overview?.member_count || 0}명`, icon: Users, tone: "text-primary" },
    { key: "sessions", label: "총 Session", value: `${overview?.session_count || 0}회`, icon: Headphones, tone: "text-primary" },
    { key: "seconds", label: "총 학습시간", value: formatSeconds(overview?.total_seconds), icon: Timer, tone: "text-secondary" },
    { key: "plays", label: "총 문장 재생 수", value: `${overview?.total_plays || 0}회`, icon: Repeat, tone: "text-secondary" },
    { key: "active", label: "최근 7일 활성 회원", value: `${overview?.active_members_7d || 0}명`, icon: Activity, tone: "text-accent" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {PERIODS.map(([value, label]) => (
          <button
            key={value}
            onClick={() => onPeriod(value)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
              period === value
                ? "bg-primary text-white border-primary"
                : "border-border text-muted-foreground hover:border-primary/40"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {stats.map(({ key, label, value, icon: Icon, tone }) => (
          <div key={key} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-1">
              <Icon className={`w-3.5 h-3.5 ${tone}`} /> {label}
            </div>
            <div className="text-lg font-black text-primary">{value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}