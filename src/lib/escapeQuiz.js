/**
 * escapeQuiz.js — 미로 방탈출 문제 뽑기 (Fisher-Yates 셔플 · 중복 없음 · 미니게임 미션)
 *
 * 성헌님 지시: "방탈출게임은 반복되지 않게 문제를 많이 넣어줘서 랜덤으로 문제가 나가게 해줘"
 * 성헌님 지시(2026-12-14): "타이핑·문장 나열·객관식을 골고루 섞고, 마지막 문은 보스 미션(3~5개 연속)으로."
 *
 * · 객관식은 기존 문제은행(escapeQuestionBank.js 340문항)에서, 타이핑·문장 나열은
 *   escapeMissionBank.js(레벨별 10+10문항)에서 가져온다.
 * · 문 종류 배치(missionPlan)는 escapeMissions.js 한 곳에서 정한다.
 * · 한 판에서 이미 쓴 문제는 다시 내지 않고, 바로 앞 두 판에서 나온 문제는 되도록 건너뛴다.
 * · 정답 보기 위치도 매번 섞어서, 정답이 늘 같은 번호에 오지 않게 한다.
 */
import { ESCAPE_QUESTION_BANK } from './escapeQuestionBank.js';
import { ESCAPE_TYPING_BANK, ESCAPE_ORDER_BANK } from './escapeMissionBank.js';
import {
  MISSION_BOSS, MISSION_CHOICE, MISSION_TYPING, MISSION_ORDER,
  bossMissionSize, bossMissionTypes, missionPlan, shuffleTokens,
} from './escapeMissions.js';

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

/** 레벨 문항을 '새 문제 먼저' 순서로 늘어놓는다 (한 판 안에서는 중복 없음) */
function orderedPool(pool, avoid, rand) {
  const fresh = pool.filter((q) => !avoid.has(q.id));
  const seen = pool.filter((q) => avoid.has(q.id));
  return [...shuffleFisherYates(fresh, rand), ...shuffleFisherYates(seen, rand)];
}

/**
 * 한 판에 쓸 문제 묶음을 만든다.
 * @param {string} level 초등 | 중등 | 고등 | 수능
 * @param {number} count 필요한 문제 수 (미로의 잠긴 문 수)
 * @param {number} [seed] 같은 시드면 같은 문제 묶음 (방 참가자가 같은 문제를 푼다)
 * @returns {object[]} 문 순서대로 놓인 슬롯 배열
 *   · 일반 문: 문제 하나({ type:'choice'|'typing'|'order', ... })
 *   · 보스 문: { type:'boss', missionSize:3~5, items:[문제…] }
 */
export function buildEscapeDeck(level, count, seed, { avoidHistory = true } = {}) {
  const rand = mulberry32(Number.isFinite(seed) ? Math.abs(Math.trunc(seed)) : Math.floor(Math.random() * 1e9));
  const avoid = avoidHistory ? recentIds(level) : new Set();

  const choicePool = ESCAPE_QUESTION_BANK.filter((q) => q.level === level);
  const choiceOrder = orderedPool(choicePool.length ? choicePool : ESCAPE_QUESTION_BANK, avoid, rand);
  const typingPool = ESCAPE_TYPING_BANK.filter((q) => q.level === level);
  const orderPool = ESCAPE_ORDER_BANK.filter((q) => q.level === level);
  const typingOrder = orderedPool(typingPool.length ? typingPool : ESCAPE_TYPING_BANK, avoid, rand);
  const orderSentence = orderedPool(orderPool.length ? orderPool : ESCAPE_ORDER_BANK, avoid, rand);

  const used = new Set();
  const take = (order, fallback) => {
    const found = order.find((q) => !used.has(q.id)) || fallback.find((q) => !used.has(q.id)) || order[0];
    if (found) used.add(found.id);
    return found;
  };
  const pickChoice = () => {
    const q = take(choiceOrder, ESCAPE_QUESTION_BANK);
    return q ? shuffleOptions({ ...q, type: MISSION_CHOICE }, rand) : null;
  };
  const pickTyping = () => {
    const q = take(typingOrder, ESCAPE_TYPING_BANK);
    return q ? { ...q, type: MISSION_TYPING } : null;
  };
  const pickOrder = () => {
    const q = take(orderSentence, ESCAPE_ORDER_BANK);
    return q ? { ...q, type: MISSION_ORDER, tokens: shuffleTokens(q.tokens, rand) } : null;
  };
  const pick = (type) => {
    if (type === MISSION_TYPING) return pickTyping();
    if (type === MISSION_ORDER) return pickOrder();
    return pickChoice();
  };

  const plan = missionPlan(count);
  const slots = [];
  plan.forEach((kind, index) => {
    if (kind === MISSION_BOSS) {
      const size = bossMissionSize(count);
      const items = bossMissionTypes(size).map(pick).filter(Boolean);
      slots.push({
        id: `boss-d${index + 1}`,
        type: MISSION_BOSS,
        level,
        missionSize: items.length,
        items,
        prompt: `보스 미션 · ${items.length}개 연속으로 맞히면 문이 열립니다.`,
        why: '한 문제라도 틀리면 진행도가 0으로 돌아갑니다. 침착하게 다시 도전하세요.',
      });
      return;
    }
    const item = pick(kind);
    if (item) slots.push(item);
  });

  if (avoidHistory) rememberRun(level, [...used]);
  return slots;
}

