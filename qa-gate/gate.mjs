/**
 * gate.mjs — 영고(speak-young-go) 배포 전 자동 차단기
 *
 *   node qa-gate/gate.mjs            # 기본 (미로 시드 120개)
 *   SEEDS=300 node qa-gate/gate.mjs  # 미로 시드 늘리기
 *   SKIP_MAZE=1 node qa-gate/gate.mjs
 *
 * 하나라도 ERROR 면 exit 1 → GitHub Actions 가 푸시/배포를 막는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  makeReporter, scanText, deepScanText, checkChoice, makeUniqueGuard,
  gateMazeCells, reportAndExit,
} from './lib-gate.mjs';
import { ESCAPE_QUESTION_BANK, ESCAPE_LEVELS } from '../src/lib/escapeQuestionBank.js';
import { ESCAPE_TYPING_BANK, ESCAPE_ORDER_BANK } from '../src/lib/escapeMissionBank.js';
import { isMissionCorrect, normalizeAnswer } from '../src/lib/escapeMissions.js';
import {
  WORD_POOLS, SENTENCES, FILL_BLANKS, PATTERNS, LEVEL_TEST_QUESTIONS, DAILY_SENTENCES,
} from '../src/lib/gameData.js';
import { ESCAPE_COURSES, buildEscapeLevel, verifyEscapeReachability, escapeCourse } from '../src/lib/escapeMaze.js';

const SEEDS = Number(process.env.SEEDS || 120);
const r = makeReporter('영고');
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

console.log('== 1) 방탈출 4지선다 문제은행');
const gq = makeUniqueGuard(r, '방탈출');
for (const q of ESCAPE_QUESTION_BANK) {
  const where = `방탈출 ${q.id}`;
  gq.id(q.id, where);
  gq.prompt(q.prompt, where);
  if (!ESCAPE_LEVELS.includes(q.level)) r.fail(where, `레벨 이상: ${q.level}`);
  checkChoice(r, { where, prompt: q.prompt, options: q.options, answer: q.answer });
  if (!q.why) r.fail(where, '해설(why) 없음');
  else scanText(r, `${where} 해설`, q.why);
}
console.log(`   ${ESCAPE_QUESTION_BANK.length}문항 · id ${gq.size().ids} · 문장 ${gq.size().prompts}`);

console.log('== 2) 방탈출 미션(타이핑·문장 나열)');
const gm = makeUniqueGuard(r, '미션');
for (const q of ESCAPE_TYPING_BANK) {
  const where = `타이핑 ${q.id}`;
  gm.id(q.id, where);
  gm.prompt(q.prompt, where);
  if (!ESCAPE_LEVELS.includes(q.level)) r.fail(where, `레벨 이상: ${q.level}`);
  scanText(r, `${where} 문제`, q.prompt);
  if (!q.answer || !norm(q.answer)) r.fail(where, '정답 누락');
  else {
    scanText(r, `${where} 정답`, q.answer);
    if (/[가-힣]/.test(q.answer)) r.fail(where, `영어 사이트 타이핑 정답에 한글: ${q.answer}`);
    if (!isMissionCorrect(q, q.answer)) r.fail(where, '채점기가 정답을 틀렸다고 판정');
    if (isMissionCorrect(q, `${q.answer}x`)) r.fail(where, '오답이 통과됨');
  }
  if (!q.why) r.fail(where, '해설(why) 없음');
  const hint = /(\d+)글자/.exec(q.hint || '');
  if (hint) {
    const letters = String(q.answer || '').replace(/[^A-Za-z가-힣]/g, '').length;
    if (Number(hint[1]) !== letters) r.fail(where, `힌트 글자 수 불일치(힌트 ${hint[1]} ≠ 실제 ${letters})`);
  }
}
for (const q of ESCAPE_ORDER_BANK) {
  const where = `나열 ${q.id}`;
  gm.id(q.id, where);
  gm.prompt(q.prompt, where);
  if (!ESCAPE_LEVELS.includes(q.level)) r.fail(where, `레벨 이상: ${q.level}`);
  scanText(r, `${where} 문제`, q.prompt);
  const tokens = Array.isArray(q.tokens) ? q.tokens : [];
  if (tokens.length < 3) r.fail(where, `칩 3개 미만(${tokens.length})`);
  if (tokens.some((t) => !norm(t))) r.fail(where, '빈 칩');
  if (normalizeAnswer(tokens.join(' ')) !== normalizeAnswer(q.answer)) {
    r.fail(where, `칩을 이어 붙인 문장이 정답과 다름: "${tokens.join(' ')}" ≠ "${q.answer}"`);
  }
  if (!isMissionCorrect(q, tokens)) r.fail(where, '채점기가 정답 순서를 틀렸다고 판정');
  if (tokens.length > 2 && isMissionCorrect(q, [...tokens].reverse())) r.fail(where, '뒤집어도 정답 처리됨');
  if (!q.why) r.fail(where, '해설(why) 없음');
}
console.log(`   타이핑 ${ESCAPE_TYPING_BANK.length} · 나열 ${ESCAPE_ORDER_BANK.length}`);

console.log('== 3) 일반 게임 문제(단어·문장·빈칸·패턴·레벨테스트)');
for (const [level, list] of Object.entries(WORD_POOLS)) {
  const seen = new Set();
  list.forEach((w, i) => {
    const where = `단어 ${level}[${i}]`;
    if (!w.en || !w.ko) r.fail(where, `빈 값: ${JSON.stringify(w)}`);
    scanText(r, `${where} en`, String(w.en || ''));
    scanText(r, `${where} ko`, String(w.ko || ''));
    const key = norm(w.en).toLowerCase();
    if (seen.has(key)) r.fail(where, `단어 중복: ${w.en}`);
    seen.add(key);
  });
}
const gs = makeUniqueGuard(r, '문장');
for (const s of SENTENCES) {
  const where = `문장 ${s.question_id}`;
  gs.id(s.question_id, where);
  if (!s.ko || !Array.isArray(s.words) || !s.words.length) r.fail(where, '문장 문제 불완전');
  scanText(r, `${where} 해석`, String(s.ko || ''));
  (s.words || []).forEach((w, i) => scanText(r, `${where} 단어${i + 1}`, String(w)));
  gs.prompt((s.words || []).join(' '), where);
}
const gb = makeUniqueGuard(r, '빈칸');
for (const f of FILL_BLANKS) {
  const where = `빈칸 ${f.question_id}`;
  gb.id(f.question_id, where);
  if (!String(f.sentence || '').includes('___')) r.fail(where, "빈칸 표시('___') 없음");
  scanText(r, `${where} 문장`, String(f.sentence || ''));
  checkChoice(r, { where, prompt: null, options: f.options, answer: f.answer });
}
for (const p of PATTERNS) {
  const where = `패턴 ${p.pattern}`;
  scanText(r, `${where} 패턴`, String(p.pattern || ''));
  if ((p.words || []).length !== (p.translations || []).length) {
    r.fail(where, '단어/해석 수 불일치');
  }
}
for (const [part, list] of Object.entries(LEVEL_TEST_QUESTIONS || {})) {
  list.forEach((q, i) => {
    checkChoice(r, {
      where: `레벨테스트 ${part}[${i}]`, prompt: q.question, options: q.options, answer: q.answer,
    });
  });
}
(DAILY_SENTENCES || []).forEach((d, i) => {
  const text = typeof d === 'string' ? d : (d.en || d.sentence || '');
  scanText(r, `데일리문장[${i}]`, String(text || ''));
});

console.log('== 4) 방탈출 카드 구성(코스별 30판)');
for (const course of ESCAPE_COURSES) {
  for (let i = 0; i < 30; i += 1) {
    const seed = Math.floor(Math.random() * 1e9);
    let level;
    try {
      level = buildEscapeLevel(course.id, seed);
    } catch (e) {
      r.fail(`구성 ${course.id}`, `미로 생성 실패: ${e.message}`);
      break;
    }
    if (level.doors.length !== escapeCourse(course.id).doors) {
      r.fail(`구성 ${course.id}`, `문 ${level.doors.length} ≠ ${escapeCourse(course.id).doors}`);
    }
  }
}

if (!process.env.SKIP_MAZE) {
  console.log(`== 5) 미로 도달성 (코스 ${ESCAPE_COURSES.length} × 시드 ${SEEDS})`);
  const maze = gateMazeCells(r, {
    courses: ESCAPE_COURSES, buildLevel: buildEscapeLevel, verifyReachability: verifyEscapeReachability,
    courseOf: escapeCourse, seeds: SEEDS,
  });
  console.log(`   ${maze.checked}판 검사 · 길을 뚫어 고친 판 ${maze.repaired}`);
}

console.log('== 6) 번역 t 가림(TDZ) 정적 검사');
{
  // `const t = setTimeout(...)` 처럼 지역 변수 t 가 i18n 번역 함수 t를 가리면
  // t("gc2.timeout") 호출이 초기화 전 접근(Cannot access 't' before initialization)으로 터진다.
  const srcDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((ent) => {
    const p = path.join(dir, ent.name);
    return ent.isDirectory() ? walk(p) : /\.(js|jsx|mjs)$/.test(ent.name) ? [p] : [];
  });
  let scanned = 0;
  for (const file of walk(srcDir)) {
    const code = fs.readFileSync(file, 'utf8');
    if (!/\bt\s*\(/.test(code)) continue;
    scanned += 1;
    for (const m of code.matchAll(/\b(?:const|let)\s+t\s*=\s*(?!\s*\()/g)) {
      const line = code.slice(0, m.index).split('\n').length;
      r.fail(`TDZ ${path.relative(srcDir, file)}:${line}`, '지역 변수 t 가 번역 함수 t를 가립니다 — 변수 이름을 바꾸세요');
    }
  }
  console.log(`   ${scanned}개 파일 검사`);
}

reportAndExit(r, { title: '영고(speak-young-go) 배포 전 차단기' });
