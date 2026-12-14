import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, PhoneCall, Gamepad2, Bot, Video, FileText } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/**
 * StudyBanner — 홈에서 '개인레슨 신청(#/study)'으로 바로 들어가는 안내 띠.
 * 학습 흐름(수업 소개) 다음에 놓여, 게임만 보다 나가는 방문자가 상담까지 이어지게 한다.
 */
const CHIPS = [
  { icon: Video, label: "1:1 · 그룹 LIVE" },
  { icon: Gamepad2, label: "게임 예습" },
  { icon: Bot, label: "AI 회화" },
  { icon: PhoneCall, label: "전화영어" },
];

export default function StudyBanner() {
  const { t } = useI18n();

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.45 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-[#163356] to-[#0d2240] px-6 py-8 sm:px-10 sm:py-10 text-white"
      >
        <div className="absolute -top-16 -right-10 w-64 h-64 rounded-full bg-secondary/20 blur-3xl" />
        <div className="absolute -bottom-20 left-10 w-56 h-56 rounded-full bg-accent/20 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center gap-6">
          <div className="flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold tracking-wide">
              YOUNGGO ENGLISH STUDY
            </span>
            <h2 className="mt-3 text-[22px] sm:text-3xl font-black tracking-tight leading-tight">
              개인레슨 · 게임으로 배우고, <span className="text-secondary">영어로 직접 말한다!</span>
            </h2>
            <p className="mt-2 text-[13px] sm:text-sm font-medium text-white/70 max-w-xl leading-relaxed">
              {t("study.badge")} — 1:1 PERSONAL과 GROUP SPEAKING, 수업 안내와 요금제를 한 페이지에서 확인하고
              원하는 과정을 골라 바로 수업을 신청하세요.
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {CHIPS.map((c) => (
                <span
                  key={c.label}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-1.5 text-[11.5px] font-bold text-white/85"
                >
                  <c.icon className="h-3.5 w-3.5 text-secondary" />
                  {c.label}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0 lg:w-56">
            <Link
              to="/study"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-secondary px-5 py-3.5 text-[14.5px] font-black text-white shadow-lg shadow-secondary/25 hover:bg-secondary/90 transition-colors"
            >
              수업 안내 보기
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/study"
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/5 px-5 py-3.5 text-[13.5px] font-bold text-white hover:bg-white/10 transition-colors"
            >
              <FileText className="h-4 w-4" />
              수업 신청하기
            </Link>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
