/**
 * aiHelpSite.js — 영고(speak-young-go) 💬 AI 안내 도우미 지식 (2026-12-17 v3)
 *
 * 엔진은 `aiHelpWidget.js`. 여기에는 이 사이트의 링크·사실(FACT SHEET)·질문 칩·내장 FAQ 만 둔다.
 *  · 사이트는 HashRouter 라서 내부 화면은 `#/study` 처럼 # 뒤 경로로 보낸다.
 *  · FACTS는 실제 소스(App.jsx 라우트 · Navbar 메뉴 · 관리자 화면)에서 확인한 것만 적는다.
 *    (없는 메뉴·가격·날짜를 적으면 AI가 그것을 사실처럼 말하게 된다.)
 *  · 가격은 #/study 화면에 실제로 적힌 요금제만 옮겨 적었다.
 */
export const AI_HELP_SITE = {
  apiSite: 'younggo',
  url: 'https://henry88587113-tech.github.io/speak-young-go/',
  hashRoutes: true,
  name: { ko: '영고', en: 'YoungGo' },
  links: {
    study: { ko: '개인레슨 신청', en: '1:1 lesson application', href: '#/study' },
    aiTutor: { ko: 'AI 선생님 Ava', en: 'AI teacher Ava', href: '#/ai-tutor' },
    dashboard: { ko: '영어 학습', en: 'My learning', href: '#/dashboard' },
    games: { ko: '게임 학습', en: 'All games', href: '#/games' },
    escape: { ko: '영어 방탈출', en: 'English escape room', href: '#/escape' },
    webzine: { ko: '웹진 교재', en: 'Webzine textbooks', href: '#/webzine' },
    listening: { ko: '듣기 교재', en: 'Listening textbooks', href: '#/listening-textbooks' },
    listenRepeat: { ko: '내 PDF 듣고 따라하기', en: 'My PDF listen & repeat', href: '#/listen-and-repeat' },
    wrongNotebook: { ko: '오답노트', en: 'Wrong-answer notebook', href: '#/wrong-notebook' },
    levelTest: { ko: '레벨 테스트', en: 'Level test', href: '#/level-test' },
    teamBattle: { ko: '팀 배틀', en: 'Team battle', href: '#/team-battle' },
    ranking: { ko: '랭킹', en: 'Ranking', href: '#/ranking' },
    news: { ko: '공지사항', en: 'Notice', href: '#/news' },
    tv: { ko: '영고TV', en: 'YoungGo TV', href: '#/younggo-tv' },
    diary: { ko: '다이어리', en: 'Diary', href: '#/diary' },
    myReport: { ko: '성장 리포트', en: 'Growth report', href: '#/my-report' },
    settings: { ko: '설정', en: 'Settings', href: '#/settings' },
    login: { ko: '로그인·회원가입', en: 'Log in / sign up', href: '#/login' },
    curriculum: { ko: '커리큘럼', en: 'Curriculum', href: '#/curriculum' },
    admin: { ko: '관리자 화면', en: 'Admin', href: '#/admin' },
    adminGameContent: { ko: '게임 문제 관리', en: 'Game question manager', href: '#/admin/game-content' },
    adminAiContent: { ko: 'AI 문제 생성', en: 'AI question generator', href: '#/admin/ai-content' },
    adminWebzine: { ko: '웹진 관리', en: 'Webzine manager', href: '#/admin/webzines' },
    adminListening: { ko: '듣기 교재 관리', en: 'Listening textbook manager', href: '#/admin/listening-textbooks' },
    guide: {
      ko: '30초 사용 가이드',
      en: '30-second guide',
      href: 'https://henry88587113-tech.github.io/battlelingo-learn/guide/younggo.html',
    },
    sales: {
      ko: '가맹·도입 상담',
      en: 'Academy partnership',
      href: 'https://henry88587113-tech.github.io/younggo-academy/sales/',
    },
  },
  facts: [
    '- 영고는 게임으로 예습하고 AI 선생님·개인레슨으로 영어를 직접 말하는 영어 학습 사이트다. 주소는 henry88587113-tech.github.io/speak-young-go 이다.',
    '- 위쪽 메뉴는 4묶음이다: 소개 / 학습 / 커뮤니티 / 마이페이지. 오른쪽 위에 언어(6개국어)·앱 설치·로그인 버튼이 있다.',
    '- 학습 메뉴: 개인레슨 신청(#/study), 영어 학습(#/dashboard), 게임 학습(#/games), AI 선생님(#/ai-tutor), 영어 방탈출(#/escape), 웹진 교재(#/webzine), 듣기 교재(#/listening-textbooks), 내 PDF 듣고 따라하기(#/listen-and-repeat).',
    '- 커뮤니티 메뉴: 공지사항(#/news), 영고TV(#/younggo-tv), 랭킹(#/ranking). 마이페이지 메뉴: 성장 리포트(#/my-report), 다이어리(#/diary), 설정(#/settings).',
    '- 게임 학습(#/games)에는 타이핑, 빈칸 채우기, 문장 나열, 스펠링 조합, 카드 뒤집기, 이미지 클릭, 문장 확장, 어휘 속전속결, 동의어 찾기, 문맥 어휘, 모의고사 등이 있고 난이도는 초급·중급·고급이다.',
    '- 게임을 마치면 결과 화면에서 [오답노트]로 이어지고, 틀린 문제는 오답노트(#/wrong-notebook)에 자동으로 쌓여 다시 풀 수 있다.',
    '- 게임 화면에는 🐛 문항 신고 버튼이 있다. 한 번 누르면 지금 보고 있는 문제가 그대로 접수되어(1초 문항 신고) 개발팀이 확인한다.',
    '- 영어 방탈출(#/escape)은 미로에서 잠긴 문을 풀고 탈출하는 게임으로, 문제은행 340문항에서 4지선다·타이핑·문장 나열이 섞여 나온다.',
    '- AI 선생님 Ava(#/ai-tutor)는 화면에서 영어로 말하면 영어로 대답하고 틀린 문장을 그 자리에서 고쳐 준다. 무료 체험은 5회다.',
    '- AI 아바타 대화는 무료 5회 뒤에 화면이 잠기고 [유료 이용 안내 보기]·[유료 이용권 문의하기]로 유료 이용권(구독) 안내가 뜬다. 사이트 안에서 카드 결제가 바로 되지는 않고, 유료 이용권 문의(메일)·개인레슨 신청(#/study)으로 이어진다. 게임·교재는 횟수 제한이 없다.',
    '- 예약 전화: AI 선생님이 먼저 전화를 거는 기능이다. #/ai-tutor 화면에서 시간을 예약하면 그 시간에 앱으로 전화가 온다(관리자가 배정하는 회원 통화도 있다).',
    '- 개인레슨 신청(#/study)은 이름·전화번호·통화 가능한 시간만 남기면 담당 선생님이 확인하고 연락드린다. 회원가입 없이도 신청할 수 있다.',
    '- #/study 화면의 요금제: 1:1 PERSONAL 60분 월 199,000원, 90분 월 299,000원. GROUP SPEAKING 90분 BASIC 월 129,000원, STANDARD 월 229,000원(추천), PREMIUM 월 329,000원. 모두 VAT 포함이고 교재비는 따로 없다.',
    '- 팀 배틀(#/team-battle)은 방 코드로 친구와 같은 방에 들어가 타이핑·스펠링·빈칸 같은 종목을 골라 개인전부터 5vs5까지 겨루는 기능이다.',
    '- 영고에는 공개 대회 참가 신청 메뉴가 없다. 여러 명이 겨루는 방식은 팀 배틀(방 코드)이다.',
    '- 교재는 세 가지다: 웹진 교재(#/webzine)는 책장을 넘기는 웹교재, 듣기 교재(#/listening-textbooks)는 원어민 음성 교재, 내 PDF 듣고 따라하기(#/listen-and-repeat)는 내가 올린 PDF로 문장을 듣고 따라 말하는 화면이다.',
    '- 교재·문제 올리기는 관리자·선생님 기능이다. 관리자 화면(#/admin)에서 게임 문제 관리(#/admin/game-content)를 열면 CSV 파일 업로드·텍스트 붙여넣기·이미지 업로드로 문제를 넣을 수 있고(저장 전 자동 검사), AI 문제 생성(#/admin/ai-content)에서는 PDF를 올리면 AI가 문제 초안을 만들어 검토·승인하면 게임에 들어간다.',
    '- 웹진 교재와 듣기 교재도 관리자 화면의 웹진 관리(#/admin/webzines)·듣기 교재 관리(#/admin/listening-textbooks)에서 올리고 고친다.',
    '- 레벨 테스트는 #/level-test 에서 본다. 결과에 맞춰 어떤 게임·교재부터 시작할지 안내한다.',
    '- 로그인·회원가입은 #/login 이고 이메일 또는 Google 계정으로 1분이면 된다. 로그인해야 기록·랭킹·숙제가 저장된다.',
    '- 게임·수업·숙제 기록은 자동으로 쌓여 영어 학습(#/dashboard)과 성장 리포트(#/my-report)에서 그래프로 보인다.',
    '- 학원 가맹·도입 상담은 통합 영업센터(younggo-academy/sales)에서 신청을 받는다.',
    '- 선생님(강사) 계정은 강사 화면(#/instructor)에서 담당 학생·오늘 접속·진행 중 숙제를 본다. 강사 계정은 관리자 화면(#/admin) 대신 이 화면을 쓰고, 강사 승인은 관리자 화면의 강사 승인(#/admin/instructor-approval)에서 한다. 관리자 화면은 관리자 계정만 열린다.',
    '- 마이크를 쓰는 기능은 브라우저의 마이크 권한을 허용해야 동작한다.',
    '- 사이트 오류·불편은 화면 오른쪽 아래 🐛 버그 신고 버튼으로 알리면 지금 화면 주소와 함께 개발팀에 전달된다.',
  ].join('\n'),
  introLinks: ['guide'],
  guideLinks: ['games', 'aiTutor', 'study', 'guide'],
  fallbackLinks: ['guide', 'study', 'sales'],
  unknown: {
    ko: '그 부분은 제가 화면 기준으로 딱 잘라 말하기 어려워요. 대신 가장 많이 찾으시는 곳을 아래에 바로 걸어 뒀어요 — 어느 쪽이 궁금하세요?',
    en: "I can't pin that down from the screen, but these are the places people look for most — which one do you need?",
  },
  chips: [
    { ko: '교재·문제 어떻게 올려요?', en: 'How do I upload textbooks or questions?' },
    { ko: 'AI 아바타 전화는 어디서 해요?', en: 'Where is the AI phone call?' },
    { ko: '수업 신청 얼마예요?', en: 'How much is a lesson?' },
    { ko: '오답노트 어디 있어요?', en: 'Where is the wrong-answer notebook?' },
  ],
  intents: [
    {
      id: 'upload',
      strong: ['교재 업로드', '문제 업로드', '업로드', '올리는', '올리려', '올려', '등록하려', '문제 넣', '교재 등록'],
      keywords: {
        ko: ['교재', '문제', '엑셀', 'csv', 'pdf', '사진', '이미지', '올리', '넣', '등록', '업로드'],
        en: ['upload', 'add questions', 'csv', 'excel', 'pdf', 'photo', 'image', 'register questions'],
      },
      answer: {
        ko: '교재·문제 올리기는 관리자 화면의 [게임 문제 관리]에서 하세요. CSV 파일 업로드·텍스트 붙여넣기·이미지 업로드로 문제를 넣고, PDF로 한꺼번에 만들려면 [AI 문제 생성]에서 PDF를 올린 뒤 초안을 검토·승인하면 됩니다. 교재는 [웹진 관리]와 [듣기 교재 관리]에서 올려요 — 어떤 교재를 올리실 건가요?',
        en: 'Use Game question manager in the admin screen — CSV upload, pasted text or images. For a PDF, upload it in AI question generator and approve the drafts. Textbooks go in the webzine and listening managers. Which one are you adding?',
      },
      links: ['adminGameContent', 'adminAiContent', 'adminWebzine'],
      followups: {
        ko: ['CSV 형식은 어떻게 되나요?', '올린 문제가 게임에 안 보여요'],
        en: ['What CSV format?', 'My questions do not show up'],
      },
    },
    {
      id: 'call',
      strong: ['예약 전화', '전화', '전화오', '전화 와', '아바타 전화', 'ai 전화', '전화 영어', '전화영어'],
      keywords: {
        ko: ['전화', '예약', '통화', '콜', '먼저 전화', '걸어'],
        en: ['call', 'phone', 'reservation', 'schedule a call'],
      },
      answer: {
        ko: 'AI 선생님이 먼저 전화드리는 예약 통화는 [AI 선생님] 화면에서 시간을 예약하시면 돼요. 예약한 시간에 앱으로 전화가 오고, 마이크만 허용하면 바로 영어로 대화합니다. 몇 시로 잡아 드릴까요?',
        en: 'Book a time in AI teacher Ava — Ava calls you in the app at that time and you just allow the microphone. What time works for you?',
      },
      links: ['aiTutor', 'guide'],
      followups: {
        ko: ['AI 대화 무료 체험 몇 회?', '마이크가 안 돼요'],
        en: ['How many free trials?', 'Microphone not working'],
      },
    },
    {
      id: 'ai-tutor',
      strong: ['ai 선생님', '아바타', '에이바', 'ava'],
      keywords: {
        ko: ['ai', '아바타', '대화', '말하기', '스피킹', '회화', 'ava', '선생님', '영어로 말'],
        en: ['ai', 'avatar', 'tutor', 'speaking', 'talk', 'conversation', 'ava'],
      },
      answer: {
        ko: 'AI 선생님 Ava는 [AI 선생님] 화면에서 바로 말해 볼 수 있어요. 말한 문장을 그대로 고쳐 주고, 무료 체험은 5회입니다 — 지금 영어로 말해 보시겠어요?',
        en: 'Open AI teacher Ava and just speak — she answers and corrects your sentence. You get 5 free tries. Want to try it now?',
      },
      links: ['aiTutor', 'guide'],
      followups: {
        ko: ['무료 체험 몇 회예요?', '예약 전화도 되나요?'],
        en: ['How many free trials?', 'Can Ava call me?'],
      },
    },
    {
      id: 'trial',
      strong: ['무료 체험', '몇 회', '체험', '유료', '유료 결제', '유료 이용', '이용권', '구독', '잠김', '잠겼'],
      keywords: {
        ko: ['무료', '체험', '몇 회', '횟수', '제한', '잠금', '결제', '구독', '이후', '다 쓰면'],
        en: ['free', 'trial', 'how many times', 'limit', 'paid', 'payment', 'subscribe', 'after'],
      },
      answer: {
        ko: 'AI 대화 무료 체험은 5회예요. 5회를 다 쓰면 대화가 잠기고 화면에 [유료 이용 안내 보기]와 [유료 이용권 문의하기]가 떠요. 사이트 안에서 카드 결제가 바로 되지는 않고, 유료 이용권 문의(메일)나 [개인레슨 신청]으로 이어집니다. 게임·교재는 횟수 제한 없이 보실 수 있어요.',
        en: 'Free AI conversations: 5. After that the screen locks and [See plan notice] / [Ask about a paid plan] appear. There is no card checkout inside the site — you reach a paid plan by asking (email) or through 1:1 lesson application. Games and textbooks have no limit.',
      },
      links: ['aiTutor', 'study'],
      followups: {
        ko: ['수업은 얼마예요?', '게임은 무료인가요?'],
        en: ['How much is a lesson?', 'Are games free?'],
      },
    },
    {
      id: 'price',
      strong: ['요금', '수강료', '비용', '얼마'],
      keywords: {
        ko: ['요금', '비용', '얼마', '가격', '결제', '수강료', '한달', '월'],
        en: ['price', 'cost', 'fee', 'payment', 'how much', 'monthly'],
      },
      answer: {
        ko: '[개인레슨 신청] 화면 요금제는 1:1 60분 월 199,000원·90분 월 299,000원, 그룹 스피킹 90분은 BASIC 129,000원·STANDARD 229,000원·PREMIUM 329,000원입니다(VAT 포함, 교재비 별도 없음). 어떤 과정이 궁금하세요?',
        en: 'On the 1:1 lesson page: 60 min 199,000 won/month, 90 min 299,000 won. Group speaking 90 min: BASIC 129,000, STANDARD 229,000, PREMIUM 329,000 won (VAT included). Which one are you considering?',
      },
      links: ['study', 'sales'],
      followups: {
        ko: ['수업은 어떻게 신청해요?', '무료로 먼저 해볼 수 있나요?'],
        en: ['How do I apply?', 'Can I try it first?'],
      },
    },
    {
      id: 'class',
      strong: ['수업 신청', '개인레슨'],
      keywords: {
        ko: ['수업', '신청', '개인레슨', '레슨', '등록', '학원', '상담'],
        en: ['class', 'lesson', 'enroll', 'apply', 'tuition', 'private'],
      },
      answer: {
        ko: '수업 신청은 [개인레슨 신청]에서 이름·전화번호·통화 가능한 시간만 남기면 돼요. 처음이면 [레벨 테스트]로 실력을 먼저 확인해 보시고, 담당 선생님이 확인한 뒤 연락드립니다.',
        en: 'On the lesson page, leave your name, phone and a call time; a teacher checks it and contacts you. New here? Take the level test first.',
      },
      links: ['study', 'levelTest'],
      followups: {
        ko: ['수업료는 얼마예요?', '레벨 테스트는 어떻게 해요?'],
        en: ['How much does it cost?', 'How does the level test work?'],
      },
    },
    {
      id: 'games',
      strong: ['게임'],
      keywords: {
        ko: ['게임', '단어', '문장', '모의고사', '어휘', '타이핑'],
        en: ['game', 'games', 'word', 'vocabulary', 'typing', 'quiz'],
      },
      answer: {
        ko: '[게임 학습]에서 타이핑·빈칸 채우기·문장 나열·어휘·모의고사 같은 게임을 초급·중급·고급으로 골라 할 수 있어요. 틀린 문제는 [오답노트]에 자동으로 쌓입니다 — 어떤 게임부터 해 볼까요?',
        en: 'All games has typing, fill-in-the-blank, sentence order, vocabulary and mock exams at three levels. Wrong answers collect in the notebook. Which one shall we start with?',
      },
      links: ['games', 'wrongNotebook'],
      followups: {
        ko: ['오답노트는 어떻게 봐요?', '레벨 테스트 먼저 할까요?'],
        en: ['How does the notebook work?', 'Should I take the level test?'],
      },
    },
    {
      id: 'escape',
      strong: ['방탈출', '미로'],
      keywords: {
        ko: ['방탈출', '미로', '탈출', '문', '잠금'],
        en: ['escape', 'maze', 'locked door'],
      },
      answer: {
        ko: '[영어 방탈출]은 미로에서 잠긴 문을 하나씩 풀고 탈출하는 게임이에요. 문제은행 340문항에서 4지선다·타이핑·문장 나열이 섞여 나오고, 보스 문은 연속으로 맞혀야 열립니다.',
        en: 'English escape room is a maze where you unlock doors with English questions (340 questions, mixed multiple choice, typing and sentence order).',
      },
      links: ['escape', 'games'],
      followups: {
        ko: ['게임 다른 것도 있어요?', '레벨 테스트 해볼래요'],
        en: ['What other games are there?', 'I want the level test'],
      },
    },
    {
      id: 'wrong-note',
      strong: ['오답노트', '틀린 문제'],
      keywords: {
        ko: ['오답', '틀린', '다시 풀', '복습'],
        en: ['wrong answer', 'mistake', 'review'],
      },
      answer: {
        ko: '틀린 문제는 [오답노트]에 자동으로 쌓여요. 게임을 마친 결과 화면에서 [오답노트] 버튼을 눌러도 바로 들어갈 수 있고, 여기서 다시 풀며 복습하면 됩니다.',
        en: 'Wrong answers collect in the notebook automatically; you can also open it from the result screen and re-solve them there.',
      },
      links: ['wrongNotebook', 'games'],
      followups: {
        ko: ['게임 학습 어디서 해요?', '숙제 기록도 보여요?'],
        en: ['Where are the games?', 'Can I see homework records?'],
      },
    },
    {
      id: 'report',
      strong: ['숙제', '성장 리포트', '리포트', '학습 기록'],
      keywords: {
        ko: ['숙제', '리포트', '성장', '기록', '점수', '그래프', '학습', '다이어리'],
        en: ['homework', 'report', 'growth', 'record', 'score', 'diary'],
      },
      answer: {
        ko: '게임·수업·숙제 기록이 자동으로 쌓여 [영어 학습]과 [성장 리포트]에서 오늘 한 것과 실력 그래프를 볼 수 있어요. 느낌을 적고 싶으면 [다이어리]도 있습니다.',
        en: 'Games, lessons and homework add up automatically — see My learning and the growth report, and the diary if you like writing.',
      },
      links: ['dashboard', 'myReport', 'diary'],
      followups: {
        ko: ['숙제가 안 보여요', '랭킹은 어디 있어요?'],
        en: ['My homework is missing', 'Where is the ranking?'],
      },
    },
    {
      id: 'teambattle',
      strong: ['팀 배틀', '방 코드', '대회'],
      keywords: {
        ko: ['대회', '배틀', '팀전', '방 코드', '경쟁', '겨루', '참가'],
        en: ['tournament', 'battle', 'team battle', 'competition', 'room code'],
      },
      answer: {
        ko: '영고에는 공개 대회 대신 [팀 배틀]이 있어요. 방 코드로 친구와 같은 방에 들어가 타이핑·스펠링·빈칸 같은 종목을 고르고 개인전부터 5vs5까지 겨룰 수 있습니다.',
        en: 'Instead of public tournaments there is Team battle — share a room code, pick an event and play from solo up to 5v5.',
      },
      links: ['teamBattle', 'games'],
      followups: {
        ko: ['랭킹은 어떻게 되나요?', '게임 학습 보여 주세요'],
        en: ['How does ranking work?', 'Show me the games'],
      },
    },
    {
      id: 'leveltest',
      strong: ['레벨 테스트', '레벨'],
      keywords: {
        ko: ['레벨', '테스트', '실력', '수준'],
        en: ['level test', 'level', 'placement'],
      },
      answer: {
        ko: '[레벨 테스트]를 보면 내 영어 수준에 맞춰 어떤 게임·교재부터 시작하면 좋을지 알려 줘요. 5분이면 끝나고, 결과는 학습 화면에 이어집니다.',
        en: 'The level test takes about 5 minutes and suggests which games and textbooks to start with.',
      },
      links: ['levelTest', 'games'],
      followups: {
        ko: ['수업도 신청할 수 있어요?', '게임 학습 보여 주세요'],
        en: ['Can I apply for a lesson?', 'Show me the games'],
      },
    },
    {
      id: 'textbook',
      strong: ['교재', '웹진', '듣기 교재'],
      keywords: {
        ko: ['교재', '책', '웹진', '듣기', '음성', '원어민', 'pdf', '따라 말'],
        en: ['textbook', 'book', 'listening', 'audio', 'webzine'],
      },
      answer: {
        ko: '교재는 [웹진 교재]에서 책장을 넘기며 보고, [듣기 교재]에서 원어민 음성을 들을 수 있어요. 내가 가진 PDF로 공부하려면 [내 PDF 듣고 따라하기]를 쓰시면 됩니다.',
        en: 'Webzine textbooks flip like a book, listening textbooks have native audio, and My PDF listen & repeat works with your own PDF.',
      },
      links: ['webzine', 'listening', 'listenRepeat'],
      followups: {
        ko: ['교재 업로드는 어떻게 해요?', '게임 학습 보여 주세요'],
        en: ['How do I upload a textbook?', 'Show me the games'],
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
        ko: '[로그인·회원가입]에서 이메일이나 Google 계정으로 1분이면 됩니다. 로그인하면 랭킹·숙제·학습 기록이 저장되고, 수업 신청은 로그인 없이도 됩니다.',
        en: 'Sign up with email or Google in a minute under Log in / sign up. Signing in saves your ranking, homework and records.',
      },
      links: ['login', 'settings'],
      followups: {
        ko: ['비밀번호를 잊어버렸어요', '수업 신청하고 싶어요'],
        en: ['I forgot my password', 'I want to apply for a lesson'],
      },
    },
    {
      id: 'trouble',
      strong: ['오류', '버그', '마이크', '먹통'],
      keywords: {
        ko: ['오류', '에러', '버그', '안 돼', '안돼', '소리', '마이크', '먹통', '느려', '안 보'],
        en: ['bug', 'error', 'not working', "doesn't work", 'microphone', 'sound'],
      },
      answer: {
        ko: '불편을 드려 죄송해요. 마이크·소리는 브라우저의 마이크 권한을 허용해야 들리고, 그래도 안 되면 화면 오른쪽 아래 🐛 버튼으로 알려 주세요 — 지금 화면 주소와 함께 개발팀에 전달됩니다. 어떤 화면에서 그러셨어요?',
        en: 'Sorry about that. Microphone features need browser permission; if it still fails, tap 🐛 at the bottom right and it sends your page address to the team. Which screen was it?',
      },
      links: ['guide', 'aiTutor'],
      followups: {
        ko: ['30초 사용 가이드', '문제가 생긴 화면 알려줄게요'],
        en: ['30-second guide', 'I will tell you the screen'],
      },
    },
    {
      id: 'franchise',
      strong: ['가맹', '가맹점', '도입'],
      keywords: {
        ko: ['가맹', '도입', '원장', '학원 도입', '제휴'],
        en: ['franchise', 'partnership', 'academy owner', 'b2b'],
      },
      answer: {
        ko: '학원·가맹 문의는 [가맹·도입 상담]에서 받고 있어요. 학원 이름과 연락처를 남기면 담당자가 연락드립니다. 어느 지역 학원인가요?',
        en: 'Academy partnerships go through the partner center — leave your academy name and contact and someone will reach out.',
      },
      links: ['sales', 'guide'],
      followups: {
        ko: ['30초 사용 가이드', '수업 신청은 어떻게 해요?'],
        en: ['30-second guide', 'How do I apply for a lesson?'],
      },
    },
    {
      id: 'guide',
      strong: ['가이드', '사용법'],
      keywords: {
        ko: ['가이드', '사용법', '어떻게 하', '설명', '처음'],
        en: ['guide', 'how to use', 'manual', 'tutorial', 'start'],
      },
      answer: {
        ko: '[30초 사용 가이드]에 가입 → AI 대화 → 숙제·리포트 3단계가 그림으로 정리돼 있어요. 처음이면 이 순서로 하루 20분이면 충분합니다.',
        en: 'The 30-second guide shows three steps: sign up → talk with Ava → homework and report. About 20 minutes a day is enough.',
      },
      links: ['guide', 'aiTutor', 'study'],
      followups: {
        ko: ['AI 대화 먼저 해볼래요', '수업 신청하고 싶어요'],
        en: ['Let me try the AI first', 'I want to apply for a lesson'],
      },
    },
  ],
};

export default AI_HELP_SITE;
