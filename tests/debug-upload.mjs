import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = pw;
const DIST = path.resolve('dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const clean = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
  let file = path.join(DIST, clean === '/' ? 'index.html' : clean);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ executablePath: '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ locale: 'ko-KR' });
await ctx.route('**/firestore.googleapis.com/**', (r) => r.abort());
await ctx.route('**/identitytoolkit.googleapis.com/**', (r) => r.abort());
const page = await ctx.newPage();
page.on('console', (m) => { if (/loadGameContent|DB 문제|폴백|fallback/.test(m.text())) console.log('[console]', m.text()); });

await page.goto(`${base}/#/admin/game-content`, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => localStorage.setItem('younggo_demo_role_v3', 'admin'));
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('text=게임 교재 관리', { timeout: 30000 });
await page.click('text=🏫 학교교재게임 (초/중/고)');
await page.waitForTimeout(300);
await page.click('button:has-text("텍스트 붙여넣기")');
await page.fill('textarea', '우주선, spaceship, /ˈspeɪsʃɪp/, 스페이스십, The spaceship is big., 우주선은 커요.');
await page.click('button:has-text("붙여넣기 등록")');
await page.waitForSelector('text=등록 완료', { timeout: 15000 });

console.log('db shape:', await page.evaluate(() => {
  const raw = localStorage.getItem('younggo_local_db_v5');
  const parsed = JSON.parse(raw);
  return { len: raw.length, type: typeof parsed, keys: Array.isArray(parsed) ? 'array' : Object.keys(parsed).slice(0, 8), gc: parsed.GameContent ? parsed.GameContent.length : null, user: parsed.User ? parsed.User.length : null };
}));
console.log('DB rows:', await page.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.startsWith('younggo_local_db_v'));
  const db = JSON.parse(localStorage.getItem(key) || '{}');
  const rows = (db.GameContent || []).filter((r) => r.game_type === 'typing');
  return rows.slice(-4).map((r) => `${r.answer}|${r.grade}|${r.category}|${r.level}|${r.is_active}`);
}));
console.log('user:', await page.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.startsWith('younggo_local_db_v'));
  const db = JSON.parse(localStorage.getItem(key) || '{}');
  return (db.User || []).find((u) => u.id === 'u_demo_learner')?.profile?.level;
}));

await page.evaluate(() => localStorage.setItem('younggo_demo_role_v3', 'learner'));
await page.goto(`${base}/#/game/typing?mode=study&category=school&grade=elem34`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
console.log('URL:', page.url());
console.log('prompt:', await page.evaluate(() => {
  const el = [...document.querySelectorAll('p')].find((p) => /^text-2xl/.test(p.className));
  return el ? el.textContent.trim() : '(none)';
}));
console.log('inputs:', await page.locator('input').count());
console.log('body head:', (await page.evaluate(() => document.body.innerText)).slice(0, 300).replace(/\n/g, ' | '));
await page.screenshot({ path: '/workspace/tmp_qa1213/dbg-typing.png' });
await browser.close();
server.close();
