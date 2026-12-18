// verify-call-1218b.mjs — 2026-12-18 아이폰 화상통화 수리 + 꾹 누르고 말하기(Push-to-Talk) 검증
//   · iPhone UA + 390x844 모바일 뷰포트(터치·DPR3)로 실제 #/ai-tutor 통화 루프를 돈다.
//   · 가짜 SpeechRecognition 으로 중간결과 → 세션 끊김(onend) → 재시작 → 이어 말하기 → 손 떼면 전송을 흉내 낸다.
// 사용: BASE=http://127.0.0.1:8232 node scripts/verify-call-1218b.mjs [outDir]
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = (process.env.BASE || 'http://127.0.0.1:8232').replace(/\/$/, '');
const OUT = process.argv[2] || '/workspace/work/syg-work/captures-verify-call-1218b';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { base: BASE, checks: [], failures: [] };
const check = (name, ok, detail = '') => {
  report.checks.push({ name, ok: !!ok, detail: String(detail || '') });
  if (!ok) report.failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
};

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

const browser = await pw.chromium.launch({
  executablePath: EXE,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];

const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent: IPHONE_UA,
  locale: 'ko-KR',
});
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error' && !/favicon|Failed to load resource|net::ERR|403|404|younggo-voice-api/i.test(m.text())) errors.push(m.text());
});

/* 가짜 SpeechRecognition — iOS 처럼 짧은 세션 · onend 잦음 · interimResults 제공 */
await page.addInitScript(() => {
  class FakeSR {
    constructor() {
      this.lang = '';
      this.continuous = false;
      this.interimResults = false;
      this.maxAlternatives = 1;
      this.aborted = false;
      this.stopCalled = false;
      window.__srList = window.__srList || [];
      window.__srList.push(this);
      window.__srLast = this;
    }
    start() { this.started = true; }
    stop() { this.stopCalled = true; }
    abort() { this.aborted = true; }
  }
  window.SpeechRecognition = FakeSR;
  window.webkitSpeechRecognition = FakeSR;
  window.__srEmit = (parts) => {
    const rec = window.__srLast;
    if (!rec || !rec.onresult) return false;
    const results = parts.map(([text, isFinal]) => {
      const alt = Object.assign([{ transcript: text, confidence: 0.9 }], {});
      alt.isFinal = !!isFinal;
      return alt;
    });
    results.isFinal = false;
    rec.onresult({ resultIndex: 0, results });
    return true;
  };
  window.__srEnd = () => {
    const rec = window.__srLast;
    if (rec && rec.onend) rec.onend({});
  };
});

await page.goto(`${BASE}/#/ai-tutor`, { waitUntil: 'domcontentloaded' });
await sleep(2200);

const startBtn = page.locator('[data-testid="tutor-call-start"]');
if (!(await startBtn.count())) {
  check('AI 튜터 통화 시작 버튼 존재', false, (await page.evaluate(() => document.body.innerText)).slice(0, 160).replace(/\s+/g, ' '));
  await browser.close();
  process.exit(1);
}

/* DOM 리마운트·스타일 변동 감시 (통화 무대 안 아바타만) */
await page.evaluate(() => {
  window.__vc = { imgRemoved: 0, imgAdded: 0, stageRemoved: 0, avatarStyleMuts: 0, imgStyleMuts: 0, imgStyleMutsSamples: [] };
  const mo = new MutationObserver((muts) => {
    for (const m of muts) {
      for (const n of m.removedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches?.('[data-testid="video-call-stage"]')) window.__vc.stageRemoved += 1;
        if (n.matches?.('[data-testid="tutor-avatar"] img') || n.querySelector?.('[data-testid="tutor-avatar"] img')) window.__vc.imgRemoved += 1;
      }
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches?.('[data-testid="tutor-avatar"] img') || n.querySelector?.('[data-testid="tutor-avatar"] img')) window.__vc.imgAdded += 1;
      }
      if (m.type === 'attributes' && m.attributeName === 'style') {
        const t = m.target;
        if (t.closest?.('[data-testid="video-call-stage"] [data-testid="tutor-avatar"]')) {
          window.__vc.avatarStyleMuts += 1;
          if (t.tagName === 'IMG') {
            window.__vc.imgStyleMuts += 1;
            if (window.__vc.imgStyleMutsSamples.length < 5) window.__vc.imgStyleMutsSamples.push(t.getAttribute('style') || '');
          }
        }
      }
    }
  });
  mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
});

