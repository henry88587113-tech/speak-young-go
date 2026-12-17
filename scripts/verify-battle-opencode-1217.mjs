// 방 코드 6자리로 중계화면·학생 화면·방 관리 열기 (다른 기기에서 선생님이 다시 들어오는 길)
import pw from '/workspace/tools/node_modules/playwright/index.mjs';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = process.argv[2] || 'https://henry88587113-tech.github.io/speak-young-go/';
const PROJECT = 'speak-young-go-live';
const API_KEY = 'AIzaSyBUDg34BilICTAVUHBr4NTVMwHUXSP9mRI';
const HOST = new URL(BASE).origin;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (n, ok, extra = '') => {
  results.push({ n, ok });
  console.log(`${ok ? '✅' : '❌'} ${n}${extra ? ` — ${extra}` : ''}`);
};
const tok = await (await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, {
  method: 'POST', headers: { 'content-type': 'application/json', referer: BASE, origin: HOST },
  body: JSON.stringify({ returnSecureToken: true }),
})).json();
const auth = { authorization: `Bearer ${tok.idToken}`, referer: BASE };
const docUrl = (code) => `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/records/BattleRoom%3A${code}`;
const exists = async (code) => (await fetch(docUrl(code), { headers: auth })).ok;

const browser = await pw.chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let code = '';
try {
  /* 만든 쪽(PC) */
  const a = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ko-KR' });
  const pa = await a.newPage();
  await pa.goto(`${BASE}#/battle`, { waitUntil: 'load' });
  await pa.waitForSelector('[data-testid="battle-create-button"]', { timeout: 40000 });
  await pa.click('[data-testid="battle-count-5"]');
  await pa.click('[data-testid="battle-create-button"]');
  await pa.waitForSelector('[data-testid="battle-room-code"]', { timeout: 40000 });
  code = (await pa.locator('[data-testid="battle-room-code"]').innerText()).trim();
  check('초등 5문항 방 만들기', /^[A-Z0-9]{6}$/.test(code), code);

  /* 다른 기기(폰)에서 코드만 넣고 들어가기 */
  const b = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
  const pb = await b.newPage();
  await pb.goto(`${BASE}#/battle`, { waitUntil: 'load' });
  await pb.waitForSelector('[data-testid="battle-open-code"]', { timeout: 40000 });
  await pb.fill('[data-testid="battle-open-code"]', code.toLowerCase());
  await pb.click('[data-testid="battle-open-stage"]');
  await pb.waitForURL(`**#/battle/s/${code}`, { timeout: 30000 }).catch(() => undefined);
  check('코드로 중계화면 열기', pb.url().includes(`#/battle/s/${code}`), pb.url());

  await pb.goto(`${BASE}#/battle`, { waitUntil: 'load' });
  await pb.waitForSelector('[data-testid="battle-open-code"]', { timeout: 30000 });
  await pb.fill('[data-testid="battle-open-code"]', code);
  await pb.click('[data-testid="battle-open-join"]');
  await pb.waitForURL(`**#/battle/j/${code}`, { timeout: 30000 }).catch(() => undefined);
  check('코드로 학생 화면 열기', pb.url().includes(`#/battle/j/${code}`), pb.url());

  await pb.goto(`${BASE}#/battle`, { waitUntil: 'load' });
  await pb.waitForSelector('[data-testid="battle-open-code"]', { timeout: 30000 });
  await pb.fill('[data-testid="battle-open-code"]', code);
  await pb.click('[data-testid="battle-open-manage"]');
  await pb.waitForSelector('[data-testid="battle-room-panel"]', { timeout: 30000 }).catch(() => undefined);
  const panelCode = await pb.locator('[data-testid="battle-room-code"]').innerText().catch(() => '');
  check('코드로 방 관리(참가자·시작/끝내기) 열기', panelCode.trim() === code, panelCode.trim());

  /* 없는 코드는 안내 */
  await pb.goto(`${BASE}#/battle`, { waitUntil: 'load' });
  await pb.waitForSelector('[data-testid="battle-open-code"]', { timeout: 30000 });
  await pb.fill('[data-testid="battle-open-code"]', 'ZZZZZZ');
  await pb.click('[data-testid="battle-open-stage"]');
  await pb.waitForSelector('[data-testid="battle-open-error"]', { timeout: 30000 }).catch(() => undefined);
  check('없는 코드 → 안내 문구', (await pb.locator('[data-testid="battle-open-error"]').count()) === 1);

  await a.close(); await b.close();
} catch (e) {
  check('스크립트 예외 없음', false, String(e?.message || e).slice(0, 200));
} finally {
  if (code) {
    await fetch(docUrl(code), { method: 'DELETE', headers: auth });
    check('테스트 방 삭제 정리', !(await exists(code)), code);
  }
  await browser.close();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n결과: ${results.length - failed.length}/${results.length}`);
if (failed.length) process.exit(1);
