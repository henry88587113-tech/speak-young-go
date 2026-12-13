// src/lib/gameStats.js
// GameHub 진행률을 실제 LearningResult/UserProfile 데이터와 연결하기 위한 유틸

import { base44 } from "@/api/base44Client";
import { GAME_LIST } from "./gameData";

// LearningResult.game_type → GAME_LIST id 정규화 매핑
const ALIAS_MAP = {
  "image-click": "image_click",
  "card-flip": "card_flip",
  "fill-blank": "fill_blank",
  "sentence-order": "sentence_order",
  "pattern_transform": "pattern",
  "pattern-training": "pattern_training",
  "pattern-expansion": "pattern_expansion",
  "timed-quiz": "timed_quiz",
  "vocab-match": "vocab_match",
  "synonym-hunt": "synonym_hunt",
  "context-vocab": "context_vocab",
  "mock-exam": "mock_exam",
  "speak_match": "shadowing",
  "listen_type": "typing",
};

export function normalizeGameType(raw) {
  if (!raw || typeof raw !== "string") return "";
  const lower = raw.toLowerCase().trim();
  return ALIAS_MAP[lower] || lower;
}

// accuracy 계산: accuracy 우선 → questions_correct/questions_total → correct_count/total_count
// 정확도는 항상 0~100% 로 맞춘다. (보너스 점수·잘못된 저장값으로 101%가 나오던 문제 수정)
export function clampPercent(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function calcAccuracy(r) {
  if (r == null) return 0;
  if (typeof r.accuracy === 'number' && !isNaN(r.accuracy)) return clampPercent(r.accuracy);
  const qt = r.questions_total || r.total_count || 0;
  if (qt > 0) {
    const qc = r.questions_correct ?? r.correct_count ?? 0;
    return clampPercent((qc / qt) * 100);
  }
  return 0;
}

// 날짜 추출: played_at → completed_date → created_date
export function getPlayedDate(r) {
  if (!r) return null;
  const raw = r.played_at || r.completed_date || r.created_date || r.updated_date;
  if (!raw) return null;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * 사용자의 게임 통계를 조회합니다.
 * @param {string} userId
 * @returns {Promise<{profile, perGame, totalScore, gamesCompleted, gamesPlayed, overallProgress}>}
 */
export async function fetchGameStats(userId) {
  if (!userId) return emptyStats();

  // LearningResult 조회 (최대 200건)
  let results = [];
  try {
    results = await base44.entities.LearningResult.filter(
      { user_id: userId },
      "-played_at",
      200
    );
  } catch (e) {
    console.error("LearningResult 조회 실패:", e);
  }

  // UserProfile 조회
  let profile = null;
  try {
    const profiles = await base44.entities.UserProfile.filter({ user_id: userId });
    if (profiles.length > 0) profile = profiles[0];
  } catch (e) {
    console.error("UserProfile 조회 실패:", e);
  }

  // 게임별 집계
  const perGame = {};
  for (const r of results) {
    const gid = normalizeGameType(r.game_type);
    if (!gid) continue;

    if (!perGame[gid]) {
      perGame[gid] = { playCount: 0, bestScore: 0, totalAccuracy: 0, accuracyCount: 0, lastPlayed: null };
    }
    const g = perGame[gid];
    g.playCount++;

    const score = typeof r.score === "number" ? r.score : 0;
    if (score > g.bestScore) g.bestScore = score;

    const acc = calcAccuracy(r);
    if (acc > 0 || (r.questions_total || r.total_count)) {
      g.totalAccuracy += acc;
      g.accuracyCount++;
    }

    const date = getPlayedDate(r);
    if (date && (!g.lastPlayed || date > g.lastPlayed)) {
      g.lastPlayed = date;
    }
  }

  // 평균 정확도 계산
  for (const gid of Object.keys(perGame)) {
    const g = perGame[gid];
    g.avgAccuracy = g.accuracyCount > 0 ? clampPercent(g.totalAccuracy / g.accuracyCount) : 0;
  }

  // 전체 집계
  const totalScore = profile?.total_score || 0;
  const gamesCompleted = profile?.games_completed || results.length;
  const gamesPlayed = Object.keys(perGame).length;
  const totalGameTypes = GAME_LIST.length;
  const overallProgress = totalGameTypes > 0 ? Math.round((gamesPlayed / totalGameTypes) * 100) : 0;

  return {
    profile,
    perGame,
    totalScore,
    gamesCompleted,
    gamesPlayed,
    overallProgress,
    totalGameTypes,
    // 데모(예시) 계정인지 — 화면에 '예시 데이터'임을 알려 준다
    isDemo: isDemoProfile(profile),
  };
}

function isDemoProfile(profile) {
  if (!profile) return false;
  const email = String(profile.email || '').toLowerCase();
  const id = String(profile.user_id || profile.id || '');
  return email.endsWith('@younggo.kr') || id.startsWith('u_demo') || id.startsWith('u_l');
}

function emptyStats() {
  return {
    profile: null,
    perGame: {},
    totalScore: 0,
    gamesCompleted: 0,
    gamesPlayed: 0,
    overallProgress: 0,
    totalGameTypes: GAME_LIST.length,
  };
}