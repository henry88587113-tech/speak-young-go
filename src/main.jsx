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
import { installErrorCollector, installBugButton, installChunkLoadRecovery } from '@/lib/errorReporter'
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
// 새 배포 직후·느린 통신에서 청크 로드 실패("Failed to fetch dynamically imported module") → 오래된 SW 캐시 삭제 + 1회 강제 새로고침 복구
installChunkLoadRecovery()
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

let rendered = false

/** index.html 의 부팅 안전장치에 "화면이 떴다"고 알린다 — #boot-splash 가 실제로 사라진 뒤에만 부른다. */
function notifyBooted() {
  let tries = 0
  const check = () => {
    if (!document.getElementById('boot-splash')) {
      try { window.__ygBoot?.done?.() } catch (e) { /* noop */ }
      return
    }
    if (tries++ < 200) setTimeout(check, 100) // 최대 20초까지 지켜본다(그동안 6초 버튼은 그대로 동작)
  }
  setTimeout(check, 0)
}

function renderApp() {
  if (rendered) return
  rendered = true
  try {
    root.render(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    )
  } catch (e) {
    // 렌더 호출 자체가 던져도 스플래시는 index.html 스크립트가 6초 뒤 버튼으로 바꿔 준다.
    try { console.error('[younggo] render failed', e) } catch (e2) { /* noop */ }
  }
  notifyBooted()
}

/**
 * 영고 전용 Firebase(Firestore)에서 최신 데이터를 먼저 받아온 뒤 화면을 그린다.
 * 네트워크가 느리거나 막히면 4초 뒤 로컬 데이터로 그대로 시작한다. (앱은 항상 열린다)
 * 어떤 이유로든 renderApp 이 불리지 않으면 5초 하드 데드라인이 강제로 화면을 연다 — 무한 스플래시 금지.
 */
async function boot() {
  // 하드 데드라인: 서버 동기화·초기화가 어떻게 되든 5초 안에 반드시 화면을 그린다.
  const hardTimer = setTimeout(renderApp, 5000)
  try {
    await Promise.race([
      initCloud({
        localRowsByEntity: (() => {
          try { return dumpAll() } catch (e) { return {} }
        })(),
        // 서버 스냅숏을 기억해 두었다가 교재 시드 판번호 비교에 쓴다.
        applyRemote: (grouped) => {
          try {
            setServerSnapshot(grouped);
            applyRemote(grouped);
          } catch (e) { /* 로컬 데이터 유지 */ }
        },
      }),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ])
  } catch (e) {
    /* 로컬 모드로 계속 */
  }
  clearTimeout(hardTimer)

  // 화면을 먼저 그린다(빈 화면·로딩 지연 방지). 아래 시드 갱신은 뒤에서 진행한다.
  renderApp()

  // 서버에 있던 옛 교재 문서(책 내용 없음)를 최신 시드로 갱신한다. 학습 기록은 건드리지 않는다.
  try {
    syncWebzineSeed()
      .catch(() => {})
      // 데모 강사-학생 연결이 서버에 하나도 없으면 시드 연결을 한 번 올린다.
      .then(() => syncDemoBuddyLinks())
      .catch(() => {});
  } catch (e) { /* 시드 갱신 실패는 화면에 영향 없음 */ }
}

boot()
