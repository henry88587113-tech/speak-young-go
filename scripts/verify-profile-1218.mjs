// verify-profile-1218.mjs — 강사 프로필 작성 화면(사진 업로드·X 취소·임시저장·번역키) 검증
// 사용: BASE=http://127.0.0.1:8232 node scripts/verify-profile-1218.mjs [outDir]
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = (process.env.BASE || 'http://127.0.0.1:8232').replace(/\/$/, '');
const OUT = process.argv[2] || '/workspace/work/syg-work/captures-verify-profile-1218';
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
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', isMobile: true, hasTouch: true });
await ctx.addInitScript(() => {
  try { localStorage.setItem('younggo_demo_role_v3', 'instructor'); localStorage.removeItem('younggo_session_user_v1'); } catch (e) { /* noop */ }
});
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource|net::ERR|403|404/i.test(m.text())) errors.push(m.text()); });

await page.goto(`${BASE}/#/instructor/profile-setup`, { waitUntil: 'domcontentloaded' });
await sleep(1800);

const heading = await page.locator('text=강사 프로필 작성').count();
check('강사 프로필 작성 화면 열림', heading > 0, (await page.evaluate(() => document.body.innerText)).slice(0, 100).replace(/\s+/g, ' '));

/* ① 큰 사진(13.85MB 노이즈 PNG) → 512px JPEG 로 자동 압축·업로드 */
const input = page.locator('[data-testid="profile-photo-input"]');
await input.setInputFiles('/workspace/tmp/profile-test-noise.png');
await page.waitForSelector('[data-testid="profile-photo-preview"] img', { timeout: 15000 }).catch(() => {});
const photo = await page.evaluate(() => {
  const img = document.querySelector('[data-testid="profile-photo-preview"] img');
  return img ? { w: img.naturalWidth, h: img.naturalHeight, srcHead: img.src.slice(0, 24), len: img.src.length } : null;
});
check('13.85MB 사진 업로드 성공·미리보기 표시', !!photo, JSON.stringify(photo && { ...photo, srcHead: photo.srcHead }));
check('512px 이하 JPEG 로 자동 축소', !!photo && photo.w <= 512 && photo.h <= 512 && photo.srcHead.startsWith('data:image/jpeg'), JSON.stringify(photo && { w: photo.w, h: photo.h, head: photo.srcHead }));
const draftAfterUpload = await page.evaluate(() => {
  const keys = Object.keys(localStorage).filter((k) => k.startsWith('younggo_instructor_profile_draft_v1'));
  return keys.length;
});

/* ② X 취소 버튼 */
check('사진 X(삭제) 버튼 표시', (await page.locator('[data-testid="profile-photo-remove"]').count()) === 1);
await page.locator('[data-testid="profile-photo-remove"]').click();
await sleep(200);
const removed = await page.evaluate(() => !document.querySelector('[data-testid="profile-photo-preview"] img'));
check('X 누르면 선택한 사진 지워짐', removed);

/* ③ 20MB 초과 파일은 안내 */
await input.setInputFiles('/workspace/tmp/profile-test-huge.jpg');
await sleep(800);
const errText = await page.locator('[data-testid="profile-photo-error"]').innerText().catch(() => '');
check('20MB 초과 파일 안내(업로드 실패 없음)', /20MB/.test(errText), errText);

/* 다시 사진 올리고 이름 입력 → 임시저장 */
await input.setInputFiles('/workspace/tmp/profile-test-big.jpg');
await page.waitForSelector('[data-testid="profile-photo-preview"] img', { timeout: 10000 }).catch(() => {});
await page.locator('input[placeholder="홍길동"]').fill('김지은');
await page.locator('[data-testid="profile-draft-save"]').click();
await sleep(300);
const notice1 = await page.locator('[data-testid="profile-draft-notice"]').innerText().catch(() => '');
check('임시저장 버튼 → 저장 안내 표시', /임시저장/.test(notice1), notice1);

/* 새로고침 → 임시저장 복원 */
await page.reload({ waitUntil: 'domcontentloaded' });
await sleep(1500);
const restored = await page.evaluate(() => {
  const name = document.querySelector('input[placeholder="홍길동"]')?.value || '';
  const img = document.querySelector('[data-testid="profile-photo-preview"] img');
  const notice = document.querySelector('[data-testid="profile-draft-notice"]')?.innerText || '';
  return { name, hasPhoto: !!img, notice };
});
check('새로고침 뒤 이름·사진·단계 복원', restored.name === '김지은' && restored.hasPhoto, JSON.stringify(restored));

/* 임시저장본이 있으면 작성 완료(제출) 후 정리되는지 — 나머지 필수칸 채우고 제출 */
await page.locator('input[placeholder="010-0000-0000"]').fill('010-1111-2222');
await page.locator('input[type="date"]').fill('1990-05-05');
await page.locator('button:has-text("다음 단계")').click();
await sleep(200);
await page.locator('textarea').first().fill('영어 회화를 쉽고 재미있게 가르칩니다.');
await page.locator('button:has-text("파닉스/기초회화")').click();
await page.locator('button:has-text("다음 단계")').click();
await sleep(200);
await page.locator('button:has-text("다음 단계")').click();
await sleep(200);
await page.locator('input[type="checkbox"]').check();
await page.locator('button:has-text("프로필 제출하기")').click();
await sleep(1200);
const afterSubmit = await page.evaluate(() => {
  const keys = Object.keys(localStorage).filter((k) => k.startsWith('younggo_instructor_profile_draft_v1'));
  const body = document.body.innerText;
  return { draftKeys: keys.length, done: body.includes('프로필 제출 완료') };
});
check('제출 완료 후 임시저장본 삭제', afterSubmit.done && afterSubmit.draftKeys === 0, JSON.stringify(afterSubmit));

/* ④ 번역 키 노출 점검 — 화면에 'common.optional' 같은 점 표기 키가 그대로 있는지 */
const rawKey = await page.evaluate(() => {
  const m = document.body.innerText.match(/\b(common|role|set|tutor|study|profile)\.[a-zA-Z][a-zA-Z0-9.]*/);
  return m ? m[0] : '';
});
check('화면에 번역 키 원문 노출 없음', rawKey === '', rawKey);

await page.screenshot({ path: `${OUT}/profile-390.png` });
check('콘솔/페이지 에러 0건', errors.length === 0, errors.slice(0, 5).join(' | '));

await browser.close();
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(`\n=== ${report.checks.filter((c) => c.ok).length}/${report.checks.length} PASS · 실패 ${report.failures.length}`);
if (report.failures.length) { console.log(report.failures.join('\n')); process.exitCode = 1; }
