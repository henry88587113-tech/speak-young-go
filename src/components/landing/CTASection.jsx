import React from "react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { ArrowRight, Gamepad2 } from "lucide-react";
import { motion } from "framer-motion";
import { useI18n } from "@/lib/i18n";

export default function CTASection() {
  const { t } = useI18n();
  // 2026-12-23: "게임학습 시작하기" 는 로그인 없이 바로 게임 학습(#/games)으로 간다.
  const startHref = "/games";

  return (
    <section className="py-20 sm:py-28 bg-gradient-to-br from-primary via-[#163356] to-[#0d2240] text-white relative overflow-hidden">
      {/* 배경 장식 */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-10 left-10 w-72 h-72 bg-secondary rounded-full blur-3xl" />
        <div className="absolute bottom-10 right-10 w-96 h-96 bg-accent rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black mb-5 leading-tight">
            {t("cta.title1")}<br />
            {t("cta.title2")}
          </h2>
          <p className="text-base sm:text-lg text-white/75 mb-10 max-w-2xl mx-auto leading-relaxed">
            {t("cta.desc1")}<br />
            {t("cta.desc2")}
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              asChild
              size="lg"
              className="bg-secondary hover:bg-secondary/90 text-white text-base px-8 py-6 rounded-2xl font-bold shadow-xl shadow-secondary/20"
            >
              <Link to={startHref}>
                {t("cta.start")} <ArrowRight className="ml-2 w-5 h-5" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/25 text-white hover:bg-white/10 text-base px-8 py-6 rounded-2xl font-bold bg-transparent"
            >
              <Link to="/games">
                <Gamepad2 className="mr-2 w-5 h-5" /> {t("cta.games")}
              </Link>
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
