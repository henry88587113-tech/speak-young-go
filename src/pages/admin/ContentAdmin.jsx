import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Edit, Trash2, Eye, Image as ImageIcon, Youtube, Star, MessageSquare, AlertTriangle, Info } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const MEDIA_CATEGORIES = [
  "온라인수업", "메타버스한국어", "메타버스영어",
  "국제교류", "수상/언론", "학생성장", "영상"
];

const NEWS_CATEGORIES = ["수업현장", "수상", "언론보도", "학생스토리"];

const PRIVACY_OPTIONS = [
  { value: "public_safe", label: "public_safe" },
  { value: "internal", label: "내부만" },
  { value: "review_needed", label: "검토필요" },
];

const CONSENT_OPTIONS = [
  { value: "confirmed", label: "confirmed" },
  { value: "not_required", label: "not_required" },
  { value: "pending", label: "미확인" },
];

function getYoutubeId(url) {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/);
  return match ? match[1] : null;
}

function getYoutubeThumbnail(url) {
  const id = getYoutubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/mqdefault.jpg` : null;
}

export default function ContentAdmin() {
  const [activeTab, setActiveTab] = useState("media");
  const [mediaFilter, setMediaFilter] = useState("전체");
  const [mediaDialogOpen, setMediaDialogOpen] = useState(false);
  const [newsDialogOpen, setNewsDialogOpen] = useState(false);
  const [noticeDialogOpen, setNoticeDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [commentTab, setCommentTab] = useState("all");
  const queryClient = useQueryClient();

  // 미디어 조회
  const { data: mediaList = [] } = useQuery({
    queryKey: ["admin-media"],
    queryFn: () => base44.entities.Media.list("-created_date"),
  });

  // 소식 조회
  const { data: newsList = [] } = useQuery({
    queryKey: ["admin-news-content"],
    queryFn: () => base44.entities.News.list("-published_date"),
  });

  // 공지사항 조회
  const { data: noticeList = [] } = useQuery({
    queryKey: ["admin-notices"],
    queryFn: () => base44.entities.Notice.list("-created_date"),
  });

  // 댓글 조회
  const { data: commentList = [] } = useQuery({
    queryKey: ["admin-comments"],
    queryFn: () => base44.entities.MediaComment.list("-created_date"),
  });

  // 미디어 뮤테이션
  const createMediaMutation = useMutation({
    mutationFn: (data) => base44.entities.Media.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["admin-media"] }); setMediaDialogOpen(false); setEditingItem(null); },
  });
  const updateMediaMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Media.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["admin-media"] }); setMediaDialogOpen(false); setEditingItem(null); },
  });
  const deleteMediaMutation = useMutation({
    mutationFn: (id) => base44.entities.Media.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-media"] }),
  });

  // 소식 뮤테이션
  const createNewsMutation = useMutation({
    mutationFn: (data) => base44.entities.News.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["admin-news-content"] }); setNewsDialogOpen(false); setEditingItem(null); },
  });
  const updateNewsMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.News.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["admin-news-content"] }); setNewsDialogOpen(false); setEditingItem(null); },
  });
  const deleteNewsMutation = useMutation({
    mutationFn: (id) => base44.entities.News.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-news-content"] }),
  });
  const toggleNewsPublicMutation = useMutation({
    mutationFn: ({ id, is_public }) => base44.entities.News.update(id, { is_public }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-news-content"] }),
  });

  // 공지 뮤테이션
  const createNoticeMutation = useMutation({
    mutationFn: (data) => base44.entities.Notice.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["admin-notices"] }); setNoticeDialogOpen(false); setEditingItem(null); },
  });
  const updateNoticeMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Notice.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["admin-notices"] }); setNoticeDialogOpen(false); setEditingItem(null); },
  });
  const deleteNoticeMutation = useMutation({
    mutationFn: (id) => base44.entities.Notice.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-notices"] }),
  });

  // 댓글 삭제
  const deleteCommentMutation = useMutation({
    mutationFn: (id) => base44.entities.MediaComment.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-comments"] }),
  });

  const handleMediaSubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const youtubeUrl = f.get("youtube_url");
    const data = {
      title_ko: f.get("title_ko"),
      title_en: f.get("title_en"),
      description_ko: f.get("description_ko"),
      description_en: f.get("description_en"),
      category: f.get("category"),
      image_url: f.get("image_url"),
      youtube_url: youtubeUrl,
      youtube_id: getYoutubeId(youtubeUrl),
      is_public: f.get("is_public") === "true",
      is_featured: f.get("is_featured") === "true",
      privacy_status: f.get("privacy_status"),
      consent_status: f.get("consent_status"),
      sort_order: parseInt(f.get("sort_order") || "0"),
    };
    editingItem ? updateMediaMutation.mutate({ id: editingItem.id, data }) : createMediaMutation.mutate(data);
  };

  const handleNewsSubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const data = {
      title_ko: f.get("title_ko"),
      title_en: f.get("title_en"),
      description_ko: f.get("description_ko"),
      category: f.get("category"),
      image_url: f.get("image_url"),
      youtube_url: f.get("youtube_url"),
      is_public: f.get("is_public") === "true",
      published_date: f.get("published_date"),
    };
    editingItem ? updateNewsMutation.mutate({ id: editingItem.id, data }) : createNewsMutation.mutate(data);
  };

  const handleNoticeSubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const data = {
      title: f.get("title"),
      content: f.get("content"),
      youtube_url: f.get("youtube_url"),
      is_public: f.get("is_public") === "true",
    };
    editingItem ? updateNoticeMutation.mutate({ id: editingItem.id, data }) : createNoticeMutation.mutate(data);
  };

  // 미디어 필터링
  const filteredMedia = mediaFilter === "전체" ? mediaList
    : mediaFilter === "공개" ? mediaList.filter(m => m.is_public)
    : mediaFilter === "YouTube" ? mediaList.filter(m => m.youtube_url)
    : mediaFilter === "검토필요" ? mediaList.filter(m => m.privacy_status === "review_needed")
    : mediaList;

  return (
    <div className="min-h-screen bg-background pt-20">
      <div className="max-w-6xl mx-auto px-4 py-8">

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex justify-start gap-2 bg-transparent h-auto mb-6">
            {[["media","미디어 자료 관리"], ["news","소식 글쓰기"], ["notice","공지사항"], ["comments","댓글 관리"]].map(([v, l]) => (
              <TabsTrigger key={v} value={v} className="px-5 py-2 rounded-xl text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-white border">
                {l} {v === "comments" && commentList.length > 0 && <span className="ml-1 bg-red-500 text-white text-xs rounded-full px-1.5">{commentList.length}</span>}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* ===== 탭 1: 미디어 관리 ===== */}
          <TabsContent value="media" className="mt-0">

            {/* 안내 박스 */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-4 flex gap-3">
              <Info className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
              <div className="text-sm text-blue-700">
                <div className="font-bold mb-1">등록 권장 방식</div>
                <div>이미지는 사이트 속도를 위해 압축 후 외부 이미지 URL 로 등록하는 것을 권장합니다.</div>
                <div>영상은 Base44 에 직접 업로드하지 말고 <strong>YouTube 일부 공개 또는 공개 영상 링크</strong>를 등록하는 것을 권장합니다.</div>
                <div className="mt-1 text-xs text-blue-500">권장 이미지 크기: 대표 이미지 1200~1600px (300~700KB) / 갤러리 1000~1200px (200~500KB) / 썸네일 400~600px (100KB 이하)</div>
              </div>
            </div>

            {/*개인정보 주의 */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-6 flex gap-3">
              <AlertTriangle className="w-5 h-5 text-yellow-500 shrink-0 mt-0.5" />
              <div className="text-sm text-yellow-700">
                <div className="font-bold mb-1">개인정보 주의</div>
                <div>학생 얼굴, 이름, 생년월일, 전화번호, 이메일, 학생증, 여권, 개인 채팅, QR 코드가 보이는 자료는 공개 전에 반드시 확인해 주세요.</div>
                <div className="font-semibold mt-1">동의가 불확실한 자료는 public 으로 설정하지 마세요.</div>
              </div>
            </div>

            <div className="flex items-center justify-between mb-4">
              {/* 필터 탭 */}
              <div className="flex gap-2">
                {["전체", "공개", "YouTube", "검토필요", "댓글관리"].map(f => (
                  <button key={f} onClick={() => setMediaFilter(f)}
                    className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition-all ${mediaFilter === f ? "bg-primary text-white border-primary" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"}`}>
                    {f}{f === "전체" ? `(${mediaList.length})` : f === "공개" ? `(${mediaList.filter(m=>m.is_public).length})` : f === "YouTube" ? `(${mediaList.filter(m=>m.youtube_url).length})` : ""}
                  </button>
                ))}
              </div>

              {/* 추가 버튼 */}
              <Dialog open={mediaDialogOpen} onOpenChange={(v) => { setMediaDialogOpen(v); if (!v) setEditingItem(null); }}>
                <DialogTrigger asChild>
                  <Button className="gap-2 bg-secondary hover:bg-secondary/90">
                    <Plus className="w-4 h-4" /> 새 미디어 추가
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>{editingItem ? "미디어 수정" : "새 미디어 추가"}</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleMediaSubmit} className="space-y-4 mt-2">
                    <div className="font-semibold text-sm text-gray-500 border-b pb-1">기본 정보</div>
                    <div className="grid grid-cols-2 gap-3">
                      <div><Label>제목 (KO) *</Label><Input name="title_ko" defaultValue={editingItem?.title_ko} placeholder="한국어 제목" required /></div>
                      <div><Label>제목 (EN)</Label><Input name="title_en" defaultValue={editingItem?.title_en} placeholder="English title" /></div>
                    </div>
                    <div><Label>설명 (KO)</Label><Textarea name="description_ko" defaultValue={editingItem?.description_ko} placeholder="한국어 설명" rows={2} /></div>
                    <div><Label>설명 (EN)</Label><Textarea name="description_en" defaultValue={editingItem?.description_en} placeholder="English description" rows={2} /></div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>카테고리 *</Label>
                        <Select name="category" defaultValue={editingItem?.category || MEDIA_CATEGORIES[0]}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{MEDIA_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>미디어 유형</Label>
                        <Select name="media_type" defaultValue={editingItem?.youtube_url ? "youtube" : "image"}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="image">이미지</SelectItem>
                            <SelectItem value="youtube">유튜브</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="font-semibold text-sm text-gray-500 border-b pb-1">이미지 정보</div>
                    <div><Label>이미지 URL *</Label><Input name="image_url" defaultValue={editingItem?.image_url} placeholder="https://..." /></div>
                    <div><Label>썸네일 URL</Label><Input name="thumbnail_url" defaultValue={editingItem?.thumbnail_url} placeholder="https://... (없으면 이미지 URL 사용)" /></div>
                    <div><Label>YouTube URL</Label><Input name="youtube_url" defaultValue={editingItem?.youtube_url} placeholder="https://youtube.com/watch?v=..." /></div>
                    <div className="font-semibold text-sm text-gray-500 border-b pb-1">공개 설정</div>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <Label>공개 여부</Label>
                        <Select name="is_public" defaultValue={editingItem?.is_public !== false ? "true" : "false"}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent><SelectItem value="true">공개</SelectItem><SelectItem value="false">숨김</SelectItem></SelectContent>
                        </Select>
                      </div>
                      <div><Label>정렬 순서</Label><Input name="sort_order" type="number" defaultValue={editingItem?.sort_order || 0} /></div>
                      <div className="flex items-end pb-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" name="is_featured" value="true" defaultChecked={editingItem?.is_featured} className="w-4 h-4" />
                          <span className="text-sm font-medium">대표 노출</span>
                        </label>
                      </div>
                    </div>
                    <div className="font-semibold text-sm text-gray-500 border-b pb-1">개인정보 설정</div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>개인정보 상태</Label>
                        <Select name="privacy_status" defaultValue={editingItem?.privacy_status || "internal"}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{PRIVACY_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>동의 상태</Label>
                        <Select name="consent_status" defaultValue={editingItem?.consent_status || "pending"}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{CONSENT_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                        </Select>
                        <p className="text-xs text-gray-400 mt-1">공개 사이트 노출 조건: 공개 + public_safe + confirmed/not_required</p>
                      </div>
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                      <Button type="button" variant="outline" onClick={() => setMediaDialogOpen(false)}>취소</Button>
                      <Button type="submit" className="bg-secondary hover:bg-secondary/90">{editingItem ? "수정" : "저장"}</Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            {/* 미디어 목록 */}
            <div className="space-y-3">
              {filteredMedia.length === 0 && (
                <div className="text-center py-16 text-gray-400">
                  <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <div>등록된 미디어가 없습니다</div>
                </div>
              )}
              {filteredMedia.map(media => {
                const thumb = media.thumbnail_url || (media.youtube_url ? getYoutubeThumbnail(media.youtube_url) : media.image_url);
                return (
                  <Card key={media.id} className="p-4 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="w-24 h-16 bg-gray-100 rounded-lg overflow-hidden shrink-0 relative">
                      {thumb ? (
                        <img src={thumb} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <ImageIcon className="w-6 h-6 text-gray-300" />
                        </div>
                      )}
                      {media.youtube_url && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-7 h-7 bg-red-600 rounded-full flex items-center justify-center">
                            <div className="w-0 h-0 border-t-4 border-b-4 border-l-6 border-transparent border-l-white ml-0.5" />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-bold rounded">{media.category}</span>
                        {media.youtube_url && <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded flex items-center gap-1"><Youtube className="w-3 h-3" />youtube</span>}
                        {media.is_public && media.privacy_status === "public_safe" && <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-bold rounded">공개</span>}
                        {!media.is_public && <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs font-bold rounded">비공개</span>}
                        {media.is_featured && <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs font-bold rounded flex items-center gap-1"><Star className="w-3 h-3" />대표</span>}
                        {media.privacy_status === "review_needed" && <span className="px-2 py-0.5 bg-orange-100 text-orange-700 text-xs font-bold rounded">검토필요</span>}
                      </div>
                      <div className="font-semibold text-sm truncate">{media.title_ko}</div>
                      <div className="text-xs text-gray-400 mt-1">
                        개인정보: {media.privacy_status || "-"} | 동의: {media.consent_status || "-"} | 순서: {media.sort_order || 0}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                        <span className="flex items-center gap-1"><Eye className="w-3 h-3" />{media.view_count || 0}</span>
                        <span>♥ {media.like_count || 0}</span>
                        <span className="flex items-center gap-1"><MessageSquare className="w-3 h-3" />{media.comment_count || 0}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditingItem(media); setMediaDialogOpen(true); }}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { if(confirm("삭제하시겠습니까?")) deleteMediaMutation.mutate(media.id); }}>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* ===== 탭 2: 소식 글쓰기 ===== */}
          <TabsContent value="news" className="mt-0">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-black text-primary">소식 글쓰기</h2>
                <p className="text-sm text-gray-400">KoreanClick 이야기 페이지에 표시됩니다</p>
              </div>
              <Dialog open={newsDialogOpen} onOpenChange={(v) => { setNewsDialogOpen(v); if (!v) setEditingItem(null); }}>
                <DialogTrigger asChild>
                  <Button className="gap-2 bg-secondary hover:bg-secondary/90"><Plus className="w-4 h-4" />새 공지 작성</Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader><DialogTitle>{editingItem ? "소식 수정" : "새 소식 작성"}</DialogTitle></DialogHeader>
                  <form onSubmit={handleNewsSubmit} className="space-y-4 mt-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div><Label>제목 (KO) *</Label><Input name="title_ko" defaultValue={editingItem?.title_ko} required /></div>
                      <div><Label>제목 (EN)</Label><Input name="title_en" defaultValue={editingItem?.title_en} /></div>
                    </div>
                    <div><Label>내용 (KO)</Label><Textarea name="description_ko" defaultValue={editingItem?.description_ko} rows={4} /></div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>카테고리</Label>
                        <Select name="category" defaultValue={editingItem?.category || NEWS_CATEGORIES[0]}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{NEWS_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div><Label>발행일</Label><Input name="published_date" type="date" defaultValue={editingItem?.published_date?.slice(0,10) || new Date().toISOString().slice(0,10)} /></div>
                    </div>
                    <div><Label>썸네일 이미지 URL</Label><Input name="image_url" defaultValue={editingItem?.image_url} placeholder="https://..." /></div>
                    <div><Label>YouTube 링크</Label><Input name="youtube_url" defaultValue={editingItem?.youtube_url} placeholder="https://youtube.com/watch?v=..." /></div>
                    <div>
                      <Label>공개 여부</Label>
                      <Select name="is_public" defaultValue={editingItem?.is_public !== false ? "true" : "false"}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="true">공개 배너</SelectItem><SelectItem value="false">비공개</SelectItem></SelectContent>
                      </Select>
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                      <Button type="button" variant="outline" onClick={() => setNewsDialogOpen(false)}>취소</Button>
                      <Button type="submit" className="bg-secondary hover:bg-secondary/90">{editingItem ? "수정" : "작성"}</Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="mb-3 text-sm text-gray-500">등록된 공지 ({newsList.length}개)</div>
            <div className="space-y-3">
              {newsList.length === 0 && (
                <div className="text-center py-16 text-gray-400">등록된 소식이 없습니다</div>
              )}
              {newsList.map(news => {
                const thumb = news.image_url || (news.youtube_url ? getYoutubeThumbnail(news.youtube_url) : null);
                return (
                  <Card key={news.id} className="p-4 flex items-center gap-4">
                    <div className="w-16 h-12 bg-gray-100 rounded-lg overflow-hidden shrink-0">
                      {thumb ? <img src={thumb} alt="" className="w-full h-full object-cover" /> : (
                        <div className="w-full h-full flex items-center justify-center">
                          {news.youtube_url ? <Youtube className="w-5 h-5 text-red-400" /> : <ImageIcon className="w-5 h-5 text-gray-300" />}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-sm truncate">{news.title_ko}</span>
                        {news.is_public && <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-bold rounded shrink-0">공개 배너</span>}
                      </div>
                      <div className="text-xs text-gray-400">{news.youtube_url ? "YouTube 링크 있음" : "YouTube 링크 없음"}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button size="sm" variant="outline" className={news.is_public ? "text-green-600 border-green-300" : "text-gray-500"}
                        onClick={() => toggleNewsPublicMutation.mutate({ id: news.id, is_public: !news.is_public })}>
                        {news.is_public ? "공개중" : "비공개"}
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditingItem(news); setNewsDialogOpen(true); }}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { if(confirm("삭제하시겠습니까?")) deleteNewsMutation.mutate(news.id); }}>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* ===== 탭 3: 공지사항 ===== */}
          <TabsContent value="notice" className="mt-0">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-black text-primary">공지사항 관리</h2>
                <p className="text-sm text-gray-400">학습자에게 표시되는 공지사항을 관리합니다</p>
              </div>
              <Dialog open={noticeDialogOpen} onOpenChange={(v) => { setNoticeDialogOpen(v); if (!v) setEditingItem(null); }}>
                <DialogTrigger asChild>
                  <Button className="gap-2 bg-secondary hover:bg-secondary/90"><Plus className="w-4 h-4" />새 공지 작성</Button>
                </DialogTrigger>
                <DialogContent className="max-w-xl">
                  <DialogHeader><DialogTitle>{editingItem ? "공지 수정" : "새 공지 작성"}</DialogTitle></DialogHeader>
                  <form onSubmit={handleNoticeSubmit} className="space-y-4 mt-2">
                    <div><Label>제목 *</Label><Input name="title" defaultValue={editingItem?.title} required /></div>
                    <div><Label>내용 *</Label><Textarea name="content" defaultValue={editingItem?.content} rows={5} required /></div>
                    <div><Label>YouTube 링크 (선택)</Label><Input name="youtube_url" defaultValue={editingItem?.youtube_url} placeholder="https://youtube.com/..." /></div>
                    <div>
                      <Label>공개 여부</Label>
                      <Select name="is_public" defaultValue={editingItem?.is_public !== false ? "true" : "false"}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="true">공개</SelectItem><SelectItem value="false">비공개</SelectItem></SelectContent>
                      </Select>
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                      <Button type="button" variant="outline" onClick={() => setNoticeDialogOpen(false)}>취소</Button>
                      <Button type="submit" className="bg-secondary hover:bg-secondary/90">{editingItem ? "수정" : "작성"}</Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
            <div className="space-y-3">
              {noticeList.length === 0 && <div className="text-center py-16 text-gray-400">등록된 공지사항이 없습니다</div>}
              {noticeList.map(notice => (
                <Card key={notice.id} className="p-4 flex items-center gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`px-2 py-0.5 text-xs font-bold rounded ${notice.is_public ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                        {notice.is_public ? "공개중" : "비공개"}
                      </span>
                    </div>
                    <div className="font-semibold text-sm">{notice.title}</div>
                    <div className="text-xs text-gray-400 truncate mt-1">{notice.content}</div>
                    {notice.youtube_url && <div className="text-xs text-red-400 mt-1 flex items-center gap-1"><Youtube className="w-3 h-3" />YouTube 링크 있음</div>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditingItem(notice); setNoticeDialogOpen(true); }}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { if(confirm("삭제하시겠습니까?")) deleteNoticeMutation.mutate(notice.id); }}>
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* ===== 탭 4: 댓글 관리 ===== */}
          <TabsContent value="comments" className="mt-0">
            <div className="mb-6">
              <h2 className="text-xl font-black text-primary">댓글 관리</h2>
              <p className="text-sm text-gray-400">미디어에 달린 모든 댓글을 관리합니다</p>
            </div>
            <div className="space-y-3">
              {commentList.length === 0 && <div className="text-center py-16 text-gray-400"><MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-30" /><div>등록된 댓글이 없습니다</div></div>}
              {commentList.map(comment => (
                <Card key={comment.id} className="p-4 flex items-start gap-4">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <span className="text-xs font-bold text-primary">{(comment.user_name || "?").slice(0,1)}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-sm">{comment.user_name || "익명"}</span>
                      <span className="text-xs text-gray-400">{comment.created_date?.slice(0,10)}</span>
                    </div>
                    <div className="text-sm text-gray-600">{comment.content}</div>
                    <div className="text-xs text-gray-400 mt-1">미디어 ID: {comment.media_id}</div>
                  </div>
                  <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => { if(confirm("댓글을 삭제하시겠습니까?")) deleteCommentMutation.mutate(comment.id); }}>
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}