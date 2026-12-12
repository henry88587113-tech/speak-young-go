import React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Gamepad2,
  BookOpen,
  Video,
  BarChart2,
  Users,
  Target,
  ArrowRight,
  Globe,
  Layers,
  GraduationCap,
  ClipboardList,
  MessageCircle,
  Info,
} from "lucide-react";
import { motion } from "framer-motion";

// 영고가 추구하는 영어 학습 방향
const DIRECTION = [
  {
    icon: <Gamepad2 className="w-6 h-6" />,
    title: "게임으로 즐겁게",
    desc: "단어·문장·패턴을 게임으로 익혀, 학습을 부담이 아닌 놀이로 다가갑니다.",
  },
  {
    icon: <MessageCircle className="w-6 h-6" />,
    title: "말하는 영어 중심",
    desc: "듣고 따라 말하며 입이 기억하는 영어를 목표로 합니다.",
  },
  {
    icon: <Target className="w-6 h-6" />,
    title: "기록으로 성장 확인",
    desc: "학습 기록을 누적해 나의 성장 추이를 스스로 확인합니다.",
  },
];

// 웹진 교재와 게임을 연결하는 학습 방식
const WEBZINE_GAME = [
  {
    icon: <BookOpen className="w-6 h-6" />,
    title: "웹진 교재로 정리",
    desc: "학습 내용을 웹진 교재로 정리해 한 번 더 익힙니다.",
  },
  {
    icon: <Gamepad2 className="w-6 h-6" />,
    title: "게임으로 반복",
    desc: "교재 내용을 게임으로 반복해 자연스럽게 익숙해집니다.",
  },
  {
    icon: <Layers className="w-6 h-6" />,
    title: "교재와 게임 연결",
    desc: "교재에서 배운 내용을 게임에서 확인하며 학습을 이어갑니다.",
  },
];

// 실시간 Zoom 수업과 학습매니저 관리 역할
const ZOOM_MANAGER = [
  {
    icon: <Video className="w-6 h-6" />,
    title: "실시간 Zoom 수업",
    desc: "원어민 강사와 Zoom 화상 수업으로 영어로 말하며 배웁니다.",
  },
  {
    icon: <Users className="w-6 h-6" />,
    title: "학습매니저 관리",
    desc: "학습매니저가 숙제·게임 복습·오답·학습량을 관리하고 학부모와 소통합니다.",
  },
];

// 학생의 학습 과정과 성장을 기록하는 교육 방향
const GROWTH = [
  {
    icon: <GraduationCap className="w-6 h-6" />,
    title: "단계별 학습 과정",
    desc: "초급에서 고급까지 단계를 밟아가며 학습 과정을 설계합니다.",
  },
  {
    icon: <BarChart2 className="w-6 h-6" />,
    title: "학습 기록 누적",
    desc: "게임·수업·복습 결과를 기록해 학습량과 정확도를 추적합니다.",
  },
  {
    icon: <ClipboardList className="w-6 h-6" />,
    title: "성장 추이 확인",
    desc: "누적된 기록으로 정확도와 성장 추이를 한눈에 확인합니다.",
  },
];

