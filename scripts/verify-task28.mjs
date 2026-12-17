// 테스크 ②·⑧(영고) + 게임 보기 글씨 + 방탈출 미션 균등 배치 — 로컬(빌드 결과) 검증
// 실행: BASE=http://127.0.0.1:8232 node scripts/verify-task28.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = (process.env.BASE || 'http://127.0.0.1:8232').replace(/\/$/, '');
const OUT = process.env.OUT || '/workspace/speak-young-go/captures-task28';
fs.mkdirSync(OUT, { recursive: true });

const report = { base: BASE, checks: [], failures: [] };
const check = (name, ok, detail = '') => {
  report.checks.push({ name, ok, detail });
  if (!ok) report.failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
};

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u;

const browser = await chromium.launch({ args: ['--no-sandbox'] });

async function newPage(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/favicon|Failed to load resource|403|permission|net::ERR/i.test(m.text())) errors.push(m.text());
  });
  return { ctx, page, errors };
}

const FLOAT = { bug: '#bmn-bug-btn', ai: '#ahw-fab', demo: '[aria-label="데모 도구 열기"]' };

async function floatingBoxes(page) {
  return page.evaluate((sel) => {
    const out = {};
    for (const [k, s] of Object.entries(sel)) {
      const el = document.querySelector(s);
      if (!el) { out[k] = null; continue; }
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      out[k] = { x: r.x, y: r.y, w: r.width, h: r.height, v: cs.visibility, d: cs.display };
    }
    return out;
  }, FLOAT);
}

const hit = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x))
  * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/* ── 1) 플로팅 버튼 겹침 ── */
for (const [w, h] of [[375, 780], [1280, 900]]) {
  const { ctx, page, errors } = await newPage(w, h);
  for (const route of ['/study', '/ai-tutor', '/games', '/']) {
    await page.goto(`${BASE}/#${route}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1600);
    const b = await floatingBoxes(page);
    const keys = Object.keys(b).filter((k) => b[k]);
    let overlap = 0;
    for (let i = 0; i < keys.length; i += 1) {
      for (let j = i + 1; j < keys.length; j += 1) {
        const area = hit(b[keys[i]], b[keys[j]]);
        if (area > 1) overlap = Math.max(overlap, area);
      }
    }
    check(`플로팅 버튼 겹침 없음 ${route} @${w}px`, overlap === 0, overlap ? `겹침 ${Math.round(overlap)}px²` : keys.join(','));
    if (w === 375) {
      // 폰에서는 두 버튼이 맨 아래 띠(높이 60px) 안에만 있어야 가운데 콘텐츠를 가리지 않는다
      const band = await page.evaluate(() => {
        const ids = ['#bmn-bug-btn', '#ahw-fab'];
        return ids.map((s) => {
          const el = document.querySelector(s);
          if (!el) return { s, ok: false };
          const r = el.getBoundingClientRect();
          return { s, ok: r.top >= innerHeight - 60, top: Math.round(r.top), vh: innerHeight };
        });
      });
      check(`플로팅 버튼이 맨 아래 띠에만 있음 ${route}`, band.every((b) => b.ok), JSON.stringify(band));
    }
    if (w === 375 && route === '/study') await page.screenshot({ path: `${OUT}/mobile-study-${w}.png`, fullPage: false });
  }
  check(`콘솔 에러 0건 @${w}px`, errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

/* ── 2) 아이콘 중복 · 문구 ── */
{
  const { ctx, page } = await newPage(1280, 900);
  const pages = ['/', '/study', '/ai-tutor', '/games', '/webzine', '/about', '/curriculum', '/zoom-guide', '/listening-textbooks', '/my-report', '/wrong-notebook'];
  for (const route of pages) {
    await page.goto(`${BASE}/#${route}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    const dup = await page.evaluate(() => {
      const re = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/gu;
      const bad = [];
      document.querySelectorAll('button, a').forEach((el) => {
        const t = (el.innerText || '').replace(/\s+/g, ' ').trim();
        const found = t.match(re) || [];
        if (found.length >= 2 && found[0] === found[1]) bad.push(t.slice(0, 40));
        // 아이콘 옆에 같은 이모지가 한 번 더 있는 경우(⚡ ⚡ 등)도 위에서 잡힌다
        if (found.length >= 2) {
          const n = found.filter((x) => x === found[0]).length;
          if (n >= 2) bad.push(t.slice(0, 40));
        }
      });
      return [...new Set(bad)];
    });
    check(`버튼 아이콘 중복 없음 ${route}`, dup.length === 0, dup.slice(0, 4).join(' / '));
  }
  // #/study 문구
  await page.goto(`${BASE}/#/study`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1400);
  const studyText = await page.evaluate(() => document.body.innerText);
  check('#/study "네 박자" 사라짐', !studyText.includes('네 박자'), '');
  check('#/study "다섯 가지 핵심" 표시', studyText.includes('다섯 가지 핵심'), '');
  await ctx.close();
}

