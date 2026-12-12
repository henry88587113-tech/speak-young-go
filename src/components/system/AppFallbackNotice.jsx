import React from "react";
import { AlertCircle, RefreshCw, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

// 초기화·렌더링 오류 안내 카드.
// 개인정보·인증 토큰·내부 시스템 정보는 표시하지 않습니다.
export default function AppFallbackNotice({
  title,
  description,
  onRetry,
  retryLabel = "다시 시도",
  onSecondary,
  secondaryLabel,
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md bg-card border border-border rounded-2xl p-6 sm:p-8 shadow-sm text-center">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
          <AlertCircle className="w-6 h-6 text-primary" />
        </div>

        <h1 className="text-lg font-black text-primary mb-2 break-words">{title}</h1>
        <p className="text-sm text-muted-foreground leading-relaxed break-words">{description}</p>

        <div className="mt-6 space-y-2">
          {onRetry && (
            <Button onClick={onRetry} className="w-full rounded-xl h-11 font-bold gap-2">
              <RefreshCw className="w-4 h-4" /> {retryLabel}
            </Button>
          )}
          {onSecondary && secondaryLabel && (
            <Button
              onClick={onSecondary}
              variant="outline"
              className="w-full rounded-xl h-11 font-bold"
            >
              {secondaryLabel}
            </Button>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-border text-left">
          <p className="flex items-center gap-1.5 text-xs font-bold text-primary mb-1">
            <ExternalLink className="w-3.5 h-3.5" /> 계속 안 될 때
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed break-words">
            인스타그램·네이버 톡톡 같은 인앱 브라우저라면 오른쪽 위 메뉴(⋯)에서 ‘Safari로 열기’를
            선택해 주세요.
          </p>
        </div>
      </div>
    </div>
  );
}