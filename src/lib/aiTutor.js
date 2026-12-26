/**
 * aiTutor.js — AI 아바타 영어 튜터의 "과금 0원" 내장 엔진.
 *
 * 왜 내장 엔진인가
 *  - 외부 LLM/Gemini Live 를 부르면 대화마다 과금이 발생한다. 학원 시범 단계에서는
 *    브라우저 안에서 문장을 직접 분석하는 규칙 엔진으로 문법 교정 + 회화 응답을 만든다.
 *  - 외부 엔진(Gemini Live 등)을 붙일 자리는 externalEngineAdapter() 하나로 모아 두었다.
 *    키 등록 → 서버 프록시(또는 Live WebSocket) 연결만 하면 이 자리에서 실시간 음성 대화로 바뀐다.
 *
 * 이 파일이 하는 일
 *  1) 상황별 회화 시나리오 4종 (자기소개/카페·여행/학교 생활/자유 토픽)
 *  2) 영어 문장 문법·표현 교정 (오류 문장 → 교정 문장 + 한국어 설명)
 *  3) 교정 결과에 맞춘 튜터의 다음 영어 질문 + 추천 답변 칩
 *  4) 원장님 ON/OFF 설정(브라우저 저장) — 학생 메뉴·공개 사이트 체험에 함께 반영
 */
import { buildMemoryGreeting } from './tutorMemory.js';
import { isDateQuestion, buildDateReply } from './kstTime.js';

/* ────────────────────────────── 1. 시나리오 ────────────────────────────── */

export const TUTOR_SCENARIOS = [
  {
    id: 'intro',
    emoji: '\u{1F44B}',
    title: '자기소개 · 스몰토크',
    titleKey: 'tutor.sc.intro.title',
    en_title: 'Introduce & small talk',
    goal: '이름 · 나이 · 취미로 첫 문장 만들기',
    goalKey: 'tutor.sc.intro.goal',
    level: '초급',
    levelKey: 'tutor.level.basic',
    opener: "Hi! I'm Ava, your English speaking partner. Let's start easy — what's your name?",
    opener_ko: '안녕! 나는 영어 회화 파트너 Ava야. 쉽게 시작해 보자. 이름이 뭐야?',
    chips: ['My name is Jueun.', "I'm thirteen years old.", 'I like playing soccer.'],
  },
  {
    id: 'travel',
    emoji: '\u{2708}\u{FE0F}',
    title: '여행 영어',
    titleKey: 'tutor.sc.travel.title',
    en_title: 'Travel English',
    goal: '공항 · 호텔 · 길 묻기',
    goalKey: 'tutor.sc.travel.goal',
    level: '초급~중급',
    levelKey: 'tutor.level.basicMid',
    opener: "Welcome to Sunny Airlines! May I see your passport, please?",
    opener_ko: '써니 항공에 오신 걸 환영해요! 여권을 보여 주시겠어요?',
    chips: ['Here is my passport.', "I'm flying to Sydney.", 'I have one suitcase.'],
  },
  {
    id: 'cafe',
    emoji: '\u{2615}',
    title: '카페 · 식당 주문',
    titleKey: 'tutor.sc.cafe.title',
    en_title: 'Ordering food',
    goal: '주문하고 결제하는 문장 익히기',
    goalKey: 'tutor.sc.cafe.goal',
    level: '초급',
    levelKey: 'tutor.level.basic',
    opener: "Welcome to Star Coffee! I'm Ava, your barista today. What can I get for you?",
    opener_ko: '스타 커피에 오신 걸 환영해요! 오늘 바리스타 Ava예요. 무엇을 드릴까요?',
    chips: ['I want a latte, please.', 'Can I get an iced americano?', 'I would like a green tea.'],
  },
  {
    id: 'school',
    emoji: '\u{1F3EB}',
    title: '학교 생활',
    titleKey: 'tutor.sc.school.title',
    en_title: 'School life',
    goal: '수업 · 시험 · 친구 이야기하기',
    goalKey: 'tutor.sc.school.goal',
    level: '중급',
    levelKey: 'tutor.level.mid',
    opener: "Hey! I'm Ava, your new conversation partner. How was school today?",
    opener_ko: '안녕! 나는 오늘부터 너의 회화 파트너 Ava야. 오늘 학교는 어땠어?',
    chips: ['It was fun. We had a science class.', 'I was tired because of the exam.', 'I studied English with my friends.'],
  },
  {
    id: 'business',
    emoji: '\u{1F4BC}',
    title: '비즈니스 영어',
    titleKey: 'tutor.sc.business.title',
    en_title: 'Business English',
    goal: '회의 · 이메일 · 일정 말하기',
    goalKey: 'tutor.sc.business.goal',
    level: '중급~고급',
    levelKey: 'tutor.level.midHigh',
    opener: "Good morning. Thanks for joining the meeting. Could you give us a quick update on your project?",
    opener_ko: '좋은 아침입니다. 회의에 참석해 주셔서 감사해요. 프로젝트 진행 상황을 간단히 말씀해 주시겠어요?',
    chips: ['We finished the first draft last week.', 'The schedule is on track.', 'We need two more days to review it.'],
  },
  {
    id: 'interview',
    emoji: '\u{1F91D}',
    title: '영어 인터뷰',
    titleKey: 'tutor.sc.interview.title',
    en_title: 'Job interview',
    goal: '경험 · 강점 · 포부 말하기',
    goalKey: 'tutor.sc.interview.goal',
    level: '중급~고급',
    levelKey: 'tutor.level.midHigh',
    opener: "Hello, thanks for coming in today. Please tell me a little about yourself.",
    opener_ko: '안녕하세요, 오늘 와 주셔서 감사합니다. 자기소개를 간단히 해 주시겠어요?',
    chips: ["I'm a student who loves learning languages.", 'I have two years of experience in customer service.', 'I am good at working with people.'],
  },
  {
    id: 'grammar',
    emoji: '\u{1F4DD}',
    title: '문법 집중 교정',
    titleKey: 'tutor.sc.grammar.title',
    en_title: 'Grammar coaching',
    goal: '틀린 문장을 바로 고쳐 쓰기',
    goalKey: 'tutor.sc.grammar.goal',
    level: '초급~고급',
    levelKey: 'tutor.level.all',
    opener: "Let's warm up with one sentence. Write about what you did yesterday — I'll fix anything that sounds off.",
    opener_ko: '한 문장으로 몸을 풀어 보자. 어제 한 일을 영어로 써 봐 — 어색한 부분은 내가 바로 고쳐 줄게.',
    chips: ['I goed to the park with my friend.', 'I watched a movie at home.', 'I studied English for one hour.'],
  },
  {
    id: 'free',
    emoji: '\u{1F4AC}',
    title: '자유 토크',
    titleKey: 'tutor.sc.free.title',
    en_title: 'Free talk',
    goal: '내 생각을 영어로 길게 말하기',
    goalKey: 'tutor.sc.free.goal',
    level: '중급~고급',
    levelKey: 'tutor.level.midHigh',
    opener: "Hi! I'm Ava. Let's just talk. What made you smile today?",
    opener_ko: '안녕! 나는 Ava야. 편하게 이야기해 보자. 오늘 너를 웃게 한 일은 뭐야?',
    chips: ['My friend told me a funny joke.', 'I finished all my homework early.', 'I ate my favorite food for lunch.'],
  },
];

export function getScenario(id) {
  return TUTOR_SCENARIOS.find((s) => s.id === id) || TUTOR_SCENARIOS[0];
}

/** 화면에 그대로 노출하는 엔진 상태 문구 (과장 없이 사실만) */
export const TUTOR_ENGINE_STATUS = {
  key: 'local-rules-v1',
  badge: '내장 대화 엔진 동작 중 · Gemini Live API 키 연결 슬롯 준비됨',
  short: '내장 대화 엔진',
  detail:
    '지금은 브라우저 안 규칙 엔진이 문법을 고치고 다음 질문을 만듭니다(외부 API 호출 0회). Gemini Live 같은 실시간 음성 엔진을 붙일 수 있는 연결 슬롯만 열어 두었습니다.',
};

/**
 * 외부 엔진 연결 슬롯.
 * 실제 연결(키 + 서버 프록시) 전에는 항상 connected:false 이고, 내장 엔진이 답한다.
 */
