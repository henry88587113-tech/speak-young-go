import React from "react";
import { BookOpen, ExternalLink } from "lucide-react";
import { getWebzineEmbedUrl } from "@/lib/listeningTextbook/textbookLoader";
import { useI18n } from "@/lib/i18n";

const isHttpUrl = (url) => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

// 교재 보기 — 검증된 Heyzine flipbook만 iframe 임베드 (Webzine은 OCR하지 않음)
export default function WebzineEmbed({ textbook }) {
  const { t } = useI18n();
  const rawUrl = textbook?.webzine_url;
  const embedUrl = getWebzineEmbedUrl(textbook);

  if (!rawUrl || !isHttpUrl(rawUrl)) return null;

  if (!embedUrl) {
    return (
      <a
        href={rawUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-colors"
      >
        <ExternalLink className="w-4 h-4" /> {t("lt.viewInNew")}
      </a>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border flex-wrap">
        <span className="flex items-center gap-2 text-sm font-bold text-primary">
          <BookOpen className="w-4 h-4" /> {t("lt.viewBook")}
        </span>
        <a
          href={embedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border text-xs font-bold text-primary hover:bg-muted transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" /> {t("lt.viewInNew")}
        </a>
      </div>

      <div className="w-full h-[60vh] min-h-[320px] sm:h-[70vh] bg-muted/10">
        <iframe
          src={embedUrl}
          title={textbook.title || t("lt.embedTitle")}
          className="w-full h-full border-0"
          allowFullScreen
          allow="clipboard-write"
        />
      </div>
    </div>
  );
}