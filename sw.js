/* 영고 English Go — 오프라인에서도 앱이 열리도록 하는 서비스 워커.
   모든 HTML 은 항상 네트워크 우선으로 최신 배포본을 받고, 오프라인일 때만 캐시를 사용한다.

   ⚠️ 2027-01-02 수정 (younggo-v75) — 🔁 live_activity 익명 방문자 ID vid · 재방문(D1+) returning · is_internal 추가 (배틀링고·읽기클릭과 같은 규칙 · ₩0 · IP·이메일 0%):
     · vid: localStorage bl_vid 에 1번만 무작위 생성('v'+16진수 20자리) — 하루가 지나도 같은 값이라 고유 방문자·재방문을 셀 수 있다
     · returning(boolean · visit 문서에만): 이 브라우저가 오늘(KST) 이전 날에 이미 방문했으면 true (방문 날짜 bl_vdays 최근 30일 · visit 성공 HTTP 200 시 기록)
     · is_internal(boolean · 모든 문서): 운영진·검수·로봇 → 관제탑 실사용 집계에서 뺌 (?internal=1 · Playwright webdriver · Headless UA · bl_internal='1')
     · 하드 제외(요청 0건 · 예전 그대로): ?qa=1·?e2e=1·?robot=1·?me=1·?exclude=1 · bmn_exclude_visit=1 · localhost
     · 기존 live_activity 필드 8개(site·event·route·device·sid·day·siteDay·bucket)+from·tz·lang·src 그대로 · 게임·화면 로직 무손상 · SW 캐시 younggo-v75

   ⚠️ 2027-01-01 수정 (younggo-v74) — 🔍 전수감사 데이터 결함 D2 수리(교재 「기초 영어 동사 191」 문항 문구만 정리 · 게임 규칙·화면 변경 없음):
     · 같은 한국어 프롬프트에 영어 정답이 두 개(복수 정답)이던 8동사(대답하다 answer/reply · 닦다 brush/wipe · 도착하다 arrive/reach · 설명하다 explain/describe)의 타이핑 16 · 스펠링 8 · 카드뒤집기 8 = 32아이템
     · 프롬프트에 괄호 단서 추가 — 대답하다 (질문에 대답) / 대답하다 (편지·이메일에 답장) · 닦다 (이를 닦다) / 닦다 (물건을 닦다) · 도착하다 (장소에 도착) / 도착하다 (목적지에 도달) · 설명하다 (자세히 설명) / 설명하다 (묘사하다) — timedQuizOptionGenerator.js 에 이미 적혀 있던 의미 구분 그대로
     · 스펠링·카드뒤집기는 '대답하다 (질문에 대답 · 현재형)' 꼴 · hint 머리말도 같은 단서로 통일 · timed-quiz 문제 문장(영어 단어)은 그대로
     · 확인: 교재 1,320문항 정규화 프롬프트→정답 충돌 0 (typing 378 · spelling 182 · card-flip 191 · timed-quiz 569)
   ⚠️ 2026-12-31 수정 (younggo-v73) — 🎤 영화·미드 말투 변신 ① 첫 화면에서 바로 '따라 말하고 발음 체크' (public/games/drama-tone.html · ₩0 · 외부 요청 0):
     · ① 말투 변신 대사 카드 안 듣기/천천히 0.7배속 바로 아래 큰 버튼 '🎤 따라 말하고 발음 체크'(54px 터치) — 탭 이동 없이 그 자리에서 en-US 음성 인식
     · 인식 중 '🔴 듣고 있어요… 다시 누르면 종료'(다시 누르면 종료) → 즉시 일치율 % 점수판 + 들린 말 + 틀린/누락 단어 빨간 표시 + 🐢 0.7x 다시 듣기 / 🔁 다시 말하기
     · 80%↑ 🎉 완벽에 가까워요!(효과음·초록) · 50~79% 👍 거의 다 왔어요! 빨간 단어만 다시! · 50%↓ 🔁 0.7배속으로 듣고 한 번 더!
     · 미지원·권한거부·무음은 기존과 같은 친절한 안내 + 😀 스스로 체크 · ② 말투 퀴즈 · ③ 따라 말하기 · 푸터 · 저작권 배지 · speechSynthesis unlock 그대로 · 금지어 0
   ⚠️ 2026-12-31 수정 (younggo-v72) — 🎬 영화·미드 말투 변신 정식 탑재 (#/game/drama-tone · public/games/drama-tone.html · ₩0 · 외부 요청 0):
     · 10상황 × 4말투 = 40문장 — 👔 Office(비즈니스) · 😎 Buddy(찐친) · 🎩 Classic(고전/품격) · 💘 Rom-Com(로맨스)
     · 각 문장: 자연스러운 미국식 영어 + 한글 발음 힌트 + 한국어 뜻 + 상황 1줄 설명(KO 기본 · 한·영 토글) — 오리지널 창작 대사(실제 영화·드라마 대사 복제 0)
     · 무료 speechSynthesis(en-US · 1.0x/0.7x) + Web Audio 효과음 + 말투 퀴즈 10문제 + 🎤 따라 말하기(en-US 단어 일치율) · 3단계 안내 카드 · localStorage dramaTone.yg.v1
     · 게임 허브 NEW 카드(🎬 영화·미드 말투 변신) · RouletteGamePage.jsx iframe 래퍼 · 금지어 0
   ⚠️ 2026-12-31 수정 (younggo-v71) — 📧 푸터 문의 메일을 회사 메일로 교체: henry88587113@gmail.com → contact@battlelingo.com (mailto 일치 · 개통)
   ⚠️ 2026-12-31 수정 (younggo-v70) — 📞 하단 푸터 문의 연락처·브랜드 표기 (Footer.jsx · 7개 언어 라벨 · 레이아웃 변경 없음):
     · 문의 전화 010-3337-8858 (tel:+821033378858) · 문의 메일 henry88587113@gmail.com (mailto)
     · 배움누리 · 코리언클릭 국제교육원 (영문 화면 BaeumNuri · KoreanClick International Education Center) — 저작권 줄 위에 1줄 추가
   ⚠️ 2026-12-31 수정 (younggo-v69) — 🔊 일상 짝꿍 동사 룰렛 100쌍 회전음·정답 자동 발음 업그레이드 (public/games/collocation-roulette.html · ₩0 · 외부 요청 0):
     · 룰렛 회전 효과음(Web Audio 합성): 칸이 바뀔 때마다 틱!(점점 느려지는 감속) → 멈출 때 뙁!·딩! · 정답 딩동!(2음) · 오답 띠용~(부드러운 하강음)
     · 헤더 🔊/🔇 효과음 토글(기본 ON · localStorage collocation100.yg.v1 에 sfx 저장) · 끄면 자동 효과음·자동 읽기 모두 끔(수동 듣기 버튼은 그대로)
     · 정답·오답 직후 0.35초 뒤 바른 짝꿍 문장 자동 읽기(speechSynthesis · 기본 en-US / 한·영 동시는 한국어 → 0.45초 쉼 → en-US · cancel 직후 70ms 가드)
     · 기존 기능·기본 en·저장키 collocation100.yg.v1 유지
   ⚠️ 2026-12-31 수정 (younggo-v68) — 🎰🗣️🔤🔄 신규 룰렛·입트임 게임 4종 정식 탑재 (게임 허브 NEW 카드 · ₩0 · 외부 요청 0):
     · 🎰 일상 짝꿍 동사 룰렛 100쌍 (#/game/collocation-roulette · public/games/collocation-roulette.html · 기본 en · localStorage collocation100.yg.v1)
     · 🗣️ 4단계 자동 입트임 드릴 (#/game/pattern-drill · public/games/pattern-drill.html · 480문장 · 기본 en · 🎤 무료 말하기 체크(Web Speech) + 70% 미만 자동 [발음 다시 공부] · 80% 이상 졸업 · patternDrill.pronWeak.v1)
     · 🔤 영어 파닉스 룰렛 (#/game/phonics-roulette · public/games/phonics-roulette.html · ?lang=en · 10첫소리 × 6모음소리 = 60단어 · 원어민 MP3 · ⭐ 도장판)
     · 🔄 영어 동사 활용 룰렛 (#/game/verb-roulette · public/games/verb-roulette.html · ?lang=en · 10동사 × 6활용 60칸 · 원어민 MP3 · ⭐ 도장)
     · 같은 출처 iframe 래퍼 RouletteGamePage.jsx · 금지어 0
   ⚠️ 2026-12-31 수정 (younggo-v67) — 뮤즈 자동검수 FAIL 31건 중 영고 4건: 미로 중등 m-g06 'I enjoy ___ to music.' (to 누락 수정) · 모의고사 어휘 문장의 대상 단어에 밑줄 표시(phenomenon·skeptical·abstract·hypothesis, data-testid="mockexam-underline") · 발문 '밑줄 친 단어' 통일
   ⚠️ 2026-12-30 수정 (younggo-v66) — 🌍 live_activity 익명 3칸: 시간대 tz(국가 추정 · 예 Africa/Lagos→나이지리아) · 언어 lang(en-NG·ko-KR) · 유입경로 src(?from=/?utm_source= · 탭 첫 진입 1회 기억) — IP 저장 0% · 기존 필드는 그대로
   ⚠️ 2026-12-29 수정 (younggo-v65) — 🐝 한·영 스펠링 비 (Spelling Bee) 정식 탑재 (#/game/spelling-bee):
     English 60 + 한국어 60 = 120단어 · 정적 MP3 240개(₩0) · 3하트·콤보·20초 타이머 · 3단계 안내 카드 ·
     채점=타일/키보드 100% · 정답 뒤 🎤 Say it aloud! 선택 보너스 · 통합 학습 이력(student_history · game spelling-bee)
   ⚠️ 2026-12-28 수정 (younggo-v64 · Wave 3-B) — 🌐 통합 이력 라벨 보완: 한영 입트임(drive_tikitaka · 🎙️ KO·EN Speak) · 말하기 세션(speaking)
     · src/lib/unifiedHistory.js SITE_META · GAME_LABELS 에 drive-tikitaka v13 라벨 추가 (기존 기능 변경 없음)

   ⚠️ 2026-12-28 수정 (younggo-v63 · Wave 2) — 🛡️ 플로팅 가림 수리 · 영어 잔존 · BGM 3배:
     · 게임(#/game/*·링고 매치·워드 레인)·방탈출·AI 회화·교재 학습 화면에서 💬 AI 안내 도우미·🐛 버그 신고 버튼 자동 숨김(src/lib/fabVisibility.js · FabVisibilityGate)
     · 영어 모드에서 💬 AI 도우미·🐛 버그 신고 창이 <html lang> 변경을 따라 영어로 전환 · ₩0 Web Audio 배경음악 3배 증폭(bright .36 · mystery .28 · duck .06 · 컴프레서 · 링고 iframe 양보)

   ⚠️ 2026-12-28 수정 (younggo-v62) — 🧩 링고 매치 · 🌧️ 링고 클릭: 워드 레인 정식 탑재 (#/game/lingo-match · #/game/word-rain):
     · public/games/lingo-match.html · public/games/word-rain.html (같은 출처 iframe · 전체 화면) · 원어민 Edge-TTS MP3 138개(public/audio/lingo/*.mp3 · ₩0)
     · Web Audio 자체 합성 BGM(₩0 · 자동 덕킹: 평소 0.12 · MP3/TTS 발음 0.03 · 🎤 마이크 0) · 🎵 BGM 토글(localStorage) · 진행 중 설정 변경 확인 모달
     · 게임 완료 → postMessage → 학습 보상(recordGameComplete) · 통합 학습 이력(student_history · site younggo) · LearningResult 저장 자동 합산 · 비로그인 무료
     · 게임 허브 NEW 카드 2개 · 7개 언어(lg.*) · 기존 기능 변경 없음 · 유료 API 0원
   ⚠️ 2026-12-28 수정 (younggo-v61) — 🎤 AI 회화 올바른 문장 자동 읽기·쉬운 교정 카드 (주은 양 피드백) + 🔒 방탈출 모바일 집중 모드 (v60):
     · 교정 카드 맨 위에 ❌ 내가 말한 것 / ✅ 이렇게 말해요: 올바른 문장 1줄(크게) / 💡 쉬운 이유 1줄(초1도 3초에 이해 · 문법 용어 0개 · 어려운 용어는 쉬운 문장으로 자동 대체)
     · 교정이 있으면 "이렇게 말하면 더 자연스러워요." + 올바른 문장을 원어민 성우(en-US-JennyNeural)로 1번 읊고 → 이어서 Ava 본문 답변 (겹치지 않게 순차 재생)
     · [🔊 다시 듣기] · [🐢 천천히(0.75x)] 버튼(1탭 즉시 재생) · AI 교정이 내장 규칙(대문자·마침표)보다 우선 표시 · 예: "i eat pan" → "I eat an apple." / "eat 뒤엔 먹을 수 있는 음식이 와요!"
     · /api/tutor·Gemini 프롬프트에 few-shot 추가 · 내장 폴백 이유도 쉬운 말로 · 유료 API 0원 · 기존 기능 변경 없음
   ⚠️ 2026-12-28 수정 (younggo-v59) — 📊 통합 학습 보상 합계 (unified_rewards) — 읽기클릭·말문클릭·영고 한 아이디 합산 (+ 데모 계정 @younggo.kr 은 쓰기 없이 읽기만 · 영고 칸은 speak-young-go-live records/UnifiedRewards:{emailKey}):
     · #/rewards 3초 요약(불꽃·별·이번 주 XP)에 다른 앱(unified_rewards/{emailKey})의 기록을 합산 표시 (로그인 시)
     · 새 카드 「📊 통합 학습 합계」 — 읽기클릭·말문클릭 별·XP·연속·이번 주 XP 행 (unifiedRewards.js · 클라우드 합계, ₩0)
     · readclick 통합 이력 세션·라벨 추가 · 데모 계정(@younggo.kr)은 클라우드 기록 안 남김 · 실패해도 이 기기 기록으로 그대로 동작
     · 기존 몬스터 단어 막기·학습 보상·게임·다국어·PWA 변경 없음 · 유료 API 0원
   ⚠️ 2026-12-28 수정 (younggo-v54) — 👾 몬스터 단어 막기 (Word Defense) 정식 탑재 (#/game/word-defense):
     · 캔버스 몬스터 타워 디펜스 — 몬스터가 머리에 쓴 문제를 읽고 3색 대포(Past·Present·Future 또는 영어 뜻 3지선다)로 정답을 쏜다
     · 문제은행 111문항: 시제 45(Past·Present·Future 각 15) + 한국어 낱말·표현 → 영어 뜻 66 — 모두 정답 정확히 1개 · 보기 3개 섞기
     · 하트 3 · 5마리 잡을 때마다 웨이브 업 · 콤보 점수 · 오답이면 정답 대포 초록 번쩍 + "정답" 표시 · 게임 오버 → 다시 하기 · 최고 점수 기억
     · 시작 직후 3단계 "어떻게 하는지" 안내 카드(큰 이모지·큰 글씨) · ❓ 다시 보기 · 소리 토글(WebAudio 비프 + 무료 speechSynthesis · 유료 API 0원)
     · 7개 언어(wd.* · ko/en/ja/zh/es/vi + id 영어 대체) · 게임 허브 NEW 카드 연결 · 게임 오버 시 학습 보상 자동 적립 · 기존 기능 변경 없음
   ⚠️ 2026-12-28 수정 (younggo-v53) — 🏆 학습 보상(#/rewards · ₩0 · localStorage · 비환전) 신규:
     · 🔥 연속 출석 불꽃(스트릭) & 이번 주 달력 스탬프 · 3·7·14·30일 배지 — 하루 1번 학습/게임/도장으로 불꽃 +1일
     · ⭐ 비환전 학습 별(★) & 꾸미기 상점 — 칭호·배지·프로필 테두리·테마 색상 해제/적용(새로고침 유지) · 환전·양도·현금/기프티콘/상품권 교환·랜덤 뽑기 없음
     · ⚡ 주간 학습 리그(브론즈~마스터 5티어) — 이번 주(월~일 KST) XP 기준 · 개인 목표 게이지 · 비로그인은 이 기기 기록, 로그인은 서버 LearningResult(이번 주·내 계정) 실제 기록과 합산(최댓값·중복 계산 없음) · 다른 사람 순위 지어내기 없음
     · 🎓 30일 완주 목표 안내판 — 수료증·장학 심사(준비 중) / 학습 별 기부 캠페인(예정) 안내만 · 현금 지급·결제 연동 없음
     · 첫 진입 3단계 안내 카드(syg.rewards.tutorial.v1) · 상단 메뉴 🏆 학습 보상 · 게임 완료(GameComplete·문장 늘리기)·오답노트 복습에서 자동 적립 · 7개 언어
     · 기존 기능(15게임·방탈출·교재·AI 튜터·튜토리얼·다국어·PWA) 변경 없음 · 유료 API 0원
   ⚠️ 2026-12-26 수정 (younggo-v52) — 📅 AI 대화·AI 안내 도우미·AI 선생님: 현재 한국 시각(Asia/Seoul) 날짜·요일 자동 반영 —
     "오늘 무슨 요일이야?"에 날짜·요일을 모른다고 답하던 문제 수리: Gemini 지시문에 [CURRENT TIME] 블록 + 날짜·요일 질문은 내장 엔진·안내 도우미에서 로컬 즉답(LLM 실패에도 정확)
   ⚠️ 2026-12-26 수정 (younggo-v51) — 🃏 고스톱 UX P0: 게임 카드 탭=즉시 시작(마지막 모드·난이도 localStorage syg.lastPlay.v1 · [모드·난이도 바꾸기]로 변경) ·
     모바일 게임 화면 아래 여백(96px+safe-area)으로 플로팅 버튼이 마지막 줄 보기를 안 가림 · 정답 손맛(+10·연속 콤보 점수 팝업 + 탁 붙는 애니메이션) · 뜻(번역)은 답 뒤 공개(문맥 어휘·동의어)
   ⚠️ 2026-12-26 수정 (younggo-v50) — 🎮 인터랙티브 튜토리얼(15게임): 학사모 병아리 캐릭터 + 크림색 말풍선 + 노란 발광 스포트라이트·화살표(클릭/입력/확인)
     · 게임 종류마다 맞춤 2~3단계(이미지클릭·카드뒤집기·타이핑·스펠링·빈칸·문장나열·패턴변환·시간제한퀴즈·패턴훈련·쉐도잉·문장늘리기·단어매치·유의어·문맥어휘·모의고사)
     · 처음 1번만 자동 표시(localStorage syg.tutorial.v1.{game}) · 게임 상단 [?] 버튼으로 언제든 다시보기 · 튜토리얼 동안 타이머 일시정지 · 7개 언어 자동
   ⚠️ 2026-12-24 수정 (younggo-v49) — 정답 셔플 3건 수리: 레벨 테스트(/level-test)·모의고사(/game/mock-exam)·문맥 어휘(/game/context-vocab)의 보기가 늘 ①(정답 100%)에 몰려 있던 문제 → 시드 고정 Fisher–Yates 셔플 + 정답 위치 균등 배치(choiceSpread.js). 정답은 문자열 비교 그대로(채점·해설·오답노트 일치)
   · 2026-12-24 수정 (younggo-v47) — 🚨 사용자 실시간 막힘(user_block) 신고 연동: 로그인/가입·게임/방탈출 시작·결과 저장·마이크 권한/루프 차단·AI 티키타카 실패를 관제탑에 1줄 자동 신고(개인정보 0)
   · 2026-12-24 수정 (younggo-v46) — 테스터 제보 4건 수리: ①카카오톡 인앱 브라우저 마이크 권한 창 반복 루프 차단
     (인식기 자동 재시작 가드/쿨다운·권한 상태 일원화) + 인앱 상단 「🌐 크롬/사파리로 열기」 배너(카카오톡 원클릭 외부 열기)
     ②영어 TTS 첫 재생이 한국어 발음으로 들리던 문제(보이스 비동기 로딩 대기 + 언어에 맞는 보이스만 선택)
     ③모바일 360~390px 레이아웃 넘침 정리 ④시간제한 퀴즈 단어/지시문 분리 표시 + `을(를)` 받침 조사 적용
   · 2026-12-23 수정 (younggo-v45) — 실시간 아바타 대화 티키타카: fastTutor temperature 0.7·maxTokens 380 · JSON 껍데기 차단 · 발화 뒤 잔향 가드 550ms
   · 2026-12-23 수정 (younggo-v44) — 구버전(Base44) 영고 DB 콘텐츠 이식: 웹진 13권(seed_rev 6)·듣기교재 11권(2,130문장,
     public/content/listening-textbooks-legacy.json)·교재별 게임 「기초 영어 동사 191」 1,320문항(textbook-basic-verbs-191.json)
     + 랜딩 "게임학습 시작하기" CTA → #/games · EN "Install · DEMO"
   · 2026-12-22 수정 (younggo-v43) — ?from=/?ref= 유입 꼬리표 추적: 방문(site_visits)·실시간 활동(live_activity)·앱 설치(app_installs) 문서에
     from 필드(90일 기억) 추가 · fromTag.js
   · 2026-12-22 수정 (younggo-v42) — 뮤즈 FAIL 3건 수리: ①학생 0명 대결 시작 차단·방 상태 표준화(waiting/playing/finished)
     ②대기 중 중계화면 상단 배지 '대기'(LIVE 는 실제 진행 중에만) ③방탈출 혼자 판 오답지(log) 저장 → 새로고침 뒤에도 복습 개수 일치
   · 2026-12-22 수정 (younggo-v41) — 내 공부 이력: 60동사·10팩·시제 표현·문장 나열(yg3d_scramble_progress_v1) 연동
   · 2026-12-22 수정 (younggo-v40) — "영고 불러오는 중…" 무한 멈춤 원인 제거
   · 예전에는 .js/.css 요청이 실패하면 caches.match('./index.html') 로 떨어져,
     모듈 스크립트 자리에 HTML 이 와 버려 "Unexpected token '<' / Failed to fetch dynamically imported module" 이 났다.
     (느린 통신·일시 끊김·새 배포 직후에 스플래시에서 영영 멈춤)
   · 이제 index.html 폴백은 "화면 이동(navigation)" 요청에만 쓴다.
     스크립트·스타일은 실패하면 캐시에 있으면 그걸, 없으면 네트워크 오류(Response.error)로 돌려준다.
     응답이 HTML(text/html)이면 자산으로 인정하지 않는다(캐시에도 넣지 않는다).
   · 해시가 박힌 ./assets/* 파일은 내용이 절대 바뀌지 않으므로 캐시 우선(cache-first)으로 써서
     4.5MB 번들을 모바일에서 매번 다시 받지 않게 한다. (새 배포는 index.html 이 새 해시를 가리킨다)
   · 화면 이동은 네트워크 우선이되 6초 넘게 느리면 저장된 index.html 을 먼저 띄운다. */
