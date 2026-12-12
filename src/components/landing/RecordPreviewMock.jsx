import React from "react";
import { Clock, CheckCircle2, BarChart3 } from "lucide-react";

// 학습기록 UI 예시 — 개인 데이터 없이 구성하며 '화면 예시' 라벨을 항상 표시합니다.
const ITEMS = [
  { icon: Clock, label: "총 학습시간", value: "42분" },
  { icon: CheckCircle2, label: "완료 문장", value: "38문장" },
  { icon: BarChart3, label: "완료 PAGE", value: "4 / 10" },
];

export default function RecordPreviewMock() {
  return (
    <div className="rounded-2xl border border-border bg-muted/30 p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-bold text-primary">학습기록 화면 예시</span>
        <span className="text-[11px] font-semibold text-muted-foreground bg-white border border-border px-2 py-0.5 rounded-full whitespace-nowrap">
          실제 학습 데이터 아님
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="rounded-xl bg-white border border-border px-2 py-2.5 text-center">
              <Icon className="w-4 h-4 mx-auto text-secondary mb-1" />
              <p className="text-[11px] text-muted-foreground font-semibold">{item.label}</p>
              <p className="text-sm font-black text-primary">{item.value}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground mb-1">
          <span>진행률</span>
          <span>예시 65%</span>
        </div>
        <div className="h-2 rounded-full bg-white border border-border overflow-hidden">
          <div className="h-full w-[65%] bg-secondary rounded-full" />
        </div>
      </div>
    </div>
  );
}