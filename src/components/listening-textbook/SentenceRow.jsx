import React from "react";
import { Play } from "lucide-react";
import { useI18n } from "@/lib/i18n";

// 공식 교재 문장 한 줄 — 영어문장 + 한국어뜻 + 듣기
// TTS는 english만 재생 (한국어뜻은 읽지 않음)
export default function SentenceRow({ number, english, korean, isActive, onListen }) {
  const { t } = useI18n();

  return (
    <div
      className={`rounded-2xl border p-4 transition-all ${
        isActive
          ? "border-secondary bg-secondary/10 shadow-md"
          : "border-border bg-card hover:border-primary/30"
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold ${
            isActive ? "bg-secondary text-white" : "bg-primary/10 text-primary"
          }`}
        >
          {number}
        </span>

        <div className="flex-1 min-w-0">
          <p className="text-foreground font-medium leading-relaxed break-words">{english}</p>
          {korean && (
            <p className="text-sm text-muted-foreground mt-1 break-words">{korean}</p>
          )}
        </div>

        <button
          onClick={() => onListen(english)}
          className="flex-shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-xl bg-secondary/10 text-secondary text-xs font-bold hover:bg-secondary/20 transition-colors"
        >
          <Play className="w-3.5 h-3.5" /> {t("lt.listen")}
        </button>
      </div>
    </div>
  );
}