/* ── 3) 모달 닫기 · AI 도우미 아이콘(SVG) ── */
{
  const { ctx, page } = await newPage(1280, 900);
  await page.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1600);
  await page.click('[data-testid="games-usage-guide"]');
  await page.waitForTimeout(600);
  const closeInfo = await page.evaluate(() => {
    const b = document.querySelector('[data-testid="usage-guide-close"]');
    if (!b) return null;
    const svg = b.querySelector('svg');
    const r = b.getBoundingClientRect();
    return { hasSvg: !!svg, w: r.width, h: r.height, text: b.innerText.trim(), color: getComputedStyle(b).color, bg: getComputedStyle(b).backgroundColor };
  });
  check('사용법 모달 닫기 버튼이 SVG 아이콘', !!closeInfo?.hasSvg, JSON.stringify(closeInfo));
  await page.screenshot({ path: `${OUT}/usage-guide-modal.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // AI 도우미 열기
  await page.click('#ahw-fab');
  await page.waitForTimeout(700);
  const ai = await page.evaluate(() => {
    const close = document.querySelector('[data-ahw="close"]');
    const send = document.querySelector('[data-ahw="send"]');
    const info = (el) => (el ? { svg: !!el.querySelector('svg'), w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height, color: getComputedStyle(el).color } : null);
    return { close: info(close), send: info(send) };
  });
  check('AI 도우미 닫기 아이콘 SVG', !!ai.close?.svg, JSON.stringify(ai.close));
  check('AI 도우미 전송 아이콘 SVG', !!ai.send?.svg, JSON.stringify(ai.send));
  await page.screenshot({ path: `${OUT}/ai-help-panel.png` });
  await ctx.close();
}

/* ── 4) 예약 전화 잠김 상태 대비 ── */
{
  const { ctx, page } = await newPage(1280, 900);
  await page.goto(`${BASE}/#/ai-tutor`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.setItem('younggo_tutor_trial_v1', JSON.stringify({ used: 5 })));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  const st = await page.evaluate(() => {
    const lum = (c) => {
      const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a, b) => {
      const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (l1 + 0.05) / (l2 + 0.05);
    };
    const btn = document.querySelector('[data-testid="tutor-call-start-locked"]');
    const test = document.querySelector('[data-testid="sched-test"]');
    const info = (el) => {
      if (!el) return null;
      const cs = getComputedStyle(el);
      return {
        text: el.innerText.replace(/\s+/g, ' ').trim(),
        color: cs.color,
        bg: cs.backgroundColor,
        bgImage: cs.backgroundImage,
        disabled: el.disabled,
        contrast: Number(ratio(cs.color, cs.backgroundColor).toFixed(2)),
      };
    };
    return { call: info(btn), test: info(test) };
  });
  check('잠김 통화 버튼 대비 4.5:1 이상', (st.call?.contrast || 0) >= 4.5, JSON.stringify(st.call));
  check('잠김 상태 테스트 전화 버튼 비활성', st.test?.disabled === true, JSON.stringify(st.test));
  check('잠김 상태 테스트 전화 버튼 대비 4.5:1 이상', (st.test?.contrast || 0) >= 4.5, JSON.stringify(st.test));
  check('잠김 상태 테스트 전화 버튼이 주황 그라데이션 아님', (st.test?.bgImage || 'none') === 'none', st.test?.bgImage);
  await page.screenshot({ path: `${OUT}/tutor-locked.png`, fullPage: false });
  await ctx.close();
}

