# 영고 English Go — 이식 노트 (Base44 → GitHub Pages)

원본: Base44 프로젝트 `speak-young-go` (React 18 + Vite + Tailwind + shadcn/ui, 엔티티 45종, 서버 함수 24종)
이식본: `henry88587113-tech/speak-young-go` · https://henry88587113-tech.github.io/speak-young-go/

---

## 1. 원본 → 이식본 대응표

| 원본 | 이식본 | 설명 |
| --- | --- | --- |
| `@base44/sdk` `base44.entities.*` | `src/api/base44Client.js` + `src/api/localDb.js` | list/filter/get/create/bulkCreate/update/delete/count, 정렬·쿼리 연산자($in, $gte …), `{items,next_cursor,has_more}` 옵션 호출까지 SDK와 같은 표면 |
| Base44 서버 함수 24종 | `src/api/localFunctions.js` | saveGameResult, completeHomework, getWebzineListening, trackWebzineListeningSession, incrementViewCount, toggleLike, addComment, adminAction, grantWebzineAccess, registerApprovedContent 등 원본 로직을 브라우저에서 재현 |
| Base44 Auth | `src/api/localSession.js` | 데모 역할 4종(학생·학부모·강사·최고관리자)으로 즉시 전환. `base44.auth.me/updateMe/logout/redirectToLogin` 표면 유지 |
| `@base44/vite-plugin` | 제거 | Vite 기본 React 플러그인만 사용 |
| BrowserRouter | HashRouter | GitHub Pages 하위 경로(`/speak-young-go/`)에서 404 없이 동작 |
| `public/manifest.json`(R2 외부 아이콘) | 로컬 192/512/maskable PNG | PWA 설치 요건 충족 |
| `firebase-messaging-sw.js`(FCM 전용) | `public/sw.js` + `src/lib/installux.js` | 오프라인 캐시 + 설치 안내(네이티브 설치창, iOS/인앱 브라우저 단계 안내) |
| `eng/kor.traineddata` 7MB | **미포함** | 개인 PDF/사진 OCR(tesseract)은 WASM 모델을 필요할 때 받아 쓰므로 저장소 용량에서 제외 |

### 해시 라우터 대응
`window.location.search` 로 쿼리를 읽던 화면은 `src/lib/routeQuery.js` 의 `getRouteQuery()` 로 바꿨습니다.
(공식 듣기교재 학습 `/listen-and-repeat?mode=official…`, 웹진 듣기 플레이어, 패턴 훈련, 팀전)

### 외부 의존 제거
이미지 클릭 게임은 이미지가 없을 때 `loremflickr.com` 사진을 불러왔는데, 응답이 불안정해
콘솔 오류·빈 화면이 생겼습니다. 지금은 한국어 단어 + 발음 기호 카드로 표시합니다.

---

## 2. 내장 데이터 (`src/api/seedData.js`)

서버가 없어도 모든 화면이 데이터로 차도록 원본 구조에 맞춘 예시 데이터를 넣었습니다.

| 엔티티 | 내용 |
| --- | --- |
| User / UserProfile | 데모 4역할 + 학생 6명(총 10명), 레벨·누적점수·정확도·연속학습일 |
| LearningResult | 100여 건 (15종 게임 × 학생, 최근 30일) → 대시보드·랭킹·게임허브 통계 |
| ListeningTextbook | 2권 — A1 6페이지 24문장, A2 4페이지 16문장 (문장·뜻·세트 포함, TTS로 재생) |
| Webzine | 6권 (A1~B2, 무료/샘플/유료 구분) |
| WebzineListening + WebzineGrant | 3권에 듣기 문장, 데모 학생에게 열람 권한 |
| News / Notice / Homework / HomeworkCompletion / Attendance / Diary / Notification / InstructorProfile / ParentChildLink | 화면 확인용 각 1~4건 |

게임 15종은 원본과 같이 **DB 문제가 부족하면 내장 문제은행(`src/lib/gameData.js`)** 으로 자동 대체됩니다.

---

## 3. 검증 기록 (Chromium, 로컬 빌드 + 라이브)

