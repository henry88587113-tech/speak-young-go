// 일반 교재 듣기 학습 접근 — 3단계: 최종 판정은 서버 함수(getWebzineListening)가 담당합니다.
// WebzineListening 직접 READ는 관리자 전용이므로, 학생은 서버 검증을 통과한 경우에만
// 재생용 문장 데이터를 받습니다. (기존 듣고 따라 말하기 데이터/로더와 완전 분리)
import { base44 } from "@/api/base44Client";

// 서버 사유 코드 → 화면 안내 문구
export const ACCESS_REASONS = {
  NOT_AUTHENTICATED: "로그인이 필요해요.",
  NOT_FOUND: "교재를 찾을 수 없어요.",
  DELETED: "교재를 찾을 수 없어요.",
  NOT_PUBLISHED: "아직 공개되지 않은 교재예요.",
  NOT_GRANTED: "이 교재의 열람 권한이 없어요.",
  REVOKED: "이 교재의 열람 권한이 회수되었어요.",
  NOT_STARTED: "아직 열람 기간이 시작되지 않았어요.",
  EXPIRED: "이 교재의 열람 기간이 만료되었어요.",
  CONFLICT: "열람 권한 정보를 확인할 수 없어요.",
  NO_LISTENING: "이 교재에는 등록된 듣기 음성이 없어요.",
  LISTENING_PRIVATE: "이 교재의 듣기 음성은 아직 공개되지 않았어요.",
  NO_PAGES: "학습할 수 있는 페이지가 없어요.",
  INVALID_REQUEST: "접근 정보를 확인할 수 없어요.",
  SERVER_ERROR: "잠시 후 다시 시도해주세요.",
};

// 유효 문장이 있는 페이지만 — PAGE 번호 오름차순
export function usablePages(listening) {
  return [...(listening?.pages || [])]
    .filter((page) => (page.sentences || []).length > 0)
    .sort((a, b) => a.page_number - b.page_number);
}

// 학습 화면 진입용 — 서버가 접근 권한을 검증한 뒤 문장 데이터를 반환합니다.
export async function loadListeningAccess(webzineId) {
  try {
    const res = await base44.functions.invoke("getWebzineListening", {
      action: "access",
      webzine_id: webzineId,
    });
    const data = res?.data || {};
    return {
      webzine: data.webzine || null,
      listening: data.listening || null,
      adminPreview: data.admin_preview === true,
      verdict: {
        allowed: data.allowed === true,
        reason: data.allowed ? "" : data.reason || "SERVER_ERROR",
      },
    };
  } catch (e) {
    return {
      webzine: null,
      listening: null,
      adminPreview: false,
      verdict: {
        allowed: false,
        reason: e?.response?.data?.reason || "SERVER_ERROR",
      },
    };
  }
}

// 교재 팝업의 '듣고 따라 말하기' 모듈 영역 — 서버가 열람 권한과 음성 준비 상태를 판정합니다.
// state: active(재생 가능) | empty(음성 등록 대기) | private(음성 비공개) | blocked(열람 불가)
// 문장 데이터(listening)는 active일 때만 내려오며, 그 외에는 null입니다.
export async function loadListeningModule(webzineId) {
  const fallback = {
    visible: false,
    state: "blocked",
    reason: "SERVER_ERROR",
    adminPreview: false,
    listening: null,
  };
  if (!webzineId) return { ...fallback, reason: "INVALID_REQUEST" };
  try {
    const res = await base44.functions.invoke("getWebzineListening", {
      action: "module",
      webzine_id: webzineId,
    });
    const data = res?.data || {};
    return {
      visible: data.visible === true,
      state: data.state || "empty",
      reason: data.reason || "",
      adminPreview: data.admin_preview === true,
      listening: data.listening || null,
    };
  } catch (e) {
    return { ...fallback, reason: e?.response?.data?.reason || "SERVER_ERROR" };
  }
}

// 목록 화면 — 서버가 판정한 '듣기 학습' 버튼 대상 교재 id 집합
export async function loadListenableWebzineIds() {
  try {
    const res = await base44.functions.invoke("getWebzineListening", {
      action: "listenable_ids",
    });
    return new Set(res?.data?.ids || []);
  } catch {
    return new Set();
  }
}