import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Video, Plus, Trash2, Pencil, Eye, AlertCircle, CheckCircle2, ExternalLink } from "lucide-react";
import { toEmbedUrl, toEmbedUrlWithOrigin, isAllowedVideoUrl, sanitizeVideoInput } from "@/lib/videoEmbed";
import VideoPlayer from "@/components/landing/VideoPlayer";

export default function PromoVideoAdmin() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [form, setForm] = useState({ title: "", description: "", video_url: "", is_public: true });
  const [error, setError] = useState("");

  const { data: videos = [], isLoading } = useQuery({
    queryKey: ["promo-videos-admin"],
    queryFn: () => base44.entities.PromoVideo.list("sort_order", 50),
    staleTime: 30000,
    refetchOnWindowFocus: false,
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.PromoVideo.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["promo-videos-admin"] });
      queryClient.invalidateQueries({ queryKey: ["promo-videos-public"] });
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.PromoVideo.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["promo-videos-admin"] });
      queryClient.invalidateQueries({ queryKey: ["promo-videos-public"] });
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.PromoVideo.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["promo-videos-admin"] });
      queryClient.invalidateQueries({ queryKey: ["promo-videos-public"] });
    },
  });

  function resetForm() {
    setForm({ title: "", description: "", video_url: "", is_public: true });
    setEditId(null);
    setShowForm(false);
    setPreviewUrl("");
    setError("");
  }

  function handleEdit(video) {
    setEditId(video.id);
    setForm({
      title: video.title || "",
      description: video.description || "",
      video_url: video.video_url || "",
      is_public: video.is_public !== false,
    });
    setPreviewUrl(toEmbedUrl(video.video_url) || toEmbedUrl(video.embed_url) || "");
    setShowForm(true);
    setError("");
  }

  function handlePreview() {
    setError("");
    const url = form.video_url.trim();
    if (!url) { setPreviewUrl(""); return; }
    if (!isAllowedVideoUrl(url)) {
      setError("유튜브 또는 비메오 주소만 사용할 수 있습니다.");
      setPreviewUrl("");
      return;
    }
    const embed = toEmbedUrl(url);
    if (!embed) {
      setError("영상 주소에서 영상 ID를 찾을 수 없습니다. 주소를 확인해 주세요.");
      setPreviewUrl("");
      return;
    }
    setPreviewUrl(embed);
  }

  function handleSubmit() {
    setError("");
    const title = sanitizeVideoInput(form.title).trim();
    const description = sanitizeVideoInput(form.description).trim();
    const videoUrl = form.video_url.trim();

    if (!title) { setError("영상 제목을 입력해 주세요."); return; }
    if (!videoUrl) { setError("영상 주소를 입력해 주세요."); return; }
    if (!isAllowedVideoUrl(videoUrl)) { setError("유튜브 또는 비메오 주소만 사용할 수 있습니다."); return; }

    const embedUrl = toEmbedUrl(videoUrl);
    if (!embedUrl) { setError("영상 주소에서 영상 ID를 찾을 수 없습니다."); return; }

    const payload = {
      title,
      description,
      video_url: videoUrl,
      embed_url: embedUrl,
      is_public: form.is_public,
    };

    if (editId) {
      updateMutation.mutate({ id: editId, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  }

  const currentPublicVideo = videos.find(v => v.is_public !== false);
  const previewEmbed = previewUrl || (form.video_url ? toEmbedUrl(form.video_url) : "");

  return (
    <div className="space-y-5">
      {/* 헤더 */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-lg font-black text-primary flex items-center gap-2">
            <Video className="w-5 h-5" /> 메인 홍보 영상 관리
          </h3>
          <p className="text-sm text-muted-foreground">메인 페이지에 표시될 홍보 영상을 등록·수정·삭제합니다.</p>
        </div>
        <Button onClick={() => { resetForm(); setShowForm(true); }} className="rounded-xl gap-2">
          <Plus className="w-4 h-4" /> 영상 등록
        </Button>
      </div>

      {/* 현재 메인 표시 영상 */}
      <Card className="rounded-2xl p-4 bg-green-50 border-green-200">
        <div className="flex items-center gap-2 text-sm font-bold text-green-700">
          <CheckCircle2 className="w-4 h-4" />
          현재 메인 페이지에 표시되는 영상
        </div>
        {currentPublicVideo ? (
          <div className="mt-2 text-sm text-foreground">
            <span className="font-semibold text-primary">{currentPublicVideo.title}</span>
            {currentPublicVideo.description && <span className="text-muted-foreground"> — {currentPublicVideo.description}</span>}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">현재 공개된 영상이 없습니다. 메인 페이지에 영상이 표시되지 않습니다.</p>
        )}
      </Card>

      {/* 영상 목록 */}
      <Card className="rounded-2xl overflow-hidden">
        <div className="divide-y">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">불러오는 중...</div>
          ) : videos.length === 0 ? (
            <div className="p-12 text-center">
              <Video className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
              <p className="text-sm font-semibold text-primary mb-1">등록된 영상이 없습니다</p>
              <p className="text-xs text-muted-foreground">영상 등록 버튼으로 홍보 영상을 추가해 주세요</p>
            </div>
          ) : videos.map(v => {
            const embed = toEmbedUrl(v.embed_url) || toEmbedUrl(v.video_url);
            return (
              <div key={v.id} className="p-4 flex items-start gap-4">
                <div className="w-24 h-14 rounded-lg overflow-hidden bg-black flex-shrink-0">
                  {embed ? (
                    <iframe src={toEmbedUrlWithOrigin(embed)} title={v.title} className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/30"><Video className="w-5 h-5" /></div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-primary">{v.title}</span>
                    {v.is_public !== false ? (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-semibold">공개</span>
                    ) : (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 font-semibold">비공개</span>
                    )}
                  </div>
                  {v.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{v.description}</p>}
                  <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                    <ExternalLink className="w-3 h-3" />
                    <span className="truncate max-w-xs">{v.video_url}</span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    등록일: {v.created_date?.slice(0, 10) || "-"}
                    {v.updated_date && ` · 수정일: ${v.updated_date.slice(0, 10)}`}
                  </div>
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  <Button size="sm" variant="ghost" className="rounded-lg" onClick={() => handleEdit(v)}>
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button size="sm" variant="ghost" className="rounded-lg text-red-500 hover:bg-red-50"
                    onClick={() => { if (confirm("이 영상을 삭제하시겠습니까?")) deleteMutation.mutate(v.id); }}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 등록/수정 다이얼로그 */}
      <Dialog open={showForm} onOpenChange={(o) => { if (!o) resetForm(); else setShowForm(true); }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Video className="w-5 h-5" /> {editId ? "영상 수정" : "영상 등록"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-muted-foreground mb-1 block">영상 제목 *</label>
              <Input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                placeholder="예: 영고클릭 1분 소개 영상" className="rounded-xl" />
            </div>
            <div>
              <label className="text-xs font-bold text-muted-foreground mb-1 block">영상 설명</label>
              <Textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                placeholder="영상에 대한 설명을 입력하세요." className="rounded-xl" rows={2} />
            </div>
            <div>
              <label className="text-xs font-bold text-muted-foreground mb-1 block">영상 주소 * (유튜브 또는 비메오)</label>
              <Input value={form.video_url} onChange={e => setForm(p => ({ ...p, video_url: e.target.value }))}
                placeholder="https://www.youtube.com/watch?v=... 또는 https://vimeo.com/..."
                className="rounded-xl" />
              <p className="text-xs text-muted-foreground mt-1">유튜브 일반 주소, 유튜브 임베드 주소, 비메오 일반 주소, 비메오 임베드 주소 모두 사용 가능합니다.</p>
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={form.is_public} onCheckedChange={c => setForm(p => ({ ...p, is_public: c }))} />
              <span className="text-sm font-semibold text-foreground">메인 페이지에 공개</span>
              <span className="text-xs text-muted-foreground">(비공개 시 메인 페이지에 표시되지 않습니다)</span>
            </div>

            {/* 미리보기 */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Eye className="w-4 h-4 text-primary" />
                <span className="text-xs font-bold text-primary">영상 미리보기</span>
                <Button size="sm" variant="outline" className="ml-auto rounded-lg text-xs" onClick={handlePreview}>
                  미리보기 확인
                </Button>
              </div>
              {previewEmbed ? (
                <VideoPlayer videoUrl={form.video_url} embedUrl={previewEmbed} title={form.title || "미리보기"} />
              ) : (
                <div className="w-full rounded-xl border-2 border-dashed border-border p-8 text-center text-sm text-muted-foreground" style={{ aspectRatio: "16 / 9" }}>
                  영상 주소를 입력하고 미리보기 확인 버튼을 눌러보세요.
                </div>
              )}
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" /> {error}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={resetForm}>취소</Button>
              <Button className="flex-1 rounded-xl bg-primary text-white"
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}>
                {createMutation.isPending || updateMutation.isPending ? "저장 중..." : editId ? "수정하기" : "등록하기"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}