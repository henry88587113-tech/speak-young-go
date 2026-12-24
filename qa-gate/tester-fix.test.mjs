/**
 * tester-fix.test.mjs — 2026-12-24 테스터 제보 4건 수리 단위 검사
 * 실행: node qa-gate/tester-fix.test.mjs
 *
 *  1) 카카오톡 인앱 브라우저 — 마이크 권한 창 반복 루프 가드 + 외부 열기 링크
 *  2) 영어 TTS 첫 재생 — 보이스 선택 규칙 (영어 발화에 한국어 보이스 절대 금지)
 *  4) 시간제한 퀴즈 — `을(를)` 받침 조사 + 단어/지시문 분리
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import fs from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const bundlePath = join(tmpdir(), 'testerFix.bundle.mjs');
const entryPath = join(tmpdir(), 'testerFix.entry.mjs');
fs.writeFileSync(entryPath, [
  'src/lib/micAccess.js', 'src/lib/ttsVoice.js', 'src/lib/koreanQuizPrompt.js', 'src/lib/tutorUtterance.js',
].map((f) => `export * from ${JSON.stringify(root + f)};`).join('\n'));
execFileSync(`${root}node_modules/.bin/esbuild`, [
  entryPath,
  '--bundle', '--format=esm', '--platform=neutral', `--outfile=${bundlePath}`,
], { stdio: 'pipe' });

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const KAKAO_UA = 'Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 KAKAOTALK 10.4.5';
const CHROME_UA = 'Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

/* ── 1) 인앱 브라우저 감지·외부 열기 링크 ── */
const {
  detectInAppBrowser, isInAppUserAgent, kakaoExternalOpenUrl, buildExternalOpenLink,
  createMicGuard, getMicGuard, resetMicGuardForTest, START_COOLDOWN_MS,
} = await import(`file://${bundlePath}`);
{
  assert.equal(detectInAppBrowser(KAKAO_UA).inApp, true);
  assert.equal(detectInAppBrowser(KAKAO_UA).app, 'kakaotalk');
  assert.equal(detectInAppBrowser(KAKAO_UA).isAndroid, true);
  for (const ua of [
    'Mozilla/5.0 (iPhone) FBAN/FBIOS;FBAV/450.0', 'Mozilla/5.0 Instagram 312.0', 'Mozilla/5.0 Line/13.1', 'Mozilla/5.0 NAVER(inapp; 13.1)',
  ]) assert.equal(isInAppUserAgent(ua), true, `인앱 감지 실패: ${ua}`);
  assert.equal(isInAppUserAgent(CHROME_UA), false);
  assert.equal(isInAppUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Version/17.0 Mobile/15E148 Safari/604.1'), false);

  const page = 'https://henry88587113-tech.github.io/speak-young-go/#/ai-tutor';
  assert.equal(kakaoExternalOpenUrl(page), `kakaotalk://web/openExternal?url=${encodeURIComponent(page)}`);
  const kakaoLink = buildExternalOpenLink(page, KAKAO_UA);
  assert.ok(kakaoLink.startsWith('kakaotalk://web/openExternal?url='), '카카오톡 안드로이드 외부 열기 링크 형식');
  assert.equal(decodeURIComponent(kakaoLink.split('url=')[1]), page, '외부 열기 링크에 현재 주소가 그대로 들어가야 함');
  assert.equal(buildExternalOpenLink(page, CHROME_UA), '', '일반 브라우저에는 외부 열기 링크 없음');
  assert.equal(buildExternalOpenLink(page, 'Mozilla/5.0 (iPhone) FBAN/FBIOS;FBAV/450.0'), page);
}

/* ── 1-b) 마이크 가드 상태 기계 ── */
{
  let t = 100000;
  const g = createMicGuard({ ua: CHROME_UA, now: () => t });
  g.setPermission('granted');
  const delays = [];
  for (let i = 0; i < 4; i += 1) { const r = g.autoRestart({ hadResult: false }); assert.equal(r.ok, true); delays.push(r.delayMs); }
  assert.deepEqual(delays, [400, 800, 1600, 2400], '결과 없는 자동 재시작은 점점 길어지는 백오프');
  const over = g.autoRestart({ hadResult: false });
  assert.equal(over.ok, false, '결과 없는 자동 재시작은 4번 넘으면 멈춘다');
  assert.equal(over.reason, 'limit');
  // 결과가 있으면 다시 이어 듣는다
  const cont = g.autoRestart({ hadResult: true, baseDelay: 150 });
  assert.deepEqual(cont, { ok: true, delayMs: 150 });
  assert.equal(g.autoRestart({ hadResult: false }).delayMs, 400, '결과 뒤에는 백오프 초기화');

  // 권한 오류 뒤에는 자동 재시작 금지
  g.notePermissionError();
  assert.equal(g.autoRestart({ hadResult: true }).ok, false);
  assert.equal(g.autoRestart({ hadResult: true }).reason, 'permission');

  // 인앱: 권한이 granted 로 확인되기 전에는 자동 재시작 금지
  const gi = createMicGuard({ ua: KAKAO_UA, now: () => t });
  assert.equal(gi.inApp, true);
  assert.equal(gi.autoRestart({ hadResult: false }).ok, false);
  assert.equal(gi.autoRestart({ hadResult: false }).reason, 'in-app');
  gi.setPermission('granted');
  assert.equal(gi.autoRestart({ hadResult: false }).ok, true);

  // 아직 허용 전(prompt) — 자동 재시작 금지
  const gp = createMicGuard({ ua: CHROME_UA, now: () => t });
  gp.setPermission('prompt');
  assert.equal(gp.autoRestart({ hadResult: false }).reason, 'prompt');

  // 사용자가 누른 시작의 쿨다운 — 권한이 확정되지 않은 상황에서만
  const gc = createMicGuard({ ua: KAKAO_UA, now: () => t });
  gc.noteStart();
  t += 300;
  assert.equal(gc.userStartDelay(), START_COOLDOWN_MS - 300, '인앱에서 연타하면 쿨다운만큼 늦춘다');
  t += START_COOLDOWN_MS;
  assert.equal(gc.userStartDelay(), 0);
  const gn = createMicGuard({ ua: CHROME_UA, now: () => t });
  gn.setPermission('granted');
  gn.noteStart();
  t += 50;
  assert.equal(gn.userStartDelay(), 0, '이미 허용된 일반 브라우저는 지연 없음');
}

/* ── 1-c) 수집기: 카카오톡 인앱에서 결과 없는 세션이 끝나면 다시 켜지 않는다 ── */
const sessions = [];
class FakeRecognition {
  constructor() { this.aborted = false; sessions.push(this); }
  start() { this.started = true; }
  abort() { this.aborted = true; }
  emit(results, resultIndex = 0) {
    this.onresult?.({ resultIndex, results: results.map((t, i) => Object.assign([{ transcript: t }], { isFinal: i === results.length - 1 })) });
  }
  end() { this.onend?.({}); }
  fail(code) { this.onerror?.({ error: code }); this.onend?.({}); }
}
globalThis.window = { SpeechRecognition: FakeRecognition };
const { createUtteranceCollector } = await import(`file://${bundlePath}`);

function makeListener(extra = {}) {
  const heard = []; const finals = []; const errors = [];
  const listener = createUtteranceCollector({
    onHeard: (t) => heard.push(t),
    onUtterance: (t, why) => finals.push({ t, why }),
    onError: (m, c) => errors.push(c),
    ...extra,
  });
  return { listener, heard, finals, errors };
}

{
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: KAKAO_UA }, configurable: true });
  resetMicGuardForTest();
  const { listener, errors } = makeListener();
  const before = sessions.length;
  listener.start();
  assert.equal(sessions.length, before + 1, '첫 시작은 인식기를 연다');
  sessions.at(-1).end(); // 권한 창을 닫은 뒤처럼 — 들린 말 없이 세션 종료
  await sleep(700);
  assert.equal(sessions.length, before + 1, '인앱에서 결과 없는 세션 뒤 자동 재시작(권한 창 반복) 금지');
  assert.equal(listener.active, false, '가드가 멈추면 더 듣지 않는다');
  assert.ok(errors.includes('mic-inapp-guard'), `가드 안내 코드: ${errors.join(',')}`);

  // 사용자가 바로 다시 눌러도 쿨다운 안에는 권한 창이 연달아 뜨지 않는다
  listener.start();
  assert.equal(sessions.length, before + 1, '쿨다운 중에는 즉시 다시 열지 않는다');
  await sleep(START_COOLDOWN_MS + 200);
  assert.equal(sessions.length, before + 2, '쿨다운이 지나면 한 번만 다시 연다');
  listener.stop();
  assert.equal(sessions.length, before + 2, '정지 뒤에는 더 열지 않는다');
}

