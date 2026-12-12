import React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Video,
  MessageSquare,
  Mic,
  Users,
  BookOpen,
  Gamepad2,
  BarChart2,
  ClipboardCheck,
  MessageCircle,
  ArrowRight,
  Layers,
  Wifi,
  Headphones,
  Monitor,
  CheckCircle,
} from "lucide-react";
import { motion } from "framer-motion";

// 수업 방식
const METHOD = [
  {
    icon: <Video className="w-6 h-6" />,
    title: "실시간 화상 수업",
    desc: "Zoom 화상 회의를 통해 원어민 강사와 실시간으로 만나 영어로 수업합니다.",
  },
  {
    icon: <MessageSquare className="w-6 h-6" />,
    title: "영어로 말하며 배우기",
    desc: "강사와 영어로 대화하며 말하기와 듣기를 자연스럽게 익힙니다.",
  },
];

// 원어민 강사 역할
const TEACHER_ROLE = [
  {
    icon: <MessageCircle className="w-6 h-6" />,
    title: "영어회화 진행",
    desc: "주제별 대화와 질문·답변으로 말하기 연습을 이끕니다.",
  },
  {
    icon: <Mic className="w-6 h-6" />,
    title: "발음·표현 교정",
    desc: "실시간으로 발음과 표현을 교정하고 올바른 영어를 안내합니다.",
  },
  {
    icon: <Users className="w-6 h-6" />,
    title: "실시간 상호작용",
    desc: "질문과 피드백을 즉시 주고받으며 학습 참여를 높입니다.",
  },
];

// 학습매니저 역할
const MANAGER_ROLE = [
  {
    icon: <ClipboardCheck className="w-6 h-6" />,
    title: "숙제 확인",
    desc: "학생의 과제 수행 여부를 점검하고 학습 흐름을 관리합니다.",
  },
  {
    icon: <Gamepad2 className="w-6 h-6" />,
    title: "게임 복습 관리",
    desc: "영어게임 학습량을 점검하고 복습이 누락되지 않도록 돕습니다.",
  },
  {
    icon: <BarChart2 className="w-6 h-6" />,
    title: "오답·학습량 관리",
    desc: "학습기록을 바탕으로 약점과 학습량을 점검합니다.",
  },
  {
    icon: <MessageCircle className="w-6 h-6" />,
    title: "학부모 소통",
    desc: "학습 진행 상황을 학부모에게 안내하고 소통합니다.",
  },
];

// 학습 흐름: 수업 → 교재 → 게임 → 기록
const FLOW = [
  { icon: <Video className="w-5 h-5" />, label: "Zoom 수업", desc: "원어민 강사와 실시간 수업" },
  { icon: <BookOpen className="w-5 h-5" />, label: "웹진 교재 복습", desc: "학습 내용 교재로 정리" },
  { icon: <Gamepad2 className="w-5 h-5" />, label: "영어게임", desc: "게임으로 반복 연습" },
  { icon: <BarChart2 className="w-5 h-5" />, label: "학습기록 확인", desc: "성장 추이 점검" },
];

// 수업 참여 준비물
const PREP = [
  { icon: <Monitor className="w-5 h-5" />, title: "인터넷 연결 환경", desc: "안정적인 인터넷이 연결된 기기가 필요합니다." },
  { icon: <Headphones className="w-5 h-5" />, title: "이어폰·헤드셋", desc: "듣기와 말하기를 위해 이어폰이나 헤드셋을 준비합니다." },
  { icon: <Wifi className="w-5 h-5" />, title: "Zoom 앱 설치", desc: "기기에 Zoom 앱이 설치되어 있어야 합니다." },
];

