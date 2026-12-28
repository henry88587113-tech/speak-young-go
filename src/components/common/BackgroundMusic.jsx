import React, { useEffect, useSyncExternalStore } from "react";
import { useLocation } from "react-router-dom";
import { initBgm, setMood, setYield, subscribe, toggle, isOn } from "@/lib/bgmEngine";
import { moodForRoute, shouldYieldBgm } from "@/lib/bgmRoute";

const STORAGE_KEY = "yg_bgm_v1";

let started = false;
function ensureInit() {
  if (started) return;
  started = true;
  initBgm({ storageKey: STORAGE_KEY, defaultMood: "bright" });
}

/**
 * 🎵 영고 전 사이트 공용 배경음악 컨트롤러 (₩0 Web Audio 합성 · 3배 증폭판)
 *  · 라우터 안에서 현재 경로를 보고 분위기(bright/calm/mystery)와 양보(링고 iframe)를 바꾼다.
 *  · TTS/원어민 MP3/음성인식 덕킹은 bgmEngine 이 자동 처리.
 */
export function BgmController() {
  const loc = useLocation();
  ensureInit();

  useEffect(() => {
    const p = loc.pathname || "/";
    setYield(shouldYieldBgm(p));
    setMood(moodForRoute(p));
  }, [loc.pathname]);

  return null;
}

/** 🎵 / 🔇 원클릭 토글 (공통 헤더용) */
export function BgmToggle({ className = "" }) {
  ensureInit();
  const on = useSyncExternalStore(subscribe, () => isOn(), () => true);
  const label = on ? "배경음악 끄기 / Turn music off" : "배경음악 켜기 / Turn music on";
  return (
    <button
      type="button"
      className={`bgm-toggle flex items-center justify-center h-9 w-9 rounded-xl text-base transition hover:bg-muted text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${on ? "" : "opacity-60"} ${className}`}
      data-testid="bgm-toggle"
      data-bgm-react="1"
      data-bgm-on={on ? "1" : "0"}
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle();
        try {
          e.currentTarget.blur();
        } catch (_) {}
      }}
    >
      {on ? "🎵" : "🔇"}
    </button>
  );
}

export default BgmController;
