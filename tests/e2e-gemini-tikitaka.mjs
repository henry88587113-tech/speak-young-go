/**
 * Gemini 실시간 티키타카 e2e (로컬 dist · 실제 Gemini API)
 *
 *  성헌님 실기기 피드백: "이거 한국어하고 나오고 티키타카가 아닌데 ㅜㅜ"
 *  ① 통화 중 한국어 음성 0건 (구버전 한국어팁 저장값이 있어도 영어만)
 *  ② 답변이 진짜 Gemini이고(✨ Gemini 티키타카 배지) 앞 대화를 이어받는다(요청 contents에 이전 턴 포함)
 *
 *  키는 환경변수 GEMINI_FREE_LIVE_KEY에서만 읽어 페이지 localStorage에 넣는다(화면·로그에 원문 노출 없음).
 *  GEMINI_FREE_LIVE_KEY=... node tests/e2e-gemini-tikitaka.mjs
 */
import pw from '/workspace/tools/pw/node_modules/playwright/index.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = pw;
const DIST = path.resolve('dist');
const SHOTS = '/workspace/reports/younggo-call-features';
fs.mkdirSync(SHOTS, { recursive: true });

const KEY = String(process.env.GEMINI_FREE_LIVE_KEY || '').trim();
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}
if (!KEY) {
  console.log('FAIL  GEMINI_FREE_LIVE_KEY 가 없습니다. 키를 환경변수로 넣어 주세요.');
  process.exit(1);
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
/* Firestore는 끊고(로컬 캐시 키로 연결되는지 = ②의 핵심) Gemini만 실제로 부른다 */
await ctx.route('**/firestore.googleapis.com/**', (r) => r.abort());
await ctx.route('**/identitytoolkit.googleapis.com/**', (r) => r.abort());

const ttsTexts = [];
await ctx.route('**/api/tts*', async (route) => {
  try { ttsTexts.push(new URL(route.request().url()).searchParams.get('text') || ''); } catch (e) { /* noop */ }
  await new Promise((r) => setTimeout(r, 150));
  await route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'audio/wav' }, body: silentWav() });
});

/* 이 기기에 이미 Gemini 키가 캐시돼 있던 상태(성헌님 폰과 같은 조건) + 구버전 한국어팁 저장값 */
await ctx.addInitScript((key) => {
  window.__recs = [];
  try {
    localStorage.setItem('younggo_gemini_tutor_v1', JSON.stringify({ api_key: key, model: 'gemini-3.5-flash-lite', cleared: false, from_remote: true }));
    localStorage.setItem('younggo_tutor_call_tip_v1', '1');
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
}, KEY);

const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('   [pageerror]', e.message));
/* Gemini 요청 본문만 기록(키 헤더는 저장하지 않는다) — 대화 이어짐 검증용 */
const geminiCalls = [];
page.on('request', (req) => {
  if (!req.url().includes('generativelanguage.googleapis.com')) return;
  try {
    const body = JSON.parse(req.postData() || '{}');
    geminiCalls.push({
      contents: (body.contents || []).map((c) => ({ role: c.role, text: (c.parts?.[0]?.text || '').slice(0, 200) })),
      system: String(body.systemInstruction?.parts?.[0]?.text || '').slice(0, 4000),
    });
  } catch (e) { /* noop */ }
});

await page.goto(`${base}/#/ai-tutor`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid="sched-card"]', { timeout: 45000 });

/* ② Firestore를 못 읽어도 이 기기 캐시 키로 바로 Gemini 연결 */
const engineCard = await page.locator('[data-testid="tutor-engine-status"]').innerText();
check('② Firestore가 죽어 있어도 캐시된 키로 Gemini 연결됨', /Gemini/.test(engineCard) && /연결/.test(engineCard), engineCard.split('\n')[0]);

await page.click('[data-testid="sched-test"]');
await page.waitForSelector('[data-testid="incoming-call-overlay"]', { timeout: 30000 });
await page.click('[data-testid="incoming-accept"]', { force: true });
await page.waitForSelector('[data-testid="tutor-call-timer"]', { timeout: 30000 });

/* 통화 시작 직후 배지 = 어떤 엔진이 답할지 */
const badgeAtStart = await page.locator('[data-testid="tutor-call-engine"]').getAttribute('data-engine');
check('② 통화 화면에 엔진 배지가 보인다(시작 시 Gemini)', badgeAtStart === 'gemini', `data-engine=${badgeAtStart}`);

await page.waitForFunction(() => {
  const el = document.querySelector('[data-testid="tutor-call-state"]');
  return !!el && /듣고/.test(el.textContent || '');
}, null, { timeout: 30000 });

async function say(text, prevRecCount) {
  await page.waitForFunction((n) => (window.__recs || []).length > n, prevRecCount, { timeout: 30000 }).catch(() => {});
  const idx = await page.evaluate(() => window.__recs.length - 1);
  await page.evaluate(([i, t]) => window.__recs[i]?.emit(t, true), [idx, text]);
  const before = await page.locator('[data-testid="tutor-msg-tutor"]').count();
  await page.waitForFunction((n) => document.querySelectorAll('[data-testid="tutor-msg-tutor"]').length > n, before, { timeout: 40000 });
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="tutor-call-state"]');
    return !!el && /(듣고|말하고)/.test(el.textContent || '');
  }, null, { timeout: 40000 }).catch(() => {});
  return page.locator('[data-testid="tutor-msg-tutor"]').last().innerText();
}

const recs0 = await page.evaluate(() => window.__recs.length);
const reply1 = await say('I like tteokbokki because it is spicy.', recs0);
const badge1 = await page.locator('[data-testid="tutor-call-engine"]').getAttribute('data-engine');
check('② 첫 답변이 Gemini로 나온다(배지 ✨ Gemini 티키타카)', badge1 === 'gemini', `data-engine=${badge1} · ${reply1.replace(/\s+/g, ' ').slice(0, 70)}`);
check('② Gemini가 영어로 되묻는다(티키타카)', geminiCalls.length >= 1 && /\?/.test(reply1), `요청 ${geminiCalls.length}건`);

const recs1 = await page.evaluate(() => window.__recs.length);
const reply2 = await say('I usually eat it with my family on weekends.', recs1);
const secondCall = geminiCalls[geminiCalls.length - 1];
check('② 두 번째 요청이 앞 대화를 이어받는다(이전 턴 포함)', (secondCall?.contents?.length || 0) >= 3 && secondCall.contents.some((c) => c.role === 'model'),
  `contents=${secondCall?.contents?.length} roles=${(secondCall?.contents || []).map((c) => c.role).join(',')}`);
check('② 두 번째 답변도 Gemini이고 앞 답과 다르다', /\?/.test(reply2) && reply2 !== reply1, reply2.replace(/\s+/g, ' ').slice(0, 70));
check('② 자유대화(free) 지시가 시스템 프롬프트에 들어 있다', /free talk/i.test(secondCall?.system || ''), 'systemInstruction ok');

await page.waitForTimeout(1500);
const hangul = ttsTexts.filter((t) => /[가-힣]/.test(t));
check('① 통화 중 한국어 음성이 0건(영어만)', hangul.length === 0, hangul.length ? hangul.join(' | ').slice(0, 80) : `TTS ${ttsTexts.length}건 모두 영어`);
await page.screenshot({ path: `${SHOTS}/14-gemini-tikitaka.png` });

console.log('\n--- 결과', results.filter((r) => r.ok).length, '/', results.length, 'PASS ---');
await browser.close();
server.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
