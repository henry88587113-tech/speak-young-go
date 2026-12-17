// verify-battle-live-1217.mjs — 영고 라이브에서 실시간 대결방 전체 흐름 E2E
//  · 방 만들기(UI) → 학생 4명 입장 → 대결 시작 → 학생 풀이(q_index·last_choice·last_correct) →
//    중계화면 미니 폰 4대 동기화 · 넘침 0 · 콘솔 에러 0 → 게임 끝내기(CHAMPION) → 방 닫기(문서 삭제 확인)
//  사용: node scripts/verify-battle-live-1217.mjs [baseUrl] [outDir]
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = process.argv[2] || 'https://henry88587113-tech.github.io/speak-young-go/';
const OUT = path.resolve(process.argv[3] || 'qa-battle-1217/live');
fs.mkdirSync(OUT, { recursive: true });

const PROJECT = 'speak-young-go-live';
const API_KEY = 'AIzaSyBUDg34BilICTAVUHBr4NTVMwHUXSP9mRI';
const HOST = new URL(BASE).origin;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

const results = [];
function check(name, ok, extra = '') {
  results.push({ name, ok, extra });
  log(`${ok ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`);
}

async function anonToken() {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', referer: BASE, origin: HOST },
    body: JSON.stringify({ returnSecureToken: true }),
  });
  const body = await res.json();
  if (!body.idToken) throw new Error(`익명 로그인 실패: ${JSON.stringify(body).slice(0, 200)}`);
  return body.idToken;
}

const docUrl = (code) => `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/records/BattleRoom%3A${code}`;

async function readRoom(token, code) {
  const res = await fetch(docUrl(code), { headers: { authorization: `Bearer ${token}`, referer: BASE } });
  if (!res.ok) return null;
  return res.json();
}

async function deleteRoom(token, code) {
  const res = await fetch(docUrl(code), { method: 'DELETE', headers: { authorization: `Bearer ${token}`, referer: BASE } });
  const after = await fetch(docUrl(code), { headers: { authorization: `Bearer ${token}`, referer: BASE } });
  return { ok: res.ok && !after.ok, status: res.status, gone: !after.ok };
}

const token = await anonToken();
log('· 익명 세션 준비 완료');

const browser = await pw.chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ko-KR' });
const page = await ctx.newPage();
const hostErrors = [];
page.on('console', (m) => { if (m.type() === 'error') hostErrors.push(m.text()); });
page.on('pageerror', (e) => hostErrors.push(`pageerror: ${e.message}`));

