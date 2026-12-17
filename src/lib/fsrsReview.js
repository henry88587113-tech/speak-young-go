/**
 * fsrsReview.js — 오답노트 망각곡선(FSRS) 자동 복습 스케줄
 *
 * ## 무엇을 하는가
 *  오답노트의 문제마다 '언제 다시 보여 줄지'를 FSRS(Free Spaced Repetition Scheduler,
 *  ts-fsrs 라이브러리)로 계산해 둔다. 정답을 맞히면 간격이 늘고(3일 → 8일 → 20일…),
 *  틀리면 다시 짧아진다. 사람이 외운 것을 잊는 곡선(망각곡선)에 맞춰 복습 시점을 정하는
 *  표준 방식이고, Anki·SuperMemo 가 쓰는 것과 같은 계열의 알고리즘이다.
 *
 * ## 저장 위치
 *  localStorage `yg_fsrs_cards_v1` — { v:1, cards: { [오답노트 key]: 카드 } }
 *  · 기존 오답노트(`yg_wrong_notebook_v1`)는 손대지 않는다. 오답노트 항목을 지우면
 *    카드는 다음 ensureCards() 에서 함께 정리된다(고아 카드가 남지 않음).
 *  · 카드가 없는 항목(예전에 쌓인 오답)은 '지금 복습할 문제'로 새로 만든다 — 이전 기록이
 *    그대로 살아 있고, 처음 복습을 시작하는 순간부터 스케줄이 붙는다.
 *  · 날짜는 epoch ms(숫자)로 저장해 시간대·문자열 형식 문제를 피한다.
 *
 * ## 평가(rating)
 *  다시(Again) / 어려움(Hard) / 좋음(Good) / 쉬움(Easy) 네 가지. 4지선다 복습에서는
 *  정답이면 Good, 틀리면 Again 으로 자동 평가한다(사용자가 버튼을 두 번 누르지 않게).
 *
 * ## 졸업
 *  다음 복습 간격이 MATURE_DAYS(21일) 이상이면 '외운 문제'로 보고 오답노트에서 졸업시킨다.
 *  (예전처럼 '한 번 맞히면 바로 졸업'하면 망각곡선 스케줄을 걸 수가 없다)
 */
import { fsrs, createEmptyCard, generatorParameters, Rating, State } from "ts-fsrs";
import { safeStorage } from "./safeStorage.js";

export const FSRS_CARDS_KEY = "yg_fsrs_cards_v1";
/** 이만큼(일) 벌어지면 '외운 문제'로 보고 오답노트에서 졸업 */
export const MATURE_DAYS = 21;
const DAY_MS = 86400000;

/* fuzz(간격에 무작위 흔들기)는 끕니다 — 화면에 보여 주는 '3일 뒤'가 새로고침마다 달라지면 안 됩니다.
   학습 단계(enable_short_term)도 끕니다 — 기본값이면 처음 맞힌 문제가 '10분 뒤'로 잡혀
   방금 푼 문제가 몇 분 만에 '오늘 복습' 목록에 다시 올라옵니다. 오답노트 복습은
   '틀리면 내일, 맞히면 3일 뒤'처럼 날 단위로 움직이는 편이 학습자에게 분명합니다. */
const scheduler = fsrs(generatorParameters({ enable_fuzz: false, enable_short_term: false }));

export const RATINGS = ["again", "hard", "good", "easy"];

const RATING_VALUE = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

const STATE_NAME = {
  [State.New]: "new",
  [State.Learning]: "learning",
  [State.Review]: "review",
  [State.Relearning]: "relearning",
};

