import React from "react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { ArrowRight, Gamepad2, BookOpen, Video, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import HeroLearningPreview from "./HeroLearningPreview";

const METHODS = [
  { icon: Gamepad2, label: "영어 게임", sub: "재미있는 반복학습" },
  { icon: BookOpen, label: "웹교재", sub: "단계별 자기주도 학습" },
  { icon: Video, label: "외국인 수업", sub: "실제 영어회화 연습" },
];

export default function HeroSection({ user }) {
  const startHref = user ? "/games" : "/auth";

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
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-full px-5 py-2 mb-7 text-sm font-semibold border border-white/10">
              <Sparkles className="w-4 h-4 text-secondary" />
              원하는 방법으로 자유롭게 시작하는 영어 공부
            </div>

            <h1 className="text-[2rem] sm:text-5xl lg:text-[3.5rem] font-black tracking-tight mb-6 leading-[1.25]">
              영어를 <span className="text-secondary">보고</span>,<br />
              <span className="text-secondary">듣고, 따라 말하세요!</span>
            </h1>

            <p className="text-base sm:text-lg text-white/85 mb-8 max-w-xl leading-relaxed mx-auto lg:mx-0">
              디지털 교재로 보면서, 페이지마다 준비된 영어 음성을 듣고, 문장을 반복해 따라 말하세요.
              말한 문장과 학습 시간은 자동으로 기록되어 나의 학습기록에서 확인할 수 있습니다.
            </p>

            {/* 학습 방식 간단 안내 */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 mb-8">
              {METHODS.map((m, i) => {
                const Icon = m.icon;
                return (
                  <div
                    key={m.label}
                    className="flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-full px-4 py-2 border border-white/10"
                  >
                    <Icon className="w-4 h-4 text-secondary" />
                    <span className="text-sm font-semibold">{m.label}</span>
                    <span className="text-xs text-white/60 hidden sm:inline">— {m.sub}</span>
                  </div>
                );
              })}
            </div>

            {/* 버튼 */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
              <Button
                asChild
                size="lg"
                className="bg-secondary hover:bg-secondary/90 text-white text-base px-8 py-6 rounded-2xl font-bold shadow-xl shadow-secondary/20"
              >
                <Link to={startHref}>
                  게임학습 시작하기 <ArrowRight className="ml-2 w-5 h-5" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/25 text-white hover:bg-white/10 text-base px-8 py-6 rounded-2xl font-bold bg-transparent"
              >
                <Link to="/webzine">
                  <BookOpen className="mr-2 w-5 h-5" /> 영어 교재 보기
                </Link>
              </Button>
            </div>

            {/* 외국인 수업 안내 링크 */}
            <div className="mt-5 text-center lg:text-left">
              <Link
                to="/zoom-guide"
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 text-sm font-semibold text-white/80 hover:text-secondary transition-colors"
              >
                <Video className="w-4 h-4" />
                외국인 수업 알아보기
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
                alt="영고클릭 캐릭터"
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