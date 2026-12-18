// verify-ui-1218.mjs — 2026-12-18 영고 UI·문구·게임 수정 전수 검증 (로컬 빌드 / 라이브 공용)
// 사용: BASE=http://127.0.0.1:8232 node scripts/verify-ui-1218.mjs [outDir]
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = (process.env.BASE || 'http://127.0.0.1:8232').replace(/\/$/, '');
const OUT = process.argv[2] || '/workspace/work/syg-work/captures-verify-1218';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { base: BASE, checks: [], failures: [] };
const check = (name, ok, detail = '') => {
  report.checks.push({ name, ok: !!ok, detail: String(detail || '') });
  if (!ok) report.failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
};

const browser = await pw.chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const errors = [];
async function newPage(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); });
  return { ctx, page };
}

/* ───────── 1) #/study ───────── */
{
  const { ctx, page } = await newPage(1280, 900);
  await page.goto(`${BASE}/#/study`, { waitUntil: 'domcontentloaded' });
  await sleep(1800);
  await page.waitForFunction(() => { const v = document.querySelector('video'); return v && v.readyState >= 1 && Number.isFinite(v.duration) && v.duration > 0; }, { timeout: 15000 }).catch(() => {});
  const st = await page.evaluate(() => {
    const body = document.body.innerText;
    const desc = [...document.querySelectorAll('p')].find((p) => /실제 수업이 어떻게 흘러가는지/.test(p.innerText || ''));
    const hero = [...document.querySelectorAll('p')].find((p) => /영고 학습게임으로 매일/.test(p.innerText || ''));
    const v = document.querySelector('video');
    return {
      has3: /3분으로 확인하세요/.test(body), has1: /1분 영상으로 확인하세요/.test(body),
      descWb: desc ? getComputedStyle(desc).wordBreak : null,
      heroWb: hero ? getComputedStyle(hero).wordBreak : null,
      dur: v ? v.duration : null,
    };
  });
  check('#/study "3분" 문구 제거 · "1분 영상" 표시', !st.has3 && st.has1, JSON.stringify({ has3: st.has3, has1: st.has1 }));
  check('#/study word-break keep-all', st.descWb === 'keep-all' && st.heroWb === 'keep-all', JSON.stringify(st));
  check('#/study 영상 길이 50~60초', st.dur > 50 && st.dur < 60, String(st.dur));
  // EN 문구는 번역 표에서 직접 확인(언어 저장 키에 의존하지 않음)
  const studyMsgs = (await import('../src/lib/i18n-messages/study.js')).default;
  const enDesc = studyMsgs['study.videoDesc'][1];
  check('#/study EN 3 minutes 제거', !/3 minutes/i.test(enDesc) && /1-minute video/i.test(enDesc), enDesc);
  await ctx.close();
}

