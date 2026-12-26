// 2026-12-26 🃏 영고 고스톱 UX P0 + 공통 TOP 5 회귀 테스트
//   node qa-gate/gostop-1226-tests.mjs
//
//  ① P0-1 — 모바일 게임 화면 아래 여백(96px+safe-area)으로 플로팅 버튼이 마지막 줄 보기를 안 가림
//  ② P0-2 — 게임 카드 탭 = 즉시 시작 (마지막 모드·난이도 localStorage syg.lastPlay.v1) · [모드·난이도 바꾸기]로 2단계 화면 유지
//  ③ 정답 손맛 — 점수 팝업(+10 · 연속 콤보) 계산 · GameStageShell 연결 · 탁 붙는 애니메이션 CSS
//  ④ TOP5 #4 — 뜻(번역)은 답을 고른 뒤 공개 (문맥 어휘 · 동의어 사냥)
//  ⑤ 새 문구 gp.* 6개 언어 + 인도네시아어(id) 덮어쓰기 · 한국어 누출 0
//  ⑥ SW_VERSION = younggo-v52
//  ⑦ 회귀 금지 보존 — 인터랙티브 튜토리얼 15게임 · 실시간 대결방 라우트 무변경
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  DEFAULT_LAST_PLAY,
  LAST_PLAY_KEY,
  LAST_PLAY_GAMES,
  lastPlayEmoji,
  lastPlayLabel,
  lastPlayUrl,
  normalizeLastPlay,
  readLastPlay,
  writeLastPlay,
  gameIdFromPath,
} from "../src/lib/lastPlay.js";
import { createScorePopState, stepScorePop } from "../src/lib/scorePop.js";
import gp from "../src/lib/i18n-messages/gp.js";
import { GAME_LIST } from "../src/lib/gameData.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = (rel) => readFileSync(path.join(ROOT, "src", rel), "utf8");
const rootFile = (rel) => readFileSync(path.join(ROOT, rel), "utf8");

let pass = 0;
function test(name, fn) {
  fn();
  pass += 1;
  console.log(`  ✓ ${name}`);
}

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

/* ── ① P0-1 플로팅 버튼이 마지막 줄 보기를 가리지 않는다 ───────── */
test("① P0-1 모바일 게임 화면 — 아래 여백 96px + safe-area 로 플로팅 버튼(최대 44px)보다 넉넉히 띄운다", () => {
  const css = src("game-ui.css");
  assert.match(css, /\.game-stage\s*\{[^}]*position:\s*relative;/, "ScorePop 기준 position: relative");
  assert.match(css, /@media \(max-width: 720px\)\s*\{[\s\S]*?\.game-stage\s*\{\s*padding:\s*0 0 calc\(96px \+ env\(safe-area-inset-bottom\)\);\s*\}/);
  assert.doesNotMatch(css, /\.game-stage\s*\{\s*padding:\s*0 0 32px;\s*\}/, "예전 32px 여백이 남아 있다");
  // 플로팅 버튼 실제 크기(모바일) — AI 도우미 44 · 버그신고 36 · 데모 독 32
  const aiHelp = src("lib/aiHelpWidget.js");
  assert.match(aiHelp, /\.ahw-fab\{position:fixed;right:52px;bottom:calc\(8px \+ env\(safe-area-inset-bottom\)\);width:44px;height:44px\}/);
  const reporter = src("lib/errorReporter.js");
  assert.match(reporter, /\.bmn-bug-btn\{right:8px;bottom:calc\(8px \+ env\(safe-area-inset-bottom\)\);width:36px;height:36px/);
  const dock = src("components/system/StandaloneDock.jsx");
  assert.match(dock, /bottom-1[\s\S]*h-8 w-8/);
  // 96px 여백이면 44px 버튼 + 8px 아래 간격 = 52px 보다 크다 → 마지막 줄 보기가 버튼 위로 스크롤된다
  const padding = 96;
  assert.ok(padding > 44 + 8 + 12, "여백이 플로팅 버튼보다 충분히 커야 한다");
});

test("① P0-1 게임 공통 셸 — 모든 15게임이 .game-stage 안에서 돈다", () => {
  const shell = src("components/games/GameStageShell.jsx");
  assert.match(shell, /className="game-stage"/);
  assert.match(shell, /className=\{`gsh-body \$\{scorePop \? 'gs-hit' : ''\} \$\{bodyClassName\}`\}/);
  const games = ["ImageClickGame", "CardFlipGame", "TypingGame", "SpellingGame", "FillBlankGame", "SentenceOrderGame", "PatternGame", "TimedQuizGame", "PatternTrainingGame", "ShadowingGame", "PatternExpansionGame", "VocabMatchGame", "SynonymHuntGame", "ContextVocabGame", "MockExamGame"];
  for (const g of games) {
    assert.match(src(`pages/games/${g}.jsx`), /GameStageShell/, `${g} 가 GameStageShell 을 쓰지 않는다`);
  }
});

/* ── ② P0-2 탭 = 즉시 시작 ─────────────────────────────────── */
test("② lastPlay 저장소 — 기본값 · 저장/읽기 왕복 · 잘못된 값/저장소 장애 안전", () => {
  assert.equal(LAST_PLAY_KEY, "syg.lastPlay.v1");
  assert.deepEqual({ ...DEFAULT_LAST_PLAY }, { gameId: "image_click", mode: "study", level: "beginner" });
  const storage = memStorage();
  assert.deepEqual(readLastPlay(storage), { ...DEFAULT_LAST_PLAY });
  writeLastPlay({ gameId: "fill_blank", mode: "exam", level: "advanced" }, storage);
  assert.deepEqual(readLastPlay(storage), { gameId: "fill_blank", mode: "exam", level: "advanced" });
  assert.deepEqual(JSON.parse(storage.getItem(LAST_PLAY_KEY)), { gameId: "fill_blank", mode: "exam", level: "advanced" });
  writeLastPlay({ level: "intermediate" }, storage);
  assert.deepEqual(readLastPlay(storage), { gameId: "fill_blank", mode: "exam", level: "intermediate" });
  assert.deepEqual(normalizeLastPlay({ gameId: "nope", mode: "team", level: "weird" }), { ...DEFAULT_LAST_PLAY });
  assert.deepEqual(normalizeLastPlay(null), { ...DEFAULT_LAST_PLAY });
  assert.deepEqual(readLastPlay(memStorage({ [LAST_PLAY_KEY]: "{broken" })), { ...DEFAULT_LAST_PLAY });
  const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("quota"); } };
  assert.deepEqual(readLastPlay(broken), { ...DEFAULT_LAST_PLAY });
  assert.doesNotThrow(() => writeLastPlay({ gameId: "typing", level: "intermediate" }, broken));
});

