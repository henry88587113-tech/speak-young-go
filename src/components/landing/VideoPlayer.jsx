import React, { useState, useEffect, useRef } from "react";
import { AlertCircle, ExternalLink } from "lucide-react";
import { toEmbedUrl } from "@/lib/videoEmbed";

// YouTube IFrame Player API 로드 (전역 1회만)
let ytApiPromise = null;
function loadYouTubeAPI() {
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
    if (window.YT && window.YT.Player) {
      resolve();
      return;
    }
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prev) prev();
      resolve();
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  });
  return ytApiPromise;
}

// YouTube 오류 코드별 안내 메시지
const YT_ERROR_MESSAGES = {
  2: "영상 주소가 올바르지 않습니다.",
  5: "영상 재생 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
  100: "영상을 찾을 수 없거나 비공개 처리되었습니다.",
  101: "이 영상은 유튜브에서 외부 사이트 재생을 허용하지 않습니다.",
  150: "이 영상은 유튜브에서 외부 사이트 재생을 허용하지 않습니다.",
};

// YouTube 영상 ID 추출 (watch?v=, youtu.be/, embed/, shorts/ 모두 지원)
function extractYouTubeId(url) {
  if (!url) return null;
  const m = String(url).match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([\w-]{11})/
  );
  return m ? m[1] : null;
}

// 관리자 미리보기와 메인 페이지에서 공통으로 사용하는 영상 재생 컴포넌트
// YouTube IFrame Player API로 오류 코드(101/150/153 등)를 정확히 감지
export default function VideoPlayer({ videoUrl, embedUrl, title, compact }) {
  const [loadError, setLoadError] = useState(false);
  const [errorCode, setErrorCode] = useState(null);
  const containerRef = useRef(null);
  const playerRef = useRef(null);

  const rawEmbed = toEmbedUrl(embedUrl) || toEmbedUrl(videoUrl);
  const ytId = extractYouTubeId(embedUrl || videoUrl);
  const isYouTube = !!ytId;

  // YouTube IFrame Player API로 플레이어 생성 및 오류 감지
  useEffect(() => {
    if (!isYouTube || !ytId || !containerRef.current) return;

    let cancelled = false;
    setLoadError(false);
    setErrorCode(null);

    loadYouTubeAPI().then(() => {
      if (cancelled || !containerRef.current) return;

      // 기존 플레이어 정리
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch (e) {
          /* ignore */
        }
        playerRef.current = null;
      }

      // API가 div를 iframe으로 교체하므로 빈 div 생성
      const div = document.createElement("div");
      containerRef.current.innerHTML = "";
      containerRef.current.appendChild(div);

      playerRef.current = new window.YT.Player(div, {
        videoId: ytId,
        playerVars: { rel: 0 },
        events: {
          onError: (e) => {
            setErrorCode(e.data);
            setLoadError(true);
          },
        },
      });
    });

    return () => {
      cancelled = true;
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch (e) {
          /* ignore */
        }
        playerRef.current = null;
      }
    };
  }, [ytId, isYouTube]);

  // 영상 주소가 올바르지 않거나 임베드 불가능한 경우 안내 표시
  if (!rawEmbed) {
    return (
      <div
        className={`w-full rounded-2xl border-2 border-dashed border-border bg-muted/30 flex items-center justify-center p-6 ${compact ? "" : "p-8"}`}
        style={{ aspectRatio: "16 / 9" }}
      >
        <div className="text-center">
          <AlertCircle className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
          <p className="text-sm font-semibold text-foreground/70">
            이 영상은 유튜브에서 외부 사이트 재생을 허용하지 않았거나 영상 주소가 올바르지 않습니다.
          </p>
          {videoUrl && (
            <a
              href={videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 mt-3 text-xs font-semibold text-primary hover:underline"
            >
              <ExternalLink className="w-3 h-3" /> 유튜브에서 보기
            </a>
          )}
        </div>
      </div>
    );
  }

  // 재생 실패 시 오류 코드별 안내 메시지 (YouTube IFrame API onError로 감지)
  if (loadError) {
    const errorMsg =
      YT_ERROR_MESSAGES[errorCode] ||
      "영상을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
    return (
      <div
        className="w-full rounded-2xl overflow-hidden border border-border bg-black flex items-center justify-center p-6"
        style={{ aspectRatio: "16 / 9" }}
      >
        <div className="text-center">
          <AlertCircle className="w-8 h-8 mx-auto mb-2 text-white/60" />
          <p className="text-sm text-white/80">{errorMsg}</p>
          {videoUrl && (
            <a
              href={videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 mt-3 text-xs font-semibold text-white/90 hover:underline"
            >
              <ExternalLink className="w-3 h-3" /> 유튜브에서 보기
            </a>
          )}
        </div>
      </div>
    );
  }

  // YouTube: IFrame Player API 사용 (origin은 API가 자동 설정)
  if (isYouTube) {
    return (
      <div
        className="relative w-full rounded-2xl overflow-hidden shadow-xl border border-border bg-black"
        style={{ aspectRatio: "16 / 9" }}
      >
        <div
          ref={containerRef}
          className="absolute inset-0 w-full h-full [&>iframe]:absolute [&>iframe]:inset-0 [&>iframe]:w-full [&>iframe]:h-full"
        />
      </div>
    );
  }

  // Vimeo 등 기타 영상: 기존 iframe 방식 유지
  const finalUrl = toEmbedUrl(embedUrl) || toEmbedUrl(videoUrl);
  return (
    <div
      className="relative w-full rounded-2xl overflow-hidden shadow-xl border border-border bg-black"
      style={{ aspectRatio: "16 / 9" }}
    >
      <iframe
        src={finalUrl}
        title={title || "영상"}
        className="absolute inset-0 w-full h-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  );
}