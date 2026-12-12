import React from "react";
import { Layers } from "lucide-react";

// 페이지 복수 선택 — page_number 오름차순 버튼
export default function PageSelector({ pages, selected, onToggle, onSelectAll, onClear }) {
  if (!pages?.length) return null;
  const allSelected = selected.size === pages.length;

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
        <span className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground">
          <Layers className="w-4 h-4" /> 페이지 선택 ({selected.size}/{pages.length})
        </span>
        <div className="flex gap-2">
          <button
            onClick={onSelectAll}
            disabled={allSelected}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-muted text-foreground hover:bg-muted/70 disabled:opacity-40 transition-colors"
          >
            전체 페이지 선택
          </button>
          <button
            onClick={onClear}
            disabled={selected.size === 0}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-muted text-foreground hover:bg-muted/70 disabled:opacity-40 transition-colors"
          >
            선택 해제
          </button>
        </div>
      </div>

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
    </div>
  );
}