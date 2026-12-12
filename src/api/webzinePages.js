/**
 * webzinePages.js — 내장 웹교재 6권의 책 속 페이지 내용.
 *
 * 각 교재는 8쪽(표지 1 + 학습 7)으로 구성된다.
 *  · 표지 쪽: 교재명·레벨·한 줄 소개
 *  · 학습 쪽: 영어 문장(en) · 한글 뜻(ko) · 예문(ex) · 예문 뜻(exKo) 3개씩
 * 플립북 뷰어(FlipbookViewer)가 이 데이터를 좌우 페이지로 펼쳐 보여 주고,
 * 각 문장의 🔊 버튼으로 브라우저 음성(TTS)을 재생한다.
 *
 * 여기 적힌 내용은 A1~B2 단계에서 실제로 배우는 표현을 단계에 맞춰 구성한 학습 예시이며,
 * 관리자 화면에서 교재를 수정하면 이 값은 쓰이지 않는다(저장된 pages 우선).
 */

/**
 * 내장 웹진 콘텐츠 판(版) 번호. 내용을 고칠 때 이 값을 올리면
 * 이미 배포된 Firestore(Webzine:*) 문서도 다음 접속 때 최신 내용으로 갱신된다.
 * (사용자 학습 기록 LearningResult 등 다른 엔티티는 건드리지 않는다)
 */
export const WEBZINE_SEED_REV = 5;

const cover = (title, level, sub, note) => ({
  type: "cover",
  title,
  level,
  subtitle: sub,
  note,
});

const lesson = (chapter, title, items, tip) => ({ type: "lesson", chapter, title, items, tip });

