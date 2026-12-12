// 안전한 YouTube URL 파서 및 검증기
// 허용 호스트: youtube.com, www.youtube.com, m.youtube.com, youtu.be, www.youtube-nocookie.com
// 지원 형식: watch?v=, shorts/, youtu.be/, embed/
// 영상 ID: 11자리 [A-Za-z0-9_-]
// HTTPS 필수, 임의 URL을 iframe src로 직접 사용하지 않고 검증된 영상 ID로 embed URL 생성

const ALLOWED_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "www.youtube-nocookie.com",
]);

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * YouTube URL을 파싱하여 검증된 영상 ID, embed URL, 썸네일 URL을 반환.
 * @param {string} rawUrl - 파싱할 YouTube URL
 * @returns {{videoId: string, embedUrl: string, thumbnailUrl: string} | null}
 */
export function parseYouTubeUrl(rawUrl) {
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

  let videoId = null;

  if (host === "youtu.be") {
    // youtu.be/{id}
    const id = parsed.pathname.slice(1).split("/")[0];
    if (VIDEO_ID_RE.test(id)) videoId = id;
  } else {
    // youtube.com / www.youtube.com / m.youtube.com / www.youtube-nocookie.com
    // watch?v={id}, /embed/{id}, /shorts/{id}
    const vParam = parsed.searchParams.get("v");
    if (vParam && VIDEO_ID_RE.test(vParam)) {
      videoId = vParam;
    } else {
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (parts.length >= 2 && (parts[0] === "embed" || parts[0] === "shorts")) {
        if (VIDEO_ID_RE.test(parts[1])) videoId = parts[1];
      }
    }
  }

  if (!videoId) return null;

  return {
    videoId,
    embedUrl: `https://www.youtube.com/embed/${videoId}`,
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  };
}

/**
 * URL이 유효한 YouTube 영상 URL인지 확인.
 * @param {string} url
 * @returns {boolean}
 */
export function isYouTubeUrl(url) {
  return parseYouTubeUrl(url) !== null;
}