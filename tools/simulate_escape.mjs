/**
 * simulate_escape.mjs — 방탈출 랜덤 출제 시뮬레이션(레벨별 30판).
 *  · 문 수만큼 문제가 나오는지, 같은 판에서 중복이 없는지, 다른 판과 얼마나 겹치는지,
 *  · 모든 문제가 그 레벨 문제인지, 정답이 보기에 정확히 1개인지 확인한다.
 */
import { ESCAPE_COURSES, buildEscapeLevel } from '../src/lib/escapeMaze.js';
import { buildEscapeDeck } from '../src/lib/escapeQuiz.js';

// localStorage 없는 Node 환경용 스텁
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const RUNS = 30;
let fail = 0;
for (const course of ESCAPE_COURSES) {
  const seenAll = new Set();
  const overlaps = [];
  let totalQ = 0;
  for (let i = 0; i < RUNS; i += 1) {
    const seed = Math.floor(Math.random() * 1e9);
    const level = buildEscapeLevel(course.id, seed);
    const deck = buildEscapeDeck(course.id, level.doorTotal, seed);
    totalQ += deck.length;
    if (deck.length !== level.doorTotal) {
      console.log(`❌ ${course.id}: 문제 ${deck.length} != 문 ${level.doorTotal}`);
      fail += 1;
    }
    const ids = deck.map((q) => q.id);
    if (new Set(ids).size !== ids.length) {
      console.log(`❌ ${course.id}: 한 판 중복 문제`);
      fail += 1;
    }
    const before = new Set(seenAll);
    const overlap = ids.filter((id) => before.has(id)).length;
    overlaps.push(overlap);
    ids.forEach((id) => seenAll.add(id));
    for (const q of deck) {
      if (q.level !== course.id) {
        console.log(`❌ ${course.id}: 다른 레벨 ${q.level} ${q.id}`);
        fail += 1;
      }
      if (new Set(q.options).size !== 4) {
        console.log(`❌ ${course.id}: 보기 4개 아님 ${q.id}`);
        fail += 1;
      }
      if (q.options.filter((o) => o === q.answer).length !== 1) {
        console.log(`❌ ${course.id}: 정답 개수 이상 ${q.id}`);
        fail += 1;
      }
    }
  }
  const avgOverlap = (overlaps.reduce((a, b) => a + b, 0) / overlaps.length).toFixed(1);
  console.log(
    `${course.id}: ${RUNS}판 · 문 ${course.doors}개 · 문제 ${totalQ}개 출제 · 서로 다른 문제 ${seenAll.size}개 · 판당 이전 판과 겹친 문제 평균 ${avgOverlap}개`,
  );
}
console.log(fail === 0 ? '\n✅ 랜덤 출제·레벨 일치·정답 1개 모두 통과' : `\n❌ 실패 ${fail}건`);
process.exit(fail === 0 ? 0 : 1);
