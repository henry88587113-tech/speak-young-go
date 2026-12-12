import React from "react";
import { motion } from "framer-motion";
import { BookOpen, Plane, Trophy, Quote } from "lucide-react";

const STEPS = [
  {
    icon: BookOpen,
    label: "STEP 01",
    title: "영어 학습",
    desc: "과거 메타AI 영어교육 프로그램을 통해 영어를 학습하고, 영어에 대한 자신감을 키웠어요.",
    color: "bg-sky-50 text-sky-600",
    border: "border-sky-100",
  },
  {
    icon: Plane,
    label: "STEP 02",
    title: "호주에서의 도전",
    desc: "혼자 호주 트레이닝 캠프에 참가하며, 통역 없이 해외 환경에 적응하고 농구 실력을 발전시켰어요.",
    color: "bg-teal-50 text-teal-600",
    border: "border-teal-100",
  },
  {
    icon: Trophy,
    label: "STEP 03",
    title: "미국 농구 무대",
    desc: "미국 텍사스 유망주 대회에 참가하며, 자신의 가능성에 도전했어요.",
    color: "bg-amber-50 text-amber-600",
    border: "border-amber-100",
  },
];

export default function SuccessStorySection() {
  return (
    <section className="py-20 sm:py-24 bg-gradient-to-b from-white to-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 헤더 */}
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">
            Real Growth Story
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-3">
            영어 자신감으로 더 넓은 세상에 도전하다
          </h2>
          <p className="text-lg font-bold text-primary/80 mb-4">농구선수 윤가온의 도전 이야기</p>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            과거 메타AI 영어교육 프로그램을 1년간 지원받은 윤가온 선수.
            영어에 대한 자신감을 키우며 호주와 미국 농구 무대에 도전한 성장 이야기를 소개합니다.
          </p>
        </div>

        {/* 메인 스토리 — 좌우 2열 (PC), 상하 (모바일) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-stretch mb-16">
          {/* 왼쪽: 윤가온 선수 실제 경기 사진 */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="relative rounded-3xl overflow-hidden bg-primary min-h-[320px] sm:min-h-[420px] shadow-lg"
          >
            <img
              src="https://media.base44.com/images/public/6a181bd6b89aaa5dd1f2ae75/1fba73d44_drgdgdg.PNG"
              alt="윤가온 선수 미국 농구 무대 도전 경기 사진"
              className="absolute inset-0 w-full h-full object-cover"
              style={{ objectPosition: "center 25%" }}
              loading="lazy"
            />
            {/* 하단 캡션 — 그라데이션 오버레이 위에 문구 배치 */}
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-primary/90 via-primary/50 to-transparent px-6 pt-12 pb-4">
              <p className="text-white font-bold text-sm sm:text-base text-center drop-shadow">
                윤가온 선수 | 미국 농구 무대 도전
              </p>
            </div>
          </motion.div>

          {/* 오른쪽: 성장 과정 */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="flex flex-col justify-center"
          >
            <div className="flex items-start gap-3 mb-6">
              <Quote className="w-8 h-8 text-secondary flex-shrink-0 mt-1" />
              <p className="text-base sm:text-lg text-foreground/90 leading-relaxed font-medium">
                영어 학습으로 키운 자신감이 더 넓은 무대를 향한 도전으로 이어졌어요.
              </p>
            </div>

            <div className="space-y-4">
              {STEPS.map((step, i) => {
                const Icon = step.icon;
                return (
                  <motion.div
                    key={step.label}
                    initial={{ opacity: 0, y: 15 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.2 + i * 0.15 }}
                    className={`flex gap-4 bg-white rounded-2xl p-5 border ${step.border} shadow-sm hover:shadow-md transition-shadow`}
                  >
                    <div className={`w-12 h-12 rounded-xl ${step.color} flex items-center justify-center flex-shrink-0`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-bold text-muted-foreground tracking-wider mb-1">{step.label}</p>
                      <h3 className="font-bold text-primary text-base mb-1.5">{step.title}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* 기사 보기 버튼 */}
            <div className="mt-6">
              <a
                href="https://sports.khan.co.kr/article/202511071109013"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors shadow-sm"
              >
                윤가온 선수 기사 보기 →
              </a>
            </div>
          </motion.div>
        </div>

        {/* 브랜드 스토리 영역 */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="bg-primary rounded-3xl px-6 sm:px-10 py-10 sm:py-12 text-center shadow-lg"
        >
          <h3 className="text-xl sm:text-2xl font-black text-white mb-4">
            6년간의 언어교육 연구, 영고클릭으로 이어지다
          </h3>
          <p className="text-white/80 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto">
            외국인에게 한국어를 쉽고 재미있게 가르치는 방법을 6년간 연구해 온 경험을 바탕으로,
            영고클릭은 게임으로 연습하고, 교재로 익히고, 외국인 선생님과 직접 말하는 영어 학습 환경을 만들어가고 있습니다.
          </p>
        </motion.div>
      </div>
    </section>
  );
}