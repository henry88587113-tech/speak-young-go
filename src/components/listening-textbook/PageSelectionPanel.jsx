import React from "react";
import { ListChecks, Play } from "lucide-react";

// 원하는 페이지 선택 (복수) + 선택 페이지 학습 시작 / 전체 페이지 학습
export default function PageSelectionPanel({ pages, selected, onToggle, onStartSelected, onStartAll }) {
  const selectedNumbers = [...selected].sort((a, b) => a - b);
  const total = pages.length;
  // 저장된 실제 PAGE 번호 기준 범위 (재번호 부여 없음)
  const numbers = pages.map((page) => page.page_number);
  const firstNumber = numbers.length ? Math.min(...numbers) : 1;
  const lastNumber = numbers.length ? Math.max(...numbers) : 0;

  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <h2 className="flex items-center gap-2 font-black text-primary mb-1">
        <ListChecks className="w-4 h-4 text-secondary" /> 원하는 페이지 선택
      </h2>
      <p className="text-xs text-muted-foreground mb-4">
        여러 페이지를 선택해 한 번에 학습할 수 있습니다.
      </p>

      <div className="flex flex-wrap gap-2">
        {pages.map((page) => {
          const active = selected.has(page.page_number);
          return (
            <button
              key={page.page_number}
              onClick={() => onToggle(page.page_number)}
              title={page.title}
              className={`px-3 py-1.5 rounded-xl text-sm font-bold transition-colors ${
                active ? "bg-secondary text-white" : "bg-muted text-foreground hover:bg-muted/70"
              }`}
            >
              {page.page_number}페이지
            </button>
          );
        })}
      </div>

      <p className="text-sm font-semibold text-foreground mt-4">
        선택됨: {selectedNumbers.length ? `${selectedNumbers.join(", ")}페이지` : "없음"}
      </p>

      <div className="flex flex-col sm:flex-row gap-2.5 mt-4">
        <button
          onClick={onStartSelected}
          disabled={!selectedNumbers.length}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-secondary text-white text-sm font-bold hover:bg-secondary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Play className="w-4 h-4" /> 선택 페이지 학습 시작
        </button>
        <button
          onClick={onStartAll}
          disabled={!total}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-border text-sm font-bold text-primary hover:bg-muted disabled:opacity-40 transition-colors"
        >
          <Play className="w-4 h-4" /> 전체 {firstNumber}~{lastNumber}페이지 학습
        </button>
      </div>
    </div>
  );
}