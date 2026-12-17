/**
 * koreanSpeechNumber 단위 시험 — node --test 로 실행한다.
 *   node --test tests/korean-speech-number.test.mjs
 *
 * 검증 목적(2026-12-17 성헌님 제보 #37532):
 *  · 화면에는 `4,500원` 그대로, 음성은 `사천오백 원` 으로 읽어야 한다.
 *  · `4` 를 고유어 '네' 로 읽어 "네 천오백 원" 이 되던 문제를 막는다.
 *  · 영어 문장·시각·날짜 같은 표기는 건드리지 않는다.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  readSino, readNative, readNumberWithUnit, toSpokenKorean, speechPreview,
} from '../src/lib/koreanSpeechNumber.js';

test('한자어 읽기: 4,500 → 사천오백 / 15,000 → 만 오천', () => {
  assert.equal(readSino('4,500'), '사천오백');
  assert.equal(readSino('2300'), '이천삼백');
  assert.equal(readSino('15,000'), '만 오천');
  assert.equal(readSino('12,000'), '만 이천');
  assert.equal(readSino('10,000'), '만');
  assert.equal(readSino('1,500'), '천오백');
  assert.equal(readSino('100'), '백');
  assert.equal(readSino('10'), '십');
  assert.equal(readSino('0'), '영');
  assert.equal(readSino('123456789'), '일억 이천삼백사십오만 육천칠백팔십구');
});

test('고유어 읽기: 3 → 세 / 20 → 스무', () => {
  assert.equal(readNative(1), '한');
  assert.equal(readNative(3), '세');
  assert.equal(readNative(20), '스무');
  assert.equal(readNative(21), '스물한');
  assert.equal(readNative(0), '');
  assert.equal(readNative(120), '');
});

test('화폐: 4,500원 → 사천오백 원 (브리프 필수 케이스)', () => {
  assert.equal(toSpokenKorean('4,500원'), '사천오백 원');
  assert.equal(toSpokenKorean('15,000원'), '만 오천 원');
  assert.equal(toSpokenKorean('2,300원'), '이천삼백 원');
  assert.equal(toSpokenKorean('1,500원'), '천오백 원');
  assert.equal(toSpokenKorean('12,000원'), '만 이천 원');
  assert.equal(toSpokenKorean('3,000원'), '삼천 원');
  assert.equal(readNumberWithUnit('4,500', '원'), '사천오백 원');
});

test('문장 속에서 읽는 숫자만 바뀐다', () => {
  assert.equal(toSpokenKorean('불고기가 4,500원이에요.'), '불고기가 사천오백 원이에요.');
  assert.equal(toSpokenKorean('여기 1,500원짜리 김밥도 있어요.'), '여기 천오백 원짜리 김밥도 있어요.');
  assert.equal(toSpokenKorean('수업은 3시 30분에 시작해요.'), '수업은 세 시 삼십 분에 시작해요.');
});

test('개수·나이·퍼센트 읽기', () => {
  assert.equal(toSpokenKorean('3명'), '세 명');
  assert.equal(toSpokenKorean('5개'), '다섯 개');
  assert.equal(toSpokenKorean('20살'), '스무 살');
  assert.equal(toSpokenKorean('120명'), '백이십 명');
  assert.equal(toSpokenKorean('30%'), '삼십 퍼센트');
  assert.equal(toSpokenKorean('3~4명'), '세에서 네 명');
  assert.equal(toSpokenKorean('₩4,500'), '사천오백 원');
});

test('영어 문장·시각·날짜 표기는 건드리지 않는다', () => {
  assert.equal(toSpokenKorean('It costs 4,500 won.'), 'It costs 4,500 won.');
  assert.equal(toSpokenKorean('2026-12-17'), '2026-12-17');
  assert.ok(toSpokenKorean('오후 10:30 에 봐요').includes('10:30'));
  assert.ok(toSpokenKorean('버전 v1.2 예요').includes('v1.2'));
  const plain = '안녕하세요! 오늘 기분이 어때요?';
  assert.equal(toSpokenKorean(plain), plain);
});

test('화면 글자는 그대로, 읽는 글자만 바뀐다(speechPreview)', () => {
  const preview = speechPreview('불고기가 4,500원이에요.');
  assert.equal(preview.display, '불고기가 4,500원이에요.');
  assert.equal(preview.speech, '불고기가 사천오백 원이에요.');
});
