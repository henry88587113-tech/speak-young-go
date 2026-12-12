import React from "react";
import { motion } from "framer-motion";
import { Sprout, BookOpen, Award } from "lucide-react";

const LEVELS = [
  {
    icon: Sprout,
    title: "초급",
    desc: "쉬운 단어와 짧은 문장부터 영어와 친해집니다.",
    color: "bg-green-50 text-green-600",
    border: "border-green-200",
    bg: "from-green-50/50",
    tag: "시작하는 학생",
  },
  {
    icon: BookOpen,
    title: "중급",
    desc: "다양한 문장과 표현을 이해하고 직접 입력하며 실력을 키웁니다.",
    color: "bg-blue-50 text-blue-600",
    border: "border-blue-200",
    bg: "from-blue-50/50",
    tag: "실력을 쌓는 학생",
  },
  {
    icon: Award,
    title: "고급",
    desc: "더 긴 문장과 정확한 표현을 연습하며 영어 활용 능력을 높입니다.",
    color: "bg-purple-50 text-purple-600",
    border: "border-purple-200",
    bg: "from-purple-50/50",
    tag: "완성하는 학생",
  },
];

export default function LevelsSection() {
  return (
    <section className="py-20 sm:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">Curriculum</span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">수준별 학습 과정</h2>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            영고클릭은 처음 시작하는 학생부터 꾸준히 영어를 쌓아가는 학습자까지<br className="hidden sm:block" />
            단계적으로 연습할 수 있도록 구성된 영어 학습 공간입니다.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {LEVELS.map((l, i) => {
            const Icon = l.icon;
            return (
              <motion.div
                key={l.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className={`relative bg-gradient-to-b ${l.bg} to-white rounded-2xl p-8 border-2 ${l.border} shadow-sm hover:shadow-lg transition-shadow duration-300`}
              >
                {/* 단계 번호 */}
                <div className="absolute top-6 right-6 text-5xl font-black text-primary/5">
                  0{i + 1}
                </div>

                <div className={`w-14 h-14 rounded-2xl ${l.color} flex items-center justify-center mb-5`}>
                  <Icon className="w-7 h-7" />
                </div>

                <span className="inline-block text-xs font-bold text-muted-foreground bg-muted px-2.5 py-1 rounded-full mb-3">
                  {l.tag}
                </span>
                <h3 className="text-2xl font-black text-primary mb-3">{l.title}</h3>
                <p className="text-muted-foreground leading-relaxed">{l.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}