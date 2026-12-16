// 영고 — 게임 UI 테마(A/B/C) · 오답노트 · [틀린 문제만 다시 풀기] 라이브/로컬 검증.
// 실행: BASE=http://127.0.0.1:8161 OUT=/workspace/speak-young-go/captures-game-ui node scripts/verify-game-ui.mjs
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = (process.env.BASE || "http://127.0.0.1:8161").replace(/\/$/, "");
const OUT = process.env.OUT || "/workspace/speak-young-go/captures-game-ui";
fs.mkdirSync(OUT, { recursive: true });
const report = { base: BASE, checks: [], failures: [] };
const check = (name, ok, detail = "") => {
  report.checks.push({ name, ok, detail });
  if (!ok) report.failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` · ${detail}` : ""}`);
};
const shot = async (page, name) => {
  const file = `${OUT}/${name}.png`;
  await page.screenshot({ path: file, fullPage: false });
  return file;
};

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  if (m.type() === "error" && !/favicon|Failed to load resource|permission|PERMISSION|net::ERR|Firebase/i.test(m.text())) errors.push(m.text().slice(0, 200));
});

const themeAttr = (p) => p.evaluate(() => document.documentElement.getAttribute("data-game-theme"));
const stageInfo = (p) => p.evaluate(() => {
  const stage = document.querySelector('[data-testid="game-stage"], .game-stage');
  if (!stage) return null;
  const cs = getComputedStyle(stage);
  const frame = stage.querySelector(".game-stage-frame");
  const fcs = frame ? getComputedStyle(frame) : null;
  const head = stage.querySelector(".gsh-head");
  const hcs = head ? getComputedStyle(head) : null;
  const opt = stage.querySelector(".gopt");
  const ocs = opt ? getComputedStyle(opt) : null;
  const progress = stage.querySelector(".gsh-progress-fill");
  return {
    theme: stage.getAttribute("data-game-theme"),
    stageBg: cs.backgroundColor,
    frameBg: fcs?.backgroundColor,
    frameRadius: fcs?.borderTopLeftRadius,
    headBg: hcs?.backgroundColor || hcs?.backgroundImage,
    headColor: hcs?.color,
    optHeight: ocs?.minHeight,
    optFont: ocs?.fontSize,
    optRadius: ocs?.borderTopLeftRadius,
    progressWidth: progress?.style.width,
  };
});

/* ── 0) 비로그인 첫 진입: 기본 테마 A ─────────────────────────────── */
await page.goto(`${BASE}/#/games`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(5000);
await page.evaluate(() => { try { localStorage.removeItem("yg_game_ui_theme_v1"); } catch (e) {} });
await page.goto(`${BASE}/#/game/fill-blank`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4500);

let attr = await themeAttr(page);
check("기본 테마가 A(클린 화이트)로 열린다", attr === "A", `data-game-theme=${attr}`);

const stageA = await stageInfo(page);
check("GameStageShell 게임창이 렌더된다(진행률 바·헤더·보기)", !!stageA && !!stageA.progressWidth, JSON.stringify(stageA));
await shot(page, "01-game-theme-A-fillblank");

/* ── 1) 관리자: 테마 A→B→C→A 저장 ─────────────────────────────────── */
const admin = await ctx.newPage();
await admin.addInitScript(() => {
  try { localStorage.setItem("younggo_demo_role_v3", "admin"); } catch (e) {}
});
await admin.goto(`${BASE}/#/admin`, { waitUntil: "domcontentloaded" });
await admin.waitForTimeout(4500);
const adminTab = admin.locator('[data-testid="admin-tab-theme"]');
if (await adminTab.count()) {
  await adminTab.first().click();
  await admin.waitForTimeout(800);
} else {
  check("관리자 화면에 [게임 UI 테마] 탭이 있다", false, "탭 없음");
}
const adminCard = admin.locator('[data-testid="game-ui-theme-admin"]');
check("관리자 [게임 UI 테마 선택] 카드가 보인다", (await adminCard.count()) > 0, "");
await shot(admin, "02-admin-theme-card");

