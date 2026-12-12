// src/lib/webzineListening/pageNumbers.js
// 일반 교재 듣기 — 페이지 번호 보존 (재번호 부여 금지)
// 규칙
//  - [PAGE 3] 처럼 입력한 실제 교재 페이지 번호를 그대로 저장한다 (1..N 재부여 금지).
//  - 문장이 없는 페이지는 저장에서 제외하되, 남은 페이지 번호는 바꾸지 않는다.
//  - CSV는 패턴번호의 숫자를 페이지 번호로 사용한다 (숫자가 없으면 입력 순서).
//  - 이미 저장된 데이터의 번호를 다시 매기지 않는다 (자동 마이그레이션 없음).
//  - 이 모듈은 일반 교재(Webzine) 전용입니다. 기존 듣고 따라 말하기 경로는 사용하지 않습니다.

// CSV 페이지 목록 → 실제 페이지 번호 유지
export function csvPageNumbers(pages) {
  return (pages || [])
    .map((page, index) => {
      const digits = String(page.pattern_id || "").replace(/[^0-9]/g, "");
      const number = digits ? Number(digits) : NaN;
      return {
        ...page,
        page_number: Number.isInteger(number) && number > 0 ? number : index + 1,
      };
    })
    .sort((a, b) => a.page_number - b.page_number);
}

// 저장 직전 정리 — 번호 유지 · 빈 페이지/문장 제외 · 번호 오름차순
// 반환: { pages, duplicateNumbers }
export function assemblePagesForSave(pages) {
  const normalized = (pages || [])
    .map((page) => {
      const pageNumber = Number(page.page_number);
      return {
        page_number: pageNumber,
        pattern_id: page.pattern_id || "",
        title:
          String(page.title || "").trim() ||
          (Number.isInteger(pageNumber) && pageNumber > 0 ? `PAGE ${pageNumber}` : ""),
        description: page.description || "",
        sentences: (page.sentences || [])
          .filter((sentence) => String(sentence.english_text || "").trim())
          .map((sentence, index) => ({
            order: index + 1,
            english_text: String(sentence.english_text).trim(),
            korean_meaning: sentence.korean_meaning || "",
          })),
      };
    })
    .filter(
      (page) =>
        Number.isInteger(page.page_number) && page.page_number > 0 && page.sentences.length > 0
    )
    .sort((a, b) => a.page_number - b.page_number);

  const seen = new Set();
  const duplicates = new Set();
  normalized.forEach((page) => {
    if (seen.has(page.page_number)) duplicates.add(page.page_number);
    seen.add(page.page_number);
  });

  return { pages: normalized, duplicateNumbers: [...duplicates].sort((a, b) => a - b) };
}