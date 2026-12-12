import React from "react";
import { BookOpen } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { formatSeconds, formatDate } from "@/lib/listenRepeat/statsFormat";

// 📖 일반 교재별 듣기 학습 현황 — 페이지·문장 수 · 누적 시간 · 최근 학습일
export default function WebzineBookProgressList({ books = [] }) {
  if (!books.length) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        아직 일반 교재 듣기 학습 기록이 없습니다.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {books.map((book) => (
        <div key={book.webzine_id || book.webzine_title} className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-bold text-primary truncate">
                <BookOpen className="w-4 h-4 text-secondary flex-shrink-0" />
                <span className="truncate">{book.webzine_title || "일반 교재"}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                완료 {book.completed_page_numbers?.length || 0}페이지
                {book.total_pages > 0 && ` / 전체 ${book.total_pages}페이지`}
                {" · "}
                {book.completed_sentence_count || 0}문장 완료
                {book.total_sentences > 0 && ` / 전체 ${book.total_sentences}문장`}
              </p>
            </div>
            <div className="text-right text-xs text-muted-foreground">
              <div className="font-bold text-primary text-sm">{formatSeconds(book.listened_seconds)}</div>
              <div>재생 {book.sentence_play_count || 0}회</div>
              <div>최근 {formatDate(book.last_studied_at)}</div>
            </div>
          </div>

          {book.total_sentences > 0 && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-bold text-primary">{book.completion_percent}%</span>
                <span className="text-muted-foreground">
                  {book.completed_sentence_count}/{book.total_sentences}문장
                </span>
              </div>
              <Progress value={book.completion_percent} className="h-1.5" />
            </div>
          )}

          {book.completed_page_numbers?.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {book.completed_page_numbers.map((page) => (
                <span key={page} className="px-2 py-0.5 rounded-lg bg-secondary/10 text-secondary text-xs font-bold">
                  {page}P 완료
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}