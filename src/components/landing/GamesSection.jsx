import React from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Keyboard, ClipboardList, Headphones, Type, Mic, BookOpen, ArrowRight, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const GAMES = [
  {
    icon: Keyboard,
    key: "g1",
    color: "bg-blue-50 text-blue-600",
    border: "border-blue-100",
    badge: "bg-blue-100 text-blue-700",
    levelKey: "bm",
  },
  {
    icon: ClipboardList,
    key: "g2",
    color: "bg-green-50 text-green-600",
    border: "border-green-100",
    badge: "bg-green-100 text-green-700",
    levelKey: "ba",
  },
  {
    icon: Headphones,
    key: "g3",
    color: "bg-amber-50 text-amber-600",
    border: "border-amber-100",
    badge: "bg-amber-100 text-amber-700",
    levelKey: "bm",
  },
  {
    icon: Type,
    key: "g4",
    color: "bg-orange-50 text-orange-600",
    border: "border-orange-100",
    badge: "bg-orange-100 text-orange-700",
    levelKey: "ba",
  },
  {
    icon: Mic,
    key: "g5",
    color: "bg-purple-50 text-purple-600",
    border: "border-purple-100",
    badge: "bg-purple-100 text-purple-700",
    levelKey: "ma",
  },
  {
    icon: BookOpen,
    key: "g6",
    color: "bg-teal-50 text-teal-600",
    border: "border-teal-100",
    badge: "bg-teal-100 text-teal-700",
    levelKey: "bm",
  },
];

export default function GamesSection() {
  const { t } = useI18n();

  return (
    <section className="py-20 sm:py-24 bg-gradient-to-b from-background to-primary/[0.03]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">{t("games.tag")}</span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">{t("games.title")}</h2>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            {t("games.desc")}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {GAMES.map((g, i) => {
            const Icon = g.icon;
            return (
              <motion.div
                key={g.key}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: (i % 3) * 0.08 }}
                className={`bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border ${g.border} flex flex-col`}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={`w-12 h-12 rounded-xl ${g.color} flex items-center justify-center`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${g.badge}`}>
                    {t(`games.level.${g.levelKey}`)}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-primary mb-2">{t(`games.${g.key}.name`)}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed mb-4">{t(`games.${g.key}.desc`)}</p>

                <div className="space-y-2.5 mt-auto pt-3 border-t border-border/50">
                  <div className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-secondary flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-muted-foreground">{t("games.skillLabel")}</p>
                      <p className="text-sm text-foreground font-medium">{t(`games.${g.key}.skill`)}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-muted-foreground">{t("games.playLabel")}</p>
                      <p className="text-sm text-foreground/80 leading-relaxed">{t(`games.${g.key}.play`)}</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        <div className="text-center mt-12">
          <Link
            to="/games"
            className="inline-flex items-center gap-2 bg-primary text-white px-8 py-4 rounded-2xl font-bold shadow-lg hover:bg-primary/90 transition-colors"
          >
            {t("games.cta")} <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
