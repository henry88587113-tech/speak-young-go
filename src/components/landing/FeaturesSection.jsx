import React from "react";
import { motion } from "framer-motion";

const features = [
  { emoji: "🎮", title: "8종 단어게임", desc: "이미지 클릭, 카드 뒤집기, 타이핑 등 다양한 게임으로 재미있게 학습" },
  { emoji: "🗣️", title: "말하기 훈련", desc: "패턴 변환, 쉐도잉으로 입이 열리는 영어 훈련" },
  { emoji: "✍️", title: "영어일기 AI검수", desc: "영어 일기를 쓰면 AI가 실시간 문법 교정 및 피드백" },
  { emoji: "📊", title: "상세 학습결과지", desc: "토익 예상점수, 영역별 분석, PDF 출력까지" },
  { emoji: "👩‍🏫", title: "강사-학습자 연동", desc: "강사가 숙제 배정하고 학습자 진행상황 실시간 확인" },
  { emoji: "🏆", title: "자동 레벨업", desc: "게임 점수 누적시 자동으로 레벨업, 축하 팝업까지" },
];

export default function FeaturesSection() {
  return (
    <section className="py-20 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14">
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-3">핵심 기능</h2>
          <p className="text-muted-foreground text-lg">영고클릭만의 특별한 영어 학습 시스템</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feat, i) => (
            <motion.div
              key={feat.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="bg-white rounded-2xl p-7 shadow-sm hover:shadow-lg transition-all duration-300 border border-border/50 group"
            >
              <div className="text-4xl mb-4 group-hover:scale-110 transition-transform">{feat.emoji}</div>
              <h3 className="text-lg font-bold text-primary mb-2">{feat.title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">{feat.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}