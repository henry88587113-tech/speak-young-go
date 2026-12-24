// 🔧 영고 테스터 제보 4건 수리 검증 (2026-12-24)
//
//   node scripts/verify-tester-fix-1224.mjs                                  (로컬 dist)
//   BASE=https://henry88587113-tech.github.io/speak-young-go node scripts/verify-tester-fix-1224.mjs   (라이브)
//
// 확인하는 것
//   1) 카카오톡 인앱 UA(390×844) → 상단 「🌐 크롬/사파리로 열기」 배너 + kakaotalk://web/openExternal?url=… 링크
//   1-b) 인앱 통화 화면에서 마이크 권한 창 반복(자동 재시작 루프) 없음 — 가짜 SpeechRecognition 으로 시뮬레이션
//   2) 영어 TTS 첫 재생(보이스 비동기 로딩) — 한국어 보이스(ko-KR)가 선택되지 않고 en-US 로 읽음
//   3) 모바일 360×740 · 390×844 — Ava 화면 · 시간제한 퀴즈 가로 넘침 0px
//   4) 시간제한 퀴즈 — 핵심 단어/한국어 지시문 분리(크기 대비) + `을(를)` 0건
//   5) EN 언어에서 새 배너에 한글 누출 0건 · 콘솔/페이지 오류 0건
//   스크린샷: 01-mobile-kakao-inapp-banner.png · 02-mobile-quiz-typography.png · 03-mobile-360-ava.png
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = pw;
const DIST = path.resolve('dist');
const OUT = process.env.OUT || '/workspace/downloads/younggo-tester-fix';
fs.mkdirSync(OUT, { recursive: true });
const prefix = process.env.BASE ? '' : 'local-';
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg',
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
console.log('serve:', base, '· out:', OUT, '·', prefix);

const KAKAO_UA = 'Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 KAKAOTALK 10.4.5';
const CHROME_UA = 'Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});

const consoleErrors = [];
const pageErrors = [];

function attachLogs(page, tag) {
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const txt = m.text() || '';
    if (/favicon|Failed to load resource|net::ERR|Firebase|PERMISSION|401|Failed to fetch|api\/tutor|generativelanguage|AudioContext|WebAudio|younggo-voice-api|ERR_FAILED/i.test(txt)) return;
    consoleErrors.push(`[${tag}] ${txt.slice(0, 200)}`);
  });
  page.on('pageerror', (e) => pageErrors.push(`[${tag}] ${String(e?.message || e).slice(0, 200)}`));
}

function initScripts({ lang = 'ko', permState = 'prompt', blockVoiceApi = false, fakeSpeechRec = false }) {
  return ({ lang: L, permState: PS, fakeSpeechRec: FR }) => {
    try { localStorage.setItem('younggo_lang', L); } catch (e) { /* noop */ }
    // 마이크 권한 상태(Permissions API) — 테스트를 결정적으로 만든다
    try {
      Object.defineProperty(navigator, 'permissions', {
        value: { query: async () => ({ state: PS, onchange: null }) },
        configurable: true,
      });
    } catch (e) { /* noop */ }
    // speechSynthesis 스텁 — 보이스가 150ms 뒤에 도착(안드로이드 첫 로딩) · 한국어 보이스를 앞에 둔다
    window.__spoken = [];
    window.__voices = [];
    const EVENTS = {};
    const synth = {
      getVoices: () => window.__voices,
      speak: (u) => {
        window.__spoken.push({
          text: String(u.text || '').slice(0, 90),
          lang: u.lang || '',
          voiceLang: u.voice ? String(u.voice.lang || '') : '',
          voiceName: u.voice ? String(u.voice.name || '') : '',
        });
        setTimeout(() => { try { u.onend && u.onend({}); } catch (e) { /* noop */ } }, 25);
      },
      cancel: () => {},
      pause: () => {}, resume: () => {},
      addEventListener: (n, f) => { (EVENTS[n] = EVENTS[n] || []).push(f); },
      removeEventListener: (n, f) => { EVENTS[n] = (EVENTS[n] || []).filter((x) => x !== f); },
      dispatchEvent: (e) => { (EVENTS[e.type] || []).slice().forEach((f) => { try { f(e); } catch (err) { /* noop */ } }); return true; },
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = function SpeechSynthesisUtterance(text) {
      this.text = text; this.lang = ''; this.voice = null; this.rate = 1; this.pitch = 1; this.volume = 1;
      this.onend = null; this.onerror = null;
    };
    setTimeout(() => {
      window.__voices = [
        { lang: 'ko-KR', name: 'Google 한국의' },
        { lang: 'en-US', name: 'Google US English' },
      ];
      try { synth.dispatchEvent(new Event('voiceschanged')); } catch (e) { /* noop */ }
    }, 150);
    if (FR) {
      window.__rec = { starts: 0, aborts: 0 };
      class FakeRecognition {
        constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this._t = 0; }
        start() {
          window.__rec.starts += 1;
          // 권한 창이 결과 없이 닫힌 것처럼 — 들린 말 없이 세션이 끝난다
          this._t = setTimeout(() => { try { this.onend && this.onend({}); } catch (e) { /* noop */ } }, 80);
        }
        abort() { window.__rec.aborts += 1; if (this._t) clearTimeout(this._t); }
        stop() { if (this._t) clearTimeout(this._t); }
      }
      window.SpeechRecognition = FakeRecognition;
      window.webkitSpeechRecognition = FakeRecognition;
    }
  };
}

