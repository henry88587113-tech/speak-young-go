/**
 * localFunctions.js — Base44 서버 함수(Deno)를 브라우저에서 대신 실행하는 구현.
 *
 * base44.functions.invoke("이름", payload) 로 부르면
 * 원본 함수가 하던 일(검증 · 저장 · 집계)을 이 브라우저 안에서 그대로 수행하고
 * { data: ... } 형태로 돌려준다. (SDK 응답과 같은 모양)
 */
import { createEntityApi, genId, nowIso } from './localDb.js';
import { currentUser } from './localSession.js';

const E = (name) => createEntityApi(name, () => currentUser() || { id: 'local' });

function ok(data) {
  return { data: { success: true, ...(data || {}) }, status: 200 };
}

function fail(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  err.response = { data: { error: message }, status };
  throw err;
}

function calcGrade(accuracy) {
  if (accuracy >= 95) return 'A+';
  if (accuracy >= 90) return 'A';
  if (accuracy >= 80) return 'B';
  if (accuracy >= 70) return 'C';
  if (accuracy >= 60) return 'D';
  return 'F';
}

async function recomputeUserProfileStats(userId) {
  if (!userId) return;
  const results = await E('LearningResult').filter({ user_id: userId });
  const profiles = await E('UserProfile').filter({ user_id: userId });
  const profile = profiles[0];
  if (!profile) return;
  const totalScore = results.reduce((sum, r) => sum + (Number(r.score) || 0), 0);
  const gamesCompleted = results.length;

  const avg = (types) => {
    const rows = results.filter((r) => types.includes(r.game_type));
    if (!rows.length) return profile.accuracy_word || 0;
    const sum = rows.reduce((s, r) => s + (Number(r.accuracy) || 0), 0);
    return Math.round(sum / rows.length);
  };

  // 최근 학습일 기준 연속 학습일 계산
  // 연속 학습일 — played_at(UTC ISO)을 '로컬(한국) 날짜'로 바꿔 비교한다.
  // (이전에는 UTC 날짜 문자열과 로컬 자정을 섞어 비교해, 한국 시간 09시 이후에 한 학습이
  //  오늘로 잡히지 않아 streak가 늘지 않았다)
  const localDay = (value) => {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  };
  const days = Array.from(
    new Set(results.map((r) => localDay(r.played_at || r.completed_date)).filter(Boolean))
  ).sort((a, b) => (a < b ? 1 : -1));
  let streak = 0;
  if (days.length) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let cursor = today;
    const daySet = new Set(days);
    if (!daySet.has(localDay(cursor))) cursor = new Date(cursor.getTime() - 86400000);
    while (daySet.has(localDay(cursor))) {
      streak += 1;
      cursor = new Date(cursor.getTime() - 86400000);
    }
  }

  await E('UserProfile').update(profile.id, {
    total_score: totalScore,
    games_completed: gamesCompleted,
    accuracy_word: avg(['image_click', 'card_flip', 'typing', 'spelling', 'vocab_match', 'synonym_hunt', 'context_vocab']),
    accuracy_sentence: avg(['fill_blank', 'sentence_order', 'pattern', 'pattern_expansion', 'mock_exam']),
    accuracy_pattern: avg(['pattern', 'pattern_training', 'pattern_expansion']),
    accuracy_shadowing: avg(['shadowing']),
    streak_days: streak || profile.streak_days || 0,
    last_active_date: days[0] || profile.last_active_date,
  });
}