- 라우트 33개(모바일 390×844 / 데스크톱 1366×900): 콘솔 오류 0, 실패 요청 0
- 게임 15종: 각 게임 진입·문제 표시 확인, 빈칸 채우기 정답 클릭 시 진행률 1→2 증가
- 듣기교재: 상세 → 전체 학습 → 재생 시 TTS 문장 발화 확인(`"I will study English today."`)
- 웹교재 듣기: 목록의 듣기 학습 링크 3개 → 학습 화면 재생 확인
- PWA: “설치 · DEMO” → 앱으로 설치하기 → 설치 안내 표시
- 역할 화면: 최고관리자 8개 화면, 학부모, 강사 대시보드 렌더 확인
- 캡처: `shots/` (로컬), `shots/live/` (라이브)

---

## 3-1. 웹진 플립북 · 앱 다운로드 · 다국어 (2026-12-12)

### 웹진 교재실 — 책 넘기는 플립북
- 내장 6권(A1-1 ~ B2-1)에 각 8쪽 분량의 책 속 내용을 넣었습니다(`src/api/webzinePages.js`):
  표지 1쪽 + 학습 7쪽 × 문장 3개 = 21문장. 각 문장은 **영어 문장 · 한글 뜻 · 예문 · 🔊 듣기(브라우저 TTS)**.
- 카드 표지 또는 `📖 책 넘겨보기` 버튼을 누르면 `FlipbookViewer` 가 열립니다.
  좌우 두 쪽을 펼친 채 종이 한 장이 책등을 축으로 돌아가는 페이지 넘김, 쪽 번호(`1 / 8`, `2–3 / 8`),
  이전·다음 버튼, ← → 키, 쪽 클릭으로 넘기기. 휴대폰은 한 쪽씩 표시합니다.
- 실제 Heyzine 링크가 있는 교재(「영고잉글리시 Beginner 2 개정판」, `https://heyzine.com/flip-book/88007cd81f.html`)는
  `교재 열기` 로 Heyzine 플립북을 그대로 엽니다(표지는 Heyzine CDN 썸네일 자동 사용).
- 시드 판번호 `seed_rev` 를 두어, 이미 Firestore 에 있던 옛 교재 문서는 접속 시 최신 내용으로 갱신됩니다
  (`src/api/seedSync.js`). **사용자 학습 기록(LearningResult 등)은 건드리지 않고, 조회수·좋아요는 서버 값을 유지합니다.**
- `localDb.js` SEED_VERSION 4 → 5.

### 📲 앱 다운로드
- 상단 내비게이션 오른쪽과 홈 히어로에 `📲 앱 다운로드` 버튼을 두었습니다(모바일 메뉴에도 하나).
- `InstallUX.start()` 로 연결 — 설치 프롬프트가 있으면 네이티브 설치창, 없으면 브라우저별 설치 안내가 뜹니다(무반응 없음).
- 설치 조건: `manifest.json`(192/512/maskable 아이콘·`start_url ./`·standalone) + `sw.js` + HTTPS 모두 충족.

### 로그인 / 로그아웃
- 기존에는 로그아웃이 학생 계정으로 되돌아가 실제로 로그아웃되지 않았습니다.
- 이제 로그아웃하면 세션이 `logged_out` 이 되어 `user: null` — 상단에 `로그인`/`회원가입` 이 보입니다.
- `로그인` 은 새 `/login` 화면으로 들어가며, 학생·학부모·강사·최고관리자 중 하나를 골라 다시 로그인합니다.

### 다국어 (한국어 · English · 日本語 · 中文 · Español · Tiếng Việt)
- 상단 지구본에서 6개 언어를 고를 수 있고, 선택은 브라우저에 저장됩니다(`src/lib/i18n.jsx`).
- 번역 범위: **상단 메뉴 전체 · 홈 히어로 · 웹교재실 전체 · 플립북 뷰어 버튼 · 로그인 화면 · 설치 안내**.
- 그 밖의 학습 화면(게임·리포트·관리자 등)은 아직 한국어입니다. 필요하면 같은 방식으로 키를 추가하면 됩니다.
- 교재 본문(영어 문장 + 한글 뜻)은 교재 내용이라 언어와 무관하게 그대로 나옵니다.

---

## 4. Firebase (연결 완료)

