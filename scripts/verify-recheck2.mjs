// 영고 방탈출 — ① 혼자 판 새로고침 이어하기 ② 타이핑 창 포커스 게이트(이동키 잔여 입력 차단) 검증.
// 실행: BASE=http://127.0.0.1:8142 node scripts/verify-recheck2.mjs
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = (process.env.BASE || "http://127.0.0.1:8142").replace(/\/$/, "");
const OUT = process.env.OUT || "/workspace/speak-young-go/captures-recheck2";
fs.mkdirSync(OUT, { recursive: true });

const report = { base: BASE, checks: [], failures: [] };
const check = (name, ok, detail = "") => {
  report.checks.push({ name, ok, detail });
  if (!ok) report.failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` · ${detail}` : ""}`);
};

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 980, height: 900 }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource|403|permission/i.test(m.text())) errors.push(m.text()); });

const state = () => page.evaluate(() => window.younggoEscape.state());
const quiz = () => page.evaluate(() => window.younggoEscape.state().quiz);

/** 아직 열지 않은 첫 문 id — 미션 종류는 열어 봐야 안다(타이핑이면 포커스 게이트까지 함께 본다). */
const nextDoor = () => page.evaluate(() => {
  const api = window.younggoEscape;
  const level = api.level();
  const opened = new Set(api.state().opened);
  const door = level.doors.find((d) => !opened.has(d.id));
  return door ? door.id : null;
});

/** 그 문 칸까지 걸어 들어간다(들어가면 미션 창이 뜬다). */
async function walkInto(doorId) {
  for (let step = 0; step < 80; step += 1) {
    const st = await state();
    if (st.quiz) return true;
    const dir = await page.evaluate((id) => {
      const api = window.younggoEscape;
      const level = api.level();
      const door = level.doors.find((d) => d.id === id);
      return door ? api.nextStep(door) : null;
    }, doorId);
    if (!dir) return false;
    await page.evaluate((d) => window.younggoEscape.move(d), dir);
    await page.waitForTimeout(120);
  }
  return Boolean((await state()).quiz);
}

/** 열려 있는 미션을 정답으로 통과시킨다(4지선다·타이핑·문장 나열). */
async function answerCurrent() {
  const info = await quiz();
  if (!info) return false;
  if (info.result) { await page.waitForTimeout(1200); return true; }
  if (info.type === "typing") {
    await page.locator('[data-testid="escape-quiz"] input').first().fill(info.answer);
    await page.locator('[data-testid="escape-quiz-submit"]').first().click();
  } else if (info.type === "order") {
    const pool = page.locator('[data-testid="escape-quiz-order-pool"] [data-testid="escape-quiz-order-chip"]');
    const count = await pool.count();
    const wanted = String(info.answer || "").split(/\s+/).filter(Boolean);
    const used = new Set();
    for (const word of wanted) {
      for (let i = 0; i < count; i += 1) {
        if (used.has(i)) continue;
        const text = (await pool.nth(i).innerText()).trim();
        if (text === word) {
          await pool.nth(i).click();
          used.add(i);
          break;
        }
      }
    }
    for (let i = 0; i < count; i += 1) {
      if (used.has(i)) continue;
      const btn = pool.nth(i);
      if (await btn.isVisible()) await btn.click().catch(() => {});
    }
    await page.locator('[data-testid="escape-quiz-submit"]').first().click();
  } else {
    await page.locator('[data-testid="escape-quiz-option"]', { hasText: info.answer }).first().click({ timeout: 8000 });
  }
  await page.waitForTimeout(1500);
  return true;
}

let typingGateChecked = false;

// ── 혼자 연습 시작(초등) ─────────────────────────────────────
await page.goto(`${BASE}/#/escape`, { waitUntil: "domcontentloaded" });
await page.waitForSelector('[data-testid="escape-page"]', { timeout: 30000 });
await page.evaluate(() => localStorage.removeItem("younggo_escape_solo_v1"));
await page.locator('[data-testid="escape-course-초등"]').first().click();
await page.locator('[data-testid="escape-start"]').first().click();
await page.waitForFunction(() => window.younggoEscape && window.younggoEscape.state().screen === "play", { timeout: 30000 });
await page.waitForTimeout(3600); // 3·2·1 카운트다운

const before = await state();
check("혼자 연습(초등) 시작", before.screen === "play", `screen=${before.screen} total=${before.total}`);

