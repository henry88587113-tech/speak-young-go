import React from "react";
import { motion } from "framer-motion";
import { Sprout, BookOpen, Award } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const LEVELS = [
  {
    icon: Sprout,
    key: "b",
    color: "bg-green-50 text-green-600",
    border: "border-green-200",
    bg: "from-green-50/50",
  },
  {
    icon: BookOpen,
    key: "i",
    color: "bg-blue-50 text-blue-600",
    border: "border-blue-200",
    bg: "from-blue-50/50",
  },
  {
    icon: Award,
    key: "a",
    color: "bg-purple-50 text-purple-600",
    border: "border-purple-200",
    bg: "from-purple-50/50",
  },
];

export default function LevelsSection() {
  const { t } = useI18n();

  return (
    <section className="py-20 sm:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">{t("levels.tag")}</span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">{t("levels.title")}</h2>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            {t("levels.desc")}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {LEVELS.map((l, i) => {
            const Icon = l.icon;
            return (
              <motion.div
                key={l.key}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className={`relative bg-gradient-to-b ${l.bg} to-white rounded-2xl p-8 border-2 ${l.border} shadow-sm hover:shadow-lg transition-shadow duration-300`}
              >
                {/* 단계 번호 */}
                <div className="absolute top-6 right-6 text-5xl font-black text-primary/5">
                  0{i + 1}
                </div>

                <div className={`w-14 h-14 rounded-2xl ${l.color} flex items-center justify-center mb-5`}>
                  <Icon className="w-7 h-7" />
                </div>

                <span className="inline-block text-xs font-bold text-muted-foreground bg-muted px-2.5 py-1 rounded-full mb-3">
                  {t(`levels.${l.key}.tag`)}
                </span>
                <h3 className="text-2xl font-black text-primary mb-3">{t(`levels.${l.key}.title`)}</h3>
                <p className="text-muted-foreground leading-relaxed">{t(`levels.${l.key}.desc`)}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