- 전용 프로젝트: **speak-young-go-live** (Spark / No-cost $0, 카드 미연결, 다른 프로젝트와 분리)
  - 콘솔: https://console.firebase.google.com/project/speak-young-go-live
  - 웹 앱: `speak-young-go-web` · appId `1:419309246752:web:5c4363c91a2d22f1cd9f45`
  - Firestore: Standard 에디션 · 위치 **nam5(미국 멀티리전)** — 생성 시 기본값으로 만들어짐 (위치는 생성 후 변경 불가)
  - Authentication: **익명 로그인 + 이메일/비밀번호** 사용 설정
  - 승인된 도메인: `henry88587113-tech.github.io` 추가 (없으면 배포 사이트에서 로그인 거부됨)
- 보안 규칙 (`firestore/databases/-default-/security/rules` 에 배포)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /records/{recordId} {
      allow read: if request.auth != null;
      allow create, update: if request.auth != null
        && request.resource.data.__entity is string;
      allow delete: if request.auth != null;
    }
    match /{document=**} { allow read, write: if false; }
  }
}
```

- 데이터 구조: 컬렉션 `records` 한 곳에 `엔티티이름:문서ID` 로 저장 (45개 엔티티 전부)
- 동작 방식 (`src/api/cloudSync.js`)
  1. 앱 시작 → 익명 로그인 → Firestore 스냅숏을 받아 로컬 캐시에 반영
  2. 서버가 비어 있으면 이 브라우저의 시드 데이터 169건을 서버에 업로드 (첫 실행 1회)
  3. 이후 모든 생성·수정·삭제는 즉시 Firestore에 기록되고, `onSnapshot` 으로 다른 기기 변경도 반영
  4. 네트워크가 없거나 6초 안에 응답이 없으면 로컬 저장으로 그대로 동작 (앱이 멈추지 않음)
- 실서버 저장 검증(라이브): 게임 완주 → LearningResult 114→115건 → **로컬 저장이 없는 새 브라우저**에서 115건 확인 (서버 저장·조회 성공)

### 남은 선택지
- 지역을 서울(asia-northeast3)로 원하면 DB를 삭제 후 재생성해야 합니다(위치 변경 불가). 현재 nam5는 동작에 문제 없고 응답 지연만 약간 큽니다.
- 이메일/비밀번호 로그인은 사용 설정만 되어 있고, 화면은 기존 구조대로 '데모 역할 전환'을 사용합니다. 실제 회원가입 화면 연결이 필요하면 `AuthPage` 를 Firebase Auth로 바꾸면 됩니다.
- 현재 규칙은 로그인한 사용자에게 전체 읽기/쓰기를 허용합니다(관리자 화면이 같은 규칙으로 동작). 운영 시 관리자 권한 분리 규칙이 필요합니다.

---

## 5. AI 영어 아바타 대화 · 영어 미로 방탈출 (2026-12-13)

### 5-1. AI 영어 아바타 대화 `#/ai-tutor`

| 구성 | 구현 |
| --- | --- |
| 아바타 | 사람 선생님 사진 `public/tutor-ava-human.jpg`(768×1152, 88KB). 사진을 못 불러오면 같은 자리에 SVG 얼굴로 자동 대체 |
| 음성 | Web Speech API `en-US` TTS(입 모양·음성 파형 연동) + STT. 음성이 없는 환경에서도 가상 발화 타임라인으로 립싱크 유지 |
| 통화 모드 | 버튼 한 번 → Ava 인사 → 자동 듣기 → 말이 끝나면 인식 → 답변 음성 → 다시 듣기. 두 번 조용하면 일시정지·다시 듣기 |
| 시나리오 8종 | 자기소개·스몰토크 / 여행 / 카페·식당 / 학교 / 비즈니스 / 인터뷰 / 문법 집중 / 자유 토크 |
| 교정 엔진 | `src/lib/aiTutor.js` 규칙 엔진(불규칙 동사·be동사·3인칭·조동사·시제·관사·철자 등 100여 규칙). 외부 API 0회, 이 기기에서 즉시 교정 |
| 체험 제한 | `src/lib/tutorTrial.js` — 브라우저당 **5턴**(학생 발화 기준). 배지 `남은 무료 체험 N/5`, 0이 되면 **입력창·마이크·통화 버튼을 잠그고 유료 이용권 안내 카드·모달**을 띄운다(6개 언어). 내장 엔진으로 대화를 이어 주지 않는다. 새로고침해도 유지 |
| Gemini 슬롯 | `src/lib/geminiTutor.js` — `gemini-3.5-flash-lite` generateContent + JSON 스키마 응답, 최근 대화 10턴을 함께 보내 티키타카(주제 연결·1:1 한국어 해설). 무료 체험 5턴 이내 & 키가 있을 때만 호출하고, 402·429·400·403·404·네트워크 오류면 내장 엔진으로 자동 폴백 + 안내 문구 |
| 유료 전환 안내 | 무료 5턴 소진 시 `tutor.paywall.*` 문구(한·영·일·중·스·베) 카드+모달. CTA는 `SUPPORT_EMAIL`(`src/pages/AiTutorPage.jsx`)로 보내는 문의 메일(mailto, 제목·본문 자동 채움) |
| 키 저장 | 소스·번들에 넣지 않음. ① `records/AppSetting:younggo_gemini`(모든 방문자 공용) ② 이 브라우저 localStorage. 키는 화면에 `AIza••••1234` 로 마스킹 |
| 키 설정 UI | 엔진 카드의 `Gemini 키 설정` → 키 입력·연결 테스트·저장·삭제. 무료 한도(500/일)·노출 주의 안내 포함 |

