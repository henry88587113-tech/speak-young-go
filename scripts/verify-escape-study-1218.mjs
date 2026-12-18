/**
 * verify-escape-study-1218.mjs — 영고 방탈출 '공부(솔로) vs 대회(대결방)' 오답 분리 + 마이페이지 오답노트 검증
 *
 *   node scripts/verify-escape-study-1218.mjs                 # 라이브(gh-pages) 검증
 *   node scripts/verify-escape-study-1218.mjs http://127.0.0.1:4173/   # 로컬 dist 검증
 *
 * 확인 항목(주은 양 피드백 · 성헌님 확정 #40086):
 *  1) 혼자 공부(솔로): 오답 시 [확인]을 누르기 전까지 정답·해설 창이 유지되고, 확인 뒤 문 잠금 해제
 *  2) 결과 화면 '오답지'(틀린 문제·맞힌 문제 · 내 답·정답·해설)가 뜨고 탭이 바뀐다
 *  3) 틀린 방탈출 문제가 오답노트(+FSRS)에 자동 저장되고, 마이페이지(/my-report)와 오답노트에서 다시 공부할 수 있다
 *  4) 대결방(실시간 방): 오답 시 정답 비공개("틀렸어요!") + 1.5초 잠금 후 다시 열면 다른 새 문제
 *  5) 콘솔 에러 0건 · 스크린샷 저장
 */
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ARG_BASE = process.argv[2] || process.env.BASE || '';
const LIVE_BASE = 'https://henry88587113-tech.github.io/speak-young-go/';
const SHOTS = process.env.SHOTS || path.resolve('captures-escape-study-1218');
fs.mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME || '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';

let base = ARG_BASE || LIVE_BASE;
let server = null;
if (!ARG_BASE && process.env.LOCAL === '1') {
  const DIST = path.resolve('dist');
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json' };
  server = http.createServer((req, res) => {
    const clean = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    let file = path.join(DIST, clean === '/' ? 'index.html' : clean);
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
}
const BASE = base.endsWith('/') ? base : `${base}/`;
// GitHub Pages CDN 은 index.html 을 최대 10분 캐시한다 — 새 배포 직후 옛 화면을 받지 않게 쿼리로 캐시를 비운다.
const HOME = `${BASE}?v=${Date.now()}`;
console.log('검증 대상:', BASE);

const { chromium } = pw;
const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--mute-audio'] });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const KEY = { n: 'ArrowUp', s: 'ArrowDown', e: 'ArrowRight', w: 'ArrowLeft' };
const NOISE = /ERR_FAILED|ERR_BLOCKED|firestore|identitytoolkit|net::|Failed to load resource|TOO_MANY_ATTEMPTS|auth\/|Script error|google-analytics|gstatic|fonts\.googleapis|favicon/i;

async function walkTo(page, target) {
  for (let i = 0; i < 60; i += 1) {
    const st = await page.evaluate(() => window.younggoEscape.state());
    if (st.pos.x === target.x && st.pos.y === target.y) return true;
    const dir = await page.evaluate((t) => window.younggoEscape.nextStep(t), target);
    if (!dir) return false;
    await page.keyboard.press(KEY[dir]);
    await page.waitForTimeout(110);
  }
  return false;
}

async function walkToLockedDoor(page) {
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
    await page.waitForTimeout(110);
  }
  return (await page.locator('[data-testid="escape-quiz"]').count()) > 0;
}

async function answerWrong(page) {
  const quiz = await page.evaluate(() => window.younggoEscape.state().quiz);
  if (!quiz) return null;
  if (quiz.type === 'typing') {
    const input = page.locator('[data-testid="escape-quiz-typing-input"]');
    await input.click();
    await input.fill('');
    await page.keyboard.type('zzzz-wrong', { delay: 20 });
    await page.click('[data-testid="escape-quiz-submit"]');
  } else if (quiz.type === 'order') {
    const chips = page.locator('[data-testid="escape-quiz-order-chip"]');
    const n = await chips.count();
    for (let i = n - 1; i >= 0; i -= 1) await chips.nth(i).click();
    await page.click('[data-testid="escape-quiz-submit"]');
  } else {
    const opts = page.locator('[data-testid="escape-quiz-option"]');
    const texts = await opts.allTextContents();
    const idx = texts.findIndex((t) => t.replace(/\s+/g, ' ').trim() !== String(quiz.answer).replace(/\s+/g, ' ').trim());
    await opts.nth(idx < 0 ? 0 : idx).click();
  }
  await page.waitForTimeout(250);
  return quiz;
}

async function answerCorrect(page) {
  const quiz = await page.evaluate(() => window.younggoEscape.state().quiz);
  if (!quiz) return null;
  if (quiz.type === 'typing') {
    const input = page.locator('[data-testid="escape-quiz-typing-input"]');
    await input.click();
    await input.fill('');
    await page.keyboard.type(String(quiz.answer), { delay: 25 });
    await page.click('[data-testid="escape-quiz-submit"]');
  } else if (quiz.type === 'order') {
    const words = String(quiz.answer).replace(/[.,!?;:]/g, '').split(/\s+/).filter(Boolean);
    for (const word of words) {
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
    await opts.nth(i < 0 ? 0 : i).click();
  }
  await page.waitForTimeout(300);
  return quiz;
}

/** 열린 문제(보스 포함)를 모두 정답으로 통과한다 — 다음 단계(보스)는 1.1초 뒤 바뀐다. */
async function solveOpenQuiz(page) {
  for (let i = 0; i < 12; i += 1) {
    if (!(await page.locator('[data-testid="escape-quiz"]').count())) return true;
    const quiz = await page.evaluate(() => window.younggoEscape.state().quiz);
    if (!quiz) { await sleep(250); continue; }
    if (quiz.result === 'correct') { await sleep(1200); continue; }
    if (quiz.result === 'wrong') return false;
    await answerCorrect(page);
    await sleep(450);
  }
  return !(await page.locator('[data-testid="escape-quiz"]').count());
}

/* ───────────────────────── 1) 혼자 공부(솔로) ───────────────────────── */
const ctx = await browser.newContext({ viewport: { width: 430, height: 940 }, locale: 'ko-KR' });
const page = await ctx.newPage();
const errors = [];
const consoleErrors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  const text = m.text();
  if (NOISE.test(text)) return;
  consoleErrors.push(text);
  errors.push(text);
});

