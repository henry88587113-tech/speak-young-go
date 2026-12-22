/**
 * younggoStudy.js — 📚 내 공부 이력: 영고(English Go) × 영고학원 3D 통합 공부 계산
 *
 *  · 영고 공부  : 게임 한 판 기록(LearningResult) → 판수 · 평균 점수 · 정확도 · 연속 학습일 + 복습할 오답 수
 *  · 영고학원 3D: younggo-3d-escape 가 같은 도메인(henry88587113-tech.github.io) localStorage 에 저장하는
 *      - `yg3d_verbs_progress_v1` : 동사 액션 챌린지 진행 { unlocked, completed:{packId:{at,count}}, verbs:{packId:[id]}, say }
 *      - `yg3d_plays_v1`          : 3D 영어 방탈출 한 판 기록 배열 [{ score, correct, total, completed, durationMs, endedAt }]
 *    를 그대로 읽어서 동사 완료 수 · 완료 팩 · 따라 말하기 횟수 · 방탈출 판수/탈출/최고점을 보여 준다.
 *  · 외부 비용 0 · 서버 호출 없음(이 기기 기록 기준). 순수 계산 함수는 node 테스트에서도 쓴다.
 */
import { loadWrongNotebook } from "./wrongAnswerNotebook.js";

export const YG3D_VERBS_KEY = "yg3d_verbs_progress_v1";
export const YG3D_PLAYS_KEY = "yg3d_plays_v1";
export const YG3D_TOTAL_PACKS = 3;
export const YG3D_TOTAL_VERBS = 18;

export const YOUNGGO_3D_URL = "https://henry88587113-tech.github.io/younggo-3d-escape/";
export const YOUNGGO_3D_VERBS_URL = "https://henry88587113-tech.github.io/younggo-3d-escape/#/verbs";

function toNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function parseJson(raw, fallback) {
  try {
    const v = JSON.parse(raw || "null");
    return v == null ? fallback : v;
  } catch (e) {
    return fallback;
  }
}

function getStorage(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch (e) { /* 저장소 차단 */ }
  return null;
}

/** 영고학원 3D 동사 액션 챌린지 진행(localStorage `yg3d_verbs_progress_v1`) 읽기 */
export function readThreeDVerbs({ storage } = {}) {
  const st = getStorage(storage);
  let raw = null;
  try { raw = st ? st.getItem(YG3D_VERBS_KEY) : null; } catch (e) { raw = null; }
  const o = parseJson(raw, {}) || {};

  const completedMap = o.completed && typeof o.completed === "object" ? o.completed : {};
  const verbsMap = o.verbs && typeof o.verbs === "object" ? o.verbs : {};

  const packsCompleted = Object.keys(completedMap).length;
  const doneVerbIds = new Set();
  Object.values(verbsMap).forEach((list) => {
    if (Array.isArray(list)) list.forEach((id) => { if (id != null) doneVerbIds.add(String(id)); });
  });

  let lastAt = "";
  Object.values(completedMap).forEach((c) => {
    const at = String(c?.at || "");
    if (at && at > lastAt) lastAt = at;
  });

  return {
    unlocked: Math.max(1, toNum(o.unlocked) || 1),
    packsCompleted,
    verbsDone: doneVerbIds.size,
    say: Math.max(0, toNum(o.say)),
    lastAt,
  };
}

/** 영고학원 3D 영어 방탈출 기록(localStorage `yg3d_plays_v1`) 읽기 */
export function readThreeDEscape({ storage } = {}) {
  const st = getStorage(storage);
  let raw = null;
  try { raw = st ? st.getItem(YG3D_PLAYS_KEY) : null; } catch (e) { raw = null; }
  const list = parseJson(raw, []);
  const plays = Array.isArray(list) ? list.filter((p) => p && typeof p === "object") : [];

  let correct = 0;
  let total = 0;
  let completed = 0;
  let bestScore = 0;
  let lastAt = "";
  plays.forEach((p) => {
    correct += toNum(p.correct);
    total += toNum(p.total);
    if (p.completed) completed += 1;
    bestScore = Math.max(bestScore, toNum(p.score));
    const at = String(p.endedAt || p.startedAt || "");
    if (at && at > lastAt) lastAt = at;
  });

  return {
    plays: plays.length,
    completed,
    bestScore,
    accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
    lastAt,
  };
}

