import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import ErrorBoundary from '@/components/ErrorBoundary'
import { registerNavigator } from '@/api/localSession'
import '@/index.css'

// 데모 역할 전환 등에서 react-router 밖에서도 화면을 옮길 수 있게 연결한다.
registerNavigator((path) => {
  if (typeof path === 'string' && path.startsWith('/')) window.location.hash = `#${path}`
  else window.location.assign(path)
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
)
