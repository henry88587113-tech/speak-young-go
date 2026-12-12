import React from "react";
import { formatSeconds, formatDate } from "@/lib/listenRepeat/statsFormat";

// 📖 관리자 — 일반 교재별 듣기 학습 현황
export default function WebzineBookTable({ books = [] }) {
  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[760px]">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="text-left font-semibold px-4 py-3">교재</th>
              <th className="text-right font-semibold px-4 py-3">학습 학생</th>
              <th className="text-right font-semibold px-4 py-3">학습 기록</th>
              <th className="text-right font-semibold px-4 py-3">누적 학습시간</th>
              <th className="text-right font-semibold px-4 py-3">재생 횟수</th>
              <th className="text-right font-semibold px-4 py-3">완료 문장</th>
              <th className="text-right font-semibold px-4 py-3">완료 PAGE</th>
              <th className="text-left font-semibold px-4 py-3">최근 학습일</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {books.map((book) => (
              <tr key={book.webzine_id || book.webzine_title}>
                <td className="px-4 py-3 font-semibold text-primary">{book.webzine_title || "일반 교재"}</td>
                <td className="px-4 py-3 text-right">{book.student_count}명</td>
                <td className="px-4 py-3 text-right">{book.session_count}회</td>
                <td className="px-4 py-3 text-right font-bold">{formatSeconds(book.total_seconds)}</td>
                <td className="px-4 py-3 text-right font-bold text-secondary">{book.total_plays}</td>
                <td className="px-4 py-3 text-right">{book.completed_sentence_count}</td>
                <td className="px-4 py-3 text-right">{book.completed_page_count}</td>
                <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                  {formatDate(book.last_studied_at)}
                </td>
              </tr>
            ))}
            {books.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                  일반 교재 듣기 학습 기록이 있는 교재가 없습니다.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}