**현재 상태(2026-12-13 갱신)**: `GEMINI_FREE_LIVE_KEY`(gemini-3.5-flash-lite 200 OK)를 `records/AppSetting:younggo_gemini`에 저장해 **라이브에서 Gemini 자유 주제 대화가 동작**한다(무료 5턴, 5/5 → 4/5 확인). 5턴을 다 쓰면 내장 엔진으로 이어 가지 않고 입력·통화를 잠그고 유료 이용권 안내를 띄운다(성헌님 지시: "사용 더 하면 요금 내야 한다"). 이전에 확인한 `GEMINI_PLAYON_FREE_KEY`는 402(prepayment credits depleted)로 쓰지 않는다.
⚠️ 공용 설정에 저장한 키는 이 프로젝트 Firestore 읽기 규칙(로그인 사용자 공개) 때문에 방문자가 개발자도구로 볼 수 있다. Google Cloud에서 **HTTP 리퍼러 제한**을 걸고 필요하면 정기 교체할 것.

### 5-2. 영어 미로 방탈출 `#/escape`

- **문제은행 180문항** `src/lib/escapeQuestionBank.js` — 단어 46 · 숙어 32 · 생활 회화 30 · 문법 43 · 독해 29. 난이도 초등 40 / 중등 48 / 고등 48 / 수능 44. 모든 문항 4지선다·정답 1개·해설 포함(검증 스크립트 통과).
- **랜덤 출제** `src/lib/escapeQuiz.js` — Fisher-Yates 셔플, 한 판 안 중복 없음, **최근 2판 문제는 회피**(`localStorage younggo_escape_history_v1`). 같은 방 참가자는 같은 seed → 같은 미로·같은 문제(공정한 레이스).
- 미로 4난이도(초등 9×9·문 3 / 중등 11×11·문 5 / 고등 13×13·문 7·손전등 / 수능 15×15·문 9·손전등), Canvas 2D 아바타·카메라 추적·탈출구 방향 화살표.
- 조작: PC 방향키·WASD / 폰 **조이스틱 + 십자 버튼**. HUD(문·시간·점수)는 **캔버스 바깥**에 분리해 아바타를 가리지 않음.
- 잠긴 문: 정답 +100·문 열림 / 오답 −25·5초 잠금 / 제한시간 초과는 감점 없이 재도전.
- **실시간 방** `src/lib/escapeRooms.js` — `records/EscapeRoom:{6자리}` 문서 1개. 참가자는 `players` map(pid 키)으로 저장해 **각자 자기 칸만 `setDoc(merge)`** → 동시에 움직여도 서로 덮어쓰지 않고 버전 충돌 재시도(콘솔 400)도 없음. 진행도는 2.2초 스로틀 쓰기 1건, 순위표는 1.1~2.6초 폴링 읽기 1건. 올바른 방장 나가기 시 문서 삭제, 3시간 지난 방은 생성 시 정리.
- 로비 3·2·1 동시 출발(`start_ms + 4.2초`), 1:1(2명)·다인원(최대 30명) 지원. 정원 확인과 입장 쓰기 사이에 아주 짧은 틈이 있어 동시 입장 시 정원을 1명 넘길 수 있음(소프트 정원).

### 5-3. 그 밖