export function externalEngineSlot() {
  return {
    connected: false,
    provider: 'Google Gemini Live API',
    slot: 'externalEngineAdapter',
    steps: [
      '① Google AI Studio 에서 API 키 발급',
      '② 서버 프록시(또는 Live WebSocket 중계)에 키 보관 — 브라우저에 키를 두지 않습니다',
      '③ externalEngineAdapter() 에서 실시간 음성 응답을 받아 아래 반환 형식으로 전달',
    ],
    returnShape: '{ english, korean, chips[] }',
  };
}

/**
 * 외부 엔진 어댑터 자리. 연결 전에는 내장 엔진을 쓰도록 항상 실패를 돌려준다.
 * 연결 시: 이 함수에서 Gemini Live 세션으로 보내고 { english, korean, chips } 를 반환하면
 * AiTutorPanel 이 자동으로 그 응답을 사용한다.
 */
export async function externalEngineAdapter() {
  return { ok: false, reason: 'not_connected' };
}

/* ────────────────────────── 2. 문법·표현 교정 엔진 ────────────────────────── */

const IRREGULAR_PAST = {
  goed: ['went', 'go'],
  eated: ['ate', 'eat'],
  buyed: ['bought', 'buy'],
  teached: ['taught', 'teach'],
  runned: ['ran', 'run'],
  swimmed: ['swam', 'swim'],
  seed: ['saw', 'see'],
  taked: ['took', 'take'],
  maked: ['made', 'make'],
  getted: ['got', 'get'],
  writed: ['wrote', 'write'],
  readed: ['read', 'read'],
  drinked: ['drank', 'drink'],
  speaked: ['spoke', 'speak'],
  sleeped: ['slept', 'sleep'],
  catched: ['caught', 'catch'],
  bringed: ['brought', 'bring'],
  thinked: ['thought', 'think'],
  feeled: ['felt', 'feel'],
  knowed: ['knew', 'know'],
  finded: ['found', 'find'],
  leaved: ['left', 'leave'],
  meeted: ['met', 'meet'],
  sitted: ['sat', 'sit'],
  standed: ['stood', 'stand'],
  telled: ['told', 'tell'],
  winned: ['won', 'win'],
  begined: ['began', 'begin'],
  holded: ['held', 'hold'],
  keeped: ['kept', 'keep'],
  losed: ['lost', 'lose'],
  payed: ['paid', 'pay'],
  sayed: ['said', 'say'],
  selled: ['sold', 'sell'],
  sended: ['sent', 'send'],
  spended: ['spent', 'spend'],
  eatted: ['ate', 'eat'],
  writted: ['wrote', 'write'],
  weared: ['wore', 'wear'],
  drived: ['drove', 'drive'],
};

const THIRD_PERSON = {
  go: 'goes',
  like: 'likes',
  want: 'wants',
  have: 'has',
  do: 'does',
  make: 'makes',
  play: 'plays',
  need: 'needs',
  eat: 'eats',
  study: 'studies',
  watch: 'watches',
  live: 'lives',
  come: 'comes',
  know: 'knows',
  think: 'thinks',
  help: 'helps',
  work: 'works',
  read: 'reads',
  speak: 'speaks',
  say: 'says',
  look: 'looks',
  get: 'gets',
  take: 'takes',
};

const BASE_OF_THIRD = Object.fromEntries(
  Object.entries(THIRD_PERSON).map(([base, third]) => [third, base])
);

const GERUND = {
  play: 'playing',
  eat: 'eating',
  go: 'going',
  watch: 'watching',
  read: 'reading',
  study: 'studying',
  swim: 'swimming',
  run: 'running',
  make: 'making',
  meet: 'meeting',
  cook: 'cooking',
  draw: 'drawing',
  sing: 'singing',
};

const PAST_OF = {
  go: 'went',
  eat: 'ate',
  see: 'saw',
  buy: 'bought',
  watch: 'watched',
  have: 'had',
  come: 'came',
  take: 'took',
  make: 'made',
  meet: 'met',
  play: 'played',
  study: 'studied',
  do: 'did',
  swim: 'swam',
  drink: 'drank',
};

const COUNTRIES = {
  korean: 'Korea',
  japanese: 'Japan',
  chinese: 'China',
  american: 'the US',
  english: 'England',
  french: 'France',
};

