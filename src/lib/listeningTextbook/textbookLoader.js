// 공식 듣고 따라 말하기 교재 로더 — 학생/관리자 공용
// 2026-12-23: 구버전(Base44) 영고 DB 에서 읽기 전용으로 이식한 듣기교재 11권(2,130문장)을
// public/content/listening-textbooks-legacy.json 지연 로딩으로 합쳐 보여 준다.
// → src/lib/legacyDbContent.js
import { base44 } from "@/api/base44Client";
import { parseHeyzineUrl } from "@/lib/heyzineValidator";
import { loadLegacyListeningBooks, getLegacyListeningBook } from "@/lib/legacyDbContent";

const toArray = (res) => (Array.isArray(res) ? res : res?.items || []);

// 서버(Firestore) 쪽 교재가 우선 — 같은 id 가 있으면 서버 문서를 남긴다.
function mergeById(dbRows, legacyRows) {
  const out = [];
  const seen = new Set();
  for (const r of [...dbRows, ...legacyRows]) {
    if (!r || !r.id || seen.has(r.id)) continue;
    seen.add(r.id);
    out.push(r);
  }
  return out;
}

const bySortOrder = (a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);

// 학생용 — 공개된 공식 교재만 (정렬순서 오름차순)
// options.includeLegacy=false → 구버전 이식 11권(JSON)은 생략 (랜딩 대표 카드처럼 서버 교재만 필요할 때 — 첫 화면 경량 유지)
export async function loadPublicListeningTextbooks(options = {}) {
  const includeLegacy = options.includeLegacy !== false;
  let dbRows = [];
  try {
    const res = await base44.entities.ListeningTextbook.filter(
      { is_public: true },
      { sort: "sort_order", limit: 100 }
    );
    dbRows = toArray(res).filter((t) => t.is_public !== false);
  } catch (e) {
    dbRows = [];
  }
  const legacy = includeLegacy
    ? (await loadLegacyListeningBooks()).filter((b) => b.is_public !== false)
    : [];
  return mergeById(dbRows, legacy).sort(bySortOrder);
}

// 관리자용 — 공개/비공개 전체
export async function loadAllListeningTextbooks() {
  const dbRows = toArray(await base44.entities.ListeningTextbook.list("sort_order", 100));
  const legacy = await loadLegacyListeningBooks();
  return mergeById(dbRows, legacy).sort(bySortOrder);
}

export async function loadListeningTextbook(id) {
  try {
    return await base44.entities.ListeningTextbook.get(id);
  } catch (e) {
    const legacy = await getLegacyListeningBook(id);
    if (legacy) return legacy;
    throw e;
  }
}

// 카드 표지 우선순위: Webzine 대표 이미지 → 저장된 썸네일 → 없으면 null(placeholder)
export function resolveTextbookCover(textbook) {
  if (!textbook) return null;
  const heyzine = parseHeyzineUrl(textbook.webzine_url);
  if (heyzine?.thumbnailUrl) return heyzine.thumbnailUrl;
  if (textbook.thumbnail_url) return textbook.thumbnail_url;
  return null;
}

// Webzine iframe 임베드 URL (검증된 Heyzine flipbook만)
export function getWebzineEmbedUrl(textbook) {
  return parseHeyzineUrl(textbook?.webzine_url)?.flipbookUrl || null;
}

export function countPages(textbook) {
  if (!textbook) return 0;
  if (textbook.page_count > 0) return textbook.page_count;
  return (textbook.pages || []).length;
}

export function countSentences(textbook) {
  if (!textbook) return 0;
  if (textbook.sentence_count > 0) return textbook.sentence_count;
  return (textbook.pages || []).reduce((sum, page) => sum + (page.sentences?.length || 0), 0);
}

// 페이지 목록을 page_number 오름차순 → 문장 order 오름차순으로 정렬한 재생 목록 생성
export function buildGroups(pages, selectedPageNumbers) {
  const selected = new Set(selectedPageNumbers);
  const groups = [];
  let flatIndex = 0;
  [...(pages || [])]
    .filter((page) => selected.has(page.page_number))
    .sort((a, b) => a.page_number - b.page_number)
    .forEach((page) => {
      const sentences = [...(page.sentences || [])]
        .sort((a, b) => a.order - b.order)
        .map((sentence) => ({ ...sentence, flatIndex: flatIndex++ }));
      groups.push({ page, sentences });
    });
  const playlist = groups.flatMap((group) => group.sentences.map((s) => s.english_text));
  return { groups, playlist };
}
