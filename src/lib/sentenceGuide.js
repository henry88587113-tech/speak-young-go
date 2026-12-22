/**
 * sentenceGuide.js — 🧱 영고 문장 만들기 웹진 (한국 초·중학생용 영어 3칸 문장 만들기!)
 *
 *   [누가: I / You / He / She / We] + [동사: eat/eats · go/goes · drink/drinks · study/studies] + [무엇을·어디에: an apple / rice / to school / English]
 *
 *  · 가장 많이 틀리는 규칙: He / She → 동사에 -s / -es / -ies 를 자동으로 붙인다.
 *      eat → eats (+s) · go → goes (+es) · study → studies (y → ies)
 *  · 모든 문장은 "탭해서 조합" — 큰 버튼 3칸을 누르면 완성 문장 + 한국어 뜻이 나온다.
 *  · 시제 카드 3장: 어제(Yesterday ⏪) · 지금(Now ▶️) · 내일(Tomorrow ⏩)
 *      He ate an apple / He eats an apple / He will eat an apple
 *
 *  이 파일은 순수 데이터·함수만 둔다(브라우저·node 테스트 공용).
 */

/** 영고학원 3D 영어 방탈출 — 🎬 동사 액션 챌린지 (#/verbs) 실제 경로 */
export const YOUNGGO_3D_VERBS_URL =
  "https://henry88587113-tech.github.io/younggo-3d-escape/#/verbs";

/** 영고학원 3D 영어 방탈출 홈 */
export const YOUNGGO_3D_URL = "https://henry88587113-tech.github.io/younggo-3d-escape/";

/* ───────────── [누가] — 주어 ───────────── */

export const SUBJECTS = [
  { id: "i", en: "I", emoji: "🙋", ko: "나는", third: false },
  { id: "you", en: "You", emoji: "👉", ko: "너는", third: false },
  { id: "he", en: "He", emoji: "👦", ko: "그는", third: true },
  { id: "she", en: "She", emoji: "👧", ko: "그녀는", third: true },
  { id: "we", en: "We", emoji: "👨‍👩‍👧", ko: "우리는", third: false },
];

/* ───────────── [무엇을 · 어디에] — 목적어 · 장소 ───────────── */

export const MIDDLES = [
  { id: "apple", en: "an apple", ko: "사과를", emoji: "🍎", tone: "amber", verbs: ["eat"] },
  { id: "rice", en: "rice", ko: "밥을", emoji: "🍚", tone: "amber", verbs: ["eat"] },
  { id: "bread", en: "bread", ko: "빵을", emoji: "🍞", tone: "amber", verbs: ["eat"] },
  { id: "water", en: "water", ko: "물을", emoji: "💧", tone: "amber", verbs: ["drink"] },
  { id: "milk", en: "milk", ko: "우유를", emoji: "🥛", tone: "amber", verbs: ["drink"] },
  { id: "juice", en: "juice", ko: "주스를", emoji: "🧃", tone: "amber", verbs: ["drink"] },
  { id: "english", en: "English", ko: "영어를", emoji: "🔤", tone: "amber", verbs: ["study"] },
  { id: "math", en: "math", ko: "수학을", emoji: "➗", tone: "amber", verbs: ["study"] },
  { id: "school", en: "to school", ko: "학교에", emoji: "🏫", tone: "emerald", verbs: ["go"] },
  { id: "home", en: "home", ko: "집에", emoji: "🏠", tone: "emerald", verbs: ["go"] },
  { id: "park", en: "to the park", ko: "공원에", emoji: "🌳", tone: "emerald", verbs: ["go"] },
];

/* ───────────── [동사] — He/She 3인칭 단수 자동 변화 ───────────── */

export const VERBS = {
  eat: {
    id: "eat",
    base: "eat",
    third: "eats",
    past: "ate",
    emoji: "😋",
    rule: "s",
    ruleLabel: "+s",
    ko: { base: "먹어요", past: "먹었어요", future: "먹을 거예요" },
  },
  drink: {
    id: "drink",
    base: "drink",
    third: "drinks",
    past: "drank",
    emoji: "🥤",
    rule: "s",
    ruleLabel: "+s",
    ko: { base: "마셔요", past: "마셨어요", future: "마실 거예요" },
  },
  go: {
    id: "go",
    base: "go",
    third: "goes",
    past: "went",
    emoji: "🚶",
    rule: "es",
    ruleLabel: "+es",
    ko: { base: "가요", past: "갔어요", future: "갈 거예요" },
  },
  study: {
    id: "study",
    base: "study",
    third: "studies",
    past: "studied",
    emoji: "📖",
    rule: "ies",
    ruleLabel: "y → ies",
    ko: { base: "공부해요", past: "공부했어요", future: "공부할 거예요" },
  },
};

export const VERB_ORDER = ["eat", "drink", "go", "study"];

