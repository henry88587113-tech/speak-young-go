/**
 * wrongAnswerNotebook.js — 영고 공통 누적 오답노트 (localStorage).
 *
 * 게임에서 틀린 문항을 { 문제 · 내가 고른 답 · 정답 · 해설 } 형태로 모아 둔다.
 * 게임 종료 화면(GameComplete)과 #/wrong-notebook 에서 복습할 수 있다.
 */
import { safeStorage } from '@/lib/safeStorage';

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
  }
  const merged = Array.from(map.values()).sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
  persist(merged);
  return merged;
}

export function removeWrongAnswer(key) {
  const next = loadWrongNotebook().filter((it) => it.key !== key);
  persist(next);
  return next;
}

export function clearWrongNotebook() {
  persist([]);
  return [];
}
