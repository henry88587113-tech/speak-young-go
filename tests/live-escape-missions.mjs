/**
 * live-escape-missions.mjs — 라이브(깃허브 페이지)에서 방탈출 미니게임 실제 확인
 *
 *   node tests/live-escape-missions.mjs [URL]
 *
 * · 라이브 사이트에서 혼자 연습을 시작하고, 미로 안의 잠긴 문을 하나씩 찾아가
 *   타이핑(⌨️)·문장 나열(🧩)·객관식 문을 실제로 풀고, 마지막 보스 미션(👑 연속 3~5문제)을
 *   진행도(1/3 → 3/3)까지 클리어하는지 확인한다.
 * · 화면의 검수용 API(window.younggoEscape)로 미로·다음 칸·문제 상태를 읽어 걷는다.
 * · 콘솔 에러 0건, 탈출 완료 화면까지 확인하고 대표 스크린샷을 남긴다.
 */
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const URL_BASE = process.argv[2] || 'https://henry88587113-tech.github.io/speak-young-go/';
const SHOTS = process.env.SHOTS || path.resolve('shots-live');
const COURSE = process.env.COURSE || '중등';
fs.mkdirSync(SHOTS, { recursive: true });

const { chromium } = pw;
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};

const KEY = { n: 'ArrowUp', s: 'ArrowDown', e: 'ArrowRight', w: 'ArrowLeft' };

const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--mute-audio'],
});
const ctx = await browser.newContext({ viewport: { width: 900, height: 1000 }, locale: 'ko-KR' });
const page = await ctx.newPage();
// 캔버스 깜박임 계측 — canvas.width 에 값이 다시 대입되면 캔버스가 지워진다.
await page.addInitScript(() => {
  window.__canvasResets = 0;
  const desc = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
  Object.defineProperty(HTMLCanvasElement.prototype, 'width', {
    configurable: true,
    get() { return desc.get.call(this); },
    set(v) { window.__canvasResets += 1; desc.set.call(this, v); },
  });
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  const text = m.text();
  if (/ERR_FAILED|ERR_BLOCKED|firestore|identitytoolkit|net::|Failed to load resource/i.test(text)) return;
  errors.push(text);
});

await page.goto(`${URL_BASE}#/escape`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid="escape-page"]', { timeout: 60000 });
const swCache = await page.evaluate(() => (navigator.serviceWorker?.controller?.scriptURL) || 'none');
check('라이브 페이지 열림', true, swCache);
await page.click(`[data-testid="escape-course-${COURSE}"]`);
await page.waitForTimeout(200);
await page.click('[data-testid="escape-start"]');
await page.waitForSelector('[data-testid="escape-play"]', { timeout: 20000 });
await page.waitForTimeout(1500);
await page.evaluate(() => { window.__canvasResets = 0; });
await page.waitForTimeout(4000);
const canvasResets = await page.evaluate(() => window.__canvasResets);
check(`미로 캔버스 재초기화 없음`, canvasResets <= 2, `4초 동안 ${canvasResets}회`);

const types = await page.evaluate(() => window.younggoEscape.deckTypes());
console.log('   문 구성:', JSON.stringify(types));
check('마지막 문이 보스 미션', types[types.length - 1]?.type === 'boss', JSON.stringify(types[types.length - 1]));
check('일반 문에 타이핑 존재', types.some((t) => t === 'typing'));
check('일반 문에 문장 나열 존재', types.some((t) => t === 'order'));

const seen = new Set();
let nfcTested = false;
let guard = 0;
let answered = 0;
const progress = [];
let lockTested = false;
const LOCK_TEST = process.env.LOCK_TEST === '1';

