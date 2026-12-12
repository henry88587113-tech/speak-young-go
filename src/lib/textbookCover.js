// 웹진 교재 표지 경로 해석 — 교재 소개 섹션/유형 카드 공용 (읽기 전용)
import { parseHeyzineUrl } from "@/lib/heyzineValidator";

export const isValidUrl = (url) => {
  if (!url || typeof url !== "string") return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

// 표지 우선순위: 1. 직접 등록 표지(cover_image_url)
//               2. Heyzine full_url/sample_url에서 추출한 자동 썸네일
//               3. null → 호출부의 기존 기본 이미지(그라데이션) 사용
export function resolveWebzineCover(webzine) {
  if (!webzine) return null;
  if (isValidUrl(webzine.cover_image_url)) return webzine.cover_image_url;
  const full = isValidUrl(webzine.full_url) ? parseHeyzineUrl(webzine.full_url) : null;
  const sample = isValidUrl(webzine.sample_url) ? parseHeyzineUrl(webzine.sample_url) : null;
  return full?.thumbnailUrl || sample?.thumbnailUrl || null;
}