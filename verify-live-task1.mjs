// 테스크 ① 라이브 검증 — 말문클릭 언어 드롭다운 · 배틀링고 중계(티커/플로팅 버튼) · 영고 3건
import { chromium } from 'playwright';

const CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const KCF = 'https://henry88587113-tech.github.io/korean-click-flow';
const BL = 'https://henry88587113-tech.github.io/battlelingo-app';
const SYG = 'https://henry88587113-tech.github.io/speak-young-go';
const stamp = Date.now();

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
};

const browser = await chromium.launch({ args: ['--no-sandbox'], executablePath: CHROME });
const newPage = async (viewport, locale = 'ko-KR') => {
  const ctx = await browser.newContext({ viewport, locale, timezoneId: 'Asia/Seoul' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/403|401|Failed to load resource|net::ERR|FirebaseError|permission|Messaging|favicon/i.test(m.text())) {
      errors.push(m.text().slice(0, 180));
    }
  });
  return { ctx, page, errors };
};

/* ── 1. 말문클릭 — 언어 드롭다운 항목이 모두 선명하게 보이는가 ───────────── */
{
  const { ctx, page, errors } = await newPage({ width: 1440, height: 900 });
  await page.goto(`${KCF}/?v=${stamp}#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  const trigger = page.locator('header button[aria-haspopup="listbox"]').first();
  if (await trigger.count()) await trigger.click();
  await page.waitForTimeout(600);
  const items = await page.evaluate(() => {
    const opts = [...document.querySelectorAll('[role="listbox"] [role="option"] button')];
    const parse = (c) => {
      const m = c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
      return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] } : null;
    };
    const lum = (c) => {
      const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    return opts.map((b) => {
      const cs = getComputedStyle(b);
      const fg = parse(cs.color);
      // 배경은 목록 패널 색을 쓴다(항목 자체는 투명).
      let panel = b.parentElement;
      let bg = null;
      while (panel && !bg) {
        const p = parse(getComputedStyle(panel).backgroundColor);
        if (p && p.a > 0.5) bg = p;
        panel = panel.parentElement;
      }
      const ratio = fg && bg ? (Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05) : 0;
      return {
        text: (b.textContent || '').trim(),
        color: cs.color,
        opacity: cs.opacity,
        fontSize: cs.fontSize,
        contrast: Math.round(ratio * 10) / 10,
        width: Math.round(b.getBoundingClientRect().width),
      };
    });
  });
  const names = items.map((i) => i.text);
  check('말문클릭 · 언어 목록 10개 항목 모두 표시', items.length >= 10, `${items.length}개 · ${names.join(', ')}`);
  const empties = items.filter((i) => !i.text || i.width < 20);
  check('말문클릭 · 빈 항목 없음', empties.length === 0, empties.length ? JSON.stringify(empties) : '없음');
  const lowContrast = items.filter((i) => i.contrast < 3 || Number(i.opacity) < 0.6);
  check('말문클릭 · 모든 항목 글자 대비 3:1 이상', lowContrast.length === 0,
    items.map((i) => `${i.text}:${i.contrast}`).join(' '));
  const latin = items.filter((i) => /\(|Burmese|Hindi|Thai|Arabic|Japanese|Korean|Indonesian/.test(i.text));
  check('말문클릭 · 로마자 이름 병기(글꼴 없어도 보임)', latin.length >= 5, latin.map((i) => i.text).join(' | '));
  await page.screenshot({ path: '/workspace/browser/live-kcf-lang.png', clip: { x: 900, y: 0, width: 540, height: 520 } });
  check('말문클릭 · 콘솔 오류 없음', errors.length === 0, errors.slice(0, 3).join(' / '));
  await ctx.close();
}

/* ── 2. 배틀링고 — 중계 화면(티커 깨짐·플로팅 버튼) ─────────────────────── */
{
  const { ctx, page, errors } = await newPage({ width: 1600, height: 1000 });
  await page.goto(`${BL}/broadcast?channel=escape&v=${stamp}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);
  const data = await page.evaluate(() => {
    const bodyHasClass = document.body.classList.contains('bl-caster-screen');
    const fab = document.querySelector('.ahw-fab');
    const bug = document.querySelector('.bmn-bug-btn');
    const visible = (el) => {
      if (!el) return null;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
    };
    const tickerText = [...document.querySelectorAll('.bt-marquee-mask span')].map((s) => s.textContent).join('');
    const langBtn = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || '') === '중계 자막 언어 선택');
    const langRect = langBtn ? langBtn.getBoundingClientRect() : null;
    let covered = false;
    if (langRect) {
      const el = document.elementFromPoint(langRect.right - 6, langRect.top + langRect.height / 2);
      covered = Boolean(el && !langBtn.contains(el) && !el.closest('button[aria-label="중계 자막 언어 선택"]'));
    }
    return {
      bodyHasClass,
      fabHidden: fab ? !visible(fab) : true,
      bugHidden: bug ? !visible(bug) : true,
      hasStar: /[\u2726\u2727\u2605\u2606\u2b50]/.test(tickerText),
      hasTofu: /[\ufffd\u25a1]/.test(tickerText),
      tickerSample: tickerText.slice(0, 120),
      langCovered: covered,
      langPresent: Boolean(langBtn),
    };
  });
  check('배틀링고 · 중계 화면 표시', data.bodyHasClass, `body.bl-caster-screen=${data.bodyHasClass}`);
  check('배틀링고 · AI(💬) 버튼 숨김', data.fabHidden);
  check('배틀링고 · 버그신고(🐛) 버튼 숨김', data.bugHidden);
  check('배틀링고 · 티커에 ✦ 등 깨지는 장식문자 없음', !data.hasStar && !data.hasTofu, data.tickerSample);
  check('배틀링고 · 티커 언어 선택 버튼 가려지지 않음', data.langPresent ? !data.langCovered : true, `present=${data.langPresent} covered=${data.langCovered}`);
  await page.screenshot({ path: '/workspace/browser/live-bl-broadcast.png' });
  check('배틀링고 · 콘솔 오류 없음', errors.length === 0, errors.slice(0, 3).join(' / '));
  await ctx.close();
}

