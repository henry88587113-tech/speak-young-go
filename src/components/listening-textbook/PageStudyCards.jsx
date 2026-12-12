import React from "react";
import { Play, Headphones } from "lucide-react";
import { useI18n } from "@/lib/i18n";

// PAGE별 개별 학습 카드 — 페이지 1~N을 세로로 나열
export default function PageStudyCards({ pages, onStartPage }) {
  const { t } = useI18n();
  if (!pages?.length) return null;

  return (
    <div>
      <h2 className="text-lg font-black text-primary mb-4">{t("lt.pageStudy")}</h2>

      <div className="space-y-4">
        {pages.map((page) => {
          const count = page.sentences?.length || 0;
          return (
            <div key={page.page_number} className="rounded-2xl border border-border bg-card p-4 sm:p-5">
              <div className="flex items-center gap-2 flex-wrap mb-2">
                <span className="px-3 py-1 rounded-xl bg-primary text-white text-xs font-bold">
                  {t("lt.pageN", { n: page.page_number })}
                </span>
                {page.pattern_id && (
                  <span className="text-xs font-semibold text-muted-foreground">{page.pattern_id}</span>
                )}
              </div>

              <h3 className="font-bold text-primary break-words">{page.title}</h3>
              {page.description && (
                <p className="text-sm text-muted-foreground mt-1 break-words">{page.description}</p>
              )}
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1.5">
                <Headphones className="w-3.5 h-3.5" /> {t("lt.sentListen", { n: count })}
              </p>

              <button
                onClick={() => onStartPage(page.page_number)}
                className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-secondary text-white text-sm font-bold hover:bg-secondary/90 transition-colors"
              >
                <Play className="w-3.5 h-3.5" /> {t("lt.startPageN", { n: page.page_number })}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}