/**
 * 예약 전화 자문자답(에코 루프) 라이브 검증 — 빌드(dist)를 실제 브라우저에서 돌린다.
 *
 *   node tests/e2e-echo.mjs
 *
 * 검증 항목
 *  1) 예약 전화 수락(autostart) 시 인사 + 시나리오 첫 문장이 '한 번의 발화'로 나간다 (이중 인사 없음)
 *  2) AI 발화 중에는 마이크(인식기)를 새로 켜지 않고, 켜져 있던 인식기의 결과도 처리하지 않는다
 *  3) 발화가 끝난 뒤 방금 AI 가 한 말이 그대로 들어오면(스피커 잔향) 사용자 발화로 처리하지 않고 버린다
 *  4) 학생이 실제로 한 말은 정상 처리된다(과잉 차단 없음)
 *  5) 관리자 현황용 전화 기록(localStorage younggo_call_events_v1)에 answered 가 남는다
 *
 * 마이크는 SpeechRecognition 대역으로, 스피커는 무음 WAV + 즉시 ended 로 흉내 낸다.
 */
import pw from '/workspace/tools/pw/node_modules/playwright/index.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = pw;
const DIST = path.resolve('dist');
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

/* ── 무음 WAV (0.12초 · 8kHz · 8bit) ── */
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

/* ── dist 정적 서버 (BASE 환경변수를 주면 그 주소(라이브)를 그대로 시험) ── */
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json',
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
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});
const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, locale: 'ko-KR' });

const ttsTexts = [];
await ctx.route('**/api/tts*', async (route) => {
  try { ttsTexts.push(new URL(route.request().url()).searchParams.get('text') || ''); } catch (e) { /* noop */ }
  // 실제 성우 음성처럼 '받는 데 시간이 걸리는' 상황을 흉내 낸다(발화 중 구간 검증용)
  await new Promise((r) => setTimeout(r, 600));
  await route.fulfill({
    status: 200,
    headers: { 'access-control-allow-origin': '*', 'content-type': 'audio/wav' },
    body: silentWav(),
  });
});

await ctx.addInitScript(() => {
  window.__recs = [];
  window.__plays = 0;
  class FakeRecognition {
    constructor() {
      this.onresult = null; this.onend = null; this.onerror = null;
      this.started = false; this.aborted = false;
      window.__recs.push(this);
    }
    start() { this.started = true; }
    stop() { if (!this.aborted) { this.aborted = true; setTimeout(() => this.onend?.(), 0); } }
    abort() { if (!this.aborted) { this.aborted = true; setTimeout(() => this.onend?.(), 0); } }
    emit(text, isFinal = true) {
      const r = [{ transcript: text }];
      r.isFinal = isFinal;
      this.onresult?.({ resultIndex: 0, results: [r] });
    }
  }
  window.SpeechRecognition = FakeRecognition;
  window.webkitSpeechRecognition = FakeRecognition;
  // 스피커: 재생하자마자 끝나는 것으로 흉내(발화 시간은 앱의 가상 타임라인이 결정)
  HTMLMediaElement.prototype.play = function play() {
    window.__plays += 1;
    setTimeout(() => { try { this.dispatchEvent(new Event('ended')); } catch (e) { /* noop */ } }, 100);
    return Promise.resolve();
  };
});