/* ── 3. 영고 — 3건 ───────────────────────────────────────────────────── */
{
  // 3-1 문장 패턴 훈련 3단계
  const { ctx, page, errors } = await newPage({ width: 1280, height: 1000 });
  await page.goto(`${SYG}/?v=${stamp}#/game/pattern-training`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  const clickName = async (re) => {
    const b = page.getByRole('button', { name: re }).first();
    await b.click({ timeout: 8000 });
    await page.waitForTimeout(450);
  };
  let stage3 = null;
  try {
    await clickName(/반복해서 외우기 완료|Finished repeating/);
    for (let i = 0; i < 4; i += 1) await clickName(/다음 확장문장|Next expanded sentence/);
    await clickName(/확장문장 반복하기 완료|Expanded sentence repeats done/);
    await page.waitForTimeout(800);
    stage3 = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="pattern-training-stage3-sentence"]');
      return el ? el.textContent.trim() : null;
    });
  } catch (e) {
    console.log('3단계 진입 실패:', e.message.slice(0, 120));
  }
  const words = (stage3 || '').trim().split(/\s+/).filter(Boolean);
  check('영고 · 패턴 훈련 3단계 문장 전체 표시(___ 포함)', Boolean(stage3) && stage3.includes('___') && words.length >= 3, JSON.stringify(stage3));
  check('영고 · 3단계 콘솔 오류 없음', errors.length === 0, errors.slice(0, 2).join(' / '));
  await ctx.close();

  // 3-2 이미지 클릭 — 다음 문항에 초록 테두리 남지 않는지
  const { ctx: c2, page: p2, errors: e2 } = await newPage({ width: 1280, height: 900 });
  await p2.goto(`${SYG}/?v=${stamp}#/game/image-click`, { waitUntil: 'domcontentloaded' });
  await p2.waitForTimeout(7000);
  await p2.click('[data-testid="imageclick-option-0"]').catch(() => {});
  await p2.waitForTimeout(2400);
  const ring = await p2.evaluate(() => {
    const opts = [...document.querySelectorAll('[data-testid^="imageclick-option-"]')];
    return opts.map((el) => {
      const cs = getComputedStyle(el);
      return { state: el.getAttribute('data-state'), border: cs.borderColor, shadow: cs.boxShadow };
    });
  });
  const green = ring.filter((r) => r.state === 'idle' && !/none/.test(r.shadow));
  check('영고 · 이미지 클릭 다음 문항에 초록 테두리 없음', green.length === 0, JSON.stringify(ring));
  await p2.screenshot({ path: '/workspace/browser/live-syg-imageclick.png', clip: { x: 240, y: 120, width: 800, height: 620 } });
  check('영고 · 이미지 클릭 콘솔 오류 없음', e2.length === 0, e2.slice(0, 2).join(' / '));
  await c2.close();

  // 3-3 EN 헤더 겹침
  for (const width of [1024, 1280, 1440, 1920]) {
    const { ctx: c3, page: p3 } = await newPage({ width, height: 900 }, 'en-US');
    await p3.goto(`${SYG}/?v=${stamp}#/`, { waitUntil: 'domcontentloaded' });
    await p3.waitForTimeout(5000);
    try {
      const koBtn = p3.getByRole('button', { name: /^(KO|한국어|Language)$/ }).first();
      if (await koBtn.count()) {
        await koBtn.click({ timeout: 4000 });
        await p3.waitForTimeout(250);
        await p3.getByRole('button', { name: /^English$/ }).first().click({ timeout: 4000 });
        await p3.waitForTimeout(1000);
      }
    } catch { /* 이미 영어 */ }
    const d = await p3.evaluate(() => {
      const nav = document.querySelector('nav');
      const menu = nav?.querySelector('.hidden.lg\\:flex');
      const first = menu?.querySelector('a, button');
      const logo = nav?.querySelector('a');
      const r = (el) => (el ? el.getBoundingClientRect() : null);
      const a = r(logo);
      const b = r(first);
      const m = r(menu);
      const ov = (x, y) => {
        if (!x || !y) return 0;
        const w = Math.max(0, Math.min(x.right, y.right) - Math.max(x.left, y.left));
        const h = Math.max(0, Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top));
        return Math.round(w * h);
      };
      return {
        lang: document.documentElement.lang,
        overlap: ov(a, b),
        menuOverflow: menu ? Math.max(0, menu.scrollWidth - menu.clientWidth) : 0,
        firstLabel: first?.textContent?.trim() || '',
        menuRect: m ? { l: Math.round(m.left), r: Math.round(m.right) } : null,
      };
    });
    check(`영고 · EN 헤더 겹침 없음 (${width}px)`, d.overlap === 0 && d.menuOverflow <= 1, JSON.stringify(d));
    if (width === 1280) await p3.screenshot({ path: '/workspace/browser/live-syg-header-en-1280.png', clip: { x: 0, y: 0, width, height: 120 } });
    await c3.close();
  }
}

console.log('\n=== 결과:', results.filter((r) => r.ok).length, '/', results.length, 'PASS');
await browser.close();
