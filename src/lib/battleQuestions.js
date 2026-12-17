/**
 * battleQuestions.js — 실시간 대결방 문제 만들기 (영고 문제은행 → 4지선다)
 *
 * 2026-12-17 성헌님 요청([#37941]) — "영고 자체 영어 학습 문제은행과 난이도(초등/중등/고등·수능)를
 * 골라서 방을 열 수 있게".
 *
 *  · 1순위: 선생님이 [관리자 → 콘텐츠]에서 올린 문제(GameContent · timed-quiz)를 그 난이도로 읽는다.
 *    (브라우저 저장소 기반이라 올린 사람의 기기에서 방을 열면 그 교재가 그대로 방에 담긴다.)
 *  · 2순위: 올린 문제가 없으면 영고 기본 문제은행(WORD_POOLS)에서 같은 난이도 단어로 만든다.
 *  · 보기는 항상 4개, 정답은 정확히 1개. 뜻이 겹치는 함정 보기는 넣지 않는다.
 *  · 문제·정답은 방 문서 1건에 그대로 담긴다 — 학생 기기는 문제은행을 따로 읽지 않는다.
 */
import { WORD_POOLS, shuffleArray } from '@/lib/gameData.js';
import { loadGameContent } from '@/lib/gameContentLoader.js';

export const BATTLE_DIFFICULTIES = [
  { id: 'elem', label: '초등', emoji: '🌱', desc: '기초 단어·뜻', userLevel: 1, pool: 'beginner', accent: '#22C55E' },
  { id: 'mid', label: '중등', emoji: '📘', desc: '중학 필수 어휘', userLevel: 5, pool: 'intermediate', accent: '#3B82F6' },
  { id: 'high', label: '고등·수능', emoji: '🎓', desc: '수능·고급 어휘', userLevel: 9, pool: 'advanced', accent: '#8B5CF6' },
];

export const BATTLE_QUESTION_COUNTS = [5, 10, 15, 20];

/** 받침에 맞는 조사 — “결정”을 / “사과”를 (뜻 뒤에 붙는 을·를) */
function josa(text, withBatchim, withoutBatchim) {
  const raw = String(text || '').replace(/\s*\([^)]*\)\s*$/, '').trim(); // "눈(신체)" → "눈"
  const code = raw.charCodeAt(raw.length - 1);
  if (!(code >= 0xac00 && code <= 0xd7a3)) return withBatchim;
  return (code - 0xac00) % 28 > 0 ? withBatchim : withoutBatchim;
}

export function battleDifficulty(id) {
  return BATTLE_DIFFICULTIES.find((d) => d.id === id) || BATTLE_DIFFICULTIES[0];
}

/** 같은 뜻·같은 철자의 보기가 두 번 나오지 않게 한다 */
function uniqueOptions(correct, candidates) {
  const out = [correct];
  const norm = (s) => String(s || '').trim().toLowerCase();
  for (const cand of candidates) {
    const value = String(cand || '').trim();
    if (!value) continue;
    if (out.some((o) => norm(o) === norm(value))) continue;
    out.push(value);
    if (out.length === 4) break;
  }
  return out;
}

/** 문제 하나(4지선다) — 정답이 보기 안에 반드시 있어야 한다 */
function makeQuestion({ id, prompt, answer, distractors, why }) {
  const options = uniqueOptions(answer, shuffleArray(distractors.filter(Boolean)));
  if (options.length < 4) return null;
  return { id, q: prompt, options: shuffleArray(options), answer, why: why || '' };
}

/**
 * 방에 담을 문제 목록을 만든다.
 * @param {object} opts
 * @param {string} opts.difficultyId  elem | mid | high
 * @param {number} opts.count         문제 수 (5·10·15·20)
 * @returns {Promise<Array>} [{ id, q, options[4], answer, why }]
 */
export async function buildBattleQuestions({ difficultyId = 'elem', count = 10 } = {}) {
  const diff = battleDifficulty(difficultyId);
  const want = Math.max(3, Math.min(30, Number(count) || 10));
  const pool = WORD_POOLS[diff.pool] || WORD_POOLS.beginner;

  /* ① 선생님이 올린 문제(GameContent) — 뜻(한국어) → 영어 단어 */
  let uploaded = [];
  try {
    const rows = await loadGameContent({ gameType: 'timed-quiz', userLevel: diff.userLevel, minCount: want });
    uploaded = (rows || [])
      .filter((r) => r && typeof r.answer === 'string' && r.answer.trim() && typeof r.question === 'string' && r.question.trim())
      .map((r) => ({ ko: r.question.trim(), en: r.answer.trim(), example: r.example || '', exampleKo: r.example_translation || '' }));
  } catch (e) {
    uploaded = [];
  }

  const built = [];
  const usedAnswers = new Set();

  if (uploaded.length >= 4) {
    const answerPool = uploaded.map((u) => u.en);
    for (const item of shuffleArray(uploaded)) {
      if (built.length >= want) break;
      if (usedAnswers.has(item.en.toLowerCase())) continue;
      const q = makeQuestion({
        id: `bq${built.length + 1}`,
        prompt: `“${item.ko}”의 영어 단어는?`,
        answer: item.en,
        distractors: answerPool.filter((a) => a !== item.en),
        why: item.example ? `${item.en} — ${item.example}${item.exampleKo ? ` (${item.exampleKo})` : ''}` : `${item.ko} = ${item.en}`,
      });
      if (!q) continue;
      usedAnswers.add(item.en.toLowerCase());
      built.push(q);
    }
  }

  /* ② 기본 문제은행(WORD_POOLS) — 올린 문제가 모자라면 같은 난이도 단어로 채운다 */
  if (built.length < want) {
    const meaningPool = pool.map((w) => w.en);
    for (const word of shuffleArray(pool)) {
      if (built.length >= want) break;
      if (usedAnswers.has(word.en.toLowerCase())) continue;
      const q = makeQuestion({
        id: `bq${built.length + 1}`,
        prompt: `“${word.ko}”${josa(word.ko, '을', '를')} 영어로 하면?`,
        answer: word.en,
        distractors: meaningPool.filter((a) => a !== word.en),
        why: `${word.ko} = ${word.en}`,
      });
      if (!q) continue;
      usedAnswers.add(word.en.toLowerCase());
      built.push(q);
    }
  }

  return built;
}

/** 방 제목 — 난이도와 문제 수를 한 줄로 */
export function battleUnitTitle(difficultyId, count) {
  const diff = battleDifficulty(difficultyId);
  return `${diff.label} ${diff.desc} · ${count}문제`;
}
