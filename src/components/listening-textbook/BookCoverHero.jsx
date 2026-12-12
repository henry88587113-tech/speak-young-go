import React, { useState } from "react";
import { Headphones } from "lucide-react";
import { resolveTextbookCover, countPages, countSentences } from "@/lib/listeningTextbook/textbookLoader";
import { useI18n } from "@/lib/i18n";

// 공식 교재 상세 상단 — 표지 + 교재명 + 영문 제목 + 설명 + 페이지/문장 수
// 표지 우선순위: Webzine 대표 이미지 → 저장된 썸네일 → headphone placeholder
export default function BookCoverHero({ textbook }) {
  const { t } = useI18n();
  const [imgError, setImgError] = useState(false);
  const cover = imgError ? null : resolveTextbookCover(textbook);

  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 flex flex-col sm:flex-row gap-5">
      <div className="w-full sm:w-44 lg:w-52 flex-shrink-0">
        <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-gradient-to-br from-muted to-muted/30 border border-border flex items-center justify-center">
          {cover ? (
            <img
              src={cover}
              alt={textbook.title || t("lt.coverAlt")}
              className="w-full h-full object-contain"
              onError={() => setImgError(true)}
            />
          ) : (
            <Headphones className="w-14 h-14 text-muted-foreground/40" />
          )}
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-secondary/10 text-secondary mb-2">
          <Headphones className="w-3.5 h-3.5" /> {t("type.listenLabel")}
        </span>
        <h1 className="text-2xl font-black text-primary break-words">{textbook.title}</h1>
        {textbook.english_title && (
          <p className="text-sm text-muted-foreground mt-1">{textbook.english_title}</p>
        )}
        {textbook.description && (
          <p className="text-sm text-muted-foreground mt-2 break-words">{textbook.description}</p>
        )}
        <div className="flex flex-wrap gap-2 mt-3">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
            {t("lt.pageN", { n: countPages(textbook) })}
          </span>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
            {t("lt.sentN", { n: countSentences(textbook) })}
          </span>
        </div>
      </div>
    </div>
  );
}