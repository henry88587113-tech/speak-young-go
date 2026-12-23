import React from "react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { ArrowRight, Gamepad2, BookOpen, Video, Sparkles, Smartphone, GraduationCap } from "lucide-react";
import { motion } from "framer-motion";
import HeroLearningPreview from "./HeroLearningPreview";
import ShareButton from "@/components/ShareButton";
import { useI18n } from "@/lib/i18n";
import "@/lib/installux";

const METHOD_KEYS = [
  { icon: Gamepad2, labelKey: "hero.game", subKey: "hero.gameSub" },
  { icon: BookOpen, labelKey: "hero.book", subKey: "hero.bookSub" },
  { icon: Video, labelKey: "hero.video", subKey: "hero.videoSub" },
];

export default function HeroSection() {
  const { t, lang } = useI18n();
  // 2026-12-23: "게임학습 시작하기" 는 로그인 없이 바로 게임 학습(#/games)으로 간다.
  // (게스트도 게임을 바로 시작할 수 있고, 회원 전용 기능만 각자 로그인 게이트로 막는다)
  const startHref = "/games";

  // 앱 다운로드 — InstallUX 네이티브 설치창 또는 브라우저별 안내
  const installApp = () => {
    if (window.InstallUX?.start) window.InstallUX.start();
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-primary via-[#163356] to-[#0d2240] text-white">
      {/* 배경 장식 */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-20 left-10 w-72 h-72 bg-secondary rounded-full blur-3xl" />
        <div className="absolute bottom-10 right-20 w-96 h-96 bg-accent rounded-full blur-3xl" />
      </div>

      {/* 격자 패턴 */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: "linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-36">
        <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-16">

          {/* 텍스트 영역 */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="flex-1 text-center lg:text-left"
          >
            <div className="mb-7 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
              <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-full px-5 py-2 text-sm font-semibold border border-white/10">
                <Sparkles className="w-4 h-4 text-secondary" />
                {t("hero.badge")}
              </div>
              {/* 공유하기 — 히어로 상단에서 바로 보이게 (모바일 공유 시트 · PC 링크 복사) */}
              <ShareButton
                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-2 text-sm font-semibold text-white/85 backdrop-blur-sm transition-colors hover:border-secondary/60 hover:bg-secondary/20 hover:text-white"
              />
            </div>

            <h1
              className={`text-[2rem] sm:text-5xl ${lang === "ja" ? "lg:text-[3rem]" : "lg:text-[3.5rem]"} font-black tracking-tight mb-6 leading-[1.25] [text-wrap:balance]`}
            >
              {t("hero.titleA")}
              <span className="text-secondary">{t("hero.titleBold")}</span>
              {t("hero.titleB")}
              <br />
              <span className="text-secondary">{t("hero.titleC")}</span>
            </h1>

            <p className="text-base sm:text-lg text-white/85 mb-8 max-w-xl leading-relaxed mx-auto lg:mx-0">
              {t("hero.desc")}
            </p>

            {/* 학습 방식 간단 안내 */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 mb-8">
              {METHOD_KEYS.map((m) => {
                const Icon = m.icon;
                return (
                  <div
                    key={m.labelKey}
                    className="flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-full px-4 py-2 border border-white/10"
                  >
                    <Icon className="w-4 h-4 text-secondary" />
                    <span className="text-sm font-semibold">{t(m.labelKey)}</span>
                    <span className="text-xs text-white/60 hidden sm:inline">— {t(m.subKey)}</span>
                  </div>
                );
              })}
            </div>

            {/* 버튼 */}
            <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 justify-center lg:justify-start">
              <Button
                asChild
                size="lg"
                className="bg-secondary hover:bg-secondary/90 text-white text-[15px] h-12 px-5 rounded-2xl font-bold shadow-xl shadow-secondary/20 whitespace-nowrap"
              >
                <Link to={startHref}>
                  {t("hero.ctaStart")} <ArrowRight className="ml-2 w-5 h-5" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/25 text-white hover:bg-white/10 text-[15px] h-12 px-5 rounded-2xl font-bold bg-transparent whitespace-nowrap"
              >
                <Link to="/webzine">
                  <BookOpen className="mr-2 w-5 h-5" /> {t("hero.ctaBook")}
                </Link>
              </Button>
              {/* 앱 다운로드 — 홈에서 바로 보이는 설치 버튼 */}
              <button
                type="button"
                onClick={installApp}
                data-testid="hero-install-app"
                className="inline-flex items-center justify-center gap-2 bg-white text-primary hover:bg-white/90 text-[15px] h-12 px-5 rounded-2xl font-bold shadow-xl shadow-black/20 transition-colors whitespace-nowrap"
              >
                <Smartphone className="w-5 h-5" />
                {t("hero.ctaInstall")}
              </button>
            </div>

            {/* 개인레슨 신청 — 대표 상담 CTA */}
            <div className="mt-4 flex flex-wrap items-center justify-center lg:justify-start gap-2">
              <Link
                to="/study"
                className="inline-flex items-center gap-2 rounded-2xl bg-white/10 border border-secondary/40 backdrop-blur-sm px-4 py-2.5 text-sm font-bold text-white hover:bg-secondary/20 transition-colors"
              >
                <GraduationCap className="w-4 h-4 text-secondary" />
                {t("nav.personalLesson")}
                <ArrowRight className="w-4 h-4 text-secondary" />
              </Link>
              <span className="text-[11.5px] font-semibold text-white/55">{t("hero.subTag")}</span>
            </div>

            {/* 외국인 수업 안내 링크 */}
            <div className="mt-5 text-center lg:text-left lg:pl-12">
              <Link
                to="/zoom-guide"
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 text-sm font-semibold text-white/80 hover:text-secondary transition-colors"
              >
                <Video className="w-4 h-4" />
                {t("hero.zoom")}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </motion.div>

          {/* 캐릭터 + 학습 화면 미리보기 */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="flex-shrink-0 w-full max-w-[30rem] lg:w-[30rem]"
          >
            <div className="relative">
              {/* 글로우 효과 */}
              <div className="absolute inset-0 bg-secondary/20 blur-3xl rounded-full scale-90" />
              <motion.img
                src="https://pub-02149d5eba074d778bfdc75f5af1933f.r2.dev/logo/Character%20Main1%20(2).png"
                alt={t("hero.charAlt")}
                className="relative mx-auto w-64 h-auto md:w-80 lg:w-[24rem] drop-shadow-2xl"
                animate={{ y: [0, -14, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              />
            </div>
            <HeroLearningPreview className="mx-auto w-full max-w-[24rem] -mt-2 sm:-mt-6 sm:-mr-6" />
          </motion.div>

        </div>
      </div>
    </section>
  );
}