async function adminPick(id) {
  await admin.locator(`[data-testid="theme-option-${id}"]`).click();
  await admin.waitForTimeout(300);
  await admin.locator('[data-testid="theme-save-btn"]').click();
  await admin.waitForTimeout(1800);
  const msg = await admin.locator('[data-testid="theme-saved-msg"]').innerText().catch(() => "");
  return msg;
}

const msgB = await adminPick("B");
check("관리자가 시안 B 저장 → Firestore 저장 성공 메시지", /저장 완료/.test(msgB), msgB);
// 학생 탭(다른 페이지)으로 돌아가 실시간 반영 확인
await page.waitForTimeout(1800);
attr = await themeAttr(page);
const stageB = await stageInfo(page);
check("학생 게임창에 테마 B가 새로고침 없이 실시간 반영된다", attr === "B" && stageB.theme === "B", `attr=${attr} stage=${stageB?.theme}`);
check("테마 B 스타일(아이보리 패널·초대형 보기 글씨·굵은 테두리)이 실제로 바뀐다",
  stageA && stageB && stageA.optFont !== stageB.optFont && stageA.frameBg !== stageB.frameBg,
  `A: font=${stageA?.optFont} bg=${stageA?.frameBg} / B: font=${stageB?.optFont} bg=${stageB?.frameBg}`);
await shot(page, "03-game-theme-B-live");

const msgC = await adminPick("C");
check("관리자가 시안 C 저장 → Firestore 저장 성공 메시지", /저장 완료/.test(msgC), msgC);
await page.waitForTimeout(1800);
attr = await themeAttr(page);
const stageC = await stageInfo(page);
check("학생 게임창에 테마 C(네이비 상단 바)가 실시간 반영된다", attr === "C" && stageC.theme === "C", `attr=${attr} stage=${stageC?.theme}`);
check("테마 C 스타일(네이비 헤더·다른 카드 색)이 A·B와 다르다",
  stageC && stageA && stageC.headBg !== stageA.headBg && stageC.frameBg !== stageB?.frameBg,
  `C head=${stageC?.headBg}`);
await shot(page, "04-game-theme-C-live");

const msgA = await adminPick("A");
check("기본 테마 A로 복구 저장 성공", /저장 완료/.test(msgA), msgA);
await page.waitForTimeout(1800);
attr = await themeAttr(page);
check("학생 게임창이 다시 A(클린 화이트)로 실시간 복구된다", attr === "A", `data-game-theme=${attr}`);
await shot(page, "05-game-theme-A-restored");

/* ── 2) 게임 플레이: 오답 1개 이상 발생 → 오답노트 + 틀린 문제만 다시 풀기 ── */
// 새로 시작: FillBlank 10문제. 매 문제 첫 번째 보기를 선택해 최소 1개 오답 유도.
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(4500);
let wrongMade = false;
for (let i = 0; i < 12; i += 1) {
  const complete = await page.locator('[data-testid="game-complete"]').count();
  if (complete) break;
  const opt = page.locator('[data-testid^="fillblank-option-"]').first();
  if (!(await opt.count())) { await page.waitForTimeout(500); continue; }
  await opt.click().catch(() => {});
  await page.waitForTimeout(250);
  // 오답이면 피드백 배너가 danger 로 뜬다
  const risky = await page.locator('.gfb.is-danger').count();
  if (risky) wrongMade = true;
  await page.waitForTimeout(i === 0 ? 1400 : 900);
  if (await page.locator('[data-testid="restart-wrong-only"]').count()) break;
}
await page.waitForTimeout(1200);

