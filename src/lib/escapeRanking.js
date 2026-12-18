/**
 * escapeRanking.js — 방탈출 완주 기록(🔑 방탈랭킹) 저장소
 *
 * · 방탈출 점수는 일반 학습 랭킹(UserProfile.total_score · LearningResult)에 섞지 않는다.
 * · 로그인 사용자가 한 코스를 탈출할 때마다 EscapeRecord(사용자·코스별 1건)에
 *   최단 탈출 시간(best_ms) · 최고 점수(best_score) · 탈출 횟수(escape_count)를 모은다.
 * · 비로그인 사용자의 완주는 기록하지 않는다(기기 기록은 EscapePage 의 localStorage 가 그대로 담당).
 */
import { base44 } from '@/api/base44Client';
import { ESCAPE_COURSES } from '@/lib/escapeMaze';

export const ESCAPE_RECORD_ENTITY = 'EscapeRecord';
export const ESCAPE_RECORD_COURSES = ESCAPE_COURSES.map((c) => c.id);

/**
 * 방탈출 완주 1회를 기록한다.
 * @param {{ course: string, ms: number, score: number }} run 코스 id · 탈출 시간(ms) · 점수
 * @returns {Promise<object|null>} 저장된 EscapeRecord (비로그인·잘못된 입력이면 null)
 */
export async function recordEscapeClear({ course, ms, score } = {}) {
  const courseId = ESCAPE_RECORD_COURSES.includes(course) ? course : null;
  const timeMs = Math.round(Number(ms) || 0);
  if (!courseId || timeMs <= 0) return null;

  const user = await base44.auth.me().catch(() => null);
  if (!user?.id) return null; // 로그인 사용자만 랭킹에 기록

  const runScore = Math.max(0, Math.round(Number(score) || 0));
  const now = new Date().toISOString();
  const rows = await base44.entities.EscapeRecord.filter({ user_id: user.id, course: courseId });
  const prev = rows[0];

  if (prev) {
    const prevBest = Number(prev.best_ms) || 0;
    const prevScore = Number(prev.best_score) || 0;
    return base44.entities.EscapeRecord.update(prev.id, {
      user_name: prev.user_name || user.full_name || user.email || '',
      escape_count: (Number(prev.escape_count) || 0) + 1,
      best_ms: prevBest > 0 ? Math.min(prevBest, timeMs) : timeMs,
      best_score: Math.max(prevScore, runScore),
      last_ms: timeMs,
      last_score: runScore,
      last_cleared_at: now,
    });
  }

  return base44.entities.EscapeRecord.create({
    user_id: user.id,
    user_name: user.full_name || user.email || '',
    course: courseId,
    escape_count: 1,
    best_ms: timeMs,
    best_score: runScore,
    last_ms: timeMs,
    last_score: runScore,
    first_cleared_at: now,
    last_cleared_at: now,
  });
}
