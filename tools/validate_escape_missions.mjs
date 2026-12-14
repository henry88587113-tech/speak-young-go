/**
 * validate_escape_missions.mjs — 방탈출 미니게임(타이핑·문장 나열·보스 미션) 전수 검수
 *
 * 실행: node tools/validate_escape_missions.mjs
 *
 * 검사 항목
 *  1) 타이핑: 정답이 비어 있지 않고, 힌트(글자 수)와 실제 글자 수가 맞는지. 보기·정답 중복 없는지.
 *  2) 문장 나열: 칩을 이어 붙인 문자열 == 정답 문장(문장부호·대소문자 제외). 칩 3개 이상, 빈 칩 없음.
 *  3) 영어 철자: 37만 단어 사전(dwyl/english-words) 대조 — 오타 0건 확인.
 *  4) 한 판 구성(레벨별 30판 시뮬레이션): 문 수만큼 슬롯, 마지막 문은 보스(3~5), 일반 문에 타이핑·나열이 최소 1개씩,
 *     한 판 안 중복 없음, 채점 함수가 정답만 통과시키는지.
 */
import fs from 'node:fs';
import { ESCAPE_TYPING_BANK, ESCAPE_ORDER_BANK } from '../src/lib/escapeMissionBank.js';
import {
  ESCAPE_COURSES, buildEscapeLevel,
} from '../src/lib/escapeMaze.js';
import { buildEscapeDeck } from '../src/lib/escapeQuiz.js';
import {
  MISSION_BOSS, MISSION_CHOICE, MISSION_ORDER, MISSION_TYPING,
  isMissionCorrect, missionSeconds, normalizeAnswer,
} from '../src/lib/escapeMissions.js';

// localStorage 스텁 (Node 에서는 브라우저 저장소가 없다)
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const problems = [];
const fail = (msg) => problems.push(msg);
const DICT_PATH = process.env.DICT || '/workspace/tmp/words_alpha.txt';
const dictionary = fs.existsSync(DICT_PATH)
  ? new Set(fs.readFileSync(DICT_PATH, 'utf8').split(/\r?\n/).map((w) => w.trim().toLowerCase()).filter(Boolean))
  : null;
const PROPER = new Set(['jeju', 'seoul', 'korea', 'korean', 'english', 'island']);
const ALLOW_EXTRA = new Set(["it's", "i'm", "don't", "can't", "won't", "let's", "that's", "there's", 'however']);

function englishWords(text) {
  return String(text || '')
    .split(/\s+/)
    .map((t) => t.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, ''))
    .filter((t) => /[A-Za-z]/.test(t));
}

