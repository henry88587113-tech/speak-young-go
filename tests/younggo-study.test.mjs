/**
 * younggoStudy / 내 공부 이력 카드 단위 시험 — node --test tests/younggo-study.test.mjs
 *
 *  · 영고학원 3D localStorage(`yg3d_verbs_progress_v1` · `yg3d_plays_v1` · `yg3d_scramble_progress_v1`) 읽기
 *  · 영고 게임 결과 + 3D 기록 → 통합 공부 요약 · 부족 코칭 종류
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  YG3D_PLAYS_KEY,
  YG3D_SCRAMBLE_KEY,
  YG3D_SCRAMBLE_TOTAL_LEVELS,
  YG3D_TOTAL_PACKS,
  YG3D_TOTAL_VERBS,
  YG3D_VERBS_KEY,
  computeStudySummary,
  readLocalWrongCount,
  readThreeDEscape,
  readThreeDProgress,
  readThreeDScramble,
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
  assert.equal(v.tensePresent, 8);
  assert.equal(v.tensePast, 0);
  assert.equal(v.tenseFuture, 0);
  assert.equal(v.expressionsDone, 8);
  assert.equal(v.say, 4);
  assert.equal(v.lastAt, '2026-12-22T01:00:00Z');
});

test('영고학원 3D 확장 상수: 10팩 · 60동사 · 문장 나열 5레벨', () => {
  assert.equal(YG3D_TOTAL_PACKS, 10);
  assert.equal(YG3D_TOTAL_VERBS, 60);
  assert.equal(YG3D_SCRAMBLE_TOTAL_LEVELS, 5);
});

test('tenseVerbs(현재·과거·미래)와 verbs 를 합쳐 동사 수·표현 수를 센다', () => {
  const st = fakeStorage({
    [YG3D_VERBS_KEY]: JSON.stringify({
      unlocked: 10,
      completed: { 1: { at: '2026-12-22T01:00:00Z' }, 2: { at: '2026-12-22T02:00:00Z' }, 3: { at: '2026-12-22T03:00:00Z' }, 4: { at: '2026-12-22T04:00:00Z' } },
      verbs: { 1: ['a', 'b', 'c'], 2: ['d', 'e'] },
      tenseVerbs: {
        present: { 1: ['a', 'b', 'c', 'd'], 2: ['e', 'f'] },
        past: { 1: ['a', 'b'], 2: ['d'] },
        future: { 1: ['a'], 3: ['g', 'h'] },
      },
      say: 7,
    }),
  });
  const v = readThreeDVerbs({ storage: st });
  assert.equal(v.packsCompleted, 4);
  // a,b,c,d,e,f (현재) + g,h (미래) = 8 동사
  assert.equal(v.verbsDone, 8);
  assert.equal(v.tensePresent, 6);
  assert.equal(v.tensePast, 3);
  assert.equal(v.tenseFuture, 3);
  assert.equal(v.expressionsDone, 12);
  assert.equal(v.say, 7);
});

test('문장 나열 진행(yg3d_scramble_progress_v1): 완료 레벨·복습 문장·마지막 레벨', () => {
  const st = fakeStorage({
    [YG3D_SCRAMBLE_KEY]: JSON.stringify({
      v: 1,
      levelDone: {
        1: { total: 6, score: 60, max: 60, accuracy: 100, at: '2026-12-22T01:10:00Z' },
        2: { total: 6, score: 50, max: 60, accuracy: 83, at: '2026-12-22T02:10:00Z' },
      },
      sentences: { 1: { s1: { ok: true }, s2: { ok: true } }, 2: { s7: { ok: false, revealed: true } } },
      review: [{ id: 's7', level: 2, en: 'She goes to school.', at: '2026-12-22T02:05:00Z' }],
      stats: { plays: 2 },
      lastLevel: 2,
    }),
  });
  const sc = readThreeDScramble({ storage: st });
  assert.equal(sc.levelsDone, 2);
  assert.equal(sc.reviewCount, 1);
  assert.equal(sc.sentencesDone, 3);
  assert.equal(sc.plays, 2);
  assert.equal(sc.lastLevel, 2);
  assert.equal(sc.lastAt, '2026-12-22T02:10:00Z');
  assert.equal(sc.has, true);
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
  assert.equal(readThreeDScramble({ storage: empty }).levelsDone, 0);
  assert.equal(readThreeDScramble({ storage: empty }).has, false);
  const broken = fakeStorage({ [YG3D_VERBS_KEY]: '{not-json', [YG3D_PLAYS_KEY]: '"oops"', [YG3D_SCRAMBLE_KEY]: '{broken' });
  assert.equal(readThreeDVerbs({ storage: broken }).verbsDone, 0);
  assert.equal(readThreeDEscape({ storage: broken }).plays, 0);
  assert.equal(readThreeDScramble({ storage: broken }).reviewCount, 0);
  assert.equal(readThreeDProgress({ storage: empty }).has, false);
});

test('readThreeDProgress: 문장 나열만 있어도 has=true 이고 lastAt 을 함께 고른다', () => {
  const st = fakeStorage({
    [YG3D_SCRAMBLE_KEY]: JSON.stringify({ levelDone: { 1: { at: '2026-12-22T05:00:00Z' } }, review: [] }),
  });
  const p = readThreeDProgress({ storage: st });
  assert.equal(p.has, true);
  assert.equal(p.scramble.levelsDone, 1);
  assert.equal(p.lastAt, '2026-12-22T05:00:00Z');
});

test('통합 요약: 영고 게임 결과 + 3D 기록 합치기 (60동사·10팩·문장 나열)', () => {
  const threeD = {
    verbs: { verbsDone: 25, packsCompleted: 4, say: 5, unlocked: 10, tensePresent: 25, tensePast: 12, tenseFuture: 6 },
    escape: { plays: 2, completed: 1, bestScore: 90, accuracy: 85 },
    scramble: { levelsDone: 2, reviewCount: 1, lastLevel: 2, has: true },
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
  assert.equal(s.world.verbsDone, 25);
  assert.equal(s.world.verbsTotal, 60);
  assert.equal(s.world.packsCompleted, 4);
  assert.equal(s.world.packsTotal, 10);
  assert.equal(s.world.tensePresent, 25);
  assert.equal(s.world.tensePast, 12);
  assert.equal(s.world.tenseFuture, 6);
  assert.equal(s.world.expressionsDone, 43);
  assert.equal(s.world.expressionsTotal, 180);
  assert.equal(s.world.scrambleLevelsDone, 2);
  assert.equal(s.world.scrambleLevelsTotal, 5);
  assert.equal(s.world.scrambleReview, 1);
  assert.equal(s.world.escapeBest, 90);
  assert.equal(s.caughtUp, false);
  assert.equal(s.coachKind, 'world');
  assert.equal(s.coachValue, 35);

  const full = computeStudySummary({
    results,
    threeD: { verbs: { verbsDone: 60, packsCompleted: 10 }, scramble: { levelsDone: 5, reviewCount: 0 }, has: true },
  });
  assert.equal(full.world.verbsDone, 60);
  assert.equal(full.world.packsCompleted, 10);
  assert.equal(full.caughtUp, true);
  assert.equal(full.coachKind, 'complete');

  // 60 을 넘는 값은 60/10 으로 잘라 표시한다
  const over = computeStudySummary({ threeD: { verbs: { verbsDone: 99, packsCompleted: 12, tensePresent: 70 }, has: true } });
  assert.equal(over.world.verbsDone, 60);
  assert.equal(over.world.packsCompleted, 10);
  assert.equal(over.world.tensePresent, 60);
  assert.equal(over.world.expressionsDone, 60);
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
