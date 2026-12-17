// 학생 새로고침 재입장 · 시작 뒤 새 학생 차단 · 고등·수능 20문항 방 만들기 확인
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
const readRoom = async (code) => {
  const r = await fetch(docUrl(code), { headers: auth });
  return r.ok ? r.json() : null;
};
const delRoom = async (code) => {
  const r = await fetch(docUrl(code), { method: 'DELETE', headers: auth });
  return r.ok;
};

const browser = await pw.chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let code = '';
try {
  /* 고등·수능 20문항 방 만들기 */
  const hc = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ko-KR' });
  const host = await hc.newPage();
  await host.goto(`${BASE}#/battle`, { waitUntil: 'load' });
  await host.waitForSelector('[data-testid="battle-create-button"]', { timeout: 40000 });
  await host.click('[data-testid="battle-difficulty-high"]');
  await host.click('[data-testid="battle-count-20"]');
  await host.click('[data-testid="battle-create-button"]');
  await host.waitForSelector('[data-testid="battle-room-code"]', { timeout: 40000 });
  code = (await host.locator('[data-testid="battle-room-code"]').innerText()).trim();
  const d = await readRoom(code);
  check('고등·수능 20문항 방 만들기', Number(d?.fields?.question_count?.integerValue) === 20 && /고등/.test(d?.fields?.unit_title?.stringValue || ''),
    `${code} · ${d?.fields?.unit_title?.stringValue} · 문제 ${d?.fields?.question_count?.integerValue}`);

  /* 1번 학생 입장 → 시작 → 1문제 풀이 */
  const sc = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
  const stu = await sc.newPage();
  await stu.goto(`${BASE}#/battle/j/${code}`, { waitUntil: 'load' });
  await stu.waitForSelector('[data-testid="battle-name-input"]', { timeout: 40000 });
  await stu.fill('[data-testid="battle-name-input"]', '새로고침학생');
  await stu.click('[data-testid="battle-join-button"]');
  await stu.waitForSelector('[data-testid="battle-waiting"]', { timeout: 30000 });
  await host.click('[data-testid="battle-start-button"]');
  await stu.waitForSelector('[data-testid="battle-question"]', { timeout: 30000 });
  await stu.locator('[data-testid="battle-option-0"]').click();
  await sleep(2500);
  const before = await readRoom(code);
  const meBefore = Object.values(before.fields.players.mapValue.fields).map((v) => v.mapValue.fields)[0];
  check('1문제 풀이 뒤 진행도 1', Number(meBefore.index.integerValue) === 1, `index=${meBefore.index.integerValue}`);

  /* 새로고침 → 이름 다시 넣지 않아도 같은 사람으로 이어짐 */
  await stu.reload({ waitUntil: 'load' });
  await sleep(4500);
  const after = await readRoom(code);
  const playersAfter = Object.keys(after.fields.players.mapValue.fields).length;
  const stuText = (await stu.locator('body').innerText()).replace(/\s+/g, ' ');
  check('새로고침 재입장 — 참가자 1명 그대로(중복 없음)', playersAfter === 1, `players=${playersAfter}`);
  check('새로고침 재입장 — 진행도 이어서 Q2', /문제 2 \/ 20|Question 2/.test(stuText), stuText.slice(0, 120));

  /* 시작한 방에 새 학생이 들어오면 막힌다 */
  const nc = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
  const late = await nc.newPage();
  await late.goto(`${BASE}#/battle/j/${code}`, { waitUntil: 'load' });
  await sleep(3500);
  const lateText = (await late.locator('body').innerText()).replace(/\s+/g, ' ');
  check('이미 시작한 방 — 새 학생에게 안내(입장 폼 대신)', /이미 시작한 대결|already started/i.test(lateText), lateText.slice(0, 110));
  check('이미 시작한 방 — 방 문서 참가자 여전히 1명', Object.keys((await readRoom(code)).fields.players.mapValue.fields).length === 1);

  await sc.close(); await nc.close(); await hc.close();
} catch (e) {
  check('스크립트 예외 없음', false, String(e?.message || e).slice(0, 200));
} finally {
  if (code) {
    const gone = await delRoom(code);
    const still = await readRoom(code);
    check('테스트 방 삭제 정리', gone && !still, code);
  }
  await browser.close();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n결과: ${results.length - failed.length}/${results.length}`);
if (failed.length) process.exit(1);
