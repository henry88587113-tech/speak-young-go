import React from "react";
import { motion } from "framer-motion";
import { Award, Users, BookOpen, Globe, Star, CheckCircle, Phone, Mail, MapPin } from "lucide-react";

const milestones = [
  { year: "2001", title: "코리언클릭 국제교육원 설립", desc: "대한민국 영어 말하기 교육의 새 지평을 열다", icon: "🏫" },
  { year: "2005", title: "커리큘럼 고도화", desc: "말하기 중심 실전 영어 프로그램 체계 완성", icon: "📚" },
  { year: "2008", title: "누적 수강생 500명 돌파", desc: "학습자 만족도 95% 이상 달성", icon: "🎯" },
  { year: "2012", title: "누적 수강생 1,500명 돌파", desc: "온·오프라인 블렌디드 학습 시스템 도입", icon: "💻" },
  { year: "2016", title: "여성가족부 장관상 수상", desc: "우수 교육기관으로 정부 공식 인정", icon: "🏆" },
  { year: "2019", title: "게임 기반 학습 프로그램 런칭", desc: "에듀테크 기반 몰입형 영어 학습법 개발", icon: "🎮" },
  { year: "2022", title: "누적 수강생 3,000명 돌파", desc: "전국 학습자 네트워크 구축", icon: "🌐" },
  { year: "2024", title: "영고(YoungGo) 플랫폼 출시", desc: "AI + 게임 기반 영어 말하기 훈련 앱 공식 런칭", icon: "🚀" },
  { year: "2025", title: "누적 수강생 3,500명 돌파", desc: "대한민국 대표 영어 말하기 전문 교육원", icon: "⭐" },
];

const values = [
  { icon: "🗣️", title: "말하기 우선", desc: "읽기·문법이 아닌, 입으로 말하는 실전 영어 훈련" },
  { icon: "🎮", title: "게임 기반 학습", desc: "8종 미니게임으로 학습자가 지루하지 않게 몰입" },
  { icon: "🤖", title: "AI 개인 맞춤", desc: "AI가 레벨을 분석하고 맞춤 커리큘럼을 제공" },
  { icon: "📊", title: "데이터 기반 성장", desc: "학습 리포트와 토익 예상점수로 성장을 수치화" },
];

const awards = [
  { year: "2016", title: "여성가족부 장관상", subtitle: "우수 평생교육기관 선정" },
  { year: "2014", title: "교육부 우수기관 인증", subtitle: "창의적 영어 교육 프로그램" },
  { year: "2019", title: "에듀테크 혁신상", subtitle: "게임 기반 영어 학습법 부문" },
];

