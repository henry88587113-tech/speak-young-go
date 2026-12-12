import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Headphones, ChevronRight } from "lucide-react";
import { resolveTextbookCover, countPages, countSentences } from "@/lib/listeningTextbook/textbookLoader";
import { useI18n } from "@/lib/i18n";

// 학생용 공식 듣기교재 카드
// 표지 우선순위: Webzine 대표 이미지 → 저장된 썸네일 → headphone placeholder
export default function TextbookCard({ textbook }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [imgError, setImgError] = useState(false);
  const cover = imgError ? null : resolveTextbookCover(textbook);
  const pages = countPages(textbook);
  const sentences = countSentences(textbook);

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden flex flex-col h-full shadow-sm hover:shadow-md transition-shadow">
      <div className="aspect-[3/4] bg-gradient-to-br from-muted to-muted/30 relative overflow-hidden flex items-center justify-center p-3">
        {cover ? (
          <img
            src={cover}
            alt={textbook.title || t("lt.coverAlt")}
            className="w-full h-full object-contain"
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Headphones className="w-16 h-16 text-muted-foreground/40" />
          </div>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col gap-2">
        <h3 className="font-bold text-primary text-base line-clamp-2">{textbook.title}</h3>
        {textbook.english_title && (
          <p className="text-xs text-muted-foreground -mt-1">{textbook.english_title}</p>
        )}
        <p className="text-sm text-muted-foreground line-clamp-2">{textbook.description || "\u00A0"}</p>

        <div className="flex flex-wrap gap-1.5">
          <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-semibold">{t("lt.pageN", { n: pages })}</span>
          {sentences > 0 && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-semibold">{t("lt.sentN", { n: sentences })}</span>
          )}
        </div>

        <Button
          className="mt-auto w-full rounded-xl gap-1"
          onClick={() => navigate(`/listening-textbook/${textbook.id}`)}
        >
          {t("lt.start")} <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}