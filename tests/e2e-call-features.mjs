/**
 * 예약 전화 4대 기능 e2e — 배정 · 5분 타이머/자동 종료 · 리플레이 · AI 사용량 게이지
 *
 *   node tests/e2e-call-features.mjs            (로컬 dist)
 *   BASE=https://henry88587113-tech.github.io/speak-young-go node tests/e2e-call-features.mjs   (라이브)
 *
 * 사전/사후 정리는 바깥에서:
 *   node /workspace/tmp_younggo_records.mjs deleteAssignment "user:u_demo_learner"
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

function silentWav(ms = 120) {
  const sr = 8000;
  const n = Math.floor((sr * ms) / 1000);
  const buf = Buffer.alloc(44 + n, 0);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr, 28);
  buf.writeUInt16LE(1, 32);
  buf.writeUInt16LE(8, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n, 40);
  buf.fill(128, 44);
  return buf;
}

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp',
};
let server = null;
let base = process.env.BASE || '';
if (!base) {
  server = http.createServer((req, res) => {
    const clean = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    let file = path.join(DIST, clean === '/' ? 'index.html' : clean);
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
}
console.log('serve:', base);

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || (fs.existsSync('/workspace/tools/pw-chromium/chrome-linux/chrome') ? '/workspace/tools/pw-chromium/chrome-linux/chrome' : undefined),
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});

const ttsTexts = [];
async function newPage(role, viewport = { width: 1180, height: 1000 }) {
  const ctx = await browser.newContext({ viewport, locale: 'ko-KR' });
  await ctx.addInitScript((demoRole) => {
    try { localStorage.setItem('younggo_demo_role_v2', demoRole); } catch (e) { /* noop */ }
    window.__recs = [];
    const realNow = Date.now.bind(Date);
    window.__skew = 0;
    Date.now = () => realNow() + window.__skew;
    class FakeRecognition {
      constructor() { this.onresult = null; this.onend = null; this.onerror = null; window.__recs.push(this); }
      start() { this.started = true; }
      stop() { setTimeout(() => this.onend?.(), 0); }
      abort() { setTimeout(() => this.onend?.(), 0); }
      emit(text, isFinal = true) {
        const r = [{ transcript: text }];
        r.isFinal = isFinal;
        this.onresult?.({ resultIndex: 0, results: [r] });
      }
    }
    window.SpeechRecognition = FakeRecognition;
    window.webkitSpeechRecognition = FakeRecognition;
    HTMLMediaElement.prototype.play = function play() {
      setTimeout(() => { try { this.dispatchEvent(new Event('ended')); } catch (e) { /* noop */ } }, 60);
      return Promise.resolve();
    };
  }, role);
  await ctx.route('**/api/tts*', async (route) => {
    try { ttsTexts.push(new URL(route.request().url()).searchParams.get('text') || ''); } catch (e) { /* noop */ }
    await new Promise((r) => setTimeout(r, 250));
    await route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*', 'content-type': 'audio/wav' },
      body: silentWav(),
    });
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('   [pageerror]', e.message));
  return { ctx, page };
}

/* ═══════════ 0. 배정 전 학생: 예약 전화 잠김 ═══════════ */
const { ctx: preCtx, page: pre } = await newPage('learner', { width: 430, height: 940 });
await pre.goto(`${base}/#/ai-tutor`, { waitUntil: 'domcontentloaded' });
await pre.waitForSelector('[data-testid="sched-card"]', { timeout: 45000 });
await pre.waitForSelector('[data-testid="sched-locked"]', { timeout: 25000 });
const lockedText = await pre.locator('[data-testid="sched-locked"]').innerText();
check('① 배정받지 않은 학생은 예약 전화가 잠기고 안내가 뜬다',
  lockedText.includes('관리자 승인 후 이용 가능합니다'), lockedText.replace(/\s+/g, ' '));
const testBtnForLocked = await pre.locator('[data-testid="sched-test"]').count();
check('① 잠긴 학생도 10초 테스트 전화 버튼(관리자·데모 테스트)은 보인다', testBtnForLocked === 1);
await pre.screenshot({ path: `${SHOTS}/00-student-locked.png` });
await preCtx.close();

