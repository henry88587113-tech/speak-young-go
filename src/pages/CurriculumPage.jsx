import React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  BookOpen,
  Gamepad2,
  BarChart2,
  Video,
  GraduationCap,
  ArrowRight,
  CheckCircle,
  Layers,
  Sparkles,
  ClipboardList,
} from "lucide-react";
import { motion } from "framer-motion";

// 학습 단계 — 확인된 레벨 체계만 안내, 구체적 수치/기간은 기재하지 않음
const STAGES = [
  {
    step: "1",
    icon: <BookOpen className="w-6 h-6" />,
    title: "기초 다지기",
    level: "초급",
    desc: "웹진 교재로 기본 어휘와 문장 패턴을 익히고, 게임으로 반복 연습하며 영어의 기초를 만듭니다.",
  },
  {
    step: "2",
    icon: <Sparkles className="w-6 h-6" />,
    title: "패턴 확장",
    level: "중급",
    desc: "배운 패턴을 확장하고 말하기 훈련으로 입에 익히며, 상황별 표현을 늘려갑니다.",
  },
  {
    step: "3",
    icon: <GraduationCap className="w-6 h-6" />,
    title: "실전 응용",
    level: "고급",
    desc: "학습한 내용을 모의고사와 쉐도잉으로 점검하고, 실생활과 시험에 대비합니다.",
  },
];

// 웹진 교재 — 현재 준비된 교재 명칭만 안내, 열람 기능은 미연결
const WEBZINES = [
  { name: "A1-1", desc: "영어 입문 단계 교재" },
  { name: "A1-2", desc: "기초 확장 단계 교재" },
  { name: "기초 부록", desc: "기본기 다지기 보충 교재" },
];

// 학습 흐름 — 교재 → 게임 → 기록 → 피드백 사이클
const FLOW = [
  {
    icon: <BookOpen className="w-6 h-6" />,
    title: "웹진 교재로 학습",
    desc: "A1-1, A1-2, 기초 부록 등 디지털 교재로 체계적으로 학습합니다.",
    note: "교재 열람 기능은 순차적으로 연결될 예정입니다.",
  },
  {
    icon: <Gamepad2 className="w-6 h-6" />,
    title: "영어게임으로 복습",
    desc: "학습한 내용을 게임으로 반복 연습하며 자연스럽게 체득합니다.",
    cta: "게임 둘러보기",
    to: "/games",
  },
  {
    icon: <BarChart2 className="w-6 h-6" />,
    title: "학습기록으로 성장 확인",
    desc: "영역별 정확도와 학습 추이를 한눈에 보고 약점을 보완합니다.",
    cta: "학습기록 보기",
    to: "/my-report",
  },
];

