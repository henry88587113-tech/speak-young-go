/** 영고 15종 게임 화면 전수 로드 검사 — 콘솔 오류 0건 확인 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/speak-young-go';
const OUT = process.env.OUT || '/workspace/tmp/audit-younggo-live';
fs.mkdirSync(OUT, { recursive: true });

const GAMES = [
  ['이미지 단어 맞추기', '/game/image-click'],
  ['카드 뒤집기', '/game/card-flip'],
  ['타이핑 연습', '/game/typing'],
  ['스펠링 맞추기', '/game/spelling'],
  ['빈칸 채우기', '/game/fill-blank'],
  ['문장 순서 맞추기', '/game/sentence-order'],
  ['문장 패턴 바꾸기', '/game/pattern'],
  ['시간 제한 퀴즈', '/game/timed-quiz'],
  ['문장 패턴 훈련', '/game/pattern-training'],
  ['따라 말하기', '/game/shadowing'],
  ['문장 늘리기', '/game/pattern-expansion'],
  ['단어 빠르게 맞추기', '/game/vocab-match'],
  ['동의어 찾기', '/game/synonym-hunt'],
  ['문맥에 맞는 단어 찾기', '/game/context-vocab'],
  ['모의고사', '/game/mock-exam'],
];

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
let errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`));

await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.evaluate(() => localStorage.setItem('younggo_lang', 'ko'));
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);

const rows = [];
for (const [name, route] of GAMES) {
  errors = [];
  await page.goto(`${BASE}/#${route}?level=beginner&mode=study`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4500);
  const text = await page.locator('body').innerText();
  const rendered = text.length > 250 && !/Page not found|페이지를 찾을 수 없어요/i.test(text);
  await page.screenshot({ path: path.join(OUT, `game-${name.replace(/[\\/:*?"<>|]/g, '')}.png`) });
  rows.push({ name, route, rendered, errors: errors.filter((e) => !/favicon|manifest/i.test(e)) });
  console.log(`${rendered ? 'PASS' : 'FAIL'}  ${name} (${route}) 콘솔오류 ${rows.at(-1).errors.length}`);
}

await browser.close();
const total = rows.reduce((n, r) => n + r.errors.length, 0);
console.log(`\n게임 15종 중 화면 표시 ${rows.filter((r) => r.rendered).length}종 · 콘솔 오류 ${total}건`);
rows.forEach((r) => r.errors.slice(0, 3).forEach((e) => console.log(`  ${r.name}: ${e}`)));
fs.writeFileSync(path.join(OUT, 'games.json'), JSON.stringify(rows, null, 2));
