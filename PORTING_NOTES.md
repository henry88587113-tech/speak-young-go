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

## 4. Firebase (진행 중)

- 전용 프로젝트 **speak-young-go-live** 생성 (Spark / $0, 카드 미연결, 기존 프로젝트와 분리)
- Firestore 데이터베이스 생성은 콘솔의 Location 선택 목록이 비어 있어 보류
  → asia-northeast3(서울)로 DB가 만들어지면 익명 로그인 + 보안 규칙 + 시드 업로드로 연결 예정
- 그때까지 앱은 브라우저 저장(localStorage)으로 동작하며, 새로고침 후에도 기록이 유지됩니다.
