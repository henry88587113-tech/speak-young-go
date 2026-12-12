// src/lib/timedQuizOptionGenerator.js
// 신규 교재 문제 전용 보기 생성 함수 (독립 테스트용)
// 기존 TimedQuizGame.jsx의 운영 로직은 변경하지 않음.

/**
 * 시간제한 퀴즈 보기 생성 규칙:
 * - 현재형 문제: 현재형 보기 4개
 * - 과거형 문제: 과거형 보기 4개
 * - 미래형 문제: 미래형 보기 4개
 * - 정답은 정확히 1개
 * - 보기 4개는 중복되지 않아야 함
 * - 동일 기본형 동사의 다른 시제는 오답 후보에서 제외
 * - 한국어 뜻이 중복되는 동사는 질문이 모호하지 않도록 처리
 * - 적합한 오답 보기가 부족하면 해당 문제를 출제하지 않고 검사 오류로 보고
 * - 무작위 생성 중 무한 반복이나 시도 횟수 초과 방지
 */

// === 기본형 추출 ===

/**
 * 정답(영어)에서 기본형 동사를 추출한다.
 * - "will read" → "read"
 * - "read" → "read"
 * - "studied" → "study"
 * - "got dressed" → "get dressed"
 * - "put down" → "put down"
 */
export function extractBaseVerb(answer) {
  if (!answer) return "";
  const a = answer.trim().toLowerCase();
  // 미래형: "will + 동사원형"
  if (a.startsWith("will ")) {
    return a.substring(5).trim();
  }
  // 과거형 규칙 변환 (ed 제거)
  let base = a;
  // "ied" → "y" (study → studied)
  if (base.endsWith("ied") && base.length > 4) {
    base = base.slice(0, -3) + "y";
  }
  // 자음+ed (played → play, helped → help)
  else if (base.endsWith("ed") && base.length > 3) {
    const stem = base.slice(0, -2);
    // double consonant + ed (stopped → stop)
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2] &&
        !["a", "e", "i", "o", "u"].includes(stem[stem.length - 1])) {
      base = stem.slice(0, -1);
    } else {
      base = stem;
    }
  }
  return base;
}

/**
 * 질문에서 기본형 동사 또는 한국어 뜻을 추출한다.
 * - "write — 현재형..." → "write" (수정 전)
 * - "쓰다 — 현재형..." → "쓰다" (수정 후)
 * - "read — 과거형..." → "read"
 */
export function extractQuestionKey(question) {
  if (!question) return "";
  const m = question.match(/^(.+?)\s*—/);
  return m ? m[1].trim() : "";
}

/**
 * 질문에서 시제를 추출한다.
 * - "현재형" → "present"
 * - "과거형" → "past"
 * - "미래" → "future"
 */
export function extractTenseFromQuestion(question) {
  if (!question) return "none";
  const q = question;
  if (q.includes("과거형")) return "past";
  if (q.includes("미래")) return "future";
  if (q.includes("현재형") || q.includes("동사원형")) return "present";
  return "none";
}

// === 한국어 다의어/동의어 처리 ===

const POLYSEMY_KOREAN = new Set([
  "걸다", "달다", "말다", "바라다", "붙다", "치다", "뜨다", "들다", "타다", "걷다",
  "돌리다", "붙이다", "달리다", "맡다", "바치다", "살다", "서다", "쓰다",
]);

/**
 * 동일 한국어 뜻 충돌 검사
 * 두 항목의 질문 키(한국어 또는 영어 기본형)가 같으면 충돌.
 */
export function isKoreanConflict(keyA, keyB) {
  if (!keyA || !keyB) return false;
  return keyA === keyB;
}

/**
 * 다의어 여부 확인
 */
export function isPolysemy(key) {
  return POLYSEMY_KOREAN.has(key);
}

// === 보기 생성 ===

const MAX_ATTEMPTS = 50; // 무한 반복 방지

/**
 * 신규 보기 생성 함수
 *
 * @param {Object} target - 출제 대상 항목 { en, ko, tense, ... }
 * @param {Array} pool - 보기 후보 전체 풀 (같은 시제만 추출)
 * @returns {Object} { success, options, error }
 *   - success: true/false
 *   - options: 4개 보기 배열 (정답 1 + 오답 3)
 *   - error: 실패 사유 (success=false 시)
 */
