/**
 * koreanQuizPrompt.js — 한국어 퀴즈 문장 다듬기 (2026-12-24 테스터 제보 #4)
 *
 *  · 구버전(Base44) 교재 문제에 `과거형을(를) 고르세요` 처럼 두 조사가 함께 적힌 표기가 남아 있었다.
 *    → 앞 글자의 받침을 보고 `을` / `를` 하나만 고른다. (`이(가)` · `은(는)` · `와(과)` 도 같은 규칙)
 *  · 시간제한 퀴즈 문제는 `delete — 과거형을(를) 고르세요` 처럼 핵심 단어와 지시문이 한 덩어리였다.
 *    → `splitQuizPrompt` 로 { head: 'delete', instruction: '과거형을 고르세요' } 로 나누어
 *      화면에서 단어는 크게, 지시문은 한 단계 작게 따로 보여 줄 수 있게 한다.
 */

/** 받침이 있는지 — 마지막 한글 음절의 종성(받침) 유무 */
export function hasFinalConsonant(word) {
  const s = String(word || '');
  for (let i = s.length - 1; i >= 0; i -= 1) {
    const code = s.charCodeAt(i);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
    // 괄호·따옴표·문장부호·공백은 건너뛰고 그 앞의 한글 음절을 본다: "현재형(동사원형)을(를)" → '형'
    if (/[\s)\]}"'’”]/.test(s[i])) continue;
    return null; // 한글이 아닌 글자(영문·숫자 등)를 만나면 판별할 수 없다
  }
  return null;
}

/**
 * 한글 음절 뒤에 붙는 조사 쌍 — 받침이 있으면 `withFinal`, 없으면 `withoutFinal`.
 * `와(과)` 만 순서가 달라 withFinal='과', withoutFinal='와' 로 적는다.
 */
const PARTICLE_PAIRS = [
  { re: /을\(를\)/g, withFinal: '을', withoutFinal: '를' },
  { re: /이\(가\)/g, withFinal: '이', withoutFinal: '가' },
  { re: /은\(는\)/g, withFinal: '은', withoutFinal: '는' },
  { re: /와\(과\)/g, withFinal: '과', withoutFinal: '와' },
  { re: /과\(와\)/g, withFinal: '과', withoutFinal: '와' },
];

/** "현재형(동사원형)을(를)" 처럼 두 조사가 함께 적힌 표기를 받침에 맞는 하나로 바꾼다. */
export function applyKoreanParticles(text) {
  let out = String(text ?? '');
  for (const pair of PARTICLE_PAIRS) {
    out = out.replace(pair.re, (match, offset, whole) => {
      const before = whole.slice(0, offset);
      const final = hasFinalConsonant(before);
      if (final === null) return match; // 판별 불가(영문·숫자)면 함부로 고르지 않고 그대로 둔다
      return final ? pair.withFinal : pair.withoutFinal;
    });
  }
  return out;
}

/**
 * 시간제한 퀴즈 문제 문자열을 핵심 단어(head)와 한국어 지시문(instruction)으로 나눈다.
 *   "delete — 과거형을(를) 고르세요" → { head: 'delete', instruction: '과거형을 고르세요', headIsEnglish: true, full: 'delete — 과거형을 고르세요' }
 *   "읽다 — 현재형(동사원형)을(를) 고르세요" → { head: '읽다', instruction: '현재형(동사원형)을 고르세요', headIsEnglish: false, ... }
 * 대시(—)가 없는 보통 문제("사과")는 null — 화면은 예전처럼 통째로 큰 글씨로 보여 준다.
 */
export function splitQuizPrompt(question) {
  const raw = String(question ?? '').trim();
  if (!raw) return null;
  const full = applyKoreanParticles(raw);
  const m = full.match(/^(.+?)\s*[—–]\s*(.+)$/);
  if (!m) return null;
  const head = m[1].trim();
  const instruction = m[2].trim();
  if (!head || !instruction) return null;
  const headIsEnglish = !/[가-힣]/.test(head) && /[A-Za-z]/.test(head);
  return { head, instruction, headIsEnglish, full };
}
