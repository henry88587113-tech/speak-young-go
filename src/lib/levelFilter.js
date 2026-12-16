/**
 * levelFilter.js — 난이도(초급/중급/고급) 정합성 필터와 중복 출제 방지
 *
 * 문제: 초급 학습자에게 간접의문문·현재완료·가정법 같은 고급 문법 문제가 나왔다.
 *      (GameContent 의 level 표기가 실제 문장 난이도와 달라도 그대로 출제됐기 때문)
 *
 * 해결: 문제 문장을 직접 읽어 문법 난이도를 판정하고, 학습자 레벨보다 어려운 문제는 뺀다.
 *       - 1(초급)  : 현재/과거/미래 단순문, be동사, can, there is/are, 기본 전치사
 *       - 2(중급)  : 현재완료, 수동태, 간접의문문, 관계대명사, 비교급, 조동사
 *       - 3(고급)  : 가정법, 도치, 분사구문, 계속적 관계대명사, 수능형 접속·학술 어휘
 *
 * 학교교재(category=school)는 '학년'이 기준이므로 이 필터를 적용하지 않는다.
 */

const ADVANCED_PATTERNS = [
  /\bif\s+(?:i|you|he|she|it|we|they)\s+were\b/i, // 가정법 과거
  /\bwould\s+(?:have|rather|be\s+able)\b/i,
  /\bi\s+wish\b/i,
  /\b(?:hardly|scarcely|barely)\s+(?:had|did|any)\b/i, // 도치
  /\bno\s+sooner\b/i,
  /\bnot\s+only\b/i,
  /\b(?:suggested|recommended|insisted|demanded|requested|proposed)\s+that\b/i, // 가정법 현재
  /\bthe\s+(?:more|less|better|sooner)\b[^.?!]*\bthe\s+(?:more|less|better|sooner)\b/i, // the 비교급, the 비교급
  /,\s*(?:which|who|whom|whose)\b/i, // 계속적 관계대명사
  /\b(?:despite|in\s+spite\s+of|whereas|nevertheless|nonetheless|moreover|furthermore|consequently|therefore)\b/i,
  /\b(?:whose|whom|of\s+which|in\s+which)\b/i,
  /\bhad\s+(?:been|[a-z]+ed|gone|done|made|taken|seen|written|eaten)\b/i, // 과거완료
  /\bneither\s+of\b/i,
  /\b(?:attributed|correlation|causation|implication|hypothesis|empirical|paradigm|substantial|inevitable|controversy|perspective|sustainable|infrastructure)\b/i,
  /\b(?:being|having)\s+[a-z]+ed\b/i, // 분사구문 수동
];

const INTERMEDIATE_PATTERNS = [
  // 현재완료 / 현재완료진행
  /\b(?:have|has)\s+(?:been|already|just|never|ever|not|got)\b/i,
  /\b(?:have|has)\s+[a-z]+ed\b/i,
  /\b(?:have|has)\s+(?:done|made|taken|seen|been|gone|written|eaten|spoken|broken|chosen|driven|known|grown|shown|bought|brought|thought|found|left|lost|met|paid|read|said|sold|sent|spent|told|won|heard|held|kept|built|caught|taught|understood|become|come|run|forgotten|gotten)\b/i,
  // 수동태
  /\b(?:is|are|was|were|be|been|being)\s+(?:made|given|written|held|done|built|sent|used|called|known|seen|told|asked|sold|taken|finished|cleaned|opened|closed|broken|eaten|spoken|invented|produced|caused|found)\b/i,
  // 간접의문문
  /\b(?:asked|ask|know|knew|wonder|wondered|tell|told|say|said|explain|explained)\b[^.?!]{0,24}\b(?:if|whether|what|where|when|how|why|who)\b/i,
  /\bdo\s+you\s+know\s+(?:how|where|what|when|why|if)\b/i,
  // 관계대명사 (제한적)
  /\b(?:which|who|that)\s+(?:is|was|are|were|has|had|can|could|will|would|makes|made)\b/i,
  // 전치사 + 동명사 / 관용 표현
  /\b(?:looking\s+forward\s+to|interested\s+in|afraid\s+of|good\s+at|instead\s+of|thank\s+you\s+for\s+[a-z]+ing)\b/i,
  // 비교급·최상급
  /\b(?:more|less)\s+[a-z]+\s+than\b/i,
  /\b(?:taller|bigger|faster|older|younger|longer|shorter|higher|stronger|easier|harder|better|worse|cheaper|heavier|lighter)\s+than\b/i,
  /\bthe\s+(?:most|best|worst|biggest|largest|highest|oldest|youngest)\b/i,
  // 조건문(1형식)
  /\bif\b[^.?!]{0,40}\bwill\b/i,
  // 조동사 과거·추측
  /\b(?:should|must|might|may)\s+[a-z]+\b/i,
  /\b(?:since|for)\s+(?:\d{4}|two|three|four|five|ten|many|a\s+long)\b/i,
];

