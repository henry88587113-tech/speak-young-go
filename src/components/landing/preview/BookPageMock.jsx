import React from "react";
import { ChevronLeft, ChevronRight, ZoomIn, Maximize2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

// 교재 페이지 예시 문장 (실제 웹진 교재 보기 화면 구조를 그대로 축소한 정적 목업)
const PAGE_TITLE = "Unit 3 · My Day";
const PAGE_LINES = [
  "I usually wake up at seven.",
  "Then I eat breakfast with my family.",
  "What time do you get up?",
];

// 좌측 '교재' 영역 목업 — 클릭 동작·학습이력 저장 없음
export default function BookPageMock({ compact = false }) {
  const { t } = useI18n();
  if (compact) {
    // 아주 작은 미리보기에서는 글자 대신 페이지 형태만 표현
    return (
      <div className="rounded-md bg-muted/60 p-1">
        <div className="rounded bg-white border border-border/60 p-2 space-y-1">
          <div className="h-1.5 w-2/3 rounded bg-muted" />
          <div className="h-1.5 w-full rounded bg-muted" />
          <div className="h-1.5 w-5/6 rounded bg-muted" />
          <div className="mt-1.5 h-8 rounded bg-gradient-to-br from-secondary/20 to-primary/10" />
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-muted/50 p-3">
      {/* 실제 뷰어 상단 도구 모음 위치 */}
      <div className="flex items-center justify-center gap-4 text-muted-foreground/60 mb-2">
        <ChevronLeft className="w-4 h-4" />
        <ChevronRight className="w-4 h-4" />
        <ZoomIn className="w-4 h-4" />
        <Maximize2 className="w-4 h-4" />
      </div>

      <div className="rounded-xl bg-white border border-border/60 shadow-sm p-4 sm:p-6">
        <p className="text-xs font-black text-primary/70 mb-4">{PAGE_TITLE}</p>
        <div className="space-y-2.5">
          {PAGE_LINES.map((line) => (
            <p key={line} className="text-sm font-semibold text-foreground/75">
              {line}
            </p>
          ))}
        </div>
        <div className="mt-5 h-20 rounded-lg bg-gradient-to-br from-secondary/20 to-primary/10" />
      </div>

      <p className="text-[11px] text-muted-foreground text-center mt-2">{t("prev.bookCaption")}</p>
    </div>
  );
}