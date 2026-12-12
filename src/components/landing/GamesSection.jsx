import React from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Keyboard, ClipboardList, Headphones, Type, Mic, BookOpen, ArrowRight, Sparkles } from "lucide-react";

const GAMES = [
  {
    icon: Keyboard,
    name: "받아쓰기 게임",
    desc: "음성을 듣고 영어 문장이나 단어를 직접 입력하는 게임",
    skill: "듣기 · 철자 · 문장 이해",
    play: "들은 내용을 정확하게 입력하며 반복 연습합니다.",
    color: "bg-blue-50 text-blue-600",
    border: "border-blue-100",
    badge: "bg-blue-100 text-blue-700",
    level: "초급 ~ 중급",
  },
  {
    icon: ClipboardList,
    name: "빈칸 채우기 게임",
    desc: "문장 속 빈칸에 알맞은 단어를 고르는 게임",
    skill: "어휘력 · 문장 이해 · 문맥 파악",
    play: "문장을 읽고 가장 알맞은 표현을 선택합니다.",
    color: "bg-green-50 text-green-600",
    border: "border-green-100",
    badge: "bg-green-100 text-green-700",
    level: "초급 ~ 고급",
  },
  {
    icon: Headphones,
    name: "듣기 선택 게임",
    desc: "음성을 듣고 맞는 보기나 뜻을 선택하는 게임",
    skill: "듣기 · 의미 이해",
    play: "들은 내용을 바탕으로 정답을 빠르게 고릅니다.",
    color: "bg-amber-50 text-amber-600",
    border: "border-amber-100",
    badge: "bg-amber-100 text-amber-700",
    level: "초급 ~ 중급",
  },
  {
    icon: Type,
    name: "타이핑 게임",
    desc: "영어 단어와 문장을 빠르고 정확하게 입력하는 게임",
    skill: "철자 · 문장 익숙함 · 속도",
    play: "주어진 영어 표현을 직접 입력하며 반복합니다.",
    color: "bg-orange-50 text-orange-600",
    border: "border-orange-100",
    badge: "bg-orange-100 text-orange-700",
    level: "초급 ~ 고급",
  },
  {
    icon: Mic,
    name: "따라 말하기 게임",
    desc: "문장을 듣고 따라 말하거나 이어 말하는 게임",
    skill: "발음 · 말하기 자신감 · 표현력",
    play: "영어를 직접 소리 내며 입으로 익힙니다.",
    color: "bg-purple-50 text-purple-600",
    border: "border-purple-100",
    badge: "bg-purple-100 text-purple-700",
    level: "중급 ~ 고급",
  },
  {
    icon: BookOpen,
    name: "단어 학습 게임",
    desc: "단어를 반복해서 익히고 뜻을 연결하는 게임",
    skill: "어휘력 · 기억력",
    play: "자주 쓰는 영어 단어를 재미있게 복습합니다.",
    color: "bg-teal-50 text-teal-600",
    border: "border-teal-100",
    badge: "bg-teal-100 text-teal-700",
    level: "초급 ~ 중급",
  },
];

export default function GamesSection() {
  return (
    <section className="py-20 sm:py-24 bg-gradient-to-b from-background to-primary/[0.03]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-block text-sm font-bold text-secondary tracking-wider uppercase mb-3">Games</span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">영고클릭에서 만나는 영어 게임</h2>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            듣기, 읽기, 쓰기, 말하기를 다양한 방식으로 연습할 수 있는 게임 학습을 제공합니다.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {GAMES.map((g, i) => {
            const Icon = g.icon;
            return (
              <motion.div
                key={g.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: (i % 3) * 0.08 }}
                className={`bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border ${g.border} flex flex-col`}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={`w-12 h-12 rounded-xl ${g.color} flex items-center justify-center`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${g.badge}`}>
                    {g.level}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-primary mb-2">{g.name}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed mb-4">{g.desc}</p>

                <div className="space-y-2.5 mt-auto pt-3 border-t border-border/50">
                  <div className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-secondary flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-muted-foreground">키우는 힘</p>
                      <p className="text-sm text-foreground font-medium">{g.skill}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-muted-foreground">플레이 방식</p>
                      <p className="text-sm text-foreground/80 leading-relaxed">{g.play}</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        <div className="text-center mt-12">
          <Link
            to="/games"
            className="inline-flex items-center gap-2 bg-primary text-white px-8 py-4 rounded-2xl font-bold shadow-lg hover:bg-primary/90 transition-colors"
          >
            게임학습으로 이동 <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </div>
    </section>
  );
}