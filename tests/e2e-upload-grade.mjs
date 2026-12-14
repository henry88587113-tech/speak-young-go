/**
 * e2e-upload-grade.mjs — 영고 교재 업로드 버그 검증
 *
 *  ① 학교교재게임 탭에서 학년을 고른 뒤 업로드하면 그 학년(grade)으로 저장되는가
 *     (예전 버그: 화면에는 '학년 선택'이 비어 보이는데 실제로는 adult 로 저장)
 *  ② 업로드한 교재가 학습자 게임(/game/typing?category=school&grade=...)에 실제로 나오는가
 *     (예전 버그: 10문항 미만이거나 학년이 어긋나면 기본 단어로 되돌아감)
 *  ③ 3문항만 올려도 게임이 10문제로 채워져 끝까지 진행되는가
 *
 *   node tests/e2e-upload-grade.mjs
 */
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = pw;
const DIST = path.resolve('dist');
const SHOTS = path.resolve('../handoffs/📚-영고-플레이온-배틀링고-문제-방탈출-보강-및-앱-설치-pwa-검수/work/shots');
fs.mkdirSync(SHOTS, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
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

const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--mute-audio'],
});
const ctx = await browser.newContext({ viewport: { width: 900, height: 1000 }, locale: 'ko-KR' });
await ctx.route('**/firestore.googleapis.com/**', (r) => r.abort());
await ctx.route('**/identitytoolkit.googleapis.com/**', (r) => r.abort());
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('   [pageerror]', e.message));

// 관리자 데모 역할로 시작
await page.goto(`${base}/#/admin/game-content`, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => localStorage.setItem('younggo_demo_role_v3', 'admin'));
await page.goto(`${base}/#/admin/game-content`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('text=게임 교재 관리', { timeout: 45000 });

// 학교교재게임 탭으로 전환 — 학년이 비어 있지 않고 '초등 3~4 학년'으로 잡히는지
await page.click('text=🏫 학교교재게임 (초/중/고)');
await page.waitForTimeout(400);
const gradeShown = await page.evaluate(() => {
  const el = [...document.querySelectorAll('button')].find((b) => /초등 3~4 학년|학년 선택/.test(b.textContent || ''));
  return el ? el.textContent.trim() : '';
});
check('학교교재 탭 진입 시 학년이 자동 선택됨', gradeShown.includes('초등 3~4'), `학년 버튼: "${gradeShown}"`);
await page.screenshot({ path: `${SHOTS}/syg-admin-school-tab.png` });

// 3문항만 붙여넣기 (예전에는 10문항 미만이라 게임에 반영되지 않았음)
const rows = [
  '우주선, spaceship, /ˈspeɪsʃɪp/, 스페이스십, The spaceship is big., 우주선은 커요.',
  '망원경, telescope, /ˈtelɪskəʊp/, 텔레스코프, I look at stars with a telescope., 나는 망원경으로 별을 봐요.',
  '용감한, brave, /breɪv/, 브레이브, The brave knight helped us., 용감한 기사가 우리를 도왔어요.',
].join('\n');

await page.click('button:has-text("텍스트 붙여넣기")');
await page.waitForSelector('text=텍스트 붙여넣기 대량 등록');
const dialogText = await page.evaluate(() => document.body.innerText);
check('업로드 창에 학년 저장 위치 안내', dialogText.includes('학교교재게임은 학년까지 맞아야') && dialogText.includes('초등 3~4 학년'));
await page.fill('textarea', rows);
await page.screenshot({ path: `${SHOTS}/syg-admin-paste.png` });
await page.click('button:has-text("붙여넣기 등록")');
await page.waitForSelector('text=등록 완료', { timeout: 20000 });
const bulkMsg = await page.textContent('text=등록 완료').catch(() => '');
check('3문항 붙여넣기 등록', /성공 3개/.test(await page.evaluate(() => document.body.innerText)), bulkMsg.trim());
await page.screenshot({ path: `${SHOTS}/syg-admin-upload-done.png` });
await page.click('button:has-text("닫기")');

// 저장된 행의 grade/category 확인 (localStorage DB)
const stored = await page.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.startsWith('younggo_local_db_v'));
  const db = JSON.parse(localStorage.getItem(key) || '{}');
  const rows = (db.GameContent || []).filter((r) => ['spaceship', 'telescope', 'brave'].includes(r.answer) && r.game_type === 'typing');
  return rows.map((r) => ({ answer: r.answer, grade: r.grade, category: r.category, level: r.level }));
});
check('업로드 문항이 grade=elem34 · category=school 로 저장', stored.length === 3 && stored.every((r) => r.grade === 'elem34' && r.category === 'school'), JSON.stringify(stored));