function keepCase(source, replacement) {
  if (!source) return replacement;
  if (source[0] === source[0].toUpperCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function pushIssue(issues, kind, from, to, why) {
  const cleanFrom = String(from || '').trim();
  if (!cleanFrom) return;
  if (issues.some((i) => i.from === cleanFrom && i.to === to && i.kind === kind)) return;
  issues.push({ kind, from: cleanFrom, to, why });
}

/**
 * 규칙 하나를 적용한다. 매치된 부분만 바꾸고, 바뀐 내용을 교정 카드에 기록한다.
 * @returns {boolean} 문장이 바뀌었는지
 */
function applyRule(state, re, replacer, kind, why) {
  let changed = false;
  state.text = state.text.replace(re, (...args) => {
    const match = args[0];
    const replacement = typeof replacer === 'function' ? replacer(...args) : replacer;
    if (replacement === match) return match;
    pushIssue(state.issues, kind, match, replacement, why);
    changed = true;
    return replacement;
  });
  return changed;
}

const WRONG_SPELLING = {
  recieve: 'receive',
  becuase: 'because',
  becouse: 'because',
  tommorow: 'tomorrow',
  tomorow: 'tomorrow',
  alot: 'a lot',
  untill: 'until',
  wich: 'which',
  teh: 'the',
  adress: 'address',
  freind: 'friend',
  studing: 'studying',
  englis: 'English',
};

/**
 * 영어 문장을 교정한다.
 * @param {string} input 학생이 말한/쓴 문장
 * @returns {{original:string, corrected:string, issues:Array, tips:string[], hasIssues:boolean, isKorean:boolean}}
 */
export function correctEnglish(input) {
  const original = String(input || '').trim().replace(/\s+/g, ' ');
  const issues = [];
  const tips = [];
  const state = { text: original, issues };

  if (!original) {
    return { original, corrected: '', issues: [], tips: [], hasIssues: false, isKorean: false };
  }
  const isKorean = /[가-힣]/.test(original);
  if (isKorean) {
    // 한국어로 말한 경우에는 영작 유도만 하고, 문장 교정 카드는 비워 둔다.
    return { original, corrected: original, issues: [], tips: [], hasIssues: false, isKorean: true };
  }

  /* (1) 불규칙 동사 과거형 — I goed → I went */
  const irregularKeys = Object.keys(IRREGULAR_PAST).join('|');
  applyRule(
    state,
    new RegExp(`\\b(I|we|you|they|he|she|it|my \\w+|the \\w+)\\s+(${irregularKeys})\\b`, 'gi'),
    (match, subject, wrong) => {
      const [right, base] = IRREGULAR_PAST[String(wrong).toLowerCase()] || [];
      if (!right) return match;
      pushIssue(
        issues,
        'grammar',
        match,
        `${subject} ${right}`,
        `불규칙 동사: ${base} → ${right}. -ed 를 붙이지 않습니다.`
      );
      return `${subject} ${keepCase(wrong, right)}`;
    },
    'grammar',
    '불규칙 동사'
  );

  /* (2) be 동사 */
  applyRule(state, /\bI\s+(is|are)\b/gi, (m) => {
    pushIssue(issues, 'grammar', m, 'I am', 'I 뒤에는 am 을 씁니다.');
    return keepCase(m, 'I am');
  }, 'grammar', 'be 동사');
  applyRule(state, /\b(we|they|you)\s+(is|am)\b/gi, (m, subj) => {
    pushIssue(issues, 'grammar', m, `${subj} are`, `${subj} 뒤에는 are 를 씁니다.`);
    return `${subj} are`;
  }, 'grammar', 'be 동사');
  applyRule(state, /\b(he|she|it)\s+(are|am)\b/gi, (m, subj) => {
    pushIssue(issues, 'grammar', m, `${subj} is`, `${subj} 뒤에는 is 를 씁니다.`);
    return `${subj} is`;
  }, 'grammar', 'be 동사');

  /* (3) 3인칭 단수 -s — he go → he goes */
  const thirdSubjects = 'he|she|it|my (?:mom|dad|mother|father|friend|teacher|brother|sister)';
  applyRule(
    state,
    new RegExp(`\\b(${thirdSubjects})\\s+(${Object.keys(THIRD_PERSON).join('|')})\\b`, 'gi'),
    (match, subject, base) => {
      const rooted = String(base).toLowerCase();
      const third = THIRD_PERSON[rooted];
      if (!third) return match;
      pushIssue(
        issues,
        'grammar',
        match,
        `${subject} ${third}`,
        `${subject} 는 3인칭 단수 주어라서 동사에 -s 를 붙입니다 (${rooted} → ${third}).`
      );
      return `${subject} ${keepCase(base, third)}`;
    },
    'grammar',
    '3인칭 단수'
  );

  /* (4) do / does / did */
  applyRule(state, /\b(he|she|it)\s+don'?t\b/gi, (m, subj) => {
    pushIssue(issues, 'grammar', m, `${subj} doesn't`, '3인칭 단수 주어에는 doesn\'t 를 씁니다.');
    return `${subj} doesn't`;
  }, 'grammar', '부정문');
  applyRule(state, /\b(I|we|you|they)\s+doesn'?t\b/gi, (m, subj) => {
    pushIssue(issues, 'grammar', m, `${subj} don't`, `${subj} 뒤에는 don't 를 씁니다.`);
    return `${subj} don't`;
  }, 'grammar', '부정문');
  applyRule(state, /\bdon'?t\s+(has|goes|likes|wants|needs|makes|plays|does|studies|watches)\b/gi, (m, third) => {
    const base = BASE_OF_THIRD[String(third).toLowerCase()] || 'do';
    pushIssue(issues, 'grammar', m, `don't ${base}`, `do/does 뒤에는 동사원형을 씁니다 (${third} → ${base}).`);
    return `don't ${base}`;
  }, 'grammar', 'do + 동사원형');
  applyRule(state, /\bdidn'?t\s+(went|ate|saw|had|did|was|were|came|took|made|got|said|bought|met|found)\b/gi, (m, past) => {
    const base = Object.keys(PAST_OF).find((b) => PAST_OF[b] === String(past).toLowerCase()) || 'do';
    pushIssue(issues, 'grammar', m, `didn't ${base}`, `didn't 뒤에는 동사원형을 씁니다 (${past} → ${base}).`);
    return `didn't ${base}`;
  }, 'grammar', 'did + 동사원형');

  /* (5) 조동사 + to */
  applyRule(state, /\b(can|must|should|will|would|may|might)\s+to\s+(\w+)\b/gi, (m, modal, verb) => {
    pushIssue(issues, 'grammar', m, `${modal} ${verb}`, `${modal} 뒤에는 to 없이 동사원형을 씁니다.`);
    return `${modal} ${verb}`;
  }, 'grammar', '조동사');

  /* (6) 비교급 중복 */
  applyRule(state, /\bmore\s+(better|easier|bigger|faster|smaller|harder|worse)\b/gi, (m, adj) => {
    pushIssue(issues, 'grammar', m, adj, '이미 비교급인 형용사에는 more 를 붙이지 않습니다.');
    return adj;
  }, 'grammar', '비교급');

  /* (7) 나이 표현 */
  applyRule(state, /\bI\s+have\s+(\d{1,2})\s+years?\s+old\b/gi, (m, age) => {
    pushIssue(issues, 'grammar', m, `I am ${age} years old`, '나이는 have 가 아니라 be 동사로 말합니다 (I am 13 years old).');
    return `I am ${age} years old`;
  }, 'grammar', '나이');
  applyRule(state, /\b(I'?m|I am)\s+(\d{1,2})\s+year\s+old\b/gi, (m, be, age) => {
    pushIssue(issues, 'grammar', m, `${be} ${age} years old`, '복수(2 이상)에서는 years 로 씁니다.');
    return `${be} ${age} years old`;
  }, 'grammar', '나이');
  applyRule(state, /\bMy age is\s+(\d{1,2})\b/gi, (m, age) => {
    pushIssue(issues, 'expression', m, `I am ${age} years old`, '회화에서는 I am 13 years old. 가 자연스럽습니다.');
    return `I am ${age} years old`;
  }, 'expression', '나이');

  /* (8) 자주 틀리는 표현 */
  applyRule(state, /\bI\s+am\s+agree\b/gi, (m) => {
    pushIssue(issues, 'grammar', m, 'I agree', 'agree 는 동사라서 be 동사 없이 I agree 로 씁니다.');
    return keepCase(m, 'I agree');
  }, 'grammar', '동사');
  applyRule(state, /\b(I'?m|I am)\s+boring\b/gi, (m, be) => {
    pushIssue(issues, 'expression', m, `${be} bored`, 'boring = 지루하게 만드는, bored = (내가) 지루한. 내 기분은 bored.');
    return `${be} bored`;
  }, 'expression', '감정 형용사');
  applyRule(state, /\bpeople\s+(is|was|has)\b/gi, (m, verb) => {
    const fix = { is: 'are', was: 'were', has: 'have' }[String(verb).toLowerCase()] || 'are';
    pushIssue(issues, 'grammar', m, `people ${fix}`, 'people 은 복수 취급합니다 (people are / people have).');
    return `people ${fix}`;
  }, 'grammar', '복수 주어');
  applyRule(state, /\binformations\b/gi, (m) => {
    pushIssue(issues, 'grammar', m, 'information', 'information 은 셀 수 없는 명사라 -s 를 붙이지 않습니다.');
    return 'information';
  }, 'grammar', '불가산 명사');
  applyRule(state, /\b(advices|homeworks|moneys|furnitures|equipments)\b/gi, (m) => {
    const base = m.toLowerCase().replace(/s$/, '');
    pushIssue(issues, 'grammar', m, base, `${base} 는 셀 수 없는 명사라 -s 를 붙이지 않습니다.`);
    return base;
  }, 'grammar', '불가산 명사');

  /* (9) like / want 뒤 형태 */
  applyRule(state, new RegExp(`\\bI\\s+like\\s+(${Object.keys(GERUND).join('|')})\\b`, 'gi'), (m, verb) => {
    const gerund = GERUND[String(verb).toLowerCase()];
    pushIssue(issues, 'grammar', m, `I like ${gerund}`, `like 뒤에는 동명사(-ing)나 to부정사가 옵니다 (like ${gerund} / like to ${verb}).`);
    return `I like ${gerund}`;
  }, 'grammar', 'like + 동명사');
  applyRule(state, /\bI\s+want\s+(go|eat|play|see|buy|meet|study|swim|sleep)\b/gi, (m, verb) => {
    pushIssue(issues, 'grammar', m, `I want to ${verb}`, 'want 뒤에는 to + 동사원형을 씁니다.');
    return `I want to ${verb}`;
  }, 'grammar', 'want to');

  /* (10) 장소·관사 */
  applyRule(state, /\bgo to (home|there|here)\b/gi, (m, place) => {
    pushIssue(issues, 'grammar', m, `go ${place}`, 'home / there / here 앞에는 to 를 쓰지 않습니다.');
    return `go ${place}`;
  }, 'grammar', '장소 부사');
  applyRule(state, /\bplay game\b/gi, (m) => {
    pushIssue(issues, 'grammar', m, 'play games', 'game 은 보통 복수형 games 로 씁니다.');
    return 'play games';
  }, 'grammar', '복수형');
  applyRule(state, /\bwatch movie\b/gi, (m) => {
    pushIssue(issues, 'grammar', m, 'watch a movie', 'movie 는 셀 수 있는 명사라 a 를 붙입니다.');
    return 'watch a movie';
  }, 'grammar', '관사');
  applyRule(state, /\btake picture\b/gi, (m) => {
    pushIssue(issues, 'grammar', m, 'take a picture', 'picture 앞에 a 를 붙입니다.');
    return 'take a picture';
  }, 'grammar', '관사');
  applyRule(state, /\bI want (apple|coffee|tea|book|pen|new phone)\b/gi, (m, noun) => {
    const article = /^[aeiou]/i.test(noun) ? 'an' : 'a';
    pushIssue(issues, 'grammar', m, `I want ${article} ${noun}`, `셀 수 있는 명사 앞에는 ${article} 를 붙입니다.`);
    return `I want ${article} ${noun}`;
  }, 'grammar', '관사');

  /* (11) very / really */
  applyRule(state, /\bvery\s+(like|love|want|need)\b/gi, (m, verb) => {
    pushIssue(issues, 'expression', m, `really ${verb}`, '동사를 꾸밀 때는 very 보다 really 가 자연스럽습니다.');
    return `really ${verb}`;
  }, 'expression', '부사');
  applyRule(state, /\bThanks you\b/gi, (m) => {
    pushIssue(issues, 'spelling', m, 'Thank you', '고맙다고 할 때는 Thank you 입니다.');
    return 'Thank you';
  }, 'spelling', '인사 표현');

  /* (12) 국적 */
  applyRule(state, /\bfrom\s+(Korean|Japanese|Chinese|American|English|French)\b/gi, (m, adj) => {
    const country = COUNTRIES[String(adj).toLowerCase()] || adj;
    pushIssue(issues, 'expression', m, `from ${country}`, `from 뒤에는 나라 이름을 씁니다 (${adj} → ${country}).`);
    return `from ${country}`;
  }, 'expression', '국적');

  /* (13) 과거 시점 + 현재형 */
  if (/\b(yesterday|last (night|week|month|year|weekend)|ago)\b/i.test(state.text)) {
    applyRule(
      state,
      new RegExp(`\\b(I|we|you|they|he|she)\\s+(${Object.keys(PAST_OF).join('|')})\\b`, 'gi'),
      (match, subject, verb) => {
        const past = PAST_OF[String(verb).toLowerCase()];
        if (!past) return match;
        pushIssue(
          issues,
          'grammar',
          match,
          `${subject} ${past}`,
          `yesterday / last ~ 처럼 과거 시점이 있으면 동사를 과거형으로 씁니다 (${verb} → ${past}).`
        );
        return `${subject} ${keepCase(verb, past)}`;
      },
      'grammar',
      '시제'
    );
  }

  /* (14) 철자 */
  Object.entries(WRONG_SPELLING).forEach(([wrong, right]) => {
    applyRule(state, new RegExp(`\\b${wrong}\\b`, 'gi'), (m) => {
      pushIssue(issues, 'spelling', m, keepCase(m, right), `철자: ${wrong} → ${right}`);
      return keepCase(m, right);
    }, 'spelling', '철자');
  });

  /* (15) 축약형·구어체는 오류가 아니라 팁으로 */
  if (/\bwanna\b/i.test(state.text)) tips.push('wanna 는 회화체예요. 수업·시험에서는 want to 로 말해 보세요.');
  if (/\bgonna\b/i.test(state.text)) tips.push('gonna 는 회화체예요. 격식 있는 자리에서는 going to 를 씁니다.');
  if (/\bcuz\b|\bcoz\b/i.test(state.text)) tips.push('cuz 대신 because 를 쓰면 더 정확합니다.');
  if (/^because\b/i.test(state.text)) tips.push('Because 로 시작하기보다 "I think ... because ..." 로 이어 말해 보세요.');

  /* (16) 짧은 대답은 문장으로 */
  const wordCount = state.text.split(' ').filter(Boolean).length;
  if (wordCount <= 2 && !/[?]$/.test(state.text)) {
    tips.push('짧은 대답도 문장으로 말해 보세요. 예) Yes, I do. / No, I don\'t. / I like it.');
  }

  /* (17) 대문자·마침표 */
  if (/^[a-z]/.test(state.text)) {
    const firstWord = state.text.split(' ')[0];
    const fixed = state.text.charAt(0).toUpperCase() + state.text.slice(1);
    const fixedWord = firstWord.charAt(0).toUpperCase() + firstWord.slice(1);
    pushIssue(issues, 'spelling', firstWord, fixedWord, '문장 첫 글자는 대문자로 씁니다.');
    state.text = fixed;
  }
  applyRule(state, /\bi\b/g, (m) => {
    pushIssue(issues, 'spelling', m, 'I', '1인칭 대명사 I 는 항상 대문자입니다.');
    return 'I';
  }, 'spelling', '대문자');
  if (/[A-Za-z0-9]$/.test(state.text)) {
    state.text = `${state.text}.`;
    tips.push('문장 끝에는 마침표(.)를 붙여 주세요.');
  }

  return {
    original,
    corrected: state.text,
    issues,
    tips,
    hasIssues: issues.length > 0,
    isKorean,
  };
}