/* ─────────────────────────────────────────────────────────────
   1) 카카오톡 인앱 브라우저 (390×844) — 배너 · 외부 열기 링크 · 마이크 루프 없음
   ───────────────────────────────────────────────────────────── */
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
    userAgent: KAKAO_UA, locale: 'ko-KR', isMobile: true, hasTouch: true,
  });
  await ctx.addInitScript(initScripts({ lang: 'ko', permState: 'prompt', fakeSpeechRec: true }), { lang: 'ko', permState: 'prompt', fakeSpeechRec: true });
  const page = await ctx.newPage();
  attachLogs(page, 'kakao');
  await page.route(/younggo-voice-api\.vercel\.app/, (route) => route.abort());
  await page.goto(`${base}/#/ai-tutor`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="inapp-browser-banner"]', { timeout: 20000 });
  await page.waitForSelector('[data-testid="ai-tutor-page"]', { timeout: 20000 });

  const banner = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="inapp-browser-banner"]');
    const a = el.querySelector('[data-testid="inapp-open-external"]');
    const r = el.getBoundingClientRect();
    return {
      text: el.innerText,
      href: a ? a.getAttribute('href') : '',
      target: a ? a.getAttribute('target') : '',
      rect: { x: r.x, y: r.y, w: r.width, h: r.height },
      app: el.getAttribute('data-inapp-app'),
      pageUrl: location.href,
    };
  });
  check('01 카카오 인앱 배너 노출', banner.rect.w > 300 && banner.rect.h > 80, `x=${Math.round(banner.rect.x)} w=${Math.round(banner.rect.w)} h=${Math.round(banner.rect.h)}`);
  check('01 배너 문구 「크롬/사파리로 열기」', banner.text.includes('🌐 크롬/사파리로 열기'), banner.text.replace(/\n/g, ' / ').slice(0, 90));
  const kakaoOk = banner.href.startsWith('kakaotalk://web/openExternal?url=');
  const decoded = kakaoOk ? decodeURIComponent(banner.href.split('url=')[1]) : '';
  check('01 카카오 외부 열기 링크', kakaoOk && decoded === banner.pageUrl, banner.href.slice(0, 90));
  await page.screenshot({ path: `${OUT}/${prefix}01-mobile-kakao-inapp-banner.png` });

  const over1 = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check('03 390px AI튜터 페이지 가로 넘침 0px', over1.sw <= over1.iw + 1, `scrollWidth ${over1.sw} / innerWidth ${over1.iw}`);

  // 통화 시작 → 화상통화 무대 (인앱 배너가 무대 안에도 보여야 한다)
  await page.click('[data-testid="tutor-call-start"]');
  await page.waitForSelector('[data-testid="video-call-stage"]', { timeout: 15000 });
  await page.waitForSelector('[data-testid="video-call-stage"][data-call-state="ready"]', { timeout: 15000 });
  await page.waitForSelector('[data-testid="inapp-browser-banner-stage"]', { timeout: 8000 }).catch(() => {});
  const stageBanner = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="inapp-browser-banner-stage"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: el.innerText, w: r.width, right: r.right, top: r.top };
  });
  check('01 통화 무대 안에서도 인앱 배너', !!stageBanner && stageBanner.text.includes('크롬/사파리로 열기') && stageBanner.right <= 390 + 1, stageBanner ? `w=${Math.round(stageBanner.w)} right=${Math.round(stageBanner.right)}` : '없음');
  await page.screenshot({ path: `${OUT}/${prefix}01b-mobile-kakao-call-stage-banner.png` });

  // 마이크 권한 창 반복(자동 재시작 루프) 시뮬레이션 — 꾹 누르고 말하기 → 결과 없는 세션 종료
  await sleep(900); // 발화 뒤 잔향 가드(550ms)가 지나야 버튼이 듣는다
  const hold = page.locator('[data-testid="video-call-hold"]');
  const beforeStarts = await page.evaluate(() => window.__rec.starts);
  await hold.dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 });
  await sleep(260); // 세션이 결과 없이 끝나고 가드가 멈출 때까지(80ms) + 여유
  const afterLoop = await page.evaluate(() => window.__rec.starts);
  const notice1 = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="tutor-notice"]');
    return el ? el.innerText : '';
  });
  const stateText = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="tutor-call-state"]');
    return el ? el.innerText : '';
  });
  // 사용자가 곧바로 다시 눌러도 쿨다운(1.2초) 안에는 새 세션이 열리지 않고, 지나면 딱 한 번만 연다
  await hold.dispatchEvent('pointerup', { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, buttons: 0 });
  await hold.dispatchEvent('pointerdown', { pointerId: 2, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 });
  await sleep(150);
  const quickly = await page.evaluate(() => window.__rec.starts);
  await sleep(900); // 쿨다운(첫 시작 + 1.2초) 경과
  const afterCooldown = await page.evaluate(() => window.__rec.starts);
  await sleep(1400); // 1.6초꼴 관찰 — 다시 열린 세션도 결과 없으면 반복이 없어야 한다
  const afterWatch = await page.evaluate(() => window.__rec.starts);
  check('01 인앱 — 결과 없는 세션 뒤 자동 재시작 없음(루프 차단)', afterLoop === beforeStarts + 1 && afterWatch === beforeStarts + 2, `starts ${beforeStarts} → ${afterLoop} (첫 260ms) → ${afterWatch} (관찰 끝)`);
  check('01 인앱 — 가드 안내 문구 표시', /크롬\/사파리|마이크 권한/.test(notice1), notice1.slice(0, 60));
  check('01 인앱 — 재시작 멈췄을 때 상태가 멈춤(paused)', /멈췄|잠시|paused/i.test(stateText), `state="${stateText}"`);
  check('01 인앱 — 연타해도 쿨다운 중 즉시 재시작 없음', quickly === beforeStarts + 1, `starts ${quickly} (재누름 150ms 뒤)`);
  check('01 인앱 — 쿨다운 뒤 한 번만 다시 열림', afterCooldown === beforeStarts + 2, `starts ${afterCooldown}`);
  check('01 인앱 — 다시 열린 세션도 결과 없으면 반복 없음', afterWatch === beforeStarts + 2, `starts ${afterWatch}`);
  await hold.dispatchEvent('pointerup', { pointerId: 2, pointerType: 'touch', isPrimary: true, button: 0, buttons: 0 });

  /* 2) 영어 TTS — 첫 재생(보이스가 늦게 도착)에서도 en-US 보이스 · ko-KR 금지 */
  await page.click('[data-testid="video-call-end"]').catch(() => {});
  await page.waitForSelector('[data-testid="video-call-stage"]', { state: 'detached', timeout: 8000 }).catch(() => {});
  await page.evaluate(() => { window.__spoken = []; window.__voices = []; });
  // 보이스를 다시 비운 상태에서 '다시 듣기' → 성우 API 차단 → 브라우저 음성 폴백 → 보이스 로딩 대기 → en-US 선택
  await page.evaluate(() => {
    const synth = window.speechSynthesis;
    setTimeout(() => {
      window.__voices = [{ lang: 'ko-KR', name: 'Google 한국의' }, { lang: 'en-US', name: 'Google US English' }];
      try { synth.dispatchEvent(new Event('voiceschanged')); } catch (e) { /* noop */ }
    }, 200);
  });
  await page.locator('[data-testid="tutor-speak"]').first().click();
  await sleep(1800);
  const spoken = await page.evaluate(() => window.__spoken);
  const engSpeak = spoken.find((s) => /[A-Za-z]{3,}/.test(s.text) && s.text.trim().length > 5);
  check('02 영어 TTS — 첫 재생 보이스가 en-US', !!engSpeak && /^en/i.test(engSpeak.voiceLang), engSpeak ? `voice=${engSpeak.voiceName} (${engSpeak.voiceLang}) lang=${engSpeak.lang}` : `spoken=${JSON.stringify(spoken).slice(0, 120)}`);
  check('02 영어 TTS — ko-KR 보이스로 영어를 읽지 않음', spoken.filter((s) => /[A-Za-z]{4,}/.test(s.text) && /^ko/i.test(s.voiceLang)).length === 0, `spoken ${spoken.length}건`);

  await ctx.close();
}

