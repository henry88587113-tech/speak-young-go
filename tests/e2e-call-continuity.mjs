/**
 * 통화 연속성 · 영어 전용 발화 e2e (로컬 dist)
 *
 *  성헌님 실기기 피드백: "중간에 끊어졌어", "중간에 왜 한국어 나오지?"
 *  ① 무음·일시 오류로 통화가 멈추지 않는다(마이크 계속 듣기)
 *  ② 한국어 교정 음성은 기본 꺼짐(체크해야 들림)
 *
 *   node tests/e2e-call-continuity.mjs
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
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr, 28); buf.writeUInt16LE(1, 32); buf.writeUInt16LE(8, 34);
  buf.write('data', 36); buf.writeUInt32LE(n, 40); buf.fill(128, 44);
  return buf;
}

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp',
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
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});
const ctx = await browser.newContext({ viewport: { width: 430, height: 940 }, locale: 'ko-KR' });
/* 운영 Firestore·익명 로그인은 건드리지 않는다(이 브라우저 로컬 모드로 검증) */
await ctx.route('**/firestore.googleapis.com/**', (r) => r.abort());
await ctx.route('**/identitytoolkit.googleapis.com/**', (r) => r.abort());

const ttsTexts = [];
await ctx.route('**/api/tts*', async (route) => {
  try { ttsTexts.push(new URL(route.request().url()).searchParams.get('text') || ''); } catch (e) { /* noop */ }
  await new Promise((r) => setTimeout(r, 200));
  await route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'audio/wav' }, body: silentWav() });
});
await ctx.addInitScript(() => {
  /* 성헌님 폰처럼 구버전에서 '한국어 교정 음성 켜기'(=1)가 저장돼 있는 기기를 흉내 낸다.
     v13은 키 이름을 v2로 올렸으므로 이 값이 무시되고 영어 전용으로 시작해야 한다. */
  window.__recs = [];
  try {
    localStorage.setItem('younggo_tutor_call_tip_v1', '1');
    localStorage.setItem('younggo_call_tip_v1', '1');
  } catch (e) { /* noop */ }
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
});

const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('   [pageerror]', e.message));

await page.goto(`${base}/#/ai-tutor`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid="sched-card"]', { timeout: 45000 });

await page.click('[data-testid="sched-test"]');
await page.waitForSelector('[data-testid="incoming-call-overlay"]', { timeout: 30000 });
await page.click('[data-testid="incoming-accept"]', { force: true });
await page.waitForSelector('[data-testid="tutor-call-timer"]', { timeout: 30000 });
const tipChecked = await page.locator('[data-testid="tutor-call-tip-toggle"]').isChecked().catch(() => null);
check('② 한국어 교정 음성 체크박스가 기본 꺼짐', tipChecked === false, `checked=${tipChecked}`);
const legacyLeft = await page.evaluate(() => [localStorage.getItem('younggo_tutor_call_tip_v1'), localStorage.getItem('younggo_call_tip_v1')]);
check('② 구버전 한국어 팁 저장값(v1=1)이 있어도 무시하고 지운다', legacyLeft.every((v) => v === null), `v1=${JSON.stringify(legacyLeft)}`);

/* 인사가 끝나고 듣기로 돌아올 때까지 */
await page.waitForFunction(() => {
  const el = document.querySelector('[data-testid="tutor-call-state"]');
  return !!el && /듣고/.test(el.textContent || '');
}, null, { timeout: 30000 });
check('① 통화 시작 뒤 마이크가 켜져 듣기 상태가 된다', true);

const recsAfterGreeting = await page.evaluate(() => window.__recs.length);
const ttsAfterGreeting = ttsTexts.length;

