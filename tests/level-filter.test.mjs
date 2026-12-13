/**
 * level-filter.test.mjs — 초급/중급/고급 난이도 판정 · 중복 출제 방지 검사
 *
 *   node tests/level-filter.test.mjs
 */
import { detectGrammarLevel, prepareQuestions } from '../src/lib/levelFilter.js';

const CASES = [
  // 초급 (1) — 단순 현재·과거·미래, be동사, can, there is/are
  ['I am a student.', 1],
  ['She ___ to school every day.', 1],
  ['He ___ a book yesterday.', 1],
  ['They are playing soccer.', 1],
  ['Can you help me?', 1],
  ['I will go to school.', 1],
  ['There is some milk in the fridge.', 1],
  ['We visited the museum last weekend.', 1],
  // 중급 (2) — 현재완료, 수동태, 간접의문문, 비교급, 전치사+동명사
  ['I have been there before.', 2],
  ['She has lived here since 2019.', 2],
  ['The book was written by him.', 2],
  ['She asked me if I could help.', 2],
  ['Do you know how to get there?', 2],
  ['He is taller than his sister.', 2],
  ['I am looking forward to meeting you.', 2],
  ['If it rains, we will stay home.', 2],
  // 고급 (3) — 가정법, 도치, 계속적 관계사, the 비교급, 가정법 현재
  ['If I were you, I would go.', 3],
  ['I wish I could speak English fluently.', 3],
  ['Not only did she win, but she also helped others.', 3],
  ['Hardly had he arrived when the show began.', 3],
  ['The proposal, which was rejected last year, has been revised.', 3],
  ['Despite the difficulty, she never gave up.', 3],
  ['The more you practice, the better you become.', 3],
  ['He suggested that she leave early.', 3],
  ['Neither of the answers is correct.', 3],
];

let failed = 0;
for (const [sentence, expected] of CASES) {
  const got = detectGrammarLevel(sentence);
  if (got !== expected) {
    failed += 1;
    console.error(`✗ "${sentence}" → ${got} (기대 ${expected})`);
  }
}

const ROWS = [
  { question: '사과', answer: 'apple' },
  { question: 'I have been there.', answer: 'been' },
  { question: 'I am a student.', answer: 'am' },
  { question: 'I am a student.', answer: 'am' }, // 중복
  { question: 'If I were you, I would go.', answer: 'were' },
];

const beginner = prepareQuestions(ROWS, 'beginner');
const intermediate = prepareQuestions(ROWS, 'intermediate');
const advanced = prepareQuestions(ROWS, 'advanced');

const assert = (cond, message) => {
  if (!cond) {
    failed += 1;
    console.error(`✗ ${message}`);
  }
};

assert(!beginner.some((r) => r.question.includes('have been')), '초급에 현재완료가 남아 있으면 안 된다');
assert(!beginner.some((r) => r.question.includes('If I were')), '초급에 가정법이 남아 있으면 안 된다');
assert(beginner.length === 2, '초급 문항은 단순문·단어만 남아야 한다');
assert(intermediate.some((r) => r.question.includes('have been')), '중급에는 현재완료가 포함되어야 한다');
assert(!intermediate.some((r) => r.question.includes('If I were')), '중급에는 가정법이 남아 있으면 안 된다');
assert(advanced.length === 4, '고급은 중복 제거 후 4문항이어야 한다');
assert(new Set(advanced.map((r) => r.question)).size === advanced.length, '같은 게임 안에서 중복 출제가 없어야 한다');

console.log(`level-filter: ${CASES.length}문장 판정 + 필터·중복 검사 → ${failed === 0 ? '통과' : `${failed}건 실패`}`);
process.exit(failed === 0 ? 0 : 1);
