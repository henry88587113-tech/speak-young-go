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
import { useI18n } from "@/lib/i18n";

// 수업 방식
const METHOD = [
  { icon: <Video className="w-6 h-6" />, key: "zoom.m1" },
  { icon: <MessageSquare className="w-6 h-6" />, key: "zoom.m2" },
];

// 원어민 강사 역할
const TEACHER_ROLE = [
  { icon: <MessageCircle className="w-6 h-6" />, key: "zoom.tr1" },
  { icon: <Mic className="w-6 h-6" />, key: "zoom.tr2" },
  { icon: <Users className="w-6 h-6" />, key: "zoom.tr3" },
];

// 학습매니저 역할
const MANAGER_ROLE = [
  { icon: <ClipboardCheck className="w-6 h-6" />, key: "zoom.mg1" },
  { icon: <Gamepad2 className="w-6 h-6" />, key: "zoom.mg2" },
  { icon: <BarChart2 className="w-6 h-6" />, key: "zoom.mg3" },
  { icon: <MessageCircle className="w-6 h-6" />, key: "zoom.mg4" },
];

// 학습 흐름: 수업 → 교재 → 게임 → 기록
const FLOW = [
  { icon: <Video className="w-5 h-5" />, key: "zoom.zf1" },
  { icon: <BookOpen className="w-5 h-5" />, key: "zoom.zf2" },
  { icon: <Gamepad2 className="w-5 h-5" />, key: "zoom.zf3" },
  { icon: <BarChart2 className="w-5 h-5" />, key: "zoom.zf4" },
];

// 수업 참여 준비물
const PREP = [
  { icon: <Monitor className="w-5 h-5" />, key: "zoom.prep1" },
  { icon: <Headphones className="w-5 h-5" />, key: "zoom.prep2" },
  { icon: <Wifi className="w-5 h-5" />, key: "zoom.prep3" },
];

export default function ZoomGuidePage() {
  const { t } = useI18n();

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
              {t("zoom.badge")}
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black mb-4 leading-tight">
              <span className="text-secondary">{t("zoom.heroTitleA")}</span>{t("zoom.heroTitleB")}<br />
              {t("zoom.heroLine2")}
            </h1>
            <p className="text-base sm:text-lg text-white/70 max-w-2xl mx-auto mb-8 leading-relaxed">
              {t("zoom.heroDesc")}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                asChild
                size="lg"
                className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8"
              >
                <Link to="/curriculum">
                  {t("zoom.ctaCurriculum")}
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
                  {t("zoom.ctaGames")}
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
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("zoom.mTitle")}</h2>
            <p className="text-muted-foreground">{t("zoom.mDesc")}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {METHOD.map((item, i) => (
              <motion.div
                key={item.key}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary mb-4">
                    {item.icon}
                  </div>
                  <h3 className="font-black text-primary text-lg mb-2">{t(`${item.key}.title`)}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{t(`${item.key}.desc`)}</p>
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
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("zoom.trTitle")}</h2>
            <p className="text-muted-foreground">{t("zoom.trDesc")}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {TEACHER_ROLE.map((item, i) => (
              <motion.div
                key={item.key}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-secondary/10 text-secondary mb-4">
                    {item.icon}
                  </div>
                  <h3 className="font-black text-primary text-lg mb-2">{t(`${item.key}.title`)}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{t(`${item.key}.desc`)}</p>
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
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("zoom.mgTitle")}</h2>
            <p className="text-muted-foreground">{t("zoom.mgDesc")}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {MANAGER_ROLE.map((item, i) => (
              <motion.div
                key={item.key}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary mb-4">
                    {item.icon}
                  </div>
                  <h3 className="font-black text-primary text-base mb-2">{t(`${item.key}.title`)}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{t(`${item.key}.desc`)}</p>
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
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("zoom.flowTitle")}</h2>
            <p className="text-muted-foreground">{t("zoom.flowDesc")}</p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch gap-3 sm:gap-2">
            {FLOW.map((step, i) => (
              <div key={step.key} className="flex flex-col sm:flex-row items-center flex-1">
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
                    <h3 className="font-black text-primary text-sm mb-1">{t(`${step.key}.label`)}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{t(`${step.key}.desc`)}</p>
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
              {t("zoom.flowNote")}
            </p>
          </div>
        </div>
      </section>

      {/* Zoom 수업 참여 안내 */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("zoom.prepTitle")}</h2>
            <p className="text-muted-foreground">{t("zoom.prepDesc")}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
            {PREP.map((item, i) => (
              <motion.div
                key={item.key}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full text-center">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary mb-4">
                    {item.icon}
                  </div>
                  <h3 className="font-black text-primary text-base mb-2">{t(`${item.key}.title`)}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{t(`${item.key}.desc`)}</p>
                </Card>
              </motion.div>
            ))}
          </div>
          <div className="p-6 rounded-2xl bg-muted/50 border border-border">
            <h3 className="font-black text-primary text-base mb-3 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-secondary" />
              {t("zoom.howTitle")}
            </h3>
            <ul className="space-y-2">
              <li className="flex items-start gap-2 text-sm text-muted-foreground">
                <span className="text-secondary font-bold shrink-0">1.</span>
                <span>{t("zoom.how1")}</span>
              </li>
              <li className="flex items-start gap-2 text-sm text-muted-foreground">
                <span className="text-secondary font-bold shrink-0">2.</span>
                <span>{t("zoom.how2")}</span>
              </li>
              <li className="flex items-start gap-2 text-sm text-muted-foreground">
                <span className="text-secondary font-bold shrink-0">3.</span>
                <span>{t("zoom.how3")}</span>
              </li>
            </ul>
            <div className="mt-4 flex items-start gap-3 p-3 rounded-xl bg-white border border-border">
              <Layers className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t("zoom.howNote")}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 학습과정 살펴보기 */}
      <section className="py-16 px-4 bg-gradient-to-r from-primary to-[#0d2240] text-white text-center">
        <div className="max-w-xl mx-auto">
          <Layers className="w-12 h-12 mx-auto mb-4 text-secondary" />
          <h2 className="text-2xl sm:text-3xl font-black mb-3">{t("zoom.finalTitle")}</h2>
          <p className="text-white/70 mb-8 text-sm sm:text-base leading-relaxed">
            {t("zoom.finalDesc")}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              asChild
              size="lg"
              className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8"
            >
              <Link to="/curriculum">
                {t("zoom.finalBtn")}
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
                {t("zoom.finalAbout")}
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}