import { base44 } from '@/api/base44Client';
import { getQuestionLevel } from './wordLevelMap';

/**
 * 관리자 전용 테스트 데이터 로더
 * AIContentDraft에서 게임별 테스트 문제를 읽기 전용으로 조회
 * 보안: 게임 컴포넌트에서 isAdmin(user?.role === 'admin') 검증 후에만 호출
 */

function isAnswerExposed(question, answer) {
  if (!question || !answer) return false;
  return question.toLowerCase().includes(answer.toLowerCase());
}

/**
 * 레벨 필터 시 전수 조회를 위한 페이지네이션 헬퍼
 */
async function fetchAll(query, entity, fields) {
  const all = [];
  let cursor = null;
  while (true) {
    const page = await entity.filter(
      query,
      { sort: '-created_date', limit: 500, cursor, fields }
    );
    const items = (page && page.items) ? page.items : (Array.isArray(page) ? page : []);
    all.push(...items);
    if (!page || !page.has_more) break;
    cursor = page.next_cursor;
  }
  return all;
}

/**
 * 게임별 테스트 문제를 AIContentDraft에서 조회 (READ ONLY)
 * @param {string} gameType - 게임 유형 (typing, spelling, card-flip, timed-quiz)
 * @param {number} count - 필요한 문제 수
 * @param {string|null} tenseFilter - 시제 필터 (present, past, future, null)
 * @param {number|null} levelFilter - 5단계 레벨 필터 (1~5, null=전체)
 * @returns {Promise<Array>} 필터링된 초안 배열
 */
export async function loadTestDrafts(gameType, count = 10, tenseFilter = null, levelFilter = null) {
  const query = { game_type: gameType, review_status: 'pending' };
  if (tenseFilter) query.tense = tenseFilter;

  const fields = ['game_type', 'question', 'answer', 'tense', 'hint', 'korean_pronunciation', 'example', 'example_translation', 'pronunciation', 'spelling_excluded'];

  // 레벨 필터 시 전수 조회 (페이지네이션), 미사용 시 100개만
  let drafts;
  if (levelFilter) {
    drafts = await fetchAll(query, base44.entities.AIContentDraft, fields);
  } else {
    const page = await base44.entities.AIContentDraft.filter(
      query,
      { sort: '-created_date', limit: 100, fields }
    );
    drafts = (page && page.items) ? page.items : (Array.isArray(page) ? page : []);
  }

  const seenAnswers = new Set();
  const seenKoreans = new Set();
  const valid = [];

  for (const d of drafts) {
    if (!d.question || !d.answer) continue;
    if (d.question.trim() === '' || d.answer.trim() === '') continue;
    if (isAnswerExposed(d.question, d.answer)) continue;
    if (d.spelling_excluded === true) continue;

    // 5단계 레벨 필터 (메모리에서만 계산, DB 수정 없음)
    if (levelFilter) {
      const ql = getQuestionLevel(d, gameType);
      if (ql !== levelFilter) continue;
    }

    const answerKey = d.answer.toLowerCase().trim();
    if (seenAnswers.has(answerKey)) continue;
    seenAnswers.add(answerKey);

    // 카드 뒤집기: 한국어 뜻 중복 (동의어 충돌) 제외
    if (gameType === 'card-flip') {
      if (seenKoreans.has(d.question)) continue;
      seenKoreans.add(d.question);
    }

    valid.push(d);
    if (valid.length >= count) break;
  }

  return valid;
}

/**
 * 비공개 GameContent에서 게임별 테스트 문제를 조회 (READ ONLY)
 * 관리자만 호출 가능 (GameContent RLS로 서버 단 차단)
 * @param {string} gameType - 게임 유형 (typing, spelling, card-flip, timed-quiz)
 * @param {number} count - 필요한 문제 수
 * @param {string|null} tenseFilter - 시제 필터 (present, past, future, null)
 * @param {number|null} levelFilter - 5단계 레벨 필터 (1~5, null=전체)
 * @returns {Promise<Array>} 필터링된 GameContent 배열
 */
export async function loadPrivateGameContent(gameType, count = 10, tenseFilter = null, levelFilter = null) {
  const query = { game_type: gameType, is_active: false };
  if (tenseFilter) query.tense = tenseFilter;

  const fields = ['game_type', 'question', 'answer', 'tense', 'hint', 'korean_pronunciation', 'example', 'example_translation', 'pronunciation'];

  // 레벨 필터 시 전수 조회 (페이지네이션), 미사용 시 100개만
  let items;
  if (levelFilter) {
    items = await fetchAll(query, base44.entities.GameContent, fields);
  } else {
    const page = await base44.entities.GameContent.filter(
      query,
      { sort: '-created_date', limit: 100, fields }
    );
    items = (page && page.items) ? page.items : (Array.isArray(page) ? page : []);
  }

  const seenAnswers = new Set();
  const seenKoreans = new Set();
  const valid = [];

  for (const d of items) {
    if (!d.question || !d.answer) continue;
    if (d.question.trim() === '' || d.answer.trim() === '') continue;
    if (isAnswerExposed(d.question, d.answer)) continue;

    // 5단계 레벨 필터 (메모리에서만 계산, DB 수정 없음)
    if (levelFilter) {
      const ql = getQuestionLevel(d, gameType);
      if (ql !== levelFilter) continue;
    }

    const answerKey = d.answer.toLowerCase().trim();
    if (seenAnswers.has(answerKey)) continue;
    seenAnswers.add(answerKey);

    // 카드 뒤집기: 한국어 뜻 중복 (동의어 충돌) 제외
    if (gameType === 'card-flip') {
      if (seenKoreans.has(d.question)) continue;
      seenKoreans.add(d.question);
    }

    valid.push(d);
    if (valid.length >= count) break;
  }

  return valid;
}