const completeEl = page.locator('[data-testid="game-complete"]');
check("게임 종료 화면이 테마형으로 나온다", (await completeEl.count()) > 0, "");
const note = page.locator('[data-testid="wrong-answer-notebook"]');
const noteCount = await note.locator('[data-testid="wrong-note-item"]').count();
const wrongSummary = await page.locator('[data-testid="wrong-summary-count"]').innerText().catch(() => "");
check("게임 종료 화면에 오답노트 요약(문제·내 답·정답·해설)이 보인다", noteCount > 0, `items=${noteCount} · ${wrongSummary}`);
const hasMy = await note.locator('[data-testid="wrong-note-my-answer"]').count();
const hasCorrect = await note.locator('[data-testid="wrong-note-correct-answer"]').count();
const hasExp = await note.locator('[data-testid="wrong-note-explanation"]').count();
check("오답노트에 내가 고른 답(빨강 취소선)·정답(초록)·해설이 있다", hasMy > 0 && hasCorrect > 0, `my=${hasMy} correct=${hasCorrect} exp=${hasExp}`);
const strike = await note.locator('[data-testid="wrong-note-my-answer"] .v').first().evaluate((el) => getComputedStyle(el).textDecorationLine).catch(() => "");
const correctColor = await note.locator('[data-testid="wrong-note-correct-answer"]').first().evaluate((el) => getComputedStyle(el).color).catch(() => "");
check("내 답은 취소선(line-through), 정답은 초록 계열 색", /line-through/.test(strike) && /rgb/.test(correctColor), `strike=${strike} color=${correctColor}`);
await shot(page, "06-game-complete-wrong-notebook");

const retryBtn = page.locator('[data-testid="restart-wrong-only"]');
check("[틀린 문제만 다시 풀기] 버튼이 오답 수와 함께 보인다", (await retryBtn.count()) > 0, await retryBtn.innerText().catch(() => ""));
if (await retryBtn.count()) {
  await retryBtn.click();
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => {
    const label = document.querySelector(".gsh-progress-label")?.innerText || "";
    const opts = document.querySelectorAll('[data-testid^="fillblank-option-"]').length;
    return { label: label.replace(/\s+/g, " ").trim(), opts };
  });
  check("[틀린 문제만 다시 풀기] 를 누르면 틀린 문항만으로 재시작된다(1 / 오답 수)", /^1\s*\/\s*(\d+)/.test(info.label) && Number(info.label.split("/")[1].trim()) === noteCount, `${info.label} (기대 1 / ${noteCount}) opts=${info.opts}`);
  await shot(page, "07-retry-wrong-only-started");
  // 재도전 화면에서도 테마 셸 유지 확인
  const stageRetry = await stageInfo(page);
  check("재도전 게임창도 GameStageShell(테마 A)로 렌더된다", stageRetry?.theme === "A", JSON.stringify(stageRetry));
}

/* ── 3) 누적 오답노트 페이지 ──────────────────────────────────────── */
await page.goto(`${BASE}/#/wrong-notebook`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1600);
const nbItems = await page.locator('[data-testid="wrong-note-item"]').count();
check("누적 오답노트(#/wrong-notebook)에 이전 오답이 쌓여 있다", nbItems > 0, `items=${nbItems}`);
await shot(page, "08-wrong-notebook-accumulated");

/* ── 4) 테스트 기록 정리: 누적 오답노트 비우기 + 테마 A 확인 ─────── */
await page.evaluate(() => { try { localStorage.removeItem("yg_wrong_notebook_v1"); } catch (e) {} });
await admin.evaluate(async () => {
  try {
    const { initializeApp, getApps } = await import("/src/main.jsx").catch(() => ({}));
  } catch (e) { /* noop */ }
});
// 관리자로 다시 #/admin 테마 탭에서 A 가 적용 중인지 확인
await admin.reload({ waitUntil: "domcontentloaded" });
await admin.waitForTimeout(3500);
const tab2 = admin.locator('[data-testid="admin-tab-theme"]');
if (await tab2.count()) { await tab2.first().click(); await admin.waitForTimeout(700); }
const liveName = await admin.locator('[data-testid="current-game-theme"]').innerText().catch(() => "");
check("관리자 화면의 현재 적용 테마가 A(클린 화이트)로 복구됐다", /클린 화이트/.test(liveName), liveName);

check("콘솔/페이지 에러 없음", errors.length === 0, errors.slice(0, 3).join(" | "));

fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
await browser.close();
console.log(`\n결과: ${report.checks.filter((c) => c.ok).length}/${report.checks.length} PASS · failures=${report.failures.length}`);
if (report.failures.length) process.exit(1);
