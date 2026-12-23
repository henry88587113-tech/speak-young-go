/**
 * seedData.js — 로컬(정적) 배포용 기본 데이터.
 *
 * Base44 서버가 없으므로, 화면이 빈 상태로 보이지 않도록
 * 앱 구조에 맞는 데모 사용자·학습 기록·공지·교재 목록을 만들어 넣는다.
 * 실제 운영 데이터가 아니라 화면 확인용 예시 데이터이며,
 * 관리자 화면에서 자유롭게 추가·수정·삭제할 수 있다.
 */

import { getWebzinePages, WEBZINE_SEED_REV } from './webzinePages.js';
import { WEBZINES_LEGACY } from './webzinesLegacy.js';

const DAY = 24 * 60 * 60 * 1000;

// 내장 웹진 6권의 쪽 수 (표지 1 + 학습 7)
const WEBZINE_PAGE_COUNT = { 'a1-1': 8, 'a1-2': 8, 'a2-1': 8, 'a2-2': 8, 'b1-1': 8, 'b2-1': 8 };
const webzinePageCount = (slug) => WEBZINE_PAGE_COUNT[slug] || 8;

function iso(daysAgo, hour = 19, minute = 10) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function dateOnly(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export const DEMO_USERS = [
  {
    id: 'u_demo_learner',
    email: 'haneul@younggo.kr',
    full_name: '이하늘',
    role: 'user',
    profile: {
      primary_role: 'learner',
      approval_status: 'approved',
      display_name: '이하늘',
      nickname: '하늘',
      level: 3,
      school_type: '중학생',
      school_name: '영고중학교',
      total_score: 18450,
      games_completed: 42,
      streak_days: 6,
      accuracy_word: 88,
      accuracy_sentence: 81,
      accuracy_pattern: 76,
      accuracy_shadowing: 69,
      ranking_public: true,
    },
  },
  {
    id: 'u_demo_admin',
    email: 'henry7113@gmail.com',
    full_name: '성헌',
    role: 'admin',
    profile: {
      primary_role: 'admin',
      approval_status: 'approved',
      display_name: '성헌 (최고관리자)',
      nickname: '성헌',
      level: 5,
      total_score: 0,
      games_completed: 0,
      streak_days: 0,
      ranking_public: false,
    },
  },
  {
    id: 'u_demo_instructor',
    email: 'jieun@younggo.kr',
    full_name: '김지은',
    role: 'user',
    profile: {
      primary_role: 'instructor',
      approval_status: 'approved',
      display_name: '김지은 선생님',
      nickname: '지은쌤',
      level: 5,
      ranking_public: false,
    },
  },
  {
    id: 'u_demo_parent',
    email: 'jeongmin@younggo.kr',
    full_name: '이정민',
    role: 'user',
    profile: {
      primary_role: 'parent',
      approval_status: 'approved',
      display_name: '이정민 (하늘 학부모)',
      nickname: '하늘맘',
      level: 1,
      ranking_public: false,
    },
  },
];

const LEARNER_ROWS = [
  { id: 'u_l02', name: '김민준', nickname: '민준', level: 4, score: 21300, acc: 92, games: 51 },
  { id: 'u_l03', name: '박서연', nickname: '서연', level: 4, score: 19870, acc: 90, games: 47 },
  { id: 'u_l04', name: '최지우', nickname: '지우', level: 3, score: 15240, acc: 84, games: 36 },
  { id: 'u_l05', name: '정도윤', nickname: '도윤', level: 2, score: 11250, acc: 79, games: 28 },
  { id: 'u_l06', name: '한예은', nickname: '예은', level: 2, score: 8940, acc: 74, games: 22 },
  { id: 'u_l07', name: '오시우', nickname: '시우', level: 1, score: 4300, acc: 66, games: 11 },
];

export function buildSeed() {
  const users = [];
  const profiles = [];

  for (const u of DEMO_USERS) {
    users.push({
      id: u.id,
      email: u.email,
      full_name: u.full_name,
      role: u.role,
      created_date: iso(40),
    });
    profiles.push({
      id: `up_${u.id}`,
      user_id: u.id,
      email: u.email,
      created_date: iso(40),
      ...u.profile,
    });
  }

  for (const l of LEARNER_ROWS) {
    users.push({
      id: l.id,
      email: `${l.id}@younggo.kr`,
      full_name: l.name,
      role: 'user',
      created_date: iso(35),
    });
    profiles.push({
      id: `up_${l.id}`,
      user_id: l.id,
      display_name: l.name,
      nickname: l.nickname,
      primary_role: 'learner',
      approval_status: 'approved',
      level: l.level,
      school_type: l.level >= 3 ? '중학생' : '초등학생',
      total_score: l.score,
      games_completed: l.games,
      streak_days: Math.max(1, 9 - l.level),
      accuracy_word: l.acc,
      accuracy_sentence: Math.max(40, l.acc - 6),
      accuracy_pattern: Math.max(35, l.acc - 11),
      accuracy_shadowing: Math.max(30, l.acc - 16),
      ranking_public: true,
      created_date: iso(35),
    });
  }

  // 학부모-자녀 연결
  const parentLinks = [
    {
      id: 'pcl_001',
      parent_id: 'u_demo_parent',
      parent_name: '이정민',
      learner_id: 'u_demo_learner',
      learner_name: '이하늘',
      status: 'accepted',
      created_date: iso(30),
    },
  ];

  // 강사 프로필
  const instructorProfiles = [
    {
      id: 'ip_001',
      instructor_id: 'u_demo_instructor',
      user_id: 'u_demo_instructor',
      display_name: '김지은 선생님',
      academy_name: '영고 영어교실',
      subject: '영어',
      introduction: '게임으로 배우는 영어, 10년 차 중등 영어 강사입니다.',
      approval_status: 'approved',
      submitted_at: iso(20),
      approved_at: iso(19),
      created_date: iso(20),
    },
  ];

  // 학습 기록 — 랭킹·대시보드·게임허브 통계에 쓰인다.
  const gameTypes = [
    'image_click', 'card_flip', 'typing', 'spelling', 'fill_blank', 'sentence_order',
    'pattern', 'timed_quiz', 'pattern_training', 'shadowing', 'vocab_match', 'synonym_hunt',
    'context_vocab', 'mock_exam', 'pattern_expansion',
  ];
  const learners = [
    { id: 'u_demo_learner', name: '이하늘' },
    ...LEARNER_ROWS.map((l) => ({ id: l.id, name: l.name })),
  ];
  const learningResults = [];
  let seq = 1;
  learners.forEach((l, li) => {
    const count = li === 0 ? 26 : 18 - li;
    for (let i = 0; i < count; i += 1) {
      const game = gameTypes[(i + li) % gameTypes.length];
      const total = 10;
      const correct = Math.max(4, total - ((i + li) % 4));
      const accuracy = Math.round((correct / total) * 100);
      const daysAgo = (i * 2 + li) % 30;
      learningResults.push({
        id: `lr_${String(seq).padStart(3, '0')}`,
        user_id: l.id,
        user_name: l.name,
        game_type: game,
        game_session_id: `seed_session_${seq}`,
        score: correct * 100 + (i % 3) * 50,
        accuracy,
        correct_count: correct,
        total_count: total,
        questions_correct: correct,
        questions_total: total,
        played_at: iso(daysAgo, 17 + (i % 5), (i * 7) % 60),
        completed_date: iso(daysAgo),
        duration_minutes: 2 + (i % 4),
        time_spent_seconds: 90 + (i % 7) * 20,
        wrong_words: [],
        is_exam: game === 'timed_quiz' || game === 'mock_exam',
        grade: accuracy >= 90 ? 'A' : accuracy >= 80 ? 'B' : accuracy >= 70 ? 'C' : 'D',
        level: String(1 + (li % 3)),
        ranking_eligible: true,
        created_date: iso(daysAgo),
      });
      seq += 1;
    }
  });

  const news = [
    {
      id: 'news_001',
      title_ko: '영고클릭 신규 게임 3종 업데이트',
      title_en: 'Three new games added to YoungGo Click',
      summary: '문장 늘리기·동의어 찾기·문맥 어휘 게임이 새로 추가되었습니다.',
      content: '영고클릭에 새로운 게임 3종이 추가되었습니다.\n\n- 문장 늘리기: 짧은 문장에 표현을 더해 긴 문장을 만드는 훈련\n- 동의어 찾기: 뜻이 비슷한 단어를 빠르게 찾는 훈련\n- 문맥 어휘: 문장 속 상황에 맞는 단어를 고르는 훈련\n\n게임 허브에서 바로 시작해 보세요.',
      category: '업데이트',
      is_public: true,
      published_date: dateOnly(2),
      created_date: iso(2),
    },
    {
      id: 'news_002',
      title_ko: '12월 학습 챌린지 안내',
      summary: '이번 달 20게임 완주하면 특별 배지를 드립니다.',
      content: '12월 한 달 동안 게임 20회를 완주한 학습자에게 특별 배지를 드립니다.\n학습 기록은 마이페이지에서 확인할 수 있습니다.',
      category: '이벤트',
      is_public: true,
      published_date: dateOnly(6),
      created_date: iso(6),
    },
    {
      id: 'news_003',
      title_ko: '학부모 대시보드 사용 안내',
      summary: '자녀의 학습 현황을 한눈에 확인하세요.',
      content: '학부모 계정으로 로그인하면 자녀의 게임별 정확도와 학습 시간을 확인할 수 있습니다.',
      category: '안내',
      is_public: true,
      published_date: dateOnly(12),
      created_date: iso(12),
    },
    {
      id: 'news_004',
      title_ko: '웹교재실 오픈 준비 중',
      summary: '레벨별 영어 교재를 웹에서 바로 읽을 수 있는 공간을 준비하고 있습니다.',
      content: '웹교재실에서는 레벨별 교재를 웹에서 바로 읽고, 듣기 학습까지 이어서 할 수 있습니다.',
      category: '안내',
      is_public: true,
      published_date: dateOnly(20),
      created_date: iso(20),
    },
  ];

  const notices = [
    {
      id: 'notice_001',
      title: '서비스 점검 안내 (매주 월요일 02:00~03:00)',
      content: '보다 안정적인 서비스 제공을 위해 매주 월요일 새벽에 정기 점검이 진행됩니다.',
      is_active: true,
      created_date: iso(9),
    },
    {
      id: 'notice_002',
      title: '개인정보 처리방침 개정 안내',
      content: '개인정보 처리방침이 개정되었습니다. 자세한 내용은 개인정보 처리방침 페이지를 확인해 주세요.',
      is_active: true,
      created_date: iso(15),
    },
  ];

  // 웹교재 목록 (표지·원문 링크는 관리자 화면에서 등록)
  const COVER_BASE = 'https://henry88587113-tech.github.io/speak-young-go/covers/';
  const webzines = [
    {
      slug: 'a1-1', title: '영고 잉글리시 A1-1 · 기초 문장 만들기', level: 'A1', sublevel: 'A1-1', category: '문장', access_type: 'free',
      description: '나를 소개하고, 묻고 답하고, 어제와 내일을 말하는 21문장. be동사부터 미래 표현까지 한 권으로 익힙니다.',
    },
    {
      slug: 'a1-2', title: '영고 잉글리시 A1-2 · 일상 단어 300', level: 'A1', sublevel: 'A1-2', category: '단어', access_type: 'free',
      description: '가족·음식·학교·집·날씨·감정·시간, 하루에 쓰는 단어를 예문과 함께 익히는 기초 어휘 교재입니다.',
    },
    {
      slug: 'a2-1', title: '영고 잉글리시 A2-1 · 짧은 대화 익히기', level: 'A2', sublevel: 'A2-1', category: '회화', access_type: 'sample',
      description: '인사·길 묻기·가게·전화·약속·부탁·사과까지, 실제로 주고받는 짧은 대화 21장면을 익힙니다.',
    },
    {
      slug: 'a2-2', title: '영고 잉글리시 A2-2 · 시제와 문장 패턴', level: 'A2', sublevel: 'A2-2', category: '문법', access_type: 'sample',
      description: '현재·진행·과거·미래·현재완료와 조동사·비교까지, 시간을 바꿔 말하는 문장 패턴을 정리합니다.',
    },
    {
      slug: 'b1-1', title: '영고 잉글리시 B1-1 · 독해 첫걸음', level: 'B1', sublevel: 'B1-1', category: '독해', access_type: 'paid',
      description: '중심 생각·원인과 결과·지시어·사실과 의견·요약까지, 글을 읽는 일곱 가지 열쇠를 배웁니다.',
    },
    {
      slug: 'b2-1', title: '영고 잉글리시 B2-1 · 긴 문장 읽기', level: 'B2', sublevel: 'B2-1', category: '독해', access_type: 'paid',
      description: '관계대명사·분사구문·수동태·가정법으로 길어진 문장을 덩어리로 끊어 읽는 힘을 기릅니다.',
    },
    {
      // 실제 Heyzine 플립북으로 바로 열리는 교재 (원본 저장소 문서에서 확인된 링크)
      slug: 'beginner2', title: '영고잉글리시 Beginner 2 (개정판)', level: 'A1', sublevel: 'Beginner 2', category: '회화', access_type: 'free',
      description: 'Daily Speaking Patterns — 일상에서 쓰는 말하기 패턴을 그림과 함께 익히는 기초 회화 교재입니다. (원본 웹진 48쪽)',
      full_url: 'https://heyzine.com/flip-book/88007cd81f.html',
      total_pages: 48,
      no_cover_image: true,
    },
  ].map((w, i) => ({
    id: `wz_${String(i + 1).padStart(3, '0')}`,
    title: w.title,
    description: w.description || `${w.level} 단계 · ${w.category} 교재입니다.`,
    level: w.level,
    sublevel: w.sublevel,
    category: w.category,
    keywords: [w.level, w.sublevel, w.category, '영어', '영고'],
    access_type: w.access_type,
    // 표지는 관리자 등록 이미지 → Heyzine 자동 썸네일 → 그라데이션 순서로 쓰인다.
    cover_image_url: w.no_cover_image ? '' : `${COVER_BASE}${w.slug}.png`,
    // 실제 Heyzine 링크가 있는 교재만 full_url 을 갖는다 (카드의 '교재 열기' → Heyzine 플립북)
    full_url: w.full_url || '',
    total_pages: w.total_pages || (webzinePageCount(w.slug) || 8),
    // 내장 교재의 책 속 페이지 (플립북 뷰어가 좌우로 펼쳐 보여 준다)
    pages: getWebzinePages(`wz_${String(i + 1).padStart(3, '0')}`) || [],
    seed_rev: WEBZINE_SEED_REV,
    is_published: true,
    is_deleted: false,
    sort_order: i + 1,
    view_count: 40 + i * 17,
    like_count: 5 + i * 3,
    created_date: iso(30 - i),
  }));

  // 구버전(Base44) 영고 DB 이식 웹진 13권 — Heyzine 플립북 링크(full_url)와 메타데이터를 그대로 옮겼다.
  // (표지·설명·레벨·키워드 / 책 속 pages 는 없음 → 카드에서 Heyzine 뷰어로 열린다)
  const legacyWebzines = WEBZINES_LEGACY.map((w) => ({
    ...w,
    keywords: (Array.isArray(w.keywords) && w.keywords.length)
      ? w.keywords
      : [w.level, w.sublevel, w.category, '영어', '영고'].filter(Boolean),
    cover_image_url: w.cover_image_url || '',
    full_url: w.full_url || '',
    pages: [],
    seed_rev: WEBZINE_SEED_REV,
    is_published: true,
    is_deleted: false,
    like_count: 0,
  }));
  webzines.push(...legacyWebzines);

  // 숙제 / 완료 기록
  const homework = [
    {
      id: 'hw_001',
      instructor_id: 'u_demo_instructor',
      instructor_name: '김지은 선생님',
      learner_id: 'u_demo_learner',
      title: '이번 주 단어 게임 3회 완주',
      description: '이미지 단어 맞추기, 카드 뒤집기, 타이핑 연습을 각 1회씩 완주하세요.',
      due_date: dateOnly(-3),
      is_active: true,
      created_date: iso(4),
    },
    {
      id: 'hw_002',
      instructor_id: 'u_demo_instructor',
      instructor_name: '김지은 선생님',
      learner_id: 'u_demo_learner',
      title: '문장 순서 맞추기 10문장',
      description: '문장 순서 맞추기 게임을 10문장 이상 풀어 보세요.',
      due_date: dateOnly(-1),
      is_active: true,
      created_date: iso(2),
    },
  ];

  const homeworkCompletions = [
    {
      id: 'hwc_001',
      homework_id: 'hw_001',
      learner_id: 'u_demo_learner',
      learner_name: '이하늘',
      completed_at: iso(1),
      score: 900,
      created_date: iso(1),
    },
  ];

  const attendance = [
    { id: 'att_001', learner_id: 'u_demo_learner', learner_name: '이하늘', class_date: dateOnly(1), status: 'present', created_date: iso(1) },
    { id: 'att_002', learner_id: 'u_demo_learner', learner_name: '이하늘', class_date: dateOnly(3), status: 'present', created_date: iso(3) },
    { id: 'att_003', learner_id: 'u_demo_learner', learner_name: '이하늘', class_date: dateOnly(5), status: 'late', created_date: iso(5) },
  ];

  const diary = [
    {
      id: 'diary_001',
      user_id: 'u_demo_learner',
      user_name: '이하늘',
      title: '오늘의 영어 일기',
      content: 'Today I studied English with games. My favorite game is card flip. I learned ten new words.',
      korean: '오늘 나는 게임으로 영어를 공부했다. 내가 가장 좋아하는 게임은 카드 뒤집기다. 나는 새로운 단어 열 개를 배웠다.',
      word_count: 22,
      created_date: iso(1),
    },
    {
      id: 'diary_002',
      user_id: 'u_demo_learner',
      user_name: '이하늘',
      title: '주말 계획',
      content: 'This weekend I will visit my grandmother. We will eat delicious food together.',
      korean: '이번 주말에 나는 할머니를 방문할 것이다. 우리는 함께 맛있는 음식을 먹을 것이다.',
      word_count: 15,
      created_date: iso(4),
    },
  ];

  const notifications = [
    {
      id: 'ntf_001',
      user_id: 'u_demo_learner',
      title: '새 숙제가 도착했어요',
      message: '김지은 선생님이 숙제를 새로 냈습니다. 숙제를 확인해 보세요.',
      type: 'homework',
      is_read: false,
      created_date: iso(2),
    },
    {
      id: 'ntf_002',
      user_id: 'u_demo_learner',
      title: '연속 학습 6일째!',
      message: '오늘도 게임을 완주하고 연속 학습 기록을 이어 가세요.',
      type: 'streak',
      is_read: false,
      created_date: iso(1),
    },
  ];

  // ---------------- 듣고 따라 말하기 교재 ----------------
  const listeningPagesA1 = [
    {
      title: 'P0001 · I will ___',
      description: '미래를 말하는 가장 기본 패턴',
      sentences: [
        ['I will study English today.', '나는 오늘 영어를 공부할 것이다.'],
        ['I will eat lunch with my friends.', '나는 친구들과 점심을 먹을 것이다.'],
        ['I will sleep early tonight.', '나는 오늘 밤 일찍 잘 것이다.'],
        ['I will read this book tomorrow.', '나는 내일 이 책을 읽을 것이다.'],
      ],
    },
    {
      title: 'P0002 · She likes ___',
      description: '좋아하는 것을 말하는 패턴',
      sentences: [
        ['She likes apples.', '그녀는 사과를 좋아한다.'],
        ['She likes music.', '그녀는 음악을 좋아한다.'],
        ['She likes playing games.', '그녀는 게임하는 것을 좋아한다.'],
        ['She likes reading books.', '그녀는 책 읽는 것을 좋아한다.'],
      ],
    },
    {
      title: 'P0003 · Can you ___?',
      description: '부탁하고 질문하는 패턴',
      sentences: [
        ['Can you help me?', '나를 도와줄 수 있나요?'],
        ['Can you speak English?', '영어로 말할 수 있나요?'],
        ['Can you wait a minute?', '잠시 기다려 줄 수 있나요?'],
        ['Can you open the window?', '창문을 열어 줄 수 있나요?'],
      ],
    },
    {
      title: 'P0004 · I am ___',
      description: '지금의 상태를 말하는 패턴',
      sentences: [
        ['I am happy today.', '나는 오늘 행복하다.'],
        ['I am hungry now.', '나는 지금 배고프다.'],
        ['I am ready for the test.', '나는 시험 준비가 되었다.'],
        ['I am busy this morning.', '나는 오늘 아침 바쁘다.'],
      ],
    },
    {
      title: 'P0005 · Hello, how are you?',
      description: '처음 만났을 때의 인사',
      sentences: [
        ['Hello, how are you?', '안녕하세요, 어떻게 지내세요?'],
        ['I am fine, thank you.', '저는 잘 지내요, 감사합니다.'],
        ['What is your name?', '당신의 이름은 무엇인가요?'],
        ['My name is Mina.', '제 이름은 미나입니다.'],
      ],
    },
    {
      title: 'P0006 · This is my family',
      description: '가족을 소개하는 표현',
      sentences: [
        ['This is my family.', '이것은 나의 가족입니다.'],
        ['This is my mother.', '이분은 나의 어머니입니다.'],
        ['This is my brother.', '이분은 나의 형입니다.'],
        ['We live in Seoul.', '우리는 서울에 삽니다.'],
      ],
    },
  ];

  const listeningPagesA2 = [
    {
      title: 'P0101 · Where are you going?',
      description: '장소를 묻고 답하는 패턴',
      sentences: [
        ['Where are you going?', '어디에 가고 있나요?'],
        ['I am going to the library.', '나는 도서관에 가고 있어요.'],
        ['I am going to school by bus.', '나는 버스로 학교에 가고 있어요.'],
        ['She is going to the market.', '그녀는 시장에 가고 있어요.'],
      ],
    },
    {
      title: 'P0102 · What time is it?',
      description: '시간을 묻고 답하는 패턴',
      sentences: [
        ['What time is it?', '몇 시인가요?'],
        ['It is three o clock.', '3시입니다.'],
        ['I have a class at ten.', '나는 10시에 수업이 있습니다.'],
        ['We meet at seven in the evening.', '우리는 저녁 7시에 만납니다.'],
      ],
    },
    {
      title: 'P0103 · I have been ___',
      description: '계속 해 온 일을 말하는 패턴',
      sentences: [
        ['I have been studying English for a year.', '나는 1년 동안 영어를 공부해 왔다.'],
        ['I have been waiting for a long time.', '나는 오랫동안 기다려 왔다.'],
        ['She has been working here.', '그녀는 여기서 일해 왔다.'],
        ['We have been learning together.', '우리는 함께 배워 왔다.'],
      ],
    },
    {
      title: 'P0104 · If I had more time',
      description: '가정해서 말하는 패턴',
      sentences: [
        ['If I had more time, I would travel.', '시간이 더 있다면 여행하고 싶다.'],
        ['If I had more time, I would read books.', '시간이 더 있다면 책을 읽겠다.'],
        ['If I had more time, I would cook for my family.', '시간이 더 있다면 가족을 위해 요리하겠다.'],
        ['If I had more time, I would study English.', '시간이 더 있다면 영어를 공부하겠다.'],
      ],
    },
  ];

  const toPages = (rows) =>
    rows.map((row, i) => ({
      page_number: i + 1,
      pattern_id: `P${String(i + 1).padStart(4, '0')}`,
      title: row.title,
      description: row.description,
      sentences: row.sentences.map(([english_text, korean_meaning], j) => ({
        order: j + 1,
        english_text,
        korean_meaning,
      })),
    }));

  const listeningBooks = [
    {
      id: 'ltb_001',
      title: '영고 듣기 교재 A1 · 기본 패턴 24문장',
      english_title: 'YoungGo Listening A1 · Everyday Patterns',
      description: '처음 시작하는 학습자를 위한 기본 문장 패턴 교재입니다. 문장을 듣고 그대로 따라 말해 보세요.',
      sort_order: 1,
      is_public: true,
      thumbnail_url: 'https://henry88587113-tech.github.io/speak-young-go/covers/a1-1.png',
      pages: toPages(listeningPagesA1),
    },
    {
      id: 'ltb_002',
      title: '영고 듣기 교재 A2 · 회화 패턴 16문장',
      english_title: 'YoungGo Listening A2 · Daily Conversation',
      description: '일상 회화에서 자주 쓰는 패턴을 듣고 따라 말하는 교재입니다.',
      sort_order: 2,
      is_public: true,
      thumbnail_url: 'https://henry88587113-tech.github.io/speak-young-go/covers/a2-1.png',
      pages: toPages(listeningPagesA2),
    },
  ].map((b, i) => {
    const sentenceCount = b.pages.reduce((sum, p) => sum + p.sentences.length, 0);
    return {
      ...b,
      page_count: b.pages.length,
      sentence_count: sentenceCount,
      sets: [
        {
          set_number: 1,
          title: '1~3페이지 빠른 학습',
          from_page: 1,
          to_page: Math.min(3, b.pages.length),
        },
        {
          set_number: 2,
          title: '전체 페이지 학습',
          from_page: 1,
          to_page: b.pages.length,
        },
      ],
      created_date: iso(25 - i),
    };
  });

  // 웹교재 듣기 학습 데이터 — 공개 교재 2권에 연결
  const webzineListenings = webzines.slice(0, 3).map((wz, i) => {
    const pages = toPages(i === 0 ? listeningPagesA1.slice(0, 4) : listeningPagesA2.slice(0, 3));
    return {
      id: `wzl_${String(i + 1).padStart(3, '0')}`,
      webzine_id: wz.id,
      webzine_title: wz.title,
      is_public: true,
      speech_lang: 'en-US',
      pages,
      page_count: pages.length,
      sentence_count: pages.reduce((sum, p) => sum + p.sentences.length, 0),
      created_date: iso(20 - i),
    };
  });

  // 데모 학생에게는 공개 교재 열람 권한을 준다 (듣기 학습 버튼이 열리도록)
  const webzineGrants = webzines.map((wz, i) => ({
    id: `wzg_${String(i + 1).padStart(3, '0')}`,
    webzine_id: wz.id,
    user_id: 'u_demo_learner',
    status: 'granted',
    payment_status: wz.access_type === 'paid' ? 'paid' : 'free',
    granted_at: iso(20 - i),
    expires_at: null,
    created_date: iso(20 - i),
  }));

  // 강사-학생 연결 (데모) — 김지은 선생님이 이하늘·김민준·박서연을 담당
  const buddyLinks = [
    { learner_id: 'u_demo_learner' },
    { learner_id: 'u_l02' },
    { learner_id: 'u_l03' },
  ].map((row, i) => ({
    id: `bsl_${String(i + 1).padStart(3, '0')}`,
    buddy_id: 'u_demo_instructor',
    buddy_name: '김지은 선생님',
    learner_id: row.learner_id,
    learner_email: row.learner_id === 'u_demo_learner' ? 'haneul@younggo.kr' : `${row.learner_id}@younggo.kr`,
    status: 'accepted',
    accepted_at: iso(18 - i),
    created_date: iso(20 - i),
  }));

  return {
    User: users,
    UserProfile: profiles,
    BuddyStudentLink: buddyLinks,
    ListeningTextbook: listeningBooks,
    WebzineListening: webzineListenings,
    WebzineGrant: webzineGrants,
    ParentChildLink: parentLinks,
    ParentStudentLink: parentLinks.map((p) => ({ ...p, id: `psl_${p.id}` })),
    InstructorProfile: instructorProfiles,
    LearningResult: learningResults,
    News: news,
    Notice: notices,
    Webzine: webzines,
    Homework: homework,
    HomeworkCompletion: homeworkCompletions,
    Attendance: attendance,
    Diary: diary,
    Notification: notifications,
    /* 나머지 엔티티는 빈 상태로 시작한다 */
  };
}