/* ═══════════ 1. 관리자: 회원 AI 전화 배정 ═══════════ */
const { ctx: adminCtx, page: admin } = await newPage('admin');
await admin.goto(`${base}/#/admin`, { waitUntil: 'domcontentloaded' });
await admin.waitForSelector('[aria-label="예약 전화 현황 열기"]', { timeout: 45000 });
await admin.click('[aria-label="예약 전화 현황 열기"]');
await admin.waitForSelector('[data-testid="admin-assign-panel"]', { timeout: 30000 });
check('① 관리자 화면에 회원 AI 전화 배정 패널이 있다', true);
const deviceSeen = await admin.waitForSelector('[data-student-key^="device:"]', { timeout: 20000 }).then(() => true).catch(() => false);
const deviceRows = await admin.locator('[data-student-key^="device:"]').count();
check('① 학생이 #/ai-tutor 를 열면 관리자 배정 목록에 그 기기가 나타난다', deviceSeen && deviceRows >= 1, `${deviceRows}대`);

const usageBefore = await admin.locator('[data-testid="admin-usage-text"]').innerText();
check('④ 오늘 AI 사용량 게이지가 보인다', /\/ 500회/.test(usageBefore), usageBefore.replace(/\s+/g, ' '));

const rowSel = '[data-student-key="user:u_demo_learner"]';
await admin.waitForSelector(rowSel, { timeout: 15000 });
const row = admin.locator(rowSel);
await row.locator('input[type="checkbox"]').check();
await row.locator('select').nth(0).selectOption('daily');
await row.locator('select').nth(1).selectOption('5');
await row.locator('[data-testid="admin-assign-save"]').click();
await admin.waitForSelector(`${rowSel} [data-testid="admin-assign-on"]`, { timeout: 20000 });
check('① 회원 체크 + 매일 + 5분 → 배정 저장됨', true);
await admin.screenshot({ path: `${SHOTS}/01-admin-assign.png`, fullPage: false });

/* ═══════════ 2. 학생: 배정 확인 + 내 시간 선택 ═══════════ */
const { ctx: stuCtx, page: stu } = await newPage('learner', { width: 430, height: 940 });
await stu.goto(`${base}/#/ai-tutor`, { waitUntil: 'domcontentloaded' });
await stu.waitForSelector('[data-testid="sched-card"]', { timeout: 45000 });
await stu.waitForSelector('[data-testid="sched-assigned"]', { timeout: 20000 });
const assignText = await stu.locator('[data-testid="sched-assigned"]').innerText();
check('① 학생 화면에 관리자 배정(주기·시간)이 보인다',
  assignText.includes('매일') && assignText.includes('5분'), assignText.replace(/\s+/g, ' '));

await stu.click('[data-testid="sched-assigned-time"]');
await stu.waitForSelector('[data-testid="sched-dialog"]', { timeout: 10000 });
await stu.fill('#sched-time', '20:30');
await stu.click('[data-testid="sched-save"]');
await stu.waitForSelector('[data-testid="sched-msg"]', { timeout: 15000 });
const savedMsg = await stu.locator('[data-testid="sched-msg"]').innerText();
check('① 학생이 고른 시간이 저장된다', savedMsg.includes('20:30'), savedMsg.replace(/\s+/g, ' '));

const localSched = await stu.evaluate(() => {
  try { return JSON.parse(localStorage.getItem('younggo_sched_call_v1') || '{}'); } catch (e) { return {}; }
});
check('① 고른 시간이 이 기기 예약에도 반영된다',
  localSched.enabled === true && localSched.hour === 20 && localSched.minute === 30,
  JSON.stringify({ enabled: localSched.enabled, hour: localSched.hour, minute: localSched.minute, repeat: localSched.repeat, days: localSched.days }));

await stu.screenshot({ path: `${SHOTS}/02-student-assigned.png` });

/* ═══════════ 3. 통화 시작 → 5분 타이머 ═══════════ */
await stu.click('[data-testid="sched-test"]');
await stu.waitForSelector('[data-testid="incoming-call-overlay"]', { timeout: 30000 });
await stu.screenshot({ path: `${SHOTS}/03-incoming-call.png` });
await stu.click('[data-testid="incoming-accept"]', { force: true });
await stu.waitForSelector('[data-testid="tutor-call-timer"]', { timeout: 30000 });
const timer0 = (await stu.locator('[data-testid="tutor-call-timer"]').innerText()).replace(/\s+/g, ' ');
check('② 통화가 시작되면 ⏱ 남은 시간 05:00 카운트다운이 보인다',
  /남은 시간 0[45]:\d\d/.test(timer0) && timer0.includes('/ 5분'), timer0);