/* ───────── 2) #/escape ───────── */
{
  const { ctx, page } = await newPage(1280, 900);
  await page.goto(`${BASE}/#/escape`, { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  try { await page.waitForSelector('[data-testid="escape-start"]', { timeout: 12000 }); } catch (e) { await sleep(500); }
  await sleep(300);
  const setup = await page.evaluate(() => {
    const body = document.body.innerText;
    const tag = [...document.querySelectorAll('p')].find((p) => (p.innerText || '').length < 40 && /방탈출|MAZE/.test(p.innerText || ''));
    const hint = [...document.querySelectorAll('p')].find((p) => /PC는 방향키/.test(p.innerText || ''));
    return {
      fisher: /Fisher|반복 없음/.test(body),
      tag: tag ? tag.innerText.trim() : null,
      random: body.includes('랜덤 출제 · 중복 없음'),
      tagKoOnly: body.includes('MAZE ESCAPE') === false,
      hintWb: hint ? getComputedStyle(hint).wordBreak : null,
      hasNewPhrase: body.includes('랜덤 출제') && body.includes('중복 없음'),
    };
  });
  check('#/escape Fisher-Yates/반복 없음 제거', !setup.fisher && setup.hasNewPhrase, JSON.stringify(setup));
  check('#/escape KO 태그 한국어', setup.tagKoOnly && /영어 미로 방탈출/.test(setup.tag || ''), setup.tag);

  // 시작 직후 키보드 — 동쪽이 열린 미로가 나올 때까지 새 판을 시작해 즉시 ArrowRight 확인
  let keyOk = false; let keyDetail = ''; let hintWb = null;
  for (let attempt = 0; attempt < 8 && !keyOk; attempt += 1) {
    await page.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
    await sleep(200);
    await page.evaluate(() => { try { localStorage.removeItem('younggo_escape_solo_v1'); } catch (e) {} });
    await page.goto(`${BASE}/#/escape`, { waitUntil: 'domcontentloaded' });
    await sleep(400);
    await page.click('[data-testid="escape-course-초등"]').catch(() => {});
    await page.click('[data-testid="escape-start"]');
    if (attempt === 0) {
      await sleep(150);
      hintWb = await page.evaluate(() => {
        const hint = [...document.querySelectorAll('p')].find((p) => /PC는 방향키/.test(p.innerText || ''));
        return hint ? getComputedStyle(hint).wordBreak : null;
      });
    }
    await sleep(40);
    const pre = await page.evaluate(() => {
      const l = window.younggoEscape?.level?.();
      const s = window.younggoEscape?.state?.();
      const c = l ? l.cells[l.start.y * l.cols + l.start.x] : null;
      const a = document.activeElement;
      return { eOpen: c ? c.e === false : false, pos: s?.pos, active: a ? `${a.tagName}${a.getAttribute('data-testid') ? ':' + a.getAttribute('data-testid') : ''}` : '' };
    });
    if (!pre.eOpen) continue;
    await page.keyboard.press('ArrowRight');
    await sleep(130);
    const post = await page.evaluate(() => window.younggoEscape?.state?.().pos);
    keyOk = post && post.x === 1 && post.y === 0;
    keyDetail = JSON.stringify({ pre, post });
    if (keyOk) {
      await page.keyboard.press('KeyD');
      await sleep(120);
      const postD = await page.evaluate(() => window.younggoEscape?.state?.().pos);
      keyDetail += ` postD=${JSON.stringify(postD)}`;
    }
  }
  check('#/escape 시작 직후 키보드 ArrowRight 동작', keyOk, keyDetail);
  check('#/escape 조작 안내 keep-all', hintWb === 'keep-all', String(hintWb));

  // 보기 정답 초록 테두리 — 여러 시드에서 오답 클릭 후 초록 테두리 보기 == 정답 텍스트
  let hlOk = true; const hlDetails = [];
  for (const [course, seed] of [['초등', 196], ['중등', 148], ['초등', 7], ['중등', 31]]) {
    await page.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
    await sleep(250);
    await page.evaluate(({ course, seed }) => {
      localStorage.setItem('younggo_escape_solo_v1', JSON.stringify({ course, seed, start_ms: Date.now(), px: 0, py: 0, open: [], doors: 0, correct: 0, wrong: 0, escaped_ms: null, deck: [], at: Date.now() }));
      try { localStorage.removeItem('younggo_escape_history_v1'); } catch (e) {}
    }, { course, seed });
    await page.goto(`${BASE}/#/escape`, { waitUntil: 'domcontentloaded' });
    await sleep(900);
    let quiz = null;
    for (let i = 0; i < 250; i += 1) {
      const st = await page.evaluate(() => {
        const s = window.younggoEscape?.state?.(); const l = window.younggoEscape?.level?.();
        if (!s || !l) return { none: true };
        if (s.quiz) return { quiz: s.quiz };
        const door = l.doors.find((d) => !s.opened.includes(d.id));
        return { dir: window.younggoEscape.nextStep({ x: door.x, y: door.y }) };
      });
      if (st.quiz) { quiz = st.quiz; break; }
      if (st.dir) await page.evaluate((d) => window.younggoEscape.move(d), st.dir);
      await sleep(100);
    }
    if (!quiz || quiz.type !== 'choice') { hlDetails.push({ course, seed, skip: quiz?.type || 'none' }); continue; }
    const domOpts = await page.evaluate(() => [...document.querySelectorAll('[data-testid="escape-quiz-option"]')]);
    const labels = await page.evaluate(() => [...document.querySelectorAll('[data-testid="escape-quiz-option"]')].map((b) => b.innerText.trim()));
    const wrongIdx = labels.findIndex((t) => t !== String(quiz.answer));
    await page.locator('[data-testid="escape-quiz-option"]').nth(wrongIdx).click();
    await sleep(220);
    const after = await page.evaluate(() => [...document.querySelectorAll('[data-testid="escape-quiz-option"]')].map((b) => ({
      text: b.innerText.trim(), green: b.className.includes('border-secondary'), red: b.className.includes('border-rose-300'), isAnswer: b.getAttribute('data-is-answer'),
    })));
    const green = after.filter((o) => o.green);
    const ok = green.length === 1 && green[0].text === String(quiz.answer) && green[0].isAnswer === 'true';
    if (!ok) hlOk = false;
    hlDetails.push({ course, seed, answer: quiz.answer, labels, wrongIdx, green: green.map((g) => g.text), ok });
  }
  check('#/escape 정답 초록 테두리 = 정답 보기(셔플 후)', hlOk, JSON.stringify(hlDetails));
  await ctx.close();
}

/* ───────── 3) #/games + 공통 레이아웃 ───────── */
for (const [w, h] of [[1280, 900], [375, 780]]) {
  const { ctx, page } = await newPage(w, h);
  await page.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  const g = await page.evaluate(() => {
    const dupSword = /⚔️\s*NEW\s*⚔️/.test(document.body.innerText.replace(/\s+/g, ' '));
    const root = document.querySelector('main > div');
    const first = [...document.querySelectorAll('main button')].find((b) => /이미지 단어 맞추기/.test(b.innerText || ''));
    return { dupSword, rootWb: root ? getComputedStyle(root).wordBreak : null, firstFound: !!first, bodyWb: getComputedStyle(document.body).wordBreak };
  });
  check(`#/games ⚔️ 이모지 중복 제거 @${w}`, !g.dupSword);
  check(`#/games keep-all @${w}`, g.rootWb === 'keep-all', String(g.rootWb));

  const card = page.locator('main button').filter({ hasText: '이미지 단어 맞추기' }).first();
  await card.click();
  await sleep(900);
  const afterClick = await page.evaluate(() => {
    const d = document.querySelector('[data-testid="hub-detail"]');
    const r = d?.getBoundingClientRect();
    return { top: r ? Math.round(r.top) : null, scrollY: Math.round(window.scrollY), text: d ? d.innerText.slice(0, 30) : null };
  });
  check(`#/games 카드 클릭 → 모드 선택 상단으로 스크롤 @${w}`, afterClick.top != null && afterClick.top >= 50 && afterClick.top <= 160, JSON.stringify(afterClick));
  await page.locator('main button').filter({ hasText: '일반 학습' }).first().click();
  await sleep(900);
  const diff = await page.evaluate(() => {
    const demo = document.querySelector('[aria-label="데모 도구 열기"]')?.getBoundingClientRect();
    const btns = [...document.querySelectorAll('main button')].filter((b) => /초급|중급|고급/.test(b.innerText || ''));
    const hitArea = (a, b) => a && b ? Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : 0;
    let overlap = 0;
    for (const b of btns) overlap = Math.max(overlap, hitArea(b.getBoundingClientRect(), demo));
    // 실제 글자(텍스트 노드)가 버튼에 가려지는지 — 카드 여백은 제외
    let textHits = [];
    if (demo) {
      const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
      let n; while ((n = walker.nextNode())) {
        const t = (n.textContent || '').trim(); if (!t) continue;
        const p = n.parentElement; if (!p) continue;
        const r = document.createRange(); r.selectNodeContents(n);
        for (const rr of r.getClientRects()) if (hitArea(rr, demo) > 2) { textHits.push(t.slice(0, 20)); break; }
      }
    }
    const d = document.querySelector('[data-testid="hub-detail"]')?.getBoundingClientRect();
    return { boxOverlap: Math.round(overlap), textHits, demo: demo ? { x: Math.round(demo.x), y: Math.round(demo.y), w: Math.round(demo.width), h: Math.round(demo.height) } : null, top: d ? Math.round(d.top) : null };
  });
  check(`#/games 난이도 카드 글자 · 설치 버튼 비겹침 @${w}`, diff.textHits.length === 0, JSON.stringify(diff));
  await page.screenshot({ path: `${OUT}/games-diff-${w}.png` });

  // 우하단 버튼 / 고정 div
  const floats = await page.evaluate(() => {
    const ring = document.querySelector('.ahw-ring');
    const fab = document.querySelector('#ahw-fab')?.getBoundingClientRect();
    const bug = document.querySelector('#bmn-bug-btn')?.getBoundingClientRect();
    const vw = innerWidth;
    const fixed = [...document.querySelectorAll('body *')].filter((el) => getComputedStyle(el).position === 'fixed');
    const bigFixed = fixed.filter((el) => el.tagName === 'DIV' && !(el.innerText || '').trim() && el.getBoundingClientRect().width > 200).map((el) => {
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      return { tag: el.tagName, cls: String(el.className).slice(0, 50), w: Math.round(r.width), pe: cs.pointerEvents, bottom: Math.round(r.bottom), right: Math.round(r.right), vw };
    });
    return { hasRing: !!ring, fab: fab ? { x: Math.round(fab.x), y: Math.round(fab.y), w: Math.round(fab.width), h: Math.round(fab.height) } : null, bug: bug ? { x: Math.round(bug.x), y: Math.round(bug.y), w: Math.round(bug.width), h: Math.round(bug.height) } : null, bigFixed, overflowX: document.documentElement.scrollWidth - vw, demoW: Math.round(document.querySelector('[aria-label="데모 도구 열기"]')?.getBoundingClientRect().width || 0) };
  });
  const hit = (a, b) => a && b ? Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)) : 0;
  check(`우하단 AI 링 제거 · 🐛 버튼 비겹침 @${w}`, !floats.hasRing && hit(floats.fab, floats.bug) === 0, JSON.stringify({ hasRing: floats.hasRing, fab: floats.fab, bug: floats.bug }));
  const bigOk = floats.bigFixed.every((x) => x.pe === 'none' || x.w <= floats.vw);
  check(`하단 고정 빈 div 폭/터치 정리 @${w}`, bigOk && floats.bigFixed.length <= 1, JSON.stringify(floats.bigFixed));
  check(`가로 넘침 없음 @${w}`, floats.overflowX <= 0, `overflowX=${floats.overflowX}`);
  check(`설치 데모 버튼 아이콘형(≤40px) @${w}`, floats.demoW <= 40, `w=${floats.demoW}`);
  await ctx.close();
}

