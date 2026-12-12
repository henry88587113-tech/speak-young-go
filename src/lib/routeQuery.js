/**
 * routeQuery.js — HashRouter 환경에서도 URL 쿼리를 읽는 도우미.
 *
 * 주소가 `.../#/listen-and-repeat?mode=official&bookId=...` 처럼
 * 해시 안에 쿼리가 들어오므로 window.location.search 로는 읽을 수 없다.
 */
export function getRouteQuery() {
  if (typeof window === 'undefined') return new URLSearchParams();
  const hash = window.location.hash || '';
  const qIndex = hash.indexOf('?');
  if (qIndex >= 0) return new URLSearchParams(hash.slice(qIndex + 1));
  return new URLSearchParams(window.location.search || '');
}

export function routeHref(path) {
  return `#${path.startsWith('/') ? path : `/${path}`}`;
}
