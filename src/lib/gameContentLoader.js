// src/lib/gameContentLoader.js
// GameContent DB 조회 공통 헬퍼
// 각 게임에서 GameContent를 우선 조회하고, 데이터가 부족하면 fallback 사용.

import { base44 } from "@/api/base44Client";
import { shuffleArray } from "./gameData";

const LEVEL_MAP = {
  1: "beginner", 2: "beginner", 3: "beginner",
  4: "intermediate", 5: "intermediate", 6: "intermediate",
  7: "advanced", 8: "advanced", 9: "advanced", 10: "advanced",
};

export function levelToDbLevel(userLevel) {
  return LEVEL_MAP[userLevel] || "beginner";
}

export function dbLevelToGameLevel(dbLevel) {
  if (dbLevel === "beginner") return 1;
  if (dbLevel === "intermediate") return 2;
  return 3;
}

/**
 * GameContent에서 활성 문제를 조회한다.
 * @param {object} params - { gameType, userLevel, category, grade, minCount }
 * @returns {Promise<Array|null>} - 충분한 데이터가 있으면 배열, 없으면 null (fallback 신호)
 */
export async function loadGameContent({ gameType, userLevel, category, grade, minCount = 10 }) {
  try {
    const dbLevel = levelToDbLevel(userLevel);
    const query = { game_type: gameType, level: dbLevel, is_active: true };
    if (category === "school" && grade) {
      query.grade = grade;
    } else {
      query.category = category || "english";
    }

    const contents = await base44.entities.GameContent.filter(query);
    if (contents.length >= minCount) {
      return shuffleArray(contents);
    }
  } catch (e) {
    console.warn(`[loadGameContent] ${gameType} 로드 실패, fallback 사용:`, e);
  }
  return null;
}