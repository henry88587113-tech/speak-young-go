import React from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Headphones, BarChart3 } from "lucide-react";
import BookPageMock from "./preview/BookPageMock";
import ListeningModuleMock from "./preview/ListeningModuleMock";

const FLOW = [
  { icon: BookOpen, text: "교재에서 페이지를 고르고" },
  { icon: Headphones, text: "페이지별 영어 음성을 듣고" },
  { icon: BarChart3, text: "문장마다 따라 말하면 학습기록까지" },
];

// 일반 웹진 교재 + 듣고 따라 말하기 실제 화면(PC 좌측 교재 / 우측 듣기 모듈) 소개
export default function TextbookListeningSection() {
  return (
    <section className="py-20 sm:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12 max-w-2xl mx-auto">
          <span className="inline-block text-xs font-bold tracking-widest text-secondary bg-secondary/10 px-3 py-1 rounded-full mb-3">
            TEXTBOOK &amp; LISTENING
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">
            페이지별 음성으로 듣고 따라 말하는 교재 학습
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            교재를 보면서 듣고, 반복해서 말하고, 학습기록까지 관리하세요.
          </p>
        </div>

        {/* 실제 웹진 팝업과 같은 구조 — PC: 좌측 교재 / 우측 페이지별 듣기 모듈 */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="relative rounded-3xl border border-border bg-background p-4 sm:p-6 shadow-sm"
        >
          <span className="absolute -top-3 left-5 sm:left-6 text-xs font-bold text-white bg-primary px-3 py-1 rounded-full">
            학습 화면 예시
          </span>
          <div aria-hidden="true" className="grid gap-4 lg:grid-cols-[1.5fr_1fr] lg:gap-6 items-start">
            <BookPageMock />
            <ListeningModuleMock />
          </div>
        </motion.div>

        {/* 학습 순서 */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-5">
          {FLOW.map((f, i) => {
            const Icon = f.icon;
            return (
              <div key={f.text} className="flex items-center gap-2">
                <Icon className="w-4 h-4 text-secondary shrink-0" />
                <span className="text-sm font-semibold text-foreground/80">{f.text}</span>
                {i < FLOW.length - 1 && (
                  <ArrowRight className="hidden sm:block w-4 h-4 text-muted-foreground/50 ml-3" />
                )}
              </div>
            );
          })}
        </div>

        <div className="text-center mt-8">
          <Link
            to="/listening-textbooks"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary/90 transition-colors shadow-sm"
          >
            듣고 따라 말하기 교재 보기 <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}