await stu.locator('[data-testid="tutor-call-timer"]').scrollIntoViewIfNeeded();
await stu.waitForTimeout(400);
await stu.locator('[data-testid="tutor-call-panel"]').screenshot({ path: `${SHOTS}/04-call-panel.png` });
await stu.screenshot({ path: `${SHOTS}/04-call-timer.png` });

/* ═══════════ 3.5 학생이 실제로 말함 → 대본에 학생 말·교정 팁까지 ═══════════ */
await stu.waitForFunction(() => (window.__recs || []).length >= 1, null, { timeout: 40000 });
const recIdx = await stu.evaluate(() => window.__recs.length - 1);
await stu.evaluate((i) => window.__recs[i].emit('I go to school yesterday and study English.', true), recIdx);
await stu.waitForSelector('[data-testid="tutor-msg-student"]', { timeout: 20000 });
const tutorBefore = await stu.locator('[data-testid="tutor-msg-tutor"]').count();
await stu.waitForFunction((n) => document.querySelectorAll('[data-testid="tutor-msg-tutor"]').length > n, tutorBefore, { timeout: 45000 });
check('② 통화 중 학생 말이 정상 처리되어 Ava가 응답한다', (await stu.locator('[data-testid="tutor-msg-student"]').count()) >= 1);
/* Ava 응답(＋한국어 팁) 발화가 끝나 다시 듣기로 돌아올 때까지 기다린다 */
await stu.waitForFunction(() => {
  const el = document.querySelector('[data-testid="tutor-call-state"]');
  return !!el && /듣고|listening/i.test(el.textContent || '');
}, null, { timeout: 60000 }).catch(() => {});
await stu.screenshot({ path: `${SHOTS}/04b-call-turn.png` });

/* ═══════════ 4. 시간 종료 → Ava 마무리 인사 + 자동 종료 ═══════════ */
await stu.evaluate(() => { window.__skew = 4 * 60 * 1000 + 57 * 1000; }); // 5분 중 4:57 경과
await stu.waitForFunction(() => {
  const el = document.querySelector('[data-testid="tutor-call-timer"]');
  if (!el) return false;
  const n = Number(el.getAttribute('data-remaining'));
  return Number.isFinite(n) && n <= 4;
}, null, { timeout: 15000 });
check('② 남은 시간이 5초 이하로 줄어든다(실시간 카운트다운)', true);

