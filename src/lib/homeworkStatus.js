/**
 * homeworkStatus.js — 숙제 완료/미완료 자동 판별
 *
 * 영고에는 두 가지 모양의 숙제가 들어옵니다.
 *   1) 강사 대시보드에서 낸 게임 숙제
 *      { buddy_id, title, types:['image-click','sentence-order'], assigned_to:['u_l02', ...], due_date, status:'active' }
 *   2) 예전(시드·이식 전) 숙제
 *      { instructor_id, learner_id, title, due_date, is_active }
 *
 * 완료 판정 순서
 *   · HomeworkCompletion 기록이 있으면 완료
 *   · 게임 숙제면, 숙제를 낸 뒤(created_date 이후) 그 게임을 플레이한 LearningResult 가 있으면 완료
 *   · 둘 다 없으면 미완료
 *
 * 학생 알림 벨·관리자 숙제 현황·강사 숙제 현황이 모두 이 판정을 함께 쓴다.
 */
import { base44 } from '@/api/base44Client';

/** 게임 15종 — 화면 경로·한글 이름·이모지 */
export const GAME_CATALOG = [
  { id: 'image-click', path: '/game/image-click', label: '이미지 클릭', emoji: '🖼️' },
  { id: 'card-flip', path: '/game/card-flip', label: '카드 뒤집기', emoji: '🃏' },
  { id: 'typing', path: '/game/typing', label: '타이핑 연습', emoji: '⌨️' },
  { id: 'spelling', path: '/game/spelling', label: '스펠링 조합', emoji: '🔤' },
  { id: 'fill-blank', path: '/game/fill-blank', label: '빈칸 채우기', emoji: '📝' },
  { id: 'sentence-order', path: '/game/sentence-order', label: '문장 나열', emoji: '📖' },
  { id: 'pattern', path: '/game/pattern', label: '패턴 변환', emoji: '🔄' },
  { id: 'timed-quiz', path: '/game/timed-quiz', label: '시간제한 퀴즈', emoji: '⏱️' },
  { id: 'pattern-training', path: '/game/pattern-training', label: '패턴 훈련', emoji: '🎯' },
  { id: 'shadowing', path: '/game/shadowing', label: '쉐도잉', emoji: '🎤' },
  { id: 'pattern-expansion', path: '/game/pattern-expansion', label: '문장 늘리기', emoji: '🧩' },
  { id: 'vocab-match', path: '/game/vocab-match', label: '단어 짝 맞추기', emoji: '🔗' },
  { id: 'synonym-hunt', path: '/game/synonym-hunt', label: '동의어 찾기', emoji: '🔍' },
  { id: 'context-vocab', path: '/game/context-vocab', label: '문맥 어휘', emoji: '📚' },
  { id: 'mock-exam', path: '/game/mock-exam', label: '모의고사', emoji: '📄' },
];

const BY_ID = new Map(GAME_CATALOG.map((g) => [g.id, g]));

/** 'image_click' · 'image-click' · 'Image Click' 을 모두 'image-click' 으로 */
export function normalizeGameId(value) {
  if (!value) return '';
  return String(value).trim().toLowerCase().replace(/[\s_]+/g, '-');
}

export function gamePath(value) {
  const id = normalizeGameId(value);
  return BY_ID.get(id)?.path || '';
}

export function gameLabel(value) {
  const id = normalizeGameId(value);
  return BY_ID.get(id)?.label || value || '';
}

export function gameEmoji(value) {
  const id = normalizeGameId(value);
  return BY_ID.get(id)?.emoji || '🎮';
}

/** 숙제에 걸린 게임 목록(정규화) */
export function homeworkGames(hw) {
  const raw = hw?.types || hw?.game_types || (hw?.game_type ? [hw.game_type] : []);
  const list = (Array.isArray(raw) ? raw : [raw]).map(normalizeGameId).filter(Boolean);
  return Array.from(new Set(list));
}

/** 숙제 대상 학생 id 목록 */
export function homeworkTargets(hw, fallbackIds = []) {
  if (Array.isArray(hw?.assigned_to) && hw.assigned_to.length) return hw.assigned_to;
  if (hw?.learner_id) return [hw.learner_id];
  if (Array.isArray(hw?.target_user_ids) && hw.target_user_ids.length) return hw.target_user_ids;
  return fallbackIds;
}

export function isActiveHomework(hw) {
  if (!hw) return false;
  if (hw.is_deleted === true) return false;
  if (hw.status && hw.status !== 'active') return false;
  if (hw.is_active === false) return false;
  return true;
}

export function homeworkDueDate(hw) {
  return hw?.due_date || hw?.dueDate || '';
}

export function isOverdue(hw, todayStr) {
  const due = homeworkDueDate(hw);
  if (!due) return false;
  return String(due).slice(0, 10) < todayStr;
}

function playedAt(row) {
  return row?.played_at || row?.completed_date || row?.created_date || '';
}

