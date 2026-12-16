/**
 * live-escape-wasd-typing.mjs — 라이브 방탈출 타이핑 문제에서 W·A·S·D 글자가 사라지지 않는지 '진짜 키보드'로 확인
 *
 *   node tests/live-escape-wasd-typing.mjs [URL]
 *
 * · 기존 검사는 page.fill() 로 값을 바로 넣어 keydown 가드를 통과해 버려 이 버그를 못 잡았다.
 * · 여기서는 입력창을 실제로 클릭/포커스한 뒤 page.keyboard.type() 으로 한 글자씩 눌러
 *   화면 입력값과 비교한다. (wasd · at · so · friend · 정답 전문)
 * · PC(데스크톱) 4개 코스, 안드로이드 에뮬레이션, 오답 뒤 5초 잠금 후 다시 연 문제까지 확인한다.
 * · 대기실의 '방 코드' 입력창에서도 W·A·S·D 가 들어가는지 함께 본다.
 */
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const URL_BASE = process.argv[2] || 'https://henry88587113-tech.github.io/speak-young-go/';
const SHOTS = process.env.SHOTS || path.resolve('shots-wasd');
fs.mkdirSync(SHOTS, { recursive: true });

const { chromium } = pw;
const KEY = { n: 'ArrowUp', s: 'ArrowDown', e: 'ArrowRight', w: 'ArrowLeft' };
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};
const shotName = (s) => s.replace(/[^\w.-]+/g, '_');

const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--mute-audio'],
});

/** 문 앞까지 걸어가 문제를 연다(잠긴 문에 막히면 다른 문부터 연다). */
async function walkToNextQuizzes(page, answerQuiz) {
  for (let step = 0; step < 400; step += 1) {
    if (await page.locator('[data-testid="escape-quiz"]').count()) return true;
    const dir = await page.evaluate(() => {
      const st = window.younggoEscape.state();
      const lvl = window.younggoEscape.level();
      const doors = lvl.doors.filter((d) => !st.opened.includes(d.id));
      for (const d of doors) {
        const way = window.younggoEscape.nextStep({ x: d.x, y: d.y });
        if (way) return way;
      }
      return null;
    });
    if (!dir) break;
    await page.keyboard.press(KEY[dir]);
    await page.waitForTimeout(120);
  }
  return (await page.locator('[data-testid="escape-quiz"]').count()) > 0;
}

/** 열린 문제를 정답으로 통과시킨다(도중에 나온 타이핑 문은 기록). */
async function answerOpenQuiz(page) {
  const quiz = await page.evaluate(() => window.younggoEscape.state().quiz);
  if (!quiz || quiz.result) return quiz;
  if (quiz.type === 'typing') {
    const input = page.locator('[data-testid="escape-quiz-typing-input"]');
    await input.fill('');
    await page.keyboard.type(String(quiz.answer), { delay: 60 });
    await page.click('[data-testid="escape-quiz-submit"]');
  } else if (quiz.type === 'order') {
    const want = String(quiz.answer).replace(/[.,!?;:]/g, '').split(/\s+/).filter(Boolean);
    for (const word of want) {
      const chips = page.locator('[data-testid="escape-quiz-order-chip"]');
      const n = await chips.count();
      for (let i = 0; i < n; i += 1) {
        const text = (await chips.nth(i).textContent()).trim().replace(/[.,!?;:]/g, '');
        if (text === word) { await chips.nth(i).click(); break; }
      }
    }
    await page.click('[data-testid="escape-quiz-submit"]');
  } else {
    const opts = page.locator('[data-testid="escape-quiz-option"]');
    const texts = await opts.allTextContents();
    const i = texts.findIndex((t) => t.replace(/\s+/g, ' ').trim() === String(quiz.answer).replace(/\s+/g, ' ').trim());
    if (i >= 0) await opts.nth(i).click({ timeout: 4000 }).catch(() => {});
  }
  await page.waitForTimeout(900);
  return quiz;
}

/** 시작 → 타이핑 문이 열릴 때까지(다른 문은 풀어 가며) 걷는다. */
async function openTypingDoor(page, course, label) {
  await page.goto(`${URL_BASE}#/escape`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="escape-page"]', { timeout: 60000 });
  await page.click(`[data-testid="escape-course-${course}"]`).catch(() => {});
  await page.waitForTimeout(250);
  await page.click('[data-testid="escape-start"]');
  await page.waitForSelector('[data-testid="escape-play"]', { timeout: 30000 });
  await page.waitForTimeout(1000);

  for (let round = 0; round < 12; round += 1) {
    if (!(await walkToNextQuizzes(page))) break;
    const quiz = await page.evaluate(() => window.younggoEscape.state().quiz);
    if (quiz?.result) { await page.waitForTimeout(1600); continue; }
    if (quiz?.type === 'typing') {
      check(`${label} 타이핑 문제 열림`, true, `${quiz.id} · 정답 "${quiz.answer}"`);
      return quiz;
    }
    await answerOpenQuiz(page);
  }
  check(`${label} 타이핑 문제 열림`, false, '타이핑 문을 만나지 못함');
  return null;
}

