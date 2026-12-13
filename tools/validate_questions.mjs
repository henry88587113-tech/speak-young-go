/**
 * validate_questions.mjs — 영고 문제은행 검수.
 *  1) 방탈출 문제: id 중복, 보기 4개·서로 다름, 정답이 보기 안에 1개만, 문제 문장 중복, 레벨별 문항 수
 *  2) 일반 게임 문제: 단어장 중복·빈 값, 문장/빈칸 문제의 정답·보기 형식
 */
import { ESCAPE_QUESTION_BANK, ESCAPE_LEVELS } from '../src/lib/escapeQuestionBank.js';
import { WORD_POOLS, SENTENCES, FILL_BLANKS, PATTERNS } from '../src/lib/gameData.js';

const problems = [];
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// ── 방탈출
const ids = new Map();
const prompts = new Map();
for (const q of ESCAPE_QUESTION_BANK) {
  if (ids.has(q.id)) problems.push(`방탈출 id 중복: ${q.id}`);
  ids.set(q.id, true);
  const p = norm(q.prompt);
  if (prompts.has(p)) problems.push(`방탈출 문제 중복: ${q.id} = ${prompts.get(p)} (${p.slice(0, 40)})`);
  prompts.set(p, q.id);
  if (!ESCAPE_LEVELS.includes(q.level)) problems.push(`레벨 오류 ${q.id}: ${q.level}`);
  if (!Array.isArray(q.options) || q.options.length !== 4) problems.push(`보기 4개 아님 ${q.id}: ${q.options?.length}`);
  const uniq = new Set((q.options || []).map(norm));
  if (uniq.size !== (q.options || []).length) problems.push(`보기 중복 ${q.id}`);
  const hits = (q.options || []).filter((o) => norm(o) === norm(q.answer)).length;
  if (hits !== 1) problems.push(`정답이 보기에 ${hits}개 ${q.id}: ${q.answer}`);
  if (!q.why) problems.push(`해설 없음 ${q.id}`);
  if (/^\s|\s$/.test(q.prompt) || / {3,}/.test(q.prompt) || /\s+[,.?!]/.test(q.prompt)) problems.push(`공백 이상 ${q.id}`);
}

const byLevel = {};
const byCat = {};
for (const q of ESCAPE_QUESTION_BANK) {
  byLevel[q.level] = (byLevel[q.level] || 0) + 1;
  byCat[q.cat] = (byCat[q.cat] || 0) + 1;
}

// ── 단어장
for (const [lv, list] of Object.entries(WORD_POOLS)) {
  const seen = new Set();
  for (const w of list) {
    if (!w.en || !w.ko) problems.push(`단어 빈 값 ${lv}: ${JSON.stringify(w)}`);
    const k = String(w.en).toLowerCase();
    if (seen.has(k)) problems.push(`단어 중복 ${lv}: ${w.en}`);
    seen.add(k);
  }
}

// ── 문장·빈칸
for (const s of SENTENCES) {
  if (!s.question_id || !s.words?.length || !s.ko) problems.push(`문장 문제 불완전: ${JSON.stringify(s).slice(0, 80)}`);
}
for (const f of FILL_BLANKS) {
  if (!f.sentence?.includes('___')) problems.push(`빈칸 표시 없음: ${f.question_id}`);
  if (!f.options?.includes(f.answer)) problems.push(`빈칸 정답이 보기에 없음: ${f.question_id}`);
  if (new Set(f.options).size !== f.options.length) problems.push(`빈칸 보기 중복: ${f.question_id}`);
}
for (const p of PATTERNS) {
  if (p.words.length !== p.translations.length) problems.push(`패턴 단어/해석 수 불일치: ${p.pattern}`);
}

console.log('방탈출 총', ESCAPE_QUESTION_BANK.length, '문항');
console.log('레벨별', byLevel);
console.log('종류별', byCat);
console.log('일반: 단어', Object.values(WORD_POOLS).reduce((a, b) => a + b.length, 0),
  '· 문장', SENTENCES.length, '· 빈칸', FILL_BLANKS.length, '· 패턴', PATTERNS.length);
if (problems.length) {
  console.log('\n❌ 문제', problems.length, '건');
  problems.forEach((p) => console.log(' -', p));
  process.exit(1);
}
console.log('\n✅ 구조·정답 1개·중복 검사 통과');