/* ─────────────────────────── 3. 튜터 응답 생성 ─────────────────────────── */

const NAME_STOPWORDS = new Set([
  'from', 'here', 'sorry', 'fine', 'good', 'ok', 'okay', 'not', 'very', 'so', 'really',
  'thirteen', 'twelve', 'eleven', 'fourteen', 'fifteen', 'a', 'an', 'the', 'in', 'at',
]);

function detectName(text) {
  const patterns = [
    /my name is\s+([A-Za-z]{2,})/i,
    /i am\s+([A-Z][a-z]{1,})/,
    /this is\s+([A-Z][a-z]{1,})/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && !NAME_STOPWORDS.has(m[1].toLowerCase())) return m[1];
  }
  return null;
}

function pick(list, turn) {
  if (!list.length) return null;
  return list[turn % list.length];
}

const HOBBY_LABELS = {
  soccer: ['축구', 'soccer'],
  football: ['축구', 'soccer'],
  game: ['게임', 'games'],
  gaming: ['게임', 'games'],
  music: ['음악', 'music'],
  dance: ['춤', 'dancing'],
  reading: ['독서', 'reading'],
  book: ['독서', 'reading'],
  draw: ['그림', 'drawing'],
  swim: ['수영', 'swimming'],
  basketball: ['농구', 'basketball'],
  piano: ['피아노', 'the piano'],
  guitar: ['기타', 'the guitar'],
  cook: ['요리', 'cooking'],
  movie: ['영화', 'movies'],
};

function respondIntro(text, turn) {
  const lower = text.toLowerCase();
  const name = detectName(text);

  if (name) {
    return {
      english: `Nice to meet you, ${name}! I'm Ava. I love meeting new students. How old are you?`,
      korean: `${name}, 만나서 반가워! 나는 Ava야. 새 학생을 만나는 게 참 좋아. 나이는 몇 살이야?`,
      chips: ["I'm thirteen years old.", "I'm a middle school student.", "I'm twelve."],
    };
  }

  const ageDigit = text.match(/\b(\d{1,2})\b/);
  const ageWord = lower.match(/\b(ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen)\b/);
  if ((ageDigit || ageWord) && /\b(old|year|years|age)\b/i.test(text)) {
    const label = ageDigit ? ageDigit[1] : ageWord[1];
    return {
      english: `${label}? That's a great age to start speaking English! What do you like to do in your free time?`,
      korean: `${label}? 영어 말하기를 시작하기 딱 좋은 나이야! 쉬는 시간에는 뭐 하는 걸 좋아해?`,
      chips: ['I like playing games.', 'I like listening to music.', 'I play soccer with my friends.'],
    };
  }

  const hobbyKey = Object.keys(HOBBY_LABELS).find((k) => lower.includes(k));
  if (hobbyKey) {
    const [ko, en] = HOBBY_LABELS[hobbyKey];
    return {
      english: `${en[0].toUpperCase()}${en.slice(1)}! That's a great hobby. How often do you do it?`,
      korean: `${ko}이라니 멋진 취미야! 얼마나 자주 해?`,
      chips: ['I do it every day.', 'I do it twice a week.', 'I do it on weekends.'],
    };
  }

  if (/school|class|grade|subject/.test(lower)) {
    return {
      english: 'Cool! Which grade are you in, and what is your favorite subject?',
      korean: '좋아! 몇 학년이야? 그리고 가장 좋아하는 과목은 뭐야?',
      chips: ['I am in the second grade.', "My favorite subject is English.", 'I like science class.'],
    };
  }
  if (/food|eat|lunch|dinner|pizza|chicken|kimchi/.test(lower)) {
    return {
      english: 'Yum! What is your favorite food? Tell me why you like it.',
      korean: '맛있겠다! 가장 좋아하는 음식이 뭐야? 왜 좋아하는지도 말해 봐.',
      chips: ['My favorite food is kimchi.', 'I like pizza because it is cheesy.', 'I love chicken.'],
    };
  }
  if (/family|brother|sister|mom|dad|mother|father/.test(lower)) {
    return {
      english: 'That sounds lovely. Do you have any brothers or sisters?',
      korean: '정말 좋겠다. 형제나 자매가 있어?',
      chips: ['I have one sister.', 'I am an only child.', 'I have a younger brother.'],
    };
  }

  const fallback = [
    {
      english: 'Oh, cool! What did you do after school today?',
      korean: '좋아! 더 말해 줘. 오늘 방과 후에 뭐 했어?',
      chips: ['I did my homework.', 'I played with my friends.', 'I went to the academy.'],
    },
    {
      english: 'Oh, I see! Who do you usually hang out with?',
      korean: '그렇구나! 보통 누구와 시간을 보내?',
      chips: ['I spend time with my best friend.', 'I stay with my family.', 'I am usually alone.'],
    },
    {
      english: 'Aww, nice. What makes you happy these days?',
      korean: '좋아. 요즘 너를 행복하게 하는 건 뭐야?',
      chips: ['Music makes me happy.', 'My friends make me happy.', 'Playing games makes me happy.'],
    },
    {
      english: 'Oh, fun! What is one thing you want to learn this year?',
      korean: '멋지다. 올해 꼭 배우고 싶은 것 하나는 뭐야?',
      chips: ['I want to learn English well.', 'I want to learn to swim.', 'I want to learn the guitar.'],
    },
  ];
  return pick(fallback, turn);
}

