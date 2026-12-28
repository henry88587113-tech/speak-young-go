import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { shouldHideFabs } from "@/lib/fabVisibility";

/**
 * 게임·방탈출·퀴즈·학습 화면에서 우하단 플로팅 버튼(💬 AI · 🐛 버그)을 자동 숨긴다.
 *  — 주입형 위젯(aiHelpWidget · errorReporter)은 React 밖이라 html 속성 + CSS 로 숨긴다.
 *  — 라우트를 벗어나면 속성을 지워 원래대로 보인다.
 */
export default function FabVisibilityGate() {
  const loc = useLocation();
  const hidden = shouldHideFabs(loc.pathname);
  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const root = document.documentElement;
    if (hidden) root.setAttribute("data-fabs-hidden", "true");
    else root.removeAttribute("data-fabs-hidden");
    return () => root.removeAttribute("data-fabs-hidden");
  }, [hidden]);
  return null;
}
