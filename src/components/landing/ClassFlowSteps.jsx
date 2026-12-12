import React from "react";
import { motion } from "framer-motion";
import { useI18n } from "@/lib/i18n";

// Zoom 수업 진행 흐름 — 수업 안내 페이지의 참여 방법 기준 (가격·횟수·운영 조건 임의 추가 없음)
const STEPS = ["s1", "s2", "s3", "s4"];

export default function ClassFlowSteps() {
  const { t } = useI18n();

  return (
    <div className="mb-12">
      <h3 className="text-center text-base sm:text-lg font-black text-primary mb-5">
        {t("flow.title")}
      </h3>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {STEPS.map((key, i) => (
          <motion.div
            key={key}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
            className="h-full rounded-2xl bg-white border border-border p-4 sm:p-5"
          >
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-secondary/10 text-secondary text-xs font-black mb-3">
              {i + 1}
            </span>
            <h4 className="text-sm font-black text-primary mb-1.5">{t(`flow.${key}.title`)}</h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{t(`flow.${key}.desc`)}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
