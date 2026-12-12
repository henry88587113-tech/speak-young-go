import React from "react";
import LearningRecordCard from "./LearningRecordCard";
import RankingCard from "./RankingCard";

// 학습기록·랭킹 소개 영역 (구조 유지 — 카드 구성과 문구만 정리)
export default function RecordRankingSection() {
  return (
    <section className="py-20 sm:py-24 bg-gradient-to-b from-primary/[0.03] to-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">
            Record &amp; Ranking
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">
            기록으로 성장하고, 랭킹으로 도전합니다
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            교재 학습과 듣고 따라 말하기 결과가 학습기록에 자동으로 쌓입니다.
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