function checkSpelling(text, where) {
  if (!dictionary) return;
  for (const word of englishWords(text)) {
    const key = word.toLowerCase().replace(/'s$/, '').replace(/^'+|'+$/g, '');
    if (!key || key.includes("'")) continue;
    if (dictionary.has(key) || PROPER.has(key) || ALLOW_EXTRA.has(key)) continue;
    fail(`[${where}] 영어 철자 의심: "${word}"  (${text})`);
  }
}

const LEVELS = ['초등', '중등', '고등', '수능'];
const ids = new Map();
const prompts = new Map();

for (const q of [...ESCAPE_TYPING_BANK, ...ESCAPE_ORDER_BANK]) {
  if (ids.has(q.id)) fail(`id 중복: ${q.id}`);
  ids.set(q.id, true);
  if (!LEVELS.includes(q.level)) fail(`레벨 오류 ${q.id}: ${q.level}`);
  const prompt = String(q.prompt || '');
  if (!prompt.trim()) fail(`문제 없음 ${q.id}`);
  if (/^\s|\s$/.test(prompt) || / {2,}/.test(prompt) || /\s+[,.?!]/.test(prompt)) fail(`공백 이상 ${q.id}: ${prompt}`);
  if (/[ㄱ-ㅎㅏ-ㅣ]{2,}/.test(prompt)) fail(`자모 분리 의심 ${q.id}: ${prompt}`);
  if (prompts.has(prompt)) fail(`문제 중복 ${q.id} = ${prompts.get(prompt)}`);
  prompts.set(prompt, q.id);
  if (!q.why) fail(`해설 없음 ${q.id}`);
}

/* ── 타이핑 ── */
for (const q of ESCAPE_TYPING_BANK) {
  const answer = String(q.answer || '').trim();
  if (!answer) fail(`타이핑 정답 없음 ${q.id}`);
  if (answer !== normalizeAnswer(answer)) fail(`타이핑 정답 표기 이상 ${q.id}: "${answer}"`);
  if (/ {2,}/.test(answer)) fail(`타이핑 정답 공백 이상 ${q.id}`);
  for (const alt of q.accept || []) {
    if (normalizeAnswer(alt) === normalizeAnswer(answer)) fail(`accept 가 정답과 같음 ${q.id}: ${alt}`);
  }
  // 힌트에 적은 'N글자'와 실제 글자 수가 맞는지
  const m = /(\d+)글자/.exec(q.hint || '');
  if (m) {
    const letters = answer.replace(/[^A-Za-z가-힣]/g, '').length;
    if (Number(m[1]) !== letters) fail(`힌트 글자 수 불일치 ${q.id}: 힌트 ${m[1]} ≠ 실제 ${letters} (${answer})`);
  }
  if (q.level === '초등' || q.level === '중등' || q.level === '고등' || q.level === '수능') {
    // 정답에 한글이 섞이면 영어 사이트 타이핑 문제로 부적절
    if (/[가-힣]/.test(answer)) fail(`타이핑 정답에 한글 ${q.id}: ${answer}`);
  }
  checkSpelling(answer, q.id);
  // 채점: 정답은 통과, 오답은 불통과
  if (!isMissionCorrect(q, q.answer)) fail(`채점 실패(정답) ${q.id}`);
  if (isMissionCorrect(q, `${q.answer}x`)) fail(`채점 실패(오답) ${q.id}`);
  if (isMissionCorrect(q, '')) fail(`빈 답 통과 ${q.id}`);
}

/* ── 문장 나열 ── */
for (const q of ESCAPE_ORDER_BANK) {
  const tokens = Array.isArray(q.tokens) ? q.tokens : [];
  if (tokens.length < 3) fail(`칩 3개 미만 ${q.id}: ${tokens.length}`);
  if (tokens.length > 12) fail(`칩 12개 초과 ${q.id}: ${tokens.length}`);
  if (tokens.some((t) => !String(t).trim())) fail(`빈 칩 ${q.id}`);
  if (new Set(tokens).size !== tokens.length) {
    // 같은 단어가 두 번 나오면 화면에서 같은 칩을 두 번 눌러야 하므로 허용하되 알린다
    console.log(`ℹ️  중복 칩 ${q.id}: ${tokens.join(' ')}`);
  }
  if (normalizeAnswer(tokens.join(' ')) !== normalizeAnswer(q.answer)) {
    fail(`정답 문장 불일치 ${q.id}: 칩="${tokens.join(' ')}" vs 정답="${q.answer}"`);
  }
  if (!/[.!?]$/.test(String(q.answer).trim()) && !/["']$/.test(String(q.answer).trim())) {
    fail(`정답 문장에 마침표 없음 ${q.id}: ${q.answer}`);
  }
  checkSpelling(q.answer, q.id);
  if (!isMissionCorrect(q, [...tokens])) fail(`채점 실패(정답) ${q.id}`);
  if (!isMissionCorrect(q, tokens.join(' '))) fail(`채점 실패(문자열 정답) ${q.id}`);
  const wrongOrder = [...tokens].reverse();
  if (tokens.length > 2 && isMissionCorrect(q, wrongOrder)) fail(`뒤집어도 정답인 문장 ${q.id}`);
  if (isMissionCorrect(q, [])) fail(`빈 답 통과 ${q.id}`);
}

/* ── 한 판 구성 시뮬레이션 ── */
const RUNS = 30;
for (const course of ESCAPE_COURSES) {
  let sawTyping = 0;
  let sawOrder = 0;
  let sawBoss = 0;
  for (let i = 0; i < RUNS; i += 1) {
    const seed = Math.floor(Math.random() * 1e9);
    const level = buildEscapeLevel(course.id, seed);
    const deck = buildEscapeDeck(course.id, level.doorTotal, seed);
    if (deck.length !== level.doorTotal) fail(`${course.id}: 슬롯 ${deck.length} ≠ 문 ${level.doorTotal}`);
    const last = deck[deck.length - 1];
    if (!last || last.type !== MISSION_BOSS) fail(`${course.id}: 마지막 문이 보스가 아님 (${last?.type})`);
    else {
      sawBoss += 1;
      if (last.missionSize < 3 || last.missionSize > 5) fail(`${course.id}: 보스 미션 ${last.missionSize}개 (3~5 이어야 함)`);
      if (last.items.length !== last.missionSize) fail(`${course.id}: 보스 문항 ${last.items.length} ≠ ${last.missionSize}`);
      if (new Set(last.items.map((it) => it.id)).size !== last.items.length) fail(`${course.id}: 보스 안 문제 중복`);
      for (const item of last.items) {
        if (!item.answer) fail(`${course.id}: 보스 문항 정답 없음 ${item.id}`);
        if (item.type === MISSION_CHOICE && (!item.options || item.options.length !== 4)) fail(`${course.id}: 보스 객관식 보기 4개 아님 ${item.id}`);
        if (item.type === MISSION_CHOICE && item.options.filter((o) => String(o) === String(item.answer)).length !== 1) fail(`${course.id}: 보스 객관식 정답 1개 아님 ${item.id}`);
      }
    }
    const normals = deck.slice(0, -1);
    if (normals.some((s) => s.type === MISSION_TYPING)) sawTyping += 1; else fail(`${course.id}: 한 판에 타이핑 문 없음`);
    if (normals.some((s) => s.type === MISSION_ORDER)) sawOrder += 1; else fail(`${course.id}: 한 판에 문장 나열 문 없음`);
    const allIds = [];
    for (const slot of deck) {
      if (slot.type === MISSION_BOSS) allIds.push(...slot.items.map((it) => it.id));
      else allIds.push(slot.id);
    }
    if (new Set(allIds).size !== allIds.length) fail(`${course.id}: 한 판 안 문제 중복 ${allIds.join(',')}`);
    // 슬롯 종류별 제한 시간이 늘어났는지
    const base = course.quizSeconds;
    if (!(missionSeconds(MISSION_TYPING, base) > base)) fail(`${course.id}: 타이핑 시간이 늘지 않음`);
    if (!(missionSeconds(MISSION_ORDER, base) > missionSeconds(MISSION_TYPING, base))) fail(`${course.id}: 나열 시간 부족`);
  }
  console.log(`${course.id}: ${RUNS}판 · 타이핑 ${sawTyping} · 나열 ${sawOrder} · 보스 ${sawBoss}`);
}

const totalTyping = ESCAPE_TYPING_BANK.length;
const totalOrder = ESCAPE_ORDER_BANK.length;
console.log(`\n문항 수 — 타이핑 ${totalTyping} · 문장 나열 ${totalOrder}`);
for (const level of LEVELS) {
  const t = ESCAPE_TYPING_BANK.filter((q) => q.level === level).length;
  const o = ESCAPE_ORDER_BANK.filter((q) => q.level === level).length;
  console.log(`  ${level}: 타이핑 ${t} · 나열 ${o}`);
  if (!t) fail(`${level}: 타이핑 문항 없음`);
  if (!o) fail(`${level}: 나열 문항 없음`);
}

if (problems.length) {
  console.log(`\n❌ 문제 ${problems.length}건`);
  problems.forEach((p) => console.log(' -', p));
  process.exit(1);
}
console.log('\n✅ 오타·정답 1개·구성 검사 모두 통과');
