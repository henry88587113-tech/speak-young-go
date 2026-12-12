import React from "react";
import { Headphones } from "lucide-react";
import { formatDateTime, formatSeconds, pageLabel, setLabel } from "@/lib/listenRepeat/statsFormat";

// 최근 듣기 학습 목록 (최신순) — 개인 업로드는 원문 없이 "내 이미지로 듣기"로만 표시
export default function RecentSessionsList({ recent = [] }) {
  if (!recent.length) {
    return (
      <div className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
        아직 듣고 따라 말하기 학습 기록이 없습니다.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <div className="p-4 border-b border-border">
        <h3 className="font-bold text-primary">최근 듣기 학습</h3>
      </div>
      <div className="divide-y divide-border">
        {recent.map((item) => (
          <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
            <div className="flex items-center gap-2 min-w-0 sm:w-56">
              <Headphones className="w-4 h-4 text-secondary flex-shrink-0" />
              <span className="text-xs text-muted-foreground">{formatDateTime(item.date)}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-primary truncate">
                {item.source_type === "personal_upload"
                  ? "내 이미지로 듣기"
                  : item.book_title || "공식 교재"}
              </p>
              {item.source_type !== "personal_upload" && (
                <p className="text-xs text-muted-foreground">
                  {setLabel(item.set_numbers)} · {pageLabel(item.page_numbers)}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-bold text-primary">{formatSeconds(item.listened_seconds)}</span>
              <span className="text-muted-foreground">{item.unique_sentence_count}문장</span>
              <span className="text-secondary font-bold">{item.sentence_play_count}회 재생</span>
              {item.source_type !== "personal_upload" && (
                <span className="text-muted-foreground">반복 {item.repeat_setting}회</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}