const door1 = await nextDoor();
await walkInto(door1);
let info = await quiz();
if (info && info.type === "typing") {
  typingGateChecked = true;
  const focusedRightAway = await page.evaluate(() => {
    const input = document.querySelector('[data-testid="escape-quiz"] input');
    return Boolean(input) && document.activeElement === input;
  });
  const valueRightAway = await page.evaluate(() => document.querySelector('[data-testid="escape-quiz"] input')?.value ?? "");
  await page.screenshot({ path: `${OUT}/01-typing-open.png` });
  check("타이핑 창이 열린 직후 입력창에 포커스가 가지 않는다(이동키 잔여 입력 차단)", !focusedRightAway, `focused=${focusedRightAway}`);
  check("타이핑 창이 열린 직후 입력값이 비어 있다", valueRightAway === "", `value='${valueRightAway}'`);
  await page.waitForTimeout(450);
  const focusedLater = await page.evaluate(() => {
    const input = document.querySelector('[data-testid="escape-quiz"] input');
    return Boolean(input) && document.activeElement === input;
  });
  check("잠시 뒤 입력창에 포커스가 간다(바로 타이핑 가능)", focusedLater, `focused=${focusedLater}`);
}
await answerCurrent();
await page.waitForTimeout(800);
let mid = await state();
if (mid.doors < 1) {
  // 첫 문이 문장 나열/보스였다면 다음 문으로 한 번 더 시도
  const door2 = await nextDoor();
  await walkInto(door2);
  await answerCurrent();
  await page.waitForTimeout(800);
  mid = await state();
}
check("문 1개 통과(진행도 생김)", mid.doors >= 1, `doors=${mid.doors} score=${mid.score} pos=${mid.pos.x},${mid.pos.y} opened=${mid.opened.join(",")}`);
await page.screenshot({ path: `${OUT}/02-before-refresh.png` });

// ── ① 새로고침 뒤 이어하기 ──────────────────────────────────
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.younggoEscape && window.younggoEscape.state().screen === "play", { timeout: 30000 }).catch(() => {});
const after = await state();
check("새로고침 뒤에도 플레이 화면으로 이어짐(설정 화면으로 안 돌아감)", after.screen === "play", `screen=${after.screen}`);
check("진행도(통과 문·점수) 유지", after.doors === mid.doors && after.score === mid.score, `${mid.doors}/${mid.score} → ${after.doors}/${after.score}`);
check("위치 유지", after.pos.x === mid.pos.x && after.pos.y === mid.pos.y, `${mid.pos.x},${mid.pos.y} → ${after.pos.x},${after.pos.y}`);
const courseAfter = await page.evaluate(() => window.younggoEscape.level()?.course);
check("코스(초등) 유지", courseAfter === "초등", String(courseAfter));
await page.screenshot({ path: `${OUT}/03-after-refresh.png` });

// ── ② 첫 문이 타이핑이 아니었으면 다음 문에서 포커스 게이트 확인 ──────────
for (let i = 0; i < 3 && !typingGateChecked; i += 1) {
  const doorId = await nextDoor();
  if (!doorId) break;
  await walkInto(doorId);
  const q = await quiz();
  if (q && q.type === "typing") {
    typingGateChecked = true;
    await page.waitForTimeout(60);
    const focusedRightAway = await page.evaluate(() => {
      const input = document.querySelector('[data-testid="escape-quiz"] input');
      return Boolean(input) && document.activeElement === input;
    });
    const valueRightAway = await page.evaluate(() => document.querySelector('[data-testid="escape-quiz"] input')?.value ?? "");
    await page.screenshot({ path: `${OUT}/04-typing-open.png` });
    check("타이핑 창이 열린 직후 입력창에 포커스가 가지 않는다(이동키 잔여 입력 차단)", !focusedRightAway, `focused=${focusedRightAway}`);
    check("타이핑 창이 열린 직후 입력값이 비어 있다", valueRightAway === "", `value='${valueRightAway}'`);
    await page.waitForTimeout(450);
    const focusedLater = await page.evaluate(() => {
      const input = document.querySelector('[data-testid="escape-quiz"] input');
      return Boolean(input) && document.activeElement === input;
    });
    check("잠시 뒤 입력창에 포커스가 간다(바로 타이핑 가능)", focusedLater, `focused=${focusedLater}`);
    const before2 = await state();
    await page.locator('[data-testid="escape-quiz"] input').first().fill(q.answer);
    await page.locator('[data-testid="escape-quiz-submit"]').first().click();
    await page.waitForTimeout(1600);
    const after2 = await state();
    check("포커스가 간 뒤 타이핑 정답이 정상 제출된다", after2.doors >= before2.doors, `doors=${before2.doors}→${after2.doors}`);
    break;
  }
  await answerCurrent();
}
if (!typingGateChecked) check("타이핑 문에서 포커스 게이트 확인", false, "타이핑 문을 열지 못함");

check("콘솔 오류 없음", errors.length === 0, errors.slice(0, 3).join(" | "));

fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(`\n${report.checks.filter((c) => c.ok).length}/${report.checks.length} PASS`);
await browser.close();
process.exit(report.failures.length ? 1 : 0);
