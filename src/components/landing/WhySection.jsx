import React from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Gamepad2, BookOpen, Video, ArrowRight } from "lucide-react";

const METHODS = [
  {
    icon: Gamepad2,
    title: "게임으로 재미있게!",
    desc: "다양한 영어 게임을 통해 단어, 듣기, 문장 만들기, 말하기를 반복해서 연습해요.",
    btn: "게임 시작하기",
    to: "/games",
    color: "bg-sky-50 text-sky-600",
    border: "border-sky-100",
    btnClass: "bg-sky-500 hover:bg-sky-600 text-white",
  },
  {
    icon: BookOpen,
    title: "교재로 차근차근!",
    desc: "영고클릭 웹교재실에 등록된 실제 영어 교재를 활용해 기초부터 단계별로 학습해요.",
    btn: "영어 교재 보기",
    to: "/webzine",
    color: "bg-teal-50 text-teal-600",
    border: "border-teal-100",
    btnClass: "bg-secondary hover:bg-secondary/90 text-white",
  },
  {
    icon: Video,
    title: "외국인 선생님과 말해요!",
    desc: "외국인 선생님과 온라인으로 만나 영어를 듣고 직접 말하면서 실전 회화 자신감을 키워요.",
    btn: "수업 알아보기",
    to: "/zoom-guide",
    color: "bg-amber-50 text-amber-600",
    border: "border-amber-100",
    btnClass: "bg-primary hover:bg-primary/90 text-white",
  },
];

export default function WhySection() {
  return (
    <section className="py-20 sm:py-24 bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">Why YoungGoClick</span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">
            영고클릭, 원하는 방법으로 영어를 배우세요!
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            게임만 해도 OK! 교재로 혼자 공부해도 OK!<br className="hidden sm:block" />
            외국인 선생님과 직접 영어로 대화하는 수업도 선택할 수 있어요.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {METHODS.map((m, i) => {
            const Icon = m.icon;
            return (
              <motion.div
                key={m.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className={`flex flex-col h-full bg-white rounded-2xl p-7 shadow-sm hover:shadow-xl transition-all duration-300 border ${m.border} hover:-translate-y-1`}
              >
                <div className={`w-14 h-14 rounded-2xl ${m.color} flex items-center justify-center mb-5`}>
                  <Icon className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-bold text-primary mb-3">{m.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed flex-1">{m.desc}</p>
                <Link
                  to={m.to}
                  className={`mt-6 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm transition-all group/btn ${m.btnClass}`}
                >
                  {m.btn}
                  <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}