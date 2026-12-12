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
import { useI18n } from "@/lib/i18n";

// 학습 단계 — 확인된 레벨 체계만 안내, 구체적 수치/기간은 기재하지 않음
const STAGES = [
  { step: "1", icon: <BookOpen className="w-6 h-6" />, key: "cpage.s1" },
  { step: "2", icon: <Sparkles className="w-6 h-6" />, key: "cpage.s2" },
  { step: "3", icon: <GraduationCap className="w-6 h-6" />, key: "cpage.s3" },
];

// 웹진 교재 — 현재 준비된 교재 명칭만 안내, 열람 기능은 미연결
const WEBZINES = [
  { name: "A1-1", descKey: "cpage.wz1.desc" },
  { name: "A1-2", descKey: "cpage.wz2.desc" },
  { nameKey: "cpage.wz3.name", descKey: "cpage.wz3.desc" },
];

// 학습 흐름 — 교재 → 게임 → 기록 → 피드백 사이클
const FLOW = [
  { icon: <BookOpen className="w-6 h-6" />, key: "cpage.f1", note: "cpage.f1.note" },
  { icon: <Gamepad2 className="w-6 h-6" />, key: "cpage.f2", cta: "cpage.f2.cta", to: "/games" },
  { icon: <BarChart2 className="w-6 h-6" />, key: "cpage.f3", cta: "cpage.f3.cta", to: "/my-report" },
];

export default function CurriculumPage() {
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
              <Layers className="w-4 h-4" />
              {t("cpage.badge")}
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black mb-4 leading-tight">
              <span className="text-secondary">{t("cpage.titleA")}</span>{t("cpage.titleB")}<br />
              {t("cpage.titleLine2")}
            </h1>
            <p className="text-base sm:text-lg text-white/70 max-w-2xl mx-auto mb-8 leading-relaxed">
              {t("cpage.desc")}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                asChild
                size="lg"
                className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8"
              >
                <Link to="/games">
                  {t("cpage.ctaStart")}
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
                  {t("cpage.ctaAbout")}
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
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("cpage.stageTitle")}</h2>
            <p className="text-muted-foreground">{t("cpage.stageDesc")}</p>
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
                      <div className="text-xs font-bold text-secondary">{t(`${stage.key}.level`)}</div>
                      <div className="text-xs text-muted-foreground">{t("cpage.stageN", { n: stage.step })}</div>
                    </div>
                  </div>
                  <h3 className="font-black text-primary text-lg mb-2">{t(`${stage.key}.title`)}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{t(`${stage.key}.desc`)}</p>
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
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("cpage.flowTitle")}</h2>
            <p className="text-muted-foreground">{t("cpage.flowDesc")}</p>
          </div>
          <div className="space-y-6">
            {FLOW.map((item, i) => (
              <motion.div
                key={item.key}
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
                      <h3 className="font-black text-primary text-lg mb-1">{t(`${item.key}.title`)}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{t(`${item.key}.desc`)}</p>
                      {item.note && (
                        <p className="text-xs text-muted-foreground/70 mt-2 italic">{t(item.note)}</p>
                      )}
                    </div>
                    {item.cta && (
                      <Button
                        asChild
                        variant="outline"
                        className="rounded-xl font-semibold shrink-0 self-start sm:self-center"
                      >
                        <Link to={item.to}>
                          {t(item.cta)}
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
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("cpage.webzineTitle")}</h2>
            <p className="text-muted-foreground">{t("cpage.webzineDesc")}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
            {WEBZINES.map((wz, i) => (
              <motion.div
                key={wz.descKey}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full text-center">
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 text-primary mb-4">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <h3 className="font-black text-primary text-lg mb-1">{wz.nameKey ? t(wz.nameKey) : wz.name}</h3>
                  <p className="text-sm text-muted-foreground">{t(wz.descKey)}</p>
                </Card>
              </motion.div>
            ))}
          </div>
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-muted/50 border border-border">
            <ClipboardList className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t("cpage.webzineNote")}
            </p>
          </div>
        </div>
      </section>

      {/* Zoom 수업과 학습매니저 안내 */}
      <section className="py-16 px-4 bg-background">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-primary mb-2">{t("cpage.zoomTitle")}</h2>
            <p className="text-muted-foreground">{t("cpage.zoomSub")}</p>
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
                <h3 className="font-black text-primary text-lg mb-2">{t("cpage.zoomClass")}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {t("cpage.zoomClassDesc")}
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
                <h3 className="font-black text-primary text-lg mb-2">{t("cpage.manager")}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {t("cpage.managerDesc")}
                </p>
              </Card>
            </motion.div>
          </div>
          <div className="mt-6 flex items-start gap-3 p-4 rounded-2xl bg-muted/50 border border-border">
            <ClipboardList className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t("cpage.note")}
            </p>
          </div>
        </div>
      </section>

      {/* 학습 시작하기 안내 */}
      <section className="py-16 px-4 bg-gradient-to-r from-primary to-[#0d2240] text-white text-center">
        <div className="max-w-xl mx-auto">
          <Sparkles className="w-12 h-12 mx-auto mb-4 text-secondary" />
          <h2 className="text-2xl sm:text-3xl font-black mb-3">{t("cpage.startTitle")}</h2>
          <p className="text-white/70 mb-8 text-sm sm:text-base leading-relaxed">
            {t("cpage.startDesc")}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              asChild
              size="lg"
              className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8"
            >
              <Link to="/games">
                {t("cpage.startBtn")}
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
                {t("cpage.recordsBtn")}
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}