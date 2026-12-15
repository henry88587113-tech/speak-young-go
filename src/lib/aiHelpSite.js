/**
 * aiHelpSite.js — 영고(speak-young-go) 💬 AI 안내 도우미 지식
 *
 * 엔진은 `aiHelpWidget.js`. 여기에는 이 사이트의 링크·사실·질문 칩·내장 FAQ 만 둔다.
 *  · 사이트는 HashRouter 라서 내부 화면은 `#/study` 처럼 # 뒤 경로로 보낸다.
 *  · 가격·날짜·전화번호는 적지 않는다. 화면에 있는 안내로 보내는 것이 원칙.
 */
export const AI_HELP_SITE = {
  apiSite: 'younggo',
  name: { ko: '영고', en: 'YoungGo' },
  links: {
    study: { ko: '수업 신청', en: 'Apply for a class', href: '#/study' },
    aiTutor: { ko: 'AI 선생님 Ava와 대화', en: 'Talk with Ava', href: '#/ai-tutor' },
    levelTest: { ko: '레벨 테스트', en: 'Level test', href: '#/level-test' },
    games: { ko: '게임 모아보기', en: 'All games', href: '#/games' },
    escape: { ko: '영어 방탈출', en: 'English escape room', href: '#/escape' },
    teamBattle: { ko: '팀 배틀 (방 코드)', en: 'Team battle (room code)', href: '#/team-battle' },
    webzine: { ko: '교재·웹진', en: 'Textbooks & webzine', href: '#/webzine' },
    listening: { ko: '듣기 교재', en: 'Listening textbooks', href: '#/listening-textbooks' },
    dashboard: { ko: '내 학습 화면', en: 'My learning', href: '#/dashboard' },
    myReport: { ko: '성장 리포트', en: 'Growth report', href: '#/my-report' },
    login: { ko: '로그인·회원가입', en: 'Log in / sign up', href: '#/login' },
    guide: {
      ko: '30초 사용 가이드',
      en: '30-second guide',
      href: 'https://henry88587113-tech.github.io/battlelingo-learn/guide/younggo.html',
    },
    sales: {
      ko: '가맹·상담 신청',
      en: 'Academy partnership',
      href: 'https://henry88587113-tech.github.io/younggo-academy/sales/',
    },
  },
  facts: [
    '- 영고는 게임으로 배우고 AI 선생님과 영어로 직접 말하는 영어 학습 사이트다.',
    '- 회원가입은 이메일 또는 구글 계정으로 1분이면 끝난다.',
    '- AI 선생님 Ava와는 대화 카드를 눌러 말하면 영어로 대답하고, 틀린 문장을 그 자리에서 고쳐 준다.',
    '- AI 대화 무료 체험은 5회다. 5회를 다 쓰면 유료 안내가 뜬다.',
    '- AI 선생님이 먼저 전화드리는 예약 통화가 있다. AI 대화 화면에서 시간을 예약하면 정한 시간에 앱으로 전화가 온다.',
    '- 게임 15종과 영어 미로 방탈출 340문항이 있다.',
    '- 친구와 같은 방에서 겨루는 "팀 배틀"이 있다. 방 코드로 입장하고, 종목은 타이핑·스펠링·빈칸 채우기·어휘·문맥 어휘 중에 고르며, 개인전부터 5vs5까지 인원을 고를 수 있다.',
    '- 영고에는 공개 대회 참가 신청 메뉴가 없다. 대회 형식은 팀 배틀(방 코드)로 진행한다.',
    '- 게임·수업·숙제 기록이 자동으로 쌓여 성장 리포트와 실력 그래프로 보인다.',
    '- 개인레슨(수업) 신청은 사이트의 "수업 신청" 화면에서 한다.',
    '- 학원 가맹·도입 상담은 통합 영업센터에서 신청을 받는다.',
    '- 교재와 듣기 자료(원어민 음성)가 사이트 안에 있다.',
    '- 마이크를 쓰는 기능은 브라우저의 마이크 권한 허용이 필요하다.',
    '- 처음이면 게임 → AI 대화 → 숙제 순서로 하루 20분이면 충분하다는 것이 사이트의 안내다.',
  ].join('\n'),
  introLinks: ['guide'],
  fallbackLinks: ['guide', 'sales'],
  chips: [
    { ko: '수업 신청 어떻게 해요?', en: 'How do I apply for a class?' },
    { ko: 'AI 아바타 대화하기', en: 'Talk with the AI teacher' },
    { ko: '무료 체험 몇 회?', en: 'How many free trials?' },
    { ko: '가맹점 문의', en: 'Academy partnership' },
  ],
  intents: [
    {
      id: 'class',
      strong: ['수업 신청', '개인레슨', '수업'],
      keywords: {
        ko: ['수업', '수업 신청', '신청', '개인레슨', '레슨', '등록', '학원'],
        en: ['class', 'lesson', 'enroll', 'apply', 'tuition', 'private'],
      },
      answer: {
        ko: '수업 신청은 [수업 신청] 화면에서 하시면 돼요. 처음이면 [레벨 테스트]로 실력을 먼저 확인해 보시고, 원하는 시간과 과정을 고르면 담당 선생님이 확인해 드립니다.',
        en: 'Use Apply for a class — the Level test first if you are new, then pick a time and course and a teacher confirms.',
      },
      links: ['study', 'levelTest', 'sales'],
      followups: {
        ko: ['무료 체험 몇 회?', '가맹점 문의', 'AI 아바타 대화하기'],
        en: ['How many free trials?', 'Academy partnership'],
      },
    },
    {
      id: 'ai-tutor',
      strong: ['ai 선생님', '아바타'],
      keywords: {
        ko: ['ai', '아바타', '대화', '말하기', '스피킹', '회화', 'ava', '에이바', '선생님'],
        en: ['ai', 'avatar', 'tutor', 'speaking', 'talk', 'conversation', 'ava'],
      },
      answer: {
        ko: 'AI 선생님 Ava와는 [AI 선생님 Ava와 대화] 화면에서 바로 말해 볼 수 있어요. 말한 문장을 그대로 고쳐 주고, 무료 체험은 5회입니다.',
        en: 'Open "Talk with Ava" and just speak — she answers and corrects your sentence. You get 5 free tries.',
      },
      links: ['aiTutor', 'guide'],
      followups: {
        ko: ['무료 체험 몇 회?', '수업 신청 어떻게 해요?'],
        en: ['How many free trials?'],
      },
    },
    {
      id: 'trial',
      strong: ['무료 체험', '몇 회', '체험'],
      keywords: {
        ko: ['무료', '체험', '몇 회', '횟수', '제한', '잠금'],
        en: ['free', 'trial', 'how many times', 'limit'],
      },
      answer: {
        ko: 'AI 대화 무료 체험은 5회예요. 5회를 다 쓰면 유료 안내가 뜨고, 계속하시려면 수업 신청으로 이어 가시면 됩니다.',
        en: 'Free AI conversations: 5. After that a paid notice appears; Apply for a class to continue.',
      },
      links: ['aiTutor', 'study'],
      followups: {
        ko: ['수업 신청 어떻게 해요?', 'AI 아바타 대화하기'],
        en: ['How do I apply for a class?'],
      },
    },
    {
      id: 'teambattle',
      strong: ['대회', '팀 배틀', '방 코드'],
      keywords: {
        ko: ['대회', '배틀', '팀 배틀', '팀전', '방 코드', '경쟁', '겨루', '참가 신청'],
        en: ['tournament', 'battle', 'team battle', 'competition', 'versus', 'room code'],
      },
      answer: {
        ko: '영고에는 공개 대회 대신 [팀 배틀]이 있어요. 방 코드로 친구와 같은 방에 들어가 개인전부터 5vs5까지 겨룰 수 있고, 종목은 타이핑·스펠링·빈칸 채우기·어휘 중에서 고르면 됩니다.',
        en: 'Instead of public tournaments there is Team battle: share a room code, pick typing, spelling, fill-in-the-blank or vocabulary, and play from solo up to 5v5.',
      },
      links: ['teamBattle', 'games', 'guide'],
      followups: {
        ko: ['게임 모아보기', '무료 체험 몇 회?'],
        en: ['All games'],
      },
    },
    {
      id: 'leveltest',
      strong: ['레벨 테스트', '레벨'],
      keywords: {
        ko: ['레벨', '테스트', '실력', '수준', '레벨 테스트'],
        en: ['level test', 'level', 'placement'],
      },
      answer: {
        ko: '내 영어 수준을 먼저 보시려면 [레벨 테스트]를 해 보세요. 결과에 맞춰 어떤 게임·교재부터 시작하면 좋을지 알려 줍니다.',
        en: 'Try the Level test first — it suggests which games and textbooks to start with.',
      },
      links: ['levelTest', 'guide'],
      followups: {
        ko: ['게임 모아보기', '수업 신청 어떻게 해요?'],
        en: ['All games'],
      },
    },
    {
      id: 'games',
      strong: ['게임'],
      keywords: {
        ko: ['게임', '미로', '방탈출', '단어', '문장'],
        en: ['game', 'games', 'maze', 'escape', 'word'],
      },
      answer: {
        ko: '게임 15종과 영어 미로 방탈출 340문항이 있어요. [게임 모아보기]에서 종류를 고르면 바로 시작할 수 있습니다.',
        en: '15 games plus a 340-question English maze escape room — pick one under All games.',
      },
      links: ['games', 'escape'],
      followups: {
        ko: ['레벨 테스트', 'AI 아바타 대화하기'],
        en: ['Level test'],
      },
    },
    {
      id: 'report',
      strong: ['숙제', '성장 리포트', '리포트'],
      keywords: {
        ko: ['숙제', '리포트', '성장', '기록', '점수', '그래프', '학습'],
        en: ['homework', 'report', 'growth', 'record', 'score'],
      },
      answer: {
        ko: '게임·수업·숙제 기록이 자동으로 쌓여요. [내 학습 화면]과 [성장 리포트]에서 오늘 한 것과 실력 그래프를 보실 수 있습니다.',
        en: 'Games, classes and homework add up automatically — see them in My learning and the Growth report.',
      },
      links: ['dashboard', 'myReport'],
      followups: {
        ko: ['게임 모아보기'],
        en: ['All games'],
      },
    },
    {
      id: 'call',
      strong: ['예약 전화', '전화'],
      keywords: {
        ko: ['전화', '예약', '통화', '콜', '먼저 전화'],
        en: ['call', 'phone', 'reservation', 'schedule a call'],
      },
      answer: {
        ko: 'AI 선생님이 먼저 전화드리는 예약 통화는 [AI 선생님 Ava와 대화] 화면에서 시간을 예약하시면 돼요. 예약한 시간에 앱으로 전화가 옵니다.',
        en: 'Book a time in "Talk with Ava" — Ava calls you in the app at that time.',
      },
      links: ['aiTutor', 'guide'],
      followups: {
        ko: ['AI 아바타 대화하기', '수업 신청 어떻게 해요?'],
        en: ['How do I apply for a class?'],
      },
    },
    {
      id: 'franchise',
      strong: ['가맹', '가맹점'],
      keywords: {
        ko: ['가맹', '가맹점', '도입', '원장', '학원 도입', '제휴'],
        en: ['franchise', 'partnership', 'academy owner', 'b2b'],
      },
      answer: {
        ko: '학원·가맹 문의는 통합 영업센터에서 상담 신청을 받고 있어요. 학원 이름과 연락처를 남기면 담당자가 연락드립니다.',
        en: 'Academy partnerships go through the partner center — leave your academy name and contact and someone will reach out.',
      },
      links: ['sales', 'guide'],
      followups: {
        ko: ['수업 신청 어떻게 해요?', '30초 사용 가이드'],
        en: ['30-second guide'],
      },
    },
    {
      id: 'signup',
      strong: ['회원가입', '로그인'],
      keywords: {
        ko: ['가입', '회원가입', '로그인', '계정', '비밀번호'],
        en: ['sign up', 'signup', 'login', 'log in', 'account', 'password'],
      },
      answer: {
        ko: '이메일이나 구글 계정으로 1분이면 가입됩니다. [로그인·회원가입]에서 하실 수 있어요.',
        en: 'Sign up with email or Google in a minute — use Log in / sign up.',
      },
      links: ['login', 'guide'],
      followups: {
        ko: ['AI 아바타 대화하기'],
        en: ['Talk with the AI teacher'],
      },
    },
    {
      id: 'textbook',
      strong: ['교재', '웹진', '듣기'],
      keywords: {
        ko: ['교재', '책', '웹진', '듣기', '음성', '원어민'],
        en: ['textbook', 'book', 'listening', 'audio', 'webzine'],
      },
      answer: {
        ko: '교재와 웹진은 [교재·웹진]에서, 듣기 교재는 [듣기 교재]에서 보실 수 있어요. 페이지마다 원어민 음성이 붙어 있어 따라 말하며 공부할 수 있습니다.',
        en: 'Textbooks and the webzine are under Textbooks & webzine; audio material is under Listening textbooks.',
      },
      links: ['webzine', 'listening', 'guide'],
      followups: {
        ko: ['게임 모아보기'],
        en: ['All games'],
      },
    },
    {
      id: 'price',
      strong: ['요금', '수강료', '비용'],
      keywords: {
        ko: ['요금', '비용', '얼마', '가격', '결제', '수강료'],
        en: ['price', 'cost', 'fee', 'payment', 'how much'],
      },
      answer: {
        ko: '수업 요금은 과정과 기간에 따라 달라서, [수업 신청] 화면의 안내를 봐 주세요. 정확한 금액은 담당 선생님이 확인해 드립니다.',
        en: 'Fees depend on the course and period — check Apply for a class, and a teacher will confirm the exact amount.',
      },
      links: ['study', 'sales'],
      followups: {
        ko: ['수업 신청 어떻게 해요?', '무료 체험 몇 회?'],
        en: ['How many free trials?'],
      },
    },
    {
      id: 'trouble',
      strong: ['오류', '버그', '소리', '마이크'],
      keywords: {
        ko: ['오류', '에러', '버그', '안 돼', '안돼', '소리', '마이크', '먹통'],
        en: ['bug', 'error', 'not working', "doesn't work", 'microphone', 'sound'],
      },
      answer: {
        ko: '불편을 드려 죄송해요. 마이크·소리는 브라우저의 마이크 권한을 허용해야 들립니다. 그래도 안 되면 화면 오른쪽 아래 🐛 버튼으로 알려 주시면 현재 화면 주소와 함께 개발팀에 전달됩니다.',
        en: 'Sorry! Microphone features need browser permission. If it still fails, tap 🐛 at the bottom right — it sends your page address to the team.',
      },
      links: ['guide', 'aiTutor'],
      followups: {
        ko: ['30초 사용 가이드'],
        en: ['30-second guide'],
      },
    },
    {
      id: 'guide',
      strong: ['가이드', '사용법'],
      keywords: {
        ko: ['가이드', '사용법', '어떻게 하', '설명', '30초', '처음'],
        en: ['guide', 'how to use', 'manual', 'tutorial', 'start'],
      },
      answer: {
        ko: '30초 사용 가이드에 영상과 그림 3단계가 있어요(가입 → AI 대화 → 숙제·리포트). 처음이면 이 순서로 하루 20분이면 충분합니다.',
        en: 'The 30-second guide shows three steps: sign up → talk with Ava → homework and report. About 20 minutes a day is enough.',
      },
      links: ['guide', 'aiTutor', 'study'],
      followups: {
        ko: ['AI 아바타 대화하기', '수업 신청 어떻게 해요?'],
        en: ['Talk with the AI teacher'],
      },
    },
  ],
};

export default AI_HELP_SITE;