- 메인 `Hero` 바로 아래 `AiEscapeSection` 전면 배치, 게임 허브 상단 NEW 배너, 상단 메뉴 `학습하기 > AI 아바타 대화 / 영어 방탈출` 연결.
- 6개국어 문구 `src/lib/i18n-messages/aiEscape.js` (약 130키 × 6언어). 새 섹션·버튼·배지·오류 안내 모두 전환됨.
- 서비스 워커 캐시 `younggo-v4`.
- 배포: `main` 소스 + `gh-pages` 정적 빌드. 라이브 https://henry88587113-tech.github.io/speak-young-go/

### 5-4. 라이브 검증 (Playwright, 실제 배포 URL)

- 36/36 통과, **콘솔 오류 0건** (페이지 오류·실패 요청 포함)
- 홈 소개 카드 2개·바로가기 / AI 튜터: 교정 카드(`I goed → I went`, `I have 13 → I am 13`), 비즈니스 시나리오, 통화 모드 진입, 체험 5→0 배지·완료 안내·6번째 턴 응답·새로고침 유지, Gemini 키 설정 창
- 방탈출: 중등 5문항 덱 중복 0, D-pad 이동, 5/5문 완주(9.0초·500점), 새 판 문제 겹침 0, 모바일 HUD가 캔버스 밖(y 158 ≤ 166)
- 1:1 방: 코드 발급 → 입장 2/2 → 동시 출발 → **양쪽 같은 문제 덱** → 호스트 1/5문이 게스트 순위표에 3.5초 내 반영
- 다인원 방: 3/4 입장·전원 동시 출발
- 캡처: `shots/live/01-home.png`, `02-tutor-conversation.png`, `03-escape-play.png`, `04-escape-result.png`, `05-escape-mobile.png`, `06-escape-room.png`, `07-escape-group.png`, `08-tutor-key-dialog.png`

### 5-5. 실시간 방 로그인 제한 대응 (2026-12-13)

- Firestore 보안 규칙이 `request.auth != null` 을 요구하므로, 방탈출 실시간 방은 익명 로그인이 필요하다.
- 검증 중 같은 IP에서 익명 계정을 수십 개 만들자 Firebase Auth가 `400 TOO_MANY_ATTEMPTS_TRY_LATER`(기기·IP 단위 일시 차단)를 돌려주기 시작했다. 이때 Firestore 쓰기는 `Missing or insufficient permissions` 로 거절된다.
- 그래서 앱을 이렇게 보강했다.
  - `younggoFirebase.ensureSignedIn()` — 로그인 실패 시 60초 간격으로만 재시도(폭주 방지).
  - `isRealtimeAvailable()` — 로그인 사용자가 없으면 false → 방 만들기/입장 버튼 비활성 + 한국어 안내.
  - 방 생성·입장·시작의 권한 오류를 `esc.err.auth` 문구로 바꿔, 영어 원문 오류가 사용자에게 노출되지 않게 함.
  - 혼자 연습·AI 튜터는 로그인 없이 그대로 동작.
- 실제 사용자는 기기당 익명 계정 1개만 만들므로 정상 환경에서는 이 제한을 만나지 않는다. 다만 한 교실(같은 공인 IP)에서 30명이 한꺼번에 처음 접속하는 경우에도 같은 제한이 걸릴 수 있으니, 실제 학교 네트워크에서 한 번 시험할 것을 권장한다. 걸리면 잠시 뒤 다시 시도하거나 혼자 연습을 쓰면 된다.

### 5-6. Gemini 키 저장·삭제 정책

- 저장: `records/AppSetting:younggo_gemini` (모든 방문자 공용) + 이 브라우저 localStorage.
- `키 지우기` 는 **이 브라우저에서만** 끈다(다른 방문자의 공용 키를 한 번에 지우지 않도록). 공용 키 교체는 새 키를 저장하는 방식으로 한다.
- Firestore 규칙상 records 는 로그인 사용자에게 쓰기가 열려 있어, 방문자가 공용 키를 덮어쓸 수 있다. 운영 전 규칙을 관리자 전용으로 좁히는 것이 좋다.

---

## 6. 숙제 분석 · 학습 상승 그래프 · 교재 공부 이력 (2026-12-13)