await startBtn.click();
await sleep(500);
check('화상통화 무대 열림', (await page.locator('[data-testid="video-call-stage"]').count()) === 1);

const state = () => page.evaluate(() => document.querySelector('[data-testid="video-call-stage"]')?.getAttribute('data-call-state') || '');
const waitState = async (want, ms = 15000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if ((await state()) === want) return true;
    await sleep(120);
  }
  return false;
};
const srCount = () => page.evaluate(() => (window.__srList || []).length);
const threadText = () => page.evaluate(() => document.querySelector('[data-testid="tutor-thread"]')?.innerText || '');

/* ① 말하기 상태 동안 아바타 사진이 절대 움직이지/다시 붙지 않는지 */
const sawSpeaking = await waitState('speaking', 6000);
check('통화 시작 후 선생님 말하기 상태', sawSpeaking);
const styleMutsBefore = await page.evaluate(() => ({ all: window.__vc.avatarStyleMuts, img: window.__vc.imgStyleMuts }));
await sleep(1500);
const styleMutsAfter = await page.evaluate(() => ({ all: window.__vc.avatarStyleMuts, img: window.__vc.imgStyleMuts }));
check('말하는 동안 아바타 사진 style 변동 0회 (rAF 변형 제거)', styleMutsAfter.img === styleMutsBefore.img, `img:${styleMutsBefore.img}→${styleMutsAfter.img}`);
check('말하는 동안 아바타 영역 style 변동 최소(상태 전환만)', styleMutsAfter.all - styleMutsBefore.all <= 6, `all:${styleMutsBefore.all}→${styleMutsAfter.all}`);

const styles = await page.evaluate(() => {
  const stage = document.querySelector('[data-testid="video-call-stage"]');
  const img = stage?.querySelector('[data-testid="tutor-avatar"] img');
  const face = img?.parentElement;
  const cap = stage?.querySelector('[data-testid="video-call-caption"] p');
  const cs = img ? getComputedStyle(img) : null;
  const faceCs = face ? getComputedStyle(face) : null;
  const capCs = cap ? getComputedStyle(cap) : null;
  const avatarEl = stage?.querySelector('[data-testid="tutor-avatar"]');
  const willChangeCount = avatarEl ? [...avatarEl.querySelectorAll('*')].filter((el) => { const w = getComputedStyle(el).willChange; return w && w !== 'auto' && w !== 'none'; }).length : -1;
  const filters = avatarEl ? [...avatarEl.querySelectorAll('*')].filter((el) => { const f = getComputedStyle(el).filter; return f && f !== 'none'; }).length : -1;
  return {
    imgTransform: cs?.transform, faceTransform: faceCs?.transform, faceWillChange: faceCs?.willChange,
    capFilter: capCs?.filter, willChangeCount, filters,
    bodyClass: document.body.classList.contains('vc-modal-open'),
    bodyOverflow: document.body.style.overflow,
    backdrops: stage ? [...stage.querySelectorAll('*')].filter((el) => { const b = getComputedStyle(el).backdropFilter || getComputedStyle(el).webkitBackdropFilter; return b && b !== 'none'; }).length : -1,
  };
});
check('아바타 사진 transform 없음(고정 레이어)', styles.imgTransform === 'none' && styles.faceTransform === 'none', JSON.stringify({ img: styles.imgTransform, face: styles.faceTransform, wc: styles.faceWillChange }));
check('아바타 내부 will-change·filter 0개', styles.willChangeCount === 0 && styles.filters === 0, `willChange=${styles.willChangeCount} filter=${styles.filters}`);
check('자막 filter(drop-shadow) 없음', styles.capFilter === 'none', String(styles.capFilter));
check('통화 중 배경 스크롤 잠금·body.vc-modal-open', styles.bodyClass === true && styles.bodyOverflow === 'hidden', JSON.stringify({ bodyClass: styles.bodyClass, overflow: styles.bodyOverflow }));
check('무대 안 backdrop-filter 0개', styles.backdrops === 0, String(styles.backdrops));

/* ② 선생님 말이 끝나면 자동으로 마이크가 켜지지 않는다 → ready */
const gotReady = await waitState('ready', 20000);
check('선생님 말끝 뒤 자동 듣기 없이 ready 상태', gotReady, `state=${await state()}`);
await sleep(800);
const srAtReady = await srCount();
check('자동으로 마이크(인식기)가 켜지지 않음 — 인식기 0개', srAtReady === 0, `instances=${srAtReady}`);