export function generateSafeOptions(target, pool) {
  if (!target || !target.en) {
    return { success: false, options: [], error: "대상 항목 없음" };
  }

  const targetTense = target.tense || extractTenseFromQuestion(target.ko);
  const targetBase = extractBaseVerb(target.en);
  const targetKey = extractQuestionKey(target.ko);

  // 1. 같은 시제만 필터링
  let sameTensePool = pool.filter(item => {
    const itemTense = item.tense || extractTenseFromQuestion(item.ko);
    return itemTense === targetTense;
  });

  // 2. 정답 자신 제외
  let candidates = sameTensePool.filter(item => item.en !== target.en);

  // 3. 동일 기본형 동사 제외 (will read vs read vs reads 등)
  candidates = candidates.filter(item => {
    const itemBase = extractBaseVerb(item.en);
    return itemBase !== targetBase;
  });

  // 4. 동일 한국어 뜻 / 동일 질문 키 제외
  candidates = candidates.filter(item => {
    const itemKey = extractQuestionKey(item.ko);
    return !isKoreanConflict(itemKey, targetKey);
  });

  // 5. 후보가 3개 미만 → 출제 보류
  if (candidates.length < 3) {
    return {
      success: false,
      options: [],
      error: `오답 보기 부족 (시제: ${targetTense}, 후보: ${candidates.length}개, 필요: 3개)`,
      candidateCount: candidates.length,
    };
  }

  // 6. 무작위 선택 (무한 반복 방지)
  const shuffled = [...candidates];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  // 7. 중복 없는 3개 오답 선택
  const wrongOptions = [];
  const usedAnswers = new Set();
  const usedKeys = new Set();

  for (const item of shuffled) {
    if (wrongOptions.length >= 3) break;

    // 중복 정답 방지
    if (usedAnswers.has(item.en)) continue;

    // 동일 기본형 재확인
    const itemBase = extractBaseVerb(item.en);
    if (itemBase === targetBase) continue;

    // 동일 질문 키 재확인
    const itemKey = extractQuestionKey(item.ko);
    if (isKoreanConflict(itemKey, targetKey)) continue;

    // 보기 간 동일 기본형 충돌 방지
    const conflictWithExisting = wrongOptions.some(opt => {
      const optBase = extractBaseVerb(opt.en);
      return optBase === itemBase;
    });
    if (conflictWithExisting) continue;

    // 보기 간 동일 질문 키 충돌 방지
    const keyConflictWithExisting = wrongOptions.some(opt => {
      const optKey = extractQuestionKey(opt.ko);
      return isKoreanConflict(optKey, itemKey);
    });
    if (keyConflictWithExisting) continue;

    wrongOptions.push(item);
    usedAnswers.add(item.en);
    usedKeys.add(itemKey);
  }

  // 8. 오답 3개 확보 실패
  if (wrongOptions.length < 3) {
    return {
      success: false,
      options: [],
      error: `중복 없는 오답 3개 확보 실패 (확보: ${wrongOptions.length}개)`,
      candidateCount: candidates.length,
    };
  }

  // 9. 최종 보기 4개 조합 (정답 1 + 오답 3)
  const options = [target, ...wrongOptions];

  // 10. 최종 검증
  const optionAnswers = options.map(o => o.en);
  if (new Set(optionAnswers).size !== 4) {
    return { success: false, options: [], error: "최종 보기 중복 발생" };
  }

  const answerCount = options.filter(o => o.en === target.en).length;
  if (answerCount !== 1) {
    return { success: false, options: [], error: `정답 ${answerCount}회 포함 (1회 필요)` };
  }

  // 11. 보기 섞기
  const finalOptions = [...options];
  for (let i = finalOptions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [finalOptions[i], finalOptions[j]] = [finalOptions[j], finalOptions[i]];
  }

  return {
    success: true,
    options: finalOptions,
    error: null,
  };
}

// === 17개 정답 노출 수정안 ===

