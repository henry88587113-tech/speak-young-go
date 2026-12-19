import React from "react";
import { Headphones, Play, Mic } from "lucide-react";
import { useI18n } from "@/lib/i18n";

// 페이지별 영어 문장 예시 — 실제 '듣고 따라 말하기' 화면 구조를 축소한 정적 목업
const SENTENCES = [
  { no: 1, en: "I usually wake up at seven.", meaningKey: "prev.meaning1" },
  { no: 2, en: "Then I eat breakfast with my family.", meaningKey: "prev.meaning2" },
  { no: 3, en: "What time do you get up?", meaningKey: "prev.meaning3" },
];

// 우측 '페이지별 영어 듣기 모듈' 목업 — 클릭 동작·학습이력 저장 없음
export default function ListeningModuleMock({ compact = false }) {
  const { t, lang } = useI18n();
  const rows = compact ? SENTENCES.slice(0, 2) : SENTENCES;
  const chip = compact ? "text-[9px] px-1.5 py-0.5" : "text-[11px] px-2 py-1";

  return (
    <div className={compact ? "rounded-lg bg-muted/50 p-2" : "rounded-2xl border border-border bg-card p-4 sm:p-5"}>
      <div className="flex items-center gap-1.5 flex-wrap">
        <Headphones className={compact ? "w-3 h-3 text-secondary" : "w-4 h-4 text-secondary"} />
        <p className={`font-black text-primary ${compact ? "text-[10px]" : "text-sm"}`}>{t("type.listenLabel")}</p>
        <span className={`ml-auto font-semibold text-muted-foreground ${compact ? "text-[9px]" : "text-xs"}`}>
          {t("prev.pagesSent", { p: 3, s: 12 })}
        </span>
      </div>

      {/* 페이지 선택 */}
      <div className="flex flex-wrap gap-1 mt-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className={`rounded-md font-bold ${chip} ${
              n === 3 ? "bg-secondary text-white" : "bg-muted text-muted-foreground"
            }`}
          >
            {n}
          </span>
        ))}
      </div>

      {/* 문장 목록 — 영어 문장 + 한국어 뜻, 문장별 재생 */}
      <div className={compact ? "mt-2 space-y-1" : "mt-3 space-y-2"}>
        {rows.map((s) => (
          <div
            key={s.no}
            className="flex items-center gap-2 rounded-lg border border-border/60 bg-white px-2 py-1.5"
          >
            <span
              className={`rounded-full bg-secondary/10 text-secondary font-black flex items-center justify-center shrink-0 ${
                compact ? "w-3.5 h-3.5 text-[8px]" : "w-5 h-5 text-[10px]"
              }`}
            >
              {s.no}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`truncate font-semibold text-foreground ${compact ? "text-[10px]" : "text-sm"}`}>
                {s.en}
              </p>
              {lang !== "en" && (
                <p className={`truncate text-muted-foreground ${compact ? "text-[9px]" : "text-xs"}`}>{t(s.meaningKey)}</p>
              )}
            </div>
            <Play className={compact ? "w-3 h-3 text-secondary shrink-0" : "w-4 h-4 text-secondary shrink-0"} />
          </div>
        ))}
      </div>

      {/* 반복 · 속도 설정 */}
      <div className="flex flex-wrap gap-1 mt-2">
        <span className={`rounded-md bg-muted font-bold text-muted-foreground ${chip}`}>{t("prev.repeat", { n: 3 })}</span>
        <span className={`rounded-md bg-muted font-bold text-muted-foreground ${chip}`}>{t("prev.speed", { n: "1.0" })}</span>
        <span className={`rounded-md bg-muted font-bold text-muted-foreground ${chip}`}>{t("prev.pause", { n: 3 })}</span>
      </div>

      {/* 재생 · 따라 말하기 위치 (미리보기 화면 예시) */}
      <div className="flex items-center gap-1.5 mt-2">
        <span className={`inline-flex items-center gap-1 rounded-lg bg-secondary text-white font-bold ${chip}`}>
          <Play className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} /> {t("prev.play")}
        </span>
        <span className={`inline-flex items-center gap-1 rounded-lg border border-border font-bold text-primary ${chip}`}>
          <Mic className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} /> {t("prev.say")}
        </span>
      </div>
    </div>
  );
}
