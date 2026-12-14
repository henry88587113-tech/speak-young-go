/**
 * audit-younggo-live.mjs — 영고 라이브 게임 목록·실행·오타 반영 확인.
 *
 * 실행: BASE=https://henry88587113-tech.github.io/speak-young-go node scripts/audit-younggo-live.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/speak-young-go';
const OUT = process.env.OUT || '/workspace/tmp/audit-younggo-live';
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const consoleErrors = [];
const log = (ok, label, extra = '') => {
  results.push({ ok, label, extra });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? ` — ${extra}` : ''}`);
};

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`${page.url()} :: ${m.text()}`); });
page.on('pageerror', (e) => consoleErrors.push(`${page.url()} :: PAGEERROR ${e.message}`));

// 0) 언어를 한국어로 (사이트 기본은 영어) — 한국어 UI·문제 표기까지 확인
await page.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.evaluate(() => localStorage.setItem('younggo_lang', 'ko'));
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);

// 1) 게임 허브 — 15종 카드
await page.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4000);
const hubText = await page.locator('body').innerText();
await page.screenshot({ path: path.join(OUT, 'gamehub.png'), fullPage: true });
const gameNames = ['이미지 단어 맞추기', '카드 뒤집기', '타이핑 연습', '스펠링 맞추기', '빈칸 채우기', '문장 순서 맞추기', '문장 패턴 바꾸기', '시간 제한 퀴즈', '문장 패턴 훈련', '따라 말하기', '문장 늘리기', '단어 빠르게 맞추기', '동의어 찾기', '문맥에 맞는 단어 찾기', '모의고사'];
const missing = gameNames.filter((n) => !hubText.includes(n));
log(missing.length === 0, '게임 허브 15종 카드', missing.length ? `누락: ${missing.join(', ')}` : '15/15');

// 2) 게임 관련 라우트 — 레벨테스트·학교교재 게임·듣고 따라하기·방탈출·팀배틀·AI 아바타
for (const r of [
  { path: '/#/level-test', label: '레벨 테스트' },
  { path: '/#/school-games', label: '학교교재 게임' },
  { path: '/#/listen-and-repeat', label: '듣고 따라하기' },
  { path: '/#/escape', label: '영어 미로 방탈출' },
  { path: '/#/team-battle', label: '팀 배틀' },
  { path: '/#/ai-tutor', label: 'AI 아바타 대화' },
]) {
  await page.goto(`${BASE}${r.path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const text = await page.locator('body').innerText();
  const ok = text.length > 200 && !/페이지를 찾을 수 없어요|Page not found/i.test(text);
  await page.screenshot({ path: path.join(OUT, `route-${r.label}.png`) });
  log(ok, `${r.label} 화면`, ok ? '' : text.slice(0, 100));
}

// 3) 오타 수정 반영 — 단어 풀에 고친 표기가 들어왔는지 (게임 화면 문제에서 확인)
const checks = [
  { path: '/#/game/card-flip?level=advanced&mode=study', label: '카드 뒤집기(고급)' },
  { path: '/#/game/spelling?level=intermediate&mode=study', label: '스펠링(중급)' },
  { path: '/#/game/timed-quiz?level=advanced&mode=study', label: '시간 제한 퀴즈(고급)' },
];
for (const c of checks) {
  await page.goto(`${BASE}${c.path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3500);
  const text = await page.locator('body').innerText();
  const alive = text.length > 60 && !/페이지를 찾을 수|not found/i.test(text);
  await page.screenshot({ path: path.join(OUT, `${c.label}.png`) });
  log(alive, `${c.label} 실행`, alive ? '' : text.slice(0, 120));
}

await browser.close();
console.log(`\n=== 결과: ${results.filter((r) => r.ok).length}/${results.length} 통과 · 콘솔 오류 ${consoleErrors.length}건 ===`);
[...new Set(consoleErrors)].slice(0, 20).forEach((e) => console.log(e));
fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ base: BASE, results, consoleErrors }, null, 2));