/**
 * 17개 정답 노출 문항의 안전한 수정안.
 * 원본 PDF의 한국어 뜻을 사용하되, 모호성이 해소되지 않으면 출제 보류.
 *
 * 각 항목:
 * - draft_id: 초안 ID
 * - original_question: 현재 질문
 * - answer: 정답 (변경 없음)
 * - tense: 시제
 * - proposed_question: 수정안 (빈 문자열이면 출제 보류)
 * - hold: true면 출제 보류 (모호성 미해소)
 * - reason: 보류 사유 또는 수정 근거
 */
export const ANSWER_EXPOSED_FIXES = [
  // === 4개 동일 철자 과거형 (CSV 대상 외) ===
  {
    draft_id: "6ad1f4032b6bd22a3675ac58",
    source_page: 4,
    original_question: "read — 과거형을(를) 고르세요",
    answer: "read",
    tense: "past",
    proposed_question: "읽다 — 과거형을(를) 고르세요",
    hold: false,
    reason: "원본 한국어 뜻 '읽다' 사용. read의 현재형=과거형 동일 철자이므로 질문에서 영어 제거.",
  },
  {
    draft_id: "6ad1f404252fee5272562740",
    source_page: 11,
    original_question: "cut — 과거형을(를) 고르세요",
    answer: "cut",
    tense: "past",
    proposed_question: "자르다 — 과거형을(를) 고르세요",
    hold: false,
    reason: "원본 한국어 뜻 '자르다' 사용. cut의 현재형=과거형 동일 철자이므로 질문에서 영어 제거.",
  },
  {
    draft_id: "6ad1f405a6be455af638699e",
    source_page: 24,
    original_question: "fit — 과거형을(를) 고르세요",
    answer: "fit",
    tense: "past",
    proposed_question: "맞다 — 과거형을(를) 고르세요",
    hold: false,
    reason: "원본 한국어 뜻 '맞다' 사용. fit의 현재형=과거형 동일 철자이므로 질문에서 영어 제거.",
  },
  {
    draft_id: "6ad1f40564f38d5ac37a0e7e",
    source_page: 30,
    original_question: "put down — 과거형을(를) 고르세요",
    answer: "put down",
    tense: "past",
    proposed_question: "내려놓다 — 과거형을(를) 고르세요",
    hold: false,
    reason: "원본 한국어 뜻 '내려놓다' 사용. put down의 현재형=과거형 동일 철자이므로 질문에서 영어 제거.",
  },

  // === 5개 다의어 (보류: 원본 교재 대조 필요) ===
  {
    draft_id: "6ad1f4032b6bd22a3675ac5a",
    source_page: 4,
    original_question: "write — 현재형(동사원형)을(를) 고르세요",
    answer: "write",
    tense: "present",
    proposed_question: "",
    hold: true,
    reason: "다의어 '쓰다': 글을 쓰다(write) vs 기록하다(record). 원본 교재에서 정확한 맥락 확인 전까지 출제 보류.",
  },
  {
    draft_id: "6ad1f4036ea6fe9e36f10409",
    source_page: 7,
    original_question: "run — 현재형(동사원형)을(를) 고르세요",
    answer: "run",
    tense: "present",
    proposed_question: "",
    hold: true,
    reason: "다의어 '달리다': 달리다(run) vs 운전하다(drive). 원본 교재에서 정확한 맥락 확인 전까지 출제 보류.",
  },
  {
    draft_id: "6ad1f4036ea6fe9e36f10406",
    source_page: 7,
    original_question: "walk — 현재형(동사원형)을(를) 고르세요",
    answer: "walk",
    tense: "present",
    proposed_question: "",
    hold: true,
    reason: "다의어 '걷다': 걷다(walk) vs 걷다(수확). 원본 교재에서 정확한 맥락 확인 전까지 출제 보류.",
  },
  {
    draft_id: "6ad1f4036ea6fe9e36f10403",
    source_page: 7,
    original_question: "stand — 현재형(동사원형)을(를) 고르세요",
    answer: "stand",
    tense: "present",
    proposed_question: "",
    hold: true,
    reason: "다의어 '서다': 서다(stand) vs 참다(endure). 원본 교재에서 정확한 맥락 확인 전까지 출제 보류.",
  },
  {
    draft_id: "6ad1f405a6be455af638697f",
    source_page: 22,
    original_question: "hang — 현재형(동사원형)을(를) 고르세요",
    answer: "hang",
    tense: "present",
    proposed_question: "",
    hold: true,
    reason: "다의어 '걸다': 걸다(hang) vs 전화하다(call). 원본 교재에서 정확한 맥락 확인 전까지 출제 보류.",
  },

  // === 8개 동의어 중복 (보류: 원본 교재 대조 필요) ===
  {
    draft_id: "6ad1f4032b6bd22a3675ac4e",
    source_page: 3,
    original_question: "brush — 현재형(동사원형)을(를) 고르세요",
    answer: "brush",
    tense: "present",
    proposed_question: "",
    hold: true,
    reason: "동의어 '닦다': brush(이를 닦다) vs wipe(물건을 닦다). 원본 교재에서 정확한 맥락 확인 전까지 출제 보류.",
  },
  {
    draft_id: "6ad1f4036ea6fe9e36f103e5",
    source_page: 5,
    original_question: "answer — 현재형(동사원형)을(를) 고르세요",
    answer: "answer",
    tense: "present",
    proposed_question: "",
    hold: true,
    reason: "동의어 '대답하다': answer(질문에 대답) vs reply(편지/이메일 대답). 원본 교재에서 정확한 맥락 확인 전까지 출제 보류.",
  },
  {
    draft_id: "6ad1f4036ea6fe9e36f1040f",
    source_page: 7,
    original_question: "arrive — 현재형(동사원형)을(를) 고르세요",
    answer: "arrive",
    tense: "present",
    proposed_question: "",
    hold: true,
    reason: "동의어 '도착하다': arrive(장소에 도착) vs reach(목적지에 도달). 원본 교재에서 정확한 맥락 확인 전까지 출제 보류.",
  },
  {
    draft_id: "6ad1f40491147b2304614cb9",
    source_page: 13,
    original_question: "wipe — 현재형(동사원형)을(를) 고르세요",
    answer: "wipe",
    tense: "present",
    proposed_question: "",
    hold: true,
    reason: "동의어 '닦다': wipe(물건을 닦다) vs brush(이를 닦다). 원본 교재에서 정확한 맥락 확인 전까지 출제 보류.",
  },
  {
    draft_id: "6ad1f405c0199f2a94d47014",
    source_page: 21,
    original_question: "explain — 현재형(동사원형)을(를) 고르세요",
    answer: "explain",
    tense: "present",
    proposed_question: "",
    hold: true,
    reason: "동의어 '설명하다': explain(상세히 설명) vs describe(묘사하다). 원본 교재에서 정확한 맥락 확인 전까지 출제 보류.",
  },
  {
    draft_id: "6ad1f40564f38d5ac37a0e8c",
    source_page: 31,
    original_question: "reply — 현재형(동사원형)을(를) 고르세요",
    answer: "reply",
    tense: "present",
    proposed_question: "",
    hold: true,
    reason: "동의어 '대답하다': reply(편지/이메일 대답) vs answer(질문에 대답). 원본 교재에서 정확한 맥락 확인 전까지 출제 보류.",
  },
  {
    draft_id: "6ad1f405badff7a17af3cdec",
    source_page: 35,
    original_question: "reach — 현재형(동사원형)을(를) 고르세요",
    answer: "reach",
    tense: "present",
    proposed_question: "",
    hold: true,
    reason: "동의어 '도착하다': reach(목적지에 도달) vs arrive(장소에 도착). 원본 교재에서 정확한 맥락 확인 전까지 출제 보류.",
  },
  {
    draft_id: "6ad1f406155911a0124a823f",
    source_page: 46,
    original_question: "describe — 현재형(동사원형)을(를) 고르세요",
    answer: "describe",
    tense: "present",
    proposed_question: "",
    hold: true,
    reason: "동의어 '설명하다': describe(묘사하다) vs explain(상세히 설명). 원본 교재에서 정확한 맥락 확인 전까지 출제 보류.",
  },
];

/**
 * 17개 수정안 요약
 */
export const FIX_SUMMARY = {
  total: 17,
  fixable: ANSWER_EXPOSED_FIXES.filter(f => !f.hold).length,
  hold: ANSWER_EXPOSED_FIXES.filter(f => f.hold).length,
  same_spelling_past: 4,
  polysemy: 5,
  synonym: 8,
};