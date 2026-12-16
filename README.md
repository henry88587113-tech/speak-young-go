# 영고 English Go — 영어 학습 게임 플랫폼 (GitHub Pages 이식판)

Base44 프로젝트(`speak-young-go`)를 **Base44 의존성 없이 독립 실행**하도록 이식한 배포판입니다.
원본의 화면·메뉴·라우트·15종 게임·레벨 테스트·대시보드·웹교재실·듣기 교재를 그대로 옮겼습니다.

- 라이브: https://henry88587113-tech.github.io/speak-young-go/
- 스택: React 18 + Vite 6 + Tailwind + shadcn/ui + React Router(HashRouter)
- 호스팅: GitHub Pages (정적 배포)

## 원본 대비 바뀐 점 (이식에 필요한 최소 변경)

| 항목 | 원본 | 이식판 |
| --- | --- | --- |
| 데이터 | Base44 엔티티(MongoDB) | 브라우저 localStorage 저장소 + 기본 내장(seed) 데이터 |
| 인증 | Base44 Auth(이메일/소셜) | 데모 세션(학생·학부모·강사·최고관리자 즉시 전환) |
| 서버 함수 | Base44 Deno 함수 | `src/api/localFunctions.js` (같은 동작을 브라우저에서 수행) |
| 라우팅 | BrowserRouter | HashRouter (GitHub Pages 하위 경로 대응) |
| 아이콘 이미지 | loremflickr 외부 이미지 | 한국어 그라디언트 카드(외부 의존 제거) |
| 푸시 알림 | FCM 서버 발송 | 자동 권한 요청 제거(서버 푸시는 추후 Firebase 연결 시) |

## 화면

- 공개: `/` `/about` `/news` `/koreanclick` `/curriculum` `/terms` `/privacy` `/company` `/zoom-guide`
- 학습: `/games` `/level-test` `/dashboard` `/my-report` `/ranking` `/school-games` `/team-battle` `/diary`
- 새 기능: `/ai-tutor` (AI 영어 아바타 대화 · 음성 통화 · 체험 5회) `/escape` (영어 미로 방탈출 · 340문항 객관식 + 타이핑·문장 나열 80문항 + 보스 미션 · 1:1/다인원 실시간 방)
- 게임 15종: `/game/image-click` `card-flip` `typing` `spelling` `fill-blank` `sentence-order` `pattern` `timed-quiz` `pattern-training` `shadowing` `pattern-expansion` `vocab-match` `synonym-hunt` `context-vocab` `mock-exam`
- 교재: `/webzine` `/webzine-listening/:id` `/listening-textbooks` `/listening-textbook/:id` `/listen-and-repeat` `/textbook-learn`
- 역할: `/parent` `/instructor` `/admin` `/admin/*`

## ❓ 사용법 가이드 팝업 (원장·강사·학생·학부모)

화면마다 **[❓ 사용법]** 버튼이 있고, 누르면 그 화면의 순서를 3~6단계 팝업으로 보여 줍니다.
아래 **[📋 문구 복사]** 는 학생·학부모에게 카톡으로 그대로 보낼 안내문을 복사합니다(지금 주소 그대로 `#/...` 링크).

- 내용: `src/lib/usageGuides.js` — `usageUrl()`(해시 링크) · 화면별 `steps`·`tip`·`kakao` · `guideIdForPath`
- 화면: `src/components/help/UsageGuide.jsx` — `UsageGuideButton` / `UsageGuideDialog`(`document.body` 포털, `translate="no" data-no-i18n`)
- 붙인 곳: `#/admin`(테마 탭이면 '게임 UI 테마' 전용 안내) · `#/games` · `#/wrong-notebook`(게임창 상단 `headerExtra`) · `#/escape`
- 게임창 공통 틀 `GameStageShell` 에 `headerExtra` 슬롯만 추가했다(다른 15개 게임 화면 변화 없음)
- 가이드 추가: `USAGE_GUIDES` 에 항목 + `ROUTE_GUIDES`(또는 `guideId` 직접 지정)
- 검증: `scripts/verify-usage-guide.mjs` (팝업 열기→카톡 문구→복사→닫기)

## 데모 역할 전환

오른쪽 아래 **앱 설치 · DEMO** 버튼을 누르면

- **앱으로 설치하기** — PWA 설치(안드로이드 크롬 설치창 / iOS·인앱 브라우저는 단계별 안내)
- **데모 역할** — 학생(이하늘) · 학부모(이정민) · 강사(김지은) · 최고관리자(성헌)
- **데모 데이터 초기화** — 내장 데이터로 되돌리기

## 내장 데이터

`src/api/seedData.js` 에 화면 확인용 기본 데이터가 들어 있습니다.

- 사용자 10명(학생 7·학부모·강사·최고관리자) + 학습 기록 100여 건 → 대시보드·랭킹·게임 통계
- 듣기 교재 2권(6페이지 24문장 / 4페이지 16문장) + 웹교재 6권 + 웹교재 듣기 3권
- 공지 4건·안내 2건·숙제 2건·일기 2건·알림 2건

## 개발

```bash
npm install
npm run dev      # 개발 서버
npm run build    # dist/ 생성
```

## 배포

`main` 브랜치(소스)와 `gh-pages` 브랜치(빌드 결과)를 함께 올립니다. GitHub Pages 는 `gh-pages` 루트를 바라봅니다.
