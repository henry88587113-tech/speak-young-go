import React from "react";
import { motion } from "framer-motion";

const stats = [
  { label: "학습자", value: "10,000+", emoji: "👥" },
  { label: "게임", value: "8종", emoji: "🎮" },
  { label: "레벨", value: "Lv.1~10", emoji: "📈" },
  { label: "AI 일기검수", value: "실시간", emoji: "🤖" },
];

export default function StatsSection() {
  return (
    <section className="py-12 bg-white border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {stats.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="text-center"
            >
              <div className="text-3xl mb-2">{stat.emoji}</div>
              <div className="text-2xl sm:text-3xl font-black text-primary">{stat.value}</div>
              <div className="text-sm text-muted-foreground font-medium">{stat.label}</div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}