function respondCafe(text, turn) {
  const lower = text.toLowerCase();
  const drink = lower.match(/\b(latte|americano|coffee|tea|juice|water|cappuccino|smoothie|mocha)\b/);
  const size = lower.match(/\b(small|medium|large|regular|tall|grande)\b/);

  const DRINKS_KO = {
    latte: '라떼', americano: '아메리카노', coffee: '커피', tea: '차', juice: '주스',
    water: '물', cappuccino: '카푸치노', smoothie: '스무디', mocha: '모카',
  };

  if (size) {
    return {
      english: `One ${size[1]} drink, coming right up. Is that for here or to go?`,
      korean: `${size[1]} 사이즈로 준비할게요. 매장에서 드시나요, 포장인가요?`,
      chips: ['For here, please.', 'To go, please.', 'I will take it to go.'],
    };
  }
  if (drink) {
    const drinkKo = DRINKS_KO[drink[1]] || '그 음료';
    return {
      english: `${drink[1][0].toUpperCase()}${drink[1].slice(1)}? Good choice! What size would you like — small, medium, or large?`,
      korean: `${drinkKo}? 좋은 선택이야! 사이즈는 스몰, 미디엄, 라지 중에 어떤 걸로 할까?`,
      chips: ['A medium, please.', 'Large, please.', 'Small is fine.'],
    };
  }
  if (/here|to go|take ?out/.test(lower)) {
    return {
      english: 'Sure. That will be four dollars fifty. How would you like to pay?',
      korean: '네. 4달러 50센트입니다. 어떻게 결제하시겠어요?',
      chips: ['By card, please.', 'I will pay in cash.', 'Can I pay with my phone?'],
    };
  }
  if (/card|cash|pay|apple pay|samsung pay/.test(lower)) {
    return {
      english: 'Thank you! Here is your receipt. Would you like a cookie with that?',
      korean: '감사합니다! 영수증 여기 있어요. 쿠키도 하나 드릴까요?',
      chips: ['No, thank you.', 'Yes, please. One cookie.', 'Maybe next time.'],
    };
  }
  if (/airport|flight|ticket|passport|plane/.test(lower)) {
    return {
      english: 'May I see your passport, please? Where are you flying today?',
      korean: '여권을 보여 주시겠어요? 오늘 어디로 가시나요?',
      chips: ['I am flying to Sydney.', 'Here is my passport.', 'I am going to Jeju.'],
    };
  }
  if (/hotel|room|check ?in|reservation/.test(lower)) {
    return {
      english: 'Welcome! Do you have a reservation? May I have your name?',
      korean: '환영합니다! 예약하셨나요? 성함을 말씀해 주시겠어요?',
      chips: ['Yes, I have a reservation.', 'My name is Jueun Park.', 'I booked a room for two nights.'],
    };
  }
  if (/where|how can i|station|bus|subway|taxi|direction/.test(lower)) {
    return {
      english: 'Go straight for two blocks, then turn left. It is next to the bank. Do you see it?',
      korean: '두 블록 직진한 뒤 왼쪽으로 도세요. 은행 옆이에요. 보이시나요?',
      chips: ['Yes, I see it. Thank you!', 'Sorry, could you say that again?', 'Is it far from here?'],
    };
  }

  const fallback = [
    {
      english: 'Sure! Would you like it hot or iced?',
      korean: '네! 따뜻하게 드릴까요, 아이스로 드릴까요?',
      chips: ['Iced, please.', 'Hot, please.', 'Either is fine.'],
    },
    {
      english: 'Sounds good. Do you want anything to eat with that?',
      korean: '좋아요. 함께 드실 것도 필요하세요?',
      chips: ['A sandwich, please.', 'No, just the drink.', 'What do you recommend?'],
    },
    {
      english: 'Okay! What name should I put on the order?',
      korean: '좋아요. 주문하실 이름을 말씀해 주시겠어요?',
      chips: ['It is Jueun.', 'You can write "J".', 'My name is Minho.'],
    },
    {
      english: 'Awesome. Is this your first time in this cafe?',
      korean: '완벽해요. 이 카페는 처음이신가요?',
      chips: ['Yes, it is my first time.', 'No, I come here often.', 'I heard the coffee is good here.'],
    },
  ];
  return pick(fallback, turn);
}

function respondSchool(text, turn) {
  const lower = text.toLowerCase();
  const subject = lower.match(/\b(math|maths|english|science|history|korean|music|art|pe|physics|chemistry)\b/);

  if (subject) {
    const label = { math: 'Math', maths: 'Math', pe: 'PE' }[subject[1]] || `${subject[1][0].toUpperCase()}${subject[1].slice(1)}`;
    return {
      english: `${label} can be tricky, but you are doing great. Who teaches your ${label} class?`,
      korean: `${label}은 어려울 수 있지만 너는 잘하고 있어. ${label} 수업은 누가 가르쳐?`,
      chips: ['Mr. Kim teaches it.', 'My teacher is very kind.', 'I do not know his name.'],
    };
  }
  if (/exam|test|score|grade/.test(lower)) {
    return {
      english: 'Exams can be stressful. Which part was the hardest for you?',
      korean: '시험은 스트레스 받기 쉬워. 어떤 부분이 가장 어려웠어?',
      chips: ['The listening part was hard.', 'I made many grammar mistakes.', 'I ran out of time.'],
    };
  }
  if (/lunch|food|cafeteria/.test(lower)) {
    return {
      english: 'What did you have for lunch today? Was it good?',
      korean: '오늘 점심으로 뭐 먹었어? 맛있었어?',
      chips: ['I had rice and soup.', 'The lunch was delicious.', 'I did not eat lunch.'],
    };
  }
  if (/club|activity|soccer club|band/.test(lower)) {
    return {
      english: 'That sounds fun! How often does your club meet?',
      korean: '재미있겠다! 동아리는 얼마나 자주 모여?',
      chips: ['We meet every Friday.', 'We meet twice a week.', 'We meet after school.'],
    };
  }
  if (/homework|study|assignment/.test(lower)) {
    return {
      english: 'How long does your homework usually take?',
      korean: '숙제는 보통 얼마나 걸려?',
      chips: ['It takes about an hour.', 'It takes two hours.', 'I finish it quickly.'],
    };
  }
  if (/friend|best friend/.test(lower)) {
    return {
      english: 'Tell me about your best friend. What is he or she like?',
      korean: '가장 친한 친구에 대해 말해 줘. 어떤 친구야?',
      chips: ['She is kind and funny.', 'He is good at soccer.', 'We have been friends for three years.'],
    };
  }

  const fallback = [
    {
      english: 'What was your favorite class today?',
      korean: '오늘 가장 좋아한 수업은 뭐였어?',
      chips: ['I liked the English class.', 'My favorite class was PE.', 'I enjoyed the music class.'],
    },
    {
      english: 'Nice. Do you study English every day?',
      korean: '좋아. 영어는 매일 공부해?',
      chips: ['Yes, I study every day.', 'I study three times a week.', 'I study only before exams.'],
    },
    {
      english: 'Good job. What do you usually do right after school?',
      korean: '잘했어. 학교가 끝나면 보통 뭐 해?',
      chips: ['I go to the academy.', 'I go home and rest.', 'I meet my friends.'],
    },
  ];
  return pick(fallback, turn);
}

