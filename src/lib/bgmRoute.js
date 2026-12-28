/**
 * bgmRoute.js — 라우트별 배경음악 분위기·양보 판정 (순수 함수 · 영고)
 *
 *  · bright  : 밝고 경쾌한 아케이드/퀴즈 루프 (기본)
 *  · calm    : 읽기·학습 화면 (교재 · 듣고 따라 말하기 · 웹진 · 리스닝 교재 · 커리큘럼)
 *  · mystery : 방탈출 (/escape)
 *  · 양보(yield) : 링고 매치 · 워드 레인(/game/lingo-match · /game/word-rain) — iframe 자체 BGM 엔진에
 *                  소리를 양보해 이중 BGM 이 울리지 않게 한다.
 */
export function moodForRoute(pathname) {
  const p = String(pathname || "/");
  if (p.startsWith("/escape")) return "mystery";
  if (
    p.startsWith("/textbook-learn") ||
    p.startsWith("/listen-and-repeat") ||
    p.startsWith("/listening-textbook") ||
    p.startsWith("/webzine") ||
    p.startsWith("/curriculum") ||
    p.startsWith("/sentence-guide")
  ) {
    return "calm";
  }
  return "bright";
}

/** iframe 자체 BGM 엔진에 양보해야 하는가? (링고 매치 · 워드 레인) */
export function shouldYieldBgm(pathname) {
  return /^\/game\/(lingo-match|word-rain)(\/|$)/.test(String(pathname || ""));
}
