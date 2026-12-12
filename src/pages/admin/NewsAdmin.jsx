import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Plus, Edit, Trash2, Eye, EyeOff, X, ImageIcon, Send, AlertCircle, CheckCircle2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toEmbedUrl, isAllowedVideoUrl, sanitizeVideoInput } from "@/lib/videoEmbed";
import { maskEmail } from "@/components/admin/AdminOverview";

const CATEGORIES = ["수업현장", "수상", "언론보도", "학생스토리"];

const EMPTY_FORM = {
  title_ko: "", title_en: "",
  description_ko: "", description_en: "",
  content_ko: "", content_en: "",
  category: CATEGORIES[0],
  image_url: "",
  image_urls: [],
  youtube_url: "",
  video_url: "",
  is_public: true,
  published_date: new Date().toISOString().slice(0, 10),
  resend_notification: false,
};

export default function NewsAdmin() {
  const [open, setOpen] = useState(false);
  const [editingNews, setEditingNews] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [sendResult, setSendResult] = useState(null);
  const queryClient = useQueryClient();

  const { data: newsList = [] } = useQuery({
    queryKey: ["admin-news"],
    queryFn: () => base44.entities.News.list("-published_date"),
    staleTime: 0,
  });

  const createMutation = useMutation({
    mutationFn: async (data) => {
      const news = await base44.entities.News.create(data);
      // 공개 공지사항이면 전체 학생에게 알림 발송
      if (data.is_public) {
        try {
          const firstImage = (data.image_urls && data.image_urls.length > 0) ? data.image_urls[0] : (data.image_url || "");
          const videoUrl = data.video_url || data.youtube_url || "";
          const embedUrl = data.embed_url || (data.youtube_url ? toEmbedUrl(data.youtube_url) : "");
          await base44.functions.invoke("sendPushNotification", {
            target_type: "all_students",
            title: "새로운 공지사항이 등록되었습니다",
            body: data.title_ko,
            notification_type: "notice",
            reference_id: news.id,
            reference_path: "/news",
            image_url: firstImage,
            video_url: videoUrl,
            embed_url: embedUrl,
            request_id: `news-${news.id}-${Date.now()}`,
          });
          setSendResult({ type: "create", title: data.title_ko, notified: true });
        } catch (e) {
          setSendResult({ type: "create", title: data.title_ko, notified: false, error: e.message });
        }
      }
      return news;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-news"] });
      queryClient.invalidateQueries({ queryKey: ["public-news"] });
      queryClient.invalidateQueries({ queryKey: ["notification-batches"] });
      handleClose();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data, resend }) => {
      const news = await base44.entities.News.update(id, data);
      if (resend && data.is_public) {
        try {
          const firstImage = (data.image_urls && data.image_urls.length > 0) ? data.image_urls[0] : (data.image_url || "");
          const videoUrl = data.video_url || data.youtube_url || "";
          const embedUrl = data.embed_url || (data.youtube_url ? toEmbedUrl(data.youtube_url) : "");
          await base44.functions.invoke("sendPushNotification", {
            target_type: "all_students",
            title: "공지사항이 수정되었습니다",
            body: data.title_ko,
            notification_type: "notice",
            reference_id: id,
            reference_path: "/news",
            image_url: firstImage,
            video_url: videoUrl,
            embed_url: embedUrl,
            request_id: `news-update-${id}-${Date.now()}`,
          });
          setSendResult({ type: "update", title: data.title_ko, notified: true });
        } catch (e) {
          setSendResult({ type: "update", title: data.title_ko, notified: false, error: e.message });
        }
      }
      return news;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-news"] });
      queryClient.invalidateQueries({ queryKey: ["public-news"] });
      queryClient.invalidateQueries({ queryKey: ["notification-batches"] });
      handleClose();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.News.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-news"] });
      queryClient.invalidateQueries({ queryKey: ["public-news"] });
      setDeleteTarget(null);
    },
  });

  const handleClose = () => {
    setOpen(false);
    setEditingNews(null);
    setForm(EMPTY_FORM);
    setNewImageUrl("");
  };

  const handleEdit = (news) => {
    setEditingNews(news);
    setForm({
      title_ko: news.title_ko || "",
      title_en: news.title_en || "",
      description_ko: news.description_ko || "",
      description_en: news.description_en || "",
      content_ko: news.content_ko || "",
      content_en: news.content_en || "",
      category: news.category || CATEGORIES[0],
      image_url: news.image_url || "",
      image_urls: news.image_urls || [],
      youtube_url: news.youtube_url || "",
      video_url: news.video_url || "",
      is_public: news.is_public !== false,
      published_date: news.published_date ? news.published_date.slice(0, 10) : new Date().toISOString().slice(0, 10),
      resend_notification: false,
    });
    setOpen(true);
  };

  const handleAddImage = () => {
    const url = newImageUrl.trim();
    if (!url) return;
    if (!url.startsWith("https://")) {
      alert("이미지는 https 주소만 등록할 수 있습니다.");
      return;
    }
    if (form.image_urls.length >= 10) {
      alert("이미지는 최대 10개까지 등록할 수 있습니다.");
      return;
    }
    setForm({ ...form, image_urls: [...form.image_urls, url] });
    setNewImageUrl("");
  };

  const handleRemoveImage = (idx) => {
    setForm({ ...form, image_urls: form.image_urls.filter((_, i) => i !== idx) });
  };

  const embedUrl = form.video_url ? toEmbedUrl(form.video_url) : (form.youtube_url ? toEmbedUrl(form.youtube_url) : null);

  const handleSubmit = () => {
    if (!form.title_ko) {
      alert("제목을 입력해주세요.");
      return;
    }
    const data = {
      title_ko: form.title_ko,
      title_en: form.title_en,
      description_ko: form.description_ko,
      description_en: form.description_en,
      content_ko: form.content_ko,
      content_en: form.content_en,
      category: form.category,
      image_url: form.image_url,
      image_urls: form.image_urls,
      youtube_url: form.youtube_url,
      video_url: form.video_url,
      embed_url: form.video_url ? toEmbedUrl(form.video_url) : "",
      is_public: form.is_public,
      published_date: form.published_date,
      created_by: editingNews ? (editingNews.created_by || "") : "",
    };
    if (editingNews) {
      updateMutation.mutate({ id: editingNews.id, data, resend: form.resend_notification });
    } else {
      createMutation.mutate(data);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="min-h-screen bg-background pt-20">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* 헤더 */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-black text-primary mb-1">공지사항 관리</h1>
            <p className="text-sm text-muted-foreground">공지사항을 등록·수정·삭제할 수 있습니다</p>
          </div>
          <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); else setOpen(true); }}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" />
                새 공지사항
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingNews ? "공지사항 수정" : "새 공지사항 등록"}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                {/* 제목 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>제목 (한국어) *</Label>
                    <Input value={form.title_ko} onChange={e => setForm({ ...form, title_ko: e.target.value })} />
                  </div>
                  <div>
                    <Label>제목 (영어)</Label>
                    <Input value={form.title_en} onChange={e => setForm({ ...form, title_en: e.target.value })} />
                  </div>
                </div>

                {/* 짧은 설명 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>짧은 설명 (한국어)</Label>
                    <Input value={form.description_ko} onChange={e => setForm({ ...form, description_ko: e.target.value })} />
                  </div>
                  <div>
                    <Label>짧은 설명 (영어)</Label>
                    <Input value={form.description_en} onChange={e => setForm({ ...form, description_en: e.target.value })} />
                  </div>
                </div>

                {/* 상세 내용 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>상세 내용 (한국어)</Label>
                    <Textarea value={form.content_ko} onChange={e => setForm({ ...form, content_ko: e.target.value })} rows={4} />
                  </div>
                  <div>
                    <Label>상세 내용 (영어)</Label>
                    <Textarea value={form.content_en} onChange={e => setForm({ ...form, content_en: e.target.value })} rows={4} />
                  </div>
                </div>

                {/* 카테고리 + 발행일 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>카테고리</Label>
                    <Select value={form.category} onValueChange={v => setForm({ ...form, category: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>발행일</Label>
                    <Input type="date" value={form.published_date} onChange={e => setForm({ ...form, published_date: e.target.value })} />
                  </div>
                </div>

                {/* 대표 이미지 (레거시) */}
                <div>
                  <Label>대표 이미지 URL (레거시)</Label>
                  <Input value={form.image_url} onChange={e => setForm({ ...form, image_url: e.target.value })} placeholder="https://..." />
                </div>

                {/* 이미지 목록 (최대 10개) */}
                <div>
                  <Label>이미지 링크 (최대 10개)</Label>
                  <div className="flex gap-2 mb-2">
                    <Input
                      value={newImageUrl}
                      onChange={e => setNewImageUrl(e.target.value)}
                      placeholder="https://..."
                      onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddImage(); } }}
                    />
                    <Button type="button" onClick={handleAddImage} className="shrink-0 gap-1">
                      <Plus className="w-4 h-4" /> 추가
                    </Button>
                  </div>
                  {form.image_urls.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {form.image_urls.map((url, idx) => (
                        <div key={idx} className="relative group rounded-lg overflow-hidden border border-border aspect-square">
                          <img src={url} alt="" className="w-full h-full object-cover" />
                          <button
                            onClick={() => handleRemoveImage(idx)}
                            className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">https 주소만 등록 가능 · {form.image_urls.length}/10개</p>
                </div>

                {/* 영상 링크 */}
                <div>
                  <Label>영상 링크 (YouTube / Vimeo)</Label>
                  <Input
                    value={form.video_url}
                    onChange={e => setForm({ ...form, video_url: sanitizeVideoInput(e.target.value) })}
                    placeholder="https://youtube.com/... 또는 https://vimeo.com/..."
                  />
                  {form.video_url && !toEmbedUrl(form.video_url) && (
                    <p className="text-xs text-destructive mt-1">지원하지 않는 주소 형식입니다.</p>
                  )}
                  {embedUrl && (
                    <div className="relative w-full overflow-hidden rounded-xl bg-black mt-2" style={{ paddingBottom: "56.25%" }}>
                      <iframe
                        src={embedUrl}
                        className="absolute inset-0 w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        title="영상 미리보기"
                      />
                    </div>
                  )}
                </div>

                {/* 레거시 유튜브 URL */}
                <div>
                  <Label>유튜브 링크 (레거시)</Label>
                  <Input value={form.youtube_url} onChange={e => setForm({ ...form, youtube_url: e.target.value })} placeholder="https://youtube.com/..." />
                </div>

                {/* 공개 여부 */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-muted/30">
                  <Label className="cursor-pointer">공개 여부</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">{form.is_public ? "공개" : "비공개"}</span>
                    <Switch checked={form.is_public} onCheckedChange={v => setForm({ ...form, is_public: v })} />
                  </div>
                </div>

                {/* 수정 시 알림 재발송 */}
                {editingNews && (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-muted/30">
                    <div>
                      <Label className="cursor-pointer">수정 내용 알림 다시 보내기</Label>
                      <p className="text-xs text-muted-foreground mt-0.5">체크하면 전체 학생에게 수정 알림을 발송합니다</p>
                    </div>
                    <Switch checked={form.resend_notification} onCheckedChange={v => setForm({ ...form, resend_notification: v })} />
                  </div>
                )}

                {/* 버튼 */}
                <div className="flex justify-end gap-3 pt-4">
                  <Button type="button" variant="outline" onClick={handleClose}>취소</Button>
                  <Button onClick={handleSubmit} disabled={isPending}>
                    {isPending ? "저장 중..." : editingNews ? "수정" : "등록"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* 알림 발송 결과 */}
        {sendResult && (
          <div className={`mb-4 p-4 rounded-xl flex items-center gap-2 text-sm ${sendResult.notified ? "bg-green-50 text-green-700 border border-green-200" : "bg-amber-50 text-amber-700 border border-amber-200"}`}>
            {sendResult.notified ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span>
              "{sendResult.title}" 공지사항이 {sendResult.type === "create" ? "등록" : "수정"}되었습니다.
              {sendResult.notified ? " 학생에게 알림이 발송되었습니다." : ` 알림 발송 실패: ${sendResult.error}`}
            </span>
            <button onClick={() => setSendResult(null)} className="ml-auto"><X className="w-4 h-4" /></button>
          </div>
        )}

        {/* 목록 */}
        <div className="space-y-3">
          {newsList.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">공지사항이 없습니다.</div>
          ) : (
            newsList.map(news => {
              const firstImage = (news.image_urls && news.image_urls.length > 0) ? news.image_urls[0] : news.image_url;
              return (
                <Card key={news.id} className="p-4 flex items-center gap-4">
                  <div className="w-20 h-14 bg-muted rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
                    {firstImage ? (
                      <img src={firstImage} alt="" className="w-full h-full object-cover rounded-lg" />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="px-2 py-0.5 bg-secondary text-white text-xs font-bold rounded">{news.category}</span>
                      <span className={`px-2 py-0.5 text-xs font-bold rounded ${news.is_public ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-700"}`}>
                        {news.is_public ? "공개중" : "비공개"}
                      </span>
                      {news.image_urls && news.image_urls.length > 0 && (
                        <span className="text-xs text-muted-foreground">이미지 {news.image_urls.length}개</span>
                      )}
                      {(news.video_url || news.youtube_url) && (
                        <span className="text-xs text-primary">영상</span>
                      )}
                    </div>
                    <div className="font-semibold text-sm truncate">{news.title_ko}</div>
                    <div className="text-xs text-muted-foreground">{news.published_date?.slice(0, 10) || "미정"}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="icon" variant="ghost" onClick={() => handleEdit(news)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => setDeleteTarget(news)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </Card>
              );
            })
          )}
        </div>

        {/* 삭제 확인 다이얼로그 */}
        <Dialog open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <AlertCircle className="w-5 h-5" />
                공지사항 삭제
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground py-2">
              "{deleteTarget?.title_ko}" 공지사항을 정말 삭제하시겠습니까?
              <br />삭제 후 복구할 수 없습니다.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>취소</Button>
              <Button variant="destructive" onClick={() => deleteMutation.mutate(deleteTarget.id)} disabled={deleteMutation.isPending}>
                {deleteMutation.isPending ? "삭제 중..." : "삭제"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}