export default function ZoomGuidePage() {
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
              <Video className="w-4 h-4" />
              영고클릭 실시간 Zoom 영어수업
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black mb-4 leading-tight">
              <span className="text-secondary">원어민 강사</span>와 실시간으로<br />
              영어로 말하고 배우는 수업
            </h1>
            <p className="text-base sm:text-lg text-white/70 max-w-2xl mx-auto mb-8 leading-relaxed">
              Zoom 화상 수업에서 원어민 강사와 영어로 대화하고,<br className="hidden sm:block" />
              학습매니저가 학습 흐름을 함께 관리합니다.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                asChild
                size="lg"
                className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8"
              >
                <Link to="/curriculum">
                  학습과정 살펴보기
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="bg-white/10 border-white/30 text-white hover:bg-white/20 rounded-2xl font-bold px-8"
              >
                <Link to="/games">
                  게임학습 둘러보기
                </Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 수업 방식 */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">수업 방식</h2>
            <p className="text-muted-foreground">온라인에서 원어민 강사와 영어로 말하며 배웁니다</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {METHOD.map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary mb-4">
                    {item.icon}
                  </div>
                  <h3 className="font-black text-primary text-lg mb-2">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 원어민 강사 역할 */}
      <section className="py-16 px-4 bg-background">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">원어민 강사 역할</h2>
            <p className="text-muted-foreground">수업 시간에 강사가 하는 일을 안내합니다</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {TEACHER_ROLE.map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-secondary/10 text-secondary mb-4">
                    {item.icon}
                  </div>
                  <h3 className="font-black text-primary text-lg mb-2">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 학습매니저 역할 */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">학습매니저 역할</h2>
            <p className="text-muted-foreground">수업 외 학습 흐름을 관리합니다</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {MANAGER_ROLE.map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary mb-4">
                    {item.icon}
                  </div>
                  <h3 className="font-black text-primary text-base mb-2">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 학습 흐름 */}
      <section className="py-16 px-4 bg-background">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">학습 흐름</h2>
            <p className="text-muted-foreground">수업에서 학습기록까지 이어지는 과정</p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch gap-3 sm:gap-2">
            {FLOW.map((step, i) => (
              <div key={step.label} className="flex flex-col sm:flex-row items-center flex-1">
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="flex-1 w-full"
                >
                  <Card className="p-5 rounded-2xl h-full text-center">
                    <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-secondary/10 text-secondary mb-3">
                      {step.icon}
                    </div>
                    <h3 className="font-black text-primary text-sm mb-1">{step.label}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{step.desc}</p>
                  </Card>
                </motion.div>
                {i < FLOW.length - 1 && (
                  <div className="flex items-center justify-center px-2 py-2 sm:py-0">
                    <ArrowRight className="w-5 h-5 text-muted-foreground rotate-90 sm:rotate-0" />
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-start gap-3 p-4 rounded-2xl bg-muted/50 border border-border">
            <BookOpen className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              웹진 교재실은 순차적으로 연결될 예정입니다. 현재는 학습 흐름을 안내하는 단계입니다.
            </p>
          </div>
        </div>
      </section>

      {/* Zoom 수업 참여 안내 */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">Zoom 수업 참여 안내</h2>
            <p className="text-muted-foreground">수업 전 준비물과 참여 방법</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
            {PREP.map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full text-center">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary mb-4">
                    {item.icon}
                  </div>
                  <h3 className="font-black text-primary text-base mb-2">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </Card>
              </motion.div>
            ))}
          </div>
          <div className="p-6 rounded-2xl bg-muted/50 border border-border">
            <h3 className="font-black text-primary text-base mb-3 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-secondary" />
              참여 방법
            </h3>
            <ul className="space-y-2">
              <li className="flex items-start gap-2 text-sm text-muted-foreground">
                <span className="text-secondary font-bold shrink-0">1.</span>
                <span>담당자가 안내하는 Zoom 링크를 통해 수업에 참여합니다.</span>
              </li>
              <li className="flex items-start gap-2 text-sm text-muted-foreground">
                <span className="text-secondary font-bold shrink-0">2.</span>
                <span>수업 시작 전 미리 기기를 켜고 오디오·영상을 확인합니다.</span>
              </li>
              <li className="flex items-start gap-2 text-sm text-muted-foreground">
                <span className="text-secondary font-bold shrink-0">3.</span>
                <span>수업 후 학습매니저의 안내에 따라 복습과 게임 학습을 진행합니다.</span>
              </li>
            </ul>
            <div className="mt-4 flex items-start gap-3 p-3 rounded-xl bg-white border border-border">
              <Layers className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground leading-relaxed">
                구체적인 수업 일정, 수강료, Zoom 회의 정보는 담당자를 통해 별도 안내됩니다.
                수강 신청 및 예약 기능은 추후 연결될 예정입니다.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 학습과정 살펴보기 */}
      <section className="py-16 px-4 bg-gradient-to-r from-primary to-[#0d2240] text-white text-center">
        <div className="max-w-xl mx-auto">
          <Layers className="w-12 h-12 mx-auto mb-4 text-secondary" />
          <h2 className="text-2xl sm:text-3xl font-black mb-3">학습과정 살펴보기</h2>
          <p className="text-white/70 mb-8 text-sm sm:text-base leading-relaxed">
            Zoom 수업이 어떤 흐름에 속하는지<br />
            영고클릭 학습과정에서 확인해 보세요.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              asChild
              size="lg"
              className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8"
            >
              <Link to="/curriculum">
                학습과정 보기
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
                영고클릭 소개
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}