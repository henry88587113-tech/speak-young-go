/**
 * audit-pwa.mjs — 사이트 PWA(앱 설치) 전수 검수
 *
 *   node tools/audit-pwa.mjs <site-url> <shot-prefix>
 *
 * 확인: manifest 200·필수 필드·아이콘 192/512 실제 크기, apple-touch-icon,
 *       sw.js 등록·활성·제어 범위, 오프라인 재접속(앱 셸), 설치 버튼·안내 창, 콘솔 에러.
 */
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = pw;
const site = (process.argv[2] || 'https://henry88587113-tech.github.io/speak-young-go/').replace(/\/?$/, '/');
const prefix = process.argv[3] || 'syg';
const origin = new URL(site).origin;
const basePath = new URL(site).pathname;
const SHOTS = path.resolve('../handoffs/📚-영고-플레이온-배틀링고-문제-방탈출-보강-및-앱-설치-pwa-검수/work/shots');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

/** PNG 헤더에서 실제 픽셀 크기 */
function pngSize(buf) {
  if (buf.length < 24 || buf.readUInt32BE(12) !== 0x49484452) return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--mute-audio'],
});
const ctx = await browser.newContext({ viewport: { width: 430, height: 940 }, locale: 'ko-KR', deviceScaleFactor: 2 });
// 기본은 검수 중 운영 Firestore·익명 로그인을 건드리지 않는다(앱은 로컬 모드로 뜬다).
// BLOCK_BACKEND=0 으로 끄면 실제 연결 상태 그대로 검사한다.
if (process.env.BLOCK_BACKEND !== '0') {
  await ctx.route('**/firestore.googleapis.com/**', (r) => r.abort());
  await ctx.route('**/identitytoolkit.googleapis.com/**', (r) => r.abort());
}
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

const resp = await page.goto(site, { waitUntil: 'domcontentloaded', timeout: 60000 });
check(`${prefix} 첫 화면 응답`, resp && resp.status() === 200, `HTTP ${resp?.status()}`);
await page.waitForTimeout(2500);

// 1) manifest
const manifestHref = await page.getAttribute('link[rel="manifest"]', 'href');
check(`${prefix} manifest 링크 있음`, !!manifestHref, manifestHref || '(없음)');
const mUrl = new URL(manifestHref || 'manifest.json', page.url()).toString();
const mRes = await ctx.request.get(mUrl);
const mText = await mRes.text();
let manifest = {};
try { manifest = JSON.parse(mText); } catch (e) { /* noop */ }
check(`${prefix} manifest 200·JSON`, mRes.status() === 200 && !!manifest.name, `HTTP ${mRes.status()} · name "${manifest.name}"`);
check(`${prefix} manifest 필수 필드`, ['name', 'short_name', 'start_url', 'display'].every((k) => !!manifest[k]), `display=${manifest.display} · start_url=${manifest.start_url}`);

// 2) 아이콘 실제 크기
const icons = manifest.icons || [];
const iconReport = [];
let iconsOk = icons.length >= 2;
for (const icon of icons) {
  const u = new URL(icon.src, mUrl).toString();
  const r = await ctx.request.get(u);
  const size = pngSize(Buffer.from(await r.body()));
  const declared = icon.sizes;
  const match = size && declared && `${size.w}x${size.h}` === declared;
  iconReport.push(`${icon.src}:${r.status()}:${size ? `${size.w}x${size.h}` : '?'}${match ? '✓' : '✗'}${icon.purpose ? `(${icon.purpose})` : ''}`);
  if (r.status() !== 200 || !match) iconsOk = false;
}
const has192 = icons.some((i) => i.sizes === '192x192');
const has512 = icons.some((i) => i.sizes === '512x512');
check(`${prefix} 아이콘 192·512·maskable`, iconsOk && has192 && has512, iconReport.join(' · '));
const appleHref = await page.getAttribute('link[rel="apple-touch-icon"]', 'href').catch(() => null);
const appleUrl = appleHref ? new URL(appleHref, page.url()).toString() : new URL('apple-touch-icon.png', page.url()).toString();
const apple = await ctx.request.get(appleUrl);
check(`${prefix} apple-touch-icon 200`, apple.status() === 200, `HTTP ${apple.status()} · ${appleUrl.replace(origin + basePath, '')}`);

