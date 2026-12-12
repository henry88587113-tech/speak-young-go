// src/lib/pdfOnlyMode.js
// PDF 교재 문제 전용 모드 유틸리티
// 활성화 시: 게임이 기존 기본 문제(fallback)로 전환하지 않고 안내 메시지 표시
// 비활성화 시(기본값): 기존 동작 유지 — DB 부족 시 fallback 데이터 사용

const PDF_ONLY_KEY = "younggo_pdf_only_mode";

/**
 * PDF 전용 모드 활성화 여부
 * @returns {boolean}
 */
export function isPdfOnlyMode() {
  try {
    return localStorage.getItem(PDF_ONLY_KEY) === "true";
  } catch {
    return false;
  }
}

/**
 * PDF 전용 모드 설정
 * @param {boolean} enabled
 */
export function setPdfOnlyMode(enabled) {
  try {
    localStorage.setItem(PDF_ONLY_KEY, String(enabled));
  } catch {
    // localStorage 접근 불가 시 무시
  }
}