export default function About() {
  return (
    <div className="bg-background">
      {/* 히어로 */}
      <section className="bg-gradient-to-br from-primary via-primary to-[#0d2240] text-white py-24 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <div className="inline-flex items-center gap-2 bg-white/10 rounded-full px-5 py-2 mb-8 text-sm font-medium">
              <Star className="w-4 h-4 text-secondary" />
              2001년 설립 · 누적 수강생 3,500명+
            </div>
            <h1 className="text-5xl sm:text-6xl font-black mb-4">
              코리언클릭<br />
              <span className="text-secondary">국제교육원</span>
            </h1>
            <p className="text-xl text-white/80 max-w-2xl mx-auto leading-relaxed">
              대한민국 영어 말하기 교육의 선두주자.<br />
              25년의 경험으로 3,500명의 영어 실력을 키워온 교육원입니다.
            </p>
          </motion.div>

          {/* 핵심 수치 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.6 }}
            className="grid grid-cols-2 sm:grid-cols-4 gap-6 mt-16"
          >
            {[
              { value: "2001", label: "설립연도" },
              { value: "3,500+", label: "누적 수강생" },
              { value: "25년", label: "교육 경력" },
              { value: "1위", label: "말하기 교육" },
            ].map(stat => (
              <div key={stat.label} className="text-center">
                <div className="text-4xl font-black text-secondary">{stat.value}</div>
                <div className="text-sm text-white/60 mt-1">{stat.label}</div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* 수상 배너 */}
      <section className="bg-secondary py-5 px-4">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-center gap-6 text-white">
          <Award className="w-6 h-6 flex-shrink-0" />
          {awards.map((a, i) => (
            <div key={i} className="flex items-center gap-3 text-sm font-semibold">
              <span className="text-white/70">{a.year}</span>
              <span>{a.title}</span>
              {i < awards.length - 1 && <span className="text-white/30 hidden sm:inline">·</span>}
            </div>
          ))}
        </div>
      </section>

      {/* 교육 철학 */}
      <section className="py-20 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-black text-primary mb-3">우리의 교육 철학</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              코리언클릭은 단순 암기를 넘어, 실제로 말할 수 있는 영어를 가르칩니다.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((v, i) => (
              <motion.div
                key={v.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="bg-background rounded-2xl p-6 border border-border hover:shadow-md transition-shadow text-center"
              >
                <div className="text-4xl mb-4">{v.icon}</div>
                <h3 className="font-black text-primary mb-2">{v.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{v.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 타임라인 */}
      <section className="py-20 px-4 bg-background">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-black text-primary mb-3">연혁</h2>
            <p className="text-muted-foreground">2001년부터 지금까지, 코리언클릭의 발자취</p>
          </div>

          <div className="relative">
            {/* 중앙선 */}
            <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-border hidden sm:block" />

            <div className="space-y-6">
              {milestones.map((m, i) => (
                <motion.div
                  key={m.year}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.06 }}
                  className="flex gap-5 items-start"
                >
                  {/* 아이콘 노드 */}
                  <div className="flex-shrink-0 w-16 h-16 rounded-2xl bg-white border-2 border-border flex items-center justify-center text-2xl shadow-sm z-10">
                    {m.icon}
                  </div>

                  {/* 콘텐츠 */}
                  <div className="flex-1 bg-white rounded-2xl p-5 border border-border hover:shadow-md transition-shadow">
                    <div className="flex items-center gap-3 mb-1">
                      <span className="text-xl font-black text-secondary">{m.year}</span>
                      {m.year === "2016" && (
                        <span className="flex items-center gap-1 text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                          <Award className="w-3 h-3" /> 여성가족부 장관상
                        </span>
                      )}
                    </div>
                    <h3 className="font-black text-primary mb-1">{m.title}</h3>
                    <p className="text-sm text-muted-foreground">{m.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 수상 섹션 */}
      <section className="py-20 px-4 bg-white">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-black text-primary mb-3">수상 & 인증</h2>
            <p className="text-muted-foreground">정부와 교육기관이 인정한 코리언클릭의 교육 품질</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              { icon: "🏆", year: "2016", title: "여성가족부 장관상", desc: "우수 평생교육기관으로 선정되어 여성가족부 장관상을 수상하였습니다." },
              { icon: "🎖️", year: "2014", title: "교육부 우수기관 인증", desc: "창의적이고 실용적인 영어 교육 프로그램을 인정받아 교육부 인증을 획득하였습니다." },
              { icon: "💡", year: "2019", title: "에듀테크 혁신상", desc: "게임 기반 영어 학습법 개발로 에듀테크 분야 혁신상을 수상하였습니다." },
            ].map((award, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-200 rounded-2xl p-6 text-center"
              >
                <div className="text-5xl mb-4">{award.icon}</div>
                <div className="text-sm text-amber-600 font-bold mb-1">{award.year}</div>
                <h3 className="font-black text-primary mb-3">{award.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{award.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 오시는 길 / CTA */}
      <section className="py-20 px-4 bg-gradient-to-br from-primary to-[#0d2240] text-white">
        <div className="max-w-3xl mx-auto text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <h2 className="text-3xl font-black mb-4">코리언클릭과 함께<br />영어 말문을 여세요</h2>
            <p className="text-white/70 mb-10">25년의 경험, 3,500명의 신뢰. 영고(YoungGo)로 지금 바로 시작하세요.</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
              <a
                href="/games"
                className="inline-flex items-center justify-center gap-2 bg-secondary text-white px-8 py-4 rounded-2xl font-bold text-lg hover:bg-secondary/90 transition-colors"
              >
                무료로 시작하기 🚀
              </a>
              <a
                href="/level-test"
                className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white px-8 py-4 rounded-2xl font-bold text-lg border border-white/20 transition-colors"
              >
                레벨테스트 해보기
              </a>
            </div>

            {/* 연락처 */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6 text-sm text-white/60">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4" />
                info@koreanclick.com
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4" />
                02-1234-5678
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                서울특별시 강남구
              </div>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}