/* ─────────────────────────────────────────────────────────────
   3) 모바일 360×740 — Ava 실시간 회화 화면
   ───────────────────────────────────────────────────────────── */
{
  const ctx = await browser.newContext({
    viewport: { width: 360, height: 740 }, deviceScaleFactor: 2,
    userAgent: CHROME_UA, locale: 'ko-KR', isMobile: true, hasTouch: true,
  });
  await ctx.addInitScript(initScripts({ lang: 'ko', permState: 'granted', fakeSpeechRec: true }), { lang: 'ko', permState: 'granted', fakeSpeechRec: true });
  const page = await ctx.newPage();
  attachLogs(page, '360');
  await page.route(/younggo-voice-api\.vercel\.app/, (route) => route.abort());
  await page.goto(`${base}/#/ai-tutor`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="ai-tutor-page"]', { timeout: 20000 });
  const noBanner = await page.locator('[data-testid="inapp-browser-banner"]').count();
  check('01 일반 크롬에서는 인앱 배너 없음', noBanner === 0, `count=${noBanner}`);
  const overPage = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check('03 360px AI튜터 페이지 가로 넘침 0px', overPage.sw <= overPage.iw + 1, `scrollWidth ${overPage.sw} / innerWidth ${overPage.iw}`);
  await page.screenshot({ path: `${OUT}/${prefix}03b-mobile-360-ai-tutor-page.png` });

  await page.click('[data-testid="tutor-call-start"]');
  await page.waitForSelector('[data-testid="video-call-stage"][data-call-state="ready"]', { timeout: 15000 });
  await sleep(200);
  const stageCheck = await page.evaluate(() => {
    const vw = window.innerWidth; const vh = window.innerHeight;
    const root = document.querySelector('[data-testid="video-call-stage"]');
    const bad = [];
    root.querySelectorAll('*').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      if (r.right > vw + 1 || r.left < -1) {
        bad.push(`${el.tagName.toLowerCase()}.${String(el.className || '').slice(0, 24)} L${Math.round(r.left)} R${Math.round(r.right)}`);
      }
    });
    const rectOf = (sel) => { const e = root.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; };
    return {
      sw: document.documentElement.scrollWidth, iw: vw, sh: document.documentElement.scrollHeight, ih: vh,
      bad: bad.slice(0, 8), badCount: bad.length,
      hold: rectOf('[data-testid="video-call-hold"]'),
      end: rectOf('[data-testid="video-call-end"]'),
      input: rectOf('[data-testid="video-call-heard-input"]'),
      minimize: rectOf('[data-testid="video-call-minimize"]'),
      stage: rectOf('[data-testid="video-call-stage"]'),
    };
  });
  check('03 360px 통화 무대 가로 넘침 0px', stageCheck.sw <= stageCheck.iw + 1 && stageCheck.badCount === 0, `scrollWidth ${stageCheck.sw}/${stageCheck.iw} · 요소 넘침 ${stageCheck.badCount} ${stageCheck.bad.join(' | ')}`);
  check('03 360px 통화 무대 — 주요 버튼 화면 안에 보임',
    !!stageCheck.hold && stageCheck.hold.bottom <= stageCheck.ih + 1 && stageCheck.hold.left >= 0 && stageCheck.hold.right <= stageCheck.iw + 1
    && !!stageCheck.end && stageCheck.end.bottom <= stageCheck.ih + 1 && stageCheck.end.right <= stageCheck.iw + 1
    && !!stageCheck.input && stageCheck.input.right <= stageCheck.iw + 1,
    `hold=${JSON.stringify(stageCheck.hold)} end=${JSON.stringify(stageCheck.end)}`);
  await page.screenshot({ path: `${OUT}/${prefix}03-mobile-360-ava.png` });
  await ctx.close();
}

