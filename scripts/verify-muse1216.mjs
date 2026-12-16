// 영고 — ① 타이핑 학습 새로고침 이어하기 ② 방탈출 최소 2인 시작 차단 ③ 탁자 이모지.
// 실행: BASE=http://127.0.0.1:8161 node scripts/verify-muse1216.mjs
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = (process.env.BASE || "http://127.0.0.1:8161").replace(/\/$/, "");
const OUT = process.env.OUT || "/workspace/speak-young-go/captures-muse1216";
fs.mkdirSync(OUT, { recursive: true });
const report = { base: BASE, checks: [], failures: [] };
const check = (name, ok, detail = "") => {
  report.checks.push({ name, ok, detail });
  if (!ok) report.failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` · ${detail}` : ""}`);
};

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1100, height: 950 }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  if (m.type() === "error" && !/favicon|Failed to load resource|401|403|permission|net::ERR|Firebase/i.test(m.text())) errors.push(m.text().slice(0, 200));
});

/* ① 타이핑 학습 이어하기 */
await page.goto(`${BASE}/#/game/typing?level=beginner&mode=study`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(6000);
const firstText = await page.evaluate(() => document.body.innerText.slice(0, 200));
if (/로그인|Login/.test(firstText) && !/타이핑/.test(firstText)) {
  check("타이핑 학습 화면에 들어간다", false, firstText.replace(/\n+/g, " ").slice(0, 120));
} else {
  const hud = () => page.evaluate(() => {
    const t = document.body.innerText;
    const m = t.match(/(\d+)\s*\/\s*10/);
    const score = t.match(/(?:점수|SCORE)\D{0,4}([\d,]+)/i);
    return { q: m ? Number(m[1]) : null, score: score ? Number(score[1].replace(/,/g, "")) : null, text: t.slice(0, 200) };
  });
  const before = await hud();
  // 두 문제를 풀어 3/10 상태로 만든다(정답 여부는 상관없다).
  for (let i = 0; i < 2; i += 1) {
    const input = page.locator("input").first();
    await input.fill("test");
    await input.press("Enter");
    await page.waitForTimeout(1900);
  }
  const after = await hud();
  await page.screenshot({ path: `${OUT}/01-typing-before-refresh.png` });
  const saved = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("syg_typing_study_v1"));
    return key ? { key, value: JSON.parse(localStorage.getItem(key)) } : null;
  });
  check("타이핑 학습 진행이 localStorage에 저장된다", Boolean(saved) && saved.value.current >= 1, `key=${saved?.key || "없음"} · current=${saved?.value?.current}`);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(6000);
  const restored = await hud();
  await page.screenshot({ path: `${OUT}/02-typing-after-refresh.png` });
  check(
    "새로고침 뒤 같은 문항·점수로 이어진다",
    Boolean(saved) && restored.q === Number(saved.value.current) + 1 && restored.q > 1,
    `${before.q}/${before.score} → ${after.q}/${after.score} → 새로고침 ${restored.q}/${restored.score}`,
  );
}

/* ② 방탈출 — 혼자서는 시작되지 않는다 */
await page.goto(`${BASE}/#/escape`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(6000);
// '예전 초대 링크·방 코드' 접이식을 열고 2인 방을 만든다(방장 1명만 있는 상태).
await page.evaluate(() => {
  const d = document.querySelector("details");
  if (d) d.open = true;
});
await page.waitForTimeout(500);
const createRoom = page.getByTestId("escape-create-room");
let roomOk = false;
if (await createRoom.count()) {
  await createRoom.click({ force: true });
  await page.waitForTimeout(7000);
  const lobby = await page.evaluate(() => ({
    count: document.querySelector("[data-testid='escape-lobby-count']")?.textContent?.trim() || "",
    start: document.querySelector("[data-testid='escape-lobby-start']")?.textContent?.trim() || "",
    disabled: document.querySelector("[data-testid='escape-lobby-start']")?.disabled ?? null,
    notice: document.body.innerText.match(/최소 2명[^\n]*/)?.[0] || "",
    text: document.body.innerText.slice(0, 300),
  }));
  roomOk = Boolean(lobby.count);
  await page.screenshot({ path: `${OUT}/03-escape-lobby-solo.png` });
  check("2인 방에서 1명일 때 시작 버튼이 잠긴다", lobby.disabled === true, `인원=${lobby.count} · 버튼='${lobby.start}' · disabled=${lobby.disabled}${roomOk ? "" : " · " + lobby.text.replace(/\n+/g, " ").slice(0, 100)}`);
  await page.evaluate(() => document.querySelector("[data-testid='escape-lobby-start']")?.click());
  await page.waitForTimeout(1500);
  const afterClick = await page.evaluate(() => ({
    notice: document.body.innerText.match(/최소 2명[^\n]*/)?.[0] || "",
    stillLobby: Boolean(document.querySelector("[data-testid='escape-lobby']")),
  }));
  check("혼자 시작을 눌러도 로비에 머문다(서버 차단)", afterClick.stillLobby, `안내='${afterClick.notice}'`);
  const leave = page.getByText("나가기", { exact: false }).first();
  if (await leave.count()) await leave.click();
  await page.waitForTimeout(1500);
} else {
  check("방탈출 방 만들기 버튼을 찾는다", false, "버튼 없음");
}

/* ③ 탁자 이모지 — 데이터 매핑 확인(번들에서 table 이모지가 🍽️) */
const bundleText = await page.evaluate(async () => {
  const scripts = [...document.querySelectorAll("script[src]")].map((s) => s.src).filter((src) => /index-.*\.js/.test(src));
  const text = await fetch(scripts[scripts.length - 1]).then((r) => r.text());
  const at = text.indexOf("chair:");
  return at >= 0 ? text.slice(at, at + 60) : "";
});
check("탁자(table) 이모지가 의자가 아니다", /table:"🍽️"/.test(bundleText) && /chair:"🪑"/.test(bundleText), bundleText.replace(/\n/g, " ").slice(0, 90));

check("콘솔/페이지 오류 없음", errors.length === 0, errors.slice(0, 3).join(" | "));
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify({ ...report, errors }, null, 2));
console.log(`\n결과: ${report.checks.filter((c) => c.ok).length}/${report.checks.length} PASS · 실패 ${report.failures.length}`);
await browser.close();
process.exit(report.failures.length ? 1 : 0);
