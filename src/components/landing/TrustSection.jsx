import React from "react";
import { motion } from "framer-motion";
import { Gamepad2, BookOpen, Video, Trophy } from "lucide-react";

const TRUSTS = [
  {
    icon: Gamepad2,
    title: "재미있는 게임학습",
    desc: "영어 단어와 문장을 게임으로 반복 연습하며 부담 없이 공부할 수 있어요.",
  },
  {
    icon: BookOpen,
    title: "단계별 영어 교재",
    desc: "실제 웹교재실에 등록된 교재로 기초부터 차근차근 공부할 수 있어요.",
  },
  {
    icon: Video,
    title: "선택형 외국인 회화수업",
    desc: "원하는 학생은 외국인 선생님과 직접 영어로 말하는 수업을 선택할 수 있어요.",
  },
  {
    icon: Trophy,
    title: "학습기록과 도전",
    desc: "게임 결과와 학습기록을 확인하고 랭킹에도 도전할 수 있어요.",
  },
];

export default function TrustSection() {
  return (
    <section className="py-20 sm:py-24 bg-gradient-to-b from-background to-primary/[0.03]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">Why YoungGo Click</span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">
            영고클릭을 추천하는 이유
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {TRUSTS.map((t, i) => {
            const Icon = t.icon;
            return (
              <motion.div
                key={t.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="bg-white rounded-2xl p-7 shadow-sm hover:shadow-lg transition-shadow duration-300 border border-border/50 text-center"
              >
                <div className="w-14 h-14 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center mx-auto mb-5">
                  <Icon className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-primary mb-3 leading-snug">{t.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{t.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}