export const WEBZINE_PAGES = {
  /* ───────────────────────── A1-1 · 기초 문장 만들기 ───────────────────────── */
  wz_001: {
    pages: [
      cover(
        "영고 잉글리시 A1-1",
        "A1 · 문장",
        "기초 문장 만들기 — 나에 대해 말하는 21문장",
        "표지를 넘기면 첫 장이 열립니다. 문장마다 🔊 버튼으로 소리를 들을 수 있어요."
      ),
      lesson("Lesson 1", "나는 누구일까요? (be동사)", [
        { en: "I am a student.", ko: "나는 학생이에요.", ex: "I am a middle school student.", exKo: "나는 중학생이에요." },
        { en: "You are my friend.", ko: "너는 내 친구야.", ex: "You are my best friend.", exKo: "너는 내 가장 친한 친구야." },
        { en: "She is a teacher.", ko: "그녀는 선생님이에요.", ex: "She is a kind teacher.", exKo: "그녀는 친절한 선생님이에요." },
      ], "am / are / is 는 주어에 따라 달라져요. I am, you are, he·she is."),
      lesson("Lesson 2", "이것은 무엇일까요? (This is ~)", [
        { en: "This is my book.", ko: "이것은 내 책이에요.", ex: "This is my new English book.", exKo: "이것은 내 새 영어 책이에요." },
        { en: "That is your desk.", ko: "저것은 네 책상이에요.", ex: "That is your desk by the window.", exKo: "저것은 창가에 있는 네 책상이에요." },
        { en: "It is a red pencil.", ko: "그것은 빨간 연필이에요.", ex: "It is a red pencil on the desk.", exKo: "그것은 책상 위의 빨간 연필이에요." },
      ], "가까우면 this, 멀면 that 을 씁니다."),
      lesson("Lesson 3", "나는 학교에 가요 (현재)", [
        { en: "I go to school.", ko: "나는 학교에 가요.", ex: "I go to school every morning.", exKo: "나는 매일 아침 학교에 가요." },
        { en: "I eat breakfast.", ko: "나는 아침을 먹어요.", ex: "I eat breakfast at seven.", exKo: "나는 일곱 시에 아침을 먹어요." },
        { en: "I study English.", ko: "나는 영어를 공부해요.", ex: "I study English after school.", exKo: "나는 방과 후에 영어를 공부해요." },
      ], "매일 하는 일은 동사원형 그대로 씁니다."),
      lesson("Lesson 4", "좋아하는 것 (like)", [
        { en: "I like apples.", ko: "나는 사과를 좋아해요.", ex: "I like apples and bananas.", exKo: "나는 사과와 바나나를 좋아해요." },
        { en: "I like my dog.", ko: "나는 내 강아지를 좋아해요.", ex: "I like my dog because he is funny.", exKo: "나는 내 강아지가 웃겨서 좋아해요." },
        { en: "I don't like rain.", ko: "나는 비를 좋아하지 않아요.", ex: "I don't like rain in the morning.", exKo: "나는 아침의 비를 좋아하지 않아요." },
      ], "싫다는 don't + 동사원형으로 말합니다."),
      lesson("Lesson 5", "묻고 답하기 (Do you ~?)", [
        { en: "Do you like music?", ko: "너는 음악을 좋아하니?", ex: "Do you like music at night?", exKo: "너는 밤에 음악 듣는 걸 좋아하니?" },
        { en: "Yes, I do.", ko: "응, 좋아해요.", ex: "Yes, I do. I listen every day.", exKo: "응, 좋아해요. 나는 매일 들어요." },
        { en: "What do you want?", ko: "너는 무엇을 원하니?", ex: "What do you want for your birthday?", exKo: "생일에 무엇을 받고 싶니?" },
      ], "대답은 Yes, I do. / No, I don't. 로 짧게 합니다."),
      lesson("Lesson 6", "어제 한 일 (과거)", [
        { en: "I went to the park.", ko: "나는 공원에 갔어요.", ex: "I went to the park with my sister.", exKo: "나는 여동생과 공원에 갔어요." },
        { en: "I watched a movie.", ko: "나는 영화를 봤어요.", ex: "I watched a funny movie last night.", exKo: "나는 어젯밤에 재미있는 영화를 봤어요." },
        { en: "I was tired.", ko: "나는 피곤했어요.", ex: "I was tired after school.", exKo: "나는 방과 후에 피곤했어요." },
      ], "go → went, watch → watched 처럼 모양이 바뀝니다."),
      lesson("Lesson 7", "내일 할 일 (미래)", [
        { en: "I will study English.", ko: "나는 영어를 공부할 거예요.", ex: "I will study English tomorrow.", exKo: "나는 내일 영어를 공부할 거예요." },
        { en: "I will meet my friend.", ko: "나는 친구를 만날 거예요.", ex: "I will meet my friend at the library.", exKo: "나는 도서관에서 친구를 만날 거예요." },
        { en: "It will be sunny.", ko: "날씨가 맑을 거예요.", ex: "It will be sunny this weekend.", exKo: "이번 주말은 날씨가 맑을 거예요." },
      ], "앞으로의 일은 will + 동사원형으로 말합니다."),
    ],
  },

  /* ───────────────────────── A1-2 · 일상 단어 300 ───────────────────────── */
  wz_002: {
    pages: [
      cover(
        "영고 잉글리시 A1-2",
        "A1 · 단어",
        "일상 단어 300 — 하루에 쓰는 21단어",
        "단어를 누르면 뜻과 예문이 함께 보이고, 🔊 버튼으로 발음을 들을 수 있어요."
      ),
      lesson("Part 1", "가족 Family", [
        { en: "mother", ko: "어머니", ex: "My mother cooks dinner every day.", exKo: "우리 어머니는 매일 저녁을 하세요." },
        { en: "brother", ko: "형, 오빠, 남동생", ex: "My brother plays soccer with me.", exKo: "내 형은 나와 축구를 해요." },
        { en: "grandmother", ko: "할머니", ex: "My grandmother lives in the countryside.", exKo: "우리 할머니는 시골에 사세요." },
      ], "가족 호칭은 한 단어가 여러 뜻으로 쓰여요. brother 는 형·오빠·남동생 모두 됩니다."),
      lesson("Part 2", "음식 Food", [
        { en: "breakfast", ko: "아침 식사", ex: "I eat breakfast at seven.", exKo: "나는 일곱 시에 아침을 먹어요." },
        { en: "vegetable", ko: "채소", ex: "Vegetables are good for your health.", exKo: "채소는 건강에 좋아요." },
        { en: "water", ko: "물", ex: "Please drink water after exercise.", exKo: "운동 후에는 물을 마시세요." },
      ], "끼니는 breakfast(아침) · lunch(점심) · dinner(저녁) 세 단어로 기억하세요."),
      lesson("Part 3", "학교 School", [
        { en: "classroom", ko: "교실", ex: "Our classroom is on the second floor.", exKo: "우리 교실은 2층에 있어요." },
        { en: "homework", ko: "숙제", ex: "I do my homework before dinner.", exKo: "나는 저녁 전에 숙제를 해요." },
        { en: "library", ko: "도서관", ex: "I borrow books from the library.", exKo: "나는 도서관에서 책을 빌려요." },
      ], "borrow 는 '빌리다', lend 는 '빌려주다'예요."),
      lesson("Part 4", "집 Home", [
        { en: "kitchen", ko: "부엌", ex: "My mother is in the kitchen.", exKo: "우리 어머니는 부엌에 계세요." },
        { en: "window", ko: "창문", ex: "Please open the window.", exKo: "창문을 열어 주세요." },
        { en: "chair", ko: "의자", ex: "This chair is very comfortable.", exKo: "이 의자는 아주 편해요." },
      ], "방 이름: room · living room · bathroom · bedroom"),
      lesson("Part 5", "날씨 Weather", [
        { en: "sunny", ko: "맑은", ex: "It is sunny today.", exKo: "오늘은 날씨가 맑아요." },
        { en: "rain", ko: "비", ex: "I don't like rain.", exKo: "나는 비를 좋아하지 않아요." },
        { en: "cold", ko: "추운", ex: "It is cold in winter.", exKo: "겨울에는 추워요." },
      ], "날씨를 말할 때는 It is ~ 로 시작합니다."),
      lesson("Part 6", "감정 Feelings", [
        { en: "happy", ko: "기쁜", ex: "I am happy to see you.", exKo: "너를 만나서 기뻐요." },
        { en: "tired", ko: "피곤한", ex: "I am tired after school.", exKo: "나는 방과 후에 피곤해요." },
        { en: "worried", ko: "걱정하는", ex: "She is worried about the test.", exKo: "그녀는 시험을 걱정해요." },
      ], "be worried about ~ 은 '~을 걱정하다'입니다."),
      lesson("Part 7", "시간 Time", [
        { en: "morning", ko: "아침", ex: "I run in the morning.", exKo: "나는 아침에 달려요." },
        { en: "weekend", ko: "주말", ex: "We go hiking on the weekend.", exKo: "우리는 주말에 등산을 가요." },
        { en: "always", ko: "항상", ex: "She is always kind.", exKo: "그녀는 항상 친절해요." },
      ], "often(자주) · sometimes(가끔) · never(전혀 ~않다)도 함께 익혀 보세요."),
    ],
  },

  /* ───────────────────────── A2-1 · 짧은 대화 익히기 ───────────────────────── */
  wz_003: {
    pages: [
      cover(
        "영고 잉글리시 A2-1",
        "A2 · 회화",
        "짧은 대화 익히기 — 하루의 21가지 대화",
        "실제로 주고받는 짧은 문장이에요. 🔊 로 듣고 그대로 따라 말해 보세요."
      ),
      lesson("Talk 1", "인사와 자기소개", [
        { en: "Nice to meet you.", ko: "만나서 반가워요.", ex: "Nice to meet you. I'm Mina.", exKo: "만나서 반가워요. 저는 미나예요." },
        { en: "How are you?", ko: "어떻게 지내세요?", ex: "Hi, Tom. How are you today?", exKo: "안녕, 톰. 오늘 어떻게 지내?" },
        { en: "I'm fine, thank you.", ko: "잘 지내요, 고마워요.", ex: "I'm fine, thank you. And you?", exKo: "잘 지내요, 고마워요. 너는?" },
      ], "처음 만나면 Nice to meet you. 다시 만나면 Good to see you. 를 씁니다."),
      lesson("Talk 2", "길 묻기", [
        { en: "Excuse me, where is the station?", ko: "실례합니다, 역이 어디예요?", ex: "Excuse me, where is the subway station?", exKo: "실례합니다, 지하철역이 어디예요?" },
        { en: "Go straight and turn left.", ko: "쭉 가서 왼쪽으로 도세요.", ex: "Go straight and turn left at the bank.", exKo: "쭉 가서 은행에서 왼쪽으로 도세요." },
        { en: "It's about five minutes.", ko: "5분쯤 걸려요.", ex: "It's about five minutes on foot.", exKo: "걸어서 5분쯤 걸려요." },
      ], "길을 물을 때는 Excuse me 로 시작하면 좋아요."),
      lesson("Talk 3", "가게에서", [
        { en: "How much is this?", ko: "이거 얼마예요?", ex: "How much is this blue shirt?", exKo: "이 파란 셔츠 얼마예요?" },
        { en: "Can I try this on?", ko: "이거 입어봐도 돼요?", ex: "Can I try this on in a smaller size?", exKo: "이거 더 작은 사이즈로 입어봐도 돼요?" },
        { en: "I'll take it.", ko: "이걸로 할게요.", ex: "It's nice. I'll take it.", exKo: "좋네요. 이걸로 할게요." },
      ], "물건을 살 때는 I'll take it. 한마디면 충분합니다."),
      lesson("Talk 4", "전화 대화", [
        { en: "Hello, this is Jina.", ko: "여보세요, 지나입니다.", ex: "Hello, this is Jina speaking.", exKo: "여보세요, 지나입니다." },
        { en: "Can I speak to Minho?", ko: "민호와 통화할 수 있을까요?", ex: "Can I speak to Minho, please?", exKo: "민호와 통화할 수 있을까요?" },
        { en: "Sorry, he's not here.", ko: "죄송해요, 지금 없어요.", ex: "Sorry, he's not here right now.", exKo: "죄송해요, 지금은 없어요." },
      ], "전화에서는 I am Jina. 보다 This is Jina. 를 씁니다."),
      lesson("Talk 5", "약속 잡기", [
        { en: "Are you free on Saturday?", ko: "토요일에 시간 있어?", ex: "Are you free on Saturday afternoon?", exKo: "토요일 오후에 시간 있어?" },
        { en: "What about two o'clock?", ko: "두 시는 어때?", ex: "What about two o'clock at the cafe?", exKo: "카페에서 두 시는 어때?" },
        { en: "Sounds good.", ko: "좋아.", ex: "Sounds good. See you then.", exKo: "좋아. 그때 봐." },
      ], "시간을 제안할 때 What about ~? 을 쓰면 부드럽습니다."),
      lesson("Talk 6", "도움 요청", [
        { en: "Could you help me?", ko: "저를 도와주실 수 있나요?", ex: "Could you help me with this bag?", exKo: "이 가방 좀 도와주실 수 있나요?" },
        { en: "Sure, no problem.", ko: "물론이죠, 문제 없어요.", ex: "Sure, no problem at all.", exKo: "물론이죠, 전혀 문제 없어요." },
        { en: "Thank you for your help.", ko: "도와주셔서 감사합니다.", ex: "Thank you for your help today.", exKo: "오늘 도와주셔서 감사합니다." },
      ], "Could you ~? 는 Can you ~? 보다 정중한 부탁입니다."),
      lesson("Talk 7", "사과와 감사", [
        { en: "I'm sorry I'm late.", ko: "늦어서 미안해요.", ex: "I'm sorry I'm late. The bus was slow.", exKo: "늦어서 미안해요. 버스가 느렸어요." },
        { en: "That's all right.", ko: "괜찮아요.", ex: "That's all right. Don't worry.", exKo: "괜찮아요. 걱정하지 마세요." },
        { en: "Thanks a lot for coming.", ko: "와 줘서 정말 고마워.", ex: "Thanks a lot for coming today.", exKo: "오늘 와 줘서 정말 고마워." },
      ], "사과에는 이유를 한 문장 덧붙이면 훨씬 자연스럽습니다."),
    ],
  },

  /* ───────────────────────── A2-2 · 시제와 문장 패턴 ───────────────────────── */
  wz_004: {
    pages: [
      cover(
        "영고 잉글리시 A2-2",
        "A2 · 문법",
        "시제와 문장 패턴 — 시간을 바꿔 말하는 21문장",
        "같은 내용도 시제에 따라 달라져요. 한 쪽씩 넘기며 소리 내어 읽어 보세요."
      ),
      lesson("Step 1", "지금 하고 있어요 (현재진행)", [
        { en: "I am reading a book.", ko: "나는 책을 읽는 중이에요.", ex: "I am reading a book in my room.", exKo: "나는 내 방에서 책을 읽는 중이에요." },
        { en: "She is cooking dinner.", ko: "그녀는 저녁을 만드는 중이에요.", ex: "She is cooking dinner for us.", exKo: "그녀는 우리를 위해 저녁을 만드는 중이에요." },
        { en: "They are playing outside.", ko: "그들은 밖에서 놀고 있어요.", ex: "They are playing soccer outside.", exKo: "그들은 밖에서 축구를 하고 있어요." },
      ], "be동사 + -ing 는 '지금 하는 중'입니다."),
      lesson("Step 2", "늘 하는 일 vs 지금 하는 일", [
        { en: "I usually walk to school.", ko: "나는 보통 걸어서 학교에 가요.", ex: "I usually walk to school, but today I take the bus.", exKo: "나는 보통 걸어서 학교에 가지만 오늘은 버스를 타요." },
        { en: "I am walking now.", ko: "나는 지금 걷고 있어요.", ex: "I am walking to the station now.", exKo: "나는 지금 역으로 걷고 있어요." },
        { en: "He works at a bank.", ko: "그는 은행에서 일해요.", ex: "He works at a bank near my house.", exKo: "그는 우리 집 근처 은행에서 일해요." },
      ], "usually·every day 는 현재, now·today 는 진행과 잘 어울립니다."),
      lesson("Step 3", "어제 있었던 일 (과거)", [
        { en: "I visited my grandmother.", ko: "나는 할머니를 방문했어요.", ex: "I visited my grandmother last weekend.", exKo: "나는 지난 주말에 할머니를 방문했어요." },
        { en: "We ate lunch together.", ko: "우리는 함께 점심을 먹었어요.", ex: "We ate lunch together at noon.", exKo: "우리는 정오에 함께 점심을 먹었어요." },
        { en: "Did you finish your homework?", ko: "숙제 다 했니?", ex: "Did you finish your homework last night?", exKo: "어젯밤에 숙제 다 했니?" },
      ], "과거 의문문은 Did + 동사원형입니다."),
      lesson("Step 4", "내일 있을 일 (미래)", [
        { en: "I will call you tonight.", ko: "오늘 밤에 전화할게.", ex: "I will call you tonight after dinner.", exKo: "저녁 먹고 오늘 밤에 전화할게." },
        { en: "We are going to travel.", ko: "우리는 여행을 갈 거예요.", ex: "We are going to travel to Jeju next month.", exKo: "우리는 다음 달에 제주로 여행을 갈 거예요." },
        { en: "It will not rain tomorrow.", ko: "내일은 비가 오지 않을 거예요.", ex: "It will not rain tomorrow, so we can go out.", exKo: "내일은 비가 오지 않아서 외출할 수 있어요." },
      ], "will 은 그 자리에서 정한 일, be going to 는 이미 정한 계획에 잘 씁니다."),
      lesson("Step 5", "지금까지 해 온 일 (현재완료)", [
        { en: "I have finished the report.", ko: "나는 보고서를 끝냈어요.", ex: "I have finished the report already.", exKo: "나는 보고서를 이미 끝냈어요." },
        { en: "She has lived here for ten years.", ko: "그녀는 여기서 10년째 살고 있어요.", ex: "She has lived here for ten years.", exKo: "그녀는 여기서 10년 동안 살았어요." },
        { en: "Have you ever seen a whale?", ko: "고래를 본 적 있니?", ex: "Have you ever seen a whale in the sea?", exKo: "바다에서 고래를 본 적 있니?" },
      ], "have + 과거분사는 경험과 계속을 함께 나타냅니다."),
      lesson("Step 6", "할 수 있어요·해야 해요 (조동사)", [
        { en: "I can swim very well.", ko: "나는 수영을 아주 잘할 수 있어요.", ex: "I can swim very well in the sea.", exKo: "나는 바다에서 수영을 아주 잘할 수 있어요." },
        { en: "You should go to bed early.", ko: "너는 일찍 자야 해.", ex: "You should go to bed early tonight.", exKo: "너는 오늘 밤 일찍 자야 해." },
        { en: "We must wear a helmet.", ko: "우리는 헬멧을 써야 해요.", ex: "We must wear a helmet when we ride.", exKo: "우리는 탈 때 헬멧을 써야 해요." },
      ], "can(할 수 있다) · should(하는 게 좋다) · must(반드시 해야 한다)"),
      lesson("Step 7", "더·가장 (비교)", [
        { en: "This book is easier than that one.", ko: "이 책이 저 책보다 쉬워요.", ex: "This book is easier than that one for beginners.", exKo: "이 책은 초보자에게 저 책보다 쉬워요." },
        { en: "She is the tallest in my class.", ko: "그녀는 우리 반에서 가장 커요.", ex: "She is the tallest in my class.", exKo: "그녀는 우리 반에서 키가 가장 커요." },
        { en: "Today is warmer than yesterday.", ko: "오늘이 어제보다 따뜻해요.", ex: "Today is warmer than yesterday, so let's walk.", exKo: "오늘이 어제보다 따뜻하니 걸어가요." },
      ], "비교급에는 than, 최상급에는 in/of 를 붙입니다."),
    ],
  },

  /* ───────────────────────── B1-1 · 독해 첫걸음 ───────────────────────── */
  wz_005: {
    pages: [
      cover(
        "영고 잉글리시 B1-1",
        "B1 · 독해",
        "독해 첫걸음 — 글을 읽는 21가지 열쇠",
        "문장을 읽고 뜻을 확인한 뒤, 예문으로 같은 구조를 한 번 더 익혀 보세요."
      ),
      lesson("Unit 1", "글의 중심 생각 찾기", [
        { en: "Many students read before bed.", ko: "많은 학생이 자기 전에 책을 읽는다.", ex: "Many students read before bed because it helps them sleep.", exKo: "많은 학생이 잠에 도움이 되기 때문에 자기 전에 책을 읽는다." },
        { en: "Reading every day builds vocabulary.", ko: "매일 읽으면 어휘력이 늘어난다.", ex: "Reading every day builds vocabulary faster than memorizing lists.", exKo: "매일 읽는 것이 단어 목록을 외우는 것보다 어휘력을 빨리 늘린다." },
        { en: "The main idea is in the first sentence.", ko: "중심 생각은 첫 문장에 있다.", ex: "The main idea is in the first sentence of the paragraph.", exKo: "중심 생각은 문단의 첫 문장에 있다." },
      ], "영어 글은 첫 문장에 중심 생각이 오는 경우가 많습니다."),
      lesson("Unit 2", "원인과 결과", [
        { en: "Because it rained, the game was canceled.", ko: "비가 와서 경기가 취소되었다.", ex: "Because it rained all morning, the game was canceled.", exKo: "아침 내내 비가 와서 경기가 취소되었다." },
        { en: "He studied hard, so he passed.", ko: "그는 열심히 공부해서 합격했다.", ex: "He studied hard, so he passed the exam.", exKo: "그는 열심히 공부해서 시험에 합격했다." },
        { en: "As a result, prices went up.", ko: "그 결과 가격이 올랐다.", ex: "As a result, prices went up last month.", exKo: "그 결과 지난달 가격이 올랐다." },
      ], "because(원인) · so(결과) · as a result(그 결과)를 표시어로 잡으세요."),
      lesson("Unit 3", "대명사와 지시어 따라가기", [
        { en: "They moved to a new city.", ko: "그들은 새 도시로 이사했다.", ex: "They moved to a new city last spring.", exKo: "그들은 지난봄에 새 도시로 이사했다." },
        { en: "There, they found a small school.", ko: "그곳에서 그들은 작은 학교를 발견했다.", ex: "There, they found a small school for their children.", exKo: "그곳에서 그들은 아이들을 위한 작은 학교를 찾았다." },
        { en: "It became their favorite place.", ko: "그곳은 그들이 가장 좋아하는 장소가 되었다.", ex: "It became their favorite place in the city.", exKo: "그곳은 도시에서 그들이 가장 좋아하는 장소가 되었다." },
      ], "they·there·it 이 무엇을 가리키는지 앞 문장에서 확인합니다."),
      lesson("Unit 4", "순서대로 읽기", [
        { en: "First, wash your hands.", ko: "먼저 손을 씻으세요.", ex: "First, wash your hands with soap.", exKo: "먼저 비누로 손을 씻으세요." },
        { en: "Next, cut the vegetables.", ko: "다음으로 채소를 자르세요.", ex: "Next, cut the vegetables into small pieces.", exKo: "다음으로 채소를 작게 자르세요." },
        { en: "Finally, cook them for ten minutes.", ko: "마지막으로 10분 동안 익히세요.", ex: "Finally, cook them for ten minutes on low heat.", exKo: "마지막으로 약한 불에서 10분 동안 익히세요." },
      ], "first → next → finally 는 설명문의 기본 순서입니다."),
      lesson("Unit 5", "사실과 의견 구분하기", [
        { en: "The library opens at nine.", ko: "도서관은 9시에 문을 연다.", ex: "The library opens at nine every weekday.", exKo: "도서관은 평일마다 9시에 문을 연다." },
        { en: "I think the library is too small.", ko: "나는 도서관이 너무 작다고 생각한다.", ex: "I think the library is too small for our town.", exKo: "나는 우리 동네에 도서관이 너무 작다고 생각한다." },
        { en: "In my opinion, we need more books.", ko: "내 생각에는 책이 더 필요하다.", ex: "In my opinion, we need more books for children.", exKo: "내 생각에는 아이들을 위한 책이 더 필요하다." },
      ], "I think · In my opinion 뒤에는 의견이 옵니다."),
      lesson("Unit 6", "글의 목적 찾기", [
        { en: "This letter is to thank you.", ko: "이 편지는 감사드리기 위한 것이다.", ex: "This letter is to thank you for your help.", exKo: "이 편지는 도움에 감사드리기 위한 것이다." },
        { en: "The notice tells students about the trip.", ko: "그 안내문은 학생들에게 여행을 알려 준다.", ex: "The notice tells students about the science trip.", exKo: "그 안내문은 학생들에게 과학 여행을 알려 준다." },
        { en: "The writer wants us to save water.", ko: "글쓴이는 우리가 물을 아끼기를 바란다.", ex: "The writer wants us to save water at school.", exKo: "글쓴이는 우리가 학교에서 물을 아끼기를 바란다." },
      ], "편지·안내문·광고는 목적이 첫 줄에 드러납니다."),
      lesson("Unit 7", "한 문장으로 요약하기", [
        { en: "In short, the plan worked well.", ko: "요약하면 그 계획은 잘 통했다.", ex: "In short, the plan worked well for everyone.", exKo: "요약하면 그 계획은 모두에게 잘 통했다." },
        { en: "To sum up, practice is the key.", ko: "정리하면 연습이 핵심이다.", ex: "To sum up, daily practice is the key to speaking.", exKo: "정리하면 매일 연습이 말하기의 핵심이다." },
        { en: "The passage is mainly about health.", ko: "이 글은 주로 건강에 관한 것이다.", ex: "The passage is mainly about healthy habits.", exKo: "이 글은 주로 건강한 습관에 관한 것이다." },
      ], "In short · To sum up 뒤에는 글 전체의 요약이 옵니다."),
    ],
  },

  /* ───────────────────────── B2-1 · 긴 문장 읽기 ───────────────────────── */
  wz_006: {
    pages: [
      cover(
        "영고 잉글리시 B2-1",
        "B2 · 독해",
        "긴 문장 읽기 — 길어진 문장을 끊어 읽는 21문장",
        "한 문장이 길어도 덩어리로 끊어 읽으면 뜻이 보입니다. 🔊 로 속도를 맞춰 들어 보세요."
      ),
      lesson("Unit 1", "관계대명사로 이어 붙인 문장", [
        { en: "The book that I borrowed was useful.", ko: "내가 빌린 책은 유용했다.", ex: "The book that I borrowed from the library was useful.", exKo: "도서관에서 빌린 그 책은 유용했다." },
        { en: "The woman who teaches us is from Canada.", ko: "우리를 가르치는 여성은 캐나다 출신이다.", ex: "The woman who teaches us English is from Canada.", exKo: "우리에게 영어를 가르치는 분은 캐나다 출신이다." },
        { en: "This is the town where I grew up.", ko: "이곳은 내가 자란 마을이다.", ex: "This is the town where I grew up as a child.", exKo: "이곳은 내가 어린 시절 자란 마을이다." },
      ], "that·who·where 앞에서 한 번 끊으면 주어와 설명이 나뉩니다."),
      lesson("Unit 2", "분사구문으로 줄인 문장", [
        { en: "Walking home, I saw an old friend.", ko: "집에 걸어가다가 나는 옛 친구를 만났다.", ex: "Walking home in the rain, I saw an old friend.", exKo: "비를 맞으며 집에 걸어가다가 나는 옛 친구를 만났다." },
        { en: "Surprised by the news, she called me.", ko: "그 소식에 놀라 그녀는 나에게 전화했다.", ex: "Surprised by the news, she called me right away.", exKo: "그 소식에 놀라 그녀는 곧바로 나에게 전화했다." },
        { en: "Having finished the work, we went out.", ko: "일을 마치고 우리는 외출했다.", ex: "Having finished the work early, we went out for dinner.", exKo: "일을 일찍 마치고 우리는 저녁을 먹으러 나갔다." },
      ], "쉼표 앞 덩어리는 '~하면서 / ~해서'로 해석하면 자연스럽습니다."),
      lesson("Unit 3", "수동태 문장", [
        { en: "The bridge was built in 1990.", ko: "그 다리는 1990년에 지어졌다.", ex: "The bridge was built in 1990 by local workers.", exKo: "그 다리는 1990년에 지역 노동자들에 의해 지어졌다." },
        { en: "English is spoken around the world.", ko: "영어는 전 세계에서 사용된다.", ex: "English is spoken around the world as a common language.", exKo: "영어는 공통 언어로 전 세계에서 사용된다." },
        { en: "The results will be announced tomorrow.", ko: "결과는 내일 발표될 것이다.", ex: "The results will be announced tomorrow morning.", exKo: "결과는 내일 아침에 발표될 것이다." },
      ], "be + 과거분사는 '~되다'로 읽습니다."),
      lesson("Unit 4", "긴 주어를 다루는 문장", [
        { en: "To learn a language takes time.", ko: "언어를 배우는 데는 시간이 걸린다.", ex: "To learn a language well takes time and patience.", exKo: "언어를 잘 배우는 데는 시간과 인내가 필요하다." },
        { en: "It is important to ask questions.", ko: "질문하는 것이 중요하다.", ex: "It is important to ask questions when you don't understand.", exKo: "이해하지 못할 때 질문하는 것이 중요하다." },
        { en: "What he said made everyone laugh.", ko: "그가 한 말이 모두를 웃게 했다.", ex: "What he said at the meeting made everyone laugh.", exKo: "회의에서 그가 한 말이 모두를 웃게 했다." },
      ], "It ... to ~ 구문은 '~하는 것은 …하다'로 옮깁니다."),
      lesson("Unit 5", "연결어로 이어진 문장", [
        { en: "However, the result was different.", ko: "그러나 결과는 달랐다.", ex: "However, the result was different from what we expected.", exKo: "그러나 결과는 우리가 예상한 것과 달랐다." },
        { en: "Although it was difficult, she never gave up.", ko: "어려웠지만 그녀는 결코 포기하지 않았다.", ex: "Although it was difficult at first, she never gave up.", exKo: "처음에 어려웠지만 그녀는 결코 포기하지 않았다." },
        { en: "Therefore, we decided to wait.", ko: "그래서 우리는 기다리기로 했다.", ex: "Therefore, we decided to wait until next week.", exKo: "그래서 우리는 다음 주까지 기다리기로 했다." },
      ], "however(그러나) · although(비록 ~지만) · therefore(그러므로)"),
      lesson("Unit 6", "가정과 추측", [
        { en: "If I had more time, I would travel.", ko: "시간이 더 있다면 여행할 텐데.", ex: "If I had more time, I would travel around the world.", exKo: "시간이 더 있다면 세계를 여행할 텐데." },
        { en: "She must be tired after the trip.", ko: "그녀는 여행 후에 분명 피곤할 것이다.", ex: "She must be tired after the long trip.", exKo: "그녀는 긴 여행 후에 분명히 피곤할 것이다." },
        { en: "It might rain later today.", ko: "오늘 늦게 비가 올지도 모른다.", ex: "It might rain later today, so take an umbrella.", exKo: "오늘 늦게 비가 올지도 모르니 우산을 챙기세요." },
      ], "must be(틀림없다) · might(어쩌면) 로 확신의 정도를 조절합니다."),
      lesson("Unit 7", "긴 문장 실전", [
        { en: "People who read regularly tend to remember words longer than those who do not.", ko: "규칙적으로 읽는 사람은 그렇지 않은 사람보다 단어를 더 오래 기억하는 경향이 있다.", ex: "Students who read regularly tend to remember words longer.", exKo: "규칙적으로 읽는 학생은 단어를 더 오래 기억하는 경향이 있다." },
        { en: "The more you practice speaking, the more confident you become.", ko: "말하기를 더 많이 연습할수록 더 자신감이 생긴다.", ex: "The more you listen, the more you understand.", exKo: "더 많이 들을수록 더 많이 이해하게 된다." },
        { en: "What matters most is not how fast you read but how well you understand.", ko: "가장 중요한 것은 얼마나 빨리 읽는지가 아니라 얼마나 잘 이해하는지이다.", ex: "What matters most is how well you understand.", exKo: "가장 중요한 것은 얼마나 잘 이해하는지이다." },
      ], "the more ~, the more … 는 '~할수록 더 …하다'입니다."),
    ],
  },
};

/** id → 8쪽 배열 (없으면 null) */
export function getWebzinePages(id) {
  const pack = WEBZINE_PAGES[id];
  return pack && Array.isArray(pack.pages) && pack.pages.length ? pack.pages : null;
}
