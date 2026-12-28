/**
 * easyCorrection.js — 교정 카드용 '쉬운 이유' 도우미 (순수 함수 · 0원)
 *
 * 2026-12-28 주은 양 피드백
 *   "무슨 동사니 뭐니 어렵게 설명해서 이해가 안 되고 결국 어떻게 쓰라는 거지? …
 *    올바른 문장을 한 번 읊어 주는 게 공부에는 좋을 것 같아."
 *   → 교정 카드는 ① 내가 말한 것 ② 올바른 문장 1줄(크게) ③ 초등학생도 아는 쉬운 이유 1줄만 보여 준다.
 *   → 모델이 그래도 '동사원형·과거분사·조동사…' 같은 문법 용어를 써 보내면
 *     화면에 그대로 띄우지 않고 쉬운 기본 문장으로 바꾼다.
 */

/** 화면에 절대 나오면 안 되는 어려운 문법 용어 (초1·70대도 3초에 이해하는 말만 쓴다) */
export const GRAMMAR_JARGON = [
  '동사원형', '과거분사', '현재분사', '조동사', '현재완료', '과거완료', '전치사', '접속사',
  '주어', '목적어', '보어', '관사', '부정사', '동명사', '3인칭', '단수', '복수', '시제',
  '수동태', '능동태', '관계대명사', '불규칙', '문법', '품사', '불가산', '비교급', '최상급',
  '원급', '어순', '어미', '어간', '활용', '형용사', '부사', '대명사', '감탄사', '의문사',
  '감정 형용사', '장소 부사',
];

/** 어려운 용어가 이유 속에 남아 있을 때 대신 보여 줄 한 줄 */
export const EASY_REASON_FALLBACK = '이렇게 말하면 훨씬 자연스러워요!';

export function hasGrammarJargon(text) {
  const s = String(text || '');
  if (!s) return false;
  return GRAMMAR_JARGON.some((word) => s.includes(word));
}

/** 모델이 쓴 why/tip 에서 어려운 용어가 있으면 빈 문자열로 지운다 */
export function cleanEasyWhy(text) {
  const s = String(text || '').trim();
  if (!s) return '';
  return hasGrammarJargon(s) ? '' : s;
}

/**
 * 교정 카드의 '💡 쉬운 이유' 한 줄 — issues[0].why → tips[0] → 기본 문장 순서.
 * 어려운 문법 용어가 들어 있으면 건너뛰고 다음 후보를 쓴다.
 */
export function easyReasonOf(correction, fallback = EASY_REASON_FALLBACK) {
  const c = correction || {};
  const candidates = [
    ...(Array.isArray(c.issues) ? c.issues.map((i) => i?.why) : []),
    ...(Array.isArray(c.tips) ? c.tips : []),
  ].map((v) => String(v || '').trim()).filter(Boolean);
  const easy = candidates.find((line) => !hasGrammarJargon(line));
  return easy || fallback;
}

/** 학생 말풍선의 💡 팁(coachTip)은 쉬운 말일 때만 보여 준다 */
export function cleanEasyTip(text) {
  return cleanEasyWhy(text) || null;
}

/**
 * 프롬프트에 넣는 few-shot 교정 규칙 (영어 학습자용) — /api/tutor(fastTutor) 와 Gemini(tutorPrompt) 공용.
 * 주은 양 실제 예시 "i eat pan" → "I eat an apple." 그대로 포함.
 */
export const EASY_CORRECTION_RULES_EN = [
  '[CORRECTION CARD — the corrected sentence is the star]',
  '- Whenever something in the learner\'s sentence is off — grammar, spelling, word choice, OR a word that does not make sense with what they mean (e.g. "i eat pan") — set correction.has_issues=true, put ONE short, natural, complete English sentence the learner should say in correction.corrected, and put the reason in issues[0].why.',
  '- issues[0].why is the big "easy reason" the learner reads right under the corrected sentence. It must be ONE super-easy Korean sentence that a 7-year-old understands at once. Talk like you would to a young child.',
  '- NEVER use grammar words in issues[0].why or in tip_ko: no 동사원형, 과거분사, 조동사, 현재완료, 전치사, 주어, 목적어, 관사, 3인칭, 단수, 복수, 시제, 동명사, 부정사, 불규칙, 문법. (Say "어제 일이라 went로 말해요", not "과거형은 went".)',
  '- issues[0].from = the wrong part the learner said; issues[0].to = the fixed part inside the corrected sentence.',
  '- Catch BOTH grammar mistakes AND meanings that make no sense (like "i eat pan"): correct them to the natural sentence the learner most likely meant.',
  '- FEW-SHOT (copy this style exactly):',
  '  learner says: "i eat pan"',
  '  → reply_en: "Oh, you mean \'I eat an apple\'! Yum. What fruit do you like?"',
  '  → correction: {"has_issues": true, "corrected": "I eat an apple.", "issues": [{"from": "i eat pan", "to": "I eat an apple.", "why": "eat 뒤엔 먹을 수 있는 음식이 와요!"}], "tip_ko": "pan 말고 apple 처럼 먹을 수 있는 음식을 말해요."}',
  '  learner says: "I goed to the park"',
  '  → reply_en: "Oh, you went to the park! That sounds fun. What did you do there?"',
  '  → correction: {"has_issues": true, "corrected": "I went to the park.", "issues": [{"from": "goed", "to": "went", "why": "어제 일이라 went로 말해요."}], "tip_ko": ""}',
  '- If the sentence is already natural, do NOT invent a correction: has_issues=false, corrected="", issues=[], tip_ko="".',
].join('\n');
