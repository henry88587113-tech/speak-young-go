import React from "react";
import { motion } from "framer-motion";
import { BookOpen, Plane, Trophy, Quote } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const STEPS = [
  {
    icon: BookOpen,
    key: "s1",
    color: "bg-sky-50 text-sky-600",
    border: "border-sky-100",
  },
  {
    icon: Plane,
    key: "s2",
    color: "bg-teal-50 text-teal-600",
    border: "border-teal-100",
  },
  {
    icon: Trophy,
    key: "s3",
    color: "bg-amber-50 text-amber-600",
    border: "border-amber-100",
  },
];

export default function SuccessStorySection() {
  const { t } = useI18n();

  return (
    <section className="py-20 sm:py-24 bg-gradient-to-b from-white to-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 헤더 */}
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">
            {t("story.tag")}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-3">
            {t("story.title")}
          </h2>
          <p className="text-lg font-bold text-primary/80 mb-4">{t("story.name")}</p>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            {t("story.desc")}
          </p>
        </div>

        {/* 메인 스토리 — 좌우 2열 (PC), 상하 (모바일) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-stretch mb-16">
          {/* 왼쪽: 윤가온 선수 실제 경기 사진 */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="relative rounded-3xl overflow-hidden bg-primary min-h-[320px] sm:min-h-[420px] shadow-lg"
          >
            <img
              src="https://media.base44.com/images/public/6a181bd6b89aaa5dd1f2ae75/1fba73d44_drgdgdg.PNG"
              alt={t("story.photoAlt")}
              className="absolute inset-0 w-full h-full object-cover"
              style={{ objectPosition: "center 25%" }}
              loading="lazy"
            />
            {/* 하단 캡션 — 그라데이션 오버레이 위에 문구 배치 */}
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-primary/90 via-primary/50 to-transparent px-6 pt-12 pb-4">
              <p className="text-white font-bold text-sm sm:text-base text-center drop-shadow">
                {t("story.caption")}
              </p>
            </div>
          </motion.div>

          {/* 오른쪽: 성장 과정 */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="flex flex-col justify-center"
          >
            <div className="flex items-start gap-3 mb-6">
              <Quote className="w-8 h-8 text-secondary flex-shrink-0 mt-1" />
              <p className="text-base sm:text-lg text-foreground/90 leading-relaxed font-medium">
                {t("story.quote")}
              </p>
            </div>

            <div className="space-y-4">
              {STEPS.map((step, i) => {
                const Icon = step.icon;
                return (
                  <motion.div
                    key={step.key}
                    initial={{ opacity: 0, y: 15 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.2 + i * 0.15 }}
                    className={`flex gap-4 bg-white rounded-2xl p-5 border ${step.border} shadow-sm hover:shadow-md transition-shadow`}
                  >
                    <div className={`w-12 h-12 rounded-xl ${step.color} flex items-center justify-center flex-shrink-0`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-bold text-muted-foreground tracking-wider mb-1">{`STEP 0${i + 1}`}</p>
                      <h3 className="font-bold text-primary text-base mb-1.5">{t(`story.${step.key}.title`)}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{t(`story.${step.key}.desc`)}</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* 기사 보기 버튼 */}
            <div className="mt-6">
              <a
                href="https://sports.khan.co.kr/article/202511071109013"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors shadow-sm"
              >
                {t("story.article")} →
              </a>
            </div>
          </motion.div>
        </div>

        {/* 브랜드 스토리 영역 */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="bg-primary rounded-3xl px-6 sm:px-10 py-10 sm:py-12 text-center shadow-lg"
        >
          <h3 className="text-xl sm:text-2xl font-black text-white mb-4">
            {t("story.brandTitle")}
          </h3>
          <p className="text-white/80 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto">
            {t("story.brandDesc")}
          </p>
        </motion.div>
      </div>
    </section>
  );
}