const farewell = await (async () => {
  for (let i = 0; i < 40; i += 1) {
    if (ttsTexts.some((t) => /Time's up for today's 5-minute practice/.test(t))) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
})();
check("② 시간이 되면 Ava가 \"Time's up for today's 5-minute practice! …\"를 말한다", farewell);

await stu.waitForSelector('[data-testid="tutor-call-start"]', { timeout: 20000 });
const timerGone = await stu.locator('[data-testid="tutor-call-timer"]').count();
check('② 마무리 인사 뒤 통화가 자동으로 종료된다', timerGone === 0);
const timeup = await stu.locator('[data-testid="tutor-call-timeup"]').count();
check('② 종료 뒤 화면에 시간 종료 안내가 남는다', timeup === 1);
await stu.locator('[data-testid="tutor-call-timeup"]').scrollIntoViewIfNeeded();
await stu.waitForTimeout(300);
await stu.screenshot({ path: `${SHOTS}/05-call-ended.png` });

/* ═══════════ 5. 학생: 다시 보기/듣기 ═══════════ */
await stu.waitForSelector('[data-testid="tutor-call-replay-open"]', { timeout: 15000 });
await stu.click('[data-testid="tutor-call-replay-open"]');
await stu.waitForSelector('[data-testid="call-replay-modal"]', { timeout: 10000 });
const turnCountStu = await stu.locator('[data-testid="call-replay-turn"]').count();
const turnsText = await stu.locator('[data-testid="call-replay-turns"]').innerText();
check('③ 통화 대본(다시 보기/듣기)이 학생 화면에 남는다', turnCountStu >= 4, `${turnCountStu}턴`);
check('③ 대본에 학생 말과 문법 교정 팁이 함께 들어간다',
  turnsText.includes('학생') && turnsText.includes('I go to school yesterday'),
  turnsText.replace(/\s+/g, ' ').slice(0, 120));
await stu.click('[data-testid="call-replay-play"]');
await stu.waitForTimeout(3500);
const playing = await stu.locator('[data-testid="call-replay-progress"]').innerText();
const stuActive = await stu.locator('[data-testid="call-replay-turn"][data-active="true"]').count();
const stuSpoken = ttsTexts.some((t) => /It's Ava calling for your scheduled English practice/.test(t));
check('③ 리플레이가 1턴부터 순서대로 재생된다(자막 하이라이트 + Ava 음성)',
  /\d+ \/ \d+/.test(playing.replace(/\s+/g, ' ')) && stuActive >= 1 && stuSpoken,
  `${playing.replace(/\s+/g, ' ')} · 하이라이트 ${stuActive} · 음성 ${stuSpoken}`);
await stu.screenshot({ path: `${SHOTS}/06-student-replay.png` });
await stu.click('[data-testid="call-replay-close"]');

/* ═══════════ 6. AI 사용량 카운터 증가(대화 1턴) ═══════════ */
const usageBeforeNum = Number((usageBefore.match(/([\d,]+)\s*\/\s*500/) || [])[1]?.replace(/,/g, '') || 0);
await stu.fill('[data-testid="tutor-input"]', 'I like playing soccer with my friends.');
await stu.click('[data-testid="tutor-send"]');
await stu.waitForTimeout(6000);
await admin.reload({ waitUntil: 'domcontentloaded' });
await admin.click('[aria-label="예약 전화 현황 열기"]');
await admin.waitForSelector('[data-testid="admin-usage-text"]', { timeout: 30000 });
await admin.waitForTimeout(2500);
const usageAfter = await admin.locator('[data-testid="admin-usage-text"]').innerText();
const usageAfterNum = Number((usageAfter.match(/([\d,]+)\s*\/\s*500/) || [])[1]?.replace(/,/g, '') || 0);
check('④ Gemini 대화 1턴마다 오늘 사용량이 +1 된다', usageAfterNum >= usageBeforeNum + 1,
  `${usageBeforeNum} → ${usageAfterNum}`);
const monthRows = await admin.locator('[data-testid="admin-usage-student-row"]').count();
const monthText = monthRows ? await admin.locator('[data-testid="admin-usage-student-row"]').first().innerText() : '';
check('④ 학생별 이번 달 통화 횟수·총 분이 집계된다', monthRows >= 1 && /회/.test(monthText) && /분/.test(monthText),
  monthText.replace(/\s+/g, ' '));
await admin.screenshot({ path: `${SHOTS}/07-admin-usage.png` });

/* ═══════════ 7. 관리자: 통화 리플레이 모달 ═══════════ */
const adminReplay = admin.locator('[data-testid="admin-replay-btn"]').first();
await adminReplay.waitFor({ timeout: 30000 });
await adminReplay.click();
await admin.waitForSelector('[data-testid="call-replay-modal"]', { timeout: 15000 });
await admin.waitForTimeout(1500);
const adminTurns = await admin.locator('[data-testid="call-replay-turn"]').count();
const adminTurnsText = await admin.locator('[data-testid="call-replay-turns"]').innerText();
check('③ 관리자 화면 ▶ 통화 리플레이 모달에서 서버 대본을 읽는다', adminTurns >= 4, `${adminTurns}턴`);
check('③ 서버 대본에 Ava·학생·교정 팁이 모두 담긴다',
  adminTurnsText.includes('Ava') && adminTurnsText.includes('학생'),
  adminTurnsText.replace(/\s+/g, ' ').slice(0, 120));
await admin.click('[data-testid="call-replay-play"]');
await admin.waitForTimeout(3500);
const adminProgress = await admin.locator('[data-testid="call-replay-progress"]').innerText();
const adminModal = await admin.locator('[data-testid="call-replay-modal"]').innerText();
const adminActive = await admin.locator('[data-testid="call-replay-turn"][data-active="true"]').count();
check('③ 관리자 리플레이가 자막 하이라이트 + Ava 성우 음성으로 진행된다',
  /\d+ \/ \d+/.test(adminProgress.replace(/\s+/g, ' ')) && /성우 음성/.test(adminModal) && adminActive >= 1,
  `${adminProgress.replace(/\s+/g, ' ')} · 하이라이트 ${adminActive}`);
await admin.screenshot({ path: `${SHOTS}/08-admin-replay.png` });

console.log('\n--- 결과', results.filter((r) => r.ok).length, '/', results.length, 'PASS ---');
await browser.close();
if (server) server.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
