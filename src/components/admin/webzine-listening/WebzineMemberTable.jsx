import React from "react";
import { Search, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatSeconds, formatDate } from "@/lib/listenRepeat/statsFormat";

const SORTS = [
  ["recent", "최근 학습순"],
  ["time", "학습시간순"],
  ["plays", "재생량순"],
];

// 📖 관리자 — 일반 교재 듣기 학생별 현황 (검색 · 정렬 · 상세)
export default function WebzineMemberTable({ members = [], search, onSearch, sort, onSort, onSelect }) {
  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="이름 또는 이메일 검색"
            className="rounded-xl pl-9"
          />
        </div>
        <div className="flex gap-2 flex-wrap sm:ml-auto">
          {SORTS.map(([value, label]) => (
            <button
              key={value}
              onClick={() => onSort(value)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                sort === value
                  ? "bg-secondary text-white border-secondary"
                  : "border-border text-muted-foreground hover:border-primary/40"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[820px]">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="text-left font-semibold px-4 py-3">학생</th>
              <th className="text-left font-semibold px-4 py-3">이메일</th>
              <th className="text-right font-semibold px-4 py-3">누적 학습시간</th>
              <th className="text-right font-semibold px-4 py-3">학습 기록</th>
              <th className="text-right font-semibold px-4 py-3">재생 횟수</th>
              <th className="text-right font-semibold px-4 py-3">완료 문장</th>
              <th className="text-right font-semibold px-4 py-3">완료 PAGE</th>
              <th className="text-left font-semibold px-4 py-3">최근 학습일</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {members.map((member) => (
              <tr
                key={member.user_id}
                onClick={() => onSelect(member.user_id)}
                className="hover:bg-muted/40 cursor-pointer"
              >
                <td className="px-4 py-3 font-semibold text-primary whitespace-nowrap">{member.name || "이름없음"}</td>
                <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{member.email || "-"}</td>
                <td className="px-4 py-3 text-right font-bold">{formatSeconds(member.total_seconds)}</td>
                <td className="px-4 py-3 text-right">{member.session_count}회</td>
                <td className="px-4 py-3 text-right font-bold text-secondary">{member.total_plays}</td>
                <td className="px-4 py-3 text-right">{member.completed_sentence_count}</td>
                <td className="px-4 py-3 text-right">{member.completed_page_count}</td>
                <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                  {formatDate(member.last_studied_at)}
                </td>
                <td className="px-4 py-3 text-right">
                  <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto" />
                </td>
              </tr>
            ))}
            {members.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">
                  일반 교재 듣기 학습 기록이 있는 학생이 없습니다.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}