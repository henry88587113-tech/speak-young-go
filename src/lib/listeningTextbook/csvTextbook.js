// 공식 듣고 따라 말하기 교재 — CSV 파서/검증/페이지 그룹화
// 실제 CSV 형식 그대로 지원: 패턴번호, 패턴명, 문장번호, 영어문장, 한국어뜻(선택) 또는 영어뜻(선택)
// 번역 컬럼은 둘 중 하나만 있어도 되고, 둘 다 없으면 원문만 저장됩니다(하위 호환).
// 패턴번호 그룹 → 페이지, 패턴번호 오름차순 / 문장번호 오름차순
import { parseCsvToObjects } from "@/lib/csvGameFormats";

export const REQUIRED_COLUMNS = ["패턴번호", "패턴명", "문장번호", "영어문장"];
export const OPTIONAL_COLUMNS = ["한국어뜻", "영어뜻"];

// 패턴번호 정렬 — 숫자부 우선, 없으면 문자열 비교
const patternSort = (a, b) => {
  const na = Number(String(a).replace(/\D/g, ""));
  const nb = Number(String(b).replace(/\D/g, ""));
  if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
  return String(a).localeCompare(String(b));
};

const toInt = (value) => {
  const raw = String(value ?? "").trim();
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isInteger(n) ? n : null;
};

/**
 * CSV 텍스트 → 페이지 미리보기.
 * 저장하지 않고 결과만 반환합니다.
 * @returns {{ headers: string[], pages: Array, errors: Array<{row:number,message:string}>, stats: {rowCount:number,pageCount:number,sentenceCount:number} }}
 */
export function parseTextbookCsv(text) {
  const { headers, objects } = parseCsvToObjects(text || "");
  const errors = [];

  if (!headers.length) {
    errors.push({ row: 0, message: "CSV 헤더를 찾을 수 없습니다." });
    return { headers, pages: [], errors, stats: { rowCount: 0, pageCount: 0, sentenceCount: 0 } };
  }

  const missing = REQUIRED_COLUMNS.filter((col) => !headers.includes(col));
  if (missing.length) {
    errors.push({ row: 0, message: `필수 컬럼 누락: ${missing.join(", ")}` });
    return { headers, pages: [], errors, stats: { rowCount: objects.length, pageCount: 0, sentenceCount: 0 } };
  }

  const groups = new Map(); // pattern_id -> { patternId, title, sentences[] }
  const ordersByPattern = new Map(); // pattern_id -> Set(order)

  for (const row of objects) {
    const rowNo = row._rowIndex;
    const patternId = String(row["패턴번호"] ?? "").trim();
    const patternName = String(row["패턴명"] ?? "").trim();
    const orderRaw = String(row["문장번호"] ?? "").trim();
    const english = String(row["영어문장"] ?? "").trim();
    // 번역: 영고 교재는 한국어뜻, 말문클릭 교재는 영어뜻 컬럼을 사용 (둘 다 없으면 빈 값)
    const korean = String(row["한국어뜻"] ?? "").trim();
    const englishMeaning = String(row["영어뜻"] ?? "").trim();
    const meaning = korean || englishMeaning;

    if (!patternId) {
      errors.push({ row: rowNo, message: "패턴번호가 비어 있습니다." });
      continue;
    }
    if (!patternName) {
      errors.push({ row: rowNo, message: "패턴명이 비어 있습니다." });
      continue;
    }
    const order = toInt(orderRaw);
    if (order === null || order < 1) {
      errors.push({ row: rowNo, message: `문장번호가 올바르지 않습니다: "${orderRaw}"` });
      continue;
    }
    if (!english) {
      errors.push({ row: rowNo, message: "영어문장이 비어 있습니다." });
      continue;
    }

    const orders = ordersByPattern.get(patternId) || new Set();
    if (orders.has(order)) {
      errors.push({ row: rowNo, message: `패턴 ${patternId} 안에 문장번호 ${order} 중복` });
      continue;
    }
    orders.add(order);
    ordersByPattern.set(patternId, orders);

    if (!groups.has(patternId)) groups.set(patternId, { patternId, title: patternName, sentences: [] });
    groups.get(patternId).sentences.push({ order, english_text: english, korean_meaning: meaning });
  }

  const pages = [...groups.values()]
    .sort((a, b) => patternSort(a.patternId, b.patternId))
    .map((group, index) => ({
      page_number: index + 1,
      pattern_id: group.patternId,
      title: group.title,
      sentences: [...group.sentences].sort((a, b) => a.order - b.order),
    }));

  const sentenceCount = pages.reduce((sum, page) => sum + page.sentences.length, 0);

  return {
    headers,
    pages,
    errors,
    stats: { rowCount: objects.length, pageCount: pages.length, sentenceCount },
  };
}