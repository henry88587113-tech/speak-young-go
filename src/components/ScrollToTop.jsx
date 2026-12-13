import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * ScrollToTop — 화면(라우트)이 바뀔 때마다 스크롤을 맨 위로 되돌린다.
 *
 *  · 게임 카드를 눌러 들어가면 문제 화면이 아니라 페이지 맨 아래 푸터가 먼저 보이던 문제 수정.
 *    (브라우저가 이전 스크롤 위치를 그대로 복원하거나, 라우트만 바뀌고 스크롤은 그대로여서 생김)
 *  · 해시(#/page#section)로 들어올 때만 해당 위치로 이동한다.
 *  · 뒤로가기(POP)에서도 경로가 바뀌면 맨 위로 올린다 — 푸터가 먼저 보이는 현상을 막는다.
 */

const getHashId = (hash) => {
  const rawId = hash.slice(1);
  try {
    return decodeURIComponent(rawId);
  } catch {
    return rawId;
  }
};

function scrollToTopNow() {
  // window.scrollTo 만으로는 일부 모바일 브라우저에서 늦게 적용되므로 둘 다 처리한다.
  try {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  } catch {
    window.scrollTo(0, 0);
  }
  const el = document.scrollingElement || document.documentElement;
  if (el) el.scrollTop = 0;
  if (document.body) document.body.scrollTop = 0;
}

export default function ScrollToTop() {
  const { pathname, hash, key } = useLocation();

  // 새로고침·뒤로가기에서 브라우저가 예전 스크롤 위치를 복원하지 않게 한다.
  useEffect(() => {
    if (typeof window === "undefined" || !("scrollRestoration" in window.history)) return;
    const prev = window.history.scrollRestoration;
    try { window.history.scrollRestoration = "manual"; } catch { /* noop */ }
    return () => {
      try { window.history.scrollRestoration = prev || "auto"; } catch { /* noop */ }
    };
  }, []);

  useEffect(() => {
    // 경로가 바뀌면 무조건 맨 위부터 — 화면이 그려지기 전에 먼저 올린다.
    scrollToTopNow();

    if (!hash) return undefined;

    // 해시 대상은 화면이 그려진 뒤에야 존재한다. 몇 번 재시도하며 찾는다.
    const id = getHashId(hash);
    let tries = 0;
    let timer = 0;

    const attempt = () => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      tries += 1;
      if (tries < 14) timer = window.setTimeout(attempt, 90);
    };

    timer = window.setTimeout(attempt, 70);
    return () => window.clearTimeout(timer);
  }, [pathname, hash, key]);

  return null;
}
