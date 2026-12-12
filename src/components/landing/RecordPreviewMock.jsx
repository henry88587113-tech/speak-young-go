import React from "react";
import { Clock, CheckCircle2, BarChart3 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

// 학습기록 UI 예시 — 개인 데이터 없이 구성하며 '화면 예시' 라벨을 항상 표시합니다.
const ITEMS = [
  { icon: Clock, labelKey: "mock.time", valueKey: "mock.timeVal" },
  { icon: CheckCircle2, labelKey: "mock.sent", valueKey: "mock.sentVal" },
  { icon: BarChart3, labelKey: "mock.page", valueKey: "mock.pageVal" },
];

export default function RecordPreviewMock() {
  const { t } = useI18n();

  return (
    <div className="rounded-2xl border border-border bg-muted/30 p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-bold text-primary">{t("mock.title")}</span>
        <span className="text-[11px] font-semibold text-muted-foreground bg-white border border-border px-2 py-0.5 rounded-full whitespace-nowrap">
          {t("mock.note")}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.labelKey} className="rounded-xl bg-white border border-border px-2 py-2.5 text-center">
              <Icon className="w-4 h-4 mx-auto text-secondary mb-1" />
              <p className="text-[11px] text-muted-foreground font-semibold">{t(item.labelKey)}</p>
              <p className="text-sm font-black text-primary">{t(item.valueKey)}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground mb-1">
          <span>{t("mock.progress")}</span>
          <span>{t("mock.progressVal")}</span>
        </div>
        <div className="h-2 rounded-full bg-white border border-border overflow-hidden">
          <div className="h-full w-[65%] bg-secondary rounded-full" />
        </div>
      </div>
    </div>
  );
}
