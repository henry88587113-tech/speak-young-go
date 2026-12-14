import React from "react";
import AppFallbackNotice from "@/components/system/AppFallbackNotice";
import { reportRuntimeError } from "@/lib/errorReporter";

// React 렌더링 오류 시 흰 화면 대신 안내 화면을 표시합니다.
// 모듈 로딩 단계 오류는 이 경계로 잡히지 않습니다(별도 미해결 항목).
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
  }

  render() {
    if (this.state.hasError) {
      return (
        <AppFallbackNotice
          title="화면을 불러오지 못했습니다"
          description="잠시 후 다시 시도해 주세요. 문제가 계속되면 페이지를 새로고침해 주세요."
          onRetry={() => this.setState({ hasError: false })}
          onSecondary={() => window.location.reload()}
          secondaryLabel="페이지 새로고침"
        />
      );
    }

    return this.props.children;
  }
}