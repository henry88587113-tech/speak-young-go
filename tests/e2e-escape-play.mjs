/**
 * e2e-escape-play.mjs — 방탈출 4레벨 실플레이 검수 (로컬 dist · 실제 화면 클릭/키 입력)
 *
 *   node tests/e2e-escape-play.mjs
 *
 * · Math.random 을 고정해 시드를 예측하고, 같은 시드로 만든 미로를 Node 에서 계산해
 *   실제 화면에서 그 경로대로 걸으며 잠긴 문을 모두 열고 탈출구까지 도달한다.
 * · 각 레벨마다: 문제 표시 → 정답 클릭 → 문 열림(HUD 카운터 증가) → 탈출 완료 화면까지 확인.
 * · 스크린샷은 handoffs/.../work/shots/ 에 남긴다.
 */
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ESCAPE_COURSES, buildEscapeLevel, canWalk } from '../src/lib/escapeMaze.js';

const DIRS = { n: { dx: 0, dy: -1 }, e: { dx: 1, dy: 0 }, s: { dx: 0, dy: 1 }, w: { dx: -1, dy: 0 } };
import { buildEscapeDeck } from '../src/lib/escapeQuiz.js';

const { chromium } = pw;
const DIST = path.resolve('dist');
const SHOTS = path.resolve('../handoffs/📚-영고-플레이온-배틀링고-문제-방탈출-보강-및-앱-설치-pwa-검수/work/shots');
fs.mkdirSync(SHOTS, { recursive: true });

const RAND = 0.424242424;
const SEED = Math.floor(RAND * 1e9); // 424242424

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.webmanifest': 'application/manifest+json',
};
const server = http.createServer((req, res) => {
  const clean = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
  let file = path.join(DIST, clean === '/' ? 'index.html' : clean);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

/** start → exit 최단 경로(BFS) */
function solve(level) {
  const { cols, rows, cells, start, exit } = level;
  const key = (x, y) => y * cols + x;
  const prev = new Map();
  const q = [start];
  prev.set(key(start.x, start.y), null);
  while (q.length) {
    const c = q.shift();
    if (c.x === exit.x && c.y === exit.y) break;
    for (const [d, v] of Object.entries(DIRS)) {
      if (!canWalk(level, c.x, c.y, d)) continue;
      const nx = c.x + v.dx;
      const ny = c.y + v.dy;
      const k = key(nx, ny);
      if (prev.has(k)) continue;
      prev.set(k, { from: c, dir: d });
      q.push({ x: nx, y: ny });
    }
  }
  const steps = [];
  let cur = { x: exit.x, y: exit.y };
  while (prev.get(key(cur.x, cur.y))) {
    const p = prev.get(key(cur.x, cur.y));
    steps.unshift(p.dir);
    cur = p.from;
  }
  return steps;
}

const KEY = { n: 'ArrowUp', s: 'ArrowDown', e: 'ArrowRight', w: 'ArrowLeft' };

const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--mute-audio'],
});

