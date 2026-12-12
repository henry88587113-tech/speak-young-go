import React, { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Users, Star, Award, Trophy, Globe, Calendar, PlayCircle, Image as ImageIcon, ExternalLink, Heart, MessageSquare, Eye, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "@/lib/i18n";

const STATS = [
  { value: "3,500+", key: "kc.s1", icon: Users, color: "text-secondary" },
  { value: "98%", key: "kc.s2", icon: Star, color: "text-accent" },
  { value: "7", key: "kc.s3", icon: Award, color: "text-primary" },
  { value: "🏅", key: "kc.s4", icon: Trophy, color: "text-purple-600" },
];

const VALUES = [
  { key: "kc.v1" },
  { key: "kc.v2" },
  { key: "kc.v3" },
];

const TIMELINE = [
  { year: "2001", key: "kc.t1", icon: "🏫" },
  { year: "2018", key: "kc.t2", icon: "🏆", highlight: true },
  { year: "2021", key: "kc.t3", icon: "🌐" },
  { year: "2022", key: "kc.t4", icon: "💻" },
  { year: "2024", key: "kc.t5", icon: "📋" },
  { year: "2026", key: "kc.t6", icon: "🚀", highlight: true },
];

const COUNTRIES = [
  "필리핀", "미얀마", "이집트", "인도네시아",
  "스리랑카", "나이지리아", "인도", "파키스탄"
];

const NEWS_CATEGORIES = ["전체", "수업현장", "수상", "언론보도", "학생스토리"];
const MEDIA_CATEGORIES = ["전체", "온라인수업", "메타버스한국어", "메타버스영어", "국제교류", "수상언론", "학생성장", "영상"];

export default function KoreanClickStory() {
  const { t, tCategory } = useI18n();
  const [activeTab, setActiveTab] = useState("story");
  const [selectedNewsCategory, setSelectedNewsCategory] = useState("전체");
  const [selectedMediaCategory, setSelectedMediaCategory] = useState("전체");
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [user, setUser] = useState(null);
  const queryClient = useQueryClient();

  React.useEffect(() => {
    base44.auth.isAuthenticated().then(async (authed) => {
      if (authed) {
        const me = await base44.auth.me();
        setUser(me);
      }
    });
  }, []);

  const { data: newsList = [] } = useQuery({
    queryKey: ["public-news"],
    queryFn: async () => {
      const all = await base44.entities.News.filter({ is_public: true }, "-published_date");
      return all;
    },
  });

  const { data: mediaList = [] } = useQuery({
    queryKey: ["public-media"],
    queryFn: async () => {
      const all = await base44.entities.Media.filter({ is_public: true }, "-created_date");
      return all;
    },
  });

  const { data: commentsList = [] } = useQuery({
    queryKey: ["media-comments"],
    queryFn: async () => {
      if (!selectedMedia) return [];
      const all = await base44.entities.MediaComment.filter({ media_id: selectedMedia.id, is_deleted: false }, "-created_date");
      return all;
    },
    enabled: !!selectedMedia,
  });

  const filteredNews = selectedNewsCategory === "전체"
    ? newsList
    : newsList.filter(n => n.category === selectedNewsCategory);

  const filteredMedia = selectedMediaCategory === "전체"
    ? mediaList
    : mediaList.filter(m => m.category === selectedMediaCategory);

  const viewCountMutation = useMutation({
    mutationFn: async (mediaId) => {
      const res = await base44.functions.invoke("incrementViewCount", { mediaId });
      return res.data;
    },
  });

  const toggleLikeMutation = useMutation({
    mutationFn: async (mediaId) => {
      const res = await base44.functions.invoke("toggleLike", { mediaId });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["public-media"] });
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: async ({ mediaId, content }) => {
      const res = await base44.functions.invoke("addComment", { mediaId, content });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["media-comments"] });
      setCommentText("");
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: async (commentId) => {
      const res = await base44.functions.invoke("deleteComment", { commentId });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["media-comments"] });
    },
  });

  const handleMediaClick = (media) => {
    setSelectedMedia(media);
    viewCountMutation.mutate(media.id);
  };

  const handleLike = (e, mediaId) => {
    e.stopPropagation();
    toggleLikeMutation.mutate(mediaId);
  };

  const handleAddComment = () => {
    if (!user) {
      alert(t("kc.loginToComment"));
      return;
    }
    if (commentText.trim()) {
      addCommentMutation.mutate({ mediaId: selectedMedia.id, content: commentText });
    }
  };

  const handleDeleteComment = (commentId) => {
    if (confirm(t("kc.deleteComment"))) {
      deleteCommentMutation.mutate(commentId);
    }
  };

  return (
    <div className="min-h-screen bg-background pt-16">
      
      {/* 탭 네비게이션 및 콘텐츠 */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="bg-white border-b border-border sticky top-16 z-40">
          <div className="max-w-6xl mx-auto px-4">
            <TabsList className="flex justify-start gap-2 bg-transparent h-auto py-3">
              <TabsTrigger value="story" className="px-6 py-2 rounded-xl text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-white">
                {t("kc.tabStory")}
              </TabsTrigger>
              <TabsTrigger value="news" className="px-6 py-2 rounded-xl text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-white">
                {t("kc.tabNews")}
              </TabsTrigger>
              <TabsTrigger value="media" className="px-6 py-2 rounded-xl text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-white">
                {t("kc.tabMedia")}
              </TabsTrigger>
            </TabsList>
          </div>
        </div>

        {/* 탭 1: 우리 이야기 */}
        <TabsContent value="story" className="mt-0">
        {/* 히어로 */}
        <section className="bg-gradient-to-br from-primary via-[#162d50] to-[#0d2240] text-white py-20 px-4">
          <div className="max-w-4xl mx-auto text-center">
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 text-sm font-semibold mb-6">
                <Globe className="w-4 h-4" />
                {t("kc.orgName")}
              </div>
              <h1 className="text-4xl sm:text-5xl font-black mb-4 leading-tight">
                {t("kc.heroTitleA")} <span className="text-secondary">{t("kc.heroTitleB")}</span> {t("kc.heroTitleC")}
              </h1>
              <p className="text-lg text-white/70 max-w-2xl mx-auto mb-10 leading-relaxed">
                {t("kc.heroDesc")}
              </p>

              {/* 핵심 수치 */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {STATS.map((stat, i) => (
                  <motion.div
                    key={t(stat.key)}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 + i * 0.1 }}
                    className="bg-white/10 backdrop-blur rounded-2xl p-4 text-center"
                  >
                    <stat.icon className={`w-6 h-6 mx-auto mb-2 ${stat.color}`} />
                    <div className="text-2xl font-black text-white mb-1">{stat.value}</div>
                    <div className="text-xs text-white/60">{t(stat.key)}</div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        {/* 교훈 */}
        <section className="py-16 px-4 bg-white">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-2xl font-black text-primary mb-2">{t("kc.valuesTitle")}</h2>
              <p className="text-muted-foreground">{t("kc.valuesSub")}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {VALUES.map((item, i) => (
                <motion.div
                  key={item.key}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                >
                  <Card className="p-6 rounded-2xl hover:shadow-lg transition-shadow text-center h-full border-t-4 border-t-secondary">
                    <h3 className="font-black text-primary text-xl mb-3">{t(`${item.key}.title`)}</h3>
                    <p className="text-sm text-muted-foreground">{t(`${item.key}.desc`)}</p>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* 타임라인 */}
        <section className="py-16 px-4 bg-background">
          <div className="max-w-3xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-2xl font-black text-primary mb-2">{t("kc.timelineTitle")}</h2>
              <p className="text-muted-foreground">{t("kc.timelineSub")}</p>
            </div>

            <div className="relative">
              <div className="absolute left-8 sm:left-1/2 top-0 bottom-0 w-0.5 bg-border sm:-translate-x-1/2" />

              <div className="space-y-6">
                {TIMELINE.map((item, i) => (
                  <motion.div
                    key={item.year}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1 }}
                    className={`relative flex gap-6 items-start sm:items-center ${i % 2 === 0 ? "sm:flex-row" : "sm:flex-row-reverse"}`}
                  >
                    <div className={`flex-1 ${i % 2 === 0 ? "sm:text-right sm:pr-8" : "sm:pl-8"} pl-16 sm:pl-0`}>
                      <Card className={`p-5 rounded-2xl hover:shadow-md transition-all ${item.highlight ? "border-2 border-secondary bg-secondary/5" : ""}`}>
                        <div className="text-xs font-bold text-muted-foreground mb-1">{item.year}</div>
                        <h3 className={`font-black ${item.highlight ? "text-secondary text-base" : "text-primary text-sm"}`}>
                          {item.icon} {t(item.key)}
                        </h3>
                      </Card>
                    </div>

                    <div className={`absolute left-8 sm:relative sm:left-auto flex-shrink-0 w-4 h-4 rounded-full border-2 border-white shadow-md z-10 ${item.highlight ? "bg-secondary w-5 h-5" : "bg-primary"}`} />

                    <div className="flex-1 hidden sm:block" />
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 활동 국가 */}
        <section className="py-16 px-4 bg-white">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-10">
              <h2 className="text-2xl font-black text-primary mb-2">{t("kc.globalTitle")}</h2>
              <p className="text-muted-foreground">{t("kc.globalSub")}</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {COUNTRIES.map((country, i) => (
                <motion.div
                  key={country}
                  initial={{ opacity: 0, scale: 0.95 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className="p-4 rounded-xl text-center hover:shadow-md transition-shadow">
                    <Globe className="w-5 h-5 mx-auto mb-2 text-primary" />
                    <div className="font-semibold text-sm text-foreground">{country}</div>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      </TabsContent>

      {/* 탭 2: 소식/뉴스 */}
      <TabsContent value="news" className="mt-0">
        <div className="max-w-6xl mx-auto px-4 py-8">
          {/* 카테고리 필터 */}
          <Tabs value={selectedNewsCategory} onValueChange={setSelectedNewsCategory} className="mb-8">
            <TabsList className="flex flex-wrap justify-center gap-2 bg-transparent h-auto">
              {NEWS_CATEGORIES.map(cat => (
                <TabsTrigger
                  key={cat}
                  value={cat}
                  className="px-4 py-2 rounded-xl text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-white"
                >
                  {cat}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          {/* 뉴스 그리드 */}
          {filteredNews.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground">{t("kc.noNews")}</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredNews.map((news, i) => (
                <motion.div
                  key={news.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className="overflow-hidden hover:shadow-lg transition-shadow h-full flex flex-col">
                    <div className="aspect-video bg-muted relative">
                      {news.youtube_url ? (
                        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary/20 to-secondary/20">
                          <PlayCircle className="w-12 h-12 text-primary opacity-70" />
                        </div>
                      ) : news.image_url ? (
                        <img src={news.image_url} alt={news.title_ko} className="w-full h-full object-cover" />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <ImageIcon className="w-12 h-12 text-muted-foreground opacity-50" />
                        </div>
                      )}
                      <div className="absolute top-3 left-3 px-2 py-1 bg-secondary text-white text-xs font-bold rounded">
                        {news.category}
                      </div>
                    </div>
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
                        <Button size="sm" variant="outline" className="text-xs">
                          {t("news.more")}
                          <ExternalLink className="w-3 h-3 ml-1" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </TabsContent>

      {/* 탭 3: 미디어 갤러리 */}
      <TabsContent value="media" className="mt-0">
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="text-center mb-10">
            <h1 className="text-3xl font-black text-primary mb-3">{t("kc.mediaTitle")}</h1>
            <p className="text-muted-foreground">{t("kc.mediaSub")}</p>
          </div>

          {/* 카테고리 필터 */}
          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {MEDIA_CATEGORIES.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedMediaCategory(cat)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                  selectedMediaCategory === cat
                    ? "bg-primary text-white"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* 미디어 그리드 */}
          {filteredMedia.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground">{t("kc.noMedia")}</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMedia.map((media, i) => (
                <motion.div
                  key={media.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  onClick={() => handleMediaClick(media)}
                  className="cursor-pointer"
                >
                  <Card className="overflow-hidden hover:shadow-lg transition-shadow h-full">
                    <div className="aspect-video bg-muted relative">
                      {media.media_type === "youtube" && media.youtube_url ? (
                        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary/20 to-secondary/20">
                          <PlayCircle className="w-12 h-12 text-primary opacity-70" />
                        </div>
                      ) : media.image_url ? (
                        <img src={media.image_url} alt={media.title_ko} className="w-full h-full object-cover" />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <ImageIcon className="w-12 h-12 text-muted-foreground opacity-50" />
                        </div>
                      )}
                      <div className="absolute top-3 left-3 px-2 py-1 bg-secondary text-white text-xs font-bold rounded">
                        {media.category}
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="font-black text-primary text-base mb-2 line-clamp-2">{media.title_ko}</h3>
                      {media.description_ko && (
                        <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{media.description_ko}</p>
                      )}
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5" />
                          {media.view_count || 0}
                        </span>
                        <span className="flex items-center gap-1">
                          <Heart className="w-3.5 h-3.5" />
                          {media.like_count || 0}
                        </span>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </TabsContent>

      {/* 미디어 상세 모달 */}
      <Dialog open={!!selectedMedia} onOpenChange={(open) => !open && setSelectedMedia(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          {selectedMedia && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl font-black text-primary">{selectedMedia.title_ko}</DialogTitle>
              </DialogHeader>
              
              <div className="mt-4">
                {selectedMedia.media_type === "youtube" && selectedMedia.youtube_url ? (
                  <div className="aspect-video bg-black rounded-lg overflow-hidden">
                    <iframe
                      src={`https://www.youtube.com/embed/${selectedMedia.youtube_id || selectedMedia.youtube_url.split('v=')[1]}`}
                      className="w-full h-full"
                      allowFullScreen
                    />
                  </div>
                ) : selectedMedia.image_url ? (
                  <img src={selectedMedia.image_url} alt={selectedMedia.title_ko} className="w-full rounded-lg" />
                ) : null}

                {selectedMedia.description_ko && (
                  <p className="mt-4 text-muted-foreground">{selectedMedia.description_ko}</p>
                )}

                {/* 좋아요 버튼 */}
                <div className="flex items-center justify-between mt-6 pt-4 border-t">
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Eye className="w-4 h-4" />
                      {t("kc.views", { n: selectedMedia.view_count || 0 })}
                    </span>
                    <button
                      onClick={(e) => handleLike(e, selectedMedia.id)}
                      className="flex items-center gap-1 hover:text-red-500 transition-colors"
                    >
                      <Heart className={`w-5 h-5 ${selectedMedia.like_count > 0 ? "fill-red-500 text-red-500" : ""}`} />
                      {t("kc.likes", { n: selectedMedia.like_count || 0 })}
                    </button>
                  </div>
                </div>

                {/* 댓글 섹션 */}
                <div className="mt-6 pt-4 border-t">
                  <h4 className="font-bold text-primary mb-3 flex items-center gap-2">
                    <MessageSquare className="w-4 h-4" />
                    {t("kc.comments")}
                  </h4>

                  {/* 댓글 입력 */}
                  {user ? (
                    <div className="flex gap-2 mb-4">
                      <Input
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder={t("kc.commentPh")}
                        className="flex-1"
                      />
                      <Button onClick={handleAddComment} disabled={!commentText.trim()}>
                        {t("kc.submit")}
                      </Button>
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground mb-4">
                      {t("kc.loginToComment")}
                    </div>
                  )}

                  {/* 댓글 목록 */}
                  <div className="space-y-3 max-h-60 overflow-y-auto">
                    {commentsList?.map((comment) => (
                      <div key={comment.id} className="flex items-start justify-between gap-2 p-3 bg-muted rounded-lg">
                        <div className="flex-1">
                          <div className="font-semibold text-sm">{comment.user_name}</div>
                          <div className="text-sm mt-1">{comment.content}</div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {comment.created_date?.slice(0, 10)}
                          </div>
                        </div>
                        {(user?.role === "admin" || user?.id === comment.user_id) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteComment(comment.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                    {(!commentsList || commentsList.length === 0) && (
                      <div className="text-center text-sm text-muted-foreground py-4">
                        {t("kc.noComments")}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      </Tabs>
    </div>
  );
}