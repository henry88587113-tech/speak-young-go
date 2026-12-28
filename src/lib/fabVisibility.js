/**
 * fabVisibility.js — 우하단 플로팅 버튼(💬 AI 안내 도우미 · 🐛 버그 신고)을 숨길 화면 판정 (영고)
 *
 * 성헌님 실기기 캡처(younggo-390-match.png · younggo-390-rain.png) 제보:
 *   링고 매치 [발음]·[설정], 워드 레인 [발음]·[설정] 등 게임 하단 버튼 위에
 *   💬 AI · 🐛 버그 버튼이 겹쳐 가린다.
 * → 게임·방탈출·퀴즈·학습·입력 화면에서는 라우트 기준으로 자동 숨김(html[data-fabs-hidden="true"]).
 */
export const HIDDEN_PREFIXES = [
  "/game/",            // /game/lingo-match · /game/word-rain · /game/typing … 모든 게임 화면
  "/escape",
  "/team-battle",
  "/battle/s/", "/battle/j/",
  "/ai-tutor",
  "/level-test",
  "/textbook-learn",
  "/listen-and-repeat",
  "/listening-textbook/",
  "/webzine-listening/",
  "/admin/",
];

export function shouldHideFabs(pathname) {
  const p = String(pathname || "/").replace(/\/+$/, "") || "/";
  if (p === "/games") return false; // 게임 허브(목록)는 그대로 보인다
  if (p === "/listening-textbooks") return false; // 교재 목록은 그대로
  return HIDDEN_PREFIXES.some((prefix) => p === prefix.replace(/\/+$/, "") || p.startsWith(prefix));
}

export default shouldHideFabs;