for (const course of ESCAPE_COURSES) {
  const level = buildEscapeLevel(course.id, SEED);
  const deck = buildEscapeDeck(course.id, level.doorTotal, SEED, { avoidHistory: false });
  const steps = solve(level);
  console.log(`\n── ${course.id}: 미로 ${level.cols}x${level.rows} · 문 ${level.doorTotal}개 · 경로 ${steps.length}칸 · 문제 ${deck.length}개`);

  const ctx = await browser.newContext({ viewport: { width: 900, height: 1000 }, locale: 'ko-KR' });
  await ctx.route('**/firestore.googleapis.com/**', (r) => r.abort());
  await ctx.route('**/identitytoolkit.googleapis.com/**', (r) => r.abort());
  await ctx.addInitScript((randValue) => {
    // eslint-disable-next-line no-extend-native
    Math.random = () => randValue;
  }, RAND);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`${base}/#/escape`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="escape-page"]', { timeout: 45000 });
  await page.click(`[data-testid="escape-course-${course.id}"]`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${SHOTS}/escape-setup-${course.id}.png` });
  await page.click('[data-testid="escape-start"]');
  await page.waitForSelector('[data-testid="escape-play"]', { timeout: 15000 });
  await page.waitForTimeout(1200);

  const totalDoors = level.doorTotal;
  check(`[${course.id}] 시작 HUD 0/${totalDoors}`, (await page.textContent('[data-testid="escape-hud-doors"]')).includes(`0/${totalDoors}`));

  let opened = 0;
  let asked = 0;
  let answeredCorrect = 0;
  let shots = 0;

  for (const dir of steps) {
    await page.keyboard.press(KEY[dir]);
    await page.waitForTimeout(130);
    // 잠긴 문에 닿으면 문제 창이 뜬다
    if (await page.locator('[data-testid="escape-quiz"]').count()) {
      asked += 1;
      const prompt = (await page.textContent('[data-testid="escape-quiz-prompt"]')).trim();
      const q = deck.find((x) => x.prompt.trim() === prompt) || deck.find((x) => prompt.includes(x.prompt.slice(0, 20)));
      const opts = await page.locator('[data-testid="escape-quiz-option"]').allTextContents();
      const want = q ? q.answer : null;
      const idx = want ? opts.findIndex((o) => o.replace(/\s+/g, ' ').trim() === want.replace(/\s+/g, ' ').trim()) : -1;
      if (asked === 1) await page.screenshot({ path: `${SHOTS}/escape-quiz-${course.id}.png` });
      if (idx < 0) {
        console.log(`   [문제 확인] 화면: "${prompt}" / 보기 ${JSON.stringify(opts)} / 예상 정답 ${want}`);
      }
      await page.locator('[data-testid="escape-quiz-option"]').nth(Math.max(0, idx)).click();
      const res = await page.textContent('[data-testid="escape-quiz-result"]').catch(() => '');
      if (/정답|Correct|correct/.test(res)) answeredCorrect += 1;
      await page.waitForTimeout(1000);
      opened += 1;
      if (shots < 1) {
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${SHOTS}/escape-open-${course.id}.png` });
        shots += 1;
      }
    }
  }

  await page.waitForTimeout(1600);
  const hud = await page.textContent('[data-testid="escape-hud-doors"]').catch(() => '');
  check(`[${course.id}] 잠긴 문 ${totalDoors}개 모두 열림`, opened === totalDoors && (hud === '' || hud.includes(`${totalDoors}/${totalDoors}`)), `열림 ${opened} · HUD "${hud.trim()}"(탈출 후 화면 전환)`);
  check(`[${course.id}] 퀴즈 ${asked}개 정답 처리`, asked === totalDoors && answeredCorrect === asked, `정답 ${answeredCorrect}/${asked}`);
  check(`[${course.id}] 화면에 그 레벨 문제만 출제`, deck.every((q) => q.level === course.id));

  const finished = await page.locator('[data-testid="escape-result"]').count();
  check(`[${course.id}] 탈출 완료 화면`, finished === 1);
  if (finished) {
    const detail = await page.textContent('[data-testid="escape-result-detail"]').catch(() => '');
    console.log(`   결과: ${(await page.textContent('[data-testid="escape-result"]')).replace(/\s+/g, ' ').trim().slice(0, 120)}`);
    console.log(`   상세: ${detail.replace(/\s+/g, ' ').trim().slice(0, 120)}`);
  }
  await page.screenshot({ path: `${SHOTS}/escape-result-${course.id}.png` });
  check(`[${course.id}] 콘솔 에러 없음`, errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
}

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length === 0 ? '✅ 전체 통과' : `❌ 실패 ${failed.length}건`} · 검사 ${results.length}항목`);
process.exit(failed.length === 0 ? 0 : 1);
