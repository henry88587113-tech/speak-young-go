import React from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Video, Users, BookOpen, ArrowRight, Check } from "lucide-react";
import ClassFlowSteps from "./ClassFlowSteps";

const CLASSES = [
  {
    icon: Video,
    title: "외국인 선생님과 1:1 수업",
    desc: "외국인 선생님과 직접 대화하며 내 수준과 학습 속도에 맞춰 영어 듣기와 말하기를 연습해요.",
    features: [
      "선생님과 일대일 영어 대화",
      "내 수준에 맞춘 말하기 연습",
      "질문과 대답을 반복하는 학습",
    ],
    color: "bg-sky-50 text-sky-600",
    border: "border-sky-100",
    dot: "text-sky-500",
  },
  {
    icon: Users,
    title: "친구들과 함께하는 그룹수업",
    desc: "여러 학생이 외국인 선생님과 함께 영어로 질문하고 대답하며 즐겁게 회화를 연습해요.",
    features: [
      "다른 학생들과 함께 참여",
      "질문과 대답을 통한 영어 연습",
      "다양한 상황의 말하기 활동",
    ],
    color: "bg-teal-50 text-teal-600",
    border: "border-teal-100",
    dot: "text-teal-500",
  },
  {
    icon: BookOpen,
    title: "게임과 교재로 복습하기",
    desc: "수업에서 배운 영어 표현을 웹교재와 영어 게임을 활용해 스스로 반복 연습할 수 있어요.",
    features: [
      "기존 웹진 교재 활용",
      "영어 게임으로 반복 연습",
      "학습기록으로 게임학습 결과 확인",
    ],
    color: "bg-amber-50 text-amber-600",
    border: "border-amber-100",
    dot: "text-amber-500",
  },
];

export default function LiveClassSection() {
  return (
    <section className="py-20 sm:py-24 bg-[#f0f6fb]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">Live English Class</span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">
            외국인 선생님과 함께하는 영어수업
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            원할 때 외국인 선생님과 직접 영어로 대화하며 연습할 수 있어요.
            1:1 수업과 그룹수업 중 나에게 맞는 방식을 선택하세요.
          </p>
        </div>

        {/* Zoom 수업 진행 흐름 — 수업 안내 페이지 참여 방법 기준 */}
        <ClassFlowSteps />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {CLASSES.map((c, i) => {
            const Icon = c.icon;
            return (
              <motion.div
                key={c.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className={`flex flex-col h-full bg-white rounded-2xl p-6 sm:p-7 shadow-sm hover:shadow-xl transition-all duration-300 border ${c.border} hover:-translate-y-1`}
              >
                <div className={`w-14 h-14 rounded-2xl ${c.color} flex items-center justify-center mb-5`}>
                  <Icon className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-bold text-primary mb-2 min-h-[1.75rem]">{c.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed mb-5">{c.desc}</p>
                <ul className="space-y-2.5 mt-auto">
                  {c.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-foreground/80">
                      <Check className={`w-4 h-4 mt-0.5 flex-shrink-0 ${c.dot}`} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            );
          })}
        </div>

        {/* 수업 안내 버튼 */}
        <div className="mt-12 flex flex-col items-center gap-4">
          <Link
            to="/zoom-guide"
            className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-primary hover:bg-primary/90 text-white font-bold text-base shadow-lg transition-all group/btn"
          >
            외국인 영어수업 자세히 알아보기
            <ArrowRight className="w-5 h-5 group-hover/btn:translate-x-1 transition-transform" />
          </Link>
          <p className="text-sm text-muted-foreground text-center font-medium">
            선생님과 수업하지 않아도 게임과 교재로 혼자 공부할 수 있어요!
          </p>
        </div>
      </div>
    </section>
  );
}