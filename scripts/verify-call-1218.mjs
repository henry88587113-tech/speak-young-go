// verify-call-1218.mjs — AI 화상통화(Ava) 깜박임·하단 버튼 겹침 검증 (로컬/라이브 공용)
// 사용: BASE=http://127.0.0.1:8232 node scripts/verify-call-1218.mjs [outDir]
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = (process.env.BASE || 'http://127.0.0.1:8232').replace(/\/$/, '');
const OUT = process.argv[2] || '/workspace/work/syg-work/captures-verify-call-1218';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { base: BASE, checks: [], failures: [] };
const check = (name, ok, detail = '') => {
  report.checks.push({ name, ok: !!ok, detail: String(detail || '') });
  if (!ok) report.failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
};

const browser = await pw.chromium.launch({
  executablePath: EXE,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];

async function run(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'ko-KR', permissions: ['microphone'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource|net::ERR|403|404/i.test(m.text())) errors.push(m.text()); });

  await page.goto(`${BASE}/#/ai-tutor`, { waitUntil: 'domcontentloaded' });
  await sleep(2200);
  const startBtn = page.locator('[data-testid="tutor-call-start"]');
  if (!(await startBtn.count())) {
    check(`@${w} AI 튜터 통화 시작 버튼 존재`, false, (await page.evaluate(() => document.body.innerText)).slice(0, 120).replace(/\s+/g, ' '));
    await ctx.close(); return;
  }
  // 통화 무대 img 가 사라지거나 다시 붙는지 감시(깜박임의 핵심 — 언마운트 없어야 함)
  await page.evaluate(() => {
    window.__vc = { imgRemoved: 0, imgAdded: 0, states: [], maxImgs: 0, minImgs: 0 };
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        for (const n of m.removedNodes) {
          if (n.nodeType === 1 && (n.matches?.('[data-testid="tutor-avatar"] img, [data-testid="tutor-avatar"]') || n.querySelector?.('img'))) window.__vc.imgRemoved += 1;
        }
        for (const n of m.addedNodes) {
          if (n.nodeType === 1 && (n.matches?.('[data-testid="tutor-avatar"] img') || n.querySelector?.('[data-testid="tutor-avatar"] img'))) window.__vc.imgAdded += 1;
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  });
  await startBtn.click();
  await sleep(400);
  const opened = await page.locator('[data-testid="video-call-stage"]').count();
  check(`@${w} 화상통화 무대 열림`, opened === 1);
  if (!opened) { await ctx.close(); return; }

  // 상태 변화 관찰 (말하기 → 듣기)
  const seenStates = new Set();
  for (let i = 0; i < 40; i += 1) {
    const st = await page.evaluate(() => {
      const s = document.querySelector('[data-testid="video-call-stage"]');
      const vc = window.__vc;
      vc.states.push(s?.getAttribute('data-call-state'));
      const imgs = document.querySelectorAll('[data-testid="tutor-avatar"] img').length;
      vc.maxImgs = Math.max(vc.maxImgs, imgs); if (imgs > 0) vc.minImgs = vc.minImgs === 0 ? imgs : Math.min(vc.minImgs, imgs);
      return s?.getAttribute('data-call-state');
    });
    if (st) seenStates.add(st);
    await sleep(200);
  }

  const info = await page.evaluate(() => {
    const stage = document.querySelector('[data-testid="video-call-stage"]');
    const cs = (sel) => { const el = document.querySelector(sel); if (!el) return null; const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return { display: s.display, vis: s.visibility, w: Math.round(r.width), h: Math.round(r.height) }; };
    const fab = document.querySelector('#ahw-fab')?.getBoundingClientRect();
    const bug = document.querySelector('#bmn-bug-btn')?.getBoundingClientRect();
    const demo = document.querySelector('#yg-demo-dock')?.getBoundingClientRect();
    const status = document.querySelector('[data-testid="video-call-status"]');
    const statusCs = status ? getComputedStyle(status) : null;
    const pulses = stage ? [...stage.querySelectorAll('*')].filter((el) => /animate-pulse|animate-ping/.test(el.className || '')).length : -1;
    const btns = [...stage.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > innerHeight - 130; }).map((b) => { const r = b.getBoundingClientRect(); return { id: b.getAttribute('data-testid') || b.innerText.trim().slice(0, 12), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) }; });
    const hit = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    let btnOverlap = 0;
    for (let i = 0; i < btns.length; i += 1) for (let j = i + 1; j < btns.length; j += 1) {
      if ((btns[i].id === 'video-call-hold') || (btns[j].id === 'video-call-hold')) continue; // 위/아래 줄 버튼
      btnOverlap = Math.max(btnOverlap, hit(btns[i], btns[j]));
    }
    const outOfView = btns.filter((b) => b.x < 0 || b.right > innerWidth + 1).map((b) => b.id);
    const fabVisible = fab ? fab.width > 0 && fab.height > 0 : false;
    const stageZ = stage ? getComputedStyle(stage).zIndex : null;
    return {
      bodyClass: document.body.classList.contains('vc-modal-open'),
      ahwRoot: cs('#ahw-root'), bug: cs('#bmn-bug-btn'), demo: cs('#yg-demo-dock'),
      fabVisible, state: stage?.getAttribute('data-call-state'),
      statusBackdrop: statusCs ? (statusCs.backdropFilter || statusCs.webkitBackdropFilter) : null,
      pulses,
      listeningGlow: !!stage?.querySelector('[data-testid="tutor-avatar-listening-glow"]'),
      avatarImg: stage ? stage.querySelectorAll('[data-testid="tutor-avatar"] img').length : -1,
      sendHeard: !!document.querySelector('[data-testid="video-call-send-heard"]'),
      btns, btnOverlap, outOfView, stageZ,
      vc: window.__vc,
      overflowX: document.documentElement.scrollWidth - innerWidth,
    };
  });

  check(`@${w} 통화 중 body.vc-modal-open`, info.bodyClass === true, JSON.stringify({ bodyClass: info.bodyClass }));
  const hidden = (x) => !x || x.display === 'none' || x.w === 0 || x.h === 0;
  check(`@${w} 통화 중 우하단 AI·🐛·설치 버튼 숨김`, hidden(info.ahwRoot) && hidden(info.bug) && hidden(info.demo) && info.fabVisible === false, JSON.stringify({ ahw: info.ahwRoot, bug: info.bug, demo: info.demo, fabVisible: info.fabVisible }));
  check(`@${w} 상태 띠 backdrop-filter 없음`, !info.statusBackdrop || info.statusBackdrop === 'none', String(info.statusBackdrop));
  check(`@${w} 무대 안 animate-pulse/ping 0개`, info.pulses === 0, String(info.pulses));
  check(`@${w} 듣는중 테두리 항상 마운트(조건부 언마운트 없음)`, info.listeningGlow === true);
  check(`@${w} 아바타 img 언마운트 없음(제거 0회) · 무대 안 항상 1장`, info.vc.imgRemoved === 0 && info.vc.imgAdded <= 1 && info.avatarImg === 1, JSON.stringify({ imgAdded: info.vc.imgAdded, imgRemoved: info.vc.imgRemoved, stageImg: info.avatarImg }));
  check(`@${w} 말하기↔듣기 상태 전환 관찰`, [...seenStates].includes('speaking') && seenStates.size >= 2, `states=${[...seenStates].join(',')} · sendHeard=${info.sendHeard}`);
  const btnsOk = info.btnOverlap === 0 && info.outOfView.length === 0;
  check(`@${w} 하단 버튼 상호 겹침·화면 밖 없음`, btnsOk, JSON.stringify({ overlap: info.btnOverlap, out: info.outOfView, btns: info.btns.map((b) => `${b.id}[${b.x},${b.y},${b.w}x${b.h}]`) }));
  check(`@${w} 가로 넘침 없음`, info.overflowX <= 0, String(info.overflowX));
  await page.screenshot({ path: `${OUT}/call-${w}.png` });

  // 듣기 상태면 '말 끝 · 보내기' 가 있는지 (있으면 버튼 3개 겹침 없음까지 확인됨)
  // 통화 종료 → 원래 플로팅 버튼 복구
  await page.locator('[data-testid="video-call-end"]').click().catch(() => {});
  await sleep(500);
  const after = await page.evaluate(() => {
    const root = document.querySelector('#ahw-root'); const fab = document.querySelector('#ahw-fab');
    return { stage: !!document.querySelector('[data-testid="video-call-stage"]'), bodyClass: document.body.classList.contains('vc-modal-open'), ahwDisplay: root ? getComputedStyle(root).display : null, fabW: fab ? Math.round(fab.getBoundingClientRect().width) : null };
  });
  check(`@${w} 통화 종료 후 무대 닫힘·플로팅 버튼 복구`, !after.stage && !after.bodyClass && after.ahwDisplay !== 'none' && (after.fabW || 0) > 0, JSON.stringify(after));
  await ctx.close();
}

await run(375, 780);
await run(1280, 900);
check('콘솔/페이지 에러 0건', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(`\n=== ${report.checks.filter((c) => c.ok).length}/${report.checks.length} PASS · 실패 ${report.failures.length}`);
if (report.failures.length) { console.log(report.failures.join('\n')); process.exitCode = 1; }
