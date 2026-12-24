// lib/saveGameResult.js
// 모든 게임에서 공통으로 사용하는 결과 저장 함수
// LearnerReport, InstructorDashboard, ParentDashboard 모두 이 필드를 읽습니다
//
// 변경: 서버 권위 방식으로 전환 (saveGameResult 백엔드 함수 경유)
// 기존 게임 호환성: sessionId, answers가 없어도 정상 저장 (단, 랭킹 반영 불가)

import { base44 } from "@/api/base44Client";
import { queryClientInstance } from "@/lib/query-client";
import { recordUnifiedSession } from "@/lib/unifiedHistory";
import { reportUserBlock } from "@/lib/errorReporter";

/**
 * 게임 결과를 서버 함수를 통해 저장 (서버 재검증 포함)
 *
 * @param {object} params
 * @param {string} params.userId          - user.id
 * @param {string} params.gameType        - 게임 종류
 * @param {number} params.score           - 최종 점수
 * @param {number} params.correctCount    - 정답 수
 * @param {number} params.totalCount      - 전체 문제 수
 * @param {string[]} params.wrongWords    - 틀린 단어 목록
 * @param {number} params.timeSpentSeconds- 총 소요 시간(초)
 * @param {boolean} params.isExam         - 시험 모드 여부
 * @param {string} params.level           - 학습 레벨 (선택)
 * @param {number} params.avgResponseTime - 평균 응답 시간(초) (선택)
 * @param {string} params.sessionId       - 게임 세션 ID (선택, 중복 방지용)
 * @param {array}  params.answers         - 문항별 정답 정보 (선택, 서버 재검증용)
 */
export async function saveGameResult({
  userId,
  gameType,
  score,
  correctCount,
  totalCount,
  wrongWords = [],
  timeSpentSeconds = 0,
  isExam = false,
  level = "",
  avgResponseTime = 0,
  sessionId = "",
  answers = [],
}) {
  if (!userId) {
    console.warn("saveGameResult: userId 없음 - 저장 건너뜀");
    return;
  }

  // 서버 함수 호출 시도
  try {
    const response = await base44.functions.invoke("saveGameResult", {
      game_type: gameType,
      session_id: sessionId,
      score,
      correct_count: correctCount,
      total_count: totalCount,
      wrong_words: wrongWords,
      time_spent_seconds: timeSpentSeconds,
      is_exam: isExam,
      level,
      avg_response_time: avgResponseTime,
      answers,
    });
    console.log(`✅ [${gameType}] 결과 저장 완료 (서버 검증)`, response.data);
    // 📊 통합 학습 관리 — 4개 사이트 공용 기록(best-effort · 저장 흐름을 막지 않는다)
    try {
      const total = Number(totalCount) || 0;
      const correct = Number(correctCount) || 0;
      Promise.resolve(base44.auth.me())
        .then((me) =>
          recordUnifiedSession({
            site: "younggo",
            game: gameType,
            minutes: timeSpentSeconds ? Math.max(1, Math.round(timeSpentSeconds / 60)) : 1,
            score: Number(score) || 0,
            total,
            accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
            wrongItems: (Array.isArray(wrongWords) ? wrongWords : []).map((w) =>
              typeof w === "string" ? { item: w } : w
            ),
            email: (me && me.email) || "",
          })
        )
        .catch(() => {});
    } catch (e) { /* 무시 */ }
    // 저장 직후 마이페이지·대시보드·랭킹이 옛 캐시(5분 fresh)를 보여 주지 않도록
    // 캐시된 조회를 무효화한다 — 게임을 마치고 바로 돌아와도 방금 기록이 보인다.
    try {
      queryClientInstance.invalidateQueries();
    } catch (e) {
      /* 캐시 무효화 실패는 저장 결과에 영향 없음 */
    }
    return response.data;
  } catch (e) {
    // 서버 저장 실패 시 클라이언트 직접 저장 금지 - 실패 상태 반환
    console.error(`❌ [${gameType}] 서버 결과 저장 실패:`, e);
    // 🚨 조용한 결과 저장 실패 신고 — 관제탑 「사용자 실시간 막힘」 카드에 바로 뜬다(개인정보 0)
    reportUserBlock({ site: "younggo", action: "score_save", code: e?.code || "result-save-failed", message: `[${gameType || "game"}] ${e?.message || "server_save_failed"}` });
    return { success: false, saved: false, error: e?.message || "server_save_failed" };
  }
}

/**
 * 게임 세션 ID 생성 (클라언트에서 게임 시작 시 호출)
 */
export function generateGameSessionId(userId, gameType) {
  const ts = Date.now();
  const rand = Math.random().toString(36).substring(2, 10);
  return `${userId}_${gameType}_${ts}_${rand}`;
}

/**
 * 게임 세션 시작 기록 (GameSession 엔티티에 시작 상태 저장)
 */
export async function startGameSession({ userId, gameType, sessionId, userName = "", team = "solo", roomId = "" }) {
  if (!userId || !sessionId) return;
  try {
    await base44.entities.GameSession.create({
      room_id: roomId || sessionId,
      session_id: sessionId,
      user_id: userId,
      user_name: userName,
      team,
      game_type: gameType,
      score: 0,
      correct_count: 0,
      total_count: 0,
      incorrect_count: 0,
      finished: false,
      start_time: new Date().toISOString(),
      is_submitted: false,
      ranking_eligible: true,
      created_at: new Date().toISOString(),
    });
  } catch (e) {
    console.error("GameSession 시작 기록 실패:", e);
    reportUserBlock({ site: "younggo", action: "game_start", code: e?.code || "session-start-failed", message: `[${gameType || "game"}] ${e?.message || "session_start_failed"}` });
  }
}