import React from "react";
import SentenceRow from "@/components/listening-textbook/SentenceRow";

// 공식 교재 재생 목록 — PAGE 번호 오름차순 → 페이지 내부 문장번호 오름차순
// 페이지 제목은 화면 구분용이며 TTS로 읽지 않습니다.
export default function OfficialPlaylistGroupedList({ groups, isPlaying, currentIndex, onListen }) {
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.page.page_number}>
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <span className="px-3 py-1 rounded-xl bg-primary text-white text-xs font-bold">
              PAGE {group.page.page_number}
            </span>
            <h2 className="font-black text-primary truncate">{group.page.title}</h2>
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {group.sentences.length}문장
            </span>
          </div>

          <div className="space-y-3">
            {group.sentences.map((sentence) => (
              <SentenceRow
                key={`${group.page.page_number}-${sentence.order}`}
                number={sentence.order}
                english={sentence.english_text}
                korean={sentence.korean_meaning}
                isActive={isPlaying && currentIndex === sentence.flatIndex}
                onListen={(english) =>
                  onListen(english, `${group.page.page_number}:${sentence.order}`)
                }
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}