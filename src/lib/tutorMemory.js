/**
 * tutorMemory.js — AI 영어 아바타의 '지난 대화 기억' (0원 · 이 기기 localStorage 저장)
 *
 * 왜 필요한가
 *  · 스피킹맥스(맥스 AI)처럼 "지난 수업에서 친구를 만난다고 했으니 다음에 'Did you meet your friend?'라고 묻는"
 *    개인화 대화를 추가 과금 0원으로 따라 하기 위해, 이전 대화에서 학생이 말한
 *    이름 · 좋아하는 것(취미) · 계획(목표) · 자주 틀린 표현을 **최근 5줄 메모**로 요약해
 *    다음 대화의 시스템 프롬프트에 가볍게 넣는다.
 *  · 서버·계정·외부 API 를 쓰지 않는다(저장은 이 브라우저의 localStorage 만).
 *  · LLM 이 요약하게 하지 않고, 문장에서 규칙으로 뽑아 정확하고 빠르며 무료다.
 *
 * 쓰는 곳
 *  · AiTutorPage.jsx — 시작 인사(buildOpening) · 매 턴 기억 갱신 · 좌측 '지난 대화 기억' 카드
 *  · fastTutor.js / geminiTutor.js — buildMemoryPromptBlock() 을 시스템 프롬프트에 주입
 *  · aiTutor.js — buildOpening(scenarioId, memory) 가 기억 인사를 만든다
 */

export const TUTOR_MEMORY_KEY = 'younggo_tutor_memory_v1';
export const MAX_MEMORY_LINES = 5;

const MAX_NAME = 20;
const MAX_PHRASE = 42;
const MAX_LIKES = 3;
const MAX_PLANS = 3;
const MAX_FIXES = 3;
const MAX_TOPICS = 2;

/* 'I am ...' 뒤에 이름처럼 보이지만 이름이 아닌 말들 */
const NAME_STOPWORDS = new Set([
  'fine', 'good', 'okay', 'ok', 'sorry', 'happy', 'sad', 'tired', 'hungry', 'busy', 'ready', 'here', 'there',
  'thirteen', 'fourteen', 'fifteen', 'twelve', 'eleven', 'ten', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
  'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred', 'thousand',
  'a', 'an', 'the', 'student', 'students', 'from', 'in', 'on', 'at', 'going', 'not', 'very', 'really', 'so',
  'excited', 'bored', 'sick', 'cold', 'hot', 'home', 'back', 'done', 'working', 'studying', 'playing',
  'watching', 'listening', 'meeting', 'learning', 'living', 'ava', 'english', 'korean', 'korea', 'seoul',
  'grade', 'middle', 'school', 'high', 'sure', 'great', 'awesome', 'always', 'usually', 'often', 'sometimes',
  'just', 'also', 'still', 'now', 'today', 'tomorrow', 'yesterday', 'fine', 'cool', 'nice', 'glad',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october',
  'november', 'december', 'china', 'japan', 'china', 'america', 'american', 'canada', 'australia', 'sydney',
]);

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch (e) { /* 저장소를 못 읽으면 메모리 없이 동작 */ }
  return null;
}

export function emptyTutorMemory() {
  return {
    version: 1,
    updatedAt: 0,
    name: '',
    likes: [],
    plans: [],
    fixes: [],
    topics: [],
    memos: [],
  };
}