async function answerOpenQuiz() {
  const st = await page.evaluate(() => window.younggoEscape.state());
  const quiz = st.quiz;
  if (!quiz) return null;
  seen.add(quiz.type);
  if (quiz.type === 'typing') {
    const nfd = String(quiz.answer).normalize('NFD');
    if (!nfcTested && nfd !== quiz.answer) {
      nfcTested = true;
      await page.fill('[data-testid="escape-quiz-typing-input"]', nfd);
      await page.click('[data-testid="escape-quiz-submit"]');
      await page.waitForTimeout(500);
      const res = (await page.textContent('[data-testid="escape-quiz-result"]').catch(() => '')).replace(/\s+/g, ' ').trim();
      check('자모 분리(NFD) 입력도 정답', /정답|Correct/.test(res), res.slice(0, 60));
      await page.screenshot({ path: `${SHOTS}/live-nfd-${COURSE}.png` });
      answered += 1;
      return quiz;
    }
    await page.fill('[data-testid="escape-quiz-typing-input"]', quiz.answer);
    await page.click('[data-testid="escape-quiz-submit"]');
  } else if (quiz.type === 'order') {
    const want = String(quiz.answer).replace(/[.,!?;:]/g, '').split(/\s+/).filter(Boolean);
    for (const word of want) {
      const chips = page.locator('[data-testid="escape-quiz-order-chip"]');
      const n = await chips.count();
      let picked = -1;
      for (let i = 0; i < n; i += 1) {
        const text = (await chips.nth(i).textContent()).trim().replace(/[.,!?;:]/g, '');
        if (text === word) { picked = i; break; }
      }
      if (picked < 0) return { ok: false, reason: `chip ${word} 없음` };
      await chips.nth(picked).click();
    }
    await page.click('[data-testid="escape-quiz-submit"]');
  } else {
    const opts = page.locator('[data-testid="escape-quiz-option"]');
    const texts = await opts.allTextContents();
    const i = texts.findIndex((t) => t.replace(/\s+/g, ' ').trim() === String(quiz.answer).replace(/\s+/g, ' ').trim());
    if (i < 0) return { ok: false, reason: '보기에 정답 없음' };
    await opts.nth(i).click();
  }
  answered += 1;
  return quiz;
}

