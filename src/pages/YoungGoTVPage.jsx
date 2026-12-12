import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Tv, AlertCircle } from "lucide-react";
import TVVideoCard from "@/components/tv/TVVideoCard";

export default function YoungGoTVPage() {
  // 공개 영상만 조회 (RLS가 is_public=true만 반환, 클라이언트에서도 이중 필터)
  const { data: allVideos = [], isLoading, isError } = useQuery({
    queryKey: ["younggo-tv-public"],
    queryFn: () => base44.entities.PromoVideo.list("-created_date", 50),
    staleTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });

  const publicVideos = (allVideos || []).filter((v) => v.is_public !== false);

  return (
    <div className="min-h-screen bg-background pt-20 sm:pt-24 pb-16">
      {/* 헤더 */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-primary flex items-center justify-center">
            <Tv className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-primary">영고클릭 TV</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              영고클릭의 다양한 영상을 만나보세요
            </p>
          </div>
        </div>
      </div>

      {/* 영상 목록 */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        {isLoading ? (
          // 로딩 스켈레톤
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {[...Array(3)].map((_, i) => (
              <div
                key={i}
                className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm"
              >
                <div
                  className="bg-muted/40 animate-pulse"
                  style={{ aspectRatio: "16 / 9" }}
                />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-muted/40 rounded animate-pulse" />
                  <div className="h-3 bg-muted/40 rounded w-2/3 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          // 에러 상태
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <AlertCircle className="w-10 h-10 text-muted-foreground mb-3" />
            <p className="text-base font-semibold text-foreground/70">
              영상을 불러오지 못했습니다
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              잠시 후 페이지를 새로고침 해주세요
            </p>
          </div>
        ) : publicVideos.length === 0 ? (
          // 빈 상태
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mb-4">
              <Tv className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="text-base font-semibold text-foreground/70">
              등록된 영상이 아직 없습니다
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              곧 영고클릭의 다양한 영상이 추가될 예정입니다
            </p>
          </div>
        ) : (
          // 영상 그리드
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {publicVideos.map((video) => (
              <TVVideoCard key={video.id} video={video} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}