import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import ErrorBoundary from '@/components/ErrorBoundary'
import { registerNavigator } from '@/api/localSession'
import { initCloud } from '@/api/cloudSync'
import { dumpAll, applyRemote, setServerSnapshot } from '@/api/localDb'
import { syncWebzineSeed, syncDemoBuddyLinks } from '@/api/seedSync'
import '@/index.css'
import '@/game-ui.css'
import { installErrorCollector, installBugButton } from '@/lib/errorReporter'
import { installAppInstallCounter } from '@/lib/appInstallCounter'
import { installSiteVisitCounter } from '@/lib/siteVisitCounter'
import { installLiveActivity } from '@/lib/liveActivityTracker'
import { installAiHelp } from '@/lib/aiHelpWidget'
import { AI_HELP_SITE } from '@/lib/aiHelpSite'

// 데모 역할 전환 등에서 react-router 밖에서도 화면을 옮길 수 있게 연결한다.
registerNavigator((path) => {
  if (typeof path === 'string' && path.startsWith('/')) window.location.hash = `#${path}`
  else window.location.assign(path)
})

// 실시간 오류 자동 수집 + 🐛 버그 신고 버튼 (관제탑 bmn-monitor 연동)
installErrorCollector({ site: 'younggo' })
if (typeof document !== 'undefined') {
  if (document.body) installBugButton({ site: 'younggo' })
  else document.addEventListener('DOMContentLoaded', () => installBugButton({ site: 'younggo' }))
}

// 📲 앱 설치(다운로드) 카운터 — 홈 화면 앱으로 열렸거나 방금 설치했을 때 1기기 1회 기록(관제탑 숫자)
installAppInstallCounter({ site: 'younggo' })

// 📊 방문자 카운터 — 1기기 1일 1회 (관제탑 「5대 사이트 방문자 · 가입자 현황」)
installSiteVisitCounter({ site: 'younggo' })

// 👥 비로그인 포함 실제 사람 실시간 활동 — 관제탑 「실제 사람 실시간 활동」 (QA·로봇 자동 제외 · 개인정보 0)
installLiveActivity({
  site: 'younggo',
  playRoutes: [
    /^\/game\//,
    /^\/escape\/?$/,
    /^\/battle\/s\/[^/]+/,
    /^\/team-battle\/?$/,
    /^\/level-test\/?$/,
    /^\/textbook-learn\/?$/,
    /^\/listen-and-repeat\/?$/,
    /^\/webzine-listening\/[^/]+/,
    /^\/listening-textbook\/[^/]+/,
  ],
  completeRoutes: [/\/result(\/|$)/i],
})

// 💬 AI 안내 도우미 — 내장 FAQ(즉시) + 무료 LLM(0원) 폴백 (우하단 🐛 버튼 위에 뜬다)
if (typeof document !== 'undefined') {
  if (document.body) installAiHelp(AI_HELP_SITE)
  else document.addEventListener('DOMContentLoaded', () => installAiHelp(AI_HELP_SITE))
}

const root = ReactDOM.createRoot(document.getElementById('root'))

function renderApp() {
  root.render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  )
}

/**
 * 영고 전용 Firebase(Firestore)에서 최신 데이터를 먼저 받아온 뒤 화면을 그린다.
 * 네트워크가 느리거나 막히면 6초 뒤 로컬 데이터로 그대로 시작한다. (앱은 항상 열린다)
 */
async function boot() {
  try {
    await Promise.race([
      initCloud({
        localRowsByEntity: dumpAll(),
        // 서버 스냅숏을 기억해 두었다가 교재 시드 판번호 비교에 쓴다.
        applyRemote: (grouped) => {
          setServerSnapshot(grouped);
          applyRemote(grouped);
        },
      }),
      new Promise((resolve) => setTimeout(resolve, 4500)),
    ])
  } catch (e) {
    /* 로컬 모드로 계속 */
  }

  // 화면을 먼저 그린다(빈 화면·로딩 지연 방지). 아래 시드 갱신은 뒤에서 진행한다.
  renderApp()

  // 서버에 있던 옛 교재 문서(책 내용 없음)를 최신 시드로 갱신한다. 학습 기록은 건드리지 않는다.
  syncWebzineSeed()
    .catch(() => {})
    // 데모 강사-학생 연결이 서버에 하나도 없으면 시드 연결을 한 번 올린다.
    .then(() => syncDemoBuddyLinks())
    .catch(() => {});
}

boot()