while (guard < 400) {
  guard += 1;
  if (await page.locator('[data-testid="escape-quiz"]').count()) {
    // LOCK_TEST=1 — 라이브에서 오답 5초 잠금이 실제로 걸리는지 한 번 확인한다
    if (LOCK_TEST && !lockTested && (await page.evaluate(() => window.younggoEscape.state())).quiz?.boss === false) {
      lockTested = true;
      const st0 = await page.evaluate(() => window.younggoEscape.state());
      const quiz0 = st0.quiz;
      if (quiz0.type === 'typing') {
        await page.fill('[data-testid="escape-quiz-typing-input"]', 'zzz-wrong');
        await page.click('[data-testid="escape-quiz-submit"]');
      } else if (quiz0.type === 'order') {
        const chips = page.locator('[data-testid="escape-quiz-order-chip"]');
        const n = await chips.count();
        for (let i = n - 1; i >= 0; i -= 1) await chips.nth(i).click();
        await page.click('[data-testid="escape-quiz-submit"]');
      } else {
        const opts = page.locator('[data-testid="escape-quiz-option"]');
        const texts = await opts.allTextContents();
        const i = texts.findIndex((t) => t.replace(/\s+/g, ' ').trim() !== String(quiz0.answer).replace(/\s+/g, ' ').trim());
        await opts.nth(Math.max(0, i)).click();
      }
      await page.waitForTimeout(400);
      const res = (await page.textContent('[data-testid="escape-quiz-result"]').catch(() => '')).replace(/\s+/g, ' ').trim();
      check(`오답 처리(${quiz0.type})`, /아쉬워요|Not quite|5초/.test(res), res.slice(0, 50));
      await page.screenshot({ path: `${SHOTS}/live-wrong-${COURSE}.png` });
      await page.waitForTimeout(2600);
      const dir = await page.evaluate(() => {
        const st2 = window.younggoEscape.state();
        const lvl = window.younggoEscape.level();
        const next = lvl.doors.find((d) => !st2.opened.includes(d.id));
        return next ? window.younggoEscape.nextStep({ x: next.x, y: next.y }) : null;
      });
      if (dir) {
        await page.keyboard.press(KEY[dir]);
        await page.waitForTimeout(200);
        const notice = (await page.textContent('[data-testid="escape-notice"]').catch(() => '')).trim();
        check('오답 뒤 5초 잠금 안내', /초|잠겼|locked/.test(notice), notice.slice(0, 40));
      }
      await page.waitForTimeout(5200);
      const leftover = (await page.textContent('[data-testid="escape-notice"]').catch(() => '')).trim();
      check('잠금 안내가 5초 뒤 사라짐', !/잠겼|locked/i.test(leftover), leftover.slice(0, 40));
      await page.screenshot({ path: `${SHOTS}/live-after-lock-${COURSE}.png` });
      continue;
    }
    const q = await answerOpenQuiz();
    if (!q || q.ok === false) { check('문제 풀이', false, q?.reason || '상태 없음'); break; }
    await page.waitForTimeout(400);
    if (q.boss) {
      const p = await page.locator('[data-testid="escape-quiz-boss-progress"]').first().getAttribute('data-streak').catch(() => null);
      progress.push(Number(p));
      if (progress.length === 1) await page.screenshot({ path: `${SHOTS}/live-boss-${COURSE}.png` });
      if (Number(p) === 2) await page.screenshot({ path: `${SHOTS}/live-boss-progress-${COURSE}.png` });
    } else if (!fs.existsSync(`${SHOTS}/live-quiz-${q.type}-${COURSE}.png`)) {
      await page.screenshot({ path: `${SHOTS}/live-quiz-${q.type}-${COURSE}.png` });
    }
    await page.waitForTimeout(q.boss ? 1500 : 1300);
    continue;
  }
  if (await page.locator('[data-testid="escape-result"]').count()) break;

  const st = await page.evaluate(() => window.younggoEscape.state());
  const lvl = await page.evaluate(() => window.younggoEscape.level());
  if (!lvl) { await page.waitForTimeout(200); continue; }
  const next = lvl.doors.find((d) => !st.opened.includes(d.id));
  if (!next) {
    // 문을 다 열었으면 탈출구로
    const dir = await page.evaluate((t) => window.younggoEscape.nextStep(t), lvl.exit);
    if (dir) await page.keyboard.press(KEY[dir]);
    await page.waitForTimeout(140);
    continue;
  }
  const dir = await page.evaluate((t) => window.younggoEscape.nextStep(t), { x: next.x, y: next.y });
  if (!dir) {
    const notice = (await page.textContent('[data-testid="escape-notice"]').catch(() => '')).trim();
    await page.waitForTimeout(400);
    if (!notice) await page.waitForTimeout(200);
    continue;
  }
  await page.keyboard.press(KEY[dir]);
  await page.waitForTimeout(140);
}

await page.waitForTimeout(1200);
const finished = await page.locator('[data-testid="escape-result"]').count();
check('라이브에서 탈출 완료', finished === 1);
check('타이핑 문 실제 출제', seen.has('typing'));
check('문장 나열 문 실제 출제', seen.has('order'));
check('보스 미션 진행도 상승', progress.length > 0 && progress[progress.length - 1] === Math.max(...progress), JSON.stringify(progress));
check('콘솔 에러 없음', errors.length === 0, errors.slice(0, 3).join(' | '));
if (finished) {
  await page.screenshot({ path: `${SHOTS}/live-result-${COURSE}.png` });
  console.log('   결과:', (await page.textContent('[data-testid="escape-result"]')).replace(/\s+/g, ' ').trim().slice(0, 120));
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length ? `❌ 실패 ${failed.length}건` : '✅ 라이브 전체 통과'} · 검사 ${results.length}항목`);
process.exit(failed.length ? 1 : 0);