const holdBtn = page.locator('[data-testid="video-call-hold"]');
check('꾹 누르고 말하기 버튼 표시', (await holdBtn.count()) === 1, (await holdBtn.innerText().catch(() => '')).replace(/\s+/g, ' '));

/* ③ 꾹 누르고 말하기: 누르는 동안 인식 → 중간 onend → 자동 재시작 → 계속 누적 → 손 떼면 즉시 전송 */
const box = await holdBtn.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await sleep(400);
check('누르는 즉시 듣기 상태(listening)', (await state()) === 'listening', `state=${await state()}`);
const srAfterHold = await srCount();
check('누른 순간 인식기 생성', srAfterHold === 1, `instances=${srAfterHold}`);
const langInfo = await page.evaluate(() => {
  const r = window.__srLast;
  return r ? { lang: r.lang, maxAlt: r.maxAlternatives, continuous: r.continuous } : null;
});
check('인식기 en-US · maxAlternatives=3 · continuous', langInfo?.lang === 'en-US' && langInfo?.maxAlt === 3 && langInfo?.continuous === true, JSON.stringify(langInfo));

await page.evaluate(() => window.__srEmit([['I am thirteen', false]]));
await sleep(250);
const v1 = await page.locator('[data-testid="video-call-heard-input"]').inputValue().catch(() => '');
check('중간 인식 결과가 화면 입력칸에 보인다', /I am thirteen/.test(v1), v1);

// iOS 처럼 세션이 중간에 끊김 → 누르고 있는 동안은 자동 재시작
await page.evaluate(() => window.__srEnd());
await sleep(500);
const srAfterEnd = await srCount();
check('누르고 있는 동안 세션이 끊겨도 자동 재시작(iOS)', srAfterEnd === srAfterHold + 1, `${srAfterHold}→${srAfterEnd}`);

await page.evaluate(() => window.__srEmit([['I am thirteen years old', false]]));
await sleep(300);
const v2 = await page.locator('[data-testid="video-call-heard-input"]').inputValue().catch(() => '');
check('재시작 뒤에도 앞말이 합쳐진다(앞말 유실 없음)', v2 === 'I am thirteen years old', v2);

// 2.5초를 계속 눌러도(숨 고르기) 자동 전송되지 않는다
await sleep(2500);
const stillListening = await state();
const notSentYet = !(await threadText()).includes('I am thirteen years old');
check('손 떼기 전에는 숨 고르기가 길어도 자동 전송 0', stillListening === 'listening' && notSentYet, `state=${stillListening} notSent=${notSentYet}`);

// 손을 떼면 즉시 전송
await page.mouse.up();
const sentOnRelease = await page.waitForFunction(
  () => (document.querySelector('[data-testid="tutor-thread"]')?.innerText || '').includes('I am thirteen years old'),
  null, { timeout: 3000 },
).then(() => true).catch(() => false);
check('손을 떼면 즉시 전송 → 학생 발화가 대화·대본에 기록', sentOnRelease);
const replied = await waitState('speaking', 15000);
check('선생님 답변 말하기 시작(턴 루프 동작)', replied, `state=${await state()}`);