/** 문항에서 난이도를 판단할 문장을 모은다 */
export function textOfItem(item) {
  if (!item) return '';
  if (typeof item === 'string') return item;
  return [item.question, item.sentence, item.prompt, item.example, item.answer, item.text]
    .filter((v) => typeof v === 'string' && v.trim())
    .join(' ');
}

/** 문장 → 문법 난이도 (1 초급 / 2 중급 / 3 고급) */
export function detectGrammarLevel(text) {
  const value = String(text || '');
  if (!value.trim()) return 1;
  if (ADVANCED_PATTERNS.some((re) => re.test(value))) return 3;
  if (INTERMEDIATE_PATTERNS.some((re) => re.test(value))) return 2;
  return 1;
}

export function dbLevelToAllowed(dbLevel) {
  if (dbLevel === 'advanced') return 3;
  if (dbLevel === 'intermediate') return 2;
  return 1;
}

/**
 * 학습자 레벨에 맞는 문항만 남긴다.
 * @param {Array} items GameContent 행들
 * @param {string} dbLevel beginner | intermediate | advanced
 */
export function filterByGrammarLevel(items, dbLevel) {
  const allowed = dbLevelToAllowed(dbLevel);
  if (!Array.isArray(items)) return [];
  return items.filter((item) => detectGrammarLevel(textOfItem(item)) <= allowed);
}

/** 같은 문항(질문+정답)이 한 게임에 두 번 나오지 않게 한다 */
export function dedupeItems(items) {
  const seen = new Set();
  const out = [];
  for (const item of items || []) {
    const key = [item?.question, item?.sentence, item?.answer]
      .filter((v) => typeof v === 'string')
      .join('|')
      .toLowerCase()
      .replace(/[\s.,!?'"“”‘’]/g, '');
    if (!key) { out.push(item); continue; }
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/** 난이도 필터 + 중복 제거를 한 번에 */
export function prepareQuestions(items, dbLevel, { skipLevelFilter = false } = {}) {
  const unique = dedupeItems(items);
  return skipLevelFilter ? unique : filterByGrammarLevel(unique, dbLevel);
}

/**
 * 앱 학습자 레벨(1~10) → 기본 문제은행의 level(1~4)
 *  1~3 = 초급, 4~6 = 중급, 7~8 = 중상, 9~10 = 고급
 */
export function userLevelToLocalLevel(userLevel) {
  const lv = Number(userLevel) || 1;
  if (lv <= 3) return 1;
  if (lv <= 6) return 2;
  if (lv <= 8) return 3;
  return 4;
}

/**
 * 기본(내장) 문제은행을 학습자 난이도에 맞게 고른다.
 * 저장된 레벨(level)과 문장 난이도(문법) 둘 다 확인하므로,
 * 초급 학습자에게 가정법·현재완료 문제가 섞여 나오지 않는다.
 */
// 게임 고르기 화면(GameHub)이 넘기는 ?level=beginner|intermediate|advanced 를
// 학습자 레벨 번호(1~10)로 바꾼다. 주소에 값이 없으면 저장된 학습자 레벨을 쓴다.
// (2026-12-17: 예전에는 주소의 난이도를 무시하고 user.level 만 써서, 고르기에서 Advanced 를
//  골라도 초급 단어·초급 문장이 나왔다.)
export function gameLevelFromParam(param, fallback = 1) {
  const value = String(param ?? '').trim().toLowerCase();
  if (value === 'beginner' || value === '초급' || value === 'easy') return 1;
  if (value === 'intermediate' || value === '중급' || value === 'medium') return 5;
  if (value === 'advanced' || value === '고급' || value === 'hard') return 9;
  const num = Number(value);
  if (Number.isFinite(num) && num > 0) return Math.round(num);
  const fb = Number(fallback);
  return Number.isFinite(fb) && fb > 0 ? fb : 1;
}

export function filterLocalContent(items, userLevel) {
  const max = userLevelToLocalLevel(userLevel);
  // 레벨별 문항 풀을 분리한다 — 초급은 level 1, 중급은 2~3, 고급은 4만.
  // 예전에는 lv <= max 라서 고급 세트에도 초급 문장(level 1)이 섞여 나왔다.
  const bands = max <= 1 ? [1] : max === 2 ? [2, 3] : max === 3 ? [3, 4] : [4];
  const dbLevel = max <= 1 ? 'beginner' : max <= 2 ? 'intermediate' : 'advanced';
  const withinLevel = (items || []).filter((item) => {
    const lv = Number(item?.level);
    if (!Number.isFinite(lv)) return true;
    return bands.includes(lv);
  });
  return prepareQuestions(withinLevel, dbLevel);
}