/* ── 1-d) 일반 크롬: 허용 전(prompt)에는 자동 재시작 금지, 권한 오류 뒤에도 금지 ── */
{
  Object.defineProperty(globalThis, 'navigator', {
    value: { userAgent: CHROME_UA, permissions: { query: () => Promise.resolve({ state: 'prompt' }) } },
    configurable: true,
  });
  resetMicGuardForTest();
  const { listener, errors } = makeListener();
  const before = sessions.length;
  listener.start();
  await sleep(30); // 권한 상태(prompt) 조회 결과 반영
  sessions.at(-1).end();
  await sleep(500);
  assert.equal(sessions.length, before + 1, '허용 전(prompt)에는 결과 없는 세션 뒤 자동 재시작 금지');
  assert.equal(listener.active, false);
  assert.ok(errors.includes('mic-permission-prompt'));
}
{
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: CHROME_UA }, configurable: true });
  resetMicGuardForTest();
  const { listener, errors } = makeListener();
  const before = sessions.length;
  listener.start();
  const s = sessions.at(-1);
  s.fail('not-allowed');
  await sleep(400);
  assert.equal(sessions.length, before + 1, '권한 거부(not-allowed) 뒤 자동 재시작 금지');
  assert.equal(listener.active, false);
  assert.equal(errors[0], 'not-allowed');
}
{
  // 권한 허용(granted)된 일반 크롬에서는 결과 없이 끝나도 다시 켠다(백오프 지연)
  Object.defineProperty(globalThis, 'navigator', {
    value: { userAgent: CHROME_UA, permissions: { query: () => Promise.resolve({ state: 'granted' }) } },
    configurable: true,
  });
  resetMicGuardForTest();
  const { listener } = makeListener();
  const before = sessions.length;
  listener.start();
  await sleep(30);
  sessions.at(-1).end();
  await sleep(250);
  assert.equal(sessions.length, before + 1, '첫 결과 없는 세션은 백오프(400ms) 뒤에 다시 켠다');
  await sleep(350);
  assert.equal(sessions.length, before + 2, '권한이 허용된 일반 브라우저는 계속 듣는다');
  listener.stop();
}

