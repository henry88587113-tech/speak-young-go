#!/usr/bin/env node
/**
 * question-review.mjs — 새 문항 2중 검수 (영고)
 *
 * 문항을 새로 추가·수정할 때 반드시 두 단계를 통과시킨다.
 *   1단계 구조 검사 : 필수 값 · 보기 4개 · 보기 중복 · 정답 1개 · 빈칸 표시
 *   2단계 문맥 검사 : 영어 사이트에 한글 섞임 · 보기 품기 · 보기 오타/공백
 *
 * 쓰는 법
 *   node scripts/question-review.mjs                 # 저장소의 기본 문제은행 전수 검사
 *   node scripts/question-review.mjs 새문항.json      # 새 문항 파일 검사
 *   node scripts/question-review.mjs 새문항.csv       # CSV(문제,보기1,보기2,보기3,보기4,정답) 검사
 *
 * 종료 코드 0 = 통과, 1 = 실패(저장하면 안 됨)
 */
import fs from 'node:fs';
import path from 'node:path';
import { makeReporter, checkOptionHygiene, checkLanguageMix } from '../qa-gate/lib-gate.mjs';
import { ESCAPE_QUESTION_BANK } from '../src/lib/escapeQuestionBank.js';
import { FILL_BLANKS, LEVEL_TEST_QUESTIONS } from '../src/lib/gameData.js';

const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

function stage1(r, q, where) {
  const prompt = norm(q.prompt || q.question || q.sentence);
  const options = q.options || q.choices || [];
  const answer = norm(q.answer);
  if (!prompt) r.fail(`${where} 1단계`, '문제 문장이 비어 있음');
  if (q.sentence && !String(q.sentence).includes('___')) r.fail(`${where} 1단계`, "빈칸 문제에 빈칸('___')이 없음");
  if (!answer) r.fail(`${where} 1단계`, '정답이 비어 있음');
  if (!Array.isArray(options) || options.length < 2) {
    r.fail(`${where} 1단계`, `보기가 2개 미만(${Array.isArray(options) ? options.length : 0})`);
    return;
  }
  if (options.some((o) => !norm(o))) r.fail(`${where} 1단계`, '빈 보기가 있음');
  const normed = options.map(norm);
  if (new Set(normed).size !== normed.length) r.fail(`${where} 1단계`, '같은 보기가 두 번 있음');
  if (answer && normed.filter((o) => o === answer).length !== 1) {
    r.fail(`${where} 1단계`, `정답이 보기에 정확히 없거나 여러 개(${normed.filter((o) => o === answer).length}개)`);
  }
}

function stage2(r, q, where) {
  const options = q.options || q.choices || [];
  const answer = norm(q.answer);
  const englishOptions = options.every((o) => !/[가-힣]/.test(String(o)));
  checkOptionHygiene(r, { where: `${where} 2단계`, options, answer, lang: englishOptions ? 'en' : 'ko' });
  checkLanguageMix(r, {
    where: `${where} 2단계`, label: '정답', text: answer, site: englishOptions ? 'en' : 'ko', error: englishOptions,
  });
  options.forEach((o, i) => {
    if (norm(o) === answer) return;
    checkLanguageMix(r, {
      where: `${where} 2단계`, label: `보기${i + 1}`, text: o, site: englishOptions ? 'en' : 'ko', error: false,
    });
  });
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  return lines.map((line) => {
    const parts = []; let cur = ''; let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') { quoted = !quoted; continue; }
      if (ch === ',' && !quoted) { parts.push(cur); cur = ''; continue; }
      cur += ch;
    }
    parts.push(cur);
    return { prompt: parts[0], options: parts.slice(1, 5), answer: parts[5] };
  });
}

const arg = process.argv[2];
let items = [];
let label = '기본 문제은행';

if (arg) {
  const abs = path.resolve(arg);
  if (!fs.existsSync(abs)) {
    console.error(`파일을 찾을 수 없습니다: ${arg}`);
    process.exit(1);
  }
  const text = fs.readFileSync(abs, 'utf8');
  label = path.basename(abs);
  if (/\.csv$/i.test(arg)) items = parseCsv(text);
  else {
    const parsed = JSON.parse(text);
    items = Array.isArray(parsed) ? parsed : (parsed.items || parsed.questions || []);
  }
} else {
  items = [
    ...ESCAPE_QUESTION_BANK.map((q) => ({ prompt: q.prompt, options: q.options, answer: q.answer, why: q.why })),
    ...FILL_BLANKS.map((q) => ({ prompt: q.sentence, sentence: q.sentence, options: q.options, answer: q.answer })),
    ...Object.values(LEVEL_TEST_QUESTIONS || {}).flat().map((q) => ({ prompt: q.question, options: q.options, answer: q.answer })),
  ];
}

if (items.length === 0) {
  console.error('검사할 문항이 없습니다.');
  process.exit(1);
}

const r = makeReporter(`문항 검수 ${label}`);
const seen = new Map();
items.forEach((q, i) => {
  const where = `${label}[${i + 1}]`;
  stage1(r, q, where);
  stage2(r, q, where);
  const prompt = norm(q.prompt || q.question || q.sentence);
  if (prompt) {
    if (seen.has(prompt)) r.warn(where, `같은 문제 문장이 이미 있음: "${prompt.slice(0, 40)}"`);
    else seen.set(prompt, where);
  }
});

console.log(`\n📋 2중 검수 — ${label} · ${items.length}문항`);
console.log('   1단계 구조 · 2단계 문맥 검사 완료');
console.log(`   ERROR ${r.problems.length}건 · WARN ${r.warnings.length}건`);
if (r.warnings.length) r.warnings.slice(0, 15).forEach((w) => console.log('   ⚠️ ', w));
if (r.problems.length) {
  r.problems.slice(0, 30).forEach((p) => console.log('   ❌ ', p));
  console.log('\n❌ 검수 실패 — 이 문항은 저장하지 마세요.');
  process.exit(1);
}
console.log('✅ 2중 검수 통과 — 저장해도 좋습니다.');
