/**
 * 2026-12-18 아이폰 음성 인식 보강 회귀 시험 — node tests/speech-ios-fix.test.mjs
 *
 *  1) 에코로 판단된 결과는 누적 버퍼에 **넣기 전에** 버린다 — 한 번 에코가 섞이면
 *     그 세션의 정상 발화까지 영원히 버려지던 버그(주은 양 “말을 못 알아들음” 원인) 수정.
 *  2) 문장 에코 가드는 'AI 문장을 거의 통째로(90% 이상) 되받아친 경우'만 — 학생이
 *     AI 질문의 단어를 다시 써서 대답하거나 '따라 말하기'를 해도 버리지 않는다.
 *  3) 인식 언어(lang)·후보 수(maxAlternatives=3)가 인식기로 전달된다.
 *  4) iOS(아이폰 UA)에서는 세션이 끊긴 뒤 침묵 대기 여유가 조금 더 길다(앞말 유실 방지).
 */
import assert from 'node:assert/strict';
import { isLikelyEcho } from '../src/lib/echoGuard.js';
import { createUtteranceCollector } from '../src/lib/tutorUtterance.js';
import { createRecognizer } from '../src/lib/tutorSpeech.js';

/* ── 최소 브라우저 흉내 ── */
class FakeRecognition {
  static instances = [];
  constructor() {
    this.lang = '';
    this.continuous = false;
    this.interimResults = false;
    this.maxAlternatives = 1;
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
}
globalThis.window = globalThis;
window.SpeechRecognition = FakeRecognition;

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
const lastRec = () => FakeRecognition.instances[FakeRecognition.instances.length - 1];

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

function setUA(ua) {
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: ua, maxTouchPoints: 5 }, configurable: true });
}

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const DESKTOP_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36';

setUA(DESKTOP_UA);

console.log('\n[에코 가드 — 따라 말하기 보호]');
test('기본 isLikelyEcho 는 AI 문장과 똑같이 따라 말하면 에코로 본다(옛 동작 유지)', () => {
  const ai = 'Say: I will meet a friend today.';
  assert.equal(isLikelyEcho('I will meet a friend today', [ai]), true);
});
test('minCoverage 0.9 — AI 질문 단어를 다시 써서 대답하는 정상 발화는 통과', () => {
  const ai = 'That is great! Do you like playing soccer with your friends?';
  assert.equal(isLikelyEcho('Yes I like playing soccer with my friends', [ai], { minCoverage: 0.9 }), false);
});
test('minCoverage 0.9 — "Say:" 가 붙은 따라 말하기도 정상 발화로 통과', () => {
  const ai = 'Say: I will meet a friend today.';
  assert.equal(isLikelyEcho('I will meet a friend today', [ai], { minCoverage: 0.9 }), false);
});
test('minCoverage 0.9 — AI 문장을 통째로 되받아친 진짜 잔향은 에코로 버린다', () => {
  const ai = 'I will meet a friend today.';
  assert.equal(isLikelyEcho('I will meet a friend today', [ai], { minCoverage: 0.9 }), true);
});

console.log('\n[수집기 — 에코가 버퍼를 오염시키지 않는다]');
test('에코를 버린 뒤 같은 세션의 정상 발화가 그대로 전달된다', () => {
  const heard = [];
  const utterances = [];
  const collector = createUtteranceCollector({
    isEcho: (t) => /sounds great/i.test(t),
    onHeard: (t) => heard.push(t),
    onUtterance: (t) => utterances.push(t),
  });
  collector.start();
  const rec = lastRec();
  rec.emit([['That sounds great, what about you', false]]);
  assert.equal(heard.length, 0, '에코는 화면에도 안 나와야 한다');
  rec.emit([['I like pizza', true]]);
  assert.equal(heard.at(-1), 'I like pizza', '에코가 버퍼에 남아 정상 발화를 오염시키면 안 된다');
  advance(2000);
  assert.deepEqual(utterances, ['I like pizza']);
  collector.stop();
});

console.log('\n[세션 재시작 — iOS 처럼 새 세션이 앞말부터 다시 들려 주는 경우]');
test('새 세션이 앞말을 포함해 다시 들려 줘도 문장이 겹치지 않는다', () => {
  const heard = [];
  const utterances = [];
  const collector = createUtteranceCollector({ onHeard: (t) => heard.push(t), onUtterance: (t) => utterances.push(t) });
  collector.start();
  lastRec().emit([['I am thirteen', false]]);
  lastRec().end();
  advance(300);
  lastRec().emit([['I am thirteen years old', false]]);
  assert.equal(heard.at(-1), 'I am thirteen years old');
  advance(2300);
  assert.deepEqual(utterances, ['I am thirteen years old']);
  collector.stop();
});

console.log('\n[인식기 옵션]');
test('lang·maxAlternatives(3) 가 인식기에 전달된다', () => {
  const rec = createRecognizer({ lang: 'ko-KR', onResult: () => {} });
  assert.equal(rec.lang, 'ko-KR');
  assert.equal(rec.maxAlternatives, 3);
  rec.abort?.();
});
test('후보가 여러 개면 신뢰도가 높은 후보를 고른다', () => {
  const got = [];
  const rec = createRecognizer({ onResult: (t) => got.push(t) });
  const alt0 = [{ transcript: 'I like piper', confidence: 0.3 }];
  alt0.isFinal = true;
  const alt1 = [{ transcript: 'I like pizza', confidence: 0.92 }];
  alt1.isFinal = true;
  const result = Object.assign([alt0[0], alt1[0]], { isFinal: true });
  rec.onresult({ resultIndex: 0, results: Object.assign([result], { length: 1 }) });
  assert.equal(got[0], 'I like pizza');
});

console.log('\n[iOS 재시작 여유]');
test('iOS — 세션이 끊긴 뒤 침묵 대기 여유가 더 길다(앞말 잘림 방지)', () => {
  setUA(IPHONE_UA);
  const utterances = [];
  const collector = createUtteranceCollector({ onUtterance: (t) => utterances.push(t) });
  collector.start();
  assert.equal(lastRec().lang, 'en-US');
  lastRec().emit([['I went to school.', true]]);
  lastRec().end();
  advance(1000);
  assert.equal(utterances.length, 0);
  advance(1300); // 총 2300ms — 일반(1.6초)이면 벌써 보냈을 시각
  assert.equal(utterances.length, 1, 'iOS 는 재시작 여유(420ms)를 더해 약 2초 뒤에 보낸다');
  collector.stop();
  setUA(DESKTOP_UA);
});
test('일반 — 같은 상황에서 1.7초 안에 보낸다', () => {
  setUA(DESKTOP_UA);
  const utterances = [];
  const collector = createUtteranceCollector({ onUtterance: (t) => utterances.push(t) });
  collector.start();
  lastRec().emit([['I went to school.', true]]);
  lastRec().end();
  advance(1800);
  assert.equal(utterances.length, 1);
  collector.stop();
});

const failed = results.filter(([ok]) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} 통과, 실패 ${failed}`);
if (failed) process.exitCode = 1;
