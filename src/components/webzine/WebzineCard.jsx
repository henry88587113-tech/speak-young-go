import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Lock, Sparkles, ExternalLink, UserCheck, Eye, Headphones, BookOpenCheck } from "lucide-react";
import { parseHeyzineUrl } from "@/lib/heyzineValidator";
import { useI18n } from "@/lib/i18n";
import SampleViewerDialog from "./SampleViewerDialog";
import FullViewerDialog from "./FullViewerDialog";
import FlipbookViewer from "./FlipbookViewer";

const isValidUrl = (url) => {
  if (!url || typeof url !== "string") return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

// 접근 유형 라벨 — access_type enum과 정확히 일치 (문구는 화면 언어를 따른다)
const ACCESS_LABELS = {
  paid: { key: "webzine.accessPaid", icon: Lock, className: "bg-primary text-white" },
  free: { key: "webzine.accessFree", icon: BookOpen, className: "bg-secondary text-white" },
  sample: { key: "webzine.accessSample", icon: Sparkles, className: "bg-secondary text-white" },
  assigned: { key: "webzine.accessAssigned", icon: UserCheck, className: "bg-accent text-white" },
};

// hasListening — 이 교재에 공개된 듣기 학습 데이터가 있고 열람 권한이 있을 때만 버튼 표시
export default function WebzineCard({ webzine, hasListening = false }) {
  const { t, tCategory } = useI18n();
  const [imgError, setImgError] = useState(false);
  const [autoThumbError, setAutoThumbError] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [fullViewerOpen, setFullViewerOpen] = useState(false);
  const [flipOpen, setFlipOpen] = useState(false);

  const hasPages = Array.isArray(webzine.pages) && webzine.pages.length > 0;
  const hasSample = webzine.sample_enabled === true && isValidUrl(webzine.sample_url);
  const sampleParsed = hasSample ? parseHeyzineUrl(webzine.sample_url) : null;
  const canEmbedSample = sampleParsed !== null;
  const isFree = webzine.access_type === "free";
  const hasFullUrl = isFree && isValidUrl(webzine.full_url);
  const fullParsed = hasFullUrl ? parseHeyzineUrl(webzine.full_url) : null;
  const canEmbedFull = fullParsed !== null;
  const autoThumbnail = fullParsed?.thumbnailUrl || sampleParsed?.thumbnailUrl;
  const hasCover = webzine.cover_image_url && isValidUrl(webzine.cover_image_url) && !imgError;
  const hasAutoCover = !hasCover && autoThumbnail && !autoThumbError;
  const accessInfo = ACCESS_LABELS[webzine.access_type] || ACCESS_LABELS.paid;
  const AccessIcon = accessInfo.icon;

  const openSample = () => {
    if (hasSample) {
      window.open(webzine.sample_url, "_blank", "noopener,noreferrer");
    }
  };

  // 표지를 눌러도 책이 열린다 — 내장 교재는 플립북, Heyzine 교재는 Heyzine 뷰어
  const openFromCover = () => {
    if (hasPages) setFlipOpen(true);
    else if (canEmbedFull) setFullViewerOpen(true);
    else if (canEmbedSample) setViewerOpen(true);
  };
  const coverClickable = hasPages || canEmbedFull || canEmbedSample;

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden flex flex-col h-full shadow-sm hover:shadow-md transition-shadow">
      {/* Cover — 큰 세로형 표지, object-contain으로 원본 비율 유지, 통일 높이 */}
      <div
        role={coverClickable ? "button" : undefined}
        tabIndex={coverClickable ? 0 : undefined}
        aria-label={coverClickable ? t("webzine.coverAria") : undefined}
        onClick={coverClickable ? openFromCover : undefined}
        onKeyDown={
          coverClickable
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openFromCover();
                }
              }
            : undefined
        }
        className={`aspect-[3/4] bg-gradient-to-br from-muted to-muted/30 relative overflow-hidden flex items-center justify-center group ${
          coverClickable ? "cursor-pointer" : ""
        }`}
      >
        {hasCover ? (
          <img
            src={webzine.cover_image_url}
            alt={webzine.title || t("webzine.title")}
            className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : hasAutoCover ? (
          <img
            src={autoThumbnail}
            alt={webzine.title || t("webzine.title")}
            className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
            loading="lazy"
            onError={() => setAutoThumbError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <BookOpen className="w-16 h-16 text-muted-foreground/40" />
          </div>
        )}
        {/* 접근 유형 배지 */}
        <div className="absolute top-2 right-2">
          <Badge className={`${accessInfo.className} gap-1 shadow-sm`}>
            <AccessIcon className="w-3 h-3" />
            {t(accessInfo.key)}
          </Badge>
        </div>
        {/* 공개 샘플 배지 */}
        {hasSample && (
          <div className="absolute top-2 left-2">
            <Badge className="bg-white/90 text-secondary gap-1 shadow-sm border border-secondary/20">
              <Sparkles className="w-3 h-3" />
              {t("webzine.badgeSample")}
            </Badge>
          </div>
        )}
        {/* 표지 위 책 열기 안내 — 표지 그림을 가리지 않도록 모서리에 작은 알약으로 표시 */}
        {coverClickable && (
          <div className="pointer-events-none absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-primary/90 px-2.5 py-1 text-[10px] font-bold leading-none text-white shadow-md backdrop-blur-sm">
            <BookOpenCheck className="w-3 h-3 shrink-0" />
            <span className="whitespace-nowrap">{t("webzine.btnFlip")}</span>
          </div>
        )}
      </div>

      {/* Content — flex-1로 카드 남은 공간 채우기, 각 영역 min-h로 높이 통일 */}
      <div className="p-4 flex-1 flex flex-col gap-2">
        {/* 제목 — 최대 2줄, min-h로 1줄 제목도 2줄 높이 확보 */}
        <h3 className="font-bold text-primary text-base line-clamp-2 min-h-[3rem]">{webzine.title}</h3>

        {/* 배지 영역 — min-h로 배지 0~1개도 동일 높이, 시작 위치 통일 */}
        <div className="flex flex-wrap gap-1.5 min-h-[1.5rem]">
          {webzine.level && (
            <Badge variant="outline" className="text-xs">{webzine.level}</Badge>
          )}
          {webzine.sublevel && (
            <Badge variant="outline" className="text-xs">{webzine.sublevel}</Badge>
          )}
          {webzine.category && (
            <Badge variant="secondary" className="text-xs">{tCategory(webzine.category)}</Badge>
          )}
        </div>

        {/* 설명 — 최대 2줄, 설명 없어도 min-h로 높이 유지 */}
        <p className="text-sm text-muted-foreground line-clamp-2 min-h-[2.5rem]">
          {webzine.description || "\u00A0"}
        </p>

        {/* 조회수 표시 — 항상 렌더링, 위치 고정 */}
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Eye className="w-3.5 h-3.5" />
          <span>{t("webzine.views", { n: webzine.view_count || 0 })}</span>
        </div>

        {/* Actions — 책 넘겨보기 / Heyzine 열기 / 공개 샘플 / 유료 잠금 */}
        <div className="mt-auto pt-2 flex flex-col gap-2">
          {hasListening && (
            <Button size="sm" className="w-full rounded-xl" asChild>
              <Link to={`/webzine-listening/${webzine.id}`}>
                <Headphones className="w-3.5 h-3.5 mr-1" />
                {t("webzine.listenStudy")}
              </Link>
            </Button>
          )}
          {hasPages && (
            <Button
              size="sm"
              variant="secondary"
              className="w-full rounded-xl"
              onClick={() => setFlipOpen(true)}
            >
              <BookOpenCheck className="w-3.5 h-3.5 mr-1" />
              {t("webzine.btnFlip")}
            </Button>
          )}
          {canEmbedFull && (
            <Button
              size="sm"
              variant="secondary"
              className="w-full rounded-xl"
              onClick={() => setFullViewerOpen(true)}
            >
              <BookOpen className="w-3.5 h-3.5 mr-1" />
              {t("webzine.btnOpen")}
            </Button>
          )}
          {canEmbedSample && (
            <Button
              size="sm"
              variant="secondary"
              className="w-full rounded-xl"
              onClick={() => setViewerOpen(true)}
            >
              <BookOpen className="w-3.5 h-3.5 mr-1" />
              {t("webzine.btnSite")}
            </Button>
          )}
          <div className="flex gap-2">
            {hasSample && (
              <Button
                size="sm"
                variant="outline"
                className="flex-1 rounded-xl"
                onClick={openSample}
              >
                <ExternalLink className="w-3.5 h-3.5 mr-1" />
                {t("webzine.btnSample")}
              </Button>
            )}
            {!canEmbedFull && !hasPages && (
              <Button
                size="sm"
                variant={hasSample ? "ghost" : "outline"}
                className="flex-1 rounded-xl"
                disabled
                title={t("webzine.lockedTitle")}
              >
                <Lock className="w-3.5 h-3.5 mr-1" />
                {t("webzine.btnFullLocked")}
              </Button>
            )}
          </div>
        </div>
      </div>
      {canEmbedSample && (
        <SampleViewerDialog
          webzine={webzine}
          open={viewerOpen}
          onOpenChange={setViewerOpen}
        />
      )}
      {canEmbedFull && (
        <FullViewerDialog
          webzine={webzine}
          open={fullViewerOpen}
          onOpenChange={setFullViewerOpen}
        />
      )}
      {hasPages && (
        <FlipbookViewer webzine={webzine} open={flipOpen} onOpenChange={setFlipOpen} />
      )}
    </div>
  );
}
