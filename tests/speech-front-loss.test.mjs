/**
 * 아바타 통화 '앞말 유실' 회귀 시험 — 브라우저 없이 진짜 수집기를 돌린다.
 *   node_modules/.bin/vite-node tests/speech-front-loss.test.mjs
 *
 * 재현하는 것(2026-12-16 성헌님 폰 제보)
 *  1) 문장1을 말함 → 안드로이드 크롬이 onend 로 세션을 끊음 → 새 세션에서 문장2를 말함
 *  2) 같은 세션에서 event.results 가 비워지고 새 조각만 들어옴(resultIndex 0)
 *  3) 위 두 경우 모두 최종 전송에 문장1 + 문장2 가 그대로 들어 있어야 한다.
 *  4) 숨 고르기(1초)로는 절대 잘리지 않는다 — 자동 전송은 1.6초 이상 침묵에서만.
 *  5) [누르고 말하기] 는 누르고 있는 동안 자동 전송 0, 손을 떼면 즉시 전송.
 */
import assert from 'node:assert/strict';
import {
  CONTINUE_SETTLE_MS,
  DEFAULT_SETTLE_MS,
  FINAL_SETTLE_MS,
  createUtteranceCollector,
  mergeHeardText,
  settleDelayFor,
} from '../src/lib/tutorUtterance.js';

/* ── 최소 브라우저 흉내 ── */
globalThis.window = globalThis;

class FakeRecognition {
  static instances = [];

  constructor() {
    this.lang = '';
    this.continuous = false;
    this.interimResults = false;
    this.started = false;
    FakeRecognition.instances.push(this);
  }

  start() { this.started = true; }

  abort() { this.aborted = true; }

  emit(parts, resultIndex = 0) {
    const results = parts.map(([text, isFinal]) => {
      const alt = [{ transcript: text, confidence: 0.9 }];
      alt.isFinal = !!isFinal;
      return alt;
    });
    this.onresult?.({ resultIndex, results });
  }

  end() { this.onend?.(); }

  fail(code) { this.onerror?.({ error: code }); }
}

window.SpeechRecognition = FakeRecognition;

const lastRec = () => FakeRecognition.instances[FakeRecognition.instances.length - 1];

/* ── 미니 타이머 클록 — 테스트가 직접 시간을 밀어 준다 ── */
const clock = { now: 0, seq: 0, timers: new Map() };
globalThis.setTimeout = (fn, ms = 0) => {
  const id = ++clock.seq;
  clock.timers.set(id, { fn, due: clock.now + Math.max(0, Number(ms) || 0) });
  return id;
};
globalThis.clearTimeout = (id) => { clock.timers.delete(Number(id)); };

function advance(ms) {
  const target = clock.now + ms;
  for (;;) {
    let next = null;
    for (const [id, t] of clock.timers) {
      if (t.due <= target && (!next || t.due < next[1].due || (t.due === next[1].due && id < next[0]))) next = [id, t];
    }
    if (!next) break;
    clock.timers.delete(next[0]);
    clock.now = next[1].due;
    next[1].fn();
  }
  clock.now = target;
}

const results = [];
function test(name, fn) {
  try {
    fn();
    results.push([true, name]);
    console.log(`  ✓ ${name}`);
  } catch (err) {
    results.push([false, name]);
    console.log(`  ✗ ${name}\n      → ${err.message}`);
  } finally {
    clock.timers.clear();
    clock.now = 0;
    FakeRecognition.instances = [];
  }
}

function makeCollector(opts = {}) {
  const heard = [];
  const utterances = [];
  const collector = createUtteranceCollector({
    onHeard: (t) => heard.push(t),
    onUtterance: (t, reason) => utterances.push({ text: t, reason }),
    ...opts,
  });
  collector.start();
  return { collector, heard, utterances };
}

console.log('\n[말 끝 감지 상수]');
test('자동 전송 침묵은 최소 1.6초 — 숨 고르기로 잘리지 않는다', () => {
  assert.ok(DEFAULT_SETTLE_MS >= 1600 && DEFAULT_SETTLE_MS <= 1800, `기본 ${DEFAULT_SETTLE_MS}ms`);
  assert.ok(FINAL_SETTLE_MS >= 1600);
  assert.ok(CONTINUE_SETTLE_MS >= 1600);
  assert.equal(settleDelayFor('I went to the store.', false), FINAL_SETTLE_MS);
  assert.equal(settleDelayFor('I went to the store and', false), CONTINUE_SETTLE_MS);
  assert.ok(settleDelayFor('I went to school yesterday', false) >= 1600);
});

console.log('\n[앞말 병합]');
test('결과 배열이 비워져도 앞말이 남는다', () => {
  assert.equal(mergeHeardText('I went to the', 'store'), 'I went to the store');
  assert.equal(mergeHeardText('I went to the store', 'store'), 'I went to the store');
  assert.equal(mergeHeardText('I went to the store', 'I went to the'), 'I went to the store');
});

