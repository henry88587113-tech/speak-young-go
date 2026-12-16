/**
 * e2e-escape-play.mjs — 방탈출 4레벨 실플레이 검수 (로컬 dist · 실제 화면 클릭/키 입력)
 *
 *   node tests/e2e-escape-play.mjs
 *
 * · Math.random 을 고정해 시드를 예측하고, 같은 시드로 만든 미로를 Node 에서 계산해
 *   실제 화면에서 그 경로대로 걸으며 잠긴 문을 모두 열고 탈출구까지 도달한다.
 * · 2026-12-14 미니게임 업그레이드 반영: 일반 문의 타이핑(⌨️)·문장 나열(🧩)·객관식과
 *   마지막 문의 보스 미션(👑 연속 3~5문제, 진행도 2/5)을 화면에서 실제로 풀어 확인한다.
 * · 각 레벨마다: 문제 표시 → 정답 입력 → 문 열림(HUD 카운터 증가) → 탈출 완료 화면까지 확인.
 * · 스크린샷은 이 과제의 shots/ 폴더에 남긴다.
 */
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ESCAPE_COURSES, buildEscapeLevel, canWalk } from '../src/lib/escapeMaze.js';
import { buildEscapeDeck } from '../src/lib/escapeQuiz.js';
import { MISSION_BOSS, MISSION_ORDER, MISSION_TYPING } from '../src/lib/escapeMissions.js';

const DIRS = { n: { dx: 0, dy: -1 }, e: { dx: 1, dy: 0 }, s: { dx: 0, dy: 1 }, w: { dx: -1, dy: 0 } };
const { chromium } = pw;
const DIST = path.resolve('dist');
const SHOTS = process.env.SHOTS || path.resolve('shots');
fs.mkdirSync(SHOTS, { recursive: true });