/* ───────────── 색깔 규칙 카드 3장 (가장 많이 틀리는 규칙) ───────────── */

export const RULE_CARDS = [
  { id: "s", verbId: "eat", otherVerbId: "drink", tone: "sky", ruleLabel: "+s", exampleKo: "먹어요" },
  { id: "es", verbId: "go", otherVerbId: "go", tone: "amber", ruleLabel: "+es", exampleKo: "가요" },
  { id: "ies", verbId: "study", otherVerbId: "study", tone: "violet", ruleLabel: "y → ies", exampleKo: "공부해요" },
];

/* ───────────── 헬퍼 ───────────── */

export function getSubject(id) {
  return SUBJECTS.find((s) => s.id === id) || SUBJECTS[2]; // 기본 He
}

export function getMiddle(id) {
  return MIDDLES.find((m) => m.id === id) || MIDDLES[0];
}

export function getVerb(id) {
  return VERBS[id] || VERBS.eat;
}

/** He / She 인지 (3인칭 단수) */
export function isThirdPerson(subjectId) {
  return !!getSubject(subjectId).third;
}

/** 중간 칸(무엇을·어디에)에 어울리는 동사 id 목록 */
export function verbsForMiddle(middleId) {
  const mid = MIDDLES.find((m) => m.id === middleId);
  return mid ? mid.verbs.filter((v) => !!VERBS[v]) : [];
}

/** 동사에 어울리는 중간 칸(무엇을·어디에) 목록 */
export function middlesForVerb(verbId) {
  return MIDDLES.filter((m) => m.verbs.includes(verbId));
}

/** 지금 주어에 맞는 동사 형태 — He/She 면 -s / -es / -ies 자동 변화! */
export function conjugateVerb(verbId, subjectId) {
  const v = getVerb(verbId);
  return isThirdPerson(subjectId) ? v.third : v.base;
}

/** 시제(어제·지금·내일)에 맞는 동사구 */
export function tenseVerb(verbId, subjectId, tense = "present") {
  const v = getVerb(verbId);
  if (tense === "past") return v.past;
  if (tense === "future") return `will ${v.base}`;
  return conjugateVerb(verbId, subjectId);
}

/**
 * 세 칸(누가 · 동사 · 무엇을/어디에) + 시제를 골라 완성 문장을 만든다.
 *  · 선택한 동사와 맞지 않는 중간 칸이면 그 동사에 어울리는 첫 칸으로 바꾼다.
 *  · changes: He/She + 현재형일 때 자동으로 바뀐 동사(예: go → goes, +es)를 알려 준다.
 */
export function buildSentence({
  subjectId = "he",
  verbId = "eat",
  middleId = "apple",
  tense = "present",
} = {}) {
  const subject = getSubject(subjectId);
  let verb = getVerb(verbId);
  if (!VERBS[verbId]) verb = VERBS[VERB_ORDER[0]];

  const allowedMiddles = middlesForVerb(verb.id);
  let middle = MIDDLES.find((m) => m.id === middleId && allowedMiddles.includes(m));
  if (!middle) middle = allowedMiddles[0] || MIDDLES[0];

  const verbForm = tenseVerb(verb.id, subject.id, tense);
  const en = `${subject.en} ${verbForm} ${middle.en}`.replace(/\s+/g, " ").trim();
  const verbKo = verb.ko[tense] || verb.ko.base;
  const ko = `${subject.ko} ${middle.ko} ${verbKo}`.replace(/\s+/g, " ").trim();

  const changes =
    tense === "present" && subject.third && verb.third !== verb.base
      ? { from: verb.base, to: verb.third, rule: verb.rule, ruleLabel: verb.ruleLabel }
      : null;

  return {
    subject,
    verb,
    verbId: verb.id,
    middle,
    middleId: middle.id,
    tense,
    verbForm,
    en: `${en}.`,
    enRaw: en,
    ko: `${ko}.`,
    koRaw: ko,
    changes,
  };
}

/** 시제 카드 3장 — 어제 ⏪ · 지금 ▶️ · 내일 ⏩ */
export const TENSES = [
  { id: "past", emoji: "⏪", labelKey: "sg.tensePast", noteKey: "sg.tensePastNote" },
  { id: "present", emoji: "▶️", labelKey: "sg.tenseNow", noteKey: "sg.tenseNowNote" },
  { id: "future", emoji: "⏩", labelKey: "sg.tenseFuture", noteKey: "sg.tenseFutureNote" },
];

/** 규칙 카드에서 주어를 바꿔 볼 때 쓰는 문장 (예: I eat / He eats) */
export function buildRuleExample(verbId, subjectId) {
  const verb = getVerb(verbId);
  const subject = getSubject(subjectId);
  const form = conjugateVerb(verb.id, subject.id);
  return {
    subject,
    verb,
    form,
    text: `${subject.en} ${form}`,
    changed: subject.third && form !== verb.base,
  };
}
