import React from "react";
import { Zap } from "lucide-react";
import { useI18n } from "@/lib/i18n";

// 빠른 세트 학습 — 관리자가 지정한 SET(PAGE 구간)을 버튼으로 제공
// SET 정보는 DB에 저장된 값만 사용 (하드코딩 금지)
export default function SetQuickStart({ sets, activeSet, onSelect }) {
  const { t } = useI18n();
  if (!sets?.length) return null;

  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <h2 className="flex items-center gap-2 font-black text-primary mb-1">
        <Zap className="w-4 h-4 text-secondary" /> {t("lt.setTitle")}
      </h2>
      <p className="text-xs text-muted-foreground mb-4">
        {t("lt.setDesc")}
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {sets.map((set) => {
          const active = activeSet === set.set_number;
          return (
            <button
              key={set.set_number}
              onClick={() => onSelect(set)}
              className={`rounded-xl border-2 px-3 py-2.5 text-left transition-all ${
                active
                  ? "border-secondary bg-secondary/10 shadow-sm"
                  : "border-border hover:border-secondary/40"
              }`}
            >
              <span className={`block text-sm font-black ${active ? "text-secondary" : "text-primary"}`}>
                SET {set.set_number}
              </span>
              <span className="block text-xs text-muted-foreground mt-0.5">
                {t("lt.setRange", { a: set.from_page, b: set.to_page })}
              </span>
              {set.title && (
                <span className="block text-xs font-semibold text-foreground/70 mt-0.5 truncate">
                  {set.title}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}