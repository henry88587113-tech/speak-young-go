/**
 * wrongAnswerNotebook.js — 영고 공통 누적 오답노트 (localStorage).
 *
 * 게임에서 틀린 문항을 { 문제 · 내가 고른 답 · 정답 · 해설 } 형태로 모아 둔다.
 * 게임 종료 화면(GameComplete)과 #/wrong-notebook 에서 복습할 수 있다.
 */
import { safeStorage } from './safeStorage.js';
import { registerWrong, store as fsrsStore } from './fsrsReview.js';

export const WRONG_NOTEBOOK_KEY = 'yg_wrong_notebook_v1';
const MAX_ITEMS = 200;

export const GAME_TYPE_LABELS = {
  'image-click': '이미지 클릭',
  'card-flip': '카드 뒤집기',
  typing: '타이핑',
  spelling: '스펠링',
  'fill-blank': '빈칸 채우기',
  'sentence-order': '문장 나열',
  pattern: '패턴 변환',
  'timed-quiz': '시간제한 퀴즈',
  'pattern-training': '패턴 훈련',
  shadowing: '쉐도잉',
  'pattern-expansion': '문장 늘리기',
  'vocab-match': '단어 매치',
  'synonym-hunt': '유의어 사냥',
  'context-vocab': '문맥 어휘',
  'mock-exam': '모의고사',
  'wrong-review': '오답 복습',
  // 🔑 방탈출 — 혼자 공부·대결방에서 틀린 모든 문제가 오답노트로 자동 저장된다(2026-12-18 #40086)
  escape: '방탈출',
  'escape-room': '방탈출',
  escape_room: '방탈출',
  // 게임이 밑줄 표기(gameType)로 넘기는 경우 별칭
  fill_blank: '빈칸 채우기',
  timed_quiz: '시간제한 퀴즈',
  image_click: '이미지 클릭',
  card_flip: '카드 뒤집기',
  sentence_order: '문장 나열',
  vocab_match: '단어 매치',
  synonym_hunt: '유의어 사냥',
  context_vocab: '문맥 어휘',
  mock_exam: '모의고사',
  pattern_expansion: '문장 늘리기',
  pattern_training: '패턴 훈련',
  'pattern-training': '패턴 훈련',
};

export function gameTypeLabel(type) {
  return GAME_TYPE_LABELS[type] || type || '게임';
}

function clean(s) {
  return String(s ?? '').replace(/\s+/g, ' ').trim();
}

/** 게임마다 제각각인 wrongWords 항목을 공통 형태로 바꾼다. */
export function normalizeWrongItem(raw, gameType = '') {
  if (!raw) return null;
  if (typeof raw === 'string') raw = { correct: raw, prompt: raw }; // 구형 게임은 단어 문자열만 넘김
  const correct = clean(raw.correct ?? raw.correctAnswer ?? raw.answer ?? raw.word ?? '');
  const userAnswer = clean(raw.userAnswer ?? raw.myAnswer ?? raw.user_answer ?? '') || '(무응답)';
  let prompt = clean(raw.prompt ?? raw.questionText ?? raw.question ?? raw.sentence ?? raw.ko ?? raw.word ?? '');
  if (!prompt) prompt = clean(raw.explanation ?? '');
  // FillBlank 처럼 explanation 이 문장이고 example 이 "Correct: 완성문장" 인 경우
  const example = typeof raw.example === 'string'
    ? clean(raw.example.replace(/^\s*correct\s*:\s*/i, ''))
    : '';
  const explanation = clean(raw.explanation && raw.explanation !== prompt ? raw.explanation : '')
    || clean(raw.ko && raw.ko !== prompt ? raw.ko : '')
    || clean(raw.reason || '');
  const choices = Array.isArray(raw.choices)
    ? Array.from(new Set(raw.choices.map(clean).filter(Boolean)))
    : [];
  return {
    raw,
    gameType: raw.gameType || gameType || '',
    prompt: prompt || '(문제 없음)',
    userAnswer,
    correct,
    explanation: explanation || '',
    example: example && example !== explanation ? example : '',
    emoji: raw.emoji || '📝',
    // 망각곡선 복습 예정일 라벨 — 화면이 붙여 줄 때만 채워진다(게임이 넘기는 항목엔 없음)
    dueLabel: clean(raw.dueLabel || ''),
    choices,
  };
}

function makeKey(item) {
  return `${item.gameType}::${item.prompt.toLowerCase()}::${item.correct.toLowerCase()}`;
}

