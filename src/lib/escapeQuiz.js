/**
 * escapeQuiz.js — 미로 방탈출 문제 뽑기 (Fisher-Yates 셔플 · 중복 없음)
 *
 * 성헌님 지시: "방탈출게임은 반복되지 않게 문제를 많이 넣어줘서 랜덤으로 문제가 나가게 해줘"
 *
 * · 문제은행(escapeQuestionBank.js 180문항)에서 코스 난이도에 맞는 문제만 골라
 *   Fisher-Yates 알고리즘으로 완전히 섞는다. (모든 순열이 같은 확률)
 * · 한 판에서 이미 쓴 문제는 다시 내지 않는다.
 * · 바로 앞 두 판에서 나온 문제는 되도록 건너뛰어, 연속으로 플레이해도 같은 문제가 반복되지 않는다.
 * · 정답 보기 위치도 매번 섞어서, 정답이 늘 같은 번호에 오지 않게 한다.
 */
import { ESCAPE_QUESTION_BANK } from './escapeQuestionBank.js';

const HISTORY_KEY = 'younggo_escape_history_v1';
const AVOID_RUNS = 2; // 최근 몇 판의 문제를 피할지

/** 시드 고정 난수 (같은 시드 → 같은 순서) */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates 셔플 — 원본을 바꾸지 않고 새 배열을 돌려준다 */
export function shuffleFisherYates(list, rand = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function readHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
}

function writeHistory(history) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch (e) {
    /* 저장 실패해도 게임은 계속 */
  }
}

function recentIds(level) {
  const history = readHistory();
  const runs = Array.isArray(history[level]) ? history[level] : [];
  const ids = new Set();
  runs.slice(-AVOID_RUNS).forEach((run) => (run || []).forEach((id) => ids.add(id)));
  return ids;
}

function rememberRun(level, ids) {
  const history = readHistory();
  const runs = Array.isArray(history[level]) ? history[level] : [];
  runs.push(ids);
  history[level] = runs.slice(-AVOID_RUNS * 2);
  writeHistory(history);
}

/** 보기 순서를 섞고 정답 문자열은 그대로 둔다 (화면에서 문자열로 비교) */
function shuffleOptions(quiz, rand) {
  return { ...quiz, options: shuffleFisherYates(quiz.options, rand) };
}

/**
 * 한 판에 쓸 문제 묶음을 만든다.
 * @param {string} level 초등 | 중등 | 고등 | 수능
 * @param {number} count 필요한 문제 수 (미로의 잠긴 문 수)
 * @param {number} [seed] 같은 시드면 같은 문제 묶음 (방 참가자가 같은 문제를 푼다)
 * @returns {object[]} 문제 배열 (보기 순서 섞임)
 */
export function buildEscapeDeck(level, count, seed, { avoidHistory = true } = {}) {
  const rand = mulberry32(Number.isFinite(seed) ? Math.abs(Math.trunc(seed)) : Math.floor(Math.random() * 1e9));
  const pool = ESCAPE_QUESTION_BANK.filter((q) => q.level === level);
  const source = pool.length ? pool : ESCAPE_QUESTION_BANK;
  const avoid = avoidHistory ? recentIds(level) : new Set();

  const fresh = source.filter((q) => !avoid.has(q.id));
  const seen = source.filter((q) => avoid.has(q.id));

  // 새 문제를 먼저 쓰고, 모자라면 최근에 나온 문제로 채운다 (그래도 한 판 안에서는 중복 없음)
  const ordered = [...shuffleFisherYates(fresh, rand), ...shuffleFisherYates(seen, rand)];
  const picked = ordered.slice(0, Math.max(0, Math.min(count, ordered.length)));

  if (avoidHistory) rememberRun(level, picked.map((q) => q.id));
  return picked.map((q) => shuffleOptions(q, rand));
}

/** 코스별 문제 수 미리보기 (설정 화면 표시용) */
export function deckSizeFor(level) {
  const n = ESCAPE_QUESTION_BANK.filter((q) => q.level === level).length;
  return n || ESCAPE_QUESTION_BANK.length;
}
