import React from "react";
import { motion } from "framer-motion";
import { Smile, CalendarHeart, Repeat, Trophy } from "lucide-react";

const RECOMMENDS = [
  {
    icon: Smile,
    title: "재미있게 시작하고 싶은 학생",
    desc: "영어를 부담 없이 게임처럼 시작하고 싶은 학생",
    color: "bg-blue-50 text-blue-600",
    border: "border-blue-100",
  },
  {
    icon: CalendarHeart,
    title: "꾸준히 공부 습관을 만들고 싶은 학생",
    desc: "혼자서도 매일 이어가는 학습 습관을 만들고 싶은 학생",
    color: "bg-green-50 text-green-600",
    border: "border-green-100",
  },
  {
    icon: Repeat,
    title: "게임처럼 반복 연습하고 싶은 학생",
    desc: "게임처럼 영어를 반복 연습하며 익히고 싶은 학생",
    color: "bg-amber-50 text-amber-600",
    border: "border-amber-100",
  },
  {
    icon: Trophy,
    title: "기록과 랭킹으로 동기받고 싶은 학생",
    desc: "학습 기록과 랭킹으로 동기부여를 받고 싶은 학생",
    color: "bg-purple-50 text-purple-600",
    border: "border-purple-100",
  },
];

export default function RecommendSection() {
  return (
    <section className="py-20 sm:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">Who it's for</span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">이런 학습자에게 추천합니다</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {RECOMMENDS.map((r, i) => {
            const Icon = r.icon;
            return (
              <motion.div
                key={r.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className={`bg-white rounded-2xl p-7 shadow-sm hover:shadow-lg transition-all duration-300 border-2 ${r.border} text-center`}
              >
                <div className={`w-14 h-14 rounded-2xl ${r.color} flex items-center justify-center mx-auto mb-5`}>
                  <Icon className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-primary mb-2 leading-snug">{r.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{r.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}