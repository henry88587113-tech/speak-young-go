import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ESCAPE_COURSES, buildEscapeLevel, canWalk } from '../src/lib/escapeMaze.js';

const DIRS = { n: { dx: 0, dy: -1 }, e: { dx: 1, dy: 0 }, s: { dx: 0, dy: 1 }, w: { dx: -1, dy: 0 } };
const { chromium } = pw;
const DIST = path.resolve('dist');
const server = http.createServer((req, res) => {
  const clean = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
  let file = path.join(DIST, clean === '/' ? 'index.html' : clean);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
function solve(level) {
  const { cols, cells, start, exit } = level;
  const key = (x, y) => y * cols + x;
  const prev = new Map();
  const q = [start];
  prev.set(key(start.x, start.y), null);
  while (q.length) {
    const c = q.shift();
    if (c.x === exit.x && c.y === exit.y) break;
    for (const [d, v] of Object.entries(DIRS)) {
      if (!canWalk(level, c.x, c.y, d)) continue;
      const nx = c.x + v.dx; const ny = c.y + v.dy;
      const k = key(nx, ny);
      if (prev.has(k)) continue;
      prev.set(k, { from: c, dir: d });
      q.push({ x: nx, y: ny });
    }
  }
  const steps = [];
  let cur = { x: exit.x, y: exit.y };
  while (prev.get(key(cur.x, cur.y))) { const p = prev.get(key(cur.x, cur.y)); steps.unshift(p.dir); cur = p.from; }
  return steps;
}
const KEY = { n: 'ArrowUp', s: 'ArrowDown', e: 'ArrowRight', w: 'ArrowLeft' };
const RAND = 0.424242424;
const SEED = Math.floor(RAND * 1e9);
const course = ESCAPE_COURSES.find((c) => c.id === '수능');
const level = buildEscapeLevel(course.id, SEED);
const steps = solve(level);

const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--mute-audio'],
});
const ctx = await browser.newContext({ viewport: { width: 900, height: 1000 }, locale: 'ko-KR' });
await ctx.route('**/firestore.googleapis.com/**', (r) => r.abort());
await ctx.route('**/identitytoolkit.googleapis.com/**', (r) => r.abort());
await ctx.addInitScript((v) => { Math.random = () => v; }, RAND);
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(`${base}/#/escape`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid="escape-page"]', { timeout: 45000 });
await page.click('[data-testid="escape-course-수능"]');
await page.click('[data-testid="escape-start"]');
await page.waitForSelector('[data-testid="escape-play"]', { timeout: 15000 });
await page.waitForTimeout(1200);
for (const dir of steps) {
  await page.keyboard.press(KEY[dir]);
  await page.waitForTimeout(120);
  let guard = 0;
  while (await page.locator('[data-testid="escape-quiz"]').count()) {
    guard += 1;
    if (guard > 8) break;
    const st = await page.evaluate(() => window.younggoEscape.state());
    const q = st.quiz;
    console.log('QUIZ', q.type, '|', q.prompt.slice(0, 50), '| answer:', q.answer, '| tokens:', JSON.stringify(q.tokens));
    if (q.type === 'order') {
      const chips = await page.locator('[data-testid="escape-quiz-order-chip"]').allTextContents();
      console.log('CHIPS', JSON.stringify(chips));
      const html = await page.locator('[data-testid="escape-quiz-order-pool"]').innerHTML().catch(() => 'no pool');
      console.log('POOL HTML', html.slice(0, 1200));
      await browser.close(); server.close(); process.exit(0);
    }
    if (q.type === 'typing') {
      await page.fill('[data-testid="escape-quiz-typing-input"]', q.answer);
      await page.click('[data-testid="escape-quiz-submit"]');
    } else {
      const opts = page.locator('[data-testid="escape-quiz-option"]');
      const texts = await opts.allTextContents();
      const i = texts.findIndex((t) => t.trim() === String(q.answer).trim());
      await opts.nth(Math.max(0, i)).click();
    }
    await page.waitForTimeout(1300);
  }
}
await browser.close();
server.close();
