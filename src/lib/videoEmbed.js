// 유튜브/비메오 영상 주소를 안전한 임베드 주소로 변환

export function toEmbedUrl(url) {
  if (!url) return null;
  const trimmed = String(url).trim();
  if (!trimmed) return null;

  // 이미 임베드 주소인 경우 그대로 사용
  if (trimmed.includes("youtube.com/embed/") || trimmed.includes("player.vimeo.com/video/")) {
    return trimmed;
  }

  // 유튜브: watch?v=, youtu.be, /embed/, /v/, /shorts/
  const ytMatch = trimmed.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;

  // 비메오: vimeo.com/123, vimeo.com/video/123
  const vimeoMatch = trimmed.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;

  return null;
}

// YouTube 임베드 주소에 origin 파라미터 추가 (오류 153 방지)
export function toEmbedUrlWithOrigin(url) {
  const embed = toEmbedUrl(url);
  if (!embed) return null;

  if (embed.includes("youtube.com/embed/")) {
    const sep = embed.includes("?") ? "&" : "?";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return origin ? `${embed}${sep}origin=${encodeURIComponent(origin)}` : embed;
  }
  return embed;
}

export function isAllowedVideoUrl(url) {
  if (!url) return false;
  const trimmed = String(url).trim();
  return /youtube\.com|youtu\.be|vimeo\.com/.test(trimmed);
}

// 위험한 HTML/JS 코드 제거
export function sanitizeVideoInput(str) {
  if (!str) return "";
  return String(str)
    .replace(/<script[^>]*>.*?<\/script>/gis, "")
    .replace(/<[^>]*on\w+\s*=\s*"[^"]*"/gi, "")
    .replace(/<[^>]*on\w+\s*=\s*'[^']*'/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/<iframe[^>]*>/gi, "")
    .replace(/<\/iframe>/gi, "")
    .trim();
}