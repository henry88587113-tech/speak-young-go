import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CheckCircle2, XCircle, Clock, Search, BookOpen,
  Phone, MapPin, Award, Briefcase, Eye, User, ChevronDown, ChevronUp
} from "lucide-react";

function StatusBadge({ status }) {
  const map = {
    pending:  { label: "대기중",   cls: "bg-amber-100 text-amber-700" },
    approved: { label: "승인됨",   cls: "bg-green-100 text-green-700" },
    rejected: { label: "거절됨",   cls: "bg-red-100 text-red-600"    },
  };
  const s = map[status] || map.pending;
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${s.cls}`}>{s.label}</span>;
}

export default function AdminInstructorApproval() {
  const { user } = useOutletContext();
  const queryClient = useQueryClient();

  const [search, setSearch]             = useState("");
  const [selected, setSelected]         = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject]     = useState(false);
  const [expandedId, setExpandedId]     = useState(null);

  const { data: profiles = [], isLoading } = useQuery({
    queryKey: ["instructor-profiles"],
    queryFn:  () => base44.entities.InstructorProfile.list("-submitted_at", 100),
  });

  const filtered = profiles.filter(p =>
    !search ||
    (p.full_name || "").toLowerCase().includes(search.toLowerCase()) ||
    (p.email     || "").toLowerCase().includes(search.toLowerCase())
  );

  const pending  = filtered.filter(p => p.approval_status === "pending");
  const approved = filtered.filter(p => p.approval_status === "approved");
  const rejected = filtered.filter(p => p.approval_status === "rejected");

  const approveMutation = useMutation({
    mutationFn: async (profile) => {
      await base44.entities.InstructorProfile.update(profile.id, {
        ...profile,
        approval_status: "approved",
        approved_at:     new Date().toISOString(),
        approved_by:     user.id,
      });
      const userProfiles = await base44.entities.UserProfile.filter({ user_id: profile.user_id });
      if (userProfiles.length > 0) {
        await base44.entities.UserProfile.update(userProfiles[0].id, {
          approval_status: "approved",
          is_buddy:        true,
          buddy_approved:  true,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["instructor-profiles"] });
      setSelected(null);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ profile, reason }) => {
      await base44.entities.InstructorProfile.update(profile.id, {
        ...profile,
        approval_status: "rejected",
        rejected_at:     new Date().toISOString(),
        reject_reason:   reason,
      });
      const userProfiles = await base44.entities.UserProfile.filter({ user_id: profile.user_id });
      if (userProfiles.length > 0) {
        await base44.entities.UserProfile.update(userProfiles[0].id, {
          approval_status: "rejected",
          buddy_approved:  false,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["instructor-profiles"] });
      setShowReject(false); setSelected(null); setRejectReason("");
    },
  });

  function ProfileCard({ profile, showActions = true }) {
    const expanded = expandedId === profile.id;
    return (
      <Card className="rounded-2xl overflow-hidden">
        <div className="p-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center font-bold text-primary text-lg flex-shrink-0">
              {(profile.full_name || "?")[0]}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-primary">{profile.full_name}</h3>
                <StatusBadge status={profile.approval_status} />
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{profile.email}</p>
              <div className="flex flex-wrap gap-1 mt-2">
                {(profile.specialties || []).slice(0, 4).map(sp => (
                  <span key={sp} className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">{sp}</span>
                ))}
                {(profile.specialties || []).length > 4 && (
                  <span className="text-xs text-muted-foreground">+{profile.specialties.length - 4}</span>
                )}
              </div>
              <div className="flex gap-3 mt-2 text-xs text-muted-foreground flex-wrap">
                {profile.phone      && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{profile.phone}</span>}
                {profile.edu_school && <span className="flex items-center gap-1"><BookOpen className="w-3 h-3" />{profile.edu_school}</span>}
                {profile.submitted_at && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{profile.submitted_at?.slice(0, 10)}</span>}
              </div>
            </div>
            <div className="flex flex-col gap-2 items-end flex-shrink-0">
              {showActions && profile.approval_status === "pending" && (
                <>
                  <Button
                    size="sm"
                    className="rounded-xl bg-green-500 hover:bg-green-600 text-white gap-1 text-xs"
                    onClick={() => approveMutation.mutate(profile)}
                    disabled={approveMutation.isPending}
                  >
                    <CheckCircle2 className="w-3 h-3" /> 승인
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl border-red-300 text-red-500 hover:bg-red-50 gap-1 text-xs"
                    onClick={() => { setSelected(profile); setShowReject(true); }}
                  >
                    <XCircle className="w-3 h-3" /> 거절
                  </Button>
                </>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="rounded-xl gap-1 text-xs"
                onClick={() => setExpandedId(expanded ? null : profile.id)}
              >
                {expanded ? <><ChevronUp className="w-3 h-3" /> 접기</> : <><Eye className="w-3 h-3" /> 상세보기</>}
              </Button>
            </div>
          </div>

          {expanded && (
            <div className="mt-4 pt-4 border-t border-border space-y-4">
              {profile.bio && (
                <div>
                  <p className="text-xs font-bold text-primary mb-1 flex items-center gap-1"><User className="w-3 h-3" /> 자기소개</p>
                  <p className="text-sm text-foreground/80 bg-muted rounded-xl p-3 leading-relaxed">{profile.bio}</p>
                </div>
              )}

              {profile.edu_school && (
                <div>
                  <p className="text-xs font-bold text-primary mb-1 flex items-center gap-1"><BookOpen className="w-3 h-3" /> 학력</p>
                  <div className="bg-muted rounded-xl p-3 text-sm">
                    <span className="font-semibold">{profile.edu_school}</span>
                    {profile.edu_major  && <span className="text-muted-foreground"> · {profile.edu_major}</span>}
                    {profile.edu_degree && <span className="text-muted-foreground"> · {profile.edu_degree}</span>}
                    {profile.edu_year   && <span className="text-muted-foreground"> ({profile.edu_year})</span>}
                  </div>
                </div>
              )}

              {(profile.careers || []).filter(c => c.company).length > 0 && (
                <div>
                  <p className="text-xs font-bold text-primary mb-1 flex items-center gap-1"><Briefcase className="w-3 h-3" /> 경력</p>
                  <div className="space-y-2">
                    {profile.careers.filter(c => c.company).map((c, i) => (
                      <div key={i} className="bg-muted rounded-xl p-3">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-sm font-semibold">{c.company}</span>
                            {c.role && <span className="text-xs text-muted-foreground ml-2">{c.role}</span>}
                          </div>
                          {c.period && <span className="text-xs text-muted-foreground">{c.period}</span>}
                        </div>
                        {c.desc && <p className="text-xs text-foreground/70 mt-1">{c.desc}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(profile.certs || []).filter(c => c.name).length > 0 && (
                <div>
                  <p className="text-xs font-bold text-primary mb-1 flex items-center gap-1"><Award className="w-3 h-3" /> 자격증</p>
                  <div className="flex flex-wrap gap-2">
                    {profile.certs.filter(c => c.name).map((c, i) => (
                      <div key={i} className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 text-xs">
                        <span className="font-semibold text-amber-800">{c.name}</span>
                        {c.score  && <span className="text-amber-600 ml-1">({c.score})</span>}
                        {c.issuer && <div className="text-amber-600">{c.issuer}</div>}
                        {c.date   && <div className="text-amber-500">{c.date}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                {(profile.teach_methods || []).length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-primary mb-1">수업 방식</p>
                    <div className="flex flex-wrap gap-1">
                      {profile.teach_methods.map(m => (
                        <span key={m} className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">{m}</span>
                      ))}
                    </div>
                  </div>
                )}
                {(profile.teach_levels || []).length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-primary mb-1">가르칠 수 있는 학년</p>
                    <div className="flex flex-wrap gap-1">
                      {profile.teach_levels.map(l => (
                        <span key={l} className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">{l}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {profile.approval_status === "rejected" && profile.reject_reason && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                  <p className="text-xs font-bold text-red-600 mb-1">거절 사유</p>
                  <p className="text-sm text-red-600">{profile.reject_reason}</p>
                </div>
              )}

              {profile.approval_status === "rejected" && (
                <Button
                  size="sm"
                  className="rounded-xl bg-green-500 hover:bg-green-600 text-white gap-1"
                  onClick={() => approveMutation.mutate(profile)}
                >
                  <CheckCircle2 className="w-3 h-3" /> 재승인
                </Button>
              )}
            </div>
          )}
        </div>
      </Card>
    );
  }

  if (user?.role !== "admin") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <XCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-primary mb-2">접근 권한 없음</h2>
          <p className="text-muted-foreground">최고관리자만 접근할 수 있는 페이지입니다.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
          <BookOpen className="w-6 h-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-primary">강사 승인 관리</h1>
          <p className="text-sm text-muted-foreground">강사 프로필 검토 및 승인/거절</p>
        </div>
        <div className="ml-auto flex gap-2 text-sm">
          <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-700 font-semibold">대기 {pending.length}</span>
          <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 font-semibold">승인 {approved.length}</span>
          <span className="px-3 py-1 rounded-full bg-red-100 text-red-600 font-semibold">거절 {rejected.length}</span>
        </div>
      </div>

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="이름 또는 이메일 검색..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="rounded-xl pl-9"
        />
      </div>

      <Tabs defaultValue="pending">
        <TabsList className="mb-6">
          <TabsTrigger value="pending"  className="gap-1.5"><Clock className="w-4 h-4" /> 대기중 ({pending.length})</TabsTrigger>
          <TabsTrigger value="approved" className="gap-1.5"><CheckCircle2 className="w-4 h-4" /> 승인됨 ({approved.length})</TabsTrigger>
          <TabsTrigger value="rejected" className="gap-1.5"><XCircle className="w-4 h-4" /> 거절됨 ({rejected.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          {isLoading ? (
            <p className="text-center text-muted-foreground py-8">불러오는 중...</p>
          ) : pending.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <CheckCircle2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>대기중인 강사 신청이 없습니다</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pending.map(p => <ProfileCard key={p.id} profile={p} />)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="approved">
          <div className="space-y-4">
            {approved.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">승인된 강사가 없습니다</p>
            ) : approved.map(p => <ProfileCard key={p.id} profile={p} showActions={false} />)}
          </div>
        </TabsContent>

        <TabsContent value="rejected">
          <div className="space-y-4">
            {rejected.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">거절된 강사가 없습니다</p>
            ) : rejected.map(p => <ProfileCard key={p.id} profile={p} />)}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={showReject} onOpenChange={setShowReject}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <XCircle className="w-5 h-5" /> 강사 신청 거절
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-muted rounded-xl p-3">
              <p className="text-sm font-semibold text-primary">{selected?.full_name}</p>
              <p className="text-xs text-muted-foreground">{selected?.email}</p>
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">거절 사유 *</label>
              <Textarea
                placeholder="거절 사유를 입력해 주세요. 강사에게 이메일로 전달됩니다."
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                rows={4}
                className="rounded-xl"
              />
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setShowReject(false)}>취소</Button>
              <Button
                className="flex-1 rounded-xl bg-red-500 hover:bg-red-600 text-white"
                onClick={() => selected && rejectMutation.mutate({ profile: selected, reason: rejectReason })}
                disabled={!rejectReason || rejectMutation.isPending}
              >
                {rejectMutation.isPending ? "처리 중..." : "거절하기"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}