// 학습(study) 모드 게임 — 새로고침(F5) 이어하기.
// ----------------------------------------------------------------
//  · 저장소: sessionStorage (탭을 닫으면 사라진다).
//  · 새로고침(reload) 또는 뒤로가기(back_forward)로 다시 열렸을 때만 이어 간다.
//    주소를 새로 입력하거나 다른 화면을 거쳐 들어오면 예전 판은 버린다.
//  · 게임을 나가면(unmount) 삭제 — 단, 새로고침 중(pagehide/beforeunload)에는 남긴다.
//  · 결과 화면에 들어가면(다 끝났으면) 삭제.
// 2026-12-17 뮤즈 자동검수 FAIL(새로고침 시 진행 초기화) 대응.
import { useEffect } from "react";

const PREFIX = "syg.study.resume.v1.";
const TTL_MS = 6 * 60 * 60 * 1000; // 6시간

export function studyKeyOf(parts) {
  return PREFIX + (Array.isArray(parts) ? parts : [parts]).map((part) => String(part ?? "-")).join(":");
}

function store() {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage || null;
  } catch {
    return null;
  }
}

function isReloadNavigation() {
  try {
    const entries = window.performance?.getEntriesByType?.("navigation") || [];
    const type = entries[0]?.type;
    if (type) return type === "reload" || type === "back_forward";
    const legacy = window.performance?.navigation?.type;
    if (typeof legacy === "number") return legacy === 1 || legacy === 2;
  } catch {
    /* noop */
  }
  return false;
}

export function readStudyResume(key) {
  if (!key || typeof window === "undefined") return null;
  const s = store();
  if (!s) return null;
  try {
    if (!isReloadNavigation()) {
      s.removeItem(key);
      return null;
    }
    const raw = s.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    if (!value.at || Date.now() - Number(value.at) > TTL_MS) {
      s.removeItem(key);
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

export function writeStudyResume(key, value) {
  if (!key || typeof window === "undefined") return;
  const s = store();
  if (!s) return;
  try {
    s.setItem(key, JSON.stringify({ ...value, at: Date.now() }));
  } catch {
    /* 저장소를 못 써도 이번 판은 그대로 진행된다 */
  }
}

export function clearStudyResume(key) {
  if (!key || typeof window === "undefined") return;
  try {
    store()?.removeItem(key);
  } catch {
    /* noop */
  }
}

// 게임 화면을 떠날 때(unmount) 저장을 지운다. 새로고침(F5) 때는 지우지 않는다.
export function useClearStudyOnLeave(key, enabled = true) {
  useEffect(() => {
    if (!enabled || !key || typeof window === "undefined") return undefined;
    let unloading = false;
    const mark = () => {
      unloading = true;
    };
    window.addEventListener("beforeunload", mark);
    window.addEventListener("pagehide", mark);
    return () => {
      window.removeEventListener("beforeunload", mark);
      window.removeEventListener("pagehide", mark);
      if (!unloading) clearStudyResume(key);
    };
  }, [key, enabled]);
}
