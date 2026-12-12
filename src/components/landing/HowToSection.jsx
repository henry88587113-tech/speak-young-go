import React from "react";
import { motion } from "framer-motion";
import { Compass, BookOpen, Mic, BarChart3, ArrowRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const STEPS = [
  { icon: Compass, key: "s1", color: "bg-sky-100 text-sky-600" },
  { icon: BookOpen, key: "s2", color: "bg-teal-100 text-teal-600" },
  { icon: Mic, key: "s3", color: "bg-amber-100 text-amber-600" },
  { icon: BarChart3, key: "s4", color: "bg-purple-100 text-purple-600" },
];

export default function HowToSection() {
  const { t } = useI18n();

  return (
    <section className="py-20 sm:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">{t("howto.tag")}</span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">
            {t("howto.title")}
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            {t("howto.desc")}
          </p>
        </div>

        {/* PC: 4단계 가로 배치 + 화살표 / 모바일: 세로 배치 */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 relative">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            return (
              <motion.div
                key={s.key}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="relative flex flex-col h-full"
              >
                {/* 단계 카드 */}
                <div className="flex flex-col h-full bg-background rounded-2xl p-6 border border-border/50 shadow-sm hover:shadow-md transition-shadow duration-300">
                  <div className="flex items-center gap-3 mb-4">
                    <div className={`w-12 h-12 rounded-xl ${s.color} flex items-center justify-center`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-black text-secondary bg-secondary/10 px-3 py-1.5 rounded-full">
                      STEP {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-primary mb-2">{t(`howto.${s.key}.title`)}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{t(`howto.${s.key}.desc`)}</p>
                </div>

                {/* PC 화살표 (마지막 카드 제외) */}
                {i < STEPS.length - 1 && (
                  <div className="hidden md:flex absolute top-1/2 -right-5 -translate-y-1/2 z-10 w-10 h-10 items-center justify-center">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <ArrowRight className="w-4 h-4 text-primary/60" />
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
