// 진입 동선·다국어 확인 — 상단 메뉴(학습하기) 안의 [⚔️ 실시간 대결·중계] · 게임 목록 카드 · 영어 중계화면
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = process.argv[2] || 'https://henry88587113-tech.github.io/speak-young-go/';
const OUT = path.resolve(process.argv[3] || 'qa-battle-1217/live');
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (n, ok, extra = '') => {
  results.push({ n, ok });
  console.log(`${ok ? '✅' : '❌'} ${n}${extra ? ` — ${extra}` : ''}`);
};

const browser = await pw.chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

/* 1) 상단 메뉴 드롭다운 */
{
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ko-KR' });
  const p = await c.newPage();
  await p.goto(`${BASE}#/games`, { waitUntil: 'load' });
  await p.waitForSelector('text=학습하기', { timeout: 30000 });
  const learn = p.locator('button:has-text("학습하기"), a:has-text("학습하기")').first();
  await learn.click();
  await p.waitForTimeout(700);
  const body = (await p.locator('body').innerText()).replace(/\s+/g, ' ');
  check('상단 메뉴(학습하기)에 [실시간 대결·중계]', body.includes('실시간 대결·중계'), body.slice(0, 120));
  await p.screenshot({ path: path.join(OUT, 'nav-menu-battle.png') });
  await learn.click().catch(() => undefined);
  await p.waitForTimeout(300);
  /* 2) 게임 목록 카드 */
  const hubText = (await p.locator('body').innerText()).replace(/\s+/g, ' ');
  check('게임 목록에 ⚔️ 실시간 대결·중계 카드', hubText.includes('실시간 대결·중계'), '');
  await p.screenshot({ path: path.join(OUT, 'gamelist-battle-card.png') });
  const card = p.locator('[data-testid="hub-battle"]');
  check('카드 클릭 위치 존재', (await card.count()) === 1);
  await card.click();
  await p.waitForSelector('[data-testid="battle-create-card"]', { timeout: 30000 });
  check('카드를 누르면 #/battle 로 이동', p.url().includes('#/battle'), p.url());
  await c.close();
}

/* 3) 영어 화면 확인 — 학생 입장 화면 문구가 영어로 */
{
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US' });
  const p = await c.newPage();
  await p.goto(`${BASE}#/battle/j/NOTFND`, { waitUntil: 'load' });
  await p.waitForTimeout(4000);
  const t = (await p.locator('body').innerText()).replace(/\s+/g, ' ');
  check('영어 로케일 학생 화면 — 영어 안내', /Room not found|closed|code/i.test(t), t.slice(0, 100));
  await c.close();
}

/* 4) 영어 중계화면(방 없음) + 로비 영어 */
{
  const c = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'en-US' });
  const p = await c.newPage();
  await p.goto(`${BASE}#/battle/s/NOTFND`, { waitUntil: 'load' });
  await p.waitForTimeout(3500);
  const t = (await p.locator('body').innerText()).replace(/\s+/g, ' ');
  check('영어 로케일 중계화면 — 영어 안내', /Room not found/i.test(t), t.slice(0, 100));
  /* 중계화면에서는 우하단 AI 도우미·신고 버튼·데모 독을 숨긴다(줌 화면 공유 가림 방지) */
  await p.goto(`${BASE}#/battle/s/NOTFND?x=1`, { waitUntil: 'load' });
  await p.waitForTimeout(2500);
  const hidden = await p.evaluate(() => {
    const ids = ['ahw-root', 'bmn-bug-btn', 'yg-demo-dock'];
    return ids.map((id) => {
      const el = document.getElementById(id);
      if (!el) return { id, exists: false, display: null, visible: false };
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return { id, exists: true, display: cs.display, visible: cs.display !== 'none' && r.width > 0 };
    });
  });
  check('중계화면에서 AI·신고·데모 버튼 숨김',
    hidden.every((h) => !h.visible),
    hidden.map((h) => `${h.id}:${h.exists ? h.display : '없음'}`).join(' '));
  await p.goto(`${BASE}#/battle`, { waitUntil: 'load' });
  await p.waitForSelector('[data-testid="battle-create-button"]', { timeout: 30000 });
  const lb = (await p.locator('body').innerText()).replace(/\s+/g, ' ');
  check('영어 로비 — 영어 문구', /Live battle room/.test(lb) && /Create room/i.test(lb), lb.slice(0, 90));
  await p.screenshot({ path: path.join(OUT, 'lobby-en-1280.png') });
  await c.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n결과: ${results.length - failed.length}/${results.length}`);
if (failed.length) process.exit(1);
