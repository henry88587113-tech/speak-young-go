/**
 * ShareButton.jsx — 사이트 공유하기 버튼 (홈·마이페이지 공용)
 *
 * · 모바일·지원 브라우저: navigator.share 로 기기 공유 시트(카카오톡·문자·SNS)를 연다.
 * · PC 등 미지원 브라우저: 페이지 주소를 클립보드에 복사하고 토스트로 안내한다.
 * · 같은 주소를 다시 누르면 또 복사되므로 사용자는 바로 붙여넣어 공유할 수 있다.
 */
import React, { useCallback, useState } from "react";
import { Share2, Check } from "lucide-react";
import { toast } from "@/components/ui/use-toast";
import { useI18n } from "@/lib/i18n";

/** 사이트 주소(해시 라우트·추적 파라미터 제외) — 공유는 항상 홈 주소로 보낸다. */
export function getSiteUrl() {
  if (typeof window === "undefined") return "";
  const { origin, pathname } = window.location;
  return `${origin}${pathname.replace(/index\.html?$/i, "")}`;
}

async function copyToClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {
    /* 아래 예비 방법으로 넘어간다 */
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch (e) {
    return false;
  }
}

/**
 * 공유 실행 — "shared" | "copied" | "cancelled" | "failed"
 * (native 공유를 사용자가 취소한 경우는 실패가 아니므로 토스트를 띄우지 않는다)
 */
export async function shareLink({ title, text, url }) {
  const target = url || getSiteUrl();
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url: target });
      return "shared";
    } catch (err) {
      if (err?.name === "AbortError") return "cancelled";
      /* 공유 시트를 못 열면 복사로 대체 */
    }
  }
  return (await copyToClipboard(target)) ? "copied" : "failed";
}

export default function ShareButton({ url, title, text, className = "", label }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const handleShare = useCallback(async () => {
    const result = await shareLink({
      title: title || t("share.title"),
      text: text || t("share.text"),
      url: url || getSiteUrl(),
    });
    if (result === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: t("share.copied") });
    } else if (result === "failed") {
      toast({ title: t("share.failed"), variant: "destructive" });
    }
  }, [t, title, text, url]);

  return (
    <button
      type="button"
      onClick={handleShare}
      data-testid="share-button"
      aria-label={t("share.button")}
      className={className}
    >
      {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
      <span>{label || t("share.button")}</span>
    </button>
  );
}
