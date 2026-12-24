/**
 * 학생용 교재별 게임 문제 로더 (공개 GameContent만, AIContentDraft 미노출)
 * 교재 ID와 레벨을 모두 검증하여 다른 교재 문제가 섞이지 않게 함.
 * 기존 1,528개 초안 / 1,037개 기존 GameContent 변경 없음.
 *
 * 2026-12-23: 구버전(Base44) 영고 DB 에서 읽기 전용으로 이식한 교재
 * 「기초 영어 동사 191」(tb_basic_verbs_191, 1,320문항)을 public/content JSON 지연 로딩으로 합친다.
 * → src/lib/legacyDbContent.js
 */
import { base44 } from '@/api/base44Client';
import { getQuestionLevel } from './wordLevelMap';
import { loadLegacyTextbookList, getLegacyTextbookGameContent } from './legacyDbContent';
import { applyKoreanParticles } from './koreanQuizPrompt';

async function fetchAllByQuery(query, fields) {
  const all = [];
  let cursor = null;
  while (true) {
    const page = await base44.entities.GameContent.filter(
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
 * 공개 교재 목록 조회 (학생용)
 * is_active=true이고 textbook_id가 있는 GameContent의 고유 textbook_id 목록
 * @returns {Promise<Array>} [{textbook_id, source_pdf_name, games: []}]
 */
export async function loadPublicTextbooks() {
  const fields = ['textbook_id', 'source_pdf_name', 'game_type'];
  let all = [];
  try {
    all = await fetchAllByQuery(
      { is_active: true, textbook_id: { $exists: true } },
      fields
    );
  } catch (e) {
    all = [];
  }
  const map = new Map();
  for (const c of all) {
    if (!c.textbook_id) continue;
    if (!map.has(c.textbook_id)) {
      map.set(c.textbook_id, {
        textbook_id: c.textbook_id,
        source_pdf_name: c.source_pdf_name || '',
        games: new Set(),
      });
    }
    if (c.game_type) map.get(c.textbook_id).games.add(c.game_type);
  }
  // 구버전(Base44) 이식 교재 — public/content 지연 로딩 JSON
  for (const t of await loadLegacyTextbookList()) {
    if (!map.has(t.textbook_id)) {
      map.set(t.textbook_id, {
        textbook_id: t.textbook_id,
        source_pdf_name: t.source_pdf_name || '',
        games: new Set(),
      });
    }
    for (const g of t.games || []) map.get(t.textbook_id).games.add(g);
  }
  return Array.from(map.values()).map(t => ({
    textbook_id: t.textbook_id,
    source_pdf_name: t.source_pdf_name,
    games: Array.from(t.games),
  }));
}

/**
 * 교재별 게임 문제 조회 (학생용, 공개 GameContent만)
 * 교재 ID와 레벨을 모두 검증 — 다른 교재 문제 섞임 방지
 * @param {string} gameType
 * @param {string} textbookId
 * @param {number|null} levelFilter 1~5 (null=전체)
 * @param {number} count
 * @returns {Promise<Array|null>} 문제가 없으면 빈 배열
 */
export async function loadTextbookGameContent(gameType, textbookId, levelFilter, count) {
  if (!textbookId) return [];
  const fields = [
    'game_type', 'question', 'answer', 'tense',
    'hint', 'korean_pronunciation', 'example', 'example_translation', 'pronunciation',
    'textbook_id',
  ];
  let dbRows = [];
  try {
    dbRows = await fetchAllByQuery(
      { game_type: gameType, is_active: true, textbook_id: textbookId },
      fields
    );
  } catch (e) {
    dbRows = [];
  }
  const legacyRows = await getLegacyTextbookGameContent(gameType, textbookId);
  const all = [...dbRows, ...legacyRows];
  // 교재 ID 재검증 (RLS 우회 불가, 다른 교재 문제 섞임 방지)
  const filtered = all.filter(c => c.textbook_id === textbookId);
  // 레벨 필터 (메모리 계산, DB 수정 없음)
  const levelMatch = levelFilter
    ? filtered.filter(c => getQuestionLevel(c, gameType) === levelFilter)
    : filtered;
  // 중복 정답 제거
  const seen = new Set();
  const valid = [];
  for (const c of levelMatch) {
    if (!c.question || !c.answer) continue;
    const key = c.answer.toLowerCase().trim();
    if (seen.has(key)) continue;
    seen.add(key);
    valid.push(c);
  }
  return valid.slice(0, count).map((c) => ({
    ...c,
    // 2026-12-24 테스터 제보 #4 — 교재 문제의 `을(를)` 같은 두 조사 표기를 받침에 맞게 하나로 고친다.
    // (타이핑·스펠링·카드뒤집기·시간제한 퀴즈 네 게임 모두 이 로더를 거친다)
    question: applyKoreanParticles(c.question),
  }));
}