console.log('\n[실전 시나리오]');
test('문장1 말함 → onend 재시작 → 문장2 말함 → 둘 다 전송', () => {
  const { collector, utterances } = makeCollector();
  const first = lastRec();
  first.emit([['I went to the park', true]]);
  advance(500); // 숨 고르기 — 아직 보내면 안 된다
  assert.equal(utterances.length, 0, '0.5초 침묵에 잘렸다');

  first.end(); // 안드로이드 크롬의 조기 종료
  advance(200);
  const second = lastRec();
  assert.notEqual(second, first, '인식기가 다시 켜져야 한다');
  second.emit([['and met my friend', true]]);
  advance(1000);
  assert.equal(utterances.length, 0, '1초 침묵에 잘렸다');

  advance(DEFAULT_SETTLE_MS);
  assert.equal(utterances.length, 1);
  assert.match(utterances[0].text, /I went to the park and met my friend/);
  collector.stop();
});

test('같은 세션에서 결과 배열이 비워져도 앞말을 잃지 않는다', () => {
  const { collector, utterances } = makeCollector();
  const rec = lastRec();
  rec.emit([['Yesterday I studied', true]]);
  rec.emit([['Korean for two hours', false]], 0); // 엔진이 배열을 비우고 새 조각만 보냄
  advance(DEFAULT_SETTLE_MS);
  assert.equal(utterances.length, 1);
  assert.match(utterances[0].text, /Yesterday I studied Korean for two hours/);
  collector.stop();
});

test('세 번 끊겨도 한 문장으로 이어진다', () => {
  const { collector, utterances } = makeCollector();
  lastRec().emit([['I think', true]]);
  lastRec().end();
  advance(200);
  lastRec().emit([['we should go', true]]);
  lastRec().end();
  advance(400);
  lastRec().emit([['tomorrow morning', true]]);
  advance(DEFAULT_SETTLE_MS);
  assert.equal(utterances.length, 1);
  assert.match(utterances[0].text, /I think we should go tomorrow morning/);
  collector.stop();
});

test('[누르고 말하기] 는 누르고 있는 동안 자동 전송 0, 손 떼면 즉시 전송', () => {
  const { collector, utterances } = makeCollector();
  collector.holdStart();
  const rec = lastRec();
  rec.emit([['Today I want to talk about', true]]);
  advance(CONTINUE_SETTLE_MS * 3);
  assert.equal(utterances.length, 0, '누르고 있는 동안 전송되면 안 된다');
  rec.emit([['Today I want to talk about', true], ['my weekend', false]]);
  collector.holdEnd();
  assert.equal(utterances.length, 1);
  assert.match(utterances[0].text, /Today I want to talk about my weekend/);
  assert.equal(utterances[0].reason, 'hold');
});

test('[말 끝 · 보내기] flush 는 기다리지 않고 보낸다', () => {
  const { collector, utterances } = makeCollector();
  lastRec().emit([['Hello teacher', false]]);
  assert.equal(utterances.length, 0);
  collector.flush();
  assert.deepEqual(utterances.map((u) => u.text), ['Hello teacher']);
});

test('stop 이후에는 아무것도 보내지 않는다', () => {
  const { collector, utterances } = makeCollector();
  lastRec().emit([['This should not be sent', true]]);
  collector.stop();
  advance(DEFAULT_SETTLE_MS * 3);
  assert.equal(utterances.length, 0);
});

test('AI 가 말하는 중(isBlocked)에는 스피커 잔향을 줍지 않는다', () => {
  let blocked = false;
  const heard = [];
  const utterances = [];
  const collector = createUtteranceCollector({
    isBlocked: () => blocked,
    onHeard: (t) => heard.push(t),
    onUtterance: (t) => utterances.push(t),
  });
  collector.start();
  const rec = lastRec();
  rec.emit([['Hello my name is', false]]);
  assert.ok(heard.length >= 1);

  blocked = true;                 // Ava 가 말하기 시작
  rec.emit([['Hello my name is Ava the tutor', true]]);
  advance(DEFAULT_SETTLE_MS * 2);
  assert.equal(utterances.length, 0, 'AI 발화 중에는 보내지 않는다');
  assert.ok(!heard.some((t) => /Ava the tutor/.test(t)), 'AI 목소리를 내 말로 줍지 않는다');

  blocked = false;                // Ava 발화 끝
  rec.emit([['I am a student', true]]);
  advance(DEFAULT_SETTLE_MS);
  assert.equal(utterances.length, 1);
  assert.match(utterances[0], /I am a student/);
  collector.stop();
});

const failed = results.filter(([ok]) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} 통과, 실패 ${failed}`);
if (failed) process.exitCode = 1;
