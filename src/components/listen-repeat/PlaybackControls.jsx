import React from "react";
import { Play, Pause, Square, Repeat, Infinity as InfinityIcon, Gauge, Clock } from "lucide-react";

// 재생 컨트롤 — 전체재생/일시정지/이어서/정지, 반복(1/3/5/무한), 속도, 쉬는시간
export default function PlaybackControls({
  status,
  repeat,
  setRepeat,
  rate,
  setRate,
  gap,
  setGap,
  infinite,
  setInfinite,
  onPlayAll,
  onPause,
  onResume,
  onStop,
  disabled,
}) {
  const isPlaying = status === "playing";
  const isPaused = status === "paused";

  const REPEATS = [
    { label: "1회", value: 1 },
    { label: "3회", value: 3 },
    { label: "5회", value: 5 },
  ];
  const RATES = [0.5, 0.75, 1.0, 1.25, 1.5];
  const GAPS = [
    { label: "2초", value: 2000 },
    { label: "3초", value: 3000 },
    { label: "5초", value: 5000 },
  ];

  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
      {/* 메인 재생 버튼 */}
      <div className="flex items-center gap-2 flex-wrap">
        {!isPlaying && !isPaused ? (
          <button
            onClick={onPlayAll}
            disabled={disabled}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-secondary text-white font-bold disabled:opacity-40 hover:bg-secondary/90 transition-colors"
          >
            <Play className="w-4 h-4" /> 전체 재생
          </button>
        ) : isPlaying ? (
          <button
            onClick={onPause}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white font-bold hover:bg-primary/90 transition-colors"
          >
            <Pause className="w-4 h-4" /> 일시정지
          </button>
        ) : (
          <button
            onClick={onResume}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-secondary text-white font-bold hover:bg-secondary/90 transition-colors"
          >
            <Play className="w-4 h-4" /> 이어서 재생
          </button>
        )}
        <button
          onClick={onStop}
          disabled={!isPlaying && !isPaused}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-muted text-foreground font-bold disabled:opacity-40 hover:bg-muted/70 transition-colors"
        >
          <Square className="w-4 h-4" /> 정지
        </button>
      </div>

      {/* 반복 */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground">
          <Repeat className="w-4 h-4" /> 반복
        </span>
        {REPEATS.map((r) => (
          <button
            key={r.value}
            onClick={() => {
              setRepeat(r.value);
              setInfinite(false);
            }}
            className={`px-3 py-1.5 rounded-xl text-sm font-bold transition-colors ${
              !infinite && repeat === r.value
                ? "bg-primary text-white"
                : "bg-muted text-foreground hover:bg-muted/70"
            }`}
          >
            {r.label}
          </button>
        ))}
        <button
          onClick={() => setInfinite(true)}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-sm font-bold transition-colors ${
            infinite
              ? "bg-secondary text-white"
              : "bg-muted text-foreground hover:bg-muted/70"
          }`}
        >
          <InfinityIcon className="w-4 h-4" /> 무한
        </button>
      </div>

      {/* 속도 */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground">
          <Gauge className="w-4 h-4" /> 속도
        </span>
        {RATES.map((r) => (
          <button
            key={r}
            onClick={() => setRate(r)}
            className={`px-3 py-1.5 rounded-xl text-sm font-bold transition-colors ${
              rate === r
                ? "bg-primary text-white"
                : "bg-muted text-foreground hover:bg-muted/70"
            }`}
          >
            {r}x
          </button>
        ))}
      </div>

      {/* 쉬는 시간 */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground">
          <Clock className="w-4 h-4" /> 쉬는 시간
        </span>
        {GAPS.map((g) => (
          <button
            key={g.value}
            onClick={() => setGap(g.value)}
            className={`px-3 py-1.5 rounded-xl text-sm font-bold transition-colors ${
              gap === g.value
                ? "bg-primary text-white"
                : "bg-muted text-foreground hover:bg-muted/70"
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>
    </div>
  );
}