import React from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { BarChart3, BookOpen, Headphones, LineChart, ArrowRight } from "lucide-react";
import RecordPreviewMock from "./RecordPreviewMock";
import { useI18n } from "@/lib/i18n";

// 학습 동선: 교재 학습 → 듣고 따라 말하기 → 학습기록 확인
const FLOW = ["rec.flow1", "rec.flow2", "rec.flow3"];

// 마이페이지 학습기록에 실제로 제공되는 항목만 표기 (없는 기능·가상 통계 없음)
const ITEMS = [
  { icon: BookOpen, key: "rec.i1" },
  { icon: Headphones, key: "rec.i2" },
  { icon: LineChart, key: "rec.i3" },
  { icon: BarChart3, key: "rec.i4" },
];

export default function LearningRecordCard() {
  const { t } = useI18n();

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true }}
      className="flex flex-col h-full bg-white rounded-2xl p-6 sm:p-7 shadow-sm border border-border/50 hover:shadow-lg transition-shadow duration-300"
    >
      <div className="flex items-center gap-3 mb-5">
        <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
          <BarChart3 className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-xl font-black text-primary">{t("rec.title")}</h3>
          <p className="text-sm text-muted-foreground">{t("rec.sub")}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-5">
        {FLOW.map((key, i) => (
          <div key={key} className="flex items-center gap-2">
            <span className="text-xs font-bold text-primary bg-muted px-2.5 py-1 rounded-full">{t(key)}</span>
            {i < FLOW.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-secondary flex-shrink-0" />}
          </div>
        ))}
      </div>

      <ul className="space-y-3 mb-5">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.key} className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-500 flex items-center justify-center flex-shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-sm text-foreground/80 font-medium">{t(item.key)}</span>
            </li>
          );
        })}
      </ul>

      <RecordPreviewMock />

      <Link
        to="/dashboard"
        className="mt-auto pt-5 inline-flex items-center justify-center gap-2 w-full min-h-[48px] rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-colors"
      >
        {t("rec.cta")} <ArrowRight className="w-4 h-4" />
      </Link>
    </motion.div>
  );
}
