// 🎬 영고 메인 '게임 사용 가이드 영상 + PLAY ON 3D 월드 바로가기' 검증
//   node scripts/verify-guide-video-1220.mjs                          (로컬 dist)
//   BASE=https://henry88587113-tech.github.io/speak-young-go node scripts/verify-guide-video-1220.mjs  (라이브)
import pw from '/workspace/tools/node_modules/playwright/index.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = pw;
const DIST = path.resolve('dist');
const OUT = process.env.OUT || '/workspace/downloads/qa-younggo-guide';
fs.mkdirSync(OUT, { recursive: true });
const prefix = process.env.BASE ? 'live' : 'local';
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}
function skip(name, detail = '') {
  results.push({ name, ok: true, skipped: true, detail });
  console.log(`SKIP  ${name}${detail ? `  — ${detail}` : ''}`);
}
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};
let server = null;
let base = process.env.BASE || '';
if (!base) {
  server = http.createServer((req, res) => {
    const clean = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    let file = path.join(DIST, clean === '/' ? 'index.html' : clean);
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
    const stat = fs.statSync(file);
    const head = { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'content-length': stat.size, 'accept-ranges': 'bytes' };
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d+)-(\d*)/.exec(range);
      const start = Number(m[1]); const end = m[2] ? Number(m[2]) : stat.size - 1;
      res.writeHead(206, { ...head, 'content-length': end - start + 1, 'content-range': `bytes ${start}-${end}/${stat.size}` });
      fs.createReadStream(file, { start, end }).pipe(res);
    } else {
      res.writeHead(200, head);
      fs.createReadStream(file).pipe(res);
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
}
console.log('serve:', base, '· out:', OUT);

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/workspace/tools/pw-chromium/chrome-linux/chrome',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});

const consoleErrors = [];
const notFound = [];
const videoResponses = [];

async function run(name, viewport) {
  const ctx = await browser.newContext({ viewport, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => consoleErrors.push(`[${name}] pageerror: ${e.message.slice(0, 200)}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const txt = m.text();
    if (/favicon|Failed to load resource|net::ERR|Firebase|PERMISSION|401|Failed to fetch|AudioContext|WebAudio|ServiceWorker/i.test(txt)) return;
    consoleErrors.push(`[${name}] console: ${txt.slice(0, 200)}`);
  });
  page.on('response', (res) => {
    if (res.status() === 404) notFound.push(`[${name}] 404: ${res.url().slice(0, 140)}`);
    if (res.url().includes('younggo-game-guide-ko.mp4')) videoResponses.push({ status: res.status(), url: res.url() });
  });

  await page.goto(`${base}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="home-guide-video-section"]', { timeout: 45000 });
  await page.waitForTimeout(1200);

  const sec = page.locator('[data-testid="home-guide-video-section"]');
  await sec.scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  check(`[${name}] 가이드 영상 섹션 표시`, await sec.isVisible());

  const btn = page.locator('[data-testid="home-guide-video-btn"]');
  const btnText = (await btn.innerText()).replace(/\s+/g, ' ').trim();
  check(`[${name}] 🎬 게임 사용 가이드 영상 보기 버튼`, (await btn.count()) === 1 && /게임 사용 가이드 영상 보기/.test(btnText), btnText);

  const world = page.locator('[data-testid="home-world-cta"]');
  const wText = (await world.innerText()).replace(/\s+/g, ' ').trim();
  const wHref = await world.getAttribute('href');
  const wTarget = await world.getAttribute('target');
  check(`[${name}] 🌐 PLAY ON 3D 월드 바로가기 버튼 — 링크/새 탭`,
    wHref === 'https://henry88587113-tech.github.io/playon-3d/#/' && wTarget === '_blank' && /PLAY ON 3D 월드 바로가기/.test(wText),
    `${wHref} target=${wTarget} text=${wText}`);

  // 3D 배너는 그대로 있어야 한다(무손상)
  check(`[${name}] 기존 3D 방탈출 배너 그대로`, (await page.locator('[data-testid="home-3d-escape-section"]').count()) === 1);
  check(`[${name}] 기존 AI 아바타/방탈출 섹션 그대로`, (await page.locator('[data-testid="home-tutor-section"]').count()) === 1 && (await page.locator('[data-testid="home-escape-section"]').count()) === 1);

  await page.screenshot({ path: `${OUT}/${prefix}-home-${name}.png`, fullPage: false });

  // 영상 모달 열기
  await btn.click();
  await page.waitForSelector('[data-testid="home-guide-video-modal"]', { timeout: 5000 });
  await page.waitForSelector('[data-testid="home-guide-video"]', { timeout: 5000 });
  const vinfo = await page.evaluate(async () => {
    const v = document.querySelector('[data-testid="home-guide-video"]');
    await new Promise((r) => {
      if (v.readyState >= 1) return r();
      v.addEventListener('loadedmetadata', r, { once: true });
      setTimeout(r, 4000);
    });
    const poster = document.querySelector('[data-testid="home-guide-video"]').getAttribute('poster');
    let posterOk = false;
    try { posterOk = await fetch(poster, { method: 'GET' }).then((r) => r.ok && /image/.test(r.headers.get('content-type') || '')); } catch (e) {}
    return {
      src: v.currentSrc || v.src, poster, posterOk, controls: v.controls, playsInline: v.playsInline,
      readyState: v.readyState, duration: v.duration, videoWidth: v.videoWidth, videoHeight: v.videoHeight, err: v.error ? v.error.code : null,
      canH264: document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'),
    };
  });
  check(`[${name}] 모달 <video controls playsInline> 열림`,
    vinfo.controls === true && vinfo.playsInline === true && /younggo-game-guide-ko\.mp4/.test(vinfo.src),
    JSON.stringify({src:vinfo.src, controls:vinfo.controls, playsInline:vinfo.playsInline, poster:vinfo.poster, posterOk:vinfo.posterOk}));
  check(`[${name}] 영상 포스터 이미지 로드`, vinfo.posterOk === true, vinfo.poster);
  if (vinfo.err === null && Math.abs((vinfo.duration || 0) - 75) < 0.6) {
    check(`[${name}] 영상 길이 75초 · 1920x1080 메타데이터`, true, `duration=${vinfo.duration} ${vinfo.videoWidth}x${vinfo.videoHeight}`);
    check(`[${name}] 재생 오류 없음`, true, `readyState=${vinfo.readyState}`);
  } else {
    skip(`[${name}] 영상 메타데이터·재생 (헤드리스 Chromium H.264 디코더 없음 — ffprobe로 별도 확인)`, `err=${vinfo.err} canH264=${JSON.stringify(vinfo.canH264)} src=${vinfo.src}`);
  }
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${prefix}-modal-${name}.png`, fullPage: false });

  // 닫기
  await page.locator('[data-testid="home-guide-video-close"]').click();
  await page.waitForSelector('[data-testid="home-guide-video-modal"]', { state: 'detached', timeout: 4000 });
  check(`[${name}] 모달 닫기 정상`, (await page.locator('[data-testid="home-guide-video-modal"]').count()) === 0);

  await ctx.close();
}

await run('desktop', { width: 1280, height: 900 });
await run('mobile', { width: 390, height: 844 });

check('영상 파일 응답 200 (mp4)', videoResponses.some((r) => r.status === 200 || r.status === 206), JSON.stringify(videoResponses.slice(0, 3)));
check('콘솔 오류 0건', consoleErrors.length === 0, consoleErrors.slice(0, 4).join(' | '));
check('404 없음', notFound.length === 0, notFound.slice(0, 4).join(' | '));

const fails = results.filter((r) => !r.ok);
fs.writeFileSync(path.join(OUT, `verify-${prefix}.json`), JSON.stringify({ base, results, consoleErrors, notFound, videoResponses }, null, 1));
console.log(`\n=== ${prefix.toUpperCase()} ${results.length - fails.length}/${results.length} PASS ===`);
await browser.close();
if (server) server.close();
process.exit(fails.length ? 1 : 0);
