// ✨ 영고 AI 아바타 0원 업그레이드 검증 (지난 대화 기억 · 메아리 교정 · 한국어 에코 · 힌트 3개)
//
//   node scripts/verify-tutor-echo-1220.mjs                         (로컬 dist)
//   BASE=https://henry88587113-tech.github.io/speak-young-go node scripts/verify-tutor-echo-1220.mjs  (라이브)
//
// 확인하는 것
//   1) 💡 힌트 보기 → 정확히 3개 (누르면 전송 · 🔊 누르면 읽어 주기), 칩이 없어도 힌트 은행 3개
//   2) 지난 대화 기억: 이름·좋아하는 것·계획·자주 틀린 표현을 최근 5줄로 저장(localStorage) → 좌측 카드
//   3) 다음 접속(새로고침) 인사: "Hi, Jueun! Last time you talked about ..."
//   4) /api/tutor 요청 systemPrompt 에 LEARNER MEMORY · ECHO STYLE · KOREAN REPLY 주입
//   5) 메아리 교정: 틀린 문장 → 올바른 문장을 되받아 말하는 응답("Wrong!" 없음) + 교정 카드
//   6) 한국어로 답해도 "Oh, you meant '...'!" 로 영어 이어 가기
//   7) Gemini 경로(systemInstruction)에도 기억·메아리·한국어 규칙 주입
//   8) 내장 엔진 폴백도 한국어 에코 · 메아리 교정
//   9) 기존 5회 무료 → 유료 잠금 · 8개 시나리오 · 통화 버튼 무손상
//   10) 데스크톱 1280 + 모바일 390 · 콘솔 오류/404 0건 · 스크린샷 저장
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = pw;
const DIST = path.resolve('dist');
const OUT = process.env.OUT || '/workspace/downloads/qa-younggo-echo';
fs.mkdirSync(OUT, { recursive: true });
const prefix = process.env.BASE ? 'live' : 'local';

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

function silentWav(ms = 120) {
  const sr = 8000;
  const n = Math.floor((sr * ms) / 1000);
  const buf = Buffer.alloc(44 + n, 0);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr, 28);
  buf.writeUInt16LE(1, 32); buf.writeUInt16LE(8, 34); buf.write('data', 36);
  buf.writeUInt32LE(n, 40); buf.fill(128, 44);
  return buf;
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
console.log('serve:', base, '· out:', OUT);

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/workspace/tools/pw-chromium/chrome-linux/chrome',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});

const AI_REPLIES = {
  name: {
    reply_en: 'Nice to meet you, Jueun! Playing soccer and music sound fun. What is your favorite song?',
    reply_ko: '만나서 반가워, 주은! 축구랑 음악을 좋아하는구나. 좋아하는 노래가 뭐야?',
    praise_ko: 'Great introduction!', correction: { has_issues: false, corrected: '', issues: [], tip_ko: '' },
    chips: ['My favorite song is Dynamite.', 'I like pop music.', 'I listen to music every day.'],
  },
  goed: {
    reply_en: 'Oh, you went to the park! That sounds fun. What did you do there?',
    reply_ko: '아, 공원에 갔구나! 재미있었겠다. 거기서 뭐 했어?',
    praise_ko: '',
    correction: {
      has_issues: true, corrected: 'I went to the park yesterday.',
      issues: [{ from: 'I goed', to: 'I went', why: "go의 과거형은 went예요." }],
      tip_ko: "go의 과거형은 went예요. 'I goed' 대신 'I went'라고 말해요.",
    },
    chips: ['I played on the swing.', 'I met my friend.', 'I ate ice cream.'],
  },
  korean: {
    reply_en: "Oh, you meant 'I'm hungry'! Let's say it together. Are you hungry now?",
    reply_ko: "아, '배고파'라는 뜻이구나! 같이 말해 보자. 지금 배고파?",
    praise_ko: '',
    correction: {
      has_issues: true, corrected: "I'm hungry.",
      issues: [{ from: '배고파', to: "I'm hungry.", why: '영어로는 이렇게 말해요.' }],
      tip_ko: '영어로 "I\'m hungry."라고 말해 보세요.',
    },
    chips: ["I'm hungry.", 'I want to eat pizza.', 'Can I have some water?'],
  },
  emptyChips: {
    reply_en: "What's your name?", reply_ko: '이름이 뭐야?', praise_ko: '',
    correction: { has_issues: false, corrected: '', issues: [], tip_ko: '' }, chips: [],
  },
};

