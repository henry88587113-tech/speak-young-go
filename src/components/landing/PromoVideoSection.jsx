import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Play, AlertCircle, CheckCircle2 } from "lucide-react";
import VideoPlayer from "@/components/landing/VideoPlayer";
import { useI18n } from "@/lib/i18n";

const POINTS = ["promo.p1", "promo.p2", "promo.p3", "promo.p4"];

export default function PromoVideoSection() {
  const { t } = useI18n();
  const { data: allVideos = [], isError } = useQuery({
    queryKey: ["promo-videos-public"],
    queryFn: () => base44.entities.PromoVideo.list("-created_date", 50),
    staleTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });

  const publicVideos = (allVideos || []).filter(v => v.is_public !== false);

  if (publicVideos.length === 0) return null;

  const video = publicVideos[0];

  return (
    <section id="promo-video" className="py-20 sm:py-24 bg-white scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14 max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-bold mb-4">
            <Play className="w-4 h-4" /> {t("promo.badge")}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-primary mb-4">{t("promo.title")}</h2>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            {t("promo.desc")}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          {/* 왼쪽: 영상 */}
          <div>
            {video.title && (
              <h3 className="text-xl font-bold text-primary mb-3">{video.title}</h3>
            )}
            {isError ? (
              <div
                className="w-full rounded-2xl border-2 border-dashed border-border bg-muted/30 flex items-center justify-center p-8"
                style={{ aspectRatio: "16 / 9" }}
              >
                <div className="text-center">
                  <AlertCircle className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm font-semibold text-foreground/70">
                    {t("promo.fail")}
                  </p>
                </div>
              </div>
            ) : (
              <VideoPlayer
                videoUrl={video.video_url}
                embedUrl={video.embed_url}
                title={video.title || t("promo.videoFallback")}
              />
            )}
            {video.description && (
              <p className="text-muted-foreground text-sm mt-4 leading-relaxed">{video.description}</p>
            )}
          </div>

          {/* 오른쪽: 설명 */}
          <div className="lg:pl-4">
            <h3 className="text-2xl font-black text-primary mb-4">
              {t("promo.sideTitle")}
            </h3>
            <p className="text-muted-foreground leading-relaxed mb-6">
              {t("promo.sideDesc")}
            </p>

            <ul className="space-y-3">
              {POINTS.map((p, i) => (
                <li key={i} className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-secondary flex-shrink-0 mt-0.5" />
                  <span className="text-sm text-foreground/80 font-medium leading-relaxed">{t(p)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}