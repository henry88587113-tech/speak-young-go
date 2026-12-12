import React from "react";
import LearningRecordCard from "./LearningRecordCard";
import RankingCard from "./RankingCard";
import { useI18n } from "@/lib/i18n";

// 학습기록·랭킹 소개 영역 (구조 유지 — 카드 구성과 문구만 정리)
export default function RecordRankingSection() {
  const { t } = useI18n();

  return (
    <section className="py-20 sm:py-24 bg-gradient-to-b from-primary/[0.03] to-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">
            {t("rr.tag")}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">
            {t("rr.title")}
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            {t("rr.desc")}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          <LearningRecordCard />
          <RankingCard />
        </div>
      </div>
    </section>
  );
}