async function typeSamples(page, label) {
  const input = page.locator('[data-testid="escape-quiz-typing-input"]');
  for (const text of ['wasd', 'at', 'so', 'friend', 'sad was', 'a s d w']) {
    await input.fill('');
    await page.keyboard.type(text, { delay: 110 });
    await page.waitForTimeout(80);
    const val = await input.inputValue();
    check(`${label} "${text}"`, val === text, `입력값="${val}"`);
    if (val !== text) await page.screenshot({ path: `${SHOTS}/${shotName(`${label}-${text}`)}.png` });
  }
}

/* ── 1) PC 데스크톱 · 4개 코스 ── */
for (const course of ['초등', '중등', '고등', '수능']) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 1000 }, locale: 'ko-KR' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/ERR_FAILED|ERR_BLOCKED|firestore|identitytoolkit|net::|Failed to load resource/i.test(t)) return;
    errors.push(t);
  });
  const quiz = await openTypingDoor(page, course, `PC·${course}`);
  if (quiz) {
    await typeSamples(page, `PC·${course}`);
    const input = page.locator('[data-testid="escape-quiz-typing-input"]');
    await input.fill('');
    await page.keyboard.type(String(quiz.answer), { delay: 90 });
    check(`PC·${course} 정답 키보드 입력`, (await input.inputValue()) === String(quiz.answer), `"${await input.inputValue()}"`);
    const before = await page.evaluate(() => window.younggoEscape.state().doors);
    await page.click('[data-testid="escape-quiz-submit"]');
    await page.waitForTimeout(900);
    const after = await page.evaluate(() => window.younggoEscape.state().doors);
    check(`PC·${course} 정답으로 문 열림`, after > before, `문 ${before} → ${after}`);
    await page.screenshot({ path: `${SHOTS}/pc-${shotName(course)}.png` });
  }
  check(`PC·${course} 콘솔 오류 0건`, errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
}

/* ── 2) 안드로이드 에뮬레이션 ── */
{
  const ctx = await browser.newContext({
    viewport: { width: 412, height: 915 }, locale: 'ko-KR', isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  });
  const page = await ctx.newPage();
  const quiz = await openTypingDoor(page, '중등', '안드로이드');
  if (quiz) {
    await typeSamples(page, '안드로이드');
    const input = page.locator('[data-testid="escape-quiz-typing-input"]');
    await input.fill('');
    await page.keyboard.type(String(quiz.answer), { delay: 90 });
    check('안드로이드 정답 키보드 입력', (await input.inputValue()) === String(quiz.answer), `"${await input.inputValue()}"`);
    await page.screenshot({ path: `${SHOTS}/android.png` });
  }
  await ctx.close();
}

/* ── 3) 오답 → 5초 잠금 → 다시 연 문제에서도 타이핑 ── */
{
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 1000 }, locale: 'ko-KR' });
  const page = await ctx.newPage();
  const quiz = await openTypingDoor(page, '중등', '재도전');
  if (quiz) {
    const input = page.locator('[data-testid="escape-quiz-typing-input"]');
    await input.fill('');
    await page.keyboard.type('zzz-wrong', { delay: 60 });
    await page.click('[data-testid="escape-quiz-submit"]');
    await page.waitForTimeout(4200);
    let guard = 0;
    while (guard++ < 80 && !(await page.locator('[data-testid="escape-quiz-typing-input"]').count())) {
      const dir = await page.evaluate(() => {
        const st = window.younggoEscape.state();
        const lvl = window.younggoEscape.level();
        for (const d of lvl.doors.filter((x) => !st.opened.includes(x.id))) {
          const way = window.younggoEscape.nextStep({ x: d.x, y: d.y });
          if (way) return way;
        }
        return null;
      });
      if (!dir) break;
      await page.keyboard.press(KEY[dir]);
      await page.waitForTimeout(150);
    }
    if (await page.locator('[data-testid="escape-quiz-typing-input"]').count()) {
      await typeSamples(page, '재도전');
    } else {
      check('잠금 뒤 문제 다시 열림', false, '입력창이 다시 나타나지 않음');
    }
    await page.screenshot({ path: `${SHOTS}/retry.png` });
  }
  await ctx.close();
}

/* ── 4) 대기실 방 코드 입력창 ── */
{
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 1000 }, locale: 'ko-KR' });
  const page = await ctx.newPage();
  await page.goto(`${URL_BASE}#/escape`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="escape-page"]', { timeout: 60000 });
  await page.locator('details summary').first().click();
  const codeInput = page.locator('[data-testid="escape-join-code"]');
  await codeInput.waitFor({ state: 'visible', timeout: 10000 });
  await codeInput.click();
  await page.keyboard.type('wasd', { delay: 120 });
  const val = await codeInput.inputValue();
  check('대기실 방 코드에 "wasd"', val.toUpperCase() === 'WASD', `입력값="${val}"`);
  await page.screenshot({ path: `${SHOTS}/lobby-code.png` });
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n요약: ${failed.length} FAIL / ${results.length} 검사`);
if (failed.length) process.exitCode = 1;
