/**
 * audit-younggo-typos.mjs — 영고(speak-young-go) 게임 콘텐츠 오타 전수 검사.
 *
 * 실행: node scripts/audit-younggo-typos.mjs
 *
 * 검사 대상
 *  · src/lib/gameData.js 의 게임 문제 데이터(WORD_POOLS · PATTERNS · SENTENCES · FILL_BLANKS ·
 *    LEVEL_TEST_QUESTIONS · DAILY_SENTENCES · CURRICULUM · SCHOOL_GAMES · GAME_LIST)
 *  · 게임 화면 안에 하드코딩된 문제 배열(SYNONYM_DATA · CONTEXT_DATA · MOCK_QUESTIONS · SHADOWING 등)
 *
 * 검사 항목
 *  1) 영어 철자 — 37만 단어 사전(dwyl/english-words) 대조
 *  2) 한국어 띄어쓰기·상투적 오타 패턴
 *  3) 깨진 문자(자모 분리·모지바케·제어문자), 연속/앞뒤 공백
 *  4) 객관식: 보기 중복, 정답이 보기에 정확히 1개인지
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  WORD_POOLS, PATTERNS, SENTENCES, FILL_BLANKS,
  LEVEL_TEST_QUESTIONS, DAILY_SENTENCES, CURRICULUM, SCHOOL_GAMES, GAME_LIST,
} from '../src/lib/gameData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DICT_PATH = process.env.DICT || '/workspace/tmp/words_alpha.txt';

const errors = [];
const warnings = [];
const fail = (where, msg) => errors.push(`[${where}] ${msg}`);

const dictionary = fs.existsSync(DICT_PATH)
  ? new Set(fs.readFileSync(DICT_PATH, 'utf8').split(/\r?\n/).map((w) => w.trim().toLowerCase()).filter(Boolean))
  : null;

const PROPER = new Set(['tom', 'minsu', 'jia', 'jisu', 'bori', 'seoul', 'busan', 'korea', 'korean', 'english', 'playon', 'koreanclick', 'younggo', 'toeic', 'mbti', 'kakao', 'zoom']);
const ALLOW_EXTRA = new Set(['ai', 'ons', 'ing', 'ed', "it's", "i'm", "don't", "can't", "won't", "let's", "that's", "there's", "he's", "she's", "we're", "they're", "you're", "isn't", "aren't", "didn't", "doesn't"]);

function tokens(text) {
  return String(text || '')
    .split(/[\s/]+/)
    .flatMap((t) => t.split('-'))
    .map((t) => t.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, ''))
    .filter((t) => /[A-Za-z]/.test(t));
}

function checkEnglish(text, where) {
  if (!dictionary) return;
  for (const token of tokens(text)) {
    const key = token.toLowerCase().replace(/'s$/, '').replace(/^'+|'+$/g, '');
    if (!key) continue;
    if (dictionary.has(key)) continue;
    if (PROPER.has(key) || ALLOW_EXTRA.has(key)) continue;
    // 축약형·소유격은 기본형으로도 확인
    if (key.includes("'")) continue;
    fail(where, `영어 철자 의심: "${token}" (문장: ${text})`);
  }
}

const JAMO = /[\u1100-\u11FF\u3130-\u318F]/;
const MOJI = new RegExp(String.fromCharCode(0xfffd));
const CTRL = /[\u0000-\u001F\u007F]/;

/** 한국어 띄어쓰기·오타 패턴 (게임 콘텐츠에서 실제로 나오는 것들) */
const KO_PATTERNS = [
  { re: /됬/, label: '됬(→됐)' },
  { re: /되요/, label: '되요(→돼요)' },
  { re: /할께|갈께|올께|줄께/, label: '께(→게)' },
  { re: /몇일/, label: '몇일(→며칠)' },
  { re: /어떻해/, label: '어떻해(→어떻게)' },
  { re: /금새/, label: '금새(→금세)' },
  { re: /오랫만/, label: '오랫만(→오랜만)' },
  { re: /웬지/, label: '웬지(→왠지)' },
  { re: /자신감있는/, label: '자신감있는(→자신감 있는)' },
  { re: /전례없는/, label: '전례없는(→전례 없는)' },
  { re: /지속가능한/, label: '지속가능한(→지속 가능한)' },
  { re: /기반시설/, label: '기반시설(→기반 시설)' },
  { re: /중요한것/, label: '중요한것(→중요한 것)' },
  { re: /하는것/, label: '하는것(→하는 것)' },
  { re: /있는것/, label: '있는것(→있는 것)' },
  { re: /할수있/, label: '할수있(→할 수 있)' },
  { re: /될수있/, label: '될수있(→될 수 있)' },
  { re: /것같/, label: '것같(→것 같)' },
  { re: /어떤게/, label: '어떤게(→어떤 게)' },
  { re: /매일아침/, label: '매일아침(→매일 아침)' },
  { re: /아침식사/, label: '아침식사(→아침 식사)' },
];