function toMs(value, fallback = Date.now()) {
  if (value instanceof Date) return value.getTime();
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function toNum(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/* ── 저장소 ───────────────────────────────────────────────────────── */

function emptyStore() {
  return { v: 1, cards: {} };
}

export function loadCardStore() {
  try {
    const raw = safeStorage.getItem(FSRS_CARDS_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return emptyStore();
    const cards = parsed.cards && typeof parsed.cards === "object" ? parsed.cards : {};
    const clean = {};
    for (const [key, card] of Object.entries(cards)) {
      if (!key || !card || typeof card !== "object") continue;
      if (!Number.isFinite(Number(card.due))) continue;
      clean[key] = card;
    }
    return { v: 1, cards: clean };
  } catch (e) {
    return emptyStore();
  }
}

function saveCardStore(store) {
  try {
    safeStorage.setItem(FSRS_CARDS_KEY, JSON.stringify(store));
  } catch (e) {
    /* 저장 실패해도 복습 화면은 계속 */
  }
  return store;
}

/* ── 카드 직렬화 ──────────────────────────────────────────────────── */

function serializeCard(card) {
  return {
    due: toMs(card.due),
    last_review: card.last_review ? toMs(card.last_review) : null,
    stability: toNum(card.stability),
    difficulty: toNum(card.difficulty),
    elapsed_days: toNum(card.elapsed_days),
    scheduled_days: toNum(card.scheduled_days),
    learning_steps: toNum(card.learning_steps),
    reps: toNum(card.reps),
    lapses: toNum(card.lapses),
    state: toNum(card.state),
  };
}

function hydrateCard(raw) {
  if (!raw) return null;
  return {
    due: new Date(toMs(raw.due)),
    last_review: Number.isFinite(Number(raw.last_review)) && Number(raw.last_review) > 0
      ? new Date(Number(raw.last_review))
      : undefined,
    stability: toNum(raw.stability),
    difficulty: toNum(raw.difficulty),
    elapsed_days: toNum(raw.elapsed_days),
    scheduled_days: toNum(raw.scheduled_days),
    learning_steps: toNum(raw.learning_steps),
    reps: toNum(raw.reps),
    lapses: toNum(raw.lapses),
    state: toNum(raw.state),
  };
}

/** 화면에서 쓰기 좋은 요약 정보 */
export function describeCard(raw) {
  if (!raw) {
    return { exists: false, due: 0, stability: 0, difficulty: 0, reps: 0, lapses: 0, state: "new", scheduledDays: 0, overdue: true, mature: false };
  }
  return {
    exists: true,
    due: toNum(raw.due),
    stability: toNum(raw.stability),
    difficulty: toNum(raw.difficulty),
    reps: toNum(raw.reps),
    lapses: toNum(raw.lapses),
    state: STATE_NAME[toNum(raw.state)] || "new",
    scheduledDays: toNum(raw.scheduled_days),
    overdue: toNum(raw.due) <= Date.now(),
    mature: toNum(raw.scheduled_days) >= MATURE_DAYS,
  };
}

/* ── 스케줄 계산 ──────────────────────────────────────────────────── */

/**
 * 오답노트 항목들에 카드를 붙인다.
 *  · 카드가 없는 항목 → 지금 복습할 새 카드(due = 그 문제를 틀린 시각, 없으면 지금)
 *  · 오답노트에서 사라진 항목의 카드 → 정리(고아 카드 삭제)
 * @returns {{cards: object, created: number, pruned: number}}
 */
export function ensureCards(items = [], now = Date.now()) {
  const store = loadCardStore();
  const wanted = new Set();
  let created = 0;
  let dirty = false;
  for (const item of items || []) {
    const key = item?.key;
    if (!key) continue;
    wanted.add(key);
    if (store.cards[key]) continue;
    const bornAt = toMs(item.lastAt || item.createdAt, now);
    const card = createEmptyCard(new Date(bornAt));
    store.cards[key] = serializeCard(card);
    created += 1;
    dirty = true;
  }
  let pruned = 0;
  for (const key of Object.keys(store.cards)) {
    if (wanted.has(key)) continue;
    delete store.cards[key];
    pruned += 1;
    dirty = true;
  }
  if (dirty) saveCardStore(store);
  return { cards: store.cards, created, pruned };
}

/** 지금 복습할 때가 된 항목들(오래된 순) */
export function dueItems(items = [], cards = {}, now = Date.now()) {
  const list = [];
  for (const item of items || []) {
    if (!item?.key) continue;
    const card = cards[item.key];
    // 카드가 없으면 '아직 한 번도 복습 안 한 문제' → 지금 복습 대상
    if (!card) { list.push(item); continue; }
    if (toNum(card.due) <= now) list.push(item);
  }
  return list.sort((a, b) => {
    const da = toNum(cards[a.key]?.due) || 0;
    const db = toNum(cards[b.key]?.due) || 0;
    return da - db;
  });
}

export function dueCount(items = [], cards = {}, now = Date.now()) {
  return dueItems(items, cards, now).length;
}

/** 다음 복습까지 남은 시간을 화면 표시용 단위로 바꾼다. */
export function dueParts(card, now = Date.now()) {
  if (!card) return { unit: "now", n: 0, ms: 0 };
  const ms = toNum(card.due) - now;
  if (!(ms > 0)) return { unit: "now", n: 0, ms };
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return { unit: "min", n: minutes, ms };
  const hours = Math.round(ms / 3600000);
  if (hours < 24) return { unit: "hour", n: hours, ms };
  const days = Math.round(ms / DAY_MS);
  if (days < 7) return { unit: "day", n: Math.max(1, days), ms };
  if (days < 30) return { unit: "week", n: Math.max(1, Math.round(days / 7)), ms };
  if (days < 365) return { unit: "month", n: Math.max(1, Math.round(days / 30)), ms };
  return { unit: "year", n: Math.max(1, Math.round(days / 365)), ms };
}

/** 화면 문구 — t 는 useI18n().t (없으면 한국어 문구로 대체) */
export function dueLabel(card, now = Date.now(), t = null) {
  const parts = dueParts(card, now);
  const fallback = {
    now: "지금 복습",
    min: `${parts.n}분 뒤`,
    hour: `${parts.n}시간 뒤`,
    day: `${parts.n}일 뒤`,
    week: `${parts.n}주 뒤`,
    month: `${parts.n}개월 뒤`,
    year: `${parts.n}년 뒤`,
  }[parts.unit];
  if (typeof t !== "function") return fallback;
  const key = `fsrs.due.${parts.unit}`;
  const text = t(key, { n: parts.n });
  return text && text !== key ? text : fallback;
}

/** 예정 시각(ms)만 있을 때의 라벨 — 네 버튼의 간격 미리보기에 쓴다. */
export function dueLabelMs(ms, now = Date.now(), t = null) {
  return dueLabel({ due: toNum(ms) }, now, t);
}

/** 네 버튼을 눌렀을 때 각각 언제 다시 볼지(미리보기). 화면에 간격을 같이 보여 주려고 쓴다. */
export function previewRatings(card, now = Date.now()) {
  const base = hydrateCard(card) || createEmptyCard(new Date(now));
  const out = {};
  for (const name of RATINGS) {
    try {
      const next = scheduler.next(base, new Date(now), RATING_VALUE[name]);
      out[name] = { due: toMs(next.card.due), scheduledDays: toNum(next.card.scheduled_days), state: toNum(next.card.state) };
    } catch (e) {
      out[name] = null;
    }
  }
  return out;
}

/**
 * 복습 결과를 반영한다.
 * @param {object} card 현재 카드(직렬화 형태) — 없으면 새 카드에서 시작
 * @param {"again"|"hard"|"good"|"easy"} rating
 */
export function gradeCard(card, rating, now = Date.now()) {
  const name = RATINGS.includes(rating) ? rating : "good";
  const base = hydrateCard(card) || createEmptyCard(new Date(now));
  let next;
  try {
    next = scheduler.next(base, new Date(now), RATING_VALUE[name]);
  } catch (e) {
    return { card: card || serializeCard(createEmptyCard(new Date(now))), rating: name, graduated: false, error: true };
  }
  const serialized = serializeCard(next.card);
  return {
    card: serialized,
    rating: name,
    intervalDays: toNum(serialized.scheduled_days),
    dueAt: toNum(serialized.due),
    graduated: isMature(serialized),
    lapsed: toNum(serialized.lapses) > toNum(base.lapses),
  };
}

/** 다음 간격이 MATURE_DAYS 이상이면 '외운 문제'(졸업 후보) */
export function isMature(card) {
  return Boolean(card) && toNum(card.scheduled_days) >= MATURE_DAYS;
}

/**
 * 카드 하나를 저장/삭제한다. (오답노트 항목 key 기준)
 *  · store.saveCard(key, card) / store.removeCard(key) / store.forgetCard(key)
 */
export const store = {
  saveCard(key, card) {
    if (!key || !card) return loadCardStore().cards;
    const s = loadCardStore();
    s.cards[key] = card;
    saveCardStore(s);
    return s.cards;
  },
  removeCard(key) {
    const s = loadCardStore();
    if (s.cards[key]) {
      delete s.cards[key];
      saveCardStore(s);
    }
    return s.cards;
  },
  /** 처음부터 다시 — 기기에 남은 FSRS 기록만 지운다(오답노트 문제는 그대로) */
  reset() {
    saveCardStore(emptyStore());
    return {};
  },
};

/**
 * 오답노트에 '또 틀린 문제'가 들어왔을 때.
 *  · 카드가 없으면 새 카드(지금 복습 대상)를 만든다.
 *  · 카드가 있으면 '다시(Again)'로 평가해 기억 상태를 낮추되, 예정일은 '지금'으로 당긴다.
 *    (게임에서 또 틀렸으니 오늘 복습 목록에 바로 떠야 한다 — 학습 단계의 '1분 뒤'에 맡기면
 *     방금 틀린 문제가 오늘 목록에서 빠져 버린다)
 */
export function registerWrong(key, at = Date.now()) {
  if (!key) return null;
  const s = loadCardStore();
  const now = toMs(at);
  const existing = s.cards[key];
  if (!existing) {
    const card = serializeCard(createEmptyCard(new Date(now)));
    s.cards[key] = card;
    saveCardStore(s);
    return card;
  }
  const graded = gradeCard(existing, "again", now);
  const card = { ...graded.card, due: now };
  s.cards[key] = card;
  saveCardStore(s);
  return card;
}

/**
 * 복습 일정 요약 — 화면 상단·결과 화면에서 "오늘 N개, 내일 M개, 그 뒤 K개".
 */
export function scheduleSummary(items = [], cards = {}, now = Date.now()) {
  let dueNow = 0;
  let today = 0;
  let soon = 0;
  let later = 0;
  const endOfToday = (() => {
    const d = new Date(now);
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  })();
  for (const item of items || []) {
    if (!item?.key) continue;
    const card = cards[item.key];
    const due = card ? toNum(card.due) : 0;
    if (!card || due <= now) dueNow += 1;
    else if (due <= endOfToday) today += 1;
    else if (due <= now + 7 * DAY_MS) soon += 1;
    else later += 1;
  }
  return { dueNow, today, soon, later, total: (items || []).length };
}

export { Rating, State };
