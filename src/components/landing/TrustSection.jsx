import React from "react";
import { motion } from "framer-motion";
import { Gamepad2, BookOpen, Video, Trophy } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const TRUSTS = [
  { icon: Gamepad2, key: "t1" },
  { icon: BookOpen, key: "t2" },
  { icon: Video, key: "t3" },
  { icon: Trophy, key: "t4" },
];

export default function TrustSection() {
  const { t } = useI18n();

  return (
    <section className="py-20 sm:py-24 bg-gradient-to-b from-background to-primary/[0.03]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">{t("trust.tag")}</span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">
            {t("trust.title")}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {TRUSTS.map((item, i) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.key}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="bg-white rounded-2xl p-7 shadow-sm hover:shadow-lg transition-shadow duration-300 border border-border/50 text-center"
              >
                <div className="w-14 h-14 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center mx-auto mb-5">
                  <Icon className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-primary mb-3 leading-snug">{t(`trust.${item.key}.title`)}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{t(`trust.${item.key}.desc`)}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