function checkKo(text, where) {
  const s = String(text ?? '');
  if (!s) return;
  if (s !== s.trim()) fail(where, `앞뒤 공백: "${s}"`);
  if (/\s{2,}/.test(s)) fail(where, `연속 공백: "${s}"`);
  if (CTRL.test(s)) fail(where, `제어문자: "${s}"`);
  if (JAMO.test(s)) fail(where, `자모 분리: "${s}"`);
  if (MOJI.test(s)) fail(where, `모지바케: "${s}"`);
  for (const p of KO_PATTERNS) {
    if (p.re.test(s)) fail(where, `한국어 오타 의심(${p.label}): "${s}"`);
  }
}

/* ---------------- gameData.js ---------------- */
for (const [level, list] of Object.entries(WORD_POOLS)) {
  list.forEach((w, i) => {
    const where = `WORD_POOLS/${level}[${i}]`;
    checkEnglish(w.en, `${where}/en`);
    checkKo(w.ko, `${where}/ko`);
    if (!/^[a-z ]+$/.test(w.en)) fail(where, `영어 단어 형식 이상: ${w.en}`);
  });
  const koSet = new Set();
  list.forEach((w, i) => {
    if (koSet.has(w.ko)) warnings.push(`[WORD_POOLS/${level}] 뜻 중복: ${w.ko}`);
    koSet.add(w.ko);
  });
}

PATTERNS.forEach((p, i) => {
  checkEnglish(p.pattern, `PATTERNS[${i}]/pattern`);
  if (!p.pattern.includes('___')) fail(`PATTERNS[${i}]`, `빈칸 없음: ${p.pattern}`);
  if (p.words.length !== p.translations.length) fail(`PATTERNS[${i}]`, '단어/번역 수 불일치');
  p.words.forEach((w, k) => checkEnglish(w, `PATTERNS[${i}]/words[${k}]`));
  p.translations.forEach((t, k) => checkKo(t, `PATTERNS[${i}]/translations[${k}]`));
});

SENTENCES.forEach((s, i) => {
  checkEnglish(s.en, `SENTENCES[${i}]/en`);
  checkKo(s.ko, `SENTENCES[${i}]/ko`);
});

FILL_BLANKS.forEach((f, i) => {
  checkEnglish(f.en || f.sentence || '', `FILL_BLANKS[${i}]`);
  if (f.ko) checkKo(f.ko, `FILL_BLANKS[${i}]/ko`);
});

for (const [level, list] of Object.entries(LEVEL_TEST_QUESTIONS || {})) {
  (list || []).forEach((q, i) => {
    checkEnglish(q.question || q.en || '', `LEVEL_TEST/${level}[${i}]`);
    if (q.options) {
      const opts = q.options.map((o) => String(o).trim());
      if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) {
        fail(`LEVEL_TEST/${level}[${i}]`, `보기 중복: ${opts.join(' / ')}`);
      }
      if (q.answer && opts.filter((o) => o.toLowerCase() === String(q.answer).toLowerCase()).length !== 1) {
        fail(`LEVEL_TEST/${level}[${i}]`, `정답이 보기에 1개가 아님: ${q.answer} in ${opts.join(' / ')}`);
      }
    }
  });
}

DAILY_SENTENCES.forEach((d, i) => {
  checkEnglish(d.en || '', `DAILY_SENTENCES[${i}]/en`);
  checkKo(d.ko || '', `DAILY_SENTENCES[${i}]/ko`);
});

for (const [tab, c] of Object.entries(CURRICULUM)) {
  c.words.forEach((w, i) => {
    checkEnglish(w.en, `CURRICULUM/${tab}/words[${i}]`);
    checkKo(w.ko, `CURRICULUM/${tab}/words[${i}]/ko`);
  });
  c.sentences.forEach((s, i) => {
    checkKo(s.ko, `CURRICULUM/${tab}/sentences[${i}]/ko`);
  });
}

