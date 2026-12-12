import React from "react";
import { motion } from "framer-motion";

// Zoom 수업 진행 흐름 — 수업 안내 페이지의 참여 방법 기준 (가격·횟수·운영 조건 임의 추가 없음)
const STEPS = [
  { title: "수업 안내 확인", desc: "Zoom 수업 안내에서 준비물과 참여 방법을 확인해요" },
  { title: "담당자 안내", desc: "담당자가 안내하는 Zoom 링크와 일정으로 참여해요" },
  { title: "실시간 수업", desc: "원어민 선생님과 Zoom에서 실시간으로 대화해요" },
  { title: "게임·교재 복습", desc: "수업 후 게임과 교재로 배운 표현을 복습해요" },
];

export default function ClassFlowSteps() {
  return (
    <div className="mb-12">
      <h3 className="text-center text-base sm:text-lg font-black text-primary mb-5">
        Zoom 수업 진행 흐름
      </h3>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {STEPS.map((step, i) => (
          <motion.div
            key={step.title}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
            className="h-full rounded-2xl bg-white border border-border p-4 sm:p-5"
          >
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-secondary/10 text-secondary text-xs font-black mb-3">
              {i + 1}
            </span>
            <h4 className="text-sm font-black text-primary mb-1.5">{step.title}</h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}