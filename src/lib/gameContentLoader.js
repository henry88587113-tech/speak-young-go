// src/lib/gameContentLoader.js
// GameContent DB 조회 공통 헬퍼
// 각 게임에서 GameContent를 우선 조회하고, 데이터가 부족하면 fallback 사용.

import { base44 } from "@/api/base44Client";
import { shuffleArray } from "./gameData";
import { prepareQuestions } from "./levelFilter";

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
 * @returns {Promise<Array|null>} - 등록된 문제가 1개라도 있으면 그 배열, 없으면 null (fallback 신호)
 *
 * 성헌님 지시(2026-12-13): "업로드한 교재가 학습자 게임에 반영되지 않는다".
 * 예전에는 10문항 미만이면 통째로 기본 문제로 되돌아가서, 관리자가 3~9문항만 올리면
 * 라이브 게임에는 한 문제도 나오지 않았다. 이제는 올린 문제를 그대로 쓰고,
 * 10문항에 모자라면 각 게임이 기본 문제로 채운다.
 * (4지선다·패턴처럼 최소 문항이 꼭 필요한 게임은 게임 쪽에서 다시 확인한다.)
 */
export async function loadGameContent({ gameType, userLevel, category, grade, minCount = 10 }) {
  try {
    const dbLevel = levelToDbLevel(userLevel);
    // 학교교재게임은 '학년'이 기준이다. 학습자 레벨(초급/중급/고급)로 다시 걸러 버리면
    // 같은 학년 교재를 올려도 레벨이 다른 학생에게는 한 문제도 안 나온다.
    const query = category === "school" && grade
      ? { game_type: gameType, grade, is_active: true }
      : { game_type: gameType, level: dbLevel, is_active: true, category: category || "english" };

    const contents = await base44.entities.GameContent.filter(query);
    if (contents.length > 0) {
      // minCount 는 더 이상 '전부 아니면 기본값' 기준이 아니다. 참고값으로만 남긴다.
      void minCount;
      // 난이도 정합성 — 초급 학습자에게 현재완료·가정법 같은 고급 문법을 내지 않는다.
      // (학교교재는 학년이 기준이므로 난이도 필터를 적용하지 않는다)
      const isSchool = category === "school" && !!grade;
      const prepared = prepareQuestions(contents, dbLevel, { skipLevelFilter: isSchool });
      if (prepared.length > 0) return shuffleArray(prepared);
      // 필터 후 남는 문제가 없으면 호출한 게임이 기본 문제로 채우도록 null 을 돌려준다.
      return null;
    }
  } catch (e) {
    console.warn(`[loadGameContent] ${gameType} 로드 실패, fallback 사용:`, e);
  }
  return null;
}