function respondFree(text, turn) {
  const lower = text.toLowerCase();
  if (/weekend|holiday|vacation|plan/.test(lower)) {
    return {
      english: 'That sounds nice. What are you going to do first this weekend?',
      korean: '좋겠다. 이번 주말에 가장 먼저 뭐 할 거야?',
      chips: ['I will meet my friends.', 'I am going to sleep in.', 'I will study English.'],
    };
  }
  if (/movie|drama|netflix|series/.test(lower)) {
    return {
      english: 'What kind of movies do you like — action, comedy, or animation?',
      korean: '어떤 영화를 좋아해? 액션, 코미디, 아니면 애니메이션?',
      chips: ['I like action movies.', 'I love animation.', 'I prefer comedies.'],
    };
  }
  if (/job|dream|future|career/.test(lower)) {
    return {
      english: 'That is a great dream. What do you need to learn for it?',
      korean: '멋진 꿈이야. 그 꿈을 위해 무엇을 배워야 할까?',
      chips: ['I need to learn English.', 'I need to practice every day.', 'I need to study design.'],
    };
  }
  if (/weather|rain|sunny|cold|hot|snow/.test(lower)) {
    return {
      english: 'It is cold in Seoul today. What is the weather like where you are?',
      korean: '오늘 서울은 추워. 너 있는 곳 날씨는 어때?',
      chips: ['It is sunny here.', 'It is raining today.', 'It is very cold outside.'],
    };
  }
  if (/korea|seoul|korean|food/.test(lower)) {
    return {
      english: 'Korea is wonderful. What food would you recommend to a visitor?',
      korean: '한국은 정말 멋진 곳이야. 방문객에게 어떤 음식을 추천하고 싶어?',
      chips: ['I recommend kimchi.', 'You should try tteokbokki.', 'Korean BBQ is the best.'],
    };
  }

  const fallback = [
    {
      english: 'Ooh, interesting! Why do you think so?',
      korean: '흥미롭다! 왜 그렇게 생각해?',
      chips: ['Because it is fun.', 'Because it helps me learn.', 'I think it is important.'],
    },
    {
      english: 'Tell me more about that. What happened next?',
      korean: '그것에 대해 더 말해 줘. 그다음엔 어떻게 됐어?',
      chips: ['Then we went home.', 'My friend called me.', 'I do not remember well.'],
    },
    {
      english: 'Ooh, I like your idea. Can you say that in a longer sentence?',
      korean: '좋은 생각이야. 그걸 조금 더 긴 문장으로 말해 볼까?',
      chips: ['I think it is a good idea because it is fun.', 'In my opinion, it is useful.', 'I feel the same way.'],
    },
  ];
  return pick(fallback, turn);
}

function respondTravel(text, turn) {
  const lower = text.toLowerCase();
  if (/passport|here is|here you/.test(lower)) {
    return {
      english: 'Thank you. How many bags are you checking in today?',
      korean: '감사합니다. 오늘 부치실 짐은 몇 개인가요?',
      chips: ['Just one bag, please.', 'Two suitcases.', 'Only a carry-on.'],
    };
  }
  if (/flying to|going to|sydney|jeju|new york|london|paris/.test(lower)) {
    return {
      english: 'Okay! Window or aisle seat?',
      korean: '좋아요. 창가 좌석과 통로 좌석 중 어느 쪽이 좋으세요?',
      chips: ['A window seat, please.', 'An aisle seat, please.', 'Either is fine.'],
    };
  }
  if (/bag|suitcase|luggage|carry/.test(lower)) {
    return {
      english: 'Got it. Your gate is 24 and boarding starts at three ten. Do you have any questions?',
      korean: '알겠습니다. 게이트는 24번이고 탑승은 3시 10분에 시작합니다. 질문 있으신가요?',
      chips: ['Where is gate 24?', 'What time is boarding?', 'No, thank you.'],
    };
  }
  if (/gate|where|how (can|do) i get|direction/.test(lower)) {
    return {
      english: 'Go straight past the duty-free shop, then turn right. It is about a five-minute walk.',
      korean: '면세점을 지나 직진한 뒤 오른쪽으로 도세요. 걸어서 5분쯤 걸립니다.',
      chips: ['Thank you very much.', 'Is it far from here?', 'Could you say that again?'],
    };
  }
  if (/hotel|check ?in|reservation|room|booked/.test(lower)) {
    return {
      english: 'Welcome to the Harbor Hotel. May I have your name and reservation number?',
      korean: '하버 호텔에 오신 걸 환영합니다. 성함과 예약 번호를 말씀해 주시겠어요?',
      chips: ['My name is Jueun Park.', 'The reservation is under Kim.', 'I booked a room for two nights.'],
    };
  }
  if (/taxi|bus|subway|train|ticket/.test(lower)) {
    return {
      english: 'Sure. Where would you like to go? I can take you there in about fifteen minutes.',
      korean: '네. 어디로 가시나요? 15분쯤이면 도착합니다.',
      chips: ['To the city center, please.', 'How much is it?', 'Can you stop here, please?'],
    };
  }
  if (/sightseeing|recommend|visit|tour|museum|beach/.test(lower)) {
    return {
      english: 'I recommend the old market near the river. It is beautiful at sunset. Have you been there?',
      korean: '강 근처의 옛 시장을 추천해요. 해 질 무렵이 정말 아름다워요. 가 본 적 있으세요?',
      chips: ['No, I have never been there.', 'That sounds great.', 'How do I get there?'],
    };
  }
  if (/help|lost|problem|wrong/.test(lower)) {
    return {
      english: 'No problem. Tell me what happened, and I will help you right away.',
      korean: '괜찮아요. 무슨 일인지 말씀해 주시면 바로 도와드릴게요.',
      chips: ['I lost my ticket.', 'My flight was canceled.', 'I left my bag on the bus.'],
    };
  }
  const fallback = [
    {
      english: 'Sure. Is this your first trip here?',
      korean: '네. 이곳은 처음 여행 오신 건가요?',
      chips: ['Yes, it is my first time.', 'No, I come here every year.', 'I am traveling with my family.'],
    },
    {
      english: 'Nice. How long are you staying?',
      korean: '좋아요. 얼마나 머무르실 예정인가요?',
      chips: ['For three days.', 'For a week.', 'Just one night.'],
    },
    {
      english: 'Great. Is there anything else I can help you with?',
      korean: '좋습니다. 더 도와드릴 일이 있을까요?',
      chips: ['No, thank you.', 'Where can I buy a SIM card?', 'Could you call a taxi for me?'],
    },
  ];
  return pick(fallback, turn);
}

function respondBusiness(text, turn) {
  const lower = text.toLowerCase();
  if (/deadline|schedule|on track|delay|late|time/.test(lower)) {
    return {
      english: 'Thanks. So the deadline is still Friday, and nothing is blocking us. Am I right?',
      korean: '감사합니다. 그러면 마감은 여전히 금요일이고 막힌 부분은 없다는 말씀이시죠?',
      chips: ['Yes, that is correct.', 'We may need one more day.', 'The design team is still reviewing it.'],
    };
  }
  if (/budget|cost|price|expensive|spend/.test(lower)) {
    return {
      english: 'Got it. Could you send me the exact numbers by email today?',
      korean: '알겠습니다. 오늘 이메일로 정확한 수치를 보내 주시겠어요?',
      chips: ['Sure, I will send it this afternoon.', 'The total is about two thousand dollars.', 'I need approval from my manager first.'],
    };
  }
  if (/meeting|call|zoom|present|agenda/.test(lower)) {
    return {
      english: 'Okay, let us move the meeting to two o\'clock and share the agenda beforehand.',
      korean: '좋습니다. 회의를 2시로 옮기고 안건은 미리 공유하죠.',
      chips: ['Two o\'clock works for me.', 'I will prepare the slides.', 'Can we do it tomorrow instead?'],
    };
  }
  if (/client|customer|partner|contract|proposal/.test(lower)) {
    return {
      english: 'Good progress. What did the client say about the proposal?',
      korean: '진행이 좋네요. 고객은 제안서에 대해 뭐라고 했나요?',
      chips: ['They liked the idea.', 'They asked for a lower price.', 'They will reply by Monday.'],
    };
  }
  if (/team|colleague|staff|hire|member/.test(lower)) {
    return {
      english: 'Thanks for the update. Does the team need any extra support from us?',
      korean: '공유해 주셔서 감사합니다. 팀에 추가 지원이 필요할까요?',
      chips: ['We need one more designer.', 'The team is fine for now.', 'I will let you know by Friday.'],
    };
  }
  if (/report|draft|data|review|feedback/.test(lower)) {
    return {
      english: 'Awesome. Could you walk me through the key results in three sentences?',
      korean: '좋아요. 핵심 결과를 세 문장으로 설명해 주시겠어요?',
      chips: ['Sales grew by ten percent.', 'We reached our first goal.', 'We found two problems to fix.'],
    };
  }
  const fallback = [
    {
      english: 'Understood. What is the next step from your side?',
      korean: '알겠습니다. 그쪽에서 다음 단계는 무엇인가요?',
      chips: ['I will contact the client today.', 'We will finish the draft by Wednesday.', 'I need your approval first.'],
    },
    {
      english: 'That makes sense. Who else should join this discussion?',
      korean: '일리 있는 말씀이네요. 이 논의에 누가 더 참여하면 좋을까요?',
      chips: ['The marketing team should join.', 'Just the two of us is enough.', 'Let us ask the manager.'],
    },
    {
      english: 'Thank you. Could you summarize that in one sentence for the team?',
      korean: '감사합니다. 팀을 위해 한 문장으로 정리해 주시겠어요?',
      chips: ['We are on schedule and under budget.', 'We need more time for testing.', 'The client is happy with the result.'],
    },
  ];
  return pick(fallback, turn);
}

