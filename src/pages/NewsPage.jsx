import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ExternalLink, PlayCircle, Image as ImageIcon, Calendar, Sparkles, X, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toEmbedUrl } from "@/lib/videoEmbed";
import { useI18n } from "@/lib/i18n";

const CATEGORIES = ["전체", "수업현장", "수상", "언론보도", "학생스토리"];

function isNewNotice(news) {
  const dateStr = news.published_date || news.created_date;
  if (!dateStr) return false;
  const d = new Date(dateStr);
  const diff = (new Date() - d) / (1000 * 60 * 60 * 24);
  return diff <= 7;
}

function getFirstImage(news) {
  if (news.image_urls && news.image_urls.length > 0) return news.image_urls[0];
  return news.image_url || "";
}

function getAllImages(news) {
  const imgs = news.image_urls || [];
  if (news.image_url && !imgs.includes(news.image_url)) imgs.unshift(news.image_url);
  return imgs;
}

function getEmbedUrl(news) {
  if (news.embed_url) return news.embed_url;
  if (news.video_url) return toEmbedUrl(news.video_url);
  if (news.youtube_url) return toEmbedUrl(news.youtube_url);
  return null;
}

export default function NewsPage() {
  const { t, tCategory } = useI18n();
  const [selectedCategory, setSelectedCategory] = useState("전체");
  const [detail, setDetail] = useState(null);

  const { data: newsList = [], isLoading } = useQuery({
    queryKey: ["public-news"],
    queryFn: async () => {
      const all = await base44.entities.News.list("-published_date");
      return (all || []).filter(n => n.is_public !== false);
    },
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const filteredNews = selectedCategory === "전체"
    ? newsList
    : newsList.filter(n => n.category === selectedCategory);

  return (
    <div className="min-h-screen bg-background pt-20">
      <div className="max-w-6xl mx-auto px-4 py-8">

        {/* 헤더 */}
        <div className="text-center mb-10">
          <h1 className="text-3xl font-black text-primary mb-3">{t("news.title")}</h1>
          <p className="text-muted-foreground">{t("news.subtitle")}</p>
        </div>

        {/* 카테고리 탭 */}
        <Tabs value={selectedCategory} onValueChange={setSelectedCategory} className="mb-8">
          <TabsList className="flex flex-wrap justify-center gap-2 bg-transparent h-auto">
            {CATEGORIES.map(cat => (
              <TabsTrigger
                key={cat}
                value={cat}
                className="px-4 py-2 rounded-xl text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-white"
              >
                {cat === "전체" ? t("webzine.all") : tCategory(cat)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* 공지사항 그리드 */}
        {isLoading ? (
          <div className="text-center py-20 text-muted-foreground">{t("gc2.loadingShort")}</div>
        ) : filteredNews.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">{t("news.empty")}</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredNews.map((news, i) => {
              const firstImage = getFirstImage(news);
              const hasVideo = !!(news.video_url || news.youtube_url);
              return (
                <motion.div
                  key={news.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card
                    className="overflow-hidden hover:shadow-lg transition-shadow h-full flex flex-col cursor-pointer"
                    onClick={() => setDetail(news)}
                  >
                    {/* 썸네일 */}
                    <div className="aspect-video bg-muted relative">
                      {hasVideo ? (
                        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary/20 to-secondary/20">
                          {firstImage ? (
                            <img src={firstImage} alt={news.title_ko} className="w-full h-full object-cover" />
                          ) : (
                            <PlayCircle className="w-12 h-12 text-primary opacity-70" />
                          )}
                          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                            <PlayCircle className="w-10 h-10 text-white" />
                          </div>
                        </div>
                      ) : firstImage ? (
                        <img src={firstImage} alt={news.title_ko} className="w-full h-full object-cover" />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <ImageIcon className="w-12 h-12 text-muted-foreground opacity-50" />
                        </div>
                      )}
                      <div className="absolute top-3 left-3 px-2 py-1 bg-secondary text-white text-xs font-bold rounded">
                        {tCategory(news.category)}
                      </div>
                      {isNewNotice(news) && (
                        <div className="absolute top-3 right-3 px-2 py-1 bg-accent text-white text-xs font-bold rounded flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> NEW
                        </div>
                      )}
                    </div>

                    {/* 콘텐츠 */}
                    <div className="p-5 flex-1 flex flex-col">
                      <h3 className="font-black text-primary text-lg mb-2 line-clamp-2">{news.title_ko}</h3>
                      {news.description_ko && (
                        <p className="text-sm text-muted-foreground mb-4 line-clamp-3 flex-1">{news.description_ko}</p>
                      )}
                      <div className="flex items-center justify-between mt-auto">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Calendar className="w-3.5 h-3.5" />
                          {news.published_date?.slice(0, 10) || t("news.tbd")}
                        </div>
                        <span className="text-xs font-semibold text-primary flex items-center gap-1">
                          {t("news.more")} <ExternalLink className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* 상세 다이얼로그 */}
      <Dialog open={!!detail} onOpenChange={(v) => { if (!v) setDetail(null); }}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          {detail && <NewsDetail news={detail} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function NewsDetail({ news }) {
  const { t, tCategory } = useI18n();
  const images = getAllImages(news);
  const embedUrl = getEmbedUrl(news);
  const [imageError, setImageError] = useState(false);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-xl font-black text-primary pr-8">{news.title_ko}</DialogTitle>
      </DialogHeader>
      <div className="space-y-4 mt-4">
        {/* 카테고리 + 날짜 */}
        <div className="flex items-center gap-3 flex-wrap">
          <span className="px-3 py-1 bg-secondary text-white text-xs font-bold rounded-full">{tCategory(news.category)}</span>
          <span className="text-sm text-muted-foreground flex items-center gap-1.5">
            <Calendar className="w-4 h-4" />
            {news.published_date?.slice(0, 10) || t("news.tbd")}
          </span>
        </div>

        {/* 짧은 설명 */}
        {news.description_ko && (
          <p className="text-sm font-semibold text-foreground/80">{news.description_ko}</p>
        )}

        {/* 영상 */}
        {embedUrl ? (
          <div className="relative w-full overflow-hidden rounded-xl bg-black" style={{ paddingBottom: "56.25%" }}>
            <iframe
              src={embedUrl}
              className="absolute inset-0 w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              title={news.title_ko}
              onError={() => setImageError(true)}
            />
          </div>
        ) : null}

        {/* 이미지 갤러리 */}
        {images.length > 0 && (
          <div className={`grid gap-3 ${images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
            {images.map((url, idx) => (
              <div key={idx} className="rounded-xl overflow-hidden border border-border">
                <img src={url} alt="" className="w-full h-auto object-cover" />
              </div>
            ))}
          </div>
        )}

        {/* 상세 내용 */}
        {news.content_ko && (
          <div className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{news.content_ko}</div>
        )}

        {/* 영상 재생 불가 안내 */}
        {imageError && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-muted text-sm text-muted-foreground">
            <AlertCircle className="w-4 h-4" />
            {t("news.videoError")}
          </div>
        )}
      </div>
    </>
  );
}