/** 영고학원 3D 전체 요약(동사 + 방탈출) */
export function readThreeDProgress({ storage } = {}) {
  const verbs = readThreeDVerbs({ storage });
  const escape = readThreeDEscape({ storage });
  return {
    verbs,
    escape,
    has: verbs.verbsDone > 0 || verbs.packsCompleted > 0 || verbs.say > 0 || escape.plays > 0,
    lastAt: verbs.lastAt > escape.lastAt ? verbs.lastAt : escape.lastAt,
  };
}

/** 이 기기 오답노트에 남은 복습할 오답 수 */
export function readLocalWrongCount() {
  try {
    const items = loadWrongNotebook();
    return Array.isArray(items) ? items.length : 0;
  } catch (e) {
    return 0;
  }
}

/** LearningResult 필드 이름이 두 가지 모양(questions_* / correct_count·total_count)이라 둘 다 읽는다 */
function resultAccuracy(r) {
  const correct = toNum(r?.questions_correct ?? r?.correct_count ?? r?.correct ?? 0);
  const total = toNum(r?.questions_total ?? r?.total_count ?? r?.total ?? 0);
  return { correct, total };
}

function resultMinutes(r) {
  const mins = toNum(r?.duration_minutes);
  if (mins > 0) return Math.min(180, mins);
  const sec = toNum(r?.time_spent_seconds);
  if (sec > 0 && sec <= 10800) return Math.max(1, Math.round(sec / 60));
  return 0;
}

/**
 * 통합 공부 요약 계산 (순수 함수 — 브라우저/노드 공용)
 * @param {object} p
 * @param {Array}  p.results        영고 게임 결과(LearningResult) 목록
 * @param {object} p.profile        UserProfile (streak_days 등)
 * @param {number} p.wrongRemaining 복습할 오답 수
 * @param {object} p.threeD         readThreeDProgress() 결과
 */
export function computeStudySummary({
  results = [],
  profile = null,
  wrongRemaining = 0,
  threeD = null,
  totalPacks = YG3D_TOTAL_PACKS,
  totalVerbs = YG3D_TOTAL_VERBS,
} = {}) {
  const rows = Array.isArray(results) ? results.filter(Boolean) : [];
  const games = rows.length;

  let scoreSum = 0;
  let correct = 0;
  let total = 0;
  let minutes = 0;
  rows.forEach((r) => {
    scoreSum += toNum(r.score);
    const a = resultAccuracy(r);
    correct += a.correct;
    total += a.total;
    minutes += resultMinutes(r);
  });

  const younggo = {
    games,
    avgScore: games > 0 ? Math.round(scoreSum / games) : 0,
    accuracy: total > 0 ? Math.max(0, Math.min(100, Math.round((correct / total) * 100))) : 0,
    totalMinutes: minutes,
    streakDays: Math.max(0, toNum(profile?.streak_days ?? profile?.streakDays)),
    wrongRemaining: Math.max(0, toNum(wrongRemaining)),
  };

  const v = (threeD && threeD.verbs) || {};
  const e = (threeD && threeD.escape) || {};
  const world = {
    verbsDone: Math.min(totalVerbs, Math.max(0, toNum(v.verbsDone))),
    verbsTotal: totalVerbs,
    packsCompleted: Math.min(totalPacks, Math.max(0, toNum(v.packsCompleted))),
    packsTotal: totalPacks,
    unlocked: Math.max(1, toNum(v.unlocked) || 1),
    say: Math.max(0, toNum(v.say)),
    escapePlays: Math.max(0, toNum(e.plays)),
    escapeCompleted: Math.max(0, toNum(e.completed)),
    escapeBest: Math.max(0, toNum(e.bestScore)),
    escapeAccuracy: Math.max(0, Math.min(100, toNum(e.accuracy))),
    has: !!(threeD && threeD.has),
  };

  const allVerbsDone = world.verbsTotal > 0 && world.verbsDone >= world.verbsTotal;
  const caughtUp = younggo.games > 0 && younggo.wrongRemaining === 0 && allVerbsDone;

  let coachKind = "complete";
  let coachValue = 0;
  if (younggo.games === 0) {
    coachKind = "game";
  } else if (younggo.wrongRemaining > 0) {
    coachKind = "wrong";
    coachValue = younggo.wrongRemaining;
  } else if (!allVerbsDone) {
    coachKind = "world";
    coachValue = Math.max(0, world.verbsTotal - world.verbsDone);
  }

  return { younggo, world, caughtUp, coachKind, coachValue };
}
