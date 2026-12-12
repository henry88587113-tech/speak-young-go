// Heyzine URL 검증 및 파싱
// 공식 문서 기반 허용 호스트: heyzine.com, www.heyzine.com
// 허용 경로: /flip-book/{id}.html
// 썸네일: https://cdn.heyzine.com/flip-book/cover/{id}.jpg (공식 CDN 패턴, 인증 불필요)
// iframe src: 검증된 flipbook URL만 사용, 임의 URL 금지

const ALLOWED_HOSTS = new Set([
  "heyzine.com",
  "www.heyzine.com",
]);

// flipbook ID: 영숫자 (API 응답 패턴: https://heyzine.com/flip-book/{id}.html)
const FLIPBOOK_ID_RE = /^[A-Za-z0-9]+$/;

/**
 * Heyzine flipbook URL을 파싱하여 검증된 flipbook ID, URL, 썸네일 URL을 반환.
 * @param {string} rawUrl - 파싱할 Heyzine URL
 * @returns {{flipbookId: string, flipbookUrl: string, thumbnailUrl: string} | null}
 */
export function parseHeyzineUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // HTTPS 필수
  if (!/^https:\/\//i.test(trimmed)) return null;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  // hostname 정확히 검증
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) return null;

  // /flip-book/{id}.html 패턴 확인
  const parts = parsed.pathname.split("/").filter(Boolean);
  if (parts.length < 2 || parts[0] !== "flip-book") return null;

  // {id}.html 에서 id 추출
  const fileMatch = parts[1].match(/^([A-Za-z0-9]+)\.html$/i);
  if (!fileMatch) return null;

  const flipbookId = fileMatch[1];
  if (!FLIPBOOK_ID_RE.test(flipbookId)) return null;

  return {
    flipbookId,
    flipbookUrl: `https://heyzine.com/flip-book/${flipbookId}.html`,
    thumbnailUrl: `https://cdn.heyzine.com/flip-book/cover/${flipbookId}.jpg`,
  };
}

/**
 * URL이 유효한 Heyzine flipbook URL인지 확인.
 * @param {string} url
 * @returns {boolean}
 */
export function isHeyzineUrl(url) {
  return parseHeyzineUrl(url) !== null;
}