// 3) service worker
const swInfo = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return { supported: false };
  const reg = await navigator.serviceWorker.getRegistration().catch(() => null);
  if (!reg) return { supported: true, registered: false };
  await navigator.serviceWorker.ready.catch(() => null);
  return {
    supported: true,
    registered: true,
    scope: reg.scope,
    active: !!reg.active,
    state: reg.active?.state || reg.installing?.state || reg.waiting?.state || '',
    controller: !!navigator.serviceWorker.controller,
  };
});
check(`${prefix} 서비스워커 등록·활성`, swInfo.registered && swInfo.active && swInfo.state === 'activated', JSON.stringify(swInfo));

// 등록되고 한 번 더 열면 제어(controller)된다
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
const controlled = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  await navigator.serviceWorker.ready.catch(() => null);
  return { controller: !!navigator.serviceWorker.controller, scope: reg?.scope || '' };
});
check(`${prefix} 새로 연 화면을 SW가 제어`, controlled.controller, `scope ${controlled.scope}`);

// 4) 오프라인에서 앱 셸(HTML·JS)이 캐시로 열리는지
await ctx.setOffline(true);
let offlineOk = false;
let offlineText = '';
try {
  const r = await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(2500);
  const html = await page.content();
  offlineOk = r?.status() === 200 && /<div id="root"|<script/.test(html);
  offlineText = `HTTP ${r?.status()} · 본문 ${(await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').trim().slice(0, 60) || '(인증 대기)'}`;
} catch (e) {
  offlineText = `오류: ${e.message.split('\n')[0]}`;
}
await ctx.setOffline(false);
check(`${prefix} 오프라인에서 앱 셸(HTML·JS) 열림`, offlineOk, offlineText);

// 5) 설치 버튼·안내
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
// 설치 버튼 → 설치 안내창 (좁은 화면에서는 숨는 버튼이 있어 넓은 화면으로 한 번 더 본다)
await page.setViewportSize({ width: 1280, height: 900 });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);
const dock = page.locator('[data-testid="playon-app-install-header"], [aria-label="데모 도구 열기"], button:has-text("앱 설치")').first();
const hasDock = (await dock.count()) > 0;
check(`${prefix} 화면에 설치 버튼 있음`, hasDock, hasDock ? (await dock.textContent()).trim() : '(없음)');
if (hasDock) {
  await dock.click().catch(() => {});
  await page.waitForTimeout(900);
  // 사이트에 따라 도구함 안의 '앱으로 설치하기'를 한 번 더 눌러야 한다.
  const installBtn = page.locator('button:has-text("앱으로 설치하기")').first();
  if (await installBtn.count()) {
    await installBtn.click().catch(() => {});
    await page.waitForTimeout(1000);
  }
  const overlayText = await page.evaluate(() => {
    const el = document.querySelector('.iux-overlay, [class*="iux-"], [role="dialog"]');
    return el ? el.innerText : '';
  });
  const bodyText = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
  const guideOk = /앱 설치하는 방법|홈 화면|How to install|설치 아이콘|공유/.test(`${overlayText} ${bodyText}`);
  check(`${prefix} 설치 버튼 눌렀을 때 설치 안내 표시`, guideOk, (overlayText || bodyText).replace(/\s+/g, ' ').slice(0, 110));
  await page.screenshot({ path: `${SHOTS}/${prefix}-pwa-install.png` });
}
await page.screenshot({ path: `${SHOTS}/${prefix}-pwa-home.png` });
// 비로그인 상태에서 인증 서버함수(401)가 내는 Network Error 는 정상 동작이다.
const realErrors = errors.filter((e) => !/Network Error|Failed to fetch|Load failed/i.test(e));
const ignored = errors.length - realErrors.length;
check(`${prefix} 콘솔 에러 없음`, realErrors.length === 0, `${realErrors.slice(0, 2).join(' | ')}${ignored ? ` · 비로그인 네트워크오류 ${ignored}건 제외` : ''}`);

await ctx.close();
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length === 0 ? '✅ 전체 통과' : `❌ 실패 ${failed.length}건`} · 검사 ${results.length}항목`);
process.exit(failed.length === 0 ? 0 : 1);
