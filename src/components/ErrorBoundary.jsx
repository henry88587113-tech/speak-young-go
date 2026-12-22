import React from "react";
import AppFallbackNotice from "@/components/system/AppFallbackNotice";
import { isChunkLoadError, manualFreshReload, reloadOnceForChunkError, reportRuntimeError } from "@/lib/errorReporter";

// React 렌더링 오류 시 흰 화면 대신 안내 화면을 표시합니다.
// 모듈(청크) 로딩 단계 오류는 main.jsx 의 installChunkLoadRecovery + index.html 부팅 안전장치가 잡습니다.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // 개인정보·토큰이 섞일 수 있는 상세 값은 남기지 않고 사실만 기록합니다.
    console.error("화면 렌더링 오류가 발생해 안내 화면을 표시했습니다.");
    // 2026-12-15: 크래시를 관제탑(bmn-monitor)으로 자동 전송한다.
    reportRuntimeError({
      site: "younggo",
      message: `[React] ${error?.message || error}`,
      stack: `${error?.stack || ""}\n${info?.componentStack || ""}`,
      source: "boundary",
    });
    // lazy 페이지의 청크 로드 실패라면 오래된 SW 캐시를 지우고 1회 자동 새로고침해 새 배포본을 받는다.
    if (isChunkLoadError(error)) reloadOnceForChunkError();
  }

  render() {
    if (this.state.hasError) {
      return (
        <AppFallbackNotice
          title="화면을 불러오지 못했습니다"
          description="잠시 후 다시 시도해 주세요. 문제가 계속되면 페이지를 새로고침해 주세요."
          onRetry={() => this.setState({ hasError: false })}
          onSecondary={() => manualFreshReload()}
          secondaryLabel="🔄 캐시 지우고 새로고침"
        />
      );
    }

    return this.props.children;
  }
}
