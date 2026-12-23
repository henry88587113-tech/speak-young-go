/**
 * legacyDbContent.js — 구버전(Base44) 영고 DB 콘텐츠 이식분 로더 (지연 로딩).
 *
 * 2026-12-23 구버전(Base44) 영고 앱(6a181bd6b89aaa5dd1f2ae75) DB 를 읽기 전용으로 export 해
 * `public/content/` 아래 JSON 으로 넣어 둔 콘텐츠를 필요할 때만 불러온다.
 *   · textbook-basic-verbs-191.json      — 교재별 게임학습 「기초 영어 동사 191」 GameContent 1,320문항
 *                                          (타이핑·스펠링·카드뒤집기·시간제한퀴즈 · 5레벨은 wordLevelMap 이 계산)
 *   · listening-textbooks-legacy.json    — 듣고 따라 말하기 교재 11권 / 2,130문장
 * (웹진 13권은 작아서 src/api/webzinesLegacy.js → seedData.js 에 합쳐 Firestore 로 동기화된다.)
 *
 *  · 처음 화면 번들에는 들어가지 않는다 — 해당 화면(교재별 학습·듣기교재)을 열 때 fetch.
 *  · 한 번 받으면 이 탭이 열려 있는 동안 메모리에 캐시하고, 실패하면 다음 호출 때 다시 시도한다.
 */
const jsonCache = new Map();

function contentUrl(file) {
  const base = (typeof document !== 'undefined' && document.baseURI) ? document.baseURI : 'http://localhost/';
  return new URL(`./content/${file}`, base).toString();
}

function fetchJson(file) {
  if (jsonCache.has(file)) return jsonCache.get(file);
  const p = fetch(contentUrl(file))
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((j) => {
      // 실패(null)는 캐시에 남겨 두지 않는다 — 다음 호출에서 다시 시도
      if (!j) jsonCache.delete(file);
      return j;
    });
  jsonCache.set(file, p);
  return p;
}

/* ───────────── 교재별 게임학습 「기초 영어 동사 191」 ───────────── */

export async function loadLegacyTextbookPack() {
  const j = await fetchJson('textbook-basic-verbs-191.json');
  if (!j || !Array.isArray(j.items)) return null;
  return j;
}

/** loadPublicTextbooks() 와 같은 모양: [{ textbook_id, source_pdf_name, games: [] }] */
export async function loadLegacyTextbookList() {
  const pack = await loadLegacyTextbookPack();
  if (!pack) return [];
  const games = Array.from(new Set(pack.items.map((i) => i.game_type).filter(Boolean)));
  return [{
    textbook_id: pack.textbook_id,
    source_pdf_name: pack.source_pdf_name,
    games,
  }];
}

/**
 * 교재 ID가 이식 교재와 같을 때 그 게임의 문제를 loadTextbookGameContent() 레코드 모양으로 돌려준다.
 * (레벨 필터·중복 제거는 호출한 쪽(textbookLoader)에서 DB 레코드와 함께 처리한다)
 */
export async function getLegacyTextbookGameContent(gameType, textbookId) {
  const pack = await loadLegacyTextbookPack();
  if (!pack || pack.textbook_id !== textbookId) return [];
  return pack.items
    .filter((i) => i.game_type === gameType)
    .map((i) => ({
      id: i.id,
      question_id: i.question_id,
      game_type: i.game_type,
      question: i.question,
      answer: i.answer,
      tense: i.tense || 'present',
      hint: i.hint || '',
      example: i.example || '',
      example_translation: i.example_translation || '',
      pronunciation: i.pronunciation || '',
      korean_pronunciation: i.korean_pronunciation || '',
      textbook_id: pack.textbook_id,
      source_pdf_name: pack.source_pdf_name,
      source_page: i.source_page,
      level: 'beginner',
      category: 'english',
      grade: 'adult',
      is_active: true,
    }));
}

/* ───────────── 듣고 따라 말하기 교재 11권 ───────────── */

export async function loadLegacyListeningBooks() {
  const j = await fetchJson('listening-textbooks-legacy.json');
  if (!j || !Array.isArray(j.items)) return [];
  return j.items;
}

export async function getLegacyListeningBook(id) {
  if (!id) return null;
  const books = await loadLegacyListeningBooks();
  return books.find((b) => b.id === id) || null;
}