/* ── 2) TTS 보이스 선택: 영어 발화에 한국어 보이스 절대 금지 ── */
const { pickVoiceForLang, applyVoiceToUtterance } = await import(`file://${bundlePath}`);
{
  const ko1 = { lang: 'ko-KR', name: 'Google 한국의' };
  const ko2 = { lang: 'ko-KR', name: 'Samsung TTS' };
  const enUS = { lang: 'en-US', name: 'Google US English' };
  const enGB = { lang: 'en-GB', name: 'Daniel' };
  const enOther = { lang: 'en_US', name: 'Samantha' };
  assert.equal(pickVoiceForLang([ko1, ko2], 'en-US'), null, '한국어 보이스뿐이면 영어에 쓰지 않는다');
  assert.equal(pickVoiceForLang([], 'en-US'), null);
  assert.equal(pickVoiceForLang([ko1, enGB], 'en-US'), enGB, 'en-US 가 없으면 en-* 중에서 고른다');
  assert.equal(pickVoiceForLang([ko1, enGB, enUS], 'en-US'), enUS);
  assert.equal(pickVoiceForLang([ko1, enGB, enOther], 'en-US'), enOther);
  for (const lang of ['en-US', 'en-GB', 'en']) {
    assert.equal(pickVoiceForLang([ko1, ko2], lang), null, `영어(${lang}) 발화에 ko-KR 보이스 금지`);
  }
  assert.equal(pickVoiceForLang([enUS], 'ko-KR'), null, '한국어 발화에 영어 보이스 금지');
  assert.equal(pickVoiceForLang([enUS, ko1], 'ko-KR'), ko1);
  const u = { lang: '' };
  applyVoiceToUtterance(u, 'en-US', [ko1]);
  assert.equal(u.lang, 'en-US');
  assert.ok(!u.voice, '맞는 영어 보이스가 없으면 voice 를 비워 둔다');
  applyVoiceToUtterance(u, 'en-US', [ko1, enUS]);
  assert.equal(u.voice, enUS);
  // 소스 확인 — 예전처럼 voices[0] 로 떨어지지 않는다
  const hookSrc = fs.readFileSync(`${root}src/hooks/useListenRepeatTTS.js`, 'utf8');
  assert.ok(!/voices\[0\]/.test(hookSrc), 'useListenRepeatTTS 에 voices[0] 폴백이 남아 있으면 안 됨');
  const tutorSrc = fs.readFileSync(`${root}src/lib/tutorSpeech.js`, 'utf8');
  assert.ok(/waitForVoices/.test(tutorSrc), 'tutorSpeech 가 보이스 로딩을 기다려야 함');
}