/* ───────── 4) #/battle ───────── */
{
  const { ctx, page } = await newPage(1280, 900);
  await page.goto(`${BASE}/#/battle`, { waitUntil: 'domcontentloaded' });
  await sleep(1400);
  try { await page.waitForSelector('[data-testid="battle-open-code"]', { timeout: 12000 }); } catch (e) { await sleep(1500); }
  const b = await page.evaluate(() => {
    const body = document.body.innerText;
    const badge = [...document.querySelectorAll('p')].find((p) => /챔피언십|CHAMPIONSHIP/.test(p.innerText || ''));
    const sub = [...document.querySelectorAll('p')].find((p) => /실시간으로 흐릅니다/.test(p.innerText || ''));
    const inp = document.querySelector('[data-testid="battle-open-code"]');
    const ph = inp ? getComputedStyle(inp, '::placeholder') : null;
    return {
      hasEngBadge: /YOUNGGO CHAMPIONSHIP/.test(body), badge: badge?.innerText.trim(),
      subWb: sub ? getComputedStyle(sub).wordBreak : null,
      phLs: ph ? ph.letterSpacing : null, inputLs: inp ? getComputedStyle(inp).letterSpacing : null,
    };
  });
  check('#/battle KO 배지 한국어(영고 챔피언십)', !b.hasEngBadge && b.badge === '영고 챔피언십', JSON.stringify(b));
  check('#/battle 흐릅니다 keep-all', b.subWb === 'keep-all', String(b.subWb));
  check('#/battle placeholder 자간 정상', b.phLs === 'normal' && b.inputLs === 'normal', JSON.stringify({ phLs: b.phLs, inputLs: b.inputLs }));
  await page.screenshot({ path: `${OUT}/battle-1280.png` });
  await ctx.close();
}