// 학습자 역할로 학교교재 타이핑 게임 진입
await page.evaluate(() => localStorage.setItem('younggo_demo_role_v3', 'learner'));
await page.goto(`${base}/#/game/typing?mode=study&category=school&grade=elem34`, { waitUntil: 'domcontentloaded' });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
const firstPrompt = await page.evaluate(() => {
  const el = [...document.querySelectorAll('p')].find((p) => /^text-2xl/.test(p.className));
  return el ? el.textContent.trim() : '';
});
check('학습자 학교교재 타이핑에 업로드 단어 출제', ['우주선', '망원경', '용감한'].includes(firstPrompt), `첫 문제: "${firstPrompt}"`);
await page.screenshot({ path: `${SHOTS}/syg-learner-school-typing.png` });

// 10문제를 끝까지 (3문항 + 기본 7문항 채움 확인)
const seen = [];
for (let i = 0; i < 10; i += 1) {
  const prompt = await page.evaluate(() => {
    const el = [...document.querySelectorAll('p')].find((p) => /^text-2xl/.test(p.className));
    return el ? el.textContent.trim() : '';
  });
  if (prompt) seen.push(prompt);
  // 아무 답이나 넣고 Enter → 오답 처리되어 다음 문제로 넘어간다
  await page.fill('input', 'zzz');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  const nextBtn = page.locator('button:has-text("다음")');
  if (await nextBtn.count()) await nextBtn.first().click().catch(() => {});
  await page.waitForTimeout(400);
}
check('게임이 10문제로 채워져 진행', seen.length >= 10, `${seen.length}문제: ${seen.join(' / ')}`);
await page.screenshot({ path: `${SHOTS}/syg-learner-school-typing-2.png` });

// 영어교재게임(일반)은 여전히 adult 로 저장되는지 — 회귀 확인
await page.evaluate(() => localStorage.setItem('younggo_demo_role_v3', 'admin'));
await page.goto(`${base}/#/admin/game-content`, { waitUntil: 'domcontentloaded' });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('text=게임 교재 관리');
await page.click('text=🌍 영어교재게임 (일반인용)');
await page.waitForTimeout(300);
await page.click('button:has-text("텍스트 붙여넣기")');
await page.fill('textarea', '행성, planet, /ˈplænɪt/, 플래닛, Earth is a planet., 지구는 행성이에요.');
await page.click('button:has-text("붙여넣기 등록")');
await page.waitForSelector('text=등록 완료', { timeout: 15000 });
await page.waitForTimeout(1200);
const englishRow = await page.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.startsWith('younggo_local_db_v'));
  const db = JSON.parse(localStorage.getItem(key) || '{}');
  return (db.GameContent || []).filter((r) => /planet/i.test(r.answer || '')).map((r) => ({ answer: r.answer, grade: r.grade, category: r.category }));
});
check('영어교재게임은 grade=adult · category=english 유지', englishRow.some((r) => r.grade === 'adult' && r.category === 'english'), JSON.stringify(englishRow));

await ctx.close();
await browser.close();
server.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length === 0 ? '✅ 전체 통과' : `❌ 실패 ${failed.length}건`} · 검사 ${results.length}항목`);
process.exit(failed.length === 0 ? 0 : 1);
