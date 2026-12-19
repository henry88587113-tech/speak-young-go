import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, RotateCcw, AlertCircle, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { resolveWebzineCover } from "@/lib/textbookCover";
import TextbookTypeCompare from "./TextbookTypeCompare";
import { useI18n } from "@/lib/i18n";

const FALLBACK_GRADIENTS = [
  "from-sky-200 via-sky-300 to-blue-400",
  "from-teal-200 via-teal-300 to-emerald-400",
  "from-lime-200 via-green-300 to-green-400",
  "from-amber-200 via-amber-300 to-orange-400",
  "from-rose-200 via-rose-300 to-pink-400",
  "from-violet-200 via-violet-300 to-purple-400",
];

export default function CurriculumSection() {
  const { t, tk } = useI18n();
  const [webzines, setWebzines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [imgErrors, setImgErrors] = useState({});

  const loadWebzines = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await base44.entities.Webzine.list("sort_order", 100);
      // 게시된 교재만 표시 — RLS가 학생에게 자동 필터, 클라이언트 이중 차단(is_deleted!==true)
      const published = data.filter(
        (w) => w.is_published === true && w.is_deleted !== true
      );
      // sort_order 오름차순, 최대 6권
      setWebzines(published.slice(0, 6));
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWebzines();
  }, []);

  return (
    <section className="py-20 bg-gradient-to-b from-white to-sky-50/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 헤더 */}
        <div className="text-center mb-12">
          <span className="inline-block text-xs font-bold tracking-widest text-secondary bg-secondary/10 px-3 py-1 rounded-full mb-3">
            {t("cur.tag")}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-3">
            {t("cur.title")}
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg max-w-2xl mx-auto">
            {t("cur.desc")}
          </p>
        </div>

        {/* 학습 유형 구분 — 일반 영어 교재 / 듣고 따라 말하기 교재 */}
        <TextbookTypeCompare />

        {/* 콘텐츠 */}
        {loading ? (
          <div className="flex gap-4 lg:gap-5 overflow-hidden pb-4 lg:grid lg:grid-cols-6 lg:overflow-visible">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="shrink-0 w-44 sm:w-52 lg:w-full">
                <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
                  <div className="aspect-[3/4] bg-muted animate-pulse" />
                  <div className="p-4 space-y-2">
                    <div className="h-4 bg-muted rounded animate-pulse" />
                    <div className="h-3 bg-muted rounded animate-pulse w-2/3" />
                    <div className="h-3 bg-muted rounded animate-pulse" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <AlertCircle className="w-10 h-10 text-red-400 mb-3" />
            <p className="text-base font-semibold text-primary mb-1">{t("webzine.loadFailTitle")}</p>
            <p className="text-sm text-muted-foreground mb-4">{t("webzine.loadFailBody")}</p>
            <button
              onClick={loadWebzines}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary/90 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              {t("webzine.retry")}
            </button>
          </div>
        ) : webzines.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <BookOpen className="w-12 h-12 text-muted-foreground/40 mb-3" />
            <p className="text-base font-semibold text-primary mb-1">{t("cur.empty")}</p>
            <p className="text-sm text-muted-foreground">{t("cur.emptyBody")}</p>
          </div>
        ) : (
          <div className="flex gap-4 lg:gap-5 overflow-x-auto pb-4 lg:grid lg:grid-cols-6 lg:overflow-visible scroll-smooth snap-x snap-mandatory lg:snap-none">
            {webzines.map((wz, i) => {
              // 웹교재실(WebzineCard)과 동일한 표지 우선순위:
              // 1. cover_image_url (직접 등록 표지)
              // 2. Heyzine full_url/sample_url에서 자동 추출한 CDN 썸네일
              // 3. 파스텔 그라데이션 대체 (둘 다 없거나 로딩 실패 시)
              const coverSrc = resolveWebzineCover(wz);
              const hasCover = !!coverSrc && !imgErrors[wz.id];
              const gradient = FALLBACK_GRADIENTS[i % FALLBACK_GRADIENTS.length];
              const levelLabel = [wz.level, wz.sublevel].filter(Boolean).join(" · ");
              const coverClass = hasCover
                ? "relative aspect-[3/4] overflow-hidden bg-muted"
                : "relative aspect-[3/4] overflow-hidden bg-gradient-to-br " + gradient + " flex flex-col items-center justify-center p-4";
              return (
                <motion.div
                  key={wz.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                  className="snap-start shrink-0 w-44 sm:w-52 lg:w-auto"
                >
                  <Link
                    to="/webzine"
                    className="group block h-full bg-white rounded-2xl border border-border shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden hover:-translate-y-1"
                  >
                    {/* 표지 영역 — 실제 표지/Heyzine 자동 썸네일, 둘 다 없으면 파스텔 그라데이션 대체 */}
                    <div className={coverClass}>
                      {hasCover ? (
                        <img
                          src={coverSrc}
                          alt={tk(wz.title) || t("cur.coverAlt")}
                          className="w-full h-full object-contain"
                          loading="lazy"
                          onError={() => setImgErrors((prev) => ({ ...prev, [wz.id]: true }))}
                        />
                      ) : (
                        <div className="text-center">
                          <p className="text-xs font-semibold text-white/70 mb-1 tracking-wide">YOUNGGO</p>
                          <p className="text-lg font-black text-white drop-shadow-sm leading-tight">
                            {tk(wz.title) || t("cur.coverFallback")}
                          </p>
                        </div>
                      )}
                      {levelLabel && (
                        <span className="absolute top-3 left-3 text-xs font-bold text-white bg-black/25 backdrop-blur-sm px-2.5 py-1 rounded-full">
                          {levelLabel}
                        </span>
                      )}
                    </div>

                    {/* 카드 본문 */}
                    <div className="p-4 flex flex-col gap-2">
                      <span className="inline-flex w-fit items-center text-[11px] font-bold text-secondary bg-secondary/10 px-2 py-0.5 rounded-full">
                        {t("cur.badge")}
                      </span>
                      <h3 className="font-bold text-primary text-sm leading-snug line-clamp-2 min-h-[2.5rem]">
                        {tk(wz.title)}
                      </h3>
                      <p className="text-xs text-muted-foreground line-clamp-2 min-h-[2rem]">
                        {tk(wz.description) || "\u00A0"}
                      </p>
                      <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-secondary group-hover:gap-2 transition-all">
                        {t("cur.view")} <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* 전체 교재 보기 버튼 */}
        <div className="text-center mt-10">
          <Link
            to="/webzine"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary/90 transition-colors shadow-sm"
          >
            {t("cur.all")} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}