export function loadWrongNotebook() {
  try {
    const raw = safeStorage.getItem(WRONG_NOTEBOOK_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((x) => x && x.key && x.prompt);
  } catch (e) {
    return [];
  }
}

function persist(items) {
  try {
    safeStorage.setItem(WRONG_NOTEBOOK_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
  } catch (e) {
    /* 저장 실패 시에도 게임은 계속 */
  }
  if (typeof window !== 'undefined') {
    try { window.dispatchEvent(new CustomEvent('yg-wrong-notebook-changed')); } catch (e) { /* noop */ }
  }
}

/** 틀린 항목들을 누적 오답노트에 합친다. 같은 문제는 최신 답·시각으로 갱신. */
export function recordWrongAnswers(gameType, rawItems = []) {
  const incoming = (rawItems || []).map((r) => normalizeWrongItem(r, gameType)).filter(Boolean);
  if (incoming.length === 0) return loadWrongNotebook();
  const existing = loadWrongNotebook();
  const map = new Map(existing.map((it) => [it.key, it]));
  const now = Date.now();
  for (const it of incoming) {
    const key = makeKey(it);
    const prev = map.get(key);
    map.set(key, {
      key,
      gameType: it.gameType,
      prompt: it.prompt,
      userAnswer: it.userAnswer,
      correct: it.correct,
      explanation: it.explanation,
      example: it.example,
      emoji: it.emoji,
      choices: it.choices.length ? it.choices : (prev?.choices || []),
      createdAt: prev?.createdAt || now,
      lastAt: now,
      wrongCount: (prev?.wrongCount || 0) + 1,
    });
    // 망각곡선(FSRS) 카드도 함께 갱신 — 게임에서 또 틀린 문제는 오늘 복습 목록에 바로 뜬다.
    try { registerWrong(key, now); } catch (e) { /* 스케줄 실패해도 오답노트는 계속 */ }
  }
  const merged = Array.from(map.values()).sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
  persist(merged);
  return merged;
}

export function removeWrongAnswer(key) {
  const next = loadWrongNotebook().filter((it) => it.key !== key);
  persist(next);
  try { fsrsStore.removeCard(key); } catch (e) { /* 카드 정리 실패는 무시 */ }
  return next;
}

export function clearWrongNotebook() {
  persist([]);
  // 문제를 모두 지웠다면 복습 스케줄도 같이 비운다(고아 카드 방지)
  try { fsrsStore.reset(); } catch (e) { /* 무시 */ }
  return [];
}

/* ── 누적 푼 문제·정답 수 (오답노트 상단 통계) ─────────────────────────────
 * 왜 필요한가:
 *  · 오답노트에는 '틀린 문제'만 쌓이므로, 상단 통계(전체 푼 문제·정답률)를
 *    오답노트만 보고 계산하면 늘 0이 된다. (뮤즈 검수 FAIL: 목록에 오답 7개가
 *    있는데 상단은 "전체 푼 문제 0 · 오답 0 · 정답률 0%")
 *  · 그래서 게임을 마칠 때마다 푼 문제 수·맞힌 수를 따로 누적해 두고,
 *    오답노트 화면은 [누적 기록 + 서버 학습이력 + 오답노트]를 합쳐 보여 준다.
 */
export const QUIZ_TOTALS_KEY = 'yg_quiz_totals_v1';

function toCount(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/** 누적 푼 문제·맞힌 문제 (없으면 0) */
export function loadQuizTotals() {
  try {
    const raw = safeStorage.getItem(QUIZ_TOTALS_KEY);
    if (!raw) return { total: 0, correct: 0 };
    const obj = JSON.parse(raw) || {};
    const total = toCount(obj.total);
    const correct = Math.min(total, toCount(obj.correct));
    return { total, correct };
  } catch (e) {
    return { total: 0, correct: 0 };
  }
}

/** 게임 1판의 푼 문제·맞힌 문제를 누적한다. (같은 판 중복 호출은 화면에서 막는다) */
export function recordQuizTotals({ total = 0, correct = 0 } = {}) {
  const addTotal = toCount(total);
  if (addTotal === 0) return loadQuizTotals();
  const addCorrect = Math.min(addTotal, toCount(correct));
  const prev = loadQuizTotals();
  const next = { total: prev.total + addTotal, correct: prev.correct + addCorrect };
  try {
    safeStorage.setItem(QUIZ_TOTALS_KEY, JSON.stringify(next));
  } catch (e) {
    /* 저장 실패해도 게임은 계속 */
  }
  return next;
}

/**
 * 오답노트 화면 상단 통계.
 *  · 오답 = 지금 오답노트에 남아 있는 문제 수(목록과 항상 일치)
 *  · 전체 푼 문제 = 누적 기록·서버 이력·오답노트 중 가장 큰 값
 *    (오답노트에 N개가 있으면 최소 N문제는 푼 것이므로 0으로 보이지 않는다)
 */
export function buildNotebookStats(items = [], server = null) {
  const notebookCount = Array.isArray(items) ? items.length : 0;
  const local = loadQuizTotals();
  const serverTotal = toCount(server?.total);
  const serverCorrect = Math.min(serverTotal, toCount(server?.correct));

  const attempted = Math.max(notebookCount, local.total, serverTotal);
  // 맞힌 수는 기록 중 가장 많이 확인된 값을 쓴다(푼 문제 수를 넘지 않게).
  const correctRaw = Math.max(local.correct, serverCorrect, attempted - notebookCount);
  const correct = Math.min(attempted, Math.max(0, correctRaw));
  const wrong = Math.max(notebookCount, attempted - correct);
  const accuracy = attempted > 0 ? Math.round((correct / Math.max(attempted, wrong)) * 100) : 0;

  return { attempted, correct, wrong, accuracy, notebookCount };
}