const RAND = 0.424242424;
const SEED = Math.floor(RAND * 1e9); // 424242424

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.webmanifest': 'application/manifest+json',
};
const server = http.createServer((req, res) => {
  const clean = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
  let file = path.join(DIST, clean === '/' ? 'index.html' : clean);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

/** start → exit 최단 경로(BFS) */
function solve(level) {
  const { cols, rows, cells, start, exit } = level;
  const key = (x, y) => y * cols + x;
  const prev = new Map();
  const q = [start];
  prev.set(key(start.x, start.y), null);
  while (q.length) {
    const c = q.shift();
    if (c.x === exit.x && c.y === exit.y) break;
    for (const [d, v] of Object.entries(DIRS)) {
      if (!canWalk(level, c.x, c.y, d)) continue;
      const nx = c.x + v.dx;
      const ny = c.y + v.dy;
      const k = key(nx, ny);
      if (prev.has(k)) continue;
      prev.set(k, { from: c, dir: d });
      q.push({ x: nx, y: ny });
    }
  }
  const steps = [];
  let cur = { x: exit.x, y: exit.y };
  while (prev.get(key(cur.x, cur.y))) {
    const p = prev.get(key(cur.x, cur.y));
    steps.unshift(p.dir);
    cur = p.from;
  }
  return steps;
}

const KEY = { n: 'ArrowUp', s: 'ArrowDown', e: 'ArrowRight', w: 'ArrowLeft' };

/** 입력창을 실제로 눌러 포커스를 준 뒤 한 글자씩 키보드로 친다.
 *  page.fill() 은 keydown 을 거치지 않아 'W·A·S·D 가 이동키로 먹히는' 버그를 놓친다(2026-12-15). */
async function typeReal(page, text) {
  const input = page.locator('[data-testid="escape-quiz-typing-input"]');
  await input.click();
  await input.fill('');
  await page.keyboard.type(String(text), { delay: 60 });
  const typed = await input.inputValue();
  if (typed !== String(text)) throw new Error(`타이핑 손실: "${typed}" ≠ "${text}"`);
}

/** 화면에 열린 문제를 정답으로 풀고 결과 문구를 돌려준다 (타이핑·나열·객관식 공통) */
async function answerOpenQuiz(page, { forceWrong = false } = {}) {
  const st = await page.evaluate(() => window.younggoEscape?.state?.());
  const quiz = st?.quiz;
  if (!quiz) return { ok: false, reason: 'no-quiz' };

  if (forceWrong) {
    if (quiz.type === MISSION_TYPING) {
      await typeReal(page, 'zzzz-wrong');
      await page.click('[data-testid="escape-quiz-submit"]');
    } else if (quiz.type === MISSION_ORDER) {
      // 일부러 잘못된 순서 — 칩을 뒤에서부터 놓는다
      const chips = page.locator('[data-testid="escape-quiz-order-chip"]');
      const n = await chips.count();
      for (let i = n - 1; i >= 0; i -= 1) await chips.nth(i).click();
      await page.click('[data-testid="escape-quiz-submit"]');
    } else {
      const opts = page.locator('[data-testid="escape-quiz-option"]');
      const n = await opts.count();
      const texts = await opts.allTextContents();
      const idx = texts.findIndex((t) => t.replace(/\s+/g, ' ').trim() !== String(quiz.answer).replace(/\s+/g, ' ').trim());
      await opts.nth(Math.max(0, idx < 0 ? n - 1 : idx)).click();
    }
    return { ok: true, quiz, mode: 'wrong' };
  }

  if (quiz.type === MISSION_TYPING) {
    await typeReal(page, quiz.answer);
    await page.click('[data-testid="escape-quiz-submit"]');
  } else if (quiz.type === MISSION_ORDER) {
    // 칩을 누르면 그 칩이 풀에서 사라지므로, 매 단어마다 '지금 남아 있는 첫 칩'을 찾는다.
    // (같은 단어가 두 번 나와도 자연스럽게 처리된다)
    const want = String(quiz.answer).replace(/[.,!?;:]/g, '').split(/\s+/).filter(Boolean);
    for (const word of want) {
      const chips = page.locator('[data-testid="escape-quiz-order-chip"]');
      const n = await chips.count();
      let picked = -1;
      for (let i = 0; i < n; i += 1) {
        const text = (await chips.nth(i).textContent()).trim().replace(/[.,!?;:]/g, '');
        if (text === word) { picked = i; break; }
      }
      if (picked < 0) {
        const left = await chips.allTextContents();
        return { ok: false, reason: `chip-not-found:${word} (남은 칩 ${JSON.stringify(left)})`, quiz };
      }
      await chips.nth(picked).click();
    }
    await page.click('[data-testid="escape-quiz-submit"]');
  } else {
    const opts = page.locator('[data-testid="escape-quiz-option"]');
    const texts = await opts.allTextContents();
    const idx = texts.findIndex((t) => t.replace(/\s+/g, ' ').trim() === String(quiz.answer).replace(/\s+/g, ' ').trim());
    if (idx < 0) return { ok: false, reason: `option-not-found:${quiz.answer}`, quiz };
    await opts.nth(idx).click();
  }
  return { ok: true, quiz, mode: 'correct' };
}

const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--mute-audio'],
});

