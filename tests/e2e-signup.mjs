/**
 * 회원가입 · 이메일 로그인 e2e (로컬 dist, Firestore 차단 = 운영 데이터/익명로그인 쿼터 보호)
 *
 *   node tests/e2e-signup.mjs
 */
import pw from '/workspace/tools/pw/node_modules/playwright/index.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = pw;
const DIST = path.resolve('dist');
const SHOTS = '/workspace/reports/younggo-call-features';
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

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
console.log('serve:', base);

const browser = await chromium.launch({
  executablePath: '/workspace/tools/pw-chromium/chrome-linux/chrome',
  args: ['--no-sandbox', '--mute-audio'],
});
const ctx = await browser.newContext({ viewport: { width: 430, height: 940 }, locale: 'ko-KR' });
/* 운영 Firestore·익명로그인을 건드리지 않도록 차단(가입 검증은 이 기기 저장소로 확인) */
await ctx.route('**/firestore.googleapis.com/**', (route) => route.abort());
await ctx.route('**/identitytoolkit.googleapis.com/**', (route) => route.abort());
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('   [pageerror]', e.message));

const email = `test${Date.now().toString(36)}@younggo.test`;
const password = process.env.E2E_TEST_PASSWORD || `Yg-${Date.now().toString(36)}-Aa1!`;
const name = '테스트학생';

/* ── 1. 회원가입 ── */
await page.goto(`${base}/#/login`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid="login-card"]', { timeout: 45000 });
check('회원가입 탭이 있다', (await page.locator('[data-testid="login-tab-signup"]').count()) === 1);
await page.click('[data-testid="login-tab-signup"]');
await page.fill('[data-testid="signup-name"]', name);
await page.fill('[data-testid="signup-email"]', email);
await page.fill('[data-testid="signup-password"]', password);
await page.fill('[data-testid="signup-password2"]', password);
await page.click('[data-testid="signup-role-learner"]');
await page.screenshot({ path: `${SHOTS}/10-signup-form.png` });
await page.click('[data-testid="signup-submit"]');
await page.waitForFunction(() => location.hash.startsWith('#/dashboard'), null, { timeout: 20000 }).catch(() => {});
const hashAfter = await page.evaluate(() => location.hash);
check('가입하면 즉시 로그인되어 학습 홈으로 들어간다', hashAfter.startsWith('#/dashboard'), hashAfter);
await page.waitForTimeout(900); // localStorage 반영(디바운스) 대기

const stored = await page.evaluate(() => {
  const session = JSON.parse(localStorage.getItem('younggo_session_user_v1') || 'null');
  let db = null;
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('younggo_local_db_v')) db = JSON.parse(localStorage.getItem(key) || '{}');
  }
  return { session, db };
});
check('이 브라우저에 실제 회원 세션이 생성된다', !!stored.session?.id && stored.session.email === email,
  JSON.stringify(stored.session && { email: stored.session.email, role: stored.session.primary_role }));

const newUser = (stored.db?.User || []).find((u) => u.email === email);
const newProfile = (stored.db?.UserProfile || []).find((p) => p.email === email);
check('User·UserProfile 회원 정보가 저장된다', !!newUser && !!newProfile && newProfile.primary_role === 'learner',
  newUser ? `User ${newUser.id} · profile ${newProfile?.id}` : '없음');
check('비밀번호는 평문이 아니라 해시로만 저장된다',
  !!newUser?.password_hash && /^(pbkdf2|basic)-/.test(String(newUser?.password_algo || '')),
  `algo=${newUser?.password_algo} hash=${String(newUser?.password_hash || '').slice(0, 12)}… salt=${String(newUser?.password_salt || '').slice(0, 6)}…`);
check('비밀번호 평문이 어디에도 남지 않는다', !String(JSON.stringify(newUser || {})).includes(password));

/* ── 2. 로그아웃 후 이메일 로그인 ── */
await page.evaluate(() => localStorage.removeItem('younggo_session_user_v1'));
await page.goto(`${base}/#/login`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid="login-form"]', { timeout: 20000 });
await page.fill('[data-testid="login-email"]', email);
await page.fill('[data-testid="login-password"]', 'wrongpass');
await page.click('[data-testid="login-submit"]');
await page.waitForSelector('[data-testid="login-message"]', { timeout: 15000 });
const wrongMsg = await page.locator('[data-testid="login-message"]').innerText();
check('틀린 비밀번호는 거부된다', wrongMsg.includes('비밀번호'), wrongMsg.replace(/\s+/g, ' '));

await page.fill('[data-testid="login-email"]', email);
await page.fill('[data-testid="login-password"]', password);
await page.click('[data-testid="login-submit"]');
await page.waitForFunction(() => location.hash.startsWith('#/dashboard'), null, { timeout: 20000 }).catch(() => {});
check('이메일·비밀번호로 다시 로그인된다', (await page.evaluate(() => location.hash)).startsWith('#/dashboard'));
await page.screenshot({ path: `${SHOTS}/11-after-signup-dashboard.png` });

/* ── 3. 중복 이메일 가입 거부 ── */
await page.evaluate(() => localStorage.removeItem('younggo_session_user_v1'));
await page.goto(`${base}/#/login`, { waitUntil: 'domcontentloaded' });
await page.click('[data-testid="login-tab-signup"]');
await page.fill('[data-testid="signup-name"]', name);
await page.fill('[data-testid="signup-email"]', email);
await page.fill('[data-testid="signup-password"]', password);
await page.fill('[data-testid="signup-password2"]', password);
await page.click('[data-testid="signup-submit"]');
await page.waitForSelector('[data-testid="login-message"]', { timeout: 15000 });
const dupMsg = await page.locator('[data-testid="login-message"]').innerText();
check('같은 이메일로 또 가입하면 막아 준다', dupMsg.includes('이미 가입'), dupMsg.replace(/\s+/g, ' '));

/* ── 4. 관리자 회원 목록에 새 회원이 보인다 ── */
await page.evaluate(() => {
  localStorage.removeItem('younggo_session_user_v1');
  localStorage.setItem('younggo_demo_role_v3', 'admin');
});
await page.goto(`${base}/#/`, { waitUntil: 'domcontentloaded' });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.goto(`${base}/#/admin`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[aria-label="예약 전화 현황 열기"]', { timeout: 40000 });
await page.click('[aria-label="예약 전화 현황 열기"]');
await page.waitForSelector('[data-testid="admin-assign-panel"]', { timeout: 30000 });
await page.fill('[data-testid="admin-assign-search"]', name);
await page.waitForTimeout(800);
const rows = await page.locator('[data-testid="admin-assign-row"]').count();
const rowText = rows ? await page.locator('[data-testid="admin-assign-row"]').first().innerText() : '';
check('관리자 「회원 AI 전화 배정」 목록에 새로 가입한 회원이 나온다', rows >= 1 && rowText.includes(name),
  rowText.replace(/\s+/g, ' ').slice(0, 90));
await page.screenshot({ path: `${SHOTS}/12-admin-new-member.png` });

console.log('\n--- 결과', results.filter((r) => r.ok).length, '/', results.length, 'PASS ---');
await browser.close();
server.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