await page.goto(`${HOME}#/escape`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid="escape-page"]', { timeout: 60000 });
await page.click('[data-testid="escape-course-초등"]').catch(() => {});
await page.waitForTimeout(200);
await page.click('[data-testid="escape-start"]');
await page.waitForSelector('[data-testid="escape-play"]', { timeout: 30000 });
await page.waitForTimeout(500);

// ① 첫 문(객관식) — 일부러 오답
check('솔로 시작 → 첫 잠긴 문 열림', await walkToLockedDoor(page));
let q1 = await page.evaluate(() => window.younggoEscape.state().quiz);
check('솔로 모드 표시(study=true)', await page.evaluate(() => window.younggoEscape.state().study === true));
const wrongQuiz = await answerWrong(page);
const resText1 = (await page.locator('[data-testid="escape-quiz-result"]').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
check('솔로 오답 → 정답·해설 표시', /정답:/.test(resText1) && resText1.length > String(q1?.answer || '').length, resText1.slice(0, 80));
check('솔로 오답 → [확인] 버튼 표시', (await page.locator('[data-testid="escape-quiz-confirm"]').count()) === 1);
await page.screenshot({ path: path.join(SHOTS, 'syg-solo-wrong-confirm.png') });
await page.waitForTimeout(2600);
const stillOpen = (await page.locator('[data-testid="escape-quiz"]').count()) === 1 && (await page.locator('[data-testid="escape-quiz-confirm"]').count()) === 1;
check('솔로 오답 2.6초 뒤에도 창 유지([확인] 전 자동 닫힘 없음)', stillOpen);
const nbAfterWrong = await page.evaluate(() => JSON.parse(localStorage.getItem('yg_wrong_notebook_v1') || '[]'));
const fsrsAfterWrong = await page.evaluate(() => JSON.parse(localStorage.getItem('yg_fsrs_cards_v1') || '{}'));
const normP = (v) => String(v || '').replace(/\s+/g, ' ').trim();
const savedItem = nbAfterWrong.find((it) => it.gameType === 'escape' && normP(it.prompt) === normP(wrongQuiz?.prompt));
check('방탈출 오답이 오답노트에 자동 저장(내 답·정답·해설)', !!savedItem && savedItem.correct === wrongQuiz.answer && !!savedItem.userAnswer && !!savedItem.explanation, savedItem ? `정답="${savedItem.correct}"` : '없음');
check('오답노트에 FSRS 복습 카드 등록', !!(savedItem && fsrsAfterWrong.cards && fsrsAfterWrong.cards[savedItem.key]));

// [확인] → 창 닫힘 + 문 잠금 해제
await page.click('[data-testid="escape-quiz-confirm"]');
await page.waitForTimeout(400);
check('[확인] 누르면 오답 창이 닫힘', (await page.locator('[data-testid="escape-quiz"]').count()) === 0);
const reopen = await walkToLockedDoor(page);
const q1again = await page.evaluate(() => window.younggoEscape.state().quiz);
check('[확인] 뒤 문 잠금 해제 → 바로 다시 도전 가능', reopen && !!q1again, `다시 연 문제 ${q1again?.id}`);
check('솔로 재도전은 같은 문제로 공부', q1again?.id === q1?.id, `${q1?.id} → ${q1again?.id}`);
await solveOpenQuiz(page);
await page.waitForTimeout(1000);
check('정답 → 문 열림', (await page.evaluate(() => window.younggoEscape.state().doors)) >= 1);

// ② 남은 문들 — 타이핑 문 하나는 일부러 오답 → 확인 → 정답, 나머지(보스)도 풀기
let wrongTestedTyping = false;
for (let doorNo = 0; doorNo < 8; doorNo += 1) {
  const st = await page.evaluate(() => window.younggoEscape.state());
  if (st.screen !== 'play') break;
  if (!(await walkToLockedDoor(page))) break;
  const quiz = await page.evaluate(() => window.younggoEscape.state().quiz);
  if (!quiz) break;
  if (!wrongTestedTyping && quiz.type === 'typing') {
    await answerWrong(page);
    const res = (await page.locator('[data-testid="escape-quiz-result"]').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
    const confirmBtn = (await page.locator('[data-testid="escape-quiz-confirm"]').count()) === 1;
    await page.waitForTimeout(1800);
    const kept = (await page.locator('[data-testid="escape-quiz"]').count()) === 1;
    check('타이핑 문 오답 → 정답·해설 + [확인], 자동 닫힘 없음', confirmBtn && kept && /정답:/.test(res), res.slice(0, 70));
    await page.screenshot({ path: path.join(SHOTS, 'syg-solo-typing-wrong.png') });
    if (confirmBtn) await page.click('[data-testid="escape-quiz-confirm"]');
    await page.waitForTimeout(300);
    wrongTestedTyping = true;
    if (!(await walkToLockedDoor(page))) break;
  }
  const solved = await solveOpenQuiz(page);
  if (!solved) break;
  await page.waitForTimeout(1000);
}

// 탈출구로 걸어가 결과 화면까지
for (let i = 0; i < 200; i += 1) {
  const st = await page.evaluate(() => window.younggoEscape.state());
  if (st.screen === 'result') break;
  if (st.quiz) { await solveOpenQuiz(page); continue; }
  const lvl = await page.evaluate(() => window.younggoEscape.level());
  const dir = await page.evaluate((t) => window.younggoEscape.nextStep(t), lvl.exit);
  if (!dir) break;
  await page.keyboard.press(KEY[dir]);
  await page.waitForTimeout(110);
}
await page.waitForSelector('[data-testid="escape-result"]', { timeout: 15000 }).catch(() => {});
const onResult = (await page.locator('[data-testid="escape-result"]').count()) === 1;
check('탈출 → 결과 화면 도착', onResult);

// ② 결과 화면 오답지
const sheet = (await page.locator('[data-testid="escape-review-sheet"]').count()) === 1;
check("결과 화면 '오답지' 표시", sheet);
const stateLog = await page.evaluate(() => window.younggoEscape.state().log || []);
const wrongCount = stateLog.filter((x) => !x.ok).length;
const correctCount = stateLog.filter((x) => x.ok).length;
const wrongTabText = (await page.locator('[data-testid="escape-review-tab-wrong"]').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
const correctTabText = (await page.locator('[data-testid="escape-review-tab-correct"]').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
check('오답지 탭에 틀린·맞힌 문제 수 표시', wrongTabText.includes(String(wrongCount)) && correctTabText.includes(String(correctCount)), `${wrongTabText} / ${correctTabText}`);
const wrongItems = await page.locator('[data-testid="escape-review-item"]').count();
check('오답지 틀린 문제 목록 표시(내 답·정답·해설)', wrongItems === wrongCount && wrongCount >= 1, `${wrongItems}개 / 기대 ${wrongCount}`);
const firstItemText = wrongItems ? (await page.locator('[data-testid="escape-review-item"]').first().textContent()).replace(/\s+/g, ' ').trim() : '';
check('오답지 항목에 내 답·정답·해설 포함', /내 답/.test(firstItemText) && /정답/.test(firstItemText) && /해설/.test(firstItemText), firstItemText.slice(0, 90));
await page.screenshot({ path: path.join(SHOTS, 'syg-result-review-wrong.png'), fullPage: false });
await page.click('[data-testid="escape-review-tab-correct"]');
await page.waitForTimeout(200);
const correctItems = await page.locator('[data-testid="escape-review-item"]').count();
check('오답지 맞힌 문제 탭 전환', correctItems === correctCount && correctCount >= 1, `${correctItems}개 / 기대 ${correctCount}`);
await page.screenshot({ path: path.join(SHOTS, 'syg-result-review-correct.png') });

// ③ 마이페이지 오답노트 연동
await page.click('[data-testid="escape-review-to-notebook"]');
await page.waitForSelector('[data-testid="wrong-notebook-page"]', { timeout: 15000 });
const escapeNotes = await page.locator('[data-testid="wrong-note-item"]').count();
check('오답노트 페이지에 방탈출 오답 목록', escapeNotes >= 1 && (await page.locator('[data-testid="wrong-note-item"]').first().textContent()).includes('방탈출'), `${escapeNotes}건`);
await page.screenshot({ path: path.join(SHOTS, 'syg-wrong-notebook-escape.png') });
const startReview = page.locator('[data-testid="start-wrong-review"]');
check('오답노트 복습 시작 버튼 활성', (await startReview.count()) === 1 && (await startReview.isEnabled()));
await startReview.click();
await page.waitForSelector('[data-testid="wrong-review-quiz"]', { timeout: 10000 }).catch(() => {});
check('방탈출 오답 복습 퀴즈 진입', (await page.locator('[data-testid="wrong-review-quiz"]').count()) === 1);
await page.screenshot({ path: path.join(SHOTS, 'syg-wrong-review-quiz.png') });

// 마이페이지(/my-report)
await page.goto(`${HOME}#/my-report`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
const card = (await page.locator('[data-testid="mypage-wrong-notebook-card"]').count()) === 1;
const escCountText = (await page.locator('[data-testid="mypage-escape-wrong-count"]').textContent().catch(() => '')).trim();
check('마이페이지에 오답노트 카드 + 방탈출 오답 수', card && /방탈출\s*[1-9]\d*문항/.test(escCountText), escCountText);
await page.screenshot({ path: path.join(SHOTS, 'syg-mypage-wrong-card.png') });
if (card) {
  await page.click('[data-testid="mypage-escape-review-link"]');
  await page.waitForTimeout(800);
  const itemCount = await page.locator('[data-testid="wrong-note-item"]').count();
  check('마이페이지 → 방탈출 오답만 보기로 이동', page.url().includes('wrong-notebook') && itemCount >= 1, page.url());
}

check('솔로·마이페이지 흐름 콘솔 에러 0건', errors.length === 0, errors.slice(0, 3).join(' | '));
await ctx.close();

/* ───────────────────────── 2) 대결방(실시간 방) ───────────────────────── */
try {
  const hostCtx = await browser.newContext({ viewport: { width: 430, height: 940 }, locale: 'ko-KR' });
  const guestCtx = await browser.newContext({ viewport: { width: 430, height: 940 }, locale: 'ko-KR' });
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
  const roomErrors = [];
  for (const p of [host, guest]) {
    p.on('pageerror', (e) => roomErrors.push(e.message));
    p.on('console', (m) => {
      if (m.type() !== 'error') return;
      const text = m.text();
      if (NOISE.test(text)) return;
      roomErrors.push(text);
    });
  }
  await host.goto(`${HOME}#/escape`, { waitUntil: 'domcontentloaded' });
  await host.waitForSelector('[data-testid="escape-page"]', { timeout: 60000 });
  await host.click('[data-testid="escape-course-초등"]').catch(() => {});
  await host.locator('details').first().evaluate((el) => { el.open = true; });
  await host.waitForTimeout(300);
  await host.click('[data-testid="escape-create-room"]');
  await host.waitForSelector('[data-testid="escape-lobby"]', { timeout: 20000 });
  const code = (await host.locator('[data-testid="escape-room-code"]').textContent()).trim();
  check('대결방 생성(방 코드 발급)', code.length === 6, code);

  await guest.goto(`${HOME}#/escape?room=${code}`, { waitUntil: 'domcontentloaded' });
  await guest.waitForSelector('[data-testid="escape-lobby"]', { timeout: 20000 });
  await host.waitForTimeout(1600);
  await host.click('[data-testid="escape-lobby-start"]');
  await host.waitForSelector('[data-testid="escape-play"]', { timeout: 20000 });
  await guest.waitForSelector('[data-testid="escape-play"]', { timeout: 20000 });
  await sleep(3600); // 3·2·1 카운트다운

  check('대결방에서 study=false(대회 모드)', await host.evaluate(() => window.younggoEscape.state().study === false));
  check('대결방 첫 잠긴 문 열림', await walkToLockedDoor(host));
  const rq = await host.evaluate(() => window.younggoEscape.state().quiz);
  const answered = await answerWrong(host);
  const duelText = (await host.locator('[data-testid="escape-quiz-result"]').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
  check('대결방 오답 → "틀렸어요!"만 안내', duelText === '틀렸어요!' || (duelText.includes('틀렸어요!') && !duelText.includes('정답:') && !duelText.includes(answered?.why || '###')), duelText.slice(0, 60));
  check('대결방 오답 → 정답/해설 미노출', (await host.locator('[data-testid="escape-quiz-answer"]').count()) === 0 && (await host.locator('[data-testid="escape-quiz-confirm"]').count()) === 0);
  const answerIdx = await host.locator('[data-testid="escape-quiz-option"][data-is-answer="true"]').count();
  check('대결방 오답 → 정답 보기 표시 없음(4지선다)', answered?.type !== 'choice' || answerIdx === 0, `data-is-answer=true ${answerIdx}개`);
  await host.screenshot({ path: path.join(SHOTS, 'syg-duel-wrong.png') });
  await sleep(1900);
  check('대결방 오답 → 1.5초 뒤 자동으로 닫힘', (await host.locator('[data-testid="escape-quiz"]').count()) === 0);
  await walkToLockedDoor(host);
  const rq2 = await host.evaluate(() => window.younggoEscape.state().quiz);
  check('대결방 재도전 → 다른 새 문제 출제', !!rq2 && rq2.id !== rq?.id && rq2.prompt !== rq?.prompt, `${rq?.id} → ${rq2?.id}`);
  await host.screenshot({ path: path.join(SHOTS, 'syg-duel-new-question.png') });
  check('대결방 흐름 콘솔 에러 0건', roomErrors.length === 0, roomErrors.slice(0, 3).join(' | '));
  await hostCtx.close();
  await guestCtx.close();
} catch (e) {
  check('대결방 검증', false, `예외: ${e.message}`);
}

await browser.close();
if (server) server.close();

const failed = results.filter((r) => !r.ok);
console.log('\n────────────────────────────────────────────');
console.log(`영고 방탈출 공부/대회 검증: ${results.length - failed.length}/${results.length} PASS · FAIL ${failed.length}`);
if (failed.length) failed.forEach((f) => console.log(`  ✗ ${f.name} — ${f.detail}`));
process.exit(failed.length ? 1 : 0);
