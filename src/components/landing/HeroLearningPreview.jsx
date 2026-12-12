import React from "react";
import { Sparkles } from "lucide-react";
import BookPageMock from "./preview/BookPageMock";
import ListeningModuleMock from "./preview/ListeningModuleMock";
import { useI18n } from "@/lib/i18n";

// Hero 우측 — 실제 학습 화면(교재 + 페이지별 듣기) 구조를 축소한 미리보기 카드.
// 클릭 동작이 없는 정적 미리보기입니다 (학습이력 저장 없음).
export default function HeroLearningPreview({ className = "" }) {
  const { t } = useI18n();

  return (
    <div
      aria-hidden="true"
      className={`relative rounded-2xl bg-white/95 shadow-2xl border border-white/50 p-3 ${className}`}
    >
      <p className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground mb-2">
        <Sparkles className="w-3 h-3 text-secondary" />
        {t("hp.label")}
      </p>
      <div className="flex gap-2">
        <div className="w-16 shrink-0">
          <BookPageMock compact />
        </div>
        <div className="flex-1 min-w-0">
          <ListeningModuleMock compact />
        </div>
      </div>
    </div>
  );
}
