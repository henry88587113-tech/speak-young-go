// src/lib/webzineListening/pageTextParser.js
// 일반 교재 듣기 — [PAGE n] 직접 입력 파서 (기존 듣고 따라 말하기 CSV 파서와 별개 모듈)
// 규칙
//  - [PAGE 1] / PAGE 1 / [페이지 1] 표시로 페이지를 구분합니다. 표시 뒤 텍스트는 페이지 제목이 됩니다.
//  - 페이지 안의 한 줄이 한 문장입니다. "1." "1)" "-" 같은 번호·기호는 제거합니다.
//  - "문장 = 뜻" 형태는 영어권 문자와 한국어가 모두 있을 때만 뜻으로 분리합니다.
//  - "#" 으로 시작하는 줄은 주석으로 무시합니다.

const MARKER_RE = /^\[?\s*(?:PAGE|페이지)\s*(\d+)\s*\]?\s*(.*)$/i;

export const PAGE_TEXT_SAMPLE = `[PAGE 1] 인사 표현
1. Hello, how are you? = 안녕하세요, 잘 지내세요?
2. I'm fine, thank you. = 잘 지내요, 고마워요.

[PAGE 2] 자기소개
1. My name is Mina. = 제 이름은 미나예요.
2. Nice to meet you. = 만나서 반가워요.`;

const stripSentencePrefix = (line) =>
  String(line || "")
    .replace(/^[-•*·]\s*/, "")
    .replace(/^\s*\d+\s*[.)\-:]\s*/, "")
    .trim();

// 한 줄 → { text, korean }
export function parseSentenceLine(line) {
  let text = stripSentencePrefix(line);
  let korean = "";
  const eq = text.indexOf("=");
  if (eq > 0) {
    const left = text.slice(0, eq).trim();
    const right = text.slice(eq + 1).trim();
    if (/[A-Za-z]/.test(left) && /[가-힣]/.test(right)) {
      text = left;
      korean = right;
    }
  }
  return { text, korean };
}

/**
 * 직접 입력 텍스트 → 페이지 목록
 * 저장하지 않고 미리보기만 반환합니다.
 * @returns {{ pages: Array, errors: Array<{row:number,message:string}>, stats: {pageCount:number, sentenceCount:number} }}
 */
export function parsePageText(input) {
  const lines = String(input || "").split(/\r?\n/);
  const pages = [];
  const errors = [];
  const seen = new Set();
  let current = null;

  lines.forEach((raw, idx) => {
    const row = idx + 1;
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;

    const marker = line.match(MARKER_RE);
    if (marker) {
      const num = Number(marker[1]);
      if (seen.has(num)) {
        errors.push({ row, message: `PAGE ${num} 번호가 중복되었습니다.` });
        current = null;
        return;
      }
      seen.add(num);
      const title = (marker[2] || "").trim();
      current = {
        page_number: num,
        pattern_id: "",
        title: title || `PAGE ${num}`,
        description: "",
        sentences: [],
      };
      pages.push(current);
      return;
    }

    if (!current) {
      errors.push({ row, message: `PAGE 표시 이전에 문장이 있습니다: "${line.slice(0, 30)}"` });
      return;
    }

    const parsed = parseSentenceLine(line);
    if (!parsed.text) return;
    current.sentences.push({
      order: current.sentences.length + 1,
      english_text: parsed.text,
      korean_meaning: parsed.korean,
    });
  });

  pages
    .filter((page) => page.sentences.length === 0)
    .forEach((page) => errors.push({ row: 0, message: `PAGE ${page.page_number}에 문장이 없습니다.` }));

  pages.sort((a, b) => a.page_number - b.page_number);
  const sentenceCount = pages.reduce((sum, page) => sum + page.sentences.length, 0);

  return { pages, errors, stats: { pageCount: pages.length, sentenceCount } };
}

/**
 * 저장된 페이지 → 직접 입력 형식 텍스트 (다시 편집할 때 사용)
 */
export function pagesToPageText(pages) {
  return (pages || [])
    .slice()
    .sort((a, b) => a.page_number - b.page_number)
    .map((page) => {
      const head = `[PAGE ${page.page_number}]${page.title ? ` ${page.title}` : ""}`;
      const body = (page.sentences || [])
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((sentence, idx) =>
          `${idx + 1}. ${sentence.english_text}${sentence.korean_meaning ? ` = ${sentence.korean_meaning}` : ""}`
        )
        .join("\n");
      return [head, body].filter(Boolean).join("\n");
    })
    .join("\n\n");
}