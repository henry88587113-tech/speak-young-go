import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Edit, Trash2, Image as ImageIcon, Youtube, Video, Eye, Heart, MessageSquare } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const MEDIA_CATEGORIES = ["온라인수업", "메타버스한국어", "메타버스영어", "국제교류", "수상언론", "학생성장", "영상"];
const MEDIA_TYPES = ["image", "youtube", "video"];

export default function MediaAdmin() {
  const [activeTab, setActiveTab] = useState("media");
  const [mediaDialogOpen, setMediaDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [filterTab, setFilterTab] = useState("전체");
  const queryClient = useQueryClient();

  const { data: mediaList = [] } = useQuery({
    queryKey: ["admin-media"],
    queryFn: () => base44.entities.Media.list("-created_date"),
  });

  const { data: commentList = [] } = useQuery({
    queryKey: ["admin-media-comments"],
    queryFn: () => base44.entities.MediaComment.list("-created_date"),
  });

  const createMediaMutation = useMutation({
    mutationFn: (data) => base44.entities.Media.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-media"] });
      setMediaDialogOpen(false);
      setEditingItem(null);
    },
  });

  const updateMediaMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Media.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-media"] });
      setMediaDialogOpen(false);
      setEditingItem(null);
    },
  });

  const deleteMediaMutation = useMutation({
    mutationFn: (id) => base44.entities.Media.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-media"] });
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (id) => base44.entities.MediaComment.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-media-comments"] });
    },
  });

  const handleMediaSubmit = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    
    let youtubeId = "";
    const youtubeUrl = formData.get("youtube_url");
    if (youtubeUrl) {
      const match = youtubeUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:.*v=|.*\/))([^&?/]+)/);
      if (match) youtubeId = match[1];
    }

    const mediaData = {
      title_ko: formData.get("title_ko"),
      title_en: formData.get("title_en"),
      description_ko: formData.get("description_ko"),
      description_en: formData.get("description_en"),
      category: formData.get("category"),
      media_type: formData.get("media_type"),
      image_url: formData.get("image_url"),
      thumbnail_url: formData.get("thumbnail_url") || formData.get("image_url"),
      youtube_url: youtubeUrl,
      youtube_id: youtubeId,
      is_public: formData.get("is_public") === "true",
      is_featured: formData.get("is_featured") === "on",
      privacy_status: formData.get("privacy_status"),
      consent_status: formData.get("consent_status"),
      sort_order: parseInt(formData.get("sort_order")) || 0,
    };

    if (editingItem) {
      updateMediaMutation.mutate({ id: editingItem.id, data: mediaData });
    } else {
      createMediaMutation.mutate(mediaData);
    }
  };

  const filteredMedia = filterTab === "전체" 
    ? mediaList 
    : filterTab === "공개" 
      ? mediaList.filter(m => m.is_public)
      : filterTab === "YouTube"
        ? mediaList.filter(m => m.media_type === "youtube")
        : filterTab === "검토 필요"
          ? mediaList.filter(m => m.consent_status === "pending")
          : mediaList;

  return (
    <div className="min-h-screen bg-background pt-20">
      <div className="max-w-6xl mx-auto px-4 py-8">
        
        {/* 안내 박스 */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
          <h3 className="font-bold text-blue-900 mb-2">등록 권장 방식:</h3>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>• 이미지는 사이트 속도를 위해 압축 후 외부 이미지 URL 로 등록하는 것을 권장합니다.</li>
            <li>• 영상은 Base44 에 직접 업로드하지 말고 YouTube 공개 영상 링크를 등록하는 것을 권장합니다.</li>
            <li>• 권장 이미지 크기: 대표 이미지 1200~1600px / 갤러리 1000~1200px / 썸네일 400~600px</li>
          </ul>
        </div>

        {/* 개인정보 주의 박스 */}
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-6">
          <h3 className="font-bold text-yellow-900 mb-2">개인정보 주의:</h3>
          <p className="text-sm text-yellow-800">
            학생 얼굴, 이름, 생년월일, 전화번호, 이메일, 학생증, 여권, 개인 채팅, QR 코드가 보이는 자료는 공개 전에 반드시 확인해 주세요.
            동의가 불확실한 자료는 public 으로 설정하지 마세요.
          </p>
        </div>

        {/* 필터 탭 */}
        <Tabs value={filterTab} onValueChange={setFilterTab} className="mb-6">
          <TabsList className="flex flex-wrap gap-2 bg-transparent h-auto">
            <TabsTrigger value="전체" className="px-4 py-2 rounded-lg text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-white">
              전체 ({mediaList.length})
            </TabsTrigger>
            <TabsTrigger value="공개" className="px-4 py-2 rounded-lg text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-white">
              공개 ({mediaList.filter(m => m.is_public).length})
            </TabsTrigger>
            <TabsTrigger value="YouTube" className="px-4 py-2 rounded-lg text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-white">
              YouTube ({mediaList.filter(m => m.media_type === "youtube").length})
            </TabsTrigger>
            <TabsTrigger value="검토 필요" className="px-4 py-2 rounded-lg text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-white">
              검토 필요 ({mediaList.filter(m => m.consent_status === "pending").length})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-xl font-black text-primary mb-1">미디어 자료 관리</h2>
            <p className="text-sm text-muted-foreground">이미지와 유튜브 콘텐츠를 관리합니다</p>
          </div>
          <Dialog open={mediaDialogOpen} onOpenChange={(v) => { setMediaDialogOpen(v); if (!v) setEditingItem(null); }}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-green-600 hover:bg-green-700">
                <Plus className="w-4 h-4" />
                새 미디어 추가
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingItem ? "미디어 수정" : "새 미디어 추가"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleMediaSubmit} className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>제목 (한국어) *</Label>
                    <Input name="title_ko" defaultValue={editingItem?.title_ko} required />
                  </div>
                  <div>
                    <Label>제목 (영어)</Label>
                    <Input name="title_en" defaultValue={editingItem?.title_en} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>설명 (한국어)</Label>
                    <Input name="description_ko" defaultValue={editingItem?.description_ko} />
                  </div>
                  <div>
                    <Label>설명 (영어)</Label>
                    <Input name="description_en" defaultValue={editingItem?.description_en} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>카테고리 *</Label>
                    <Select name="category" defaultValue={editingItem?.category || MEDIA_CATEGORIES[0]}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {MEDIA_CATEGORIES.map(cat => (
                          <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>미디어 유형 *</Label>
                    <Select name="media_type" defaultValue={editingItem?.media_type || "image"}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {MEDIA_TYPES.map(type => (
                          <SelectItem key={type} value={type}>
                            {type === "image" ? "이미지" : type === "youtube" ? "유튜브" : "영상"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label>이미지 URL *</Label>
                  <Input name="image_url" defaultValue={editingItem?.image_url} placeholder="https://..." required />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>썸네일 URL</Label>
                    <Input name="thumbnail_url" defaultValue={editingItem?.thumbnail_url} placeholder="없으면 이미지 URL 사용" />
                  </div>
                  <div>
                    <Label>YouTube URL</Label>
                    <Input name="youtube_url" defaultValue={editingItem?.youtube_url} placeholder="https://youtube.com/..." />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>공개 여부</Label>
                    <Select name="is_public" defaultValue={editingItem?.is_public !== false ? "true" : "false"}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="true">공개</SelectItem>
                        <SelectItem value="false">숨김</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>정렬 순서</Label>
                    <Input name="sort_order" type="number" defaultValue={editingItem?.sort_order || 0} />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input type="checkbox" name="is_featured" defaultChecked={editingItem?.is_featured} id="is_featured" />
                  <Label htmlFor="is_featured">대표 노출</Label>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>개인정보 상태</Label>
                    <Select name="privacy_status" defaultValue={editingItem?.privacy_status || "public_safe"}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="public_safe">public_safe</SelectItem>
                        <SelectItem value="internal">내부만</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>동의 상태</Label>
                    <Select name="consent_status" defaultValue={editingItem?.consent_status || "pending"}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="confirmed">confirmed</SelectItem>
                        <SelectItem value="not_required">not_required</SelectItem>
                        <SelectItem value="pending">pending</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-4">
                  <Button type="button" variant="outline" onClick={() => setMediaDialogOpen(false)}>취소</Button>
                  <Button type="submit">{editingItem ? "수정" : "저장"}</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* 미디어 목록 */}
        <div className="space-y-3">
          {filteredMedia.map(media => (
            <Card key={media.id} className="p-4 flex gap-4">
              <div className="w-32 h-20 bg-muted rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
                {media.thumbnail_url || media.image_url ? (
                  <img src={media.thumbnail_url || media.image_url} alt="" className="w-full h-full object-cover" />
                ) : media.media_type === "youtube" ? (
                  <Youtube className="w-8 h-8 text-muted-foreground" />
                ) : (
                  <ImageIcon className="w-8 h-8 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="px-2 py-0.5 bg-secondary text-white text-xs font-bold rounded">{media.category}</span>
                  <span className={`px-2 py-0.5 text-xs font-bold rounded ${media.is_public ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-700"}`}>
                    {media.is_public ? "공개중" : "숨김"}
                  </span>
                  {media.is_featured && (
                    <span className="px-2 py-0.5 bg-accent text-white text-xs font-bold rounded">대표</span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    개인정보: {media.privacy_status} | 동의: {media.consent_status} | 순서: {media.sort_order}
                  </span>
                </div>
                <div className="font-semibold text-sm truncate">{media.title_ko}</div>
                {media.description_ko && (
                  <div className="text-xs text-muted-foreground truncate mt-1">{media.description_ko}</div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button size="icon" variant="ghost" onClick={() => { setEditingItem(media); setMediaDialogOpen(true); }}>
                  <Edit className="w-4 h-4" />
                </Button>
                <Button size="icon" variant="ghost" onClick={() => deleteMediaMutation.mutate(media.id)}>
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}