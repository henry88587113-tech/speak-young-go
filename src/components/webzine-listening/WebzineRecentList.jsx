import React from "react";
import { formatSeconds, formatDateTime, pageLabel } from "@/lib/listenRepeat/statsFormat";

// 📖 일반 교재 듣기 — 최근 학습 기록 목록
export default function WebzineRecentList({ recent = [] }) {
  if (!recent.length) return null;

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border font-bold text-primary text-sm">최근 학습 기록</div>
      <div className="divide-y divide-border">
        {recent.map((row) => (
          <div key={row.id} className="px-4 py-3 flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{row.webzine_title || "일반 교재"}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {formatDateTime(row.date)}
                {row.completed_page_numbers?.length ? ` · ${pageLabel(row.completed_page_numbers)} 완료` : ""}
                {row.last_page_number ? ` · 마지막 ${row.last_page_number}P` : ""}
              </p>
            </div>
            <div className="text-right text-xs text-muted-foreground whitespace-nowrap">
              <div className="font-bold text-primary text-sm">{formatSeconds(row.listened_seconds)}</div>
              <div>
                완료 {row.unique_completed_sentence_count || 0}문장 · 재생 {row.sentence_play_count || 0}회
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}