function respondInterview(text, turn) {
  const lower = text.toLowerCase();
  if (/experience|worked|worked at|years|intern|part-time/.test(lower)) {
    return {
      english: 'Interesting. What was the most difficult situation you faced there, and how did you handle it?',
      korean: '흥미롭네요. 그곳에서 가장 어려웠던 상황은 무엇이었고, 어떻게 해결하셨나요?',
      chips: ['A customer was very angry, so I listened first.', 'We had too little time, so I made a plan.', 'I asked my team for help.'],
    };
  }
  if (/strength|good at|strong|skill/.test(lower)) {
    return {
      english: 'Nice. Can you give me a specific example of that strength at work or school?',
      korean: '좋습니다. 그 강점을 일이나 학교에서 보여 준 구체적인 예를 말씀해 주시겠어요?',
      chips: ['I organized a group project last semester.', 'I solved a customer complaint alone.', 'I taught English to younger students.'],
    };
  }
  if (/weak|weakness|improve|afraid|difficult/.test(lower)) {
    return {
      english: 'Thank you for being honest. What are you doing to improve that?',
      korean: '솔직하게 말씀해 주셔서 감사합니다. 그것을 개선하기 위해 무엇을 하고 계신가요?',
      chips: ['I practice speaking every day.', 'I ask for feedback often.', 'I am taking an online course.'],
    };
  }
  if (/team|together|group|help/.test(lower)) {
    return {
      english: 'How do you usually deal with a teammate who disagrees with you?',
      korean: '팀원이 자신과 의견이 다를 때 보통 어떻게 하시나요?',
      chips: ['I listen to their reason first.', 'I suggest we test both ideas.', 'I ask the leader to decide.'],
    };
  }
  if (/company|why|interest|apply|job/.test(lower)) {
    return {
      english: 'Why do you want to work with our company specifically?',
      korean: '특히 우리 회사에서 일하고 싶은 이유는 무엇인가요?',
      chips: ['I like your products.', 'I want to grow with a global team.', 'Your values match mine.'],
    };
  }
  if (/salary|pay|money|benefit/.test(lower)) {
    return {
      english: 'We can discuss that later. For now, do you have any questions for me?',
      korean: '그 부분은 나중에 이야기하죠. 지금은 저에게 궁금한 점이 있나요?',
      chips: ['What does a typical day look like?', 'How is the team organized?', 'When will I hear the result?'],
    };
  }
  const fallback = [
    {
      english: 'Thank you. What do you hope to learn in your first year here?',
      korean: '감사합니다. 이곳에서 첫해에 무엇을 배우고 싶으신가요?',
      chips: ['I want to learn how to lead a project.', 'I want to improve my English.', 'I want to understand the customers better.'],
    },
    {
      english: 'Nice. Where do you see yourself in five years?',
      korean: '좋습니다. 5년 뒤 자신의 모습은 어떨 것 같나요?',
      chips: ['I want to be a team leader.', 'I hope to be an expert in my field.', 'I want to keep learning new skills.'],
    },
    {
      english: 'One more question. How do you handle stress?',
      korean: '마지막 질문입니다. 스트레스는 어떻게 관리하시나요?',
      chips: ['I make a list and do one thing at a time.', 'I take a short walk and come back.', 'I talk with my teammates.'],
    },
  ];
  return pick(fallback, turn);
}

const GRAMMAR_TARGETS = [
  { prompt: 'Now write one sentence with "because".', ko: '이번엔 because 를 넣어 한 문장 써 봐.' },
  { prompt: 'Try one sentence with "if".', ko: 'if 를 넣어 한 문장 써 볼까?' },
  { prompt: 'Make a sentence using the past tense about last weekend.', ko: '지난 주말 일을 과거형으로 한 문장 써 봐.' },
  { prompt: 'Write a sentence comparing two things with "than".', ko: 'than 을 써서 두 가지를 비교하는 문장을 써 봐.' },
  { prompt: 'Use "who" to describe a person in one sentence.', ko: 'who 를 써서 사람을 설명하는 문장을 써 봐.' },
];

function respondGrammar(text, turn) {
  const lower = text.toLowerCase();
  if (/because/.test(lower)) {
    return {
      english: 'Nice. Now add one more reason and connect it with "and".',
      korean: '좋아. 이번엔 이유를 하나 더 붙여서 and 로 이어 봐.',
      chips: ['I like English because it is fun, and it helps me travel.', 'I study every day because I have a test, and I want a good score.'],
    };
  }
  if (/^if\b|\bif\b/.test(lower)) {
    return {
      english: 'Good try. Remember: use the present tense after "if" for the future. Now make a sentence with "when".',
      korean: '좋아. 미래 이야기일 때 if 뒤에는 현재형을 쓴다는 점 기억해. 이번엔 when 으로 문장을 만들어 봐.',
      chips: ['When I get home, I will do my homework.', 'I feel happy when I meet my friends.'],
    };
  }
  if (/yesterday|last (night|week|weekend)|ago/.test(lower)) {
    return {
      english: 'Good. Now write the same idea as a negative sentence.',
      korean: '좋아. 이번엔 같은 내용을 부정문으로 써 봐.',
      chips: ["I didn't go to the park yesterday.", "I didn't watch TV last night."],
    };
  }
  if (/than/.test(lower)) {
    return {
      english: 'Awesome. Now use "the most" to compare three things.',
      korean: '멋져. 이번엔 the most 를 써서 세 가지를 비교해 봐.',
      chips: ['English is the most interesting subject.', 'This is the most beautiful park in my city.'],
    };
  }
  if (/who/.test(lower)) {
    return {
      english: 'Awesome. One last one: make a sentence with "although".',
      korean: '완벽해. 마지막으로 although 로 문장을 만들어 봐.',
      chips: ['Although it was raining, I went outside.', 'Although I was tired, I finished my homework.'],
    };
  }
  const target = pick(GRAMMAR_TARGETS, turn) || GRAMMAR_TARGETS[0];
  return {
    english: target.prompt,
    korean: target.ko,
    chips: ['I like English because it is fun.', 'If I study hard, I will pass the test.', 'I went to the movies last weekend.'],
  };
}

const RESPONDERS = {
  intro: respondIntro,
  travel: respondTravel,
  cafe: respondCafe,
  school: respondSchool,
  business: respondBusiness,
  interview: respondInterview,
  grammar: respondGrammar,
  free: respondFree,
};

function praiseFor(issues) {
  if (!issues.length) return 'Perfect sentence!';
  if (issues.length === 1) return 'Nice try! I said the natural sentence — repeat after me.';
  return 'Good effort! Listen to the natural sentence and say it with me.';
}

/* 내장 엔진용 한국어 → 영어 에코 (외부 AI 가 없을 때도 "Oh, you meant '...'!" 로 부드럽게 잇는다) */
const KO_ECHO_BANK = [
  { re: /배고|배가\s*고/, en: "I'm hungry.", q: 'Are you hungry now?' },
  { re: /피곤|졸려/, en: "I'm tired.", q: 'Did you sleep well last night?' },
  { re: /좋아해|좋아요|좋아$/, en: 'I like it.', q: 'What do you like about it?' },
  { re: /싫어|싫어요/, en: "I don't like it.", q: 'Why don\'t you like it?' },
  { re: /모르|몰라/, en: "I don't know.", q: 'That\'s okay — let\'s find out together.' },
  { re: /괜찮아|괜찮아요/, en: "I'm okay.", q: 'Good to hear! How is your day going?' },
  { re: /반가워|반가워요/, en: 'Nice to meet you.', q: 'Where are you from?' },
  { re: /고마워|감사/, en: 'Thank you.', q: 'You\'re welcome! What would you like to talk about?' },
  { re: /사랑해/, en: 'I love you.', q: 'That\'s sweet! Who do you love the most?' },
  { re: /행복해|기뻐/, en: "I'm happy.", q: 'What made you happy today?' },
  { re: /심심해/, en: "I'm bored.", q: 'What do you usually do when you are bored?' },
  { re: /바빠/, en: "I'm busy.", q: 'What are you busy with these days?' },
  { re: /잘\s*지내|잘지내/, en: "I'm good.", q: 'What have you been doing lately?' },
  { re: /이름은?\s*([가-힣A-Za-z]{1,12})/, en: '', q: 'Nice to meet you! How old are you?' },
];

