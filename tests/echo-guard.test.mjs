/**
 * echoGuard 단위 시험 — node --test 로 실행한다.
 *   node --test tests/echo-guard.test.mjs
 *
 * 검증 목적: AI 가 방금 한 말이 마이크로 되돌아온 '스피커 잔향'은 버리고,
 *           학생이 실제로 한 짧은 대답("Yes, I can hear you.")은 버리지 않는다.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isLikelyEcho, compareWithAiSpeech, normalizeSpeechText, rememberAiSpeech, wordsOf,
} from '../src/lib/echoGuard.js';
import { buildPhoneGreeting } from '../src/lib/scheduledCall.js';

const INTRO_OPENER = "Hi! I'm Ava, your English speaking partner. Let's start easy — what's your name?";
const GREETING = buildPhoneGreeting('Introduce & small talk', INTRO_OPENER);

test('정규화: 구두점·대소문자를 지우고 공백을 하나로, 줄임말은 풀어 쓴다', () => {
  assert.equal(normalizeSpeechText('  Hi!  It‘s   Ava.  '), 'hi it is ava');
  assert.equal(normalizeSpeechText("What's your name?"), 'what is your name');
  assert.deepEqual(wordsOf('Hello, Ava!'), ['hello', 'ava']);
});

test('예약 전화 인사는 인사 + 시나리오 첫 문장이 한 문장으로 합쳐진다(이중 인사 제거)', () => {
  assert.ok(GREETING.startsWith('Hi! It\'s Ava calling for your scheduled English practice — Introduce & small talk.'));
  assert.ok(GREETING.includes(INTRO_OPENER));
  // 예전처럼 "Let's begin!" 로 끝나 첫 인사 뒤에 또 인사가 붙는 구조가 아니어야 한다
  assert.ok(!GREETING.includes("Can you hear me? Let's begin!"));
  assert.equal(buildPhoneGreeting('Intro'), "Hi! It's Ava calling for your scheduled English practice — Intro. Can you hear me? Let's begin!");
});

test('스피커 에코: AI 가 한 문장의 앞부분이 그대로 돌아오면 에코', () => {
  const heard = "hi it's ava calling for your scheduled english practice";
  assert.equal(isLikelyEcho(heard, [GREETING]), true);
});

test('스피커 에코: 문장 전체가 그대로 돌아와도 에코', () => {
  assert.equal(isLikelyEcho(INTRO_OPENER, [GREETING]), true);
  assert.equal(isLikelyEcho('what is your name', [INTRO_OPENER]), true);
});

test('스피커 에코: 단어 겹침 65% 이상이면 에코', () => {
  // AI: "Welcome to Star Coffee! I'm Ava, your barista today. What can I get for you?"
  const ai = "Welcome to Star Coffee! I'm Ava, your barista today. What can I get for you?";
  const heard = 'welcome to star coffee i am ava your barista today';
  const cmp = compareWithAiSpeech(heard, ai);
  assert.ok(cmp.ratio >= 0.65, `ratio=${cmp.ratio}`);
  assert.equal(cmp.echo, true);
  assert.equal(isLikelyEcho(heard, [ai]), true);
});

test('정상 대답은 에코로 버리지 않는다 (짧은 대답·기능어 위주)', () => {
  const ai = GREETING;
  assert.equal(isLikelyEcho('Yes, I can hear you.', [ai]), false);
  assert.equal(isLikelyEcho('yes', [ai]), false);
  assert.equal(isLikelyEcho('My name is Seongheon.', [ai]), false);
  assert.equal(isLikelyEcho("I'm thirteen years old.", [ai]), false);
  assert.equal(isLikelyEcho('I like playing soccer with my friends.', [ai]), false);
});

test('정상 대답: AI 단어를 일부만 다시 써도 65% 미만이면 통과', () => {
  const ai = "That's great! Do you like playing soccer with your friends?";
  assert.equal(isLikelyEcho('Yes I like playing soccer with my friends', [ai]), false);
});

test('한국어 팁·빈 문자열·없는 기록은 에코가 아니다', () => {
  assert.equal(isLikelyEcho('안녕! 나는 영어 회화 파트너 Ava야.', [GREETING]), false);
  assert.equal(isLikelyEcho('', [GREETING]), false);
  assert.equal(isLikelyEcho('hello there', []), false);
  assert.equal(isLikelyEcho('hello there', null), false);
});

test('직전 1~2턴만 기억한다(중복 제거·최대 3개)', () => {
  let h = [];
  h = rememberAiSpeech(h, 'one');
  h = rememberAiSpeech(h, 'two');
  h = rememberAiSpeech(h, 'three');
  h = rememberAiSpeech(h, 'four');
  assert.deepEqual(h, ['four', 'three', 'two']);
  h = rememberAiSpeech(h, 'four');
  assert.deepEqual(h, ['four', 'three', 'two']);
});
