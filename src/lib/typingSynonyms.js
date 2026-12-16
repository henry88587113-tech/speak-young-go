// 타이핑 연습 — 뜻이 같거나 같은 뜻으로 자연스럽게 쓰이는 영어 단어(동의어) 허용 목록.
// 한국어 뜻 하나만 보고 입력하는 게임이라, 뜻이 맞는 다른 단어를 써도 정답으로 인정한다.
// (예: 목적 → purpose / goal / objective / aim, 어려운 → difficult / hard / tough / challenging)
// 2026-12-17 뮤즈 자동검수 FAIL 대응.

export const TYPING_SYNONYMS = {
  // 초급
  house: ["home"],
  store: ["shop"],
  phone: ["telephone"],
  smile: ["grin"],

  // 중급
  beautiful: ["pretty", "lovely", "gorgeous"],
  important: ["significant", "essential", "crucial"],
  different: ["distinct", "unlike"],
  possible: ["feasible"],
  difficult: ["hard", "tough", "challenging"],
  necessary: ["needed", "required", "essential"],
  education: ["schooling", "learning"],
  environment: ["surroundings"],
  situation: ["circumstance"],
  relationship: ["relation"],
  opportunity: ["chance"],
  creative: ["imaginative", "inventive"],
  confident: ["assured"],
  ability: ["capability", "skill", "competence"],
  advice: ["guidance", "counsel"],
  agreement: ["consent", "approval", "accord"],
  attention: ["focus", "concentration"],
  balance: ["equilibrium"],
  benefit: ["advantage", "profit", "gain"],
  condition: ["state", "status"],
  decision: ["choice"],
  health: ["wellness"],
  journey: ["trip", "travel", "voyage"],
  method: ["way", "approach", "technique"],
  progress: ["advancement", "development"],
  purpose: ["goal", "objective", "aim"],

  // 고급
  sophisticated: ["refined", "intricate"],
  comprehensive: ["thorough", "complete", "extensive"],
  consequence: ["result", "outcome", "effect"],
  perspective: ["viewpoint", "outlook", "standpoint"],
  controversy: ["dispute", "debate", "contention"],
  significant: ["important", "substantial", "considerable", "meaningful"],
  alternative: ["option", "substitute", "choice"],
  assumption: ["presumption", "supposition"],
  authority: ["power"],
  capability: ["ability", "capacity", "competence"],
  constraint: ["limitation", "restriction"],
  criterion: ["standard", "benchmark"],
  dimension: ["aspect"],
  emphasis: ["stress", "focus"],
  framework: ["structure", "scheme"],
  implication: ["consequence"],
  initiative: ["drive", "enterprise"],
  interpretation: ["explanation", "reading"],
  mechanism: ["device", "process"],
  priority: ["precedence", "preference"],
  proportion: ["ratio", "share"],
  strategy: ["plan", "approach", "tactic"],
};

export function normalizeTypingAnswer(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/g, "");
}

export function typingAcceptedAnswers(answer) {
  const base = normalizeTypingAnswer(answer);
  if (!base) return [];
  const list = [base];
  const synonyms = TYPING_SYNONYMS[base];
  if (Array.isArray(synonyms)) {
    for (const word of synonyms) {
      const normalized = normalizeTypingAnswer(word);
      if (normalized && !list.includes(normalized)) list.push(normalized);
    }
  }
  return list;
}

export function isTypingCorrect(input, answer) {
  const typed = normalizeTypingAnswer(input);
  if (!typed) return false;
  return typingAcceptedAnswers(answer).includes(typed);
}
