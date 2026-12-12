import React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Gamepad2, BookOpen, Users, Award, ArrowRight, CheckCircle, Globe, Target } from "lucide-react";
import { motion } from "framer-motion";
import { useI18n } from "@/lib/i18n";

const FEATURES = [
  { icon: <Gamepad2 className="w-6 h-6" />, key: "about.f1" },
  { icon: <BookOpen className="w-6 h-6" />, key: "about.f2" },
  { icon: <Award className="w-6 h-6" />, key: "about.f3" },
  { icon: <Users className="w-6 h-6" />, key: "about.f4" },
  { icon: <Target className="w-6 h-6" />, key: "about.f5", link: "https://malmoonclick.com" },
  { icon: <CheckCircle className="w-6 h-6" />, key: "about.f6" },
];

const CURRICULUM = [
  { key: "about.c1" },
  { key: "about.c2" },
  { key: "about.c3" },
];

const PLANS = [
  { key: "about.p1", price: "₩0", features: ["f1", "f2", "f3"], highlighted: false },
  { key: "about.p2", price: "₩49,000", features: ["f1", "f2", "f3", "f4"], highlighted: true },
  { key: "about.p3", price: "₩29,000", features: ["f1", "f2", "f3", "f4"], highlighted: false },
];

export default function AboutPage() {
  const { t } = useI18n();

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
              <span className="text-secondary">YoungGoClick</span>{t("about.heroTitleA")}<br />
              {t("about.heroTitleB")}
            </h1>
            <p className="text-lg text-white/70 max-w-2xl mx-auto mb-10 leading-relaxed">
              {t("about.heroDesc1")}<br />
              {t("about.heroDesc2")}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button asChild size="lg" className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8">
                <Link to="/level-test">
                  {t("about.ctaLevel")}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="bg-white/10 border-white/30 text-white hover:bg-white/20 rounded-2xl font-bold px-8">
                <Link to="/games">
                  {t("about.ctaGames")}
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
            <h2 className="text-2xl font-black text-primary mb-2">{t("about.featuresTitle")}</h2>
            <p className="text-muted-foreground">{t("about.featuresDesc")}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((feature, i) => (
              <motion.div
                key={feature.key}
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
                      <h3 className="font-black text-primary text-lg mb-2">{t(`${feature.key}.title`)}</h3>
                      <p className="text-sm text-muted-foreground mb-3">{t(`${feature.key}.desc`)}</p>
                      <div className="text-xs font-bold text-secondary group-hover:text-secondary/80 transition-colors">
                        {t("about.f5.link")}
                      </div>
                    </Card>
                  </a>
                ) : (
                  <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow text-center h-full">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary mb-4">
                      {feature.icon}
                    </div>
                    <h3 className="font-black text-primary text-lg mb-2">{t(`${feature.key}.title`)}</h3>
                    <p className="text-sm text-muted-foreground">{t(`${feature.key}.desc`)}</p>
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
            <h2 className="text-2xl font-black text-primary mb-2">{t("about.curTitle")}</h2>
            <p className="text-muted-foreground">{t("about.curDesc")}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {CURRICULUM.map((item, i) => (
              <motion.div
                key={item.key}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow h-full">
                  <div className="text-xs font-bold text-secondary mb-2">{t(`${item.key}.level`)}</div>
                  <h3 className="font-black text-primary text-lg mb-3">{t(`${item.key}.target`)}</h3>
                  <p className="text-sm text-muted-foreground">{t(`${item.key}.content`)}</p>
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
            <h2 className="text-2xl font-black text-primary mb-2">{t("about.planTitle")}</h2>
            <p className="text-muted-foreground">{t("about.planDesc")}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {PLANS.map((plan, i) => (
              <motion.div
                key={plan.key}
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className={`p-6 rounded-2xl h-full ${plan.highlighted ? "border-2 border-secondary shadow-lg" : ""}`}>
                  {plan.highlighted && (
                    <div className="inline-block px-3 py-1 bg-secondary text-white text-xs font-bold rounded-full mb-3">
                      {t("about.popular")}
                    </div>
                  )}
                  <h3 className="font-black text-primary text-xl mb-2">{t(`${plan.key}.name`)}</h3>
                  <div className="mb-4">
                    <span className="text-3xl font-black text-primary">{plan.price}</span>
                    <span className="text-sm text-muted-foreground"> / {t(`${plan.key}.period`)}</span>
                  </div>
                  <ul className="space-y-2 mb-6">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-sm">
                        <CheckCircle className="w-4 h-4 text-secondary mt-0.5 shrink-0" />
                        <span className="text-muted-foreground">{t(`${plan.key}.${feature}`)}</span>
                      </li>
                    ))}
                  </ul>
                  <Button className={`w-full rounded-xl font-bold ${plan.highlighted ? "bg-secondary hover:bg-secondary/90" : ""}`}>
                    {plan.highlighted ? t("about.startNow") : t("about.select")}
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
          <h2 className="text-2xl font-black mb-3">{t("about.ctaTitle")}</h2>
          <p className="text-white/70 mb-8 text-sm leading-relaxed">
            {t("about.ctaDesc1")}<br />
            {t("about.ctaDesc2")}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button asChild size="lg" className="bg-secondary hover:bg-secondary/90 text-white rounded-2xl font-bold px-8">
              <Link to="/level-test">
                {t("about.ctaLevel")}
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="bg-white/10 border-white/30 text-white hover:bg-white/20 rounded-2xl font-bold px-8">
              <Link to="/login">
                {t("about.signup")}
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}