/* ── 무음 22초: 예전에는 두 번 무음이면 끊겼다 ── */
await page.waitForTimeout(22000);
const stateAfterSilence = await page.locator('[data-testid="tutor-call-state"]').innerText();
const pausedBtn = await page.locator('[data-testid="tutor-call-resume"]').count();
const timerAlive = await page.locator('[data-testid="tutor-call-timer"]').count();
const recsAfterSilence = await page.evaluate(() => window.__recs.length);
check('① 22초 무음에도 통화가 끊기지 않고 계속 듣는다',
  /듣고/.test(stateAfterSilence) && pausedBtn === 0 && timerAlive === 1 && recsAfterSilence > recsAfterGreeting,
  `${stateAfterSilence.trim()} · 재청취 ${recsAfterSilence - recsAfterGreeting}회`);

/* 일시 오류(no-speech)를 흉내 내도 끊기지 않아야 한다 */
await page.evaluate(() => {
  const rec = window.__recs[window.__recs.length - 1];
  rec?.onerror?.({ error: 'no-speech' });
  rec?.onend?.();
});
await page.waitForTimeout(2500);
const stateAfterErr = await page.locator('[data-testid="tutor-call-state"]').innerText();
const pausedAfterErr = await page.locator('[data-testid="tutor-call-resume"]').count();
check('① no-speech 같은 일시 오류 뒤에도 다시 듣기로 복귀한다',
  /듣고/.test(stateAfterErr) && pausedAfterErr === 0, stateAfterErr.trim());

/* ── 학생이 말하면 정상 처리 ── */
await page.waitForFunction((n) => (window.__recs || []).length > n, recsAfterSilence, { timeout: 30000 }).catch(() => {});
const idx = await page.evaluate(() => window.__recs.length - 1);
await page.evaluate((i) => window.__recs[i]?.emit('I like pizza and soccer.', true), idx);
await page.waitForSelector('[data-testid="tutor-msg-student"]', { timeout: 20000 });
check('① 무음이 길었어도 학생이 말하면 정상 처리된다', (await page.locator('[data-testid="tutor-msg-student"]').count()) >= 1);

/* ── 한국어 음성이 섞이지 않는다 ── */
await page.waitForTimeout(6000);
const hangul = ttsTexts.slice(ttsAfterGreeting).filter((t) => /[가-힣]/.test(t));
check('② 통화 중 한국어 음성이 재생되지 않는다(영어만)', hangul.length === 0,
  hangul.length ? hangul.join(' | ').slice(0, 80) : `TTS ${ttsTexts.length}건 모두 영어`);

const firstLine = ttsTexts[0] || '';
check('② 첫 인사부터 영어로만 나간다', !/[가-힣]/.test(firstLine), firstLine.slice(0, 70));
await page.screenshot({ path: `${SHOTS}/13-call-continuity.png` });

/* ── 체크박스를 직접 켜면 그때만 한국어 교정 음성이 나온다 ── */
await page.locator('[data-testid="tutor-call-tip-toggle"]').check();
const before = ttsTexts.length;
await page.waitForFunction((n) => (window.__recs || []).length > n, idx, { timeout: 30000 }).catch(() => {});
const idx2 = await page.evaluate(() => window.__recs.length - 1);
await page.evaluate((i) => window.__recs[i]?.emit('I go to school yesterday.', true), idx2);
await page.waitForTimeout(12000);
const koreanAfterOn = ttsTexts.slice(before).filter((t) => /[가-힣]/.test(t));
check('② 사용자가 켜면 한국어 교정 설명이 그때만 들린다', koreanAfterOn.length >= 1,
  koreanAfterOn.join(' | ').slice(0, 70) || '한국어 음성 없음');

/* ── 5분 타이머는 계속 살아 있다 ── */
const timerText = await page.locator('[data-testid="tutor-call-timer"]').innerText();
check('② 5분 카운트다운이 계속 동작한다', /남은 시간 0[0-4]:\d\d/.test(timerText.replace(/\s+/g, ' ')), timerText.replace(/\s+/g, ' '));

console.log('\n--- 결과', results.filter((r) => r.ok).length, '/', results.length, 'PASS ---');
await browser.close();
server.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