/* ───────── 5) 스펠링 ───────── */
{
  const { ctx, page } = await newPage(1280, 900);
  await page.goto(`${BASE}/#/game/spelling?level=beginner&mode=study`, { waitUntil: 'domcontentloaded' });
  await sleep(2200);
  const startBtn = page.locator('button', { hasText: /시작|도전|연습|바로/ });
  if (await startBtn.count()) { await startBtn.first().click().catch(() => {}); await sleep(800); }
  let done = false; let res = null;
  for (let attempt = 0; attempt < 3 && !done; attempt += 1) {
    const remaining = page.locator('.gchip').filter({ hasNot: page.locator('xpath=ancestor::*[@data-testid="spelling-assembled"]') });
    const n = await remaining.count();
    for (let i = 0; i < n; i += 1) { await remaining.first().click(); await sleep(25); }
    const snap = await page.evaluate(() => {
      const fb = document.querySelector('[data-testid="game-feedback"]')?.innerText || '';
      const chips = [...document.querySelectorAll('[data-testid="spelling-assembled"] .gchip')].map((b) => {
        const r = b.getBoundingClientRect(); const cs = getComputedStyle(b);
        return { text: b.innerText.trim(), w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundColor, border: cs.borderColor, cls: b.className };
      });
      return { fb: fb.replace(/\s+/g, ' ').slice(0, 40), chips };
    });
    if (/정답:/.test(snap.fb)) {
      done = true;
      // hover over first wrong chip → border must stay danger (not green accent)
      const before = snap.chips.map((c) => c.border);
      await page.locator('[data-testid="spelling-assembled"] .gchip').first().hover();
      await sleep(220);
      const afterHover = await page.evaluate(() => [...document.querySelectorAll('[data-testid="spelling-assembled"] .gchip')].map((b) => getComputedStyle(b).borderColor));
      res = { snap, before, afterHover };
    } else {
      await sleep(1100); // move to next question
    }
  }
  const sizesOk = res && res.snap.chips.length > 0 && res.snap.chips.every((c) => c.w >= 40 && c.h >= 40);
  check('스펠링 오답 타일 축소 없음', sizesOk, JSON.stringify(res?.snap.chips || []));
  const greenOverRed = res ? res.afterHover.some((c, i) => { const m = c.match(/\d+/g)?.map(Number) || []; const red = m[0] > 200 && m[1] < 120; const rs = res.before[i].match(/\d+/g)?.map(Number) || []; const green = m[1] > 150 && m[0] < 80; return green; }) : true;
  check('스펠링 오답 타일 hover 시 초록 테두리 덮임 없음', res && res.afterHover.every((c) => { const m = c.match(/\d+/g)?.map(Number) || []; return m[0] > 180 && m[1] < 140; }), JSON.stringify({ before: res?.before, after: res?.afterHover }));
  await page.screenshot({ path: `${OUT}/spelling-wrong-1280.png` });
  await ctx.close();
}

