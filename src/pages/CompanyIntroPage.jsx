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
  TrendingUp,
} from "lucide-react";
import { motion } from "framer-motion";
import { useI18n } from "@/lib/i18n";

// 영고가 추구하는 영어 학습 방향
const DIRECTION = [
  { icon: <Gamepad2 className="w-6 h-6" />, key: "company.d1" },
  { icon: <MessageCircle className="w-6 h-6" />, key: "company.d2" },
  { icon: <Target className="w-6 h-6" />, key: "company.d3" },
];

// 웹진 교재와 게임을 연결하는 학습 방식
const WEBZINE_GAME = [
  { icon: <BookOpen className="w-6 h-6" />, key: "company.w1" },
  { icon: <Gamepad2 className="w-6 h-6" />, key: "company.w2" },
  { icon: <Layers className="w-6 h-6" />, key: "company.w3" },
];

// 실시간 Zoom 수업과 학습매니저 관리 역할
const ZOOM_MANAGER = [
  { icon: <Video className="w-6 h-6" />, key: "company.z1" },
  { icon: <Users className="w-6 h-6" />, key: "company.z2" },
];

// 학생의 학습 과정과 성장을 기록하는 교육 방향
const GROWTH = [
  { icon: <Layers className="w-6 h-6" />, key: "company.g1" },
  { icon: <BarChart2 className="w-6 h-6" />, key: "company.g2" },
  { icon: <TrendingUp className="w-6 h-6" />, key: "company.g3" },
];

export default function CompanyIntroPage() {
  const { t, tCategory } = useI18n();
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
              {t("company.badge")}
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black mb-4 leading-tight">
              {t("company.heroTitle1")}<br />
              <span className="text-secondary">{t("company.heroTitle2")}</span>
            </h1>
            <p className="text-base sm:text-lg text-white/70 max-w-2xl mx-auto mb-8 leading-relaxed">
              {t("company.heroDesc")}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                asChild
                size="lg"
                className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8"
              >
                <Link to="/curriculum">
                  {t("company.ctaCurriculum")}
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
                  {t("company.ctaZoom")}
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
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("company.brandTitle")}</h2>
            <p className="text-muted-foreground">{t("company.brandSub")}</p>
          </div>
          <Card className="p-8 rounded-2xl text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 text-primary mb-6">
              <Globe className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-primary mb-3">{t("company.brandName")}</h3>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl mx-auto">
              {t("company.brandDesc")}
            </p>
          </Card>
        </div>
      </section>

      {/* 영고가 추구하는 영어 학습 방향 */}
      <section className="py-16 px-4 bg-background">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("company.dirTitle")}</h2>
            <p className="text-muted-foreground">{t("company.dirSub")}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {DIRECTION.map((item, i) => (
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

      {/* 웹진 교재와 게임을 연결하는 학습 방식 */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("company.wgTitle")}</h2>
            <p className="text-muted-foreground">{t("company.wgSub")}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {WEBZINE_GAME.map((item, i) => (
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
          <div className="mt-6 flex items-start gap-3 p-4 rounded-2xl bg-muted/50 border border-border">
            <BookOpen className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t("company.wgNote")}
            </p>
          </div>
        </div>
      </section>

      {/* 실시간 Zoom 수업과 학습매니저 관리 */}
      <section className="py-16 px-4 bg-background">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("company.zmTitle")}</h2>
            <p className="text-muted-foreground">{t("company.zmSub")}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {ZOOM_MANAGER.map((item, i) => (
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
          <div className="mt-6">
            <Button
              asChild
              variant="outline"
              className="rounded-2xl font-bold"
            >
              <Link to="/zoom-guide">
                {t("company.zmCta")}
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
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("company.grTitle")}</h2>
            <p className="text-muted-foreground">{t("company.grSub")}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {GROWTH.map((item, i) => (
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

      {/* 회사 정보 안내 (확인 필요 항목) */}
      <section className="py-12 px-4 bg-muted/30">
        <div className="max-w-3xl mx-auto">
          <Card className="p-6 rounded-2xl border border-border">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-primary text-sm mb-2">{t("company.infoTitle")}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed mb-3">
                  {t("company.infoDesc")}
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t("company.infoNote")}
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
          <h2 className="text-2xl sm:text-3xl font-black mb-3">{t("company.ctaTitle")}</h2>
          <p className="text-white/70 mb-8 text-sm sm:text-base leading-relaxed">
            {t("company.ctaDesc")}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              asChild
              size="lg"
              className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8"
            >
              <Link to="/curriculum">
                {t("company.ctaCurriculumBtn")}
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