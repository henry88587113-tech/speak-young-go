/**
 * deviceBest.js — 이 기기에서 게임별 최고 기록(점수·정답률)
 *
 * 왜 필요한가: 지금까지 '최고 기록'은 방탈출(best[코스])에만 있었다.
 * 15종 게임은 판이 끝나면 점수만 보여 주고 "이번이 내 최고 기록인지"는 알려 주지 않았다.
 * 성헌님이 승인한 폭죽 팡파레는 '기기 신기록'에서도 터져야 하므로, 기기 단위 기록을 남긴다.
 *
 * · 서버(계정) 기록이 아니라 '이 브라우저'의 기록이다 — 비로그인 학습자도 자기 기록을 본다.
 * · 저장이 막힌 브라우저(iOS 인앱 WebView 등)에서도 게임은 그대로 진행된다(실패는 조용히 무시).
 */
import { safeStorage } from "./safeStorage.js";

export const DEVICE_BEST_KEY = "yg_device_best_v1";

function toNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/**
 * 게임 이름 표기 통일 — 게임마다 'fill_blank' · 'fill-blank' 처럼 넘기기 때문에
 * 같은 게임이 두 기록으로 나뉘지 않도록 한 가지 모양으로 맞춘다.
 */
export function normalizeGameKey(gameType) {
  return String(gameType || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-") || "game";
}

/** { 게임타입: { score, accuracy, at } } */
export function loadDeviceBest() {
  try {
    const raw = safeStorage.getItem(DEVICE_BEST_KEY);
    if (!raw) return {};
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return {};
    const out = {};
    for (const [key, value] of Object.entries(obj)) {
      if (!key || !value || typeof value !== "object") continue;
      out[key] = { score: toNum(value.score), accuracy: toNum(value.accuracy), at: toNum(value.at) };
    }
    return out;
  } catch (e) {
    return {};
  }
}

/** 게임 한 종류의 최고 기록(없으면 null) */
export function bestOf(gameType) {
  const all = loadDeviceBest();
  return all[normalizeGameKey(gameType)] || null;
}

/**
 * 이번 판 기록을 기기에 남기고, 신기록인지 알려 준다.
 *  · 처음 하는 게임은 '신기록'으로 치지 않는다(축하 폭죽이 매 게임 첫 판마다 터지면 의미가 없다).
 *  · 점수가 이전 최고보다 높을 때만 신기록.
 *  · 정답률만 높고 점수가 낮은 판은 신기록이 아니다 — 기록은 점수 기준.
 *
 * @returns {{ isNew: boolean, prev: {score:number,accuracy:number,at:number}|null, best: {score:number,accuracy:number,at:number} }}
 */
export function recordDeviceBest(gameType, { score = 0, accuracy = 0, at = Date.now() } = {}) {
  const key = normalizeGameKey(gameType);
  const all = loadDeviceBest();
  const prev = all[key] || null;
  const nextScore = toNum(score);
  const nextAccuracy = toNum(accuracy);
  const isNew = Boolean(prev) && nextScore > toNum(prev.score);
  const best = isNew
    ? { score: nextScore, accuracy: nextAccuracy, at: toNum(at) || Date.now() }
    : (prev || { score: nextScore, accuracy: nextAccuracy, at: toNum(at) || Date.now() });
  if (!prev || isNew) {
    all[key] = best;
    try {
      safeStorage.setItem(DEVICE_BEST_KEY, JSON.stringify(all));
    } catch (e) {
      /* 저장 실패해도 게임은 계속 */
    }
  }
  return { isNew, prev, best };
}

export function clearDeviceBest() {
  try {
    safeStorage.removeItem(DEVICE_BEST_KEY);
  } catch (e) {
    /* noop */
  }
}