/* ── 4) 을(를) 받침 조사 + 시간제한 퀴즈 단어/지시문 분리 ── */
const { hasFinalConsonant, applyKoreanParticles, splitQuizPrompt } = await import(`file://${bundlePath}`);
{
  assert.equal(hasFinalConsonant('형'), true);
  assert.equal(hasFinalConsonant('과'), false);
  assert.equal(hasFinalConsonant('사과'), false);
  assert.equal(hasFinalConsonant('동사원형)'), true);
  assert.equal(hasFinalConsonant('apple'), null);
  assert.equal(applyKoreanParticles('과거형을(를) 고르세요'), '과거형을 고르세요');
  assert.equal(applyKoreanParticles('현재형(동사원형)을(를) 고르세요'), '현재형(동사원형)을 고르세요');
  assert.equal(applyKoreanParticles('사과을(를)'), '사과를');
  assert.equal(applyKoreanParticles('책을(를)'), '책을');
  assert.equal(applyKoreanParticles('학생이(가)'), '학생이');
  assert.equal(applyKoreanParticles('친구이(가)'), '친구가');
  assert.equal(applyKoreanParticles('물은(는)'), '물은');
  assert.equal(applyKoreanParticles('나무은(는)'), '나무는');
  assert.equal(applyKoreanParticles('책와(과)'), '책과');
  assert.equal(applyKoreanParticles('사과와(과)'), '사과와');
  assert.equal(applyKoreanParticles('이미 고친 문장을'), '이미 고친 문장을');

  const p1 = splitQuizPrompt('delete — 과거형을(를) 고르세요');
  assert.deepEqual({ head: p1.head, instruction: p1.instruction, headIsEnglish: p1.headIsEnglish }, {
    head: 'delete', instruction: '과거형을 고르세요', headIsEnglish: true,
  });
  const p2 = splitQuizPrompt('읽다 — 현재형(동사원형)을(를) 고르세요');
  assert.deepEqual({ head: p2.head, instruction: p2.instruction, headIsEnglish: p2.headIsEnglish }, {
    head: '읽다', instruction: '현재형(동사원형)을 고르세요', headIsEnglish: false,
  });
  assert.equal(splitQuizPrompt('사과'), null, '대시 없는 보통 문제는 나누지 않는다');

  // 실제 교재 데이터 1,320문항 — 두 조사 표기가 하나도 남지 않아야 한다
  const data = JSON.parse(fs.readFileSync(`${root}public/content/textbook-basic-verbs-191.json`, 'utf8'));
  const bad = data.items.filter((it) => /[을를]\([를을]\)|[이은와과]\([가는과]\)/.test(applyKoreanParticles(it.question)));
  assert.equal(bad.length, 0, `조사 표기가 남은 문항 ${bad.length}건`);
  const timed = data.items.filter((it) => it.game_type === 'timed-quiz');
  const unsplit = timed.filter((it) => !splitQuizPrompt(it.question));
  assert.equal(unsplit.length, 0, `시간제한 퀴즈 ${unsplit.length}문항이 단어/지시문으로 나뉘지 않음`);
  const withPlaceholder = timed.filter((it) => /[을를]\([를을]\)/.test(splitQuizPrompt(it.question).instruction));
  assert.equal(withPlaceholder.length, 0, '지시문에 을(를) 잔존');
  console.log(`   교재 ${data.items.length}문항(시간제한 퀴즈 ${timed.length}) 조사·분리 검사`);
}

console.log('✅ 테스터 제보 4건 수리 단위 검사 통과 — 인앱 마이크 가드 · 외부 열기 링크 · 영어 TTS 보이스 · 을(를) 조사 · 퀴즈 분리');