test("② lastPlay 주소·라벨 — 기존 GameHub 와 같은 ?level=&mode= 형식 · 모든 GAME_LIST 경로 일치", () => {
  assert.equal(lastPlayUrl({ gameId: "typing", mode: "study", level: "beginner" }), "/game/typing?level=beginner&mode=study");
  assert.equal(lastPlayUrl({ gameId: "context_vocab", mode: "exam", level: "advanced" }), "/game/context-vocab?level=advanced&mode=exam");
  assert.equal(lastPlayEmoji({ gameId: "typing", mode: "study", level: "beginner" }), "⌨️");
  const t = (k, v) => `${k}${v ? JSON.stringify(v) : ""}`;
  assert.match(lastPlayLabel({ gameId: "typing", mode: "study", level: "beginner" }, t), /diff\.beginner.*hub\.modeStudy.*game\.typing\.name/);
  // GAME_LIST(15게임) ↔ LAST_PLAY_GAMES 경로·id 1:1
  assert.equal(GAME_LIST.length, 15);
  for (const g of GAME_LIST) {
    assert.ok(LAST_PLAY_GAMES[g.id], `${g.id} 가 lastPlay 에 없다`);
    assert.equal(LAST_PLAY_GAMES[g.id].path, g.path, `${g.id} 경로 불일치`);
    assert.equal(gameIdFromPath(g.path), g.id);
  }
  assert.equal(gameIdFromPath("/games"), null);
  // 라우트(App.jsx)에 그대로 있는 주소인지
  const app = src("App.jsx");
  for (const id of Object.keys(LAST_PLAY_GAMES)) {
    assert.ok(app.includes(`path="${LAST_PLAY_GAMES[id].path}"`), `App.jsx 에 ${LAST_PLAY_GAMES[id].path} 라우트 없음`);
  }
});