/* ───────── 6) 카드 뒤집기 ───────── */
for (const [w, h, expectCols] of [[1280, 900, 4], [375, 780, 3]]) {
  const { ctx, page } = await newPage(w, h);
  await page.goto(`${BASE}/#/game/card-flip?level=beginner&mode=study`, { waitUntil: 'domcontentloaded' });
  await sleep(2200);
  const startBtn = page.locator('button', { hasText: /시작|도전|연습|바로/ });
  if (await startBtn.count()) { await startBtn.first().click().catch(() => {}); await sleep(800); }
  const grid = await page.evaluate(() => {
    const g = document.querySelector('.cardflip-grid');
    const cards = g ? [...g.children] : [];
    const lefts = [...new Set(cards.map((c) => Math.round(c.getBoundingClientRect().left)))].length;
    const tops = [...new Set(cards.map((c) => Math.round(c.getBoundingClientRect().top)))].length;
    return { count: cards.length, cols: lefts, rows: tops, overflowX: document.documentElement.scrollWidth - innerWidth };
  });
  check(`카드뒤집기 12장 ${expectCols}열 @${w}`, grid.count === 12 && grid.cols === expectCols && grid.overflowX <= 0, JSON.stringify(grid));
  // trigger a wrong pair: click two cards until wrong feedback appears
  let wrong = null;
  for (let t = 0; t < 3 && !wrong; t += 1) {
    const cards = page.locator('.cardflip-grid > button');
    const a = t * 2; const b = t * 2 + 1;
    await cards.nth(a).click(); await sleep(120); await cards.nth(b).click(); await sleep(250);
    const fb = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="game-feedback"]');
      if (!el) return null;
      return { text: el.innerText.replace(/\s+/g, ' ').trim(), svgs: el.querySelectorAll('svg').length, hasXEmoji: el.innerText.includes('❌'), hasCheckEmoji: el.innerText.includes('✅') };
    });
    if (fb && /틀렸어요|다시 찾아보세요/.test(fb.text)) wrong = fb;
    else await sleep(900);
  }
  check(`카드뒤집기 오답 배너 아이콘 중복 없음 @${w}`, !!wrong && wrong.svgs === 1 && !wrong.hasXEmoji, JSON.stringify(wrong));
  await page.screenshot({ path: `${OUT}/cardflip-${w}.png` });
  await ctx.close();
}