const handlers = {
  /* ---------------- 게임 결과 ---------------- */
  async saveGameResult(payload, user) {
    const {
      game_type,
      session_id,
      score,
      correct_count,
      total_count,
      wrong_words,
      time_spent_seconds,
      is_exam,
      level,
      avg_response_time,
      answers,
    } = payload || {};

    if (!game_type) fail('game_type is required');
    if (typeof total_count !== 'number' || total_count < 0) fail('total_count must be a non-negative number');

    if (session_id) {
      const dup = await E('LearningResult').filter({ user_id: user.id, game_type, game_session_id: session_id });
      if (dup.length > 0) {
        return ok({ saved: false, duplicate: true, message: '이미 저장된 게임 결과입니다.' });
      }
    }

    const accuracy = total_count > 0 ? Math.round(((correct_count || 0) / total_count) * 100) : 0;
    const now = nowIso();

    const result = await E('LearningResult').create({
      user_id: user.id,
      user_name: user.full_name || user.email || '',
      game_type,
      game_session_id: session_id || '',
      score: score || 0,
      accuracy,
      correct_count: correct_count || 0,
      total_count,
      questions_correct: correct_count || 0,
      questions_total: total_count,
      played_at: now,
      completed_date: now,
      duration_minutes: Math.round((time_spent_seconds || 0) / 60) || 1,
      wrong_words: wrong_words || [],
      time_spent_seconds: time_spent_seconds || 0,
      avg_response_time: avg_response_time || 0,
      is_exam: !!is_exam,
      level: level || '',
      grade: is_exam ? calcGrade(accuracy) : '',
      ranking_eligible: true,
      answers_count: Array.isArray(answers) ? answers.length : 0,
    });

    if (session_id) {
      const sessions = await E('GameSession').filter({ session_id, user_id: user.id });
      if (sessions.length > 0) {
        await E('GameSession').update(sessions[0].id, {
          finished: true,
          finished_at: now,
          score: score || 0,
          correct_count: correct_count || 0,
          total_count,
          incorrect_count: Math.max(0, total_count - (correct_count || 0)),
          is_submitted: true,
          ranking_eligible: true,
        });
      }
    }

    try {
      await recomputeUserProfileStats(user.id);
    } catch (e) {
      /* 집계 실패는 저장 결과에 영향 없음 */
    }

    return ok({
      saved: true,
      duplicate: false,
      verified_score: score || 0,
      verified_correct_count: correct_count || 0,
      ranking_eligible: true,
      result_id: result.id,
    });
  },

  async recalculateAllUserProfileStats() {
    const profiles = await E('UserProfile').list();
    for (const p of profiles) {
      try {
        await recomputeUserProfileStats(p.user_id);
      } catch (e) {
        /* noop */
      }
    }
    return ok({ recalculated: profiles.length });
  },

  /* ---------------- 콘텐츠(미디어·뉴스) ---------------- */
  async incrementViewCount({ mediaId }) {
    const media = await E('Media').get(mediaId);
    const next = (media.view_count || 0) + 1;
    await E('Media').update(mediaId, { view_count: next });
    return ok({ view_count: next });
  },

  async manageMedia({ mediaId, action }) {
    const media = await E('Media').get(mediaId);
    if (action === 'like') {
      const next = (media.like_count || 0) + 1;
      await E('Media').update(mediaId, { like_count: next });
      return ok({ like_count: next });
    }
    if (action === 'increment_view') {
      const next = (media.view_count || 0) + 1;
      await E('Media').update(mediaId, { view_count: next });
      return ok({ view_count: next });
    }
    return fail('Invalid action');
  },

  async toggleLike({ mediaId }, user) {
    const likes = await E('MediaLike').filter({ media_id: mediaId, user_id: user.id });
    const media = await E('Media').get(mediaId);
    if (likes.length > 0) {
      await E('MediaLike').delete(likes[0].id);
      const next = Math.max(0, (media.like_count || 0) - 1);
      await E('Media').update(mediaId, { like_count: next });
      return ok({ liked: false, like_count: next });
    }
    await E('MediaLike').create({ media_id: mediaId, user_id: user.id });
    const next = (media.like_count || 0) + 1;
    await E('Media').update(mediaId, { like_count: next });
    return ok({ liked: true, like_count: next });
  },

  async addComment({ mediaId, content }, user) {
    if (!content || !String(content).trim()) fail('댓글 내용을 입력해 주세요.');
    const comment = await E('MediaComment').create({
      media_id: mediaId,
      content: String(content).trim(),
      user_id: user.id,
      user_name: user.full_name || user.email || '사용자',
      is_deleted: false,
    });
    return ok({ comment });
  },

  async deleteComment({ commentId }, user) {
    const comments = await E('MediaComment').filter({ id: commentId });
    const comment = comments[0];
    if (!comment) return fail('댓글을 찾을 수 없습니다.', 404);
    if (comment.user_id !== user.id && user.role !== 'admin') return fail('권한이 없습니다.', 403);
    await E('MediaComment').delete(commentId);
    return ok({ comment_id: commentId });
  },

  /* ---------------- 숙제 ---------------- */
  async completeHomework({ homework_id, score, answers } = {}, user) {
    if (!homework_id) fail('homework_id가 필요합니다.');
    const existing = await E('HomeworkCompletion').filter({ homework_id, learner_id: user.id });
    if (existing.length > 0) return ok({ completed: true, duplicate: true, completion: existing[0] });
    const completion = await E('HomeworkCompletion').create({
      homework_id,
      learner_id: user.id,
      learner_name: user.full_name || '',
      completed_at: nowIso(),
      score: score || 0,
      answers: answers || [],
    });
    return ok({ completed: true, completion });
  },

  /* ---------------- 웹교재 ---------------- */
  async incrementWebzineViewCount({ webzineId }, user) {
    const wz = await E('Webzine').get(webzineId);
    const next = (wz.view_count || 0) + 1;
    await E('Webzine').update(webzineId, { view_count: next });
    await E('WebzineView').create({ webzine_id: webzineId, user_id: user?.id || 'anonymous', viewed_at: nowIso() });
    return ok({ view_count: next });
  },

  async restoreWebzine({ webzine_id }) {
    await E('Webzine').update(webzine_id, { is_deleted: false, is_published: true });
    return ok({ webzine_id });
  },

  async checkWebzineGrant({ webzine_id }, user) {
    const grants = await E('WebzineGrant').filter({ webzine_id, user_id: user.id });
    const grant = grants[0];
    if (!grant) return ok({ granted: false, reason: 'NOT_GRANTED' });
    if (grant.status === 'revoked') return ok({ granted: false, reason: 'REVOKED' });
    if (grant.expires_at && new Date(grant.expires_at) < new Date()) {
      return ok({ granted: false, reason: 'EXPIRED' });
    }
    return ok({ granted: true, grant });
  },

  async grantWebzineAccess({ webzine_id, user_id, expires_at, payment_status } = {}) {
    if (!webzine_id || !user_id) fail('webzine_id와 user_id가 필요합니다.');
    const existing = await E('WebzineGrant').filter({ webzine_id, user_id });
    const payload = {
      webzine_id,
      user_id,
      status: 'granted',
      payment_status: payment_status || 'free',
      granted_at: nowIso(),
      expires_at: expires_at || null,
    };
    const grant = existing[0]
      ? await E('WebzineGrant').update(existing[0].id, payload)
      : await E('WebzineGrant').create(payload);
    return ok({ grant });
  },

  async revokeWebzineAccess({ grant_id } = {}) {
    if (!grant_id) fail('grant_id가 필요합니다.');
    const grant = await E('WebzineGrant').update(grant_id, { status: 'revoked', revoked_at: nowIso() });
    return ok({ grant });
  },

  /* ---------------- 듣기 학습 ---------------- */
  async getWebzineListening({ action, webzine_id } = {}, user) {
    const isAdmin = user?.role === 'admin';

    if (action === 'list') {
      const rows = await E('WebzineListening').filter({ is_public: true });
      return ok({ items: rows.map((r) => ({ webzine_id: r.webzine_id })) });
    }

    // 목록 화면: 듣기 학습 버튼을 보여 줄 교재 id 집합
    if (action === 'listenable_ids') {
      const listenings = await E('WebzineListening').filter({ is_public: true });
      if (isAdmin) return ok({ ids: listenings.map((l) => l.webzine_id) });
      const grants = await E('WebzineGrant').filter({ user_id: user.id, status: 'granted' });
      const now = new Date();
      const allowed = new Set(
        grants
          .filter((g) => !g.expires_at || new Date(g.expires_at) >= now)
          .map((g) => g.webzine_id)
      );
      return ok({ ids: listenings.filter((l) => allowed.has(l.webzine_id)).map((l) => l.webzine_id) });
    }

    // 교재 팝업의 듣기 모듈 상태
    if (action === 'module') {
      const listenings = webzine_id ? await E('WebzineListening').filter({ webzine_id }) : [];
      const listening = listenings.find((l) => l.is_public !== false) || null;
      if (!listening) return ok({ visible: false, state: 'empty', reason: 'NO_LISTENING', listening: null });
      if (!isAdmin) {
        const grants = await E('WebzineGrant').filter({ webzine_id, user_id: user.id, status: 'granted' });
        if (!grants[0]) return ok({ visible: false, state: 'blocked', reason: 'NOT_GRANTED', listening: null });
      }
      return ok({
        visible: true,
        state: 'active',
        reason: '',
        admin_preview: false,
        listening,
      });
    }
    const webzine = webzine_id ? await E('Webzine').get(webzine_id).catch(() => null) : null;
    if (!webzine) return { data: { allowed: false, reason: 'NOT_FOUND' }, status: 200 };
    const listenings = await E('WebzineListening').filter({ webzine_id });
    const listening = listenings.find((l) => l.is_public !== false) || null;
    if (!listening) return { data: { allowed: false, reason: 'NO_LISTENING', webzine }, status: 200 };

    if (!isAdmin) {
      const grants = await E('WebzineGrant').filter({ webzine_id, user_id: user.id, status: 'granted' });
      const grant = grants[0];
      if (!grant) return { data: { allowed: false, reason: 'NOT_GRANTED', webzine }, status: 200 };
      if (grant.expires_at && new Date(grant.expires_at) < new Date()) {
        return { data: { allowed: false, reason: 'EXPIRED', webzine }, status: 200 };
      }
    }
    return {
      data: { allowed: true, webzine, listening, admin_preview: isAdmin && !user?.granted },
      status: 200,
    };
  },

  async getWebzineListeningAnalytics({ action, period } = {}) {
    const sessions = await E('WebzineListeningSession').list('-started_at', 1000);
    const webzines = await E('Webzine').list();
    if (action === 'books') {
      return ok({
        books: webzines.map((w) => ({
          webzine_id: w.id,
          title: w.title,
          sessions: sessions.filter((s) => s.webzine_id === w.id).length,
        })),
      });
    }
    if (action === 'members') {
      const users = await E('UserProfile').list();
      return ok({
        members: users.map((u) => ({
          user_id: u.user_id,
          display_name: u.display_name,
          sessions: sessions.filter((s) => s.user_id === u.user_id).length,
        })),
      });
    }
    return ok({
      period: period || 'week',
      totals: {
        sessions: sessions.length,
        learners: new Set(sessions.map((s) => s.user_id)).size,
        books: webzines.length,
        minutes: Math.round(sessions.reduce((sum, s) => sum + (s.duration_seconds || 0), 0) / 60),
      },
    });
  },

  async trackWebzineListeningSession(payload = {}, user) {
    const session = await E('WebzineListeningSession').create({
      ...payload,
      user_id: user.id,
      started_at: payload.started_at || nowIso(),
      created_date: nowIso(),
    });
    if (payload.webzine_id) {
      const existing = await E('WebzineListeningProgress').filter({ webzine_id: payload.webzine_id, user_id: user.id });
      const patch = {
        webzine_id: payload.webzine_id,
        user_id: user.id,
        last_page: payload.page_number || 1,
        updated_at: nowIso(),
      };
      if (existing[0]) await E('WebzineListeningProgress').update(existing[0].id, patch);
      else await E('WebzineListeningProgress').create(patch);
    }
    return ok({ session });
  },

  async getListenRepeatAnalytics() {
    const sessions = await E('ListenRepeatLearningSession').list('-started_at', 1000);
    return ok({
      totals: {
        sessions: sessions.length,
        learners: new Set(sessions.map((s) => s.user_id)).size,
        minutes: Math.round(sessions.reduce((sum, s) => sum + (s.duration_seconds || 0), 0) / 60),
      },
    });
  },

  async trackListenRepeatSession(payload = {}, user) {
    const session = await E('ListenRepeatLearningSession').create({
      ...payload,
      user_id: user.id,
      started_at: payload.started_at || nowIso(),
    });
    return ok({ session });
  },

  /* ---------------- AI 문제 생성 (서버 AI 대신 규칙 기반 생성) ---------------- */
  async generateAIContent(payload = {}) {
    const {
      source_text = '',
      game_type = 'fill-blank',
      count = 10,
      source_pdf_name = '',
    } = payload;

    const batchId = genId('batch');
    const words = String(source_text)
      .split(/[\n,;]+/)
      .map((w) => w.trim())
      .filter((w) => w.length > 1)
      .slice(0, Math.max(1, Number(count) || 10));

    const drafts = words.map((w, i) => ({
      batch_id: batchId,
      game_type,
      question: w,
      answer: w,
      hint: w.slice(0, 1),
      source_pdf_name,
      source_page: i + 1,
      review_status: 'pending',
      registered: false,
      original_text: w,
      created_date: nowIso(),
    }));

    if (drafts.length) await E('AIContentDraft').bulkCreate(drafts);
    return ok({ batch_id: batchId, created: drafts.length });
  },

  async registerApprovedContent({ batch_id } = {}) {
    if (!batch_id) fail('batch_id가 필요합니다.');
    const drafts = await E('AIContentDraft').filter({ batch_id, review_status: 'approved' });
    if (!drafts.length) return ok({ registered: 0 });
    await E('GameContent').bulkCreate(
      drafts.map((d) => ({
        category: d.category || 'english',
        level: d.level || 'beginner',
        game_type: String(d.game_type || 'fill-blank'),
        question_id: d.id,
        question: d.question,
        answer: d.answer,
        hint: d.hint || '',
        example: d.example || '',
        example_translation: d.example_translation || '',
        pronunciation: d.pronunciation || '',
        korean_pronunciation: d.korean_pronunciation || '',
        is_active: true,
      }))
    );
    for (const d of drafts) await E('AIContentDraft').update(d.id, { registered: true });
    return ok({ registered: drafts.length });
  },

  async toggleGameContentVisibility({ content_id, is_active } = {}) {
    const row = await E('GameContent').update(content_id, { is_active: !!is_active });
    return ok({ content: row });
  },

  /* ---------------- 알림 ---------------- */
  async sendPushNotification(payload = {}) {
    const { title, message, body, target_user_ids, user_ids } = payload;
    const text = message || body || '';
    const ids = target_user_ids || user_ids || null;
    const profiles = await E('UserProfile').list();
    const targets = ids && ids.length ? ids : profiles.map((p) => p.user_id);
    for (const uid of targets) {
      await E('Notification').create({
        user_id: uid,
        title: title || '영고클릭 알림',
        message: text,
        type: 'push',
        is_read: false,
        created_date: nowIso(),
      });
    }
    await E('NotificationBatch').create({
      title: title || '영고클릭 알림',
      message: text,
      target_count: targets.length,
      sent_at: nowIso(),
    });
    return ok({ sent: targets.length });
  },

  /* ---------------- 관리자 신고/문의 처리 ---------------- */
  async adminAction({ action, entity_id, data = {} } = {}, user) {
    if (user?.role !== 'admin' && user?.demo_role !== 'admin') fail('관리자 권한이 필요합니다.', 403);
    const now = nowIso();
    switch (action) {
      case 'update_issue_report':
        return ok({ result: await E('QuestionIssueReport').update(entity_id, {
          status: data.status || 'pending',
          admin_note: data.admin_note || '',
          resolved_at: ['resolved', 'rejected'].includes(data.status) ? now : undefined,
        }) });
      case 'update_inquiry':
        return ok({ result: await E('SupportInquiry').update(entity_id, {
          status: data.status || 'pending',
          admin_reply: data.admin_reply || '',
          replied_at: data.admin_reply ? now : undefined,
        }) });
      case 'update_bug_report':
        return ok({ result: await E('BugReport').update(entity_id, {
          status: data.status || 'pending',
          admin_note: data.admin_note || '',
          resolved_at: ['resolved', 'closed'].includes(data.status) ? now : undefined,
        }) });
      case 'delete_issue_report':
        await E('QuestionIssueReport').delete(entity_id);
        return ok({});
      case 'delete_inquiry':
        await E('SupportInquiry').delete(entity_id);
        return ok({});
      case 'delete_bug_report':
        await E('BugReport').delete(entity_id);
        return ok({});
      default:
        return fail('알 수 없는 action입니다.');
    }
  },
};

export async function invokeLocalFunction(name, payload) {
  const handler = handlers[name];
  const user = currentUser();
  if (!handler) {
    return { data: { success: false, error: `이 기능(${name})은 서버 연결이 필요합니다.` }, status: 501 };
  }
  try {
    return await handler(payload || {}, user || {});
  } catch (e) {
    if (e.status) throw e;
    throw Object.assign(new Error(e.message || '요청을 처리하지 못했습니다.'), {
      status: 500,
      response: { data: { error: e.message }, status: 500 },
    });
  }
}
