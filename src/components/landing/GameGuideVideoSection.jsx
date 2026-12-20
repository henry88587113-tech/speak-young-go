import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { Play, X, Volume2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/**
 * GameGuideVideoSection — 영고 메인 '게임 사용 가이드 영상'(한국어 · 75초) + 'PLAY ON 3D 월드 바로가기'.
 *  · 버튼/썸네일을 누르면 모달에서 <video controls playsInline> 로 바로 재생한다.
 *  · 영상 파일: public/videos/younggo-game-guide-ko.mp4 (15MB 이하 최적화판, 자체 호스팅)
 *  · 문구는 i18n(gv.*) 7개 언어.
 */
const WORLD_URL = "https://henry88587113-tech.github.io/playon-3d/#/";
const VIDEO_FILE = "videos/younggo-game-guide-ko.mp4";
const POSTER_FILE = "videos/younggo-game-guide-ko-poster.jpg";

export default function GameGuideVideoSection() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const videoRef = useRef(null);
  const videoSrc = `${import.meta.env.BASE_URL}${VIDEO_FILE}`;
  const posterSrc = `${import.meta.env.BASE_URL}${POSTER_FILE}`;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      try {
        videoRef.current?.pause();
      } catch (e) {
        /* ignore */
      }
    };
  }, [open]);

  const steps = ["gv.chip1", "gv.chip2", "gv.chip3", "gv.chip4", "gv.chip5"];

  return (
    <section
      data-testid="home-guide-video-section"
      className="relative overflow-hidden bg-gradient-to-b from-white via-primary/[0.04] to-white py-12 sm:py-16"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-8 h-72 w-72 rounded-full bg-secondary/10 blur-3xl" />
        <div className="absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="overflow-hidden rounded-3xl border-2 border-secondary/30 bg-white shadow-xl shadow-primary/10"
        >
          <div className="grid gap-0 lg:grid-cols-[1.05fr_0.95fr]">
            {/* 왼쪽: 문구 + 영상 보기 버튼 */}
            <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
              <span className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-[11px] font-black tracking-wider text-white">
                {t("gv.badge")}
              </span>
              <h2 className="break-keep text-2xl font-black leading-tight text-primary sm:text-3xl">
                {t("gv.title")}
              </h2>
              <p className="mt-3 break-keep text-sm leading-relaxed text-muted-foreground sm:text-base">
                {t("gv.desc")}
              </p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {steps.map((k) => (
                  <span
                    key={k}
                    className="inline-flex items-center rounded-full border border-primary/15 bg-primary/[0.04] px-2.5 py-1 text-[11.5px] font-bold text-primary/85"
                  >
                    {t(k)}
                  </span>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  data-testid="home-guide-video-btn"
                  onClick={() => setOpen(true)}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-secondary px-6 py-3.5 text-sm font-black text-white shadow-md shadow-secondary/25 transition hover:bg-secondary/90 active:scale-[0.99]"
                >
                  {t("gv.play")}
                </button>
                <span className="inline-flex items-center gap-1 text-[12px] font-bold text-muted-foreground">
                  <Volume2 className="h-3.5 w-3.5" /> {t("gv.duration")}
                </span>
              </div>
            </div>

            {/* 오른쪽: 영상 썸네일(포스터) — 누르면 모달 재생 */}
            <div className="relative min-h-[220px] sm:min-h-[280px] lg:min-h-[340px]">
              <button
                type="button"
                data-testid="home-guide-video-thumb"
                onClick={() => setOpen(true)}
                aria-label={t("gv.play")}
                className="group absolute inset-0 block h-full w-full overflow-hidden text-left"
              >
                <img
                  src={posterSrc}
                  alt={t("gv.modalTitle")}
                  className="absolute inset-0 h-full w-full object-cover object-left"
                  loading="lazy"
                  draggable="false"
                />
                <span className="absolute inset-0 bg-primary/25 transition group-hover:bg-primary/15" />
                <span className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 shadow-2xl ring-4 ring-secondary/60 transition group-hover:scale-105">
                  <Play className="ml-1 h-9 w-9 fill-secondary text-secondary" />
                </span>
                <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-primary/90 px-4 py-1.5 text-[12px] font-black text-white shadow">
                  ▶ {t("gv.playShort")} · 75s
                </span>
              </button>
            </div>
          </div>

          {/* 바로 아래 큰 버튼: PLAY ON 3D 월드 바로가기 */}
          <div className="border-t-2 border-dashed border-primary/15 bg-gradient-to-r from-primary/[0.06] via-secondary/[0.08] to-primary/[0.06] px-5 py-5 sm:px-8">
            <p className="mb-3 text-center text-[12.5px] font-bold text-primary/75">{t("gv.worldDesc")}</p>
            <a
              href={WORLD_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="home-world-cta"
              className="mx-auto flex w-full max-w-2xl items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-[#0e5fd8] px-6 py-4 text-base font-black text-white shadow-lg shadow-primary/25 transition hover:brightness-110 active:scale-[0.99] sm:text-lg"
            >
              {t("gv.world")}
            </a>
          </div>
        </motion.div>
      </div>

      {/* 영상 모달 */}
      {open &&
        createPortal(
          <div
            data-testid="home-guide-video-modal"
            role="dialog"
            aria-modal="true"
            aria-label={t("gv.modalTitle")}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-3 sm:p-6"
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div className="w-full max-w-4xl overflow-hidden rounded-2xl bg-[#07142a] shadow-2xl ring-1 ring-white/20">
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-white">
                <p className="truncate text-[13px] font-black sm:text-sm">{t("gv.modalTitle")}</p>
                <div className="flex items-center gap-2">
                  <span className="hidden rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/80 sm:inline">
                    {t("gv.note")}
                  </span>
                  <button
                    type="button"
                    data-testid="home-guide-video-close"
                    onClick={() => setOpen(false)}
                    aria-label={t("gv.close")}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <video
                ref={videoRef}
                data-testid="home-guide-video"
                src={videoSrc}
                poster={posterSrc}
                controls
                playsInline
                preload="metadata"
                className="block aspect-video w-full bg-black"
              />
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
