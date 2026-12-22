/**
 * younggoStudy / 내 공부 이력 카드 단위 시험 — node --test tests/younggo-study.test.mjs
 *
 *  · 영고학원 3D localStorage(`yg3d_verbs_progress_v1` · `yg3d_plays_v1`) 읽기
 *  · 영고 게임 결과 + 3D 기록 → 통합 공부 요약 · 부족 코칭 종류
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  YG3D_PLAYS_KEY,
  YG3D_TOTAL_PACKS,
  YG3D_TOTAL_VERBS,
  YG3D_VERBS_KEY,
  computeStudySummary,
  readLocalWrongCount,
  readThreeDEscape,
  readThreeDProgress,
  readThreeDVerbs,
} from '../src/lib/younggoStudy.js';

function fakeStorage(obj) {
  return {
    getItem: (k) => (k in obj ? obj[k] : null),
    setItem: (k, v) => { obj[k] = String(v); },
    removeItem: (k) => { delete obj[k]; },
  };
}

test('영고학원 3D 동사 진행: 완료 팩·동사 수·따라 말하기', () => {
  const st = fakeStorage({
    [YG3D_VERBS_KEY]: JSON.stringify({
      unlocked: 2,
      completed: { 1: { at: '2026-12-22T01:00:00Z', count: 6 } },
      verbs: { 1: ['eat', 'drink', 'sleep', 'wash', 'brush', 'wake up'], 2: ['walk', 'run'] },
      say: 4,
    }),
  });
  const v = readThreeDVerbs({ storage: st });
  assert.equal(v.unlocked, 2);
  assert.equal(v.packsCompleted, 1);
  assert.equal(v.verbsDone, 8);
  assert.equal(v.say, 4);
  assert.equal(v.lastAt, '2026-12-22T01:00:00Z');
});

test('영고학원 3D 방탈출 기록: 판수·탈출·최고점·정확도', () => {
  const st = fakeStorage({
    [YG3D_PLAYS_KEY]: JSON.stringify([
      { score: 80, correct: 8, total: 10, completed: true, endedAt: '2026-12-21T10:00:00Z' },
      { score: 95, correct: 9, total: 10, completed: true, endedAt: '2026-12-22T02:00:00Z' },
    ]),
  });
  const e = readThreeDEscape({ storage: st });
  assert.equal(e.plays, 2);
  assert.equal(e.completed, 2);
  assert.equal(e.bestScore, 95);
  assert.equal(e.accuracy, 85);
  assert.equal(e.lastAt, '2026-12-22T02:00:00Z');
});

test('기록이 없거나 망가진 저장값이어도 안전하게 0을 돌려준다', () => {
  const empty = fakeStorage({});
  assert.equal(readThreeDVerbs({ storage: empty }).verbsDone, 0);
  assert.equal(readThreeDEscape({ storage: empty }).plays, 0);
  const broken = fakeStorage({ [YG3D_VERBS_KEY]: '{not-json', [YG3D_PLAYS_KEY]: '"oops"' });
  assert.equal(readThreeDVerbs({ storage: broken }).verbsDone, 0);
  assert.equal(readThreeDEscape({ storage: broken }).plays, 0);
  assert.equal(readThreeDProgress({ storage: empty }).has, false);
});

test('통합 요약: 영고 게임 결과 + 3D 기록 합치기', () => {
  const threeD = {
    verbs: { verbsDone: 18, packsCompleted: 3, say: 5, unlocked: 3 },
    escape: { plays: 2, completed: 1, bestScore: 90, accuracy: 85 },
    has: true,
  };
  const results = [
    { score: 80, questions_correct: 8, questions_total: 10, completed_date: '2026-12-21T10:00:00Z' },
    { score: 90, correct_count: 9, total_count: 10, duration_minutes: 2 },
  ];
  const s = computeStudySummary({ results, profile: { streak_days: 5 }, wrongRemaining: 0, threeD });
  assert.equal(s.younggo.games, 2);
  assert.equal(s.younggo.avgScore, 85);
  assert.equal(s.younggo.accuracy, 85);
  assert.equal(s.younggo.streakDays, 5);
  assert.equal(s.world.verbsDone, 18);
  assert.equal(s.world.verbsTotal, YG3D_TOTAL_VERBS);
  assert.equal(s.world.packsCompleted, 3);
  assert.equal(s.world.packsTotal, YG3D_TOTAL_PACKS);
  assert.equal(s.world.escapeBest, 90);
  assert.equal(s.caughtUp, true);
  assert.equal(s.coachKind, 'complete');
});

test('코칭 종류: 첫 게임 → 오답 → 3D 동사 → 완료 순서', () => {
  const none = computeStudySummary({ results: [], threeD: readThreeDProgress({ storage: fakeStorage({}) }) });
  assert.equal(none.coachKind, 'game');

  const one = [{ score: 70, questions_correct: 7, questions_total: 10 }];
  const wrong = computeStudySummary({ results: one, wrongRemaining: 3 });
  assert.equal(wrong.coachKind, 'wrong');
  assert.equal(wrong.coachValue, 3);

  const world = computeStudySummary({ results: one, wrongRemaining: 0, threeD: { verbs: { verbsDone: 4 }, escape: {}, has: true } });
  assert.equal(world.coachKind, 'world');
  assert.equal(world.coachValue, YG3D_TOTAL_VERBS - 4);
  assert.equal(world.caughtUp, false);
});

test('readLocalWrongCount 는 저장소가 없어도 0 (Node 환경 안전)', () => {
  assert.equal(readLocalWrongCount(), 0);
});