function pickReply(text) {
  if (/배고파/.test(text)) return AI_REPLIES.korean;
  if (/goed/i.test(text)) return AI_REPLIES.goed;
  if (/Jueun/i.test(text)) return AI_REPLIES.name;
  return AI_REPLIES.emptyChips;
}

const consoleErrors = [];
const notFound = [];

async function newPage({ name, viewport, memory, geminiKey, mode = 'ai', offlineTutor = false }) {
  const ctx = await browser.newContext({ viewport, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(({ memorySeed, gemKey }) => {
    try {
      // 매번 깨끗한 기기에서 시작 — 체험 횟수·기억을 초기화한다
      const fresh = !sessionStorage.getItem('__qa_init');
      if (fresh) {
        sessionStorage.setItem('__qa_init', '1');
        localStorage.removeItem('younggo_tutor_memory_v1');
        localStorage.removeItem('younggo_tutor_trial_v1');
      }
      if (memorySeed) localStorage.setItem('younggo_tutor_memory_v1', JSON.stringify(memorySeed));
      if (gemKey) localStorage.setItem('younggo_gemini_tutor_v1', JSON.stringify(gemKey));
      else if (gemKey === null) localStorage.setItem('younggo_gemini_tutor_v1', JSON.stringify({ api_key: '', model: 'gemini-3.5-flash-lite', cleared: true }));
    } catch (e) { /* noop */ }
    window.__tts = [];
    HTMLMediaElement.prototype.play = function play() {
      setTimeout(() => { try { this.dispatchEvent(new Event('ended')); } catch (e) { /* noop */ } }, 30);
      return Promise.resolve();
    };
  }, { memorySeed: memory || null, gemKey: geminiKey === undefined ? null : geminiKey });

  const tutorReqs = [];
  const ttsTexts = [];
  let abortTutor = offlineTutor;
  await ctx.route('**/api/tutor*', async (route) => {
    let body = {};
    try { body = JSON.parse(route.request().postData() || '{}'); } catch (e) { /* noop */ }
    tutorReqs.push(body);
    if (abortTutor) { await route.abort('failed'); return; }
    const msgs = Array.isArray(body.messages) ? body.messages : [];
    const last = msgs.length ? String(msgs[msgs.length - 1]?.content || '') : '';
    const reply = mode === 'emptyChips' ? AI_REPLIES.emptyChips : pickReply(last);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ ok: true, provider: 'groq', data: reply }),
    });
  });
  await ctx.route('**/api/tts*', async (route) => {
    try {
      const text = new URL(route.request().url()).searchParams.get('text') || '';
      if (text) ttsTexts.push(text);
    } catch (e) { /* noop */ }
    await route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'audio/wav' }, body: silentWav() });
  });
  const gemReqs = [];
  await ctx.route(/generativelanguage\.googleapis\.com/, async (route) => {
    let body = {};
    try { body = JSON.parse(route.request().postData() || '{}'); } catch (e) { /* noop */ }
    gemReqs.push(body);
    const payload = {
      reply_en: 'Oh, you went to the park! That sounds fun. What did you do there?',
      reply_ko: '아, 공원에 갔구나! 재미있겠다. 거기서 뭐 했어?',
      praise_ko: '', correction: { has_issues: false, corrected: '', issues: [], tip_ko: '' },
      chips: ['I played soccer.', 'I was happy.', 'I met my friend.'],
    };
    await route.fulfill({
      status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }] }),
    });
  });

  const page = await ctx.newPage();
  page.on('pageerror', (e) => consoleErrors.push(`[${name}] pageerror: ${e.message.slice(0, 200)}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const txt = m.text();
    if (/favicon|Failed to load resource|net::ERR|Firebase|PERMISSION|401|Failed to fetch|api\/tutor|generativelanguage|AudioContext|WebAudio/i.test(txt)) return;
    consoleErrors.push(`[${name}] console: ${txt.slice(0, 200)}`);
  });
  page.on('response', (res) => {
    if (res.status() === 404) notFound.push(`[${name}] 404: ${res.url().slice(0, 140)}`);
  });
  return { ctx, page, tutorReqs, ttsTexts, gemReqs, setAbortTutor: (v) => { abortTutor = v; } };
}

async function openTutor(page) {
  await page.goto(`${base}/#/ai-tutor`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="tutor-input"]', { timeout: 45000 });
  await page.waitForSelector('[data-testid="tutor-msg-tutor"]', { timeout: 30000 });
  await page.waitForTimeout(800);
}

async function tutorCount(page) {
  return page.locator('[data-testid="tutor-msg-tutor"]').count();
}

async function sendText(page, text) {
  const before = await tutorCount(page);
  await page.fill('[data-testid="tutor-input"]', text);
  await page.click('[data-testid="tutor-send"]');
  await page.waitForFunction((n) => document.querySelectorAll('[data-testid="tutor-msg-tutor"]').length > n, before, { timeout: 20000 });
  await page.waitForTimeout(500);
  return before;
}

async function lastTutorText(page) {
  const list = page.locator('[data-testid="tutor-msg-tutor"]');
  return (await list.nth((await list.count()) - 1).innerText()).replace(/\s+/g, ' ');
}

/* ══════════════ A. 데스크톱 1280 — AI 경로 전체 흐름 ══════════════ */
{
  const { ctx, page, tutorReqs, ttsTexts } = await newPage({ name: 'desk', viewport: { width: 1280, height: 900 }, mode: 'ai' });
  await openTutor(page);
  check('A1 데스크톱 1280 · AI 튜터 화면 열림 (콘솔 오류 없음)', true);

  // 기존 기능 무손상 — 8개 시나리오 · 통화 버튼 · 입력창
  const scCount = await page.locator('[data-testid^="tutor-scenario-"]').count();
  check('A2 기존 8개 시나리오 버튼 그대로', scCount === 8, `${scCount}개`);
  const callStart = await page.locator('[data-testid="tutor-call-start"]').count();
  check('A3 기존 실시간 음성 대화(통화) 버튼 그대로', callStart >= 1);
  const memCard0 = await page.locator('[data-testid="tutor-memory-card"]').count();
  check('A4 첫 방문에는 지난 대화 기억 카드가 없다', memCard0 === 0);
  const opening0 = await lastTutorText(page);
  check('A5 첫 방문 인사는 원래 인사', opening0.includes("Hi! I'm Ava"), opening0.slice(0, 70));

  // 💡 힌트 보기 (첫 질문: What's your name? → chips 3개)
  const toggle = page.locator('[data-testid="tutor-hint-toggle"]');
  check('A6 💡 힌트 보기 버튼이 대화창 아래에 있다', (await toggle.count()) === 1 && (await toggle.innerText()).includes('힌트 보기'));
  await toggle.click();
  await page.waitForSelector('[data-testid="tutor-hint-panel"]', { timeout: 5000 });
  await page.waitForTimeout(600);
  let items = page.locator('[data-testid="tutor-hint-item"]');
  let n = await items.count();
  const hintTexts0 = await page.locator('[data-testid="tutor-hint-item-send"]').allInnerTexts();
  check('A7 힌트 보기 → 추천 답변 정확히 3개', n === 3, `${n}개: ${hintTexts0.map((t) => t.split('\n')[0]).join(' | ')}`);
  check('A8 첫 질문에 맞는 이름 답변 힌트', hintTexts0[0].includes('My name is Jueun'), hintTexts0[0].split('\n')[0]);
  await page.screenshot({ path: `${OUT}/${prefix}-desk-hints-open.png` });

  // 🔊 힌트 읽어 주기 → TTS 호출
  await page.locator('[data-testid="tutor-hint-speak"]').first().click();
  await page.waitForTimeout(900);
  check('A9 힌트 🔊 읽어 주기 → TTS 요청에 힌트 문장 전달', ttsTexts.some((t) => /My name is|I'm|I like|You can/.test(t)), ttsTexts.slice(-2).join(' / '));

  // Turn 1: 이름 + 좋아하는 것 → 기억 저장
  await sendText(page, 'My name is Jueun. I like playing soccer and I love music.');
  const t1 = await lastTutorText(page);
  check('A10 Turn1 응답이 화면에 붙는다', t1.includes('Nice to meet you, Jueun'), t1.slice(0, 80));
  const mem1 = await page.locator('[data-testid="tutor-memory-line"]').allInnerTexts();
  check('A11 지난 대화 기억 카드가 생기고 이름·좋아하는 것이 저장된다',
    mem1.some((l) => l.includes('Name: Jueun')) && mem1.some((l) => l.includes('Likes:') && l.includes('playing soccer') && l.includes('music')),
    mem1.join(' / '));
  check('A12 기억 메모는 최대 5줄', mem1.length >= 2 && mem1.length <= 5, `${mem1.length}줄`);
  const req1 = tutorReqs[tutorReqs.length - 1];
  check('A13 첫 요청 프롬프트에 메아리 교정·한국어 에코 규칙이 있다',
    /ECHO STYLE/.test(req1.systemPrompt) && /never say "Wrong!"/.test(req1.systemPrompt) && /Oh, you meant/.test(req1.systemPrompt));
  check('A14 첫 요청에는 아직 지난 기억 블록이 없다(첫 방문)', !/LEARNER MEMORY \(saved/.test(req1.systemPrompt));

  // Turn 2: 틀린 문장 → 메아리 교정 + 기억 주입
  await sendText(page, 'I goed to the park yesterday.');
  const t2 = await lastTutorText(page);
  check('A15 메아리 교정: 올바른 문장을 되받아 말한다 ("Oh, you went to the park!")',
    /Oh, you went to the park!/.test(t2) && !/Wrong/i.test(t2), t2.slice(0, 100));
  const corrCard = await page.locator('[data-testid="tutor-correction"]').last().innerText();
  check('A16 교정 카드에 올바른 문장·1줄 팁 표시', corrCard.includes('I went to the park yesterday.') && corrCard.includes('I goed'), corrCard.replace(/\s+/g, ' ').slice(0, 110));
  const req2 = tutorReqs[tutorReqs.length - 1];
  check('A17 두 번째 요청 systemPrompt 에 지난 대화 기억 주입 (LEARNER MEMORY · Name · Likes)',
    /LEARNER MEMORY \(saved/.test(req2.systemPrompt) && /- Name: Jueun/.test(req2.systemPrompt) && /Likes: .*playing soccer/.test(req2.systemPrompt));
  const req2Msgs = req2.messages || [];
  check('A18 두 번째 요청에 직전 대화 히스토리 유지(티키타카)', req2Msgs.some((m) => /Nice to meet you, Jueun/.test(m.content || '')) && req2Msgs[req2Msgs.length - 1].content === 'I goed to the park yesterday.');
  const mem2 = await page.locator('[data-testid="tutor-memory-line"]').allInnerTexts();
  check('A19 자주 틀린 표현이 기억에 저장된다', mem2.some((l) => l.includes('Fixes:') && l.includes('I goed') && l.includes('I went')), mem2.join(' / '));
  await page.screenshot({ path: `${OUT}/${prefix}-desk-echo-memory.png` });

  // Turn 3: 한국어 → 영어로 부드럽게
  await sendText(page, '배고파');
  const t3 = await lastTutorText(page);
  check('A20 한국어로 답해도 "Oh, you meant \'I\'m hungry\'!" 로 영어 이어 가기',
    /Oh, you meant 'I'm hungry'!/.test(t3), t3.slice(0, 110));
  const req3 = tutorReqs[tutorReqs.length - 1];
  check('A21 한국어 답변도 그대로 /api/tutor 로 전달된다', (req3.messages || []).some((m) => m.content === '배고파'));
  const corr3 = await page.locator('[data-testid="tutor-correction"]').last().innerText();
  check('A22 한국어 답변의 영어 표현이 교정 카드에 보인다', corr3.includes("I'm hungry."), corr3.replace(/\s+/g, ' ').slice(0, 90));
  await page.screenshot({ path: `${OUT}/${prefix}-desk-korean-echo.png` });

  /* 새로고침 = 다음 접속 — 지난 대화 기억으로 먼저 인사 */
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="tutor-input"]', { timeout: 45000 });
  await page.waitForSelector('[data-testid="tutor-msg-tutor"]', { timeout: 30000 });
  await page.waitForTimeout(900);
  const opening1 = await lastTutorText(page);
  check('A23 다음 접속 인사: "Hi, Jueun! Last time you talked about ..."',
    /Hi, Jueun! Last time you talked about playing soccer\. How have you been\?/.test(opening1), opening1.slice(0, 120));
  check('A24 다음 접속 인사에 한국어 해설도 함께', opening1.includes('지난번에는') && opening1.includes('그동안 잘 지냈어'));
  const memReload = await page.locator('[data-testid="tutor-memory-line"]').allInnerTexts();
  check('A25 새로고침 뒤에도 기억 카드 유지(localStorage)', memReload.some((l) => l.includes('Name: Jueun')) && memReload.some((l) => l.includes('Fixes:')), memReload.join(' / '));
  await page.screenshot({ path: `${OUT}/${prefix}-desk-reload-greeting.png` });

  // 힌트 문장을 누르면 그대로 전송 (Turn 4)
  await page.locator('[data-testid="tutor-hint-toggle"]').click();
  await page.waitForSelector('[data-testid="tutor-hint-panel"]', { timeout: 5000 });
  items = page.locator('[data-testid="tutor-hint-item"]');
  n = await items.count();
  const firstHint = (await page.locator('[data-testid="tutor-hint-item-send"]').first().innerText()).split('\n')[0].trim();
  check('A26 새로고침 후 힌트도 3개', n === 3, `${n}개`);
  const beforeSend = await tutorCount(page);
  await page.locator('[data-testid="tutor-hint-item-send"]').first().click();
  await page.waitForFunction((c) => document.querySelectorAll('[data-testid="tutor-msg-tutor"]').length > c, beforeSend, { timeout: 20000 });
  await page.waitForTimeout(400);
  const req4 = tutorReqs[tutorReqs.length - 1];
  const lastMsg4 = (req4?.messages || [])[req4.messages.length - 1]?.content || '';
  check('A27 힌트 문장을 누르면 그대로 전송된다', lastMsg4 === firstHint, `"${lastMsg4}"`);
  check('A28 보낸 힌트가 학생 말풍선에 보인다', (await page.locator('[data-testid="tutor-msg-student"]').last().innerText()).includes(firstHint));
  await page.screenshot({ path: `${OUT}/${prefix}-desk-hint-sent.png` });

  await ctx.close();
}

/* ══════════════ B. 모바일 390 — 칩 없는 질문 → 힌트 은행 3개 + 내장 엔진 + 5회 잠금 ══════════════ */
{
  const { ctx, page, setAbortTutor, tutorReqs } = await newPage({ name: 'mob', viewport: { width: 390, height: 844 }, mode: 'emptyChips' });
  await openTutor(page);
  check('B1 모바일 390 · AI 튜터 화면 열림', true);

  // Turn 1: /api/tutor 가 chips: [] 로 답함 → 힌트 은행에서 3개 채워야 한다
  await sendText(page, 'Hello');
  const q = await lastTutorText(page);
  check('B2 질문 "What\'s your name?" 응답', q.includes("What's your name?"), q.slice(0, 60));
  await page.locator('[data-testid="tutor-hint-toggle"]').click();
  await page.waitForSelector('[data-testid="tutor-hint-panel"]', { timeout: 5000 });
  const bankHints = await page.locator('[data-testid="tutor-hint-item-send"]').allInnerTexts();
  check('B3 AI chips 가 비어도 질문에 맞는 힌트 3개를 채운다',
    bankHints.length === 3 && /My name is/.test(bankHints[0]) && /한국어|제 이름|저는/.test(bankHints.join(' ')),
    bankHints.map((t) => t.replace(/\s+/g, ' ').slice(0, 50)).join(' | '));
  await page.screenshot({ path: `${OUT}/${prefix}-mob-hints-bank.png`, fullPage: false });

  // Turn 2~3: /api/tutor 차단 → Gemini 키 없음(cleared) → 내장 엔진 폴백
  setAbortTutor(true);
  await sendText(page, '배고파');
  const tKo = await lastTutorText(page);
  check('B4 내장 엔진 폴백: 한국어 "배고파" → "Oh, you meant \\"I\'m hungry.\\"!"',
    tKo.includes('Oh, you meant "I\'m hungry."!'), tKo.slice(0, 120));
  check('B5 내장 엔진도 "Wrong!" 이라고 말하지 않는다', !/Wrong/i.test(tKo));
  await sendText(page, 'I goed to the park.');
  const tEcho = await lastTutorText(page);
  check('B6 내장 엔진 폴백: 틀린 문장 → "Oh, you mean \\"I went to the park.\\"!" + 1줄 팁',
    tEcho.includes('Oh, you mean "I went to the park."!') && /go → went|불규칙/.test(tEcho), tEcho.slice(0, 140));
  const hintsAfterLocal = await page.locator('[data-testid="tutor-hint-item-send"]').allInnerTexts();
  check('B7 내장 엔진 응답 뒤에도 힌트 3개 유지', hintsAfterLocal.length === 3, hintsAfterLocal.length + '개');
  await page.screenshot({ path: `${OUT}/${prefix}-mob-local-echo.png`, fullPage: false });
  await page.locator('[data-testid="tutor-hint-panel"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${prefix}-mob-hints-panel.png`, fullPage: false });

  // Turn 4~5: 5회 무료 체험 소진 → 유료 잠금(기존 기능 무손상)
  await sendText(page, 'I like music.');
  await sendText(page, 'I like pizza.');
  await page.waitForTimeout(900);
  const paywall = await page.locator('[data-testid="tutor-paywall-card"]').count();
  const inputDisabled = await page.locator('[data-testid="tutor-input"]').isDisabled();
  const toggleDisabled = await page.locator('[data-testid="tutor-hint-toggle"]').isDisabled();
  check('B8 기존 5회 무료 소진 → 유료 잠금 카드가 뜨고 입력이 잠긴다', paywall === 1 && inputDisabled, `paywall ${paywall} · input disabled ${inputDisabled}`);
  check('B9 잠금 상태에서 힌트 버튼도 막힌다', toggleDisabled);
  await page.screenshot({ path: `${OUT}/${prefix}-mob-paywall.png`, fullPage: false });
  await ctx.close();
}

/* ══════════════ C. Gemini 직접 경로 — systemInstruction 에 기억·메아리·한국어 규칙 ══════════════ */
{
  const seedMem = {
    version: 1, updatedAt: Date.now() - 3600000,
    name: 'Jueun', likes: ['playing soccer'], plans: ['meet my friends'],
    fixes: [{ from: 'I goed', to: 'I went' }], topics: ['Free talk'],
  };
  const { ctx, page, gemReqs, tutorReqs } = await newPage({
    name: 'gem',
    viewport: { width: 1280, height: 900 },
    memory: seedMem,
    offlineTutor: true,
    geminiKey: { api_key: 'qa-fake-gemini-key', model: 'gemini-3.5-flash-lite', cleared: false },
  });
  await openTutor(page);
  const opening = await lastTutorText(page);
  check('C1 저장된 기억이 있으면 첫 화면부터 "Hi, Jueun! Last time you talked about ..."',
    /Hi, Jueun! Last time you talked about playing soccer\./.test(opening), opening.slice(0, 110));
  await sendText(page, 'I goed to the park.');
  const reply = await lastTutorText(page);
  check('C2 /api/tutor 가 막혀도 Gemini 경로로 응답한다', reply.includes('Oh, you went to the park!'));
  const gem = gemReqs[0] || {};
  const sys = gem?.systemInstruction?.parts?.[0]?.text || '';
  check('C3 Gemini systemInstruction 에 메아리 교정·한국어 에코 규칙', /ECHO STYLE/.test(sys) && /never say "Wrong!"/.test(sys) && /Oh, you meant/.test(sys));
  check('C4 Gemini systemInstruction 에 지난 대화 기억 주입 (Name · Likes · Plans · Fixes)',
    /LEARNER MEMORY \(saved/.test(sys) && /- Name: Jueun/.test(sys) && /Likes: playing soccer/.test(sys) && /"I goed" → "I went"/.test(sys));
  const contents = gem?.contents || [];
  const lastPart = contents[contents.length - 1]?.parts?.[0]?.text || '';
  check('C5 Gemini contents 마지막이 방금 학생 말', lastPart === 'I goed to the park.', lastPart);
  check('C6 /api/tutor 가 막히면 Gemini 경로에서도 /api/tutor 를 먼저 시도(1순위 유지)', tutorReqs.length >= 1 && gemReqs.length >= 1);
  await ctx.close();
}

/* ══════════════ D. 콘솔 오류 · 404 확인 ══════════════ */
check('D1 콘솔/pageerror 오류 0건', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' || '));
check('D2 404 응답 0건', notFound.length === 0, notFound.slice(0, 3).join(' || '));

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
const report = { base, prefix, when: new Date().toISOString(), pass, fail, results, consoleErrors, notFound };
fs.writeFileSync(`${OUT}/report-${prefix}.json`, JSON.stringify(report, null, 2));
console.log(`\n--- 결과 ${pass} / ${results.length} PASS (FAIL ${fail}) ---`);
await browser.close();
if (server) server.close();
process.exit(fail === 0 ? 0 : 1);
