import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { maskEmail } from "@/components/admin/AdminOverview";
import { toEmbedUrl, isAllowedVideoUrl, sanitizeVideoInput } from "@/lib/videoEmbed";
import { Send, Search, Users, User, ImageIcon, PlayCircle, CheckCircle2, AlertCircle, Clock, X } from "lucide-react";

export default function NotificationSender({ profiles }) {
  const queryClient = useQueryClient();

  const [targetType, setTargetType] = useState("all_students");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  // 학생 목록 조회 (검색용)
  const { data: allProfiles = [] } = useQuery({
    queryKey: ["all-profiles-for-notify"],
    queryFn: () => base44.entities.UserProfile.list(),
    staleTime: 60000,
  });

  // 발송 내역
  const { data: batches = [], refetch: refetchBatches } = useQuery({
    queryKey: ["notification-batches"],
    queryFn: () => base44.entities.NotificationBatch.list("-sent_at", 10),
    staleTime: 0,
  });

  const students = (allProfiles || []).filter(p =>
    p.primary_role === "learner" || p.primary_role === "student"
  );

  const filteredStudents = searchTerm
    ? students.filter(s => {
        const name = (s.display_name || s.nickname || "").toLowerCase();
        const email = (s.email || "").toLowerCase();
        const q = searchTerm.toLowerCase();
        return name.includes(q) || email.includes(q);
      })
    : students;

  const embedUrl = videoUrl ? toEmbedUrl(videoUrl) : null;
  const isVideoValid = videoUrl ? isAllowedVideoUrl(videoUrl) : true;
  const isImageHttps = imageUrl ? imageUrl.startsWith("https://") : true;

  const canSend = title && body && targetType && (targetType === "all_students" || selectedStudent) && isImageHttps && isVideoValid && !sending;

  const handleSend = async () => {
    if (!canSend) return;
    setSending(true);
    setError("");
    setResult(null);
    try {
      const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const payload = {
        target_type: targetType,
        target_user_id: targetType === "individual" ? selectedStudent.user_id : undefined,
        title,
        body,
        image_url: imageUrl || undefined,
        video_url: videoUrl || undefined,
        embed_url: embedUrl || undefined,
        notification_type: "general",
        request_id: requestId,
      };

      const res = await base44.functions.invoke("sendPushNotification", payload);
      if (res.data.success) {
        setResult(res.data);
        setTitle("");
        setBody("");
        setImageUrl("");
        setVideoUrl("");
        setSelectedStudent(null);
        setSearchTerm("");
        refetchBatches();
        queryClient.invalidateQueries({ queryKey: ["notification-batches"] });
      } else {
        setError(res.data.error || "발송 실패");
      }
    } catch (e) {
      setError(e.message || "오류가 발생했습니다.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 발송 폼 */}
      <Card className="rounded-2xl p-6 max-w-2xl">
        <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
          <Send className="w-5 h-5" /> 알림 발송
        </h3>

        {/* 발송 대상 */}
        <div className="space-y-3 mb-4">
          <Label className="text-sm font-semibold text-primary">발송 대상</Label>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => { setTargetType("all_students"); setSelectedStudent(null); }}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all flex items-center gap-2 ${
                targetType === "all_students" ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/40"
              }`}
            >
              <Users className="w-4 h-4" /> 전체 학생
            </button>
            <button
              onClick={() => setTargetType("individual")}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all flex items-center gap-2 ${
                targetType === "individual" ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/40"
              }`}
            >
              <User className="w-4 h-4" /> 개인 학생
            </button>
          </div>
        </div>

        {/* 개인 학생 선택 */}
        {targetType === "individual" && (
          <div className="space-y-3 mb-4">
            {selectedStudent ? (
              <div className="flex items-center justify-between p-3 rounded-xl bg-primary/5 border border-primary/20">
                <div>
                  <div className="text-sm font-semibold text-primary">{selectedStudent.display_name || selectedStudent.nickname || "이름없음"}</div>
                  <div className="text-xs text-muted-foreground">{maskEmail(selectedStudent.email)}</div>
                </div>
                <button onClick={() => { setSelectedStudent(null); setSearchTerm(""); }} className="p-1 rounded-lg hover:bg-muted">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="학생 이름 또는 닉네임 검색..."
                    className="rounded-xl pl-10"
                  />
                </div>
                {searchTerm && (
                  <div className="max-h-48 overflow-y-auto rounded-xl border border-border divide-y divide-border">
                    {filteredStudents.length === 0 ? (
                      <div className="py-6 text-center text-sm text-muted-foreground">검색 결과가 없습니다.</div>
                    ) : (
                      filteredStudents.slice(0, 20).map(s => (
                        <button
                          key={s.user_id}
                          onClick={() => { setSelectedStudent(s); setSearchTerm(""); }}
                          className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-muted/50 transition-colors text-left"
                        >
                          <div>
                            <div className="text-sm font-semibold text-foreground">{s.display_name || s.nickname || "이름없음"}</div>
                            <div className="text-xs text-muted-foreground">{maskEmail(s.email)}</div>
                          </div>
                          <User className="w-4 h-4 text-muted-foreground" />
                        </button>
                      ))
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* 알림 제목 */}
        <div className="space-y-2 mb-4">
          <Label className="text-sm font-semibold text-primary">알림 제목 *</Label>
          <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="알림 제목..." className="rounded-xl" />
        </div>

        {/* 알림 내용 */}
        <div className="space-y-2 mb-4">
          <Label className="text-sm font-semibold text-primary">알림 내용 *</Label>
          <Textarea value={body} onChange={e => setBody(e.target.value)} placeholder="알림 내용을 입력하세요..." rows={4} className="rounded-xl" />
        </div>

        {/* 이미지 링크 */}
        <div className="space-y-2 mb-4">
          <Label className="text-sm font-semibold text-primary">이미지 링크 (선택)</Label>
          <Input
            value={imageUrl}
            onChange={e => setImageUrl(e.target.value)}
            placeholder="https://..."
            className={`rounded-xl ${!isImageHttps ? "border-destructive" : ""}`}
          />
          {!isImageHttps && <p className="text-xs text-destructive">https 주소만 가능합니다.</p>}
          {imageUrl && isImageHttps && (
            <div className="rounded-xl overflow-hidden border border-border max-w-xs">
              <img src={imageUrl} alt="미리보기" className="w-full h-auto" />
            </div>
          )}
        </div>

        {/* 동영상 링크 */}
        <div className="space-y-2 mb-4">
          <Label className="text-sm font-semibold text-primary">동영상 링크 (선택)</Label>
          <Input
            value={videoUrl}
            onChange={e => setVideoUrl(sanitizeVideoInput(e.target.value))}
            placeholder="YouTube 또는 Vimeo 주소..."
            className={`rounded-xl ${!isVideoValid ? "border-destructive" : ""}`}
          />
          {!isVideoValid && <p className="text-xs text-destructive">지원하지 않는 주소 형식입니다.</p>}
          {embedUrl && isVideoValid && (
            <div className="relative w-full overflow-hidden rounded-xl bg-black max-w-md" style={{ paddingBottom: "56.25%" }}>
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

        {/* 에러 */}
        {error && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-destructive/10 text-destructive text-sm mb-4">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {/* 발송 버튼 */}
        <Button
          onClick={handleSend}
          disabled={!canSend}
          className="w-full rounded-xl gap-2"
        >
          <Send className="w-4 h-4" />
          {sending ? "발송 중..." : "알림 발송"}
        </Button>

        {/* 결과 */}
        {result && (
          <div className="mt-4 p-4 rounded-xl bg-green-50 border border-green-200 space-y-2">
            <div className="flex items-center gap-2 text-green-700 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5" />
              발송 완료
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-green-600" /> 사이트 알림 저장: <strong>{result.site_saved_count}명</strong></div>
              <div className="flex items-center gap-1.5"><Send className="w-4 h-4 text-green-600" /> 푸시 성공: <strong>{result.push_success_count}명</strong></div>
              <div className="flex items-center gap-1.5"><AlertCircle className="w-4 h-4 text-amber-500" /> 푸시 미등록 기기: <strong>{result.push_no_token_count}명</strong></div>
              <div className="flex items-center gap-1.5"><X className="w-4 h-4 text-red-500" /> 실패: <strong>{result.push_failed_count}명</strong></div>
            </div>
          </div>
        )}
      </Card>

      {/* 발송 내역 */}
      <Card className="rounded-2xl overflow-hidden">
        <div className="p-4 border-b">
          <h3 className="font-bold text-primary flex items-center gap-2"><Clock className="w-5 h-5" /> 최근 발송 내역</h3>
        </div>
        <div className="divide-y max-h-96 overflow-y-auto">
          {batches.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">발송 내역이 없습니다.</div>
          ) : (
            batches.map(batch => (
              <div key={batch.id} className="p-4">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-semibold text-foreground truncate">{batch.title}</span>
                  <span className="text-xs text-muted-foreground shrink-0 ml-2">
                    {batch.target_type === "all_students" ? "전체 학생" : "개인"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>{new Date(batch.sent_at).toLocaleString("ko-KR")}</span>
                  <span className="text-green-600">저장 {batch.site_saved_count}</span>
                  <span className="text-green-600">푸시 {batch.push_success_count}</span>
                  {batch.push_no_token_count > 0 && <span className="text-amber-600">미등록 {batch.push_no_token_count}</span>}
                  {batch.push_failed_count > 0 && <span className="text-red-500">실패 {batch.push_failed_count}</span>}
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}