function cleanText(value, max = MAX_PHRASE) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .replace(/^["'“”\s]+|["'“”\s!?.,]+$/g, '')
    .trim()
    .slice(0, max);
}

function cleanPhrase(raw) {
  let s = String(raw || '').replace(/\s+/g, ' ').trim();
  s = s.replace(/^to\s+/i, '');
  s = s.replace(/\s+(?:very much|a lot|so much|too|now|these days|as well|either)$/i, '');
  s = s.replace(/^["'“”\s]+|["'“”\s.!?,;:]+$/g, '').trim();
  if (s.length < 2 || /[가-힣]/.test(s)) return '';
  if (s.length > MAX_PHRASE) s = s.slice(0, MAX_PHRASE).trim();
  return s;
}

function uniquePush(list, value, max, { newestFirst = false } = {}) {
  const arr = Array.isArray(list) ? list.slice() : [];
  const v = String(value || '').trim();
  if (!v) return arr.slice(-max);
  const key = v.toLowerCase();
  const filtered = arr.filter((x) => String(x || '').toLowerCase() !== key);
  if (newestFirst) return [v, ...filtered].slice(0, max);
  return [...filtered, v].slice(-max);
}

/**
 * 학생이 한 문장에서 이름 · 좋아하는 것 · 계획을 규칙으로 뽑는다.
 * @returns {{name:string, likes:string[], plans:string[]}}
 */
export function extractLearnerFacts(input) {
  const text = String(input || '').trim();
  const out = { name: '', likes: [], plans: [] };
  if (!text) return out;

  /* 이름 — "My name is Jueun" / "Call me Jueun" / "I'm Jueun" (대문자 이름만) */
  let nameMatch = text.match(/\b(?:my name is|i am called|call me)\s+([A-Za-z][A-Za-z'-]{1,19})/i);
  if (!nameMatch) nameMatch = text.match(/\b(?:[Ii] am|[Ii]'m)\s+([A-Z][a-z]{2,19})\b/);
  if (nameMatch) {
    const cand = cleanText(nameMatch[1], MAX_NAME);
    if (cand && !NAME_STOPWORDS.has(cand.toLowerCase())) {
      out.name = cand.charAt(0).toUpperCase() + cand.slice(1);
    }
  }

  /* 좋아하는 것 — "I like playing soccer" / "I love music" / "I'm into ..."
   * 문장을 clause("I like A and I love B" → "I like A" / "I love B")로 나눠서 뽑는다. */
  const clauses = text.split(/[.!?\n,;]+|\s+(?:and|but|because|so|then)\s+(?=(?:i|i'm|i am|my|we)\b)/i);
  const pushLike = (raw) => {
    const p = cleanPhrase(raw);
    if (p && !out.likes.some((x) => x.toLowerCase() === p.toLowerCase())) out.likes.push(p);
  };
  const pushPlan = (raw) => {
    const p = cleanPhrase(raw);
    if (!p) return;
    if (!out.plans.some((x) => x.toLowerCase() === p.toLowerCase())) out.plans.push(p);
  };
  for (const clause of clauses) {
    const c = String(clause || '').trim();
    if (!c) continue;
    let m = c.match(/\bi\s+(?:really\s+|also\s+|usually\s+)?(?:like|love|enjoy)\s+(.+)/i);
    if (m) pushLike(m[1]);
    m = c.match(/\bi(?:'m| am)\s+(?:really\s+)?(?:into|interested in|fond of)\s+(.+)/i);
    if (m) pushLike(m[1]);
    m = c.match(/\b(?:my hobby is|my favorite (?:hobby|thing|subject) is)\s+(.+)/i);
    if (m) pushLike(m[1]);
    m = c.match(/\bi(?:'m| am)?\s+(?:really\s+|also\s+)?(?:want to|would like to|plan to|planning to|going to|will)\s+(.+)/i);
    if (m) pushPlan(m[1]);
  }

  return out;
}

/** 기억에서 AI 프롬프트·화면에 보여 줄 요약 5줄을 만든다 */
export function buildMemoLines(memory) {
  const mem = memory || {};
  const lines = [];
  if (mem.name) lines.push(`Name: ${mem.name}`);
  if (Array.isArray(mem.likes) && mem.likes.length) lines.push(`Likes: ${mem.likes.join(', ')}`);
  if (Array.isArray(mem.plans) && mem.plans.length) lines.push(`Plans: ${mem.plans.join(', ')}`);
  if (Array.isArray(mem.fixes) && mem.fixes.length) {
    lines.push(`Fixes: ${mem.fixes.map((f) => `"${f.from}" → "${f.to}"`).join(', ')}`);
  }
  if (Array.isArray(mem.topics) && mem.topics.length) lines.push(`Last topic: ${mem.topics[0]}`);
  return lines.slice(0, MAX_MEMORY_LINES);
}

/** localStorage 에서 읽은(또는 넘겨받은) 값을 안전한 모양으로 정리한다 */
export function sanitizeTutorMemory(raw) {
  const base = emptyTutorMemory();
  if (!raw || typeof raw !== 'object') return base;
  base.updatedAt = Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : 0;
  base.name = cleanText(raw.name, MAX_NAME);
  base.likes = (Array.isArray(raw.likes) ? raw.likes : []).map((x) => cleanPhrase(x)).filter(Boolean).slice(-MAX_LIKES);
  base.plans = (Array.isArray(raw.plans) ? raw.plans : []).map((x) => cleanPhrase(x)).filter(Boolean).slice(-MAX_PLANS);
  base.topics = (Array.isArray(raw.topics) ? raw.topics : [])
    .map((x) => cleanText(x, 40)).filter(Boolean).slice(0, MAX_TOPICS);
  const seenFixes = new Set();
  base.fixes = [];
  for (const f of Array.isArray(raw.fixes) ? raw.fixes : []) {
    const from = cleanText(f?.from, MAX_PHRASE);
    const to = cleanText(f?.to, MAX_PHRASE);
    if (!from || !to || from.toLowerCase() === to.toLowerCase()) continue;
    if (/[가-힣]/.test(from)) continue; // 한국어 → 영어 연결은 '틀린 표현' 메모에 섞지 않는다
    const key = `${from.toLowerCase()}→${to.toLowerCase()}`;
    if (seenFixes.has(key)) continue;
    seenFixes.add(key);
    base.fixes.push({ from, to });
  }
  base.fixes = base.fixes.slice(-MAX_FIXES);
  base.memos = buildMemoLines(base);
  return base;
}

/**
 * 한 턴(학생 말 + 교정)을 받아 기억을 갱신한다.
 * @param {object|null} memory 이전 기억
 * @param {{studentText?:string, issues?:Array, scenarioTitle?:string, now?:number}} turn
 * @returns {object} 새 기억 (memos 최대 5줄)
 */
export function recordTutorTurn(memory, turn = {}) {
  const mem = sanitizeTutorMemory(memory);
  const { studentText = '', issues = [], scenarioTitle = '', now = Date.now() } = turn;

  const facts = extractLearnerFacts(studentText);
  if (facts.name) mem.name = facts.name;
  for (const like of facts.likes) mem.likes = uniquePush(mem.likes, like, MAX_LIKES);
  for (const plan of facts.plans) mem.plans = uniquePush(mem.plans, plan, MAX_PLANS);

  for (const issue of Array.isArray(issues) ? issues : []) {
    const from = cleanText(issue?.from, MAX_PHRASE);
    const to = cleanText(issue?.to, MAX_PHRASE);
    if (!from || !to || from.toLowerCase() === to.toLowerCase()) continue;
    if (/[가-힣]/.test(from)) continue;
    const key = `${from.toLowerCase()}→${to.toLowerCase()}`;
    const rest = mem.fixes.filter((f) => `${f.from.toLowerCase()}→${f.to.toLowerCase()}` !== key);
    mem.fixes = [...rest, { from, to }].slice(-MAX_FIXES);
  }

  if (scenarioTitle) mem.topics = uniquePush(mem.topics, cleanText(scenarioTitle, 40), MAX_TOPICS, { newestFirst: true });

  mem.updatedAt = now;
  mem.memos = buildMemoLines(mem);
  return mem;
}

export function loadTutorMemory() {
  const store = getStorage();
  if (!store) return emptyTutorMemory();
  try {
    const raw = store.getItem(TUTOR_MEMORY_KEY);
    if (!raw) return emptyTutorMemory();
    return sanitizeTutorMemory(JSON.parse(raw));
  } catch (e) {
    return emptyTutorMemory();
  }
}

export function saveTutorMemory(memory) {
  const store = getStorage();
  const clean = sanitizeTutorMemory(memory);
  if (!store) return clean;
  try {
    store.setItem(TUTOR_MEMORY_KEY, JSON.stringify(clean));
  } catch (e) { /* 저장 실패해도 이번 대화는 계속된다 */ }
  return clean;
}

export function clearTutorMemory() {
  const store = getStorage();
  if (store) {
    try { store.removeItem(TUTOR_MEMORY_KEY); } catch (e) { /* noop */ }
  }
  return emptyTutorMemory();
}

/** 시스템 프롬프트에 가볍게 주입할 기억 블록 (기억이 없으면 빈 문자열) */
export function buildMemoryPromptBlock(memory) {
  const mem = sanitizeTutorMemory(memory);
  if (!mem.memos.length) return '';
  return [
    'LEARNER MEMORY (saved from earlier conversations on this device — use it naturally when it fits; never recite it back like a list):',
    ...mem.memos.map((line) => `- ${line}`),
    'If it fits naturally, greet them by name or follow up once on a remembered interest or goal. Do not force it.',
  ].join('\n');
}

/** "my friends" 처럼 1인칭이 섞인 구를 2인칭으로 바꾼다 — "you said you want to meet your friends" */
function toSecondPerson(phrase) {
  return String(phrase || '')
    .replace(/\bmy\b/gi, 'your')
    .replace(/\bme\b/gi, 'you')
    .replace(/\bI'm\b/g, "you're")
    .replace(/\bI\b/g, 'you')
    .replace(/\bour\b/gi, 'your')
    .replace(/\bus\b/gi, 'you');
}

/**
 * 다음 접속 인사 — 기억이 있으면 "Hi! Last time you talked about ..." 로 자연스럽게 잇는다.
 * @param {{chips?:string[]}} scenario 현재 시나리오
 * @param {object|null} memory loadTutorMemory() 결과
 * @returns {{english:string, korean:string, chips:string[], memoryUsed:true}|null}
 */
export function buildMemoryGreeting(scenario, memory) {
  const mem = sanitizeTutorMemory(memory);
  const chips = Array.isArray(scenario?.chips) ? scenario.chips.slice() : [];
  const name = mem.name;
  const hi = name ? `Hi, ${name}!` : 'Hi!';

  const topic = mem.likes[0] || '';
  if (topic) {
    return {
      english: `${hi} Last time you talked about ${topic}. How have you been?`,
      korean: `${name ? `${name}, ` : ''}또 만나서 반가워! 지난번에는 "${topic}" 얘기를 했었지. 그동안 잘 지냈어?`,
      chips,
      memoryUsed: true,
    };
  }
  const plan = mem.plans[0] || '';
  if (plan) {
    const plan2p = toSecondPerson(plan);
    return {
      english: `${hi} Last time you said you want to ${plan2p}. Did you do it? How have you been?`,
      korean: `${name ? `${name}, ` : ''}또 만나서 반가워! 지난번에는 "${plan2p}" 하겠다고 했었지. 잘 지냈어?`,
      chips,
      memoryUsed: true,
    };
  }
  if (name) {
    return {
      english: `${hi} Welcome back! How have you been?`,
      korean: `${name}, 또 만나서 반가워! 그동안 어떻게 지냈어?`,
      chips,
      memoryUsed: true,
    };
  }
  if (mem.fixes.length) {
    const f = mem.fixes[mem.fixes.length - 1];
    return {
      english: `Hi! Last time we practiced saying "${f.to}" instead of "${f.from}". Welcome back — how are you today?`,
      korean: `안녕! 지난번에는 "${f.from}" 대신 "${f.to}"라고 말하는 연습을 했었지. 또 만나서 반가워 — 오늘 기분은 어때?`,
      chips,
      memoryUsed: true,
    };
  }
  return null;
}