/* ④ 다시 ready → 빈 손 떼기(인식된 말 없음) → 안내만, 전송 없음, 마이크 꺼짐 */
const ready2 = await waitState('ready', 20000);
check('답변 뒤 다시 ready(자동 듣기 없음)', ready2, `state=${await state()}`);
if (ready2) {
  await sleep(600);
  const beforeEmpty = await page.evaluate(() => ({ sr: (window.__srList || []).length, text: document.body.innerText }));
  const b2 = await holdBtn.boundingBox();
  await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2);
  await page.mouse.down();
  await sleep(400);
  await page.mouse.up();
  await sleep(400);
  const afterEmpty = await page.evaluate(() => ({
    state: document.querySelector('[data-testid="video-call-stage"]')?.getAttribute('data-call-state'),
    notice: document.body.innerText.includes('아직 들린 말이 없어요'),
    turns: (document.body.innerText.match(/티키타카 진행 중 · (\d+)턴/) || [])[1] || '',
  }));
  check('빈 채로 손 떼면 안내만 띄우고 전송 안 함·ready 복귀', afterEmpty.state === 'ready' && afterEmpty.notice, JSON.stringify(afterEmpty));

  /* ⑤ ready 상태에서 직접 입력 → 보내기 */
  const input = page.locator('[data-testid="video-call-heard-input"]');
  await input.fill('I like pizza');
  await page.locator('[data-testid="video-call-send-heard"]').click();
  await sleep(500);
  const typedSent = (await threadText()).includes('I like pizza');
  check('ready 상태에서 직접 입력해 보내기', typedSent);

  /* ⑥ 다음 ready 에서 키보드 Space 로 꾹 누르고 말하기 + 인식 언어 토글 */
  const ready3 = await waitState('ready', 20000);
  await sleep(600);
  if (ready3) {
    const beforeSpace = await srCount();
    await page.keyboard.down('Space');
    await sleep(400);
    const spaceListening = await state();
    await page.evaluate(() => window.__srEmit([['I play soccer', false]]));
    await sleep(250);
    await page.keyboard.up('Space');
    const spaceSent = await page.waitForFunction(() => (document.querySelector('[data-testid="tutor-thread"]')?.innerText || '').includes('I play soccer'), null, { timeout: 3000 }).then(() => true).catch(() => false);
    check('키보드 Space 누르고 말하기 → 떼면 전송', spaceListening === 'listening' && spaceSent && (await srCount()) === beforeSpace + 1, `state=${spaceListening} sent=${spaceSent}`);

    const ready4 = await waitState('ready', 20000);
    await sleep(600);
    await page.locator('[data-testid="video-call-rec-lang"]').click();
    await sleep(300);
    const stillReady = await state();
    const tok = await srCount();
    const b3 = await holdBtn.boundingBox();
    await page.mouse.move(b3.x + b3.width / 2, b3.y + b3.height / 2);
    await page.mouse.down();
    await sleep(400);
    const langAfter = await page.evaluate(() => window.__srLast?.lang);
    await page.mouse.up();
    check('인식 언어 토글(EN→한국어) — 다음 누르기부터 ko-KR', ready4 && stillReady === 'ready' && langAfter === 'ko-KR', `ready=${ready4} state=${stillReady} instances ${tok}→${await srCount()} lang=${langAfter}`);
  }
}

await page.screenshot({ path: `${OUT}/call-iphone-390.png` });

const vc = await page.evaluate(() => window.__vc);
check('사진 img 언마운트 0회 · 최초 장착 1회만', vc.imgRemoved === 0 && vc.imgAdded <= 1, JSON.stringify({ removed: vc.imgRemoved, added: vc.imgAdded }));
check('통화 무대 언마운트 0회', vc.stageRemoved === 0, String(vc.stageRemoved));
check('아바타 사진 style 변동 총 0회', vc.imgStyleMuts === 0, JSON.stringify(vc.imgStyleMutsSamples));
check('아바타 영역 style 변동은 상태 전환 수준(≤80회)', vc.avatarStyleMuts <= 80, String(vc.avatarStyleMuts));
check('가로 넘침 없음', (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);

const layout = await page.evaluate(() => {
  const stage = document.querySelector('[data-testid="video-call-stage"]');
  if (!stage) return null;
  const btns = [...stage.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((b) => { const r = b.getBoundingClientRect(); return { id: b.getAttribute('data-testid') || b.innerText.trim().slice(0, 12), x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; });
  const hit = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  let overlap = 0;
  for (let i = 0; i < btns.length; i += 1) for (let j = i + 1; j < btns.length; j += 1) {
    if (btns[i].id === 'video-call-hold' || btns[j].id === 'video-call-hold') continue;
    overlap = Math.max(overlap, hit(btns[i], btns[j]));
  }
  const out = btns.filter((b) => b.x < 0 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1).map((b) => b.id);
  const hold = btns.find((b) => b.id === 'video-call-hold');
  return { overlap, out, holdH: hold ? Math.round(hold.h) : 0, count: btns.length };
});
check('하단 버튼 겹침·화면 밖 없음', !!layout && layout.overlap === 0 && layout.out.length === 0 && layout.holdH >= 48, JSON.stringify(layout));

await page.locator('[data-testid="video-call-end"]').click().catch(() => {});
await sleep(500);
const after = await page.evaluate(() => ({
  stage: !!document.querySelector('[data-testid="video-call-stage"]'),
  bodyClass: document.body.classList.contains('vc-modal-open'),
  overflow: document.body.style.overflow,
}));
check('통화 종료 후 무대 닫힘·스크롤 복구', !after.stage && !after.bodyClass && after.overflow !== 'hidden', JSON.stringify(after));

check('콘솔/페이지 에러 0건', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(`\n=== ${report.checks.filter((c) => c.ok).length}/${report.checks.length} PASS · 실패 ${report.failures.length}`);
if (report.failures.length) { console.log(report.failures.join('\n')); process.exitCode = 1; }