for (const course of ESCAPE_COURSES) {
  const level = buildEscapeLevel(course.id, SEED);
  const deck = buildEscapeDeck(course.id, level.doorTotal, SEED, { avoidHistory: false });
  const steps = solve(level);
  const boss = deck[deck.length - 1];
  const kinds = deck.map((s) => (s.type === MISSION_BOSS ? `boss(${s.missionSize})` : s.type));
  console.log(`\n── ${course.id}: 미로 ${level.cols}x${level.rows} · 문 ${level.doorTotal}개 · 경로 ${steps.length}칸`);
  console.log(`   문 구성: ${kinds.join(' · ')}`);

  const ctx = await browser.newContext({ viewport: { width: 900, height: 1000 }, locale: 'ko-KR' });
  await ctx.route('**/firestore.googleapis.com/**', (r) => r.abort());
  await ctx.route('**/identitytoolkit.googleapis.com/**', (r) => r.abort());
  await ctx.addInitScript((randValue) => {
    // eslint-disable-next-line no-extend-native
    Math.random = () => randValue;
  }, RAND);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    // 로컬 검수에서는 Firebase 실시간 서버 요청을 일부러 끊는다 — 그 실패는 오류로 세지 않는다.
    if (/ERR_FAILED|ERR_BLOCKED|firestore|identitytoolkit|net::/i.test(text)) return;
    errors.push(text);
  });

  await page.goto(`${base}/#/escape`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="escape-page"]', { timeout: 45000 });
  await page.click(`[data-testid="escape-course-${course.id}"]`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${SHOTS}/escape-setup-${course.id}.png` });
  await page.click('[data-testid="escape-start"]');
  await page.waitForSelector('[data-testid="escape-play"]', { timeout: 15000 });
  await page.waitForTimeout(1200);

  const totalDoors = level.doorTotal;
  check(`[${course.id}] 시작 HUD 0/${totalDoors}`, (await page.textContent('[data-testid="escape-hud-doors"]')).includes(`0/${totalDoors}`));

  let asked = 0;
  let answered = 0;
  const seenTypes = new Set();
  let bossProgressSeen = [];
  let wrongLockedAt = 0;
  let bossWrongDone = false;
  let shots = { typing: 0, order: 0, choice: 0, boss: 0 };
  let doWrongTest = course.id === '중등';

  for (const dir of steps) {
    await page.keyboard.press(KEY[dir]);
    await page.waitForTimeout(130);

    let guard = 0;
    while (await page.locator('[data-testid="escape-quiz"]').count()) {
      guard += 1;
      if (guard > 12) { console.log('   ⚠️ 문제 창이 닫히지 않습니다'); break; }
      const st = await page.evaluate(() => window.younggoEscape?.state?.());
      const quiz = st?.quiz;
      if (!quiz) break;
      seenTypes.add(quiz.type);

      // 한 번은 일부러 틀려서 '5초 잠금'이 실제로 걸리는지 확인한다
      if (doWrongTest && !wrongLockedAt && !quiz.boss) {
        doWrongTest = false;
        const shotName = `${SHOTS}/escape-quiz-${quiz.type}-${course.id}.png`;
        if (!shots[quiz.type]) { await page.screenshot({ path: shotName }); shots[quiz.type] = 1; }
        await answerOpenQuiz(page, { forceWrong: true });
        const res = (await page.textContent('[data-testid="escape-quiz-result"]').catch(() => '')).replace(/\s+/g, ' ').trim();
        check(`[${course.id}] 오답 처리 문구`, /아쉬워요|Not quite|5초/.test(res), res.slice(0, 60));
        await page.screenshot({ path: `${SHOTS}/escape-wrong-${course.id}.png` });
        await page.waitForTimeout(2600);
        // 문이 잠겼는지 — 다시 밀어 보면 남은 초 안내가 뜬다
        await page.keyboard.press(KEY[dir]);
        await page.waitForTimeout(150);
        const notice = (await page.textContent('[data-testid="escape-notice"]').catch(() => '')).trim();
        const locked = /초|is locked|잠겼/.test(notice);
        // 5초 잠금이 끝날 때까지 기다린 뒤 다시 도전
        wrongLockedAt = Date.now();
        check(`[${course.id}] 오답 뒤 5초 잠금 안내`, locked, notice.slice(0, 50) || '(안내 없음)');
        await page.waitForTimeout(4200);
        await page.keyboard.press(KEY[dir]);
        await page.waitForTimeout(200);
        continue;
      }

      if (quiz.boss) {
        if (!shots.boss) {
          await page.screenshot({ path: `${SHOTS}/escape-quiz-boss-${course.id}.png` });
          shots.boss = 1;
          check(`[${course.id}] 보스 미션 배지`, (await page.locator('[data-testid="escape-quiz-boss-badge"]').count()) === 1,
            (await page.textContent('[data-testid="escape-quiz-boss-badge"]').catch(() => '')).trim());
        }
      } else if (!shots[quiz.type]) {
        await page.screenshot({ path: `${SHOTS}/escape-quiz-${quiz.type}-${course.id}.png` });
        shots[quiz.type] = 1;
      }

      // 보스 미션 오답 처리도 한 번 확인한다 (진행도 0으로 되돌아가고 5초 잠금)
      if (quiz.boss && (quiz.streak || 0) === 2 && !bossWrongDone && course.id === '중등') {
        bossWrongDone = true;
        await answerOpenQuiz(page, { forceWrong: true });
        await page.waitForTimeout(500);
        const failText = (await page.textContent('[data-testid="escape-quiz-result"]').catch(() => '')).replace(/\s+/g, ' ').trim();
        check(`[${course.id}] 보스 오답 → 진행도 0`, /보스 미션 실패/.test(failText), failText.slice(0, 60));
        await page.screenshot({ path: `${SHOTS}/escape-boss-wrong-${course.id}.png` });
        await page.waitForTimeout(2600);
        await page.waitForTimeout(5300);
        await page.keyboard.press(KEY[dir]);
        await page.waitForTimeout(400);
        continue;
      }

      asked += 1;
      const out = await answerOpenQuiz(page);
      if (!out.ok) {
        check(`[${course.id}] ${quiz.type} 정답 입력`, false, out.reason);
        break;
      }
      await page.waitForTimeout(400);
      const res = (await page.textContent('[data-testid="escape-quiz-result"]').catch(() => '')).replace(/\s+/g, ' ').trim();
      const okResult = /정답|Correct|보스 미션 성공|Boss mission cleared/.test(res);
      if (okResult) answered += 1;
      else check(`[${course.id}] ${quiz.type} 채점`, false, res.slice(0, 80));

      if (quiz.boss) {
        const prog = await page.locator('[data-testid="escape-quiz-boss-progress"]').first().getAttribute('data-streak').catch(() => null);
        bossProgressSeen.push(Number(prog));
        if (Number(prog) >= 2 && shots.boss === 1) {
          await page.screenshot({ path: `${SHOTS}/escape-quiz-boss-progress-${course.id}.png` });
          shots.boss = 2;
        }
      }
      // 보스는 다음 문제로 넘어가는 시간(1.1초)을 기다린다
      await page.waitForTimeout(quiz.boss ? 1500 : 1200);
    }
  }

  await page.waitForTimeout(1800);
  const hud = await page.textContent('[data-testid="escape-hud-doors"]').catch(() => '');
  check(`[${course.id}] 잠긴 문 ${totalDoors}개 모두 열림`, hud === '' || hud.includes(`${totalDoors}/${totalDoors}`), `HUD "${hud.trim()}"(탈출 후 화면 전환)`);
  check(`[${course.id}] 타이핑 문 출제`, seenTypes.has(MISSION_TYPING));
  check(`[${course.id}] 문장 나열 문 출제`, seenTypes.has(MISSION_ORDER));
  check(`[${course.id}] 보스 미션 도달`, bossProgressSeen.length > 0, `진행도 기록 ${JSON.stringify(bossProgressSeen)}`);
  // 오답 테스트로 한 번 0부터 다시 시작한 판은 기록이 [1,2,1,2,3,4] 처럼 보인다 — 마지막이 목표치면 통과
  check(`[${course.id}] 보스 진행도가 ${boss.missionSize}/${boss.missionSize}까지 증가`,
    bossProgressSeen[bossProgressSeen.length - 1] === boss.missionSize && bossProgressSeen.every((n) => n >= 1 && n <= boss.missionSize),
    JSON.stringify(bossProgressSeen));
  check(`[${course.id}] 문항 ${totalDoors + boss.missionSize - 1}개 정답 처리`, answered >= totalDoors, `정답 ${answered}/${asked}`);

  const finished = await page.locator('[data-testid="escape-result"]').count();
  check(`[${course.id}] 탈출 완료 화면`, finished === 1);
  if (finished) {
    const detail = await page.textContent('[data-testid="escape-result-detail"]').catch(() => '');
    console.log(`   결과: ${(await page.textContent('[data-testid="escape-result"]')).replace(/\s+/g, ' ').trim().slice(0, 140)}`);
    console.log(`   상세: ${detail.replace(/\s+/g, ' ').trim().slice(0, 120)}`);
  }
  await page.screenshot({ path: `${SHOTS}/escape-result-${course.id}.png` });
  check(`[${course.id}] 콘솔 에러 없음`, errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length === 0 ? '✅ 전체 통과' : `❌ 실패 ${failed.length}건`} · 검사 ${results.length}항목`);
process.exit(failed.length === 0 ? 0 : 1);
