import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import ErrorBoundary from '@/components/ErrorBoundary'
import { registerNavigator } from '@/api/localSession'
import { initCloud } from '@/api/cloudSync'
import { dumpAll, applyRemote, setServerSnapshot } from '@/api/localDb'
import { syncWebzineSeed, syncDemoBuddyLinks } from '@/api/seedSync'
import '@/index.css'

// 데모 역할 전환 등에서 react-router 밖에서도 화면을 옮길 수 있게 연결한다.
registerNavigator((path) => {
  if (typeof path === 'string' && path.startsWith('/')) window.location.hash = `#${path}`
  else window.location.assign(path)
})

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
      new Promise((resolve) => setTimeout(resolve, 6000)),
    ])
  } catch (e) {
    /* 로컬 모드로 계속 */
  }
  // 서버에 있던 옛 교재 문서(책 내용 없음)를 최신 시드로 갱신한다. 학습 기록은 건드리지 않는다.
  try {
    await syncWebzineSeed()
  } catch (e) {
    /* 교재 시드 갱신 실패는 화면 동작을 막지 않는다 */
  }
  // 데모 강사-학생 연결이 서버에 하나도 없으면 시드 연결을 한 번 올린다.
  try {
    await syncDemoBuddyLinks()
  } catch (e) {
    /* 연결 시드 실패도 화면을 막지 않는다 */
  }
  renderApp()
}

boot()