### 6-1. 숙제 완료/미완료 자동 판별 + 알림
- `src/lib/homeworkStatus.js` — 숙제 두 모양(신형 `types`·`assigned_to`, 옛형 `learner_id`)을 모두 읽어
  학생별 완료 여부를 판정합니다.
  - `HomeworkCompletion` 기록이 있으면 완료
  - 게임 숙제(`types`)면, **숙제를 낸 뒤 그 게임을 플레이한 `LearningResult`** 가 있으면 자동 완료
  - 둘 다 없으면 미완료
- 학생 화면: 상단 알림 벨(`NotificationBell`)에 `숙제 알림` 구역이 생겨 미완료 숙제가 실시간(30초) 표시되고,
  누르면 그 게임 화면(`/game/<게임>`)으로 바로 이동합니다. 학생 대시보드(`/dashboard`)에도 `밀린 숙제` 카드가 있습니다.
  (`src/hooks/useHomeworkAlerts.js`)
- 관리자 `/admin → 숙제 현황`, 강사 `/instructor → 숙제 미완료`:
  숙제별 완료율·대상 학생 칩(완료/미완료), 기한 지남, 학생별 밀린 숙제 목록을 보여 주고
  `독촉 알림 보내기` 로 미완료 학생에게 `Notification`(type `homework`, `reference_path` = 게임 경로)을 보냅니다.
  (`src/components/admin/HomeworkStatusPanel.jsx`)

### 6-2. 학습 효과 상승 그래프
- `src/lib/learningProgress.js` — `LearningResult` 를 주간(W)과 회차(게임 5회 묶음)로 집계해
  평균 점수·정답률 시리즈, 최근 10회 vs 이전 10회 상승폭, 학생별 초반 대비 최근 성장률을 계산합니다.
- `src/components/reports/GrowthChart.jsx` — SVG 선/면 차트(주간·회차 토글), 요약 카드, 학생별 성장 표.
- 관리자 `/admin → 학습 상승 그래프`, 강사 `/instructor → 학습 상승 그래프`, 학생은 `/my-report` 의 실력 향상 분석에서 같은 수치를 봅니다.

### 6-3. 교재 공부 이력(읽은 쪽·완료율·공부 시간)
- 새 엔티티 `StudyRecord` (학생×교재 1건 누적) — `ENTITY_NAMES` 에 추가.
  `src/lib/textbookTracking.js` 가 `saveStudyProgress` / `createTextbookTracker` / `loadStudyRecords` 를 제공합니다.
  화면이 열려 있는 실제 시간만 20초 간격·쪽 넘김·닫기 시 저장하고, 서버에 못 올리면
  `localStorage(younggo_study_mirror)` 미러에 남겨 읽을 때 합칩니다. (Firestore + 로컬 폴백)
- 기록 지점: 웹교재실 플립북(`FlipbookViewer`), Heyzine 전체 교재(`FullViewerDialog`, 연 시간만),
  공식 듣기교재 학습(`ListenAndRepeat`), 교재 듣기 플레이어(`WebzineListeningPlayer`).
- 보기: 관리자 `/admin → 교재 학습`(교재별·학생별), 강사 `/instructor → 교재 학습`,
  학생 `/my-report` 하단 `내 교재 공부 기록`(게임 기록이 없어도 항상 표시).

### 6-4. 다국어 · 캐시
- 새 문구는 `src/lib/i18n-messages/reports.js` 에 6개국어(ko·en·ja·zh·es·vi)로 추가.
- `public/sw.js` 캐시 `younggo-v5 → younggo-v6`.

### 6-5. 데모 데이터(이식판 한정)
- 시드에 강사–학생 연결 3건(`u_demo_instructor` ↔ 이하늘·김민준·박서연)을 넣고,
  서버에 같은 연결이 하나도 없을 때만 `syncDemoBuddyLinks()` 가 한 번 올립니다.
  (이식판에는 '학생 초대 수락' 화면이 없어 강사 대시보드가 영원히 비어 보이는 문제를 막기 위함)
- 확인용 `샘플 숙제 · 이미지 클릭 1회 완주` 1건이 이하늘 학생에게 배정돼 있습니다. (지워도 기능에는 영향 없음)

---

## 7. 실시간 대결방 · 16:9 멀티 핸드폰 중계화면 (2026-12-17 · [#37941])

