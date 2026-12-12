import React from "react";
import { Progress } from "@/components/ui/progress";

// 학습효과 카드 공용 조각 (아이콘 + 제목 + 항목 행 + 진도 막대)
export function EffectCard({ icon: Icon, title, tone = "text-primary", children }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <h3 className="flex items-center gap-2 font-bold text-primary mb-3">
        <Icon className={`w-4 h-4 ${tone}`} /> {title}
      </h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

export function EffectRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-bold text-foreground">{value}</span>
    </div>
  );
}

export function EffectProgressRow({ label, sub, percent }) {
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-semibold text-foreground truncate">{label}</span>
        <span className="font-black text-secondary">{percent}%</span>
      </div>
      {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      <Progress value={percent} className="h-1.5 mt-1.5" />
    </div>
  );
}