const CACHE_PREFIX = 'younggo-';
const CACHE = 'younggo-v75';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png'];
const NAV_TIMEOUT_MS = 6000;

function isHtmlResponse(res) {
  try {
    const ct = (res && res.headers && res.headers.get('content-type')) || '';
    return /text\/html/i.test(ct);
  } catch (e) {
    return false;
  }
}

function cachePut(req, res) {
  try {
    const url = new URL(req.url);
    // 캐시 버스트용 임시 쿼리(?_r=...)는 캐시에 남기지 않는다.
    if (url.searchParams.has('_r')) return;
    if (!res || res.status !== 200) return;
    const copy = res.clone();
    caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => undefined);
  } catch (e) { /* noop */ }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL).catch(() => undefined))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 1) 화면 이동(HTML 문서) — 네트워크 우선. 6초 넘게 느리면 캐시된 index.html 을 먼저 띄운다.
  if (req.mode === 'navigate' || req.destination === 'document') {
    const network = fetch(req).then((res) => {
      if (res && res.status === 200 && !url.searchParams.has('_r')) cachePut(req, res.clone());
      return res;
    });
    event.respondWith(
      Promise.race([
        network,
        new Promise((_, reject) => setTimeout(() => reject(new Error('navigation-timeout')), NAV_TIMEOUT_MS)),
      ]).catch(() => caches.match('./index.html').then((hit) => hit || caches.match(req)).then((hit) => hit || network))
    );
    return;
  }

  // 2) 해시가 박힌 빌드 자산(./assets/...) — 내용이 바뀌지 않으므로 캐시 우선(빠름 · 오프라인 안전)
  if (url.pathname.indexOf('/assets/') >= 0) {
    event.respondWith(
      caches.match(req).then((hit) => {
        if (hit) return hit;
        return fetch(req).then((res) => {
          if (res && res.status === 200 && !isHtmlResponse(res)) cachePut(req, res.clone());
          return res;
        }).catch(() => Response.error());
      })
    );
    return;
  }

  // 3) 그 밖의 스크립트·스타일 — 네트워크 우선, 실패하면 캐시. ★ HTML 폴백 금지
  const isScriptOrStyle = req.destination === 'script' || req.destination === 'style' || req.destination === 'worker'
    || /\.(?:m?js|css)$/i.test(url.pathname);
  if (isScriptOrStyle) {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.status === 200 && !isHtmlResponse(res)) cachePut(req, res.clone());
        if (isHtmlResponse(res)) return Response.error(); // 모듈 자리에 HTML 이 오면 즉시 실패로 처리
        return res;
      }).catch(() => caches.match(req).then((hit) => hit || Response.error()))
    );
    return;
  }

  // 4) 그 밖의 같은 출처 GET(이미지·폰트·영상·오디오) — 네트워크 우선 + 캐시 폴백
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && !isHtmlResponse(res)) cachePut(req, res.clone());
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || Response.error()))
  );
});

/* ── 예약 전화 알림 클릭 → 영고 창을 열거나 포커스하고 #/ai-tutor?incoming_call=1 로 이동 ── */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  let target;
  try {
    target = new URL(data.url || './#/ai-tutor?incoming_call=1', self.registration.scope).toString();
  } catch (e) {
    target = new URL('./#/ai-tutor?incoming_call=1', self.registration.scope).toString();
  }

  event.waitUntil((async () => {
    let windows = [];
    try {
      windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    } catch (e) {
      windows = [];
    }
    for (const client of windows) {
      if (!client.url.startsWith(self.registration.scope)) continue;
      try { await client.focus(); } catch (e) { /* 이미 포커스됨 */ }
      if ('navigate' in client) {
        try { await client.navigate(target); } catch (e) { /* navigate 미지원 */ }
      }
      return;
    }
    try { await self.clients.openWindow(target); } catch (e) { /* noop */ }
  })());
});