플레이온(younggo-academy)에서 검증한 **수업 대결방 + 줌 화면 공유용 16:9 중계화면**을 영고에 그대로 옮겼습니다.

### 7-1. 화면과 동선
- `#/battle` — `src/pages/battle/BattleLobby.jsx`
  난이도(초등·중등·고등·수능) × 문제 수(5·10·15·20)를 고르고 **[방 만들기]** → 6자리 코드, 학생 입장 링크, QR,
  16:9 중계화면 링크가 함께 나옵니다. 방장은 여기서 **[대결 시작] [게임 끝내기] [방 닫기]** 를 누르고
  참가자·점수를 실시간으로 봅니다. 이미 열린 방은 코드 6자리로 중계화면·학생 화면·방 관리에 다시 들어갈 수 있습니다.
- `#/battle/s/:code` — `src/pages/battle/BattleStage.jsx` (네비게이션 없는 전체 화면)
  딥네이비 + 골드 **16:9 무대**: 왼쪽 위 큰 문제 + 보기 4칸 + 정답·해설, 왼쪽 아래 **상위 4명 미니 핸드폰 4대**,
  오른쪽 실시간 순위표(클릭하면 그 선수 폰이 강조), 종료 시 CHAMPION 시상대 + 폭죽/팡파레.
- `#/battle/j/:code` — `src/pages/battle/BattleJoin.jsx` (네비게이션 없는 전체 화면)
  로그인 없이 이름만 넣고 입장 → 대기실 → 실시간 풀이. 답을 고르면 `q_index` · `last_choice` · `last_correct` 를
  한 번의 쓰기로 남겨 미니 폰이 그 학생의 보기·정답 여부를 그대로 비춥니다.
- 진입: 상단 메뉴 **학습하기 → 실시간 대결·중계**, 게임 목록(`/games`)의 ⚔️ 카드.

### 7-2. 저장소 (요금 폭탄 방지)
- `src/lib/battleRoom.js` — 방 하나 = Firestore 문서 1건 `records/BattleRoom:{방코드}`
  (영고 전용 Firebase `speak-young-go-live`, 방탈출·예약전화와 같은 `records` 컬렉션 규칙).
- 참가자는 **pid 키 map** — 학생 기기는 자기 칸만 `setDoc(..., {merge:true})` 로 써서 서로 덮어쓰지 않습니다.
- 폴링 1.2초 = 읽기 1건. 3시간 지난 방은 새 방을 만들 때 조용히 정리합니다.

### 7-3. 문제은행
- `src/lib/battleQuestions.js` — 선생님이 [관리자 → 콘텐츠]에서 올린 문제(`GameContent` · timed-quiz)를
  그 난이도로 먼저 쓰고, 없거나 모자라면 영고 기본 문제은행(`WORD_POOLS`)에서 같은 난이도 단어로 4지선다를 만듭니다.
- 보기는 항상 4개·정답 1개, 뜻이 겹치는 함정 보기는 제외. 문제·정답은 방 문서에 담겨 학생 기기는 문제은행을 읽지 않습니다.

### 7-4. 문구·화면 정리
- 새 문구는 `src/lib/i18n-messages/battle.js` 에 6개국어(ko·en·ja·zh·es·vi).
- 중계화면에서는 우하단 AI 도우미(`#ahw-root`)·신고(`#bmn-bug-btn`)·데모 독(`#yg-demo-dock`)을 숨깁니다
  (`.po-broadcast-live`).
- `public/sw.js` 캐시 `younggo-v35 → younggo-v36`.

### 7-5. 검증 스크립트 (라이브)
- `scripts/verify-battle-live-1217.mjs` — 방 만들기 → 학생 4명 입장 → 시작 → 실제 풀이 → 중계화면 동기화·넘침 0·콘솔 0 →
  CHAMPION → 방 닫기(문서 삭제)까지 23개 항목.
- `scripts/verify-battle-entry-1217.mjs` — 상단 메뉴·게임 목록 진입, 영어 화면, 중계화면 플로팅 버튼 숨김.
- `scripts/verify-battle-rejoin-1217.mjs` — 새로고침 재입장(중복 없음·진행도 유지), 시작 뒤 새 학생 차단, 고등 20문항.
- `scripts/verify-battle-opencode-1217.mjs` — 방 코드 6자리로 중계화면·학생 화면·방 관리 열기, 없는 코드 안내.