function echoFromKorean(text) {
  const raw = String(text || '');
  for (const entry of KO_ECHO_BANK) {
    const m = raw.match(entry.re);
    if (!m) continue;
    if (!entry.en) {
      const name = String(m[1] || '').replace(/(이에요|예요|입니다|이라고|라고|이야|야|은|는|이|가)$/g, '').trim();
      const okName = name && !/[가-힣]{3,}/.test(name);
      return {
        en: okName ? `My name is ${name}.` : 'My name is Jueun.',
        q: entry.q,
      };
    }
    return { en: entry.en, q: entry.q };
  }
  return null;
}

/**
 * 교정 결과를 반영해 튜터의 다음 영어 질문을 만든다.
 *  · 메아리 교정(Echo Correction): 틀린 문장은 "Wrong!" 없이 올바른 문장을 자연스럽게 되받아 말한다.
 *  · 한국어로 말해도 "Oh, you meant '...'!" 로 영어로 부드럽게 이어 준다.
 * @returns {{english:string, korean:string, chips:string[], praise:string, coachTip:string|null}}
 */
export function buildTutorTurn({ scenarioId = 'intro', turnIndex = 0, studentText = '', correction = null }) {
  const scenario = getScenario(scenarioId);
  const corrected = correction?.corrected || studentText;
  const issues = correction?.issues || [];
  const tips = correction?.tips || [];

  // 오늘/내일/어제 날짜·요일·시각 질문 — LLM 실패로 내장 엔진까지 왔을 때도 정확히 답한다 (2026-12-26)
  if (isDateQuestion(studentText)) {
    return {
      english: buildDateReply(studentText, 'en'),
      korean: buildDateReply(studentText, 'ko'),
      chips: (scenario.chips || []).slice(0, 3),
      praise: '',
      coachTip: '한국 시간(Asia/Seoul) 기준 오늘이에요.',
    };
  }

  if (correction?.isKorean || /[가-힣]/.test(String(studentText || ''))) {
    const echo = echoFromKorean(studentText || correction?.original);
    if (echo?.en) {
      const chips = [echo.en];
      for (const chip of scenario.chips || []) {
        if (chips.length >= 3) break;
        if (!chips.some((c) => c.toLowerCase() === chip.toLowerCase())) chips.push(chip);
      }
      return {
        english: `Oh, you meant "${echo.en}"! Let's say it together in English. ${echo.q}`,
        korean: `아, "${echo.en}"라는 뜻이구나! 한국어로 말해도 괜찮아 — 영어로는 이렇게 말해. ${echo.q}`,
        chips,
        praise: '',
        coachTip: '영어로 한 번 따라 말해 보면 더 잘 기억에 남아요.',
        echo: echo.en,
      };
    }
    const fallbackChips = (scenario.chips || []).slice(0, 3);
    const firstChip = fallbackChips[0] || 'I like playing games.';
    return {
      english: `Oh, you meant it in Korean! That's okay — let's say it in English together. You can say: "${firstChip}" Now, what would you like to tell me?`,
      korean: `아, 한국어로 말했구나! 괜찮아 — 영어로 같이 말해 보자. "${firstChip}" 처럼 말할 수 있어. 그럼 무슨 말을 하고 싶었어?`,
      chips: fallbackChips,
      praise: '',
      coachTip: '한국어로 말해도 괜찮아요. Ava가 영어로 바꿔 줄게요.',
      echo: '',
    };
  }

  const responder = RESPONDERS[scenario.id] || respondIntro;
  const reply = responder(corrected, turnIndex) || {
    english: scenario.opener,
    korean: scenario.opener_ko,
    chips: scenario.chips,
  };
  const coachTip = tips.length ? tips[0] : (issues.length ? (issues[0].why || null) : null);
  /* 메아리 교정 — 틀린 부분이 있으면 올바른 문장을 먼저 자연스럽게 되받아 말한다 */
  const headedEnglish = issues.length && corrected
    ? `Oh, you mean "${corrected}"! ${reply.english}`
    : reply.english;
  const headedKorean = issues.length && corrected
    ? `아, "${corrected}"라고 말하는 거구나! ${reply.korean}`
    : reply.korean;

  return {
    english: headedEnglish,
    korean: headedKorean,
    chips: reply.chips,
    praise: praiseFor(issues),
    coachTip,
  };
}

/** 학생 첫 화면용 인사 메시지 — 기억이 있으면 "Hi! Last time you talked about ..." 로 잇는다 */
export function buildOpening(scenarioId, memory = null) {
  const s = getScenario(scenarioId);
  if (scenarioId === 'intro' && memory) {
    const greeting = buildMemoryGreeting(s, memory);
    if (greeting) return greeting;
  }
  return {
    english: s.opener,
    korean: s.opener_ko,
    chips: s.chips,
  };
}

/** 브라우저(과금 없음)에서 동작하는 엔진인지 — 항상 true (내장 엔진) */
export function isLocalEngineActive() {
  return true;
}

/* ───────────────── 4. 원장님 프리미엄 기능 ON/OFF (브라우저 저장) ───────────────── */

const SETTINGS_KEY = 'playon_ai_tutor_settings_v1';
const EVENT = 'playon:ai-tutor-settings';

function readAll() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function writeAll(next) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch (e) {
    /* 저장 실패 시에도 화면은 동작 */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
}

/** 학원별 AI 아바타 튜터 사용 여부 (기본: 켜짐 — 시범 학원은 바로 체험 가능) */
export function isAiTutorEnabled(academyId) {
  if (!academyId) return true;
  const all = readAll();
  if (academyId in all) return !!all[academyId];
  return true;
}

export function setAiTutorEnabled(academyId, enabled) {
  if (!academyId) return;
  const all = readAll();
  all[academyId] = !!enabled;
  writeAll(all);
}

export function onAiTutorSettingsChange(handler) {
  if (typeof window === 'undefined') return () => {};
  const listener = () => handler(readAll());
  window.addEventListener(EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

/* ───────────────── 5. 공개 체험 5회 제한 (비로그인 체험자) ───────────────── */

const TRIAL_KEY = 'playon_ai_tutor_guest_trial_v1';
const TRIAL_EVENT = 'playon:ai-tutor-trial';

/** 공개(비로그인) 체험에서 쓸 수 있는 대화 횟수 */
export const GUEST_TRIAL_LIMIT = 5;

function readTrial() {
  if (typeof window === 'undefined') return { used: 0 };
  try {
    const raw = window.localStorage.getItem(TRIAL_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const used = Number(parsed && parsed.used);
    return { used: Number.isFinite(used) && used > 0 ? Math.floor(used) : 0 };
  } catch (e) {
    return { used: 0 };
  }
}

function writeTrial(next) {
  if (typeof window === 'undefined') return next;
  try {
    window.localStorage.setItem(TRIAL_KEY, JSON.stringify(next));
  } catch (e) {
    /* 저장 실패 시에도 화면은 동작 */
  }
  window.dispatchEvent(new CustomEvent(TRIAL_EVENT, { detail: next }));
  return next;
}

/** 지금까지 쓴 공개 체험 횟수 (브라우저 저장, 최대 GUEST_TRIAL_LIMIT) */
export function getGuestTrialUsed() {
  return readTrial().used;
}

/** 남은 공개 체험 횟수 */
export function getGuestTrialRemaining() {
  return Math.max(0, GUEST_TRIAL_LIMIT - getGuestTrialUsed());
}

/** 체험 1턴 사용 — 사용 후 누적 횟수를 돌려준다 */
export function addGuestTrialTurn() {
  const used = Math.min(GUEST_TRIAL_LIMIT, readTrial().used + 1);
  writeTrial({ used });
  return used;
}

/** 체험 횟수 초기화 (검증·시연용) */
export function resetGuestTrial() {
  writeTrial({ used: 0 });
  return 0;
}

export function onGuestTrialChange(handler) {
  if (typeof window === 'undefined') return () => {};
  const listener = () => handler(readTrial());
  window.addEventListener(TRIAL_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(TRIAL_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}