/* ───────── 7) 단어매칭 카운터 ───────── */
{
  const { ctx, page } = await newPage(1280, 900);
  await page.goto(`${BASE}/#/game/vocab-match?level=beginner&mode=study`, { waitUntil: 'domcontentloaded' });
  await sleep(2200);
  const startBtn = page.locator('button', { hasText: /시작|도전|연습|바로/ });
  if (await startBtn.count()) { await startBtn.first().click().catch(() => {}); await sleep(800); }
  const before = await page.evaluate(() => document.querySelector('[data-testid="game-stats"]')?.innerText.replace(/\s+/g, ' ').trim());
  await page.locator('[data-testid="vocabmatch-option-0"]').click();
  await sleep(120);
  const after = await page.evaluate(() => document.querySelector('[data-testid="game-stats"]')?.innerText.replace(/\s+/g, ' ').trim());
  const nums = (after || '').match(/\d+/g) || [];
  check('단어매칭 1문제 직후 카운터 즉시 갱신', before && after && after !== before && !(nums[0] === '0' && nums[1] === '0'), JSON.stringify({ before, after }));
  await page.screenshot({ path: `${OUT}/vocabmatch-1280.png` });
  await ctx.close();
}

/* ───────── 8) 유의어찾기 밑줄 ───────── */
{
  const { ctx, page } = await newPage(1280, 900);
  await page.goto(`${BASE}/#/game/synonym-hunt?level=beginner&mode=study`, { waitUntil: 'domcontentloaded' });
  await sleep(2200);
  const startBtn = page.locator('button', { hasText: /시작|도전|연습|바로/ });
  if (await startBtn.count()) { await startBtn.first().click().catch(() => {}); await sleep(800); }
  const s = await page.evaluate(() => {
    const p = document.querySelector('[data-testid="synonym-prompt"]');
    const u = p?.querySelector('u');
    return { text: p?.innerText, hasU: !!u, deco: u ? getComputedStyle(u).textDecorationLine : null };
  });
  check('유의어찾기 문제 단어 밑줄', s.hasU && /underline/.test(s.deco || ''), JSON.stringify(s));
  await page.screenshot({ path: `${OUT}/synonym-1280.png` });
  await ctx.close();
}

