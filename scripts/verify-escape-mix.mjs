// 방탈출 미션 배치(객관식·타이핑·나열 1:1:1 + 보스) 실플레이 검증
// 실행: BASE=http://127.0.0.1:8248 node scripts/verify-escape-mix.mjs
import { chromium } from 'playwright';

const BASE = (process.env.BASE || 'http://127.0.0.1:8248').replace(/\/$/, '');
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
};

const browser = await chromium.launch({ args: ['--no-sandbox'] });

async function openGame(label) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/favicon|Failed to load resource|403|permission|net::ERR/i.test(m.text())) errors.push(m.text());
  });
  await page.goto(`${BASE}/#/escape`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await page.locator('button', { hasText: new RegExp(label) }).first().click();
  await page.waitForTimeout(400);
  await page.locator('button', { hasText: /혼자 테스트 시작하기/ }).first().click();
  await page.waitForTimeout(2500);
  return { ctx, page, errors };
}

const mk = (page) => {
  const state = () => page.evaluate(() => window.younggoEscape.state());
  const doors = () => page.evaluate(() => window.younggoEscape.level().doors.map((d) => d.id));
  const deckTypes = () => page.evaluate(() => window.younggoEscape.deckTypes());

  async function walkTo(doorId, max = 900) {
    for (let step = 0; step < max; step += 1) {
      const s = await state();
      if (s.quiz) return true;
      const dir = await page.evaluate((id) => {
        const api = window.younggoEscape;
        const door = api.level().doors.find((d) => d.id === id);
        return door ? api.nextStep(door) : null;
      }, doorId);
      if (!dir) return false;
      await page.evaluate((d) => window.younggoEscape.move(d), dir);
      await page.waitForTimeout(35);
    }
    return !!(await state()).quiz;
  }

  async function answer(q) {
    if (q.type === 'typing') {
      await page.fill('[data-testid="escape-quiz-typing-input"]', q.answer);
      const submit = page.locator('[data-testid="escape-quiz-submit"]');
      if (await submit.isEnabled().catch(() => false)) await submit.click({ timeout: 4000 }).catch(() => {});
    } else if (q.type === 'order') {
      const words = String(q.answer).split(' ').map((w) => w.replace(/[.,!?;:]/g, '').toLowerCase()).filter(Boolean);
      for (const w of words) {
        const idx = await page.evaluate((word) => {
          const chips = [...document.querySelectorAll('[data-testid="escape-quiz-order-chip"]')];
          return chips.findIndex((c) => (c.innerText || '').toLowerCase().replace(/[.,!?;:]/g, '').trim() === word);
        }, w);
        if (idx >= 0) {
          await page.locator('[data-testid="escape-quiz-order-chip"]').nth(idx).click({ timeout: 4000 }).catch(() => {});
          await page.waitForTimeout(150);
        }
      }
      const submit = page.locator('[data-testid="escape-quiz-submit"]');
      if (await submit.isEnabled().catch(() => false)) await submit.click({ timeout: 4000 }).catch(() => {});
    } else {
      const idx = await page.evaluate((ans) => {
        const opts = [...document.querySelectorAll('[data-testid="escape-quiz-option"]')];
        const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
        return opts.findIndex((o) => norm(o.innerText).includes(norm(ans)));
      }, q.answer);
      if (idx < 0) return false;
      await page.locator('[data-testid="escape-quiz-option"]').nth(idx).click({ timeout: 4000 }).catch(() => {});
    }
    await page.waitForTimeout(2000);
    return true;
  }

  /** 문 하나를 열어 정답까지 처리한다(보스는 연속 미션 전부). */
  async function clearDoor(id, maxWalk = 900) {
    if (!(await walkTo(id, maxWalk))) return null;
    let q = (await state()).quiz;
    if (!q) return null;
    const before = (await state()).correct;
    let guard = 0;
    while (q && guard < 16) {
      guard += 1;
      if (q.result === 'correct') { await page.waitForTimeout(2000); q = (await state()).quiz; continue; }
      if (q.result === 'wrong') break;
      const ok = await answer(q);
      if (!ok) break;
      q = (await state()).quiz;
    }
    await page.waitForTimeout(800);
    const end = await state();
    return { ok: end.correct > before, before, after: end.correct, opened: end.opened.includes(id) };
  }

  return { state, doors, deckTypes, walkTo, clearDoor };
};

/* ── 고등(7문): 일반 6문이 객관식·타이핑·나열 3:3:3 → 2:2:2 ── */
const high = await openGame('고등');
const H = mk(high.page);
check('고등 방탈출 시작', await high.page.evaluate(() => !!(window.younggoEscape && window.younggoEscape.level())));
const deck = await H.deckTypes();
const normal = deck.slice(0, -1);
const bossSlot = deck[deck.length - 1];
const count = (t) => normal.filter((x) => x === t).length;
check('일반 문에 객관식·타이핑·나열 모두 포함', ['choice', 'typing', 'order'].every((t) => count(t) > 0),
  `choice ${count('choice')} · typing ${count('typing')} · order ${count('order')} (일반 ${normal.length}문)`);
check('일반 문 3종 개수 차이 1 이하', Math.max(count('choice'), count('typing'), count('order')) - Math.min(count('choice'), count('typing'), count('order')) <= 1,
  JSON.stringify({ choice: count('choice'), typing: count('typing'), order: count('order') }));
check('마지막 문은 보스 미션', !!bossSlot && bossSlot.type === 'boss', JSON.stringify(bossSlot));

const doors = await H.doors();
for (const kind of ['choice', 'typing', 'order']) {
  const idx = deck.findIndex((x) => x === kind);
  const id = doors[idx];
  const r = await H.clearDoor(id, 1200);
  check(`실플레이 — ${kind} 문 정답 처리`, !!r?.ok, r ? `정답 ${r.before}→${r.after} · 문 열림 ${r.opened}` : `문 ${id} 에 닿지 못했습니다`);
}

/* ── 초등(3문: 객관식·타이핑·보스) — 앞 문을 먼저 열어야 보스 문에 닿는다 ── */
const elem = await openGame('초등');
const E = mk(elem.page);
check('초등 방탈출 시작(보스 확인용)', await elem.page.evaluate(() => !!(window.younggoEscape && window.younggoEscape.level())));
const deck2 = await E.deckTypes();
check('초등 3문 구성 = 객관식·타이핑·보스',
  deck2.length === 3 && deck2[0] === 'choice' && deck2[1] === 'typing' && deck2[2]?.type === 'boss',
  JSON.stringify(deck2.map((x) => (x && x.type ? x.type : x))));
const doors2 = await E.doors();
for (const id of doors2.slice(0, -1)) await E.clearDoor(id, 1500);
const bossDoor = doors2[doors2.length - 1];
const boss = await E.clearDoor(bossDoor, 2500);
check('실플레이 — 보스 문(연속 미션) 정답 처리', !!boss?.ok, boss ? `정답 ${boss.before}→${boss.after} · 문 열림 ${boss.opened}` : '보스 문에 닿지 못했습니다');

check('콘솔 에러 0건(고등)', high.errors.length === 0, high.errors.slice(0, 3).join(' | '));
check('콘솔 에러 0건(초등)', elem.errors.length === 0, elem.errors.slice(0, 3).join(' | '));

await elem.page.screenshot({ path: '/workspace/speak-young-go/captures-task28/escape-mix.png' });
await high.ctx.close();
await elem.ctx.close();
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n=== ${results.length - failed.length}/${results.length} PASS`);
if (failed.length) process.exitCode = 1;
