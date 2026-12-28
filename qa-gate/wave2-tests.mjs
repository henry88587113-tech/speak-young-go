// 2026-12-28 🏗️ 2027 Wave 2 (영고 플로팅 가림 수리 · 영어 잔존 · BGM 3배) 회귀 테스트
//   node qa-gate/wave2-tests.mjs
//  ① 게임·방탈출·퀴즈·학습 화면에서 💬 AI · 🐛 버그 플로팅 버튼 자동 숨김 판정
//  ② 배경음악 3배 증폭판(bgmEngine) · 라우트 분위기/양보(링고 iframe 이중 BGM 방지) · 공통 헤더 토글
//  ③ 영어 모드 잔존 수리 — 💬 AI 안내 도우미 · 🐛 버그 신고 창이 <html lang> 변경을 따라감

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
let pass = 0;
const fails = [];
const ok = (name, cond, detail = "") => {
  if (cond) pass += 1;
  else fails.push(`${name}${detail ? " — " + detail : ""}`);
};

/* ① 플로팅 버튼 숨김 판정 */
{
  const F = await import("../src/lib/fabVisibility.js");
  const hidden = [
    "/game/lingo-match", "/game/word-rain", "/game/word-defense", "/game/typing", "/game/spelling",
    "/game/fill-blank", "/game/sentence-order", "/game/image-click", "/game/timed-quiz", "/game/mock-exam",
    "/escape", "/team-battle", "/battle/s/ABC123", "/battle/j/ABC123", "/ai-tutor", "/level-test",
    "/textbook-learn", "/listen-and-repeat", "/listening-textbook/kb-1", "/webzine-listening/abc", "/webzine-listening/abc/study",
  ];
  hidden.forEach((p) => ok(`① 숨김 ${p}`, F.shouldHideFabs(p) === true));
  const shown = ["/", "/games", "/listening-textbooks", "/about", "/ranking", "/rewards", "/study", "/webzine", "/dashboard"];
  shown.forEach((p) => ok(`① 보임 ${p}`, F.shouldHideFabs(p) === false));
  const gate = read("src/components/common/FabVisibilityGate.jsx");
  ok("① FabVisibilityGate 가 html[data-fabs-hidden] 를 세운다", gate.includes('setAttribute("data-fabs-hidden", "true")') && gate.includes("removeAttribute"));
  ok("① App.jsx 에 FabVisibilityGate 배선", read("src/App.jsx").includes("FabVisibilityGate"));
  const css = read("src/index.css");
  ok("① CSS: data-fabs-hidden 로 #ahw-root·#bmn-bug-btn·ahw-fab 숨김", /html\[data-fabs-hidden="true"\] #ahw-root/.test(css) && css.includes('html[data-fabs-hidden="true"] #bmn-bug-btn') && css.includes('html[data-fabs-hidden="true"] .ahw-fab'));
  ok("① 기존 숨김 규칙 보존(vc-modal-open · po-broadcast-live)", css.includes(".vc-modal-open #ahw-root") && css.includes(".po-broadcast-live #ahw-root"));
}

/* ② BGM 3배 증폭판 + 라우트 */
{
  const B = await import("../src/lib/bgmEngine.js");
  ok("② BGM_VOL bright .36 / calm .26 / mystery .28 / duck .06 / mic 0", B.BGM_VOL.bright === 0.36 && B.BGM_VOL.calm === 0.26 && B.BGM_VOL.mystery === 0.28 && B.BGM_VOL.duck === 0.06 && B.BGM_VOL.mic === 0);
  const src = read("src/lib/bgmEngine.js");
  ok("② 컴프레서(리미터) 탑재", /createDynamicsCompressor/.test(src) && /threshold\.value = -14/.test(src));
  ok("② 첫 탭 가드(.bgm-toggle 무시)", src.includes("closest('.bgm-toggle')"));
  ok("② setYield 양보 API", typeof B.setYield === "function" && /export function setYield/.test(src));
  const st = B.getState();
  ok("② 양보 기본 false · setYield(true) → gainTarget 0", st.yielded === false && B.setYield(true) === true && B.getState().gainTarget === 0 && B.getState().yielded === true && (B.setYield(false), true));
  const R = await import("../src/lib/bgmRoute.js");
  ok("② 방탈출 → mystery", R.moodForRoute("/escape") === "mystery");
  ok("② 읽기·학습 → calm", R.moodForRoute("/textbook-learn") === "calm" && R.moodForRoute("/listen-and-repeat") === "calm" && R.moodForRoute("/webzine-listening/a/study") === "calm");
  ok("② 기본 · 게임 → bright", R.moodForRoute("/") === "bright" && R.moodForRoute("/game/typing") === "bright");
  ok("② 링고 매치·워드 레인 → 양보(이중 BGM 0)", R.shouldYieldBgm("/game/lingo-match") === true && R.shouldYieldBgm("/game/word-rain") === true && R.shouldYieldBgm("/game/typing") === false);
  ok("② App.jsx BgmController · Navbar BgmToggle 배선", read("src/App.jsx").includes("BgmController") && read("src/components/layout/Navbar.jsx").includes("BgmToggle"));
  ok("② iframe 게임 HTML 2종 자체 BGM 볼륨(0.36·0.06) 유지", read("public/games/lingo-match.html").includes("normal: 0.36") && read("public/games/word-rain.html").includes("normal: 0.36"));
}

/* ③ 영어 모드 잔존 수리 (위젯) */
{
  const ahw = read("src/lib/aiHelpWidget.js");
  ok("③ aiHelpWidget 이 <html lang> 변경을 따라감", ahw.includes("MutationObserver") && ahw.includes("attributeFilter: ['lang']"));
  const er = read("src/lib/errorReporter.js");
  ok("③ 버그 신고 버튼/창 한국어·영어 전환", er.includes("const BUG_UI =") && er.includes("Report a bug") && er.includes("bugUi()"));
  ok("③ errorReporter 나머지 export 보존(isChunkLoadError 등)", /export function isChunkLoadError/.test(er) && /export async function hardReloadFresh/.test(er) && /export function installChunkLoadRecovery/.test(er));
}

if (fails.length) {
  console.log(`영고 Wave 2 회귀 테스트: ${pass} PASS · ${fails.length} FAIL`);
  fails.slice(0, 20).forEach((f) => console.log("  ✗ " + f));
  process.exit(1);
}
console.log(`🛡️ 영고 Wave 2 회귀 테스트: ${pass}건 통과 · 실패 0`);