/* ───────── 9) 오답노트 빈 상태 ───────── */
{
  const { ctx, page } = await newPage(1280, 900);
  await page.goto(`${BASE}/#/wrong-notebook`, { waitUntil: 'domcontentloaded' });
  await sleep(900);
  await page.evaluate(() => { try { localStorage.removeItem('yg_wrong_notebook_v1'); localStorage.removeItem('yg_quiz_totals_v1'); } catch (e) {} });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(1200);
  const w = await page.evaluate(() => {
    const label = document.querySelector('.gsh-progress-label')?.innerText.replace(/\s+/g, ' ').trim();
    const fill = document.querySelector('.gsh-progress-fill');
    const notice = document.querySelector('[data-testid="wrong-empty-guest-notice"]');
    return { label, fillW: fill ? fill.style.width : null, ariaNow: document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow'), notice: notice ? notice.innerText.trim() : null };
  });
  check('오답노트 0개 → 0% · 0 / 0 (100%/1/1 아님)', w.fillW === '0%' && /0\s*\/\s*0/.test(w.label || '') && w.ariaNow === '0', JSON.stringify(w));
  check('오답노트 비로그인 안내 문구', !!w.notice && /로그인|자동/.test(w.notice), w.notice || '');
  await page.screenshot({ path: `${OUT}/wrong-empty-1280.png` });
  await ctx.close();
}

/* ───────── 10) 랭킹 ───────── */
{
  const { ctx, page } = await newPage(1280, 900);
  await page.goto(`${BASE}/#/ranking`, { waitUntil: 'domcontentloaded' });
  await sleep(2200);
  const total = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid="ranking-list"] .divide-y > div')].map((r) => r.innerText.replace(/\s+/g, ' ').trim());
    return { rows: rows.slice(0, 40), zeroRows: rows.filter((r) => /\b0점/.test(r)) };
  });
  check('랭킹 전체 탭 0점 계정 제외', total.zeroRows.length === 0, JSON.stringify(total.zeroRows.slice(0, 3)));
  await page.click('[data-testid="ranking-tab-school"]');
  await sleep(500);
  const school = await page.evaluate(() => {
    const body = document.querySelector('[data-testid="ranking-list"]')?.innerText || '';
    return { hasMasked: /영○중학교/.test(body), hasRaw: /영고중학교/.test(body), text: body.slice(0, 160).replace(/\s+/g, ' ') };
  });
  check('랭킹 학교별 탭 학교명 마스킹', school.hasMasked && !school.hasRaw, JSON.stringify(school));
  await page.click('[data-testid="ranking-tab-escape"]');
  await sleep(500);
  const escapeTab = await page.evaluate(() => {
    const badge = [...document.querySelectorAll('span')].find((s) => /방탈랭킹/.test(s.innerText || '') && s.className.includes('rounded-full'));
    return { badge: badge ? badge.innerText.trim() : null, svgs: badge ? badge.querySelectorAll('svg').length : null };
  });
  check('랭킹 방탈랭킹 배지 🏆 중복 없음', escapeTab.badge && /^🔑\s*방탈랭킹$/.test(escapeTab.badge) && escapeTab.svgs === 0, JSON.stringify(escapeTab));
  await page.screenshot({ path: `${OUT}/ranking-escape-1280.png` });
  await ctx.close();
}

/* ───────── 11) 웹진실 ───────── */
{
  const { ctx, page } = await newPage(1280, 937);
  await page.goto(`${BASE}/#/webzine`, { waitUntil: 'domcontentloaded' });
  await sleep(2000);
  const wz = await page.evaluate(() => {
    const body = document.body.innerText;
    const h = [...document.querySelectorAll('h3')].find((x) => /기초 문장 만들기/.test(x.innerText || ''));
    const demo = document.querySelector('[aria-label="데모 도구 열기"]')?.getBoundingClientRect();
    const hit = (r, b) => r && b ? Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)) * Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top)) : 0;
    const bad = [];
    document.querySelectorAll('#root *').forEach((el) => {
      if (el.children.length || el.closest('nav,footer,#yg-demo-dock,#ahw-root,#bmn-bug-btn')) return;
      const t = (el.textContent || '').trim(); if (!t) return;
      const r = el.getBoundingClientRect(); if (!r.width) return;
      if (hit(r, demo) > 6) bad.push(t.slice(0, 30));
    });
    return { wb: h ? getComputedStyle(h).wordBreak : null, demoW: demo ? Math.round(demo.width) : null, overlapAtTop: bad.slice(0, 6), scrollW: document.documentElement.scrollWidth - innerWidth };
  });
  check('#/webzine keep-all', wz.wb === 'keep-all', String(wz.wb));
  check('#/webzine 초기 화면 설치 버튼 내용 비겹침', wz.overlapAtTop.length === 0 && wz.demoW <= 40, JSON.stringify(wz));
  check('#/webzine 가로 넘침 없음', wz.scrollW <= 0, String(wz.scrollW));
  await page.screenshot({ path: `${OUT}/webzine-1280.png` });
  await ctx.close();
}

check('콘솔/페이지 에러 0건', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(`\n=== ${report.checks.filter((c) => c.ok).length}/${report.checks.length} PASS · 실패 ${report.failures.length}`);
if (report.failures.length) { console.log(report.failures.join('\n')); process.exitCode = 1; }