export default function CurriculumPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* 히어로 */}
      <section className="bg-gradient-to-br from-primary via-[#162d50] to-[#0d2240] text-white py-16 sm:py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 text-sm font-semibold mb-6">
              <Layers className="w-4 h-4" />
              영고클릭 학습과정
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black mb-4 leading-tight">
              <span className="text-secondary">교재·게임·기록</span>이 연결된<br />
              영어 학습 과정
            </h1>
            <p className="text-base sm:text-lg text-white/70 max-w-2xl mx-auto mb-8 leading-relaxed">
              웹진 교재로 학습하고, 게임으로 반복하고,<br className="hidden sm:block" />
              학습기록으로 성장을 확인하는 일련의 과정을 소개합니다.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                asChild
                size="lg"
                className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8"
              >
                <Link to="/games">
                  게임학습 시작하기
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="bg-white/10 border-white/30 text-white hover:bg-white/20 rounded-2xl font-bold px-8"
              >
                <Link to="/about">
                  영고클릭 소개 보기
                </Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 학습 단계별 안내 */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">학습 단계별 안내</h2>
            <p className="text-muted-foreground">초급부터 고급까지, 학습 단계에 따라 안내합니다</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {STAGES.map((stage, i) => (
              <motion.div
                key={stage.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary">
                      {stage.icon}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-secondary">{stage.level}</div>
                      <div className="text-xs text-muted-foreground">단계 {stage.step}</div>
                    </div>
                  </div>
                  <h3 className="font-black text-primary text-lg mb-2">{stage.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{stage.desc}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 학습 흐름: 교재 → 게임 → 기록 */}
      <section className="py-16 px-4 bg-background">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">학습 흐름</h2>
            <p className="text-muted-foreground">교재로 학습하고, 게임으로 복습하고, 기록으로 확인합니다</p>
          </div>
          <div className="space-y-6">
            {FLOW.map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, x: i % 2 === 0 ? -20 : 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-secondary/10 text-secondary shrink-0">
                      {item.icon}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-black text-primary text-lg mb-1">{item.title}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                      {item.note && (
                        <p className="text-xs text-muted-foreground/70 mt-2 italic">{item.note}</p>
                      )}
                    </div>
                    {item.cta && (
                      <Button
                        asChild
                        variant="outline"
                        className="rounded-xl font-semibold shrink-0 self-start sm:self-center"
                      >
                        <Link to={item.to}>
                          {item.cta}
                          <ArrowRight className="w-4 h-4 ml-2" />
                        </Link>
                      </Button>
                    )}
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 웹진 교재 안내 */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">웹진 영어교재</h2>
            <p className="text-muted-foreground">현재 준비된 교재를 소개합니다</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
            {WEBZINES.map((wz, i) => (
              <motion.div
                key={wz.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full text-center">
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 text-primary mb-4">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <h3 className="font-black text-primary text-lg mb-1">{wz.name}</h3>
                  <p className="text-sm text-muted-foreground">{wz.desc}</p>
                </Card>
              </motion.div>
            ))}
          </div>
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-muted/50 border border-border">
            <ClipboardList className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              교재 열람 기능은 순차적으로 연결될 예정입니다. 현재는 교재 구성을 안내하는 단계입니다.
            </p>
          </div>
        </div>
      </section>

      {/* Zoom 수업과 학습매니저 안내 */}
      <section className="py-16 px-4 bg-background">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">Zoom 수업과 학습매니저</h2>
            <p className="text-muted-foreground">학습을 돕는 역할을 안내합니다</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary mb-4">
                  <Video className="w-6 h-6" />
                </div>
                <h3 className="font-black text-primary text-lg mb-2">Zoom 수업</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  화상 수업을 통해 학습 내용을 점검하고 말하기 연습을 진행합니다.
                  수업 일정과 운영 방식은 안내 후 확정됩니다.
                </p>
              </Card>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
            >
              <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-secondary/10 text-secondary mb-4">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <h3 className="font-black text-primary text-lg mb-2">학습매니저</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  학습매니저가 학습 계획과 진행을 도와줍니다.
                  개별 안내를 통해 학습 방향과 진도를 점검합니다.
                </p>
              </Card>
            </motion.div>
          </div>
          <div className="mt-6 flex items-start gap-3 p-4 rounded-2xl bg-muted/50 border border-border">
            <ClipboardList className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              구체적인 수업 일정, 운영 방식, 비용 등은 별도 안내를 통해 확인해 주세요.
            </p>
          </div>
        </div>
      </section>

      {/* 학습 시작하기 안내 */}
      <section className="py-16 px-4 bg-gradient-to-r from-primary to-[#0d2240] text-white text-center">
        <div className="max-w-xl mx-auto">
          <Sparkles className="w-12 h-12 mx-auto mb-4 text-secondary" />
          <h2 className="text-2xl sm:text-3xl font-black mb-3">학습 시작하기</h2>
          <p className="text-white/70 mb-8 text-sm sm:text-base leading-relaxed">
            게임학습으로 지금 바로 시작할 수 있습니다.<br />
            학습기록에서 나의 성장을 확인해 보세요.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              asChild
              size="lg"
              className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8"
            >
              <Link to="/games">
                게임학습 시작하기
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="bg-white/10 border-white/30 text-white hover:bg-white/20 rounded-2xl font-bold px-8"
            >
              <Link to="/my-report">
                학습기록 보기
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}