/** 숙제 하나 × 학생 한 명의 완료 여부 */
export function evaluateHomework(hw, learnerId, { results = [], completions = [] } = {}) {
  const record = completions.find(
    (c) => c.homework_id === hw.id && (c.learner_id === learnerId || c.user_id === learnerId)
  );
  if (record) {
    return {
      done: true,
      source: 'record',
      at: record.completed_at || record.created_date || '',
      score: record.score ?? null,
    };
  }

  const games = homeworkGames(hw);
  if (games.length) {
    const assignedAt = hw.created_date || hw.assigned_at || '';
    const hit = results
      .filter((r) => r.user_id === learnerId && games.includes(normalizeGameId(r.game_type)))
      .filter((r) => {
        if (!assignedAt) return true;
        const at = playedAt(r);
        // 시드 데이터처럼 시각이 없는 기록은 비교하지 않는다.
        return !at || at >= assignedAt;
      })
      .sort((a, b) => String(playedAt(b)).localeCompare(String(playedAt(a))))[0];
    if (hit) {
      return {
        done: true,
        source: 'game',
        at: playedAt(hit),
        score: hit.score ?? null,
        game: normalizeGameId(hit.game_type),
      };
    }
  }

  return { done: false, source: 'none', at: '', score: null };
}

/**
 * 숙제판 — 숙제마다 대상 학생별 완료 상태와, 학생별로 밀린 숙제 목록을 함께 만든다.
 */
export function buildHomeworkBoard({ homeworks = [], results = [], completions = [], learners = [], fallbackIds = [] }) {
  const byId = new Map(learners.filter((l) => l?.user_id).map((l) => [l.user_id, l]));
  const nameOf = (id) => byId.get(id)?.display_name || byId.get(id)?.full_name || id;

  const rows = homeworks.filter(isActiveHomework).map((hw) => {
    const targets = homeworkTargets(hw, fallbackIds);
    const games = homeworkGames(hw);
    const perLearner = targets.map((id) => {
      const state = evaluateHomework(hw, id, { results, completions });
      return { learnerId: id, name: nameOf(id), ...state };
    });
    const doneCount = perLearner.filter((p) => p.done).length;
    return {
      homework: hw,
      id: hw.id,
      title: hw.title || '숙제',
      games,
      dueDate: homeworkDueDate(hw),
      targets: perLearner,
      doneCount,
      pendingCount: perLearner.length - doneCount,
      total: perLearner.length,
      rate: perLearner.length ? Math.round((doneCount / perLearner.length) * 100) : 0,
    };
  });

  const pendingByLearner = new Map();
  for (const row of rows) {
    for (const p of row.targets) {
      if (p.done) continue;
      if (!pendingByLearner.has(p.learnerId)) pendingByLearner.set(p.learnerId, []);
      pendingByLearner.get(p.learnerId).push(row);
    }
  }

  return { rows, pendingByLearner };
}

/** 한 학생에게 남은 숙제 목록 (알림 벨·대시보드용) */
export function pendingHomeworkForLearner({ learnerId, homeworks = [], results = [], completions = [] }) {
  const todayStr = new Date().toISOString().slice(0, 10);
  return homeworks
    .filter(isActiveHomework)
    .map((hw) => {
      const targets = homeworkTargets(hw, [learnerId]);
      if (!targets.includes(learnerId)) return null;
      const state = evaluateHomework(hw, learnerId, { results, completions });
      if (state.done) return null;
      const games = homeworkGames(hw);
      return {
        id: hw.id,
        homework: hw,
        title: hw.title || '숙제',
        games,
        gameLabel: games.length ? games.map(gameLabel).join(' · ') : '',
        path: games.length ? gamePath(games[0]) : '',
        dueDate: homeworkDueDate(hw),
        overdue: isOverdue(hw, todayStr),
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
      return String(a.dueDate).localeCompare(String(b.dueDate));
    });
}

/**
 * 미완료 학생에게 독촉 알림을 보낸다.
 * Notification 은 알림 벨이 바로 읽는 모양(body·sent_at·reference_path)과
 * 기존 관리자 알림 모양(message·type)을 함께 채운다.
 */
export async function sendHomeworkReminders({ row, learnerIds, senderName = '' }) {
  const ids = (learnerIds || []).filter(Boolean);
  if (!ids.length) return { sent: 0 };
  const games = row.games || [];
  const gameText = games.length ? games.map(gameLabel).join(' · ') : '숙제';
  const path = games.length ? gamePath(games[0]) : '/dashboard';
  const title = `숙제 미완료 · ${row.title}`;
  const body = `${senderName ? `${senderName} 선생님: ` : ''}${gameText} 숙제가 아직 남아 있어요. 지금 바로 시작해 보세요.`;
  const now = new Date().toISOString();

  const created = [];
  for (const uid of ids) {
    const rowData = {
      user_id: uid,
      title,
      body,
      message: body,
      notification_type: 'homework',
      type: 'homework',
      reference_path: path,
      homework_id: row.homework?.id || row.id,
      is_read: false,
      sent_at: now,
      created_date: now,
    };
    const saved = await base44.entities.Notification.create(rowData);
    created.push(saved);
  }
  return { sent: created.length, created };
}
