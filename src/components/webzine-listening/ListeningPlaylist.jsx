import React from "react";
import { Languages } from "lucide-react";
import PlaybackControls from "@/components/listen-repeat/PlaybackControls";
import OfficialPlaylistGroupedList from "@/components/listen-repeat/OfficialPlaylistGroupedList";

// 일반 교재 듣기 학습 재생 영역 — 기존 듣고 따라 말하기 컴포넌트를 그대로 사용합니다.
export default function ListeningPlaylist({
  groups,
  playlist,
  lang,
  repeat,
  setRepeat,
  rate,
  setRate,
  gap,
  setGap,
  infinite,
  setInfinite,
  tts,
  onPlayAll,
  onPause,
  onResume,
  onStop,
  onListenOne,
}) {
  return (
    <>
      <div className="flex items-center gap-2 flex-wrap mb-4">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-primary text-white text-xs font-bold">
          <Languages className="w-3.5 h-3.5" /> 음성 언어: {lang === "ko-KR" ? "한국어" : "영어"}
        </span>
        <span className="text-xs font-semibold text-muted-foreground">
          {groups.length}페이지 · {playlist.length}문장
        </span>
      </div>

      <PlaybackControls
        status={tts.status}
        repeat={repeat}
        setRepeat={setRepeat}
        rate={rate}
        setRate={setRate}
        gap={gap}
        setGap={setGap}
        infinite={infinite}
        setInfinite={setInfinite}
        onPlayAll={onPlayAll}
        onPause={onPause}
        onResume={onResume}
        onStop={onStop}
        disabled={playlist.length === 0}
      />

      <div className="mt-6">
        <OfficialPlaylistGroupedList
          groups={groups}
          isPlaying={tts.status !== "idle"}
          currentIndex={tts.currentIndex}
          onListen={onListenOne}
        />
      </div>
    </>
  );
}