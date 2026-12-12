// 공식 듣고 따라 말하기 교재 로더 — 학생/관리자 공용
import { base44 } from "@/api/base44Client";
import { parseHeyzineUrl } from "@/lib/heyzineValidator";

const toArray = (res) => (Array.isArray(res) ? res : res?.items || []);

// 학생용 — 공개된 공식 교재만 (정렬순서 오름차순)
export async function loadPublicListeningTextbooks() {
  const res = await base44.entities.ListeningTextbook.filter(
    { is_public: true },
    { sort: "sort_order", limit: 100 }
  );
  return toArray(res).filter((t) => t.is_public !== false);
}

// 관리자용 — 공개/비공개 전체
export async function loadAllListeningTextbooks() {
  return toArray(await base44.entities.ListeningTextbook.list("sort_order", 100));
}

export async function loadListeningTextbook(id) {
  return await base44.entities.ListeningTextbook.get(id);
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