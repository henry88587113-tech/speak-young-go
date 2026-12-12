import React from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Gamepad2, BookOpen, Video, ArrowRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const METHODS = [
  {
    icon: Gamepad2,
    key: "g1",
    to: "/games",
    color: "bg-sky-50 text-sky-600",
    border: "border-sky-100",
    btnClass: "bg-sky-500 hover:bg-sky-600 text-white",
  },
  {
    icon: BookOpen,
    key: "g2",
    to: "/webzine",
    color: "bg-teal-50 text-teal-600",
    border: "border-teal-100",
    btnClass: "bg-secondary hover:bg-secondary/90 text-white",
  },
  {
    icon: Video,
    key: "g3",
    to: "/zoom-guide",
    color: "bg-amber-50 text-amber-600",
    border: "border-amber-100",
    btnClass: "bg-primary hover:bg-primary/90 text-white",
  },
];

export default function WhySection() {
  const { t } = useI18n();

  return (
    <section className="py-20 sm:py-24 bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">{t("why.tag")}</span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">
            {t("why.title")}
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            {t("why.desc1")}<br className="hidden sm:block" />
            {t("why.desc2")}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {METHODS.map((m, i) => {
            const Icon = m.icon;
            return (
              <motion.div
                key={m.key}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className={`flex flex-col h-full bg-white rounded-2xl p-7 shadow-sm hover:shadow-xl transition-all duration-300 border ${m.border} hover:-translate-y-1`}
              >
                <div className={`w-14 h-14 rounded-2xl ${m.color} flex items-center justify-center mb-5`}>
                  <Icon className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-bold text-primary mb-3">{t(`why.${m.key}.title`)}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed flex-1">{t(`why.${m.key}.desc`)}</p>
                <Link
                  to={m.to}
                  className={`mt-6 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm transition-all group/btn ${m.btnClass}`}
                >
                  {t(`why.${m.key}.btn`)}
                  <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