export default function CompanyIntroPage() {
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
              <Globe className="w-4 h-4" />
              영고클릭 회사 소개
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black mb-4 leading-tight">
              게임과 수업으로 이어지는<br />
              <span className="text-secondary">영어 학습 플랫폼</span>
            </h1>
            <p className="text-base sm:text-lg text-white/70 max-w-2xl mx-auto mb-8 leading-relaxed">
              영고클릭은 게임·웹진 교재·실시간 Zoom 수업·학습 기록을 하나로 연결해<br className="hidden sm:block" />
              학생이 즐겁게 영어를 배우고 성장을 기록하는 교육 플랫폼입니다.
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
                <Link to="/zoom-guide">
                  Zoom 수업 안내
                </Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 영고클릭 브랜드 소개 */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">영고클릭 브랜드 소개</h2>
            <p className="text-muted-foreground">영어 말하기를 게임처럼 즐겁게 배우는 플랫폼</p>
          </div>
          <Card className="p-8 rounded-2xl text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 text-primary mb-6">
              <Globe className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-primary mb-3">영고클릭 (YoungGo Click)</h3>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl mx-auto">
              영고클릭은 게임으로 영어를 배우고, 웹진 교재로 정리하며, 실시간 Zoom 수업으로 말하기를 연습하고,
              학습 기록으로 성장을 확인하는 영어 학습 플랫폼입니다.
              학생이 부담 없이 즐겁게 영어를 접하고, 학습 과정이 하나의 흐름으로 이어지도록 설계되었습니다.
            </p>
          </Card>
        </div>
      </section>

      {/* 영고가 추구하는 영어 학습 방향 */}
      <section className="py-16 px-4 bg-background">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">영고가 추구하는 영어 학습 방향</h2>
            <p className="text-muted-foreground">즐겁게, 말하며, 기록하며 배우는 영어</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {DIRECTION.map((item, i) => (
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

      {/* 웹진 교재와 게임을 연결하는 학습 방식 */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">웹진 교재와 게임을 연결하는 학습</h2>
            <p className="text-muted-foreground">교재로 정리하고 게임으로 반복합니다</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {WEBZINE_GAME.map((item, i) => (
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
          <div className="mt-6 flex items-start gap-3 p-4 rounded-2xl bg-muted/50 border border-border">
            <BookOpen className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              웹진 교재실은 순차적으로 연결될 예정입니다. 현재는 학습 방식을 안내하는 단계입니다.
            </p>
          </div>
        </div>
      </section>

      {/* 실시간 Zoom 수업과 학습매니저 관리 */}
      <section className="py-16 px-4 bg-background">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">실시간 Zoom 수업과 학습매니저</h2>
            <p className="text-muted-foreground">수업으로 말하고, 매니저가 관리합니다</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {ZOOM_MANAGER.map((item, i) => (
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
          <div className="mt-6">
            <Button
              asChild
              variant="outline"
              className="rounded-2xl font-bold"
            >
              <Link to="/zoom-guide">
                Zoom 수업 안내 자세히 보기
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* 학생의 학습 과정과 성장을 기록하는 교육 방향 */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">학습 과정과 성장을 기록하는 교육</h2>
            <p className="text-muted-foreground">단계를 밟고, 기록을 누적하고, 성장을 확인합니다</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {GROWTH.map((item, i) => (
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

      {/* 회사 정보 안내 (확인 필요 항목) */}
      <section className="py-12 px-4 bg-muted/30">
        <div className="max-w-3xl mx-auto">
          <Card className="p-6 rounded-2xl border border-border">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-primary text-sm mb-2">회사 정보 안내</h3>
                <p className="text-sm text-muted-foreground leading-relaxed mb-3">
                  영고클릭은 게임·웹진 교재·실시간 Zoom 수업·학습 기록을 연결하는 영어 학습 플랫폼입니다.
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  회사명, 대표자, 사업자등록번호, 소재지, 연락처, 설립연도 등 운영주체 상세 정보는
                  별도 확인이 필요한 항목입니다. 확인된 정보가 등록되는 대로 이 페이지에 안내될 예정입니다.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* CTA: 학습과정 / Zoom 안내 연결 */}
      <section className="py-16 px-4 bg-gradient-to-r from-primary to-[#0d2240] text-white text-center">
        <div className="max-w-xl mx-auto">
          <Layers className="w-12 h-12 mx-auto mb-4 text-secondary" />
          <h2 className="text-2xl sm:text-3xl font-black mb-3">영고클릭 학습 흐름 살펴보기</h2>
          <p className="text-white/70 mb-8 text-sm sm:text-base leading-relaxed">
            학습과정과 Zoom 수업 안내에서<br />
            영고클릭의 학습 방식을 자세히 확인해 보세요.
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
              <Link to="/zoom-guide">
                Zoom 수업 안내
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}