/* ─────────────────────────────────────────────────────────────
   4) 시간제한 퀴즈 (교재 「기초 영어 동사 191」) — 390×844 · 360×740
   ───────────────────────────────────────────────────────────── */
for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 740 }]) {
  const ctx = await browser.newContext({
    viewport: vp, deviceScaleFactor: 2, userAgent: CHROME_UA, locale: 'ko-KR', isMobile: true, hasTouch: true,
  });
  await ctx.addInitScript(initScripts({ lang: 'ko', permState: 'granted' }), { lang: 'ko', permState: 'granted' });
  const page = await ctx.newPage();
  attachLogs(page, `quiz${vp.width}`);
  await page.goto(`${base}/#/game/timed-quiz?textbook=tb_basic_verbs_191`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="timedquiz-prompt-word"]', { timeout: 25000 });
  await sleep(350);
  const info = await page.evaluate(() => {
    const word = document.querySelector('[data-testid="timedquiz-prompt-word"]');
    const inst = document.querySelector('[data-testid="timedquiz-prompt-instruction"]');
    const ws = getComputedStyle(word); const is = getComputedStyle(inst);
    const wr = word.getBoundingClientRect(); const ir = inst.getBoundingClientRect();
    const text = document.body.innerText;
    return {
      word: word.innerText, instruction: inst.innerText,
      wordFs: parseFloat(ws.fontSize), instFs: parseFloat(is.fontSize),
      wordWeight: ws.fontWeight, instWeight: is.fontWeight,
      wordRect: { top: Math.round(wr.top), bottom: Math.round(wr.bottom), left: Math.round(wr.left), right: Math.round(wr.right) },
      instRect: { top: Math.round(ir.top), bottom: Math.round(ir.bottom), left: Math.round(ir.left), right: Math.round(ir.right) },
      hasPlaceholder: /[을를]\([를을]\)|[이은와과]\([가는과]\)/.test(text),
      fullPrompt: document.querySelector('[data-testid="timedquiz-prompt"]')?.getAttribute('data-full-prompt') || '',
      sw: document.documentElement.scrollWidth, iw: window.innerWidth,
    };
  });
  const ratio = info.wordFs / info.instFs;
  check(`04 [${vp.width}] 핵심 단어가 지시문보다 크고 뚜렷 (${info.word} / ${info.instruction})`, ratio >= 1.8 && info.wordFs >= 30 && info.instFs <= 24, `word ${info.wordFs}px ${info.wordWeight} vs instruction ${info.instFs}px ${info.instWeight} (×${ratio.toFixed(2)})`);
  check(`04 [${vp.width}] 지시문 분리 표시 · 서로 다른 줄`, info.instRect.top >= info.wordRect.bottom - 2 && info.instruction.length > 0, `word bottom ${info.wordRect.bottom} ≤ inst top ${info.instRect.top}`);
  check(`04 [${vp.width}] 을(를) 0건`, !info.hasPlaceholder, `full="${info.fullPrompt}"`);
  check(`03 [${vp.width}] 시간제한 퀴즈 가로 넘침 0px`, info.sw <= info.iw + 1, `scrollWidth ${info.sw} / innerWidth ${info.iw}`);
  if (vp.width === 390) await page.screenshot({ path: `${OUT}/${prefix}02-mobile-quiz-typography.png` });
  else await page.screenshot({ path: `${OUT}/${prefix}02b-mobile-360-quiz-typography.png` });
  await ctx.close();
}

/* ─────────────────────────────────────────────────────────────
   5) EN 언어 — 새 배너에 한글 누출 0건 (카카오 UA)
   ───────────────────────────────────────────────────────────── */
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
    userAgent: KAKAO_UA, locale: 'en-US', isMobile: true, hasTouch: true,
  });
  await ctx.addInitScript(initScripts({ lang: 'en', permState: 'prompt' }), { lang: 'en', permState: 'prompt' });
  const page = await ctx.newPage();
  attachLogs(page, 'en');
  await page.goto(`${base}/#/ai-tutor`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="inapp-browser-banner"]', { timeout: 20000 });
  const en = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="inapp-browser-banner"]');
    return { text: el.innerText, hangul: /[가-힣]/.test(el.innerText), title: document.querySelector('h1')?.innerText || '' };
  });
  check('05 EN 배너 영어 문구 · 한글 누출 0건', en.text.includes('Open in Chrome/Safari') && !en.hangul, en.text.replace(/\n/g, ' / ').slice(0, 90));
  await page.screenshot({ path: `${OUT}/${prefix}05-mobile-kakao-banner-en.png` });
  await ctx.close();
}

check('콘솔 오류 0건', consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' | '));
check('페이지 오류 0건', pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));

await browser.close();
if (server) server.close();

const fails = results.filter((r) => !r.ok);
console.log('\n────────────────────────────────────────');
console.log(`총 ${results.length}건 · PASS ${results.length - fails.length} · FAIL ${fails.length}`);
if (fails.length) { fails.forEach((f) => console.log(`  ✗ ${f.name} — ${f.detail}`)); process.exitCode = 1; }
else console.log('✅ 전부 통과');