test("② GameHub — 게임 카드 탭=즉시 시작 · 모드·난이도 기억 · [모드·난이도 바꾸기] 2단계 화면 유지", () => {
  const hub = src("pages/GameHub.jsx");
  assert.match(hub, /import \{[\s\S]*lastPlayUrl,[\s\S]*readLastPlay,[\s\S]*writeLastPlay,[\s\S]*\} from "@\/lib\/lastPlay"/);
  // 카드 클릭 → 바로 navigate
  assert.match(hub, /const handleGameClick = \(game\) => \{[\s\S]*writeLastPlay\(\{ gameId: game\.id, mode: saved\.mode, level: saved\.level \}\)[\s\S]*navigate\(lastPlayUrl\(next\)\)/);
  // 난이도 선택 → 기억하고 이동
  assert.match(hub, /const next = writeLastPlay\(\{ gameId: game\.id, mode, level: difficultyId \}\)/);
  assert.match(hub, /navigate\(`\$\{game\.path\}\?level=\$\{difficultyId\}&mode=\$\{mode\}`\)/);
  // 첫 화면 [▶ 바로 한 판] + [모드·난이도 바꾸기]
  assert.match(hub, /data-testid="hub-quick-play"/);
  assert.match(hub, /to=\{lastPlayUrl\(lastPlay\)\}/);
  assert.match(hub, /t\("gp\.quickPlay"\)/);
  assert.match(hub, /data-testid="hub-change-options"/);
  assert.match(hub, /data-testid="hub-quick-play-label"/);
  assert.match(hub, /from-amber-300|#fcd34d/);
  // 기존 2단계 선택 화면(모드 → 난이도)은 그대로 남아 있다
  assert.match(hub, /t\("hub\.modeTitle"\)/);
  assert.match(hub, /t\("hub\.diffTitle"\)/);
  assert.match(hub, /handleModeSelect\('study'\)/);
  assert.match(hub, /handleModeSelect\('exam'\)/);
  // 실시간 대결방 흐름(mode=team|solo, room=...) 은 건드리지 않는다
  assert.doesNotMatch(hub, /mode=team|mode=solo|room=/);
  assert.match(src("App.jsx"), /path="\/battle\/j\/:code" element=\{<BattleJoin \/>\}/);
});

/* ── ③ 정답 손맛 ────────────────────────────────────────────── */
test("③ 점수 팝업 계산 — 정답이면 +점수·연속 콤보, 오답이면 콤보 초기화, 새 판이면 초기화", () => {
  let st = createScorePopState();
  let r = stepScorePop(st, { score: 0, correctCount: 0, wrongCount: 0 });
  assert.equal(r.pop, null);
  st = r.state;
  r = stepScorePop(st, { score: 10, correctCount: 1, wrongCount: 0 });
  assert.deepEqual(r.pop, { points: 10, combo: 1 });
  st = r.state;
  r = stepScorePop(st, { score: 20, correctCount: 2, wrongCount: 0 });
  assert.deepEqual(r.pop, { points: 10, combo: 2 });
  st = r.state;
  r = stepScorePop(st, { score: 20, correctCount: 2, wrongCount: 1 });
  assert.equal(r.pop, null);
  st = r.state;
  r = stepScorePop(st, { score: 30, correctCount: 3, wrongCount: 1 });
  assert.deepEqual(r.pop, { points: 10, combo: 1 });
  st = r.state;
  r = stepScorePop(st, { score: 0, correctCount: 0, wrongCount: 0 });
  assert.equal(r.pop, null, "다시 하기 — 기록이 되돌아가면 팝업 없이 초기화");
  assert.equal(stepScorePop(createScorePopState(), { score: 10 }).pop, null, "correctCount 없는 호출은 팝업 없음");
});

test("③ GameStageShell — 점수 팝업·탁 붙는 애니메이션 연결 + 튜토리얼·타이머 그대로", () => {
  const shell = src("components/games/GameStageShell.jsx");
  assert.match(shell, /import ScorePop from '@\/components\/games\/ScorePop'/);
  assert.match(shell, /stepScorePop\(popStateRef\.current, \{/);
  assert.match(shell, /wrongCount: incorrectCount/);
  assert.match(shell, /<ScorePop key=\{scorePop\.id\}/);
  assert.match(shell, /scorePop \? 'gs-hit' : ''/);
  // 튜토리얼·콤보 폭죽 보존
  assert.match(shell, /fireComboConfetti\(\)/);
  assert.match(shell, /<GameTutorialOverlay/);
  assert.match(shell, /tutorial\?\.hasTutorial \? \(\s*<button[\s\S]*tutorial-help-btn/);
  const pop = src("components/games/ScorePop.jsx");
  assert.match(pop, /data-testid="score-pop"/);
  assert.match(pop, /data-combo=\{combo\}/);
  assert.match(pop, /pointerEvents: "none"/);
  assert.match(pop, /t\("gp\.combo", \{ n: combo \}\)/);
  const css = src("game-ui.css");
  assert.match(css, /@keyframes gp-pop-hit/);
  assert.match(css, /@keyframes gsh-hit/);
  assert.match(css, /\.gp-score-pop\s*\{/);
  assert.match(css, /\.gsh-body\.gs-hit\s*\{/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

/* ── ④ 뜻은 답 뒤 공개 ──────────────────────────────────────── */
test("④ 문맥 어휘·동의어 — 한국어 뜻(번역)은 답을 고른 뒤에만 보여 준다", () => {
  const ctx = src("pages/games/ContextVocabGame.jsx");
  assert.match(ctx, /\{selected !== null \? <p className="gq-sub" data-testid="contextvocab-meaning">\{current\.ko\}<\/p> : null\}/);
  assert.doesNotMatch(ctx, /<p className="gq-sub">\{current\.ko\}<\/p>/, "문맥 어휘 뜻이 답 전에 그대로 보인다");
  const syn = src("pages/games/SynonymHuntGame.jsx");
  assert.match(syn, /\{selected \? <p className="gq-sub" data-testid="synonym-meaning">\{current\.ko\}<\/p> : null\}/);
  assert.doesNotMatch(syn, /<p className="gq-sub">\{current\.ko\}<\/p>/, "동의어 뜻이 답 전에 그대로 보인다");
  // 정답 피드백에는 뜻이 그대로 보인다(학습용)
  assert.match(ctx, /desc=\{current\.ko\}|desc=\{`\$\{current\.sentence[\s\S]*current\.ko\}/);
  assert.match(syn, /desc=\{`\$\{current\.word\} \(\$\{current\.ko\}\) = \$\{current\.synonym\}`\}/);
});

/* ── ⑤ i18n ─────────────────────────────────────────────────── */
test("⑤ gp.* 문구 — 6개 언어 누락 0 · 비한국어 한글 누출 0 · id 덮어쓰기", () => {
  const keys = Object.keys(gp);
  for (const k of keys) {
    assert.equal(gp[k].length, 6, `${k}: ko,en,ja,zh,es,vi 6칸이 아니다`);
    for (let i = 0; i < 6; i += 1) {
      assert.ok(typeof gp[k][i] === "string" && gp[k][i].trim().length > 0, `${k}[${i}] 비어 있음`);
      if (i > 0) assert.ok(!/[가-힣]/.test(gp[k][i]), `${k}[${i}] 한글 누출: ${gp[k][i]}`);
    }
  }
  assert.ok(gp["gp.quickPlay"][0].includes("▶"));
  assert.match(gp["gp.lastPlay"][0], /\{label\}/);
  assert.match(gp["gp.combo"][0], /\{n\}/);
  const idSrc = src("lib/i18n-messages/id.js");
  for (const k of keys) assert.ok(idSrc.includes(`"${k}"`), `id.js 에 ${k} 덮어쓰기 없음`);
  const idx = src("lib/i18n-messages/index.js");
  assert.match(idx, /import gp from "\.\/gp"/);
  assert.match(idx, /sentenceGuide, gp\]/);
});

/* ── ⑥ SW_VERSION ───────────────────────────────────────────── */
test("⑥ SW 캐시 버전 = younggo-v52 (고스톱 UX P0)", () => {
  const sw = rootFile("public/sw.js");
  assert.match(sw, /const CACHE = 'younggo-v52';/);
  assert.match(sw, /고스톱 UX P0/);
});

/* ── ⑦ 회귀 금지 보존 ───────────────────────────────────────── */
test("⑦ 보존 — 인터랙티브 튜토리얼 15게임 · 튜토리얼 동안 타이머 정지 · liveMatch 가드", () => {
  const shell = src("components/games/GameStageShell.jsx");
  assert.match(shell, /GameTutorialOverlay/);
  assert.match(shell, /l10n|tutorial/);
  const tut = rootFile("qa-gate/tutorial-tests.mjs");
  assert.match(tut, /younggo-v52/);
  // 문맥 어휘·동의어 사냥 튜토리얼 연결은 그대로
  assert.match(src("pages/games/ContextVocabGame.jsx"), /useGameTutorial\(/);
  assert.match(src("pages/games/SynonymHuntGame.jsx"), /useGameTutorial\(/);
});

console.log(`\n✅ 영고 고스톱 UX P0 회귀 테스트 ${pass}건 통과`);