/** 코스별 문제 수 미리보기 (설정 화면 표시용) */
export function deckSizeFor(level) {
  const n = ESCAPE_QUESTION_BANK.filter((q) => q.level === level).length;
  return n || ESCAPE_QUESTION_BANK.length;
}

/**
 * 덱(또는 슬롯 하나)에 든 문제 id 를 모은다 — 대회 재도전 때 '이미 나온 문제'를 피하는 데 쓴다.
 * (보스 슬롯은 items 안의 문제 id 들)
 */
export function deckQuestionIds(deckOrSlot) {
  const list = Array.isArray(deckOrSlot) ? deckOrSlot : [deckOrSlot];
  const ids = [];
  for (const slot of list) {
    if (!slot) continue;
    if (slot.type === MISSION_BOSS && Array.isArray(slot.items)) {
      slot.items.forEach((it) => { if (it?.id) ids.push(it.id); });
    } else if (slot.id) {
      ids.push(slot.id);
    }
  }
  return ids;
}

/**
 * 대회(실시간 대결방·팀전) 재도전용 — 같은 종류의 '다른 새 문제'를 뽑는다.
 *
 * 2026-12-18 주은 양 피드백 · 성헌님 확정(#40086):
 *  "대결방에서 오답을 골랐을 때는 정답을 알려 주지 않고, 다시 문을 열면 같은 문제가 아니라
 *   다른 새 문제가 나오게" — 정답을 외워 다시 누르거나 찍는 것을 막는다.
 *
 * · oldSlot 과 같은 종류(객관식/타이핑/나열/보스)로 만든다.
 * · usedIds(이번 판에서 이미 나온 문제)와 oldSlot 의 문제 id 는 새 문제에서 뺀다.
 * @param {string} level 초등 | 중등 | 고등 | 수능
 * @param {object} oldSlot 방금까지 덱에 있던 슬롯 (틀린 문제가 들어 있음)
 * @param {Set<string>} usedIds 이미 나온 문제 id 집합 (새 문제 id 를 여기에 추가한다)
 */
export function drawEscapeReplacement(level, oldSlot, usedIds = new Set(), rand = Math.random) {
  const used = usedIds instanceof Set ? usedIds : new Set(usedIds || []);
  const oldIds = new Set(deckQuestionIds(oldSlot));
  oldIds.forEach((id) => used.add(id));

  const pick = (pool) => {
    const inLevel = pool.filter((q) => q.level === level);
    const base = inLevel.length ? inLevel : pool;
    const fresh = base.filter((q) => !used.has(q.id) && !oldIds.has(q.id));
    const list = fresh.length ? fresh : base.filter((q) => !oldIds.has(q.id));
    const source = list.length ? list : base;
    const q = source[Math.floor(rand() * source.length)];
    if (q) used.add(q.id);
    return q;
  };
  const pickChoice = () => {
    const q = pick(ESCAPE_QUESTION_BANK);
    return q ? shuffleOptions({ ...q, type: MISSION_CHOICE }, rand) : null;
  };
  const pickTyping = () => {
    const q = pick(ESCAPE_TYPING_BANK);
    return q ? { ...q, type: MISSION_TYPING } : null;
  };
  const pickOrder = () => {
    const q = pick(ESCAPE_ORDER_BANK);
    return q ? { ...q, type: MISSION_ORDER, tokens: shuffleTokens(q.tokens, rand) } : null;
  };
  const pickByType = (type) => {
    if (type === MISSION_TYPING) return pickTyping();
    if (type === MISSION_ORDER) return pickOrder();
    return pickChoice();
  };

  if (oldSlot?.type === MISSION_BOSS) {
    const size = Math.max(1, Number(oldSlot.missionSize) || (oldSlot.items || []).length || 3);
    const items = bossMissionTypes(size).map(pickByType).filter(Boolean);
    if (!items.length) return null;
    return {
      ...oldSlot,
      id: oldSlot.id || 'boss-retry',
      type: MISSION_BOSS,
      level,
      missionSize: items.length,
      items,
      prompt: `보스 미션 · ${items.length}개 연속으로 맞히면 문이 열립니다.`,
    };
  }
  const type = oldSlot?.type || MISSION_CHOICE;
  return pickByType(type);
}