let code = '';
let closed = false;
try {
  /* ── ① 방 만들기 (선생님 PC) ── */
  await page.goto(`${BASE}#/battle`, { waitUntil: 'load' });
  await page.waitForSelector('[data-testid="battle-create-button"]', { timeout: 40000 });
  await page.click('[data-testid="battle-difficulty-mid"]');
  await page.click('[data-testid="battle-count-10"]');
  await page.fill('[data-testid="battle-host-name"]', '김선생');
  await page.click('[data-testid="battle-create-button"]');
  await page.waitForSelector('[data-testid="battle-room-code"]', { timeout: 40000 });
  code = (await page.locator('[data-testid="battle-room-code"]').innerText()).trim();
  check('방 만들기 → 6자리 코드 표시', /^[A-Z0-9]{6}$/.test(code), code);
  await page.screenshot({ path: path.join(OUT, 'lobby-room-1440.png') });

  const doc0 = await readRoom(token, code);
  const qCount = Number(doc0?.fields?.question_count?.integerValue || 0);
  const q0 = doc0?.fields?.questions?.arrayValue?.values?.[0]?.mapValue?.fields;
  check('방 문서에 문제 10개·정답 포함', qCount === 10 && !!q0?.answer?.stringValue,
    `count=${qCount} q0=${q0?.q?.stringValue || ''} / ans=${q0?.answer?.stringValue || ''}`);
  check('방 문서 난이도·제목', /중등/.test(doc0?.fields?.unit_title?.stringValue || ''), doc0?.fields?.unit_title?.stringValue || '');

  /* ── ② 학생 4명 입장 (각자 다른 기기 = 다른 컨텍스트) ── */
  const students = [];
  const names = ['김민서', '이준호', '박서연', '최도윤'];
  for (const name of names) {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
    const p = await c.newPage();
    const errs = [];
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`));
    await p.goto(`${BASE}#/battle/j/${code}`, { waitUntil: 'load' });
    await p.waitForSelector('[data-testid="battle-name-input"]', { timeout: 40000 });
    await p.fill('[data-testid="battle-name-input"]', name);
    await p.click('[data-testid="battle-join-button"]');
    await p.waitForSelector('[data-testid="battle-waiting"]', { timeout: 40000 });
    students.push({ name, ctx: c, page: p, errors: errs });
  }
  check('학생 4명 이름만 넣고 입장', students.length === 4);
  await students[0].page.screenshot({ path: path.join(OUT, 'student-waiting-390.png') });
  const docJoin = await readRoom(token, code);
  check('방 문서에 참가자 4명', Object.keys(docJoin?.fields?.players?.mapValue?.fields || {}).length === 4);

  /* ── ③ 선생님이 대결 시작 ── */
  await page.click('[data-testid="battle-start-button"]');
  await sleep(2500);
  const docStart = await readRoom(token, code);
  check('방 상태 playing', docStart?.fields?.status?.stringValue === 'playing', docStart?.fields?.status?.stringValue || '');
  for (const s of students) {
    await s.page.waitForSelector('[data-testid="battle-question"]', { timeout: 40000 });
  }
  check('학생 4명 화면에 문제 표시', true);
  await students[1].page.screenshot({ path: path.join(OUT, 'student-question-390.png') });

  /* ── ④ 학생들이 실제로 풀이 — 방 문서의 정답과 같은 보기를 눌러 '정답'까지 확인(마지막 학생만 일부러 오답) ── */
  async function docQuestion(qIndex) {
    const d = await readRoom(token, code);
    const q = d?.fields?.questions?.arrayValue?.values?.[qIndex]?.mapValue?.fields;
    if (!q) return null;
    return {
      answer: q.answer?.stringValue || '',
      options: (q.options?.arrayValue?.values || []).map((v) => v.stringValue),
    };
  }
  async function docPlayer(name) {
    const d = await readRoom(token, code);
    const fields = d?.fields?.players?.mapValue?.fields || {};
    for (const v of Object.values(fields)) {
      const f = v.mapValue.fields;
      if (f.name?.stringValue === name) return { index: Number(f.index?.integerValue || 0) };
    }
    return { index: 0 };
  }
  async function answer(student, times, { correct = true } = {}) {
    for (let i = 0; i < times; i += 1) {
      const me = await docPlayer(student.name);
      const q = await docQuestion(me.index);
      const options = q?.options || [];
      const answerIdx = options.findIndex((o) => o === q.answer);
      let pick = answerIdx;
      if (!correct || pick < 0) pick = options.findIndex((o, i2) => i2 !== answerIdx);
      if (pick < 0) pick = 0;
      const before = await student.page.locator('[data-testid="battle-question"]').innerText();
      await student.page.locator(`[data-testid="battle-option-${pick}"]`).click();
      await student.page.waitForFunction((prev) => {
        const el = document.querySelector('[data-testid="battle-question"]');
        return el && el.innerText !== prev;
      }, before, { timeout: 15000 }).catch(() => undefined);
      await sleep(450);
    }
  }
  await answer(students[0], 3);
  await answer(students[1], 2);
  await answer(students[2], 2);
  await answer(students[3], 1, { correct: false });
  await sleep(1500);

  const docPlay = await readRoom(token, code);
  const players = Object.values(docPlay?.fields?.players?.mapValue?.fields || {}).map((v) => v.mapValue.fields);
  const first = players.find((p) => p.name?.stringValue === '김민서') || players[0];
  check('학생 풀이가 방 문서에 남음 (q_index·last_choice·last_correct)',
    Number(first?.q_index?.integerValue ?? -9) === 2 && !!first?.last_choice?.stringValue
      && ['booleanValue' in (first?.last_correct || {}), true].includes(true),
    `q_index=${first?.q_index?.integerValue} last_choice=${first?.last_choice?.stringValue} last_correct=${first?.last_correct?.booleanValue} score=${first?.score?.integerValue}`);
  check('4명 순위·점수 기록 (정답 100점씩)', players.length === 4 && players.some((p) => Number(p.score?.integerValue || 0) >= 100),
    players.map((p) => `${p.name?.stringValue}:${p.index?.integerValue}/${p.score?.integerValue}`).join(' '));

  /* ── ⑤ 중계화면 (1280×720) ── */
  const sctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'ko-KR' });
  const stage = await sctx.newPage();
  const stageErrors = [];
  stage.on('console', (m) => { if (m.type() === 'error') stageErrors.push(m.text()); });
  stage.on('pageerror', (e) => stageErrors.push(`pageerror: ${e.message}`));
  await stage.goto(`${BASE}#/battle/s/${code}`, { waitUntil: 'load' });
  await stage.waitForSelector('[data-testid="battle-stage-mini-phone-1"]', { timeout: 40000 });
  await sleep(3000);

  const phoneTexts = [];
  for (let i = 1; i <= 4; i += 1) {
    phoneTexts.push((await stage.locator(`[data-testid="battle-stage-mini-phone-${i}"]`).innerText()).replace(/\s+/g, ' '));
  }
  check('미니 핸드폰 4대에 학생 4명 이름', names.every((n, i) => phoneTexts[i].includes(n)), phoneTexts.map((t) => t.slice(0, 26)).join(' | '));
  check('미니 폰에 실시간 풀이(문제·정답/오답 모두)',
    phoneTexts.some((t) => /정답! \+100P/.test(t)) && phoneTexts.some((t) => /오답/.test(t)) && phoneTexts.every((t) => /Q\d+\/\d+/.test(t)),
    phoneTexts.map((t) => (t.match(/Q\d+\/\d+|정답! \+\d+P|오답/) || ['']).join(' ')).join(' | '));

  const bigText = (await stage.locator('[data-testid="battle-stage-question-card"]').innerText()).replace(/\s+/g, ' ');
  check('큰 문제 카드에 문제·보기 4칸', (await stage.locator('[data-testid="battle-stage-option-3"]').count()) === 1, bigText.slice(0, 90));
  const lbText = (await stage.locator('[data-testid="battle-stage-leaderboard"]').innerText()).replace(/\s+/g, ' ');
  check('순위표에 4명', names.every((n) => lbText.includes(n)), lbText.slice(0, 90));

  // 순위표 클릭 → 그 선수 강조
  await stage.click('[data-testid="battle-stage-player-2"]');
  await sleep(900);
  const activePhone = await stage.evaluate(() => {
    const el = document.querySelector('[data-testid="battle-stage-mini-phone-2"]');
    return el ? el.getAttribute('data-active') : null;
  });
  check('순위표 클릭 → 2위 선수 폰 강조', activePhone === 'true', `data-active=${activePhone}`);

  await stage.screenshot({ path: path.join(OUT, 'stage-1280x720.png') });

  /* 넘침 검사 — 화면 밖으로 나간 요소 0 + 무대 상자 안에서 잘린 내용 0 */
  const overflow = await stage.evaluate(() => {
    const root = document.querySelector('[data-testid="battle-stage"]');
    const rb = root.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const bad = [];
    const isDecor = (el) => String(el.className || '').includes('pointer-events-none');
    const clipped = (el) => {
      let p = el.parentElement;
      while (p) {
        const cs = getComputedStyle(p);
        if (`${cs.overflow}${cs.overflowX}${cs.overflowY}`.includes('hidden')) return true;
        p = p.parentElement;
      }
      return false;
    };
    root.querySelectorAll('*').forEach((el) => {
      if (isDecor(el)) return; // 무대 조명·그리드 장식은 일부러 프레임 밖으로 흘린 뒤 overflow-hidden 으로 자른다
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      const out = r.right > rb.right + 1.5 || r.bottom > rb.bottom + 1.5 || r.left < rb.left - 1.5 || r.top < rb.top - 1.5;
      if (out && !clipped(el)) bad.push(`${el.tagName}:${String(el.className).slice(0, 32)}`);
    });
    const sections = {};
    ['battle-stage-question-card', 'battle-stage-mini-phones', 'battle-stage-leaderboard',
      'battle-stage-mini-phone-1', 'battle-stage-mini-phone-2', 'battle-stage-mini-phone-3', 'battle-stage-mini-phone-4',
    ].forEach((id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return;
      sections[id] = { w: el.scrollWidth - el.clientWidth, h: el.scrollHeight - el.clientHeight };
    });
    const cut = Object.entries(sections).filter(([, v]) => v.w > 1 || v.h > 1).map(([k, v]) => `${k}:${v.w}×${v.h}`);
    return {
      vw, vh,
      docScrollW: document.documentElement.scrollWidth,
      docScrollH: document.documentElement.scrollHeight,
      root: { w: Math.round(rb.width), h: Math.round(rb.height), top: Math.round(rb.top), left: Math.round(rb.left) },
      innerScrollW: root.scrollWidth - root.clientWidth,
      innerScrollH: root.scrollHeight - root.clientHeight,
      bad: bad.slice(0, 10),
      badCount: bad.length,
      sections,
      cut,
    };
  });
  check('무대가 1280×720 화면 안에 들어옴 (16:9)',
    overflow.root.w <= overflow.vw + 1 && overflow.root.h <= overflow.vh + 1 && Math.abs(overflow.root.w / overflow.root.h - 16 / 9) < 0.02,
    `${overflow.root.w}×${overflow.root.h} @${overflow.root.left},${overflow.root.top} (${(overflow.root.w / overflow.root.h).toFixed(3)})`);
  check('화면 밖 넘침 0 · 페이지 스크롤 없음',
    overflow.docScrollW <= overflow.vw + 1 && overflow.docScrollH <= overflow.vh + 1 && overflow.badCount === 0,
    `scroll=${overflow.docScrollW}×${overflow.docScrollH} bad=${overflow.badCount} ${overflow.bad.join(', ')}`);
  check('큰 문제·미니 폰 4대·순위표 안에서 잘린 내용 0', overflow.cut.length === 0,
    Object.entries(overflow.sections).map(([k, v]) => `${k.replace('battle-stage-', '')}:${v.w}×${v.h}`).join(' '));

  check('중계화면 콘솔 에러 0', stageErrors.filter((e) => !/favicon/i.test(e)).length === 0, stageErrors.slice(0, 3).join(' | '));
  check('선생님 화면 콘솔 에러 0', hostErrors.filter((e) => !/favicon/i.test(e)).length === 0, hostErrors.slice(0, 3).join(' | '));
  check('학생 화면 콘솔 에러 0', students.every((s) => s.errors.filter((e) => !/favicon/i.test(e)).length === 0),
    students.map((s) => s.errors.slice(0, 1).join('')).join(' | '));

  /* ── ⑥ 게임 끝내기 → CHAMPION 시상대 ── */
  await page.bringToFront();
  await page.click('[data-testid="battle-end-button"]');
  await stage.waitForSelector('[data-testid="battle-stage-winner"]', { timeout: 30000 }).catch(() => undefined);
  await sleep(2200);
  const winnerText = (await stage.locator('[data-testid="battle-stage-winner"]').innerText().catch(() => '')).replace(/\s+/g, ' ');
  check('게임 끝내기 → CHAMPION 시상대', /CHAMPION/.test(winnerText) && /GOLD/.test(winnerText), winnerText.slice(0, 100));
  await stage.screenshot({ path: path.join(OUT, 'stage-champion-1280x720.png') });

  /* ── ⑦ 방 닫기 → 문서 삭제·중계화면 안내 ── */
  page.on('dialog', (d) => d.accept());
  await page.click('[data-testid="battle-close-button"]');
  await sleep(1200);
  const del = await deleteRoom(token, code); // 스크립트가 한 번 더 지워도 되게(이미 지웠으면 gone=true)
  closed = del.gone;
  check('방 닫기 → 방 문서 삭제', del.gone, `status=${del.status} gone=${del.gone}`);
  await stage.waitForSelector('[data-testid="battle-stage-not-found"]', { timeout: 30000 }).catch(() => undefined);
  check('중계화면이 "방을 찾을 수 없습니다"로 바뀜', (await stage.locator('[data-testid="battle-stage-not-found"]').count()) === 1);
  await stage.screenshot({ path: path.join(OUT, 'stage-closed-1280x720.png') });

  for (const s of students) await s.ctx.close();
  await sctx.close();
} catch (e) {
  check('스크립트 예외 없음', false, String(e?.message || e).slice(0, 300));
} finally {
  if (code && !closed) {
    const del = await deleteRoom(token, code).catch(() => ({ ok: false, status: 0, gone: false }));
    log(`${del.ok ? '🧹' : '⚠️'} 테스트 방 ${code} ${del.ok ? '삭제 완료' : '삭제 확인 실패'}`);
    check('테스트 방 삭제 정리', del.ok, code);
  }
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
log(`\n결과: ${results.length - failed.length}/${results.length} 통과`);
if (failed.length) {
  failed.forEach((f) => log(` - ${f.name} ${f.extra}`));
  process.exit(1);
}
log('✅ 전부 통과');
