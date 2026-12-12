import React from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Video, Users, BookOpen, ArrowRight, Check } from "lucide-react";
import ClassFlowSteps from "./ClassFlowSteps";
import { useI18n } from "@/lib/i18n";

const CLASSES = [
  {
    icon: Video,
    key: "c1",
    features: ["f1", "f2", "f3"],
    color: "bg-sky-50 text-sky-600",
    border: "border-sky-100",
    dot: "text-sky-500",
  },
  {
    icon: Users,
    key: "c2",
    features: ["f1", "f2", "f3"],
    color: "bg-teal-50 text-teal-600",
    border: "border-teal-100",
    dot: "text-teal-500",
  },
  {
    icon: BookOpen,
    key: "c3",
    features: ["f1", "f2", "f3"],
    color: "bg-amber-50 text-amber-600",
    border: "border-amber-100",
    dot: "text-amber-500",
  },
];

export default function LiveClassSection() {
  const { t } = useI18n();

  return (
    <section className="py-20 sm:py-24 bg-[#f0f6fb]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">{t("live.tag")}</span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">
            {t("live.title")}
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            {t("live.desc")}
          </p>
        </div>

        {/* Zoom 수업 진행 흐름 — 수업 안내 페이지 참여 방법 기준 */}
        <ClassFlowSteps />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {CLASSES.map((c, i) => {
            const Icon = c.icon;
            return (
              <motion.div
                key={c.key}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className={`flex flex-col h-full bg-white rounded-2xl p-6 sm:p-7 shadow-sm hover:shadow-xl transition-all duration-300 border ${c.border} hover:-translate-y-1`}
              >
                <div className={`w-14 h-14 rounded-2xl ${c.color} flex items-center justify-center mb-5`}>
                  <Icon className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-bold text-primary mb-2 min-h-[1.75rem]">{t(`live.${c.key}.title`)}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed mb-5">{t(`live.${c.key}.desc`)}</p>
                <ul className="space-y-2.5 mt-auto">
                  {c.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-foreground/80">
                      <Check className={`w-4 h-4 mt-0.5 flex-shrink-0 ${c.dot}`} />
                      <span>{t(`live.${c.key}.${f}`)}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            );
          })}
        </div>

        {/* 수업 안내 버튼 */}
        <div className="mt-12 flex flex-col items-center gap-4">
          <Link
            to="/zoom-guide"
            className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-primary hover:bg-primary/90 text-white font-bold text-base shadow-lg transition-all group/btn"
          >
            {t("live.cta")}
            <ArrowRight className="w-5 h-5 group-hover/btn:translate-x-1 transition-transform" />
          </Link>
          <p className="text-sm text-muted-foreground text-center font-medium">
            {t("live.note")}
          </p>
        </div>
      </div>
    </section>
  );
}
