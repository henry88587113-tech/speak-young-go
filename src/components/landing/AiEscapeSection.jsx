import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Bot, Check, DoorOpen, Gamepad2, MessageCircle, Mic, Sparkles, Users } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

/**
 * AiEscapeSection — 영고 메인의 'AI 영어 아바타 대화' · '영어 미로 방탈출' 소개.
 * 두 카드를 크게 배치하고 각각 바로 시작 버튼으로 연결한다. 6개국어 문구는 i18n(aie.*)을 쓴다.
 */
export default function AiEscapeSection() {
  const { t } = useI18n();

  const cards = [
    {
      key: 'tutor',
      to: '/ai-tutor',
      icon: Bot,
      image: `${import.meta.env.BASE_URL}tutor-ava-human.jpg`,
      bullets: ['aie.tutor.b1', 'aie.tutor.b2', 'aie.tutor.b3'],
      cta: 'aie.tutor.cta',
      accent: 'from-secondary/25 to-secondary/5',
      badge: 'bg-secondary/15 text-secondary',
      button: 'bg-secondary hover:bg-secondary/90 text-white',
      ring: 'ring-secondary/25',
    },
    {
      key: 'escape',
      to: '/escape',
      icon: DoorOpen,
      image: '',
      bullets: ['aie.escape.b1', 'aie.escape.b2', 'aie.escape.b3'],
      cta: 'aie.escape.cta',
      accent: 'from-accent/20 to-accent/5',
      badge: 'bg-accent/15 text-accent',
      button: 'bg-primary hover:bg-primary/90 text-white',
      ring: 'ring-accent/25',
    },
  ];

  return (
    <section className="relative overflow-hidden bg-white py-16 sm:py-24">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-secondary/10 blur-3xl" />
        <div className="absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-accent/10 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-10 max-w-3xl text-center sm:mb-14">
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[11px] font-black tracking-wider text-white">
            <Sparkles className="h-3.5 w-3.5 text-secondary" /> {t('aie.tag')}
          </span>
          <h2 className="text-3xl font-black leading-tight text-primary sm:text-4xl">{t('aie.title')}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{t('aie.desc')}</p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {cards.map((card, i) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.key}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                data-testid={`home-${card.key}-section`}
                className={`group relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br ${card.accent} p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl sm:p-6`}
              >
                <div className="flex items-start gap-4">
                  <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ${card.ring}`}>
                    <Icon className="h-6 w-6 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${card.badge}`}>
                      {card.key === 'tutor' ? <MessageCircle className="h-3 w-3" /> : <Gamepad2 className="h-3 w-3" />}
                      {card.key === 'tutor' ? t('nav.aiTutor') : t('nav.escape')}
                    </p>
                    <h3 className="mt-1 text-xl font-black text-primary sm:text-2xl">{t(`aie.${card.key}.title`)}</h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-primary/70">{t(`aie.${card.key}.desc`)}</p>
                  </div>
                </div>

                <ul className="mt-4 space-y-1.5">
                  {card.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2 text-[12.5px] font-medium text-primary/80">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" />
                      {t(b)}
                    </li>
                  ))}
                </ul>

                {card.image ? (
                  <div className="mt-4 flex items-end gap-3">
                    <div className="h-16 w-16 overflow-hidden rounded-2xl border border-white shadow-sm">
                      <img src={card.image} alt="Ava" className="h-full w-full object-cover" loading="lazy" />
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[10.5px] font-bold text-primary/60">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 shadow-sm"><Mic className="h-3 w-3 text-secondary" /> {t('aie.tutor.b1')}</span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap gap-1.5 text-[10.5px] font-bold text-primary/60">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 shadow-sm"><Users className="h-3 w-3 text-accent" /> {t('esc.mode.duel')}</span>
                    <span className="rounded-full bg-white px-2 py-0.5 shadow-sm">{t('esc.level.elementary')} · {t('esc.level.middle')} · {t('esc.level.high')} · {t('esc.level.suneung')}</span>
                  </div>
                )}

                <Link
                  to={card.to}
                  data-testid={`home-${card.key}-cta`}
                  className={`mt-5 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-[13.5px] font-black shadow-sm transition active:scale-[0.99] ${card.button}`}
                >
                  {t(card.cta)} <ArrowRight className="h-4 w-4" />
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
