import React, { useState } from "react";
import { Play, AlertCircle, Youtube } from "lucide-react";
import { parseYouTubeUrl } from "@/lib/youtubeValidator";

/**
 * 영고클릭 TV 영상 카드.
 * 썸네일을 먼저 표시하고 클릭 시 YouTube iframe을 로드 (자동재생 OFF).
 * @param {{ video: { title?: string, description?: string, video_url?: string, embed_url?: string } }} props
 */
export default function TVVideoCard({ video }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [thumbError, setThumbError] = useState(false);

  // video_url 우선, 없으면 embed_url에서 파싱
  const parsed = parseYouTubeUrl(video.video_url) || parseYouTubeUrl(video.embed_url);

  // YouTube 오류 153 방지: origin 파라미터 추가 (실제 페이지 origin과 일치해야 함)
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const embedSrc = origin
    ? `${parsed?.embedUrl}?origin=${encodeURIComponent(origin)}&rel=0`
    : parsed?.embedUrl;

  // 유효하지 않은 URL 처리
  if (!parsed) {
    return (
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
        <div
          className="flex items-center justify-center bg-muted/30"
          style={{ aspectRatio: "16 / 9" }}
        >
          <div className="text-center px-4">
            <AlertCircle className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm font-semibold text-muted-foreground">
              지원하지 않는 영상 주소입니다
            </p>
          </div>
        </div>
        {(video.title || video.description) && (
          <div className="p-4">
            {video.title && (
              <h3 className="font-bold text-foreground mb-1 line-clamp-1">{video.title}</h3>
            )}
            {video.description && (
              <p className="text-sm text-muted-foreground line-clamp-2">{video.description}</p>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm hover:shadow-md transition-shadow">
      <div className="relative" style={{ aspectRatio: "16 / 9" }}>
        {isPlaying ? (
          <iframe
            src={embedSrc}
            title={video.title || "영고클릭 TV 영상"}
            className="w-full h-full"
            frameBorder="0"
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button
            type="button"
            onClick={() => setIsPlaying(true)}
            className="group relative w-full h-full block bg-black"
            aria-label={`${video.title || "영상"} 재생`}
          >
            {/* 썸네일 */}
            {!thumbError ? (
              <img
                src={parsed.thumbnailUrl}
                alt={video.title || "영고클릭 TV 영상"}
                className="w-full h-full object-cover"
                loading="lazy"
                onError={() => setThumbError(true)}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
                <Youtube className="w-12 h-12 text-primary/40" />
              </div>
            )}
            {/* 재생 버튼 오버레이 */}
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition-colors">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-secondary flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                <Play className="w-6 h-6 sm:w-7 sm:h-7 text-white ml-1" fill="white" />
              </div>
            </div>
          </button>
        )}
      </div>
      {(video.title || video.description) && (
        <div className="p-4">
          {video.title && (
            <h3 className="font-bold text-foreground mb-1 line-clamp-1">{video.title}</h3>
          )}
          {video.description && (
            <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
              {video.description}
            </p>
          )}
        </div>
      )}
    </div>
  );
}