/* ── 5) 게임 보기 글씨 — 단어 중간 절단 없음 / 한 줄 ── */
const GAMES = ['timed-quiz', 'vocab-match', 'image-click', 'synonym-hunt', 'context-vocab', 'fill-blank', 'card-flip', 'mock-exam', 'pattern-training'];
for (const w of [375, 320]) {
  const { ctx, page } = await newPage(w, 780);
  for (const g of GAMES) {
    await page.goto(`${BASE}/#/game/${g}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2200);
    // 시작 버튼이 있으면 눌러서 보기 화면까지
    const start = page.locator('button', { hasText: /시작|도전|연습|바로/ });
    if (await start.count()) { await start.first().click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(1400); }
    const res = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.gopt, [data-testid$="-option-0"], [data-testid$="-option-1"]')];
      const seen = [];
      for (const el of items) {
        const txt = el.querySelector('.gopt-text') || el;
        const label = (txt.innerText || '').trim();
        if (!label) continue;
        const node = txt.firstChild;
        let lines = 0;
        if (node && node.nodeType === 3) {
          const range = document.createRange();
          range.selectNodeContents(txt);
          lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
        } else {
          lines = Math.round(txt.getBoundingClientRect().height / parseFloat(getComputedStyle(txt).lineHeight || '16'));
        }
        const overflow = txt.scrollWidth - txt.clientWidth > 1;
        seen.push({ label, lines, overflow, single: !/\s/.test(label) });
      }
      return seen;
    });
    const broken = res.filter((x) => x.single && (x.lines > 1 || x.overflow));
    const longMulti = res.filter((x) => !x.single && x.overflow);
    check(`게임 보기 단어 중간 절단 없음 · ${g} @${w}px`, broken.length === 0,
      broken.slice(0, 4).map((x) => `${x.label}(줄${x.lines}${x.overflow ? ',넘침' : ''})`).join(' / ') || `${res.length}개 보기`);
    check(`게임 보기 가로 넘침 없음 · ${g} @${w}px`, longMulti.length === 0, longMulti.slice(0, 3).map((x) => x.label).join(' / '));
    if (w === 375 && ['timed-quiz', 'vocab-match'].includes(g)) {
      await page.screenshot({ path: `${OUT}/game-${g}-${w}.png`, fullPage: false });
    }
  }
  await ctx.close();
}

/* ── 6) AI 안내 도우미 후속 질문 맥락 ── */
{
  const { ctx, page } = await newPage(390, 800);
  // 무료 LLM 이 늦거나 막혔을 때의 내장 매뉴얼 답도 같은 맥락을 이어야 하므로 API 를 막고 시험한다
  await page.route('**/younggo-voice-api/**', (r) => r.abort());
  await page.goto(`${BASE}/#/ai-tutor`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  await page.click('#ahw-fab');
  await page.waitForTimeout(500);
  const askIt = async (q) => {
    await page.fill('[data-ahw="input"]', q);
    await page.press('[data-ahw="input"]', 'Enter');
    await page.waitForTimeout(2600);
    return page.evaluate(() => {
      const list = [...document.querySelectorAll('.ahw-bot .ahw-bubble')];
      return list.length ? list[list.length - 1].innerText.replace(/\s+/g, ' ').trim() : '';
    });
  };
  const a1 = await askIt('AI 아바타 전화는 어디서 해요?');
  const a2 = await askIt('5회 무료 이후 유료 결제');
  check('AI 도우미 1턴 — 예약 전화 안내', /전화|예약|통화/.test(a1), a1.slice(0, 80));
  check('AI 도우미 후속턴 — 5회 무료·유료 안내', /5회|다섯/.test(a2) && /유료|이용권|구독/.test(a2), a2.slice(0, 120));
  check('AI 도우미 후속턴 — 엉뚱한 요금제로 새지 않음', !/199,000|299,000|129,000/.test(a2), a2.slice(0, 120));
  await page.screenshot({ path: `${OUT}/ai-help-followup.png` });
  await ctx.close();
}

await browser.close();
fs.writeFileSync(`${OUT}/report-local.json`, JSON.stringify(report, null, 2));
console.log(`\n=== ${report.checks.filter((c) => c.ok).length}/${report.checks.length} PASS · 실패 ${report.failures.length}`);
if (report.failures.length) { console.log(report.failures.join('\n')); process.exitCode = 1; }
