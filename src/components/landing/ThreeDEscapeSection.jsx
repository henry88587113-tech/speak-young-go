import React from "react";
import { motion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/**
 * ThreeDEscapeSection — 영고 메인의 '영고학원 3D 영어 방탈출'(신규 3D 체험관) 소개 배너.
 *  · 1차 버튼: 실제 영고학원 3D 로비에서 아바타와 말로 영어 문제를 푸는 3D 방탈출로 새 탭 이동
 *  · 보조 링크: PLAY ON 3D 전체 허브로 새 탭 이동
 * 문구는 i18n(d3.*)을 쓴다.
 */
const ESCAPE_3D_URL = "https://henry88587113-tech.github.io/younggo-3d-escape/";
const HUB_URL = "https://henry88587113-tech.github.io/playon-3d/";

export default function ThreeDEscapeSection() {
  const { t } = useI18n();

  return (
    <section
      className="relative overflow-hidden bg-gradient-to-b from-white via-secondary/5 to-white py-12 sm:py-16"
      data-testid="home-3d-escape-section"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-secondary/10 blur-3xl" />
        <div className="absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-accent/10 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="grid overflow-hidden rounded-3xl border border-secondary/20 bg-white shadow-xl shadow-primary/10 lg:grid-cols-[1.02fr_0.98fr]"
        >
          {/* 왼쪽: 카피 + 버튼 */}
          <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
            <span className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[11px] font-black tracking-wider text-white">
              <Sparkles className="h-3.5 w-3.5 text-secondary" /> {t("d3.badge")}
            </span>
            <h2 className="break-keep text-2xl font-black leading-tight text-primary sm:text-3xl">
              {t("d3.title")}
            </h2>
            <p className="mt-3 break-keep text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t("d3.desc")}
            </p>

            <ul className="mt-4 space-y-1.5">
              {["d3.chip1", "d3.chip2", "d3.chip3"].map((k) => (
                <li
                  key={k}
                  className="flex items-start gap-2 text-[12.5px] font-semibold text-primary/80"
                >
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" />
                  {t(k)}
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <a
                href={ESCAPE_3D_URL}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="home-3d-escape-cta"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-[13.5px] font-black text-white shadow-sm transition hover:bg-primary/90 active:scale-[0.99]"
              >
                {t("d3.cta")}
              </a>
              <a
                href={HUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="home-3d-hub-link"
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-primary/20 bg-white px-4 py-3 text-[13px] font-black text-primary transition hover:bg-primary/5"
              >
                {t("d3.hub")}
              </a>
            </div>
          </div>

          {/* 오른쪽: 실제 영고학원 3D 로비 캡처 */}
          <div className="relative min-h-[220px] sm:min-h-[280px] lg:min-h-[340px]">
            <img
              src={`${import.meta.env.BASE_URL}3d/younggo-3d-escape-academy.jpg`}
              alt={t("d3.alt")}
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
              draggable="false"
            />
            <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-[10.5px] font-black text-white shadow">
              <span className="h-1.5 w-1.5 rounded-full bg-white" /> {t("d3.live")}
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
