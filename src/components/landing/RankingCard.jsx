import React from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Trophy, Award, TrendingUp, ArrowRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const RANKINGS = [
  { icon: Trophy, key: "rank.r1" },
  { icon: Award, key: "rank.r2" },
  { icon: TrendingUp, key: "rank.r3" },
];

export default function RankingCard() {
  const { t } = useI18n();

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true }}
      className="flex flex-col h-full bg-gradient-to-br from-primary to-[#0d2240] rounded-2xl p-6 sm:p-7 shadow-lg text-white hover:shadow-xl transition-shadow duration-300"
    >
      <div className="flex items-center gap-3 mb-5">
        <div className="w-12 h-12 rounded-xl bg-white/10 text-secondary flex items-center justify-center flex-shrink-0">
          <Trophy className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-xl font-black">{t("rank.title")}</h3>
          <p className="text-sm text-white/60">{t("rank.sub")}</p>
        </div>
      </div>

      <ul className="space-y-4">
        {RANKINGS.map((r, i) => {
          const Icon = r.icon;
          return (
            <li key={i} className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/10 text-secondary flex items-center justify-center flex-shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-sm text-white/85 font-medium">{t(r.key)}</span>
            </li>
          );
        })}
      </ul>

      <Link
        to="/ranking"
        className="mt-auto pt-5 inline-flex items-center justify-center gap-2 w-full min-h-[48px] rounded-xl bg-secondary text-white text-sm font-bold hover:bg-secondary/90 transition-colors"
      >
        {t("rank.cta")} <ArrowRight className="w-4 h-4" />
      </Link>
    </motion.div>
  );
}
