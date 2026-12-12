// 영어 학습 문장 정제 — YG-F1C: 1행 1문장 구조 + 가짜 영어 reject 강화
// ERROR1 꼬리 잡문 / ERROR5 한글 / ERROR6 문제번호 제거 + 숫자·기호 비율 reject + when 정규화
// 입력: RAW OCR 텍스트 / 출력: 정제된 영어 문장 배열

const HANGUL_RE = /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uD7B0-\uD7FF]/;
const HANGUL_G = /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uD7B0-\uD7FF]/g;

// 선행 OCR 노이즈: D) A) ) ( @ # | 1. 01. (1) ① ⑴ 등 — 반복 제거
const LEADING_NOISE_RE = /^\s*(?:[A-Za-z]\)|\(\d{1,2}\)|\d{1,2}[.)]|[①②③④⑤⑥⑦⑧⑨⑩]|[⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽]|[()@#|])\s*[:.]?\s*/;

// "whenIeat" → "when I eat" (보수적 복원: when I <단어> 패턴만)
const WHENI_MERGE_RE = /^whenI([a-z]+)$/i;

const countHangul = (s) => (s.match(HANGUL_G) || []).length;
const countAlpha = (s) => (s.match(/[a-zA-Z]/g) || []).length;
const countDigits = (s) => (s.match(/[0-9]/g) || []).length;

// YG-F1C-7: "when" safe normalization — "when" 앞쪽 짧은 OCR 쓰레기 제거
// "7B When I eat..." → "When I eat..."
// "> When I exercise..." → "When I exercise..."
// "D When I cook..." → "When I cook..."
// 단: "when" 뒤 실제 문장은 임의 수정 금지. "I eat when..." 같은 정상 문장은 보존.
function normalizeWhenPrefix(s) {
  const whenIdx = s.search(/\bwhen\b/i);
  if (whenIdx <= 0) return s;
  const prefix = s.slice(0, whenIdx).trim();
  // prefix가 짧은 OCR 쓰레기인지 판정 (숫자·기호 포함 또는 단일 대문자)
  const isShortGarbage =
    prefix.length <= 8 &&
    (prefix.length === 0 ||
      /\d/.test(prefix) ||
      /[^a-zA-Z\s]/.test(prefix) ||
      /^[A-Z]$/i.test(prefix));
  if (isShortGarbage) {
    return s.slice(whenIdx).trim();
  }
  return s;
}

// YG-F1C-6: 영어 문장 품질 점수 — 높을수록 신뢰. -1 = reject.
// 정상 후보 우선: 알파벳 비율 높음, 숫자/기호 비율 낮음, 영어 단어 구조 정상.
// 강력 reject: 숫자 다수 섞임, %/&/@ 과다, 알파벳<숫자/기호, 숫자+영문 무작위 조합.
export function scoreSentence(s) {
  if (!s) return -1;
  const alpha = countAlpha(s);
  const digits = countDigits(s);
  const specials = (s.match(/[^a-zA-Z0-9\s.,'?!:;()\-"]/g) || []).length;
  const words = s.split(/\s+/).filter((w) => /[a-zA-Z]/.test(w));
  const cleanWords = words.filter((w) => /^[a-zA-Z]{2,}$/.test(w));

  // 숫자 비율 — "Le 288 If 2%42 SO18." reject
  if (digits > 0 && alpha + digits > 0 && digits / (alpha + digits) > 0.15) return -1;
  // clean 영어 단어(2글자 이상) 최소 2개 — "ZE& uj" reject
  if (cleanWords.length < 2) return -1;
  // 특수문자 비율 — "g29smy oO" 등 reject
  if (alpha > 0 && specials / alpha > 0.20) return -1;

  let score = alpha + cleanWords.length * 5;
  if (/^when\s/i.test(s)) score += 10; // 현재 자료 패턴 보너스
  if (/[.?!]$/.test(s)) score += 5; // 완결된 문장 보너스
  return score;
}

// 한 줄(또는 부분 문장)을 정제. 유효하지 않으면 null 반환.
// YG-F1A: "=" 번역 폐기 · 선행 노이즈 제거 · "|"→I · "whenIeat"→"when I eat" 복원
// YG-F1C: when 정규화 · 숫자 비율 reject · clean 단어 수 · 특수문자 비율 강화
export function cleanLine(raw) {
  if (!raw) return null;
  let s = String(raw).trim();
  if (!s) return null;

  // 1. "=" 형식 — 왼쪽 영어만 사용, = 및 오른쪽 전체(번역 영역) 무조건 폐기
  const eqIdx = s.indexOf("=");
  if (eqIdx >= 0) {
    s = s.slice(0, eqIdx).trim();
    if (!s) return null;
  }

  // 2. 선행 OCR 노이즈 반복 제거 (D) ) ( @ # | 번호 등)
  let prev;
  do {
    prev = s;
    s = s.replace(LEADING_NOISE_RE, "").trim();
  } while (s !== prev);
  if (!s) return null;

  // 2.5. YG-F1C-7: "when" safe normalization — 앞쪽 짧은 OCR 쓰레기 제거
  s = normalizeWhenPrefix(s);
  if (!s) return null;

  // 3. 영어 알파벳이 없으면 폐기
  const alpha = countAlpha(s);
  if (alpha === 0) return null;

  // 3.5. YG-F1C-6: 숫자 비율 — "Le 288 If 2%42 SO18." reject
  const digits = countDigits(s);
  if (digits > 0 && alpha + digits > 0 && digits / (alpha + digits) > 0.15) return null;

  // 4. 한글이 영어보다 많으면(한글 중심 줄) 폐기 — 번역줄/미션/설명 배제
  const hangul = countHangul(s);
  if (hangul > alpha * 0.8) return null;

  // 5. 영어+한글 혼합 줄이면 한글 시작점 앞까지 영어 부분만 사용
  const koreanIdx = s.search(HANGUL_RE);
  if (koreanIdx > 0) {
    s = s.slice(0, koreanIdx).trim();
  } else if (koreanIdx === 0) {
    return null; // 한글로 시작하면 영어 문장 아님
  }
  if (!s) return null;

  // 6. 독립 "|" 토큰 → "I" (OCR이 I를 |로 읽은 경우)
  s = s.replace(/(^|\s)\|(\s|$)/g, "$1I$2").trim();
  if (!s) return null;

  // 7. 문장 종료부 이후 꼬리 잡문 제거 (. ? ! 이후의 숫자/기호/한글조각)
  const termMatch = s.match(/^(.*?[.?!])\s*[^a-zA-Z]*$/);
  if (termMatch) {
    s = termMatch[1];
  } else {
    // 종료부 없으면 끝의 비영어 노이즈/숫자/기호 제거
    s = s.replace(/[^a-zA-Z0-9)\]}'"\s]+$/, "").trim();
    s = s.replace(/\s+[\d\s@#%&*=+|<>~^]+$/, "").trim();
  }
  if (!s) return null;

  // 8. "whenIeat" → "when I eat" 보수적 복원 (확실한 when I <단어> 패턴만)
  const whenMerged = s.match(WHENI_MERGE_RE);
  if (whenMerged) {
    s = "when I " + whenMerged[1];
  }

  // 9. 영어 토큰(알파벳 포함)이 최소 3개 이상 — "I" 같은 1글자 단어도 포함
  const words = s.split(/\s+/).filter((w) => /[a-zA-Z]/.test(w));
  if (words.length < 3) return null;

  // 9.5. YG-F1C-6: clean 영어 단어(2글자 이상 알파벳만) 최소 2개 — "ZE& uj" reject
  const cleanWords = words.filter((w) => /^[a-zA-Z]{2,}$/.test(w));
  if (cleanWords.length < 2) return null;

  // 10. 특수문자 비율이 너무 높으면 폐기 (YG-F1C: 0.25 → 0.20 강화)
  const letters = countAlpha(s);
  const specials = (s.match(/[^a-zA-Z0-9\s.,'?!:;()\-"]/g) || []).length;
  if (letters > 0 && specials / letters > 0.20) return null;

  // 11. 최소 길이
  if (s.length < 8) return null;

  return s;
}

// RAW OCR 전체 텍스트 → 정제된 영어 문장 배열(중복 제거, 순서 유지)
export function cleanSentences(rawText) {
  if (!rawText) return [];
  const lines = String(rawText).split(/\r?\n/);
  const results = [];
  const seen = new Set();
  for (const line of lines) {
    // 한 줄 안에 여러 문장이 이어붙어 있을 수 있어 종료부 기준 분할
    const subs = line.split(/(?<=[.?!])\s+/);
    for (const sub of subs) {
      const cleaned = cleanLine(sub);
      if (cleaned) {
        const key = cleaned.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          results.push(cleaned);
        }
      }
    }
  }
  return results;
}