const page = await ctx.newPage();
const consoleLines = [];
page.on('console', (m) => consoleLines.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', (e) => consoleLines.push(`pageerror: ${e.message}`));

const studentCount = () => page.locator('[data-testid="tutor-msg-student"]').count();
const tutorCount = () => page.locator('[data-testid="tutor-msg-tutor"]').count();
const recCount = () => page.evaluate(() => window.__recs.length);
const emit = (index, text) => page.evaluate(({ i, t }) => {
  const rec = window.__recs[i];
  if (!rec) throw new Error('no recognizer');
  rec.emit(t, true);
}, { i: index, t: text });

/* ── 1. 예약 전화 수락 → 통화 시작 ── */
await page.goto(`${base}/#/ai-tutor?autostart_call=1&scenario=intro`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid="tutor-call-panel"]', { timeout: 30000 });
await page.waitForFunction((n) => (window.__recs || []).length >= n, 1, { timeout: 45000 });

const greeting = (ttsTexts.slice(0, 3).join(' ')).replace(/\s+/g, ' ');
const openerCount = (greeting.match(/your English speaking partner/g) || []).length;
check('① 예약 전화 인사가 한 번의 발화로 합쳐졌다 (인사 + 시나리오 첫 문장, 첫 문장 중복 없음)',
  greeting.includes("It's Ava calling for your scheduled English practice")
  && greeting.includes("I'm Ava, your English speaking partner")
  && openerCount === 1
  && !greeting.includes("Can you hear me? Let's begin!"),
  greeting.slice(0, 160));

const tutorBubbles = await tutorCount();
check('①-1 말풍선: 인사 1 + 시나리오 첫 문장 1 (두 번 인사 나가지 않음)', tutorBubbles === 2, `tutor 말풍선 ${tutorBubbles}개`);

const firstRecs = await recCount();
check('①-2 인사 발화가 완전히 끝난 뒤에만 마이크가 켜졌다', firstRecs === 1, `인식기 ${firstRecs}개`);

/* ── 2. 학생이 실제로 말함 → AI 답변 시작 ── */
const tutorBefore = await tutorCount();
await emit(0, 'My name is Seongheon.');
await page.waitForFunction((n) => document.querySelectorAll('[data-testid="tutor-msg-student"]').length >= n, 1, { timeout: 15000 });
await page.waitForFunction((n) => document.querySelectorAll('[data-testid="tutor-msg-tutor"]').length > n, tutorBefore, { timeout: 20000 });
check('④ 학생이 한 말은 정상 처리된다', (await studentCount()) === 1, `학생 말풍선 ${await studentCount()}개`);

const replyText = await page.evaluate(() => {
  const nodes = [...document.querySelectorAll('[data-testid="tutor-msg-tutor"]')];
  const last = nodes[nodes.length - 1];
  const p = [...last.querySelectorAll('p')].find((el) => String(el.className).includes('13.5px'));
  return p ? p.textContent.trim() : '';
});
console.log('   AI 답변:', replyText.slice(0, 100));

/* ── 3. AI 발화 중: 켜져 있던 인식기의 결과가 처리되지 않아야 한다 ── */
await page.waitForTimeout(300); // 답변 발화가 시작된 상태(성우 음성 요청 진행 중)
const recsDuringSpeech = await recCount();
check('② 발화 중에는 새 인식기를 켜지 않는다', recsDuringSpeech === 1, `발화 중 인식기 ${recsDuringSpeech}개`);
await emit(0, replyText.toLowerCase());
await page.waitForTimeout(400);
check('②-1 발화 중 들어온 인식 결과는 처리하지 않는다(자기 말에 자기 대답 없음)',
  (await studentCount()) === 1, `학생 말풍선 ${await studentCount()}개`);

/* ── 4. 발화 종료 → 다시 듣기. 그때 AI 말이 그대로 들어오면(에코) 버린다 ── */
await page.waitForFunction((n) => (window.__recs || []).length > n, 1, { timeout: 30000 });
const listenRec = (await recCount()) - 1;
check('①-3 발화가 끝난 뒤 자동으로 다시 듣기 시작', listenRec >= 1, `인식기 ${await recCount()}개`);

await emit(listenRec, replyText.toLowerCase());
await page.waitForTimeout(1500);
const echoDropped = (await studentCount()) === 1;
const echoLogged = consoleLines.some((l) => l.includes('[tutor][echo]'));
check('③ 스피커 잔향(방금 AI 가 한 말)은 사용자 발화로 처리하지 않는다', echoDropped && echoLogged,
  `말풍선 ${await studentCount()}개 · 에코 로그 ${echoLogged}`);

/* ── 5. 에코 뒤에도 진짜 발화는 계속 받는다 ── */
const recNow = (await recCount()) - 1;
await page.waitForTimeout(900);
await emit(recNow, 'I am thirteen years old.');
await page.waitForFunction((n) => document.querySelectorAll('[data-testid="tutor-msg-student"]').length >= n, 2, { timeout: 20000 })
  .catch(() => {});
check('④-1 에코를 버린 뒤에도 학생 발화는 정상 처리', (await studentCount()) >= 2, `학생 말풍선 ${await studentCount()}개`);

/* ── 6. 관리자 현황용 기록 ── */
const events = await page.evaluate(() => {
  try { return JSON.parse(localStorage.getItem('younggo_call_events_v1') || '[]'); } catch (e) { return []; }
});
const answered = events.filter((e) => e.event === 'answered');
check('⑤ 통화 수락 기록이 남는다(관리자 현황 소스)', answered.length >= 1,
  `이벤트 ${events.map((e) => e.event).join(',')}`);

/* ── 7. 통화 종료 → 완료 기록 ── */
await page.click('[data-testid="tutor-call-end"]');
await page.waitForTimeout(900);
const events2 = await page.evaluate(() => {
  try { return JSON.parse(localStorage.getItem('younggo_call_events_v1') || '[]'); } catch (e) { return []; }
});
const done = events2.filter((e) => e.event === 'completed');
check('⑤-1 통화를 끝내면 완료(completed) 기록까지 남는다', done.length >= 1,
  `${events2.map((e) => e.event).join(',')}${done[0] ? ` · ${Math.round(Number(done[0].duration_ms) / 1000)}초` : ''}`);

await page.screenshot({ path: 'tests/.e2e-echo.png', fullPage: false }).catch(() => {});
console.log('\n콘솔(발췌):', consoleLines.filter((l) => l.includes('echo') || l.startsWith('pageerror')).slice(0, 6));

await browser.close();
if (server) server.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n결과: ${results.length - failed.length}/${results.length} 통과`);
process.exit(failed.length ? 1 : 0);