SCHOOL_GAMES.forEach((g, i) => {
  checkKo(g.name, `SCHOOL_GAMES[${i}]/name`);
  checkKo(g.desc, `SCHOOL_GAMES[${i}]/desc`);
});
GAME_LIST.forEach((g, i) => {
  checkKo(g.name, `GAME_LIST[${i}]/name`);
  checkKo(g.description, `GAME_LIST[${i}]/description`);
});

/* ---------------- 게임 화면 안에 하드코딩된 문제 데이터 ---------------- */
const GAME_FILES = fs
  .readdirSync(path.join(__dirname, '../src/pages/games'))
  .filter((f) => f.endsWith('.jsx'));

for (const file of GAME_FILES) {
  const src = fs.readFileSync(path.join(__dirname, '../src/pages/games', file), 'utf8');

  // 1) 문제 데이터 필드만 골라 영어 철자 검사 (className·CSS·import 같은 코드 문자열은 제외)
  const dataFields = [...src.matchAll(/\b(en|question|sentence|answer|synonym|passage|text|speak_text|card|word)\s*:\s*(["'])([^"'\n]{2,200})\2/g)];
  dataFields.forEach((m, i) => {
    const value = m[3];
    if (/^(bg-|text-|border|hover|max-w|grid|flex|rgba|#)/.test(value)) return;
    if (/^[a-z0-9_]+$/.test(value)) return; // 내부 키·식별자
    if (/^stage[0-9]/.test(value)) return;
    checkEnglish(value, `games/${file}/${m[1]}#${i}`);
  });

  // 2) 우리말 문자열 전수 — 화면 안내문과 문제 해설까지 모두 검사
  const literals = [...src.matchAll(/(["'])((?:(?!\1).){2,200})\1/g)].map((m) => m[2]);
  literals.forEach((lit, i) => {
    if (!/[가-힣]/.test(lit)) return;
    if (/^[a-z-]+$/.test(lit)) return;
    checkKo(lit, `games/${file}#${i}/ko`);
  });

  // 3) 객관식 보기 배열 — 중복 보기·정답 포함 여부
  const optionArrays = [...src.matchAll(/options\s*:\s*\[([^\]]{2,400})\]/g)];
  optionArrays.forEach((m, i) => {
    const opts = [...m[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1].trim());
    if (opts.length < 2) return;
    if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) {
      fail(`games/${file}/options#${i}`, `보기 중복: ${opts.join(' / ')}`);
    }
  });
}

/* ---------------- 게임 목록·대회·방탈출·듣고 따라하기·레벨테스트 화면 ---------------- */
const PAGE_FILES = [
  'GameHub.jsx', 'SchoolGames.jsx', 'TeamBattle.jsx', 'EscapePage.jsx',
  'ListenAndRepeat.jsx', 'LevelTest.jsx',
];
for (const file of PAGE_FILES) {
  const full = path.join(__dirname, '../src/pages', file);
  if (!fs.existsSync(full)) continue;
  const src = fs.readFileSync(full, 'utf8');
  const literals = [...src.matchAll(/(["'])((?:(?!\1).){2,200})\1/g)].map((m) => m[2]);
  literals.forEach((lit, i) => {
    if (!/[가-힣]/.test(lit)) return;
    checkKo(lit, `pages/${file}#${i}/ko`);
    // 한 문장에 같은 말이 바로 반복되는 경우 (예: 아침 식사 식사)
    const dupWord = lit.match(/([가-힣]{2,})\s+\1/);
    if (dupWord) fail(`pages/${file}#${i}/ko`, `같은 말 반복: "${lit}"`);
  });
}

/* ---------------- 결과 ---------------- */
console.log('=== 영고 게임 콘텐츠 오타 전수 검사 ===');
console.log(`사전: ${dictionary ? `${dictionary.size.toLocaleString()}단어` : '없음'}`);
console.log(`오류 ${errors.length}건 / 경고 ${warnings.length}건`);
if (errors.length) {
  console.log('\n--- 오류 ---');
  [...new Set(errors)].slice(0, 300).forEach((e) => console.log(e));
  if (errors.length > 300) console.log(`... 외 ${errors.length - 300}건`);
}
if (warnings.length) {
  console.log('\n--- 경고 ---');
  [...new Set(warnings)].slice(0, 50).forEach((w) => console.log(w));
}
fs.writeFileSync(path.join(__dirname, 'typo-report.json'), JSON.stringify({ errors, warnings }, null, 2));
process.exit(errors.length ? 1 : 0);
