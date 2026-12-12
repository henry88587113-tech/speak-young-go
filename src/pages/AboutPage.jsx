import React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Gamepad2, BookOpen, Users, Award, ArrowRight, CheckCircle, Globe, Target } from "lucide-react";
import { motion } from "framer-motion";

const FEATURES = [
  { icon: <Gamepad2 className="w-6 h-6" />, title: "8 종 영어게임", desc: "단어·문장·패턴 학습을 게임으로 자연스럽게 체득" },
  { icon: <BookOpen className="w-6 h-6" />, title: "패턴 말하기 훈련", desc: "반복 말하기 훈련으로 입이 기억하는 영어 완성" },
  { icon: <Award className="w-6 h-6" />, title: "AI 영어일기 검수", desc: "매일 영어일기 작성 후 AI 피드백으로 실력 향상" },
  { icon: <Users className="w-6 h-6" />, title: "레벨별 학습 결과지", desc: "영역별 정확도와 성장 추이를 한눈에 확인" },
  { icon: <Target className="w-6 h-6" />, title: "강사 매칭", desc: "말문클릭에서 전담 강사를 찾고 영고클릭으로 함께 학습하세요!", link: "https://malmoonclick.com", linkText: "말문클릭 바로가기 →" },
  { icon: <CheckCircle className="w-6 h-6" />, title: "자동 레벨업 시스템", desc: "학습 데이터 기반으로 레벨 자동 조정" },
];

const CURRICULUM = [
  { level: "초급 (A1-A2)", target: "영어 기초 완성", content: "기본 단어 500 개, 일상회화 패턴 50 개" },
  { level: "중급 (B1-B2)", target: "자유로운 회화", content: "어휘 1500 개, 복잡한 문장 구조 마스터" },
  { level: "고급 (C1-C2)", target: "비즈니스·학술 영어", content: "전문 분야 어휘, 프레젠테이션·디스커션" },
];

const PLANS = [
  { name: "무료", price: "₩0", period: "영구", features: ["기본 게임 3 종", "레벨테스트", "커뮤니티"], highlighted: false },
  { name: "프리미엄", price: "₩49,000", period: "월", features: ["전체 게임 무제한", "AI 일기 첨삭", "강사 피드백", "학습통계"], highlighted: true },
  { name: "그룹", price: "₩29,000", period: "월/인", features: ["4 인 그룹 수업", "주 2 회 화상수업", "그룹 미션", "할인 혜택"], highlighted: false },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background">

      {/* 히어로 */}
      <section className="bg-gradient-to-br from-primary via-[#162d50] to-[#0d2240] text-white py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 text-sm font-semibold mb-6">
              <Globe className="w-4 h-4" />
              English Go Platform
            </div>
            <h1 className="text-4xl sm:text-5xl font-black mb-4 leading-tight">
              <span className="text-secondary">영고클릭</span>으로 영어 말하기를<br />
              게임처럼 즐기세요
            </h1>
            <p className="text-lg text-white/70 max-w-2xl mx-auto mb-10 leading-relaxed">
              코리언클릭 국제교육원 24 년 노하우가 담긴 디지털 영어 학습 플랫폼<br />
              게임·AI·강사 피드백으로 완성하는 진짜 영어 말하기
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button asChild size="lg" className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8">
                <Link to="/level-test">
                  무료 레벨테스트
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="bg-white/10 border-white/30 text-white hover:bg-white/20 rounded-2xl font-bold px-8">
                <Link to="/games">
                  게임 둘러보기
                </Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 핵심 기능 */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl font-black text-primary mb-2">영고클릭 핵심기능</h2>
            <p className="text-muted-foreground">게임으로 배우고, AI 가 첨삭하고, 강사가 관리합니다</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((feature, i) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                {feature.link ? (
                  <a href={feature.link} target="_blank" rel="noopener noreferrer" className="block">
                    <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow text-center h-full cursor-pointer group">
                      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary mb-4 group-hover:bg-primary/20 transition-colors">
                        {feature.icon}
                      </div>
                      <h3 className="font-black text-primary text-lg mb-2">{feature.title}</h3>
                      <p className="text-sm text-muted-foreground mb-3">{feature.desc}</p>
                      <div className="text-xs font-bold text-secondary group-hover:text-secondary/80 transition-colors">
                        {feature.linkText}
                      </div>
                    </Card>
                  </a>
                ) : (
                  <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow text-center h-full">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary mb-4">
                      {feature.icon}
                    </div>
                    <h3 className="font-black text-primary text-lg mb-2">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.desc}</p>
                  </Card>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 대상별 커리큘럼 */}
      <section className="py-16 px-4 bg-background">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl font-black text-primary mb-2">대상별 커리큘럼</h2>
            <p className="text-muted-foreground">초급부터 고급까지 체계적인 학습 경로</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {CURRICULUM.map((item, i) => (
              <motion.div
                key={item.level}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full">
                  <div className="text-xs font-bold text-secondary mb-2">{item.level}</div>
                  <h3 className="font-black text-primary text-lg mb-3">{item.target}</h3>
                  <p className="text-sm text-muted-foreground">{item.content}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 요금안내 */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl font-black text-primary mb-2">요금안내</h2>
            <p className="text-muted-foreground">합리적인 가격으로 시작하세요</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {PLANS.map((plan, i) => (
              <motion.div
                key={plan.name}
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className={`p-6 rounded-2xl h-full ${plan.highlighted ? "border-2 border-secondary shadow-lg" : ""}`}>
                  {plan.highlighted && (
                    <div className="inline-block px-3 py-1 bg-secondary text-white text-xs font-bold rounded-full mb-3">
                      인기
                    </div>
                  )}
                  <h3 className="font-black text-primary text-xl mb-2">{plan.name}</h3>
                  <div className="mb-4">
                    <span className="text-3xl font-black text-primary">{plan.price}</span>
                    <span className="text-sm text-muted-foreground"> / {plan.period}</span>
                  </div>
                  <ul className="space-y-2 mb-6">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-sm">
                        <CheckCircle className="w-4 h-4 text-secondary mt-0.5 shrink-0" />
                        <span className="text-muted-foreground">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Button className={`w-full rounded-xl font-bold ${plan.highlighted ? "bg-secondary hover:bg-secondary/90" : ""}`}>
                    {plan.highlighted ? "지금 시작하기" : "선택하기"}
                  </Button>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 px-4 bg-gradient-to-r from-primary to-[#0d2240] text-white text-center">
        <div className="max-w-xl mx-auto">
          <Target className="w-12 h-12 mx-auto mb-4 text-secondary" />
          <h2 className="text-2xl font-black mb-3">지금 바로 시작하세요</h2>
          <p className="text-white/70 mb-8 text-sm leading-relaxed">
            무료 레벨테스트로 나의 영어 실력을 확인하고<br />
            맞춤 학습 경로를 받아보세요
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button asChild size="lg" className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8">
              <Link to="/level-test">
                무료 레벨테스트
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="bg-white/10 border-white/30 text-white hover:bg-white/20 rounded-2xl font-bold px-8">
              <Link to="/login">
                무료로 가입하기
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}