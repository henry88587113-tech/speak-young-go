import React from "react";
import { Headphones, Hourglass, Play, ListChecks, Info } from "lucide-react";

// 음성이 아직 등록·공개되지 않은 상태의 '듣고 따라 말하기' 모듈 영역.
// 실제 학습 모듈과 같은 위치·구성을 유지하고, 재생 · 학습 시작 버튼만 비활성화합니다.
// (관리자가 페이지별 음성을 등록하고 공개하면 서버 판정이 active로 바뀌어 자동 활성화됩니다)
export default function WebzineListeningWaiting({ state = "empty" }) {
  const isPrivate = state === "private";

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <Headphones className="w-4 h-4 text-secondary" />
        <h2 className="font-black text-primary">듣고 따라 말하기</h2>
        <span className="text-xs font-semibold text-muted-foreground">0페이지 · 0문장</span>
      </div>

      <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-6 text-center">
        <Hourglass className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
        <p className="font-black text-primary">{isPrivate ? "음성 비공개" : "음성 등록 대기 중"}</p>
        <p className="text-xs text-muted-foreground mt-1">
          {isPrivate
            ? "이 교재의 듣기 음성은 아직 공개되지 않았어요. 공개되면 바로 학습할 수 있어요."
            : "관리자가 이 교재의 페이지별 음성을 등록하고 공개하면 바로 학습할 수 있어요."}
        </p>
      </div>

      {/* 재생 · 학습 시작 — 음성이 준비되기 전에는 비활성 */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          disabled
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-secondary text-white font-bold disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Play className="w-4 h-4" /> 전체 재생
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          disabled
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-secondary text-white text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Play className="w-4 h-4" /> 선택 페이지 학습 시작
        </button>
        <button
          disabled
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-border text-sm font-bold text-primary disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ListChecks className="w-4 h-4" /> 전체 페이지 학습
        </button>
      </div>

      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        음성이 등록되면 페이지 선택 · 선택/전체 학습 · 문장별 재생 · 반복 · 속도 조절을 그대로 사용할 수 있어요.
      </p>
    </div>
  );
}