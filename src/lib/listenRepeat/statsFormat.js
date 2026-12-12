// src/lib/listenRepeat/statsFormat.js
// 듣고 따라 말하기 학습이력 표시용 포맷 유틸 (학생 마이페이지 / 관리자 분석 공용)

const KST = "Asia/Seoul";

export function formatSeconds(total) {
  const seconds = Math.max(0, Math.round(total || 0));
  if (seconds < 60) return `${seconds}초`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return seconds % 60 ? `${minutes}분 ${seconds % 60}초` : `${minutes}분`;
  }
  const hours = Math.floor(minutes / 60);
  return `${hours}시간 ${minutes % 60}분`;
}

export function formatMinutesCompact(total) {
  const minutes = Math.round((total || 0) / 60);
  return `${minutes}분`;
}

export function formatDate(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("ko-KR", { timeZone: KST, year: "numeric", month: "2-digit", day: "2-digit" });
}

export function formatDateTime(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("ko-KR", {
    timeZone: KST,
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// 이번 주 / 지난 주 / 변화 — 근거 없는 향상률 표현은 사용하지 않는다
export function formatDelta(current, previous, unit = "") {
  const diff = (current || 0) - (previous || 0);
  if (diff > 0) return `+${diff}${unit}`;
  if (diff < 0) return `-${Math.abs(diff)}${unit}`;
  return unit ? `0${unit}` : "0";
}

export function deltaTone(current, previous) {
  const diff = (current || 0) - (previous || 0);
  if (diff > 0) return "up";
  if (diff < 0) return "down";
  return "same";
}

export function pageLabel(pageNumbers) {
  const list = (pageNumbers || []).filter((n) => Number.isFinite(Number(n)));
  if (!list.length) return "-";
  return list.map((n) => `${n}P`).join(", ");
}

export function setLabel(setNumbers) {
  const list = (setNumbers || []).filter((n) => Number.isFinite(Number(n)));
  if (!list.length) return "-";
  return list.map((n) => `SET ${n}`).join(", ");
}