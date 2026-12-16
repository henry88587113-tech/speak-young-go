import React, { useState, useRef, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import TeamBattleAdmin from "@/components/admin/TeamBattleAdmin";
import PromoVideoAdmin from "@/components/admin/PromoVideoAdmin";
import AdminOverview, { maskEmail } from "@/components/admin/AdminOverview";
import ScheduledCallAdmin from "@/components/admin/ScheduledCallAdmin";
import ListenRepeatAnalytics from "@/components/admin/listen-repeat/ListenRepeatAnalytics";
import WebzineListeningAnalytics from "@/components/admin/webzine-listening/WebzineListeningAnalytics";
import NotificationSender from "@/components/admin/NotificationSender";
import HomeworkStatusPanel from "@/components/admin/HomeworkStatusPanel";
import GameUiThemeAdmin from "@/components/admin/GameUiThemeAdmin";
import UsageGuideButton from "@/components/help/UsageGuide";
import GrowthChart from "@/components/reports/GrowthChart";
import TextbookStudyPanel from "@/components/reports/TextbookStudyPanel";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link, useNavigate } from "react-router-dom";
import {
  Users, UserCheck, Gamepad2, BookOpen, Shield,
  ChevronRight, Star, AlertCircle, BarChart2,
  GraduationCap, CheckCircle2, XCircle, Clock, Heart,
  ChevronDown, ChevronUp, Eye, Phone, PhoneIncoming, Bell,
  TrendingUp, Trophy, Target, Video,
  RefreshCw, LayoutDashboard, Activity, FileText, Brain, Headphones, ClipboardList, BookOpenCheck, Palette
} from "lucide-react";
import { motion } from "framer-motion";
import { useI18n } from "@/lib/i18n";
// AdminDashboard

// ─── 상수 ────────────────────────────────────────────────────────────────────
const ADMIN_EMAILS = ["henry7113@gmail.com"];

const GAME_LABELS = {
  "image-click":"이미지 클릭","card-flip":"카드 뒤집기","typing":"타이핑",
  "spelling":"스펠링","fill-blank":"빈칸채우기","sentence-order":"문장나열",
  "pattern":"패턴변환","timed-quiz":"시간제한퀴즈","pattern-training":"패턴훈련","shadowing":"쉐도잉",
};

const ROLE_LABELS = { admin:"관리자", instructor:"강사", learner:"학생", parent:"학부모", guest:"게스트" };

function Badge({ children, color = "gray" }) {
  const map = {
    green:"bg-green-100 text-green-700 border border-green-200",
    red:"bg-red-100 text-red-600 border border-red-200",
    amber:"bg-amber-100 text-amber-700 border border-amber-200",
    blue:"bg-blue-100 text-blue-600 border border-blue-200",
    purple:"bg-purple-100 text-purple-700 border border-purple-200",
    rose:"bg-rose-100 text-rose-600 border border-rose-200",
    gray:"bg-gray-100 text-gray-600 border border-gray-200",
  };
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${map[color]||map.gray}`}>{children}</span>;
}

function StarRating({ rating }) {
  return (
    <span className="text-amber-400 text-sm">
      {"★".repeat(Math.round(rating))}{"☆".repeat(5 - Math.round(rating))}
    </span>
  );
}

function EmptyState({ icon: Icon, message }) {
  return (
    <div className="py-10 flex flex-col items-center gap-3 text-muted-foreground">
      <motion.img
        src="https://pub-02149d5eba074d778bfdc75f5af1933f.r2.dev/logo/Character%20Mainsu3.png"
        alt="고고 - 생각중"
        className="w-32 h-auto mx-auto mb-1"
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
      />
      <p className="text-sm">{message}</p>
    </div>
  );
}

// ─── 메인 ────────────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const { user } = useOutletContext();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [searchTerm,   setSearchTerm]   = useState("");
  const [roleFilter,   setRoleFilter]   = useState("all");
  const [selectedUser, setSelectedUser] = useState(null);
  const [editRole,     setEditRole]     = useState("");
  const [editLevel,    setEditLevel]    = useState("");
  const [expandedId,   setExpandedId]   = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showReject,   setShowReject]   = useState(false);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rankType,     setRankType]     = useState("score");
  const [notifyTarget, setNotifyTarget] = useState("all");
  const [notifyTitle,  setNotifyTitle]  = useState("");
  const [notifyMsg,    setNotifyMsg]    = useState("");
  const [notifySent,   setNotifySent]   = useState(false);
  const [activeTab,    setActiveTab]    = useState("overview");
  const [lastUpdated,  setLastUpdated]  = useState(new Date());

  // 상단 「📞 예약 전화 현황」 버튼 → sched-calls 탭 열고 패널로 스크롤
  const tabsRef          = useRef(null);
  const schedCallsRef    = useRef(null);
  const [schedJump, setSchedJump] = useState(0);

  const openScheduledCalls = () => {
    setActiveTab("sched-calls");
    setSchedJump((n) => n + 1);
  };

  useEffect(() => {
    if (!schedJump) return;
    let raf = 0;
    const timerId = setTimeout(() => {
      raf = requestAnimationFrame(() => {
        const el = schedCallsRef.current || tabsRef.current;
        if (el && el.scrollIntoView) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    }, 60);
    return () => { clearTimeout(timerId); cancelAnimationFrame(raf); };
  }, [schedJump]);

  // ═══ 쿼리 ═══════════════════════════════════════════════════════════════════
  const Q = { staleTime: 60000, refetchOnWindowFocus: false };

  // 항상 로드 (승인관리, 헤더 통계에 필요)
  const { data: profiles      = [] } = useQuery({ queryKey:["admin-profiles"],       queryFn:()=>base44.entities.UserProfile.list("-created_date", 500),     ...Q });
  const { data: instrProfiles = [] } = useQuery({ queryKey:["admin-instr-profiles"], queryFn:()=>base44.entities.InstructorProfile.list("-submitted_at",100), ...Q });
  // parentProfiles는 별도 쿼리 없이 profiles에서 파생
  const parentProfiles = profiles.filter(p => p.primary_role === "parent");

  // 탭 클릭 시에만 로드
  const needsHeavy    = ["overview","students","ranking","gamestats","growth"].includes(activeTab);
  const needsBuddy    = ["instructors"].includes(activeTab);
  const needsReviews  = activeTab === "reviews" || activeTab === "gamestats";
  const needsHw       = activeTab === "students";
  const needsAtt      = activeTab === "students";

  const { data: learningResults= [] } = useQuery({ queryKey:["admin-results"],        queryFn:()=>base44.entities.LearningResult.list("-played_at",300),        enabled: needsHeavy && profiles.length > 0,   ...Q });
  const { data: buddyLinks     = [] } = useQuery({ queryKey:["admin-buddy-links"],    queryFn:()=>base44.entities.BuddyStudentLink.filter({status:"accepted"}), enabled: needsBuddy,                           ...Q });
  const { data: hwCompletions  = [] } = useQuery({ queryKey:["admin-hw-completions"], queryFn:()=>base44.entities.HomeworkCompletion.list("-completed_at",200), enabled: needsHw && profiles.length > 0,      ...Q });
  const { data: gameReviews    = [] } = useQuery({ queryKey:["admin-reviews"],        queryFn:()=>base44.entities.GameReview.list("-played_at",200),            enabled: needsReviews,                         ...Q });
  const { data: attendances    = [] } = useQuery({ queryKey:["admin-attendances"],    queryFn:()=>base44.entities.Attendance.list("-class_date",200),           enabled: needsAtt && profiles.length > 0,     ...Q });

  // 새로고침: 관리자 데이터 다시 조회
  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-profiles"] });
    queryClient.invalidateQueries({ queryKey: ["admin-instr-profiles"] });
    queryClient.invalidateQueries({ queryKey: ["admin-results"] });
    queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
    queryClient.invalidateQueries({ queryKey: ["admin-buddy-links"] });
    queryClient.invalidateQueries({ queryKey: ["admin-hw-completions"] });
    queryClient.invalidateQueries({ queryKey: ["admin-attendances"] });
    setLastUpdated(new Date());
  };

  // ═══ 파생 데이터 ═══════════════════════════════════════════════════════════
  const todayStr     = new Date().toISOString().split("T")[0];
  const todayActive  = profiles.filter(p => p.last_active_date === todayStr).length;
  const learners     = profiles.filter(p => p.primary_role === "learner");
  const instructors  = profiles.filter(p => p.primary_role === "instructor");
  const parents      = profiles.filter(p => p.primary_role === "parent");
  const pendingInstr  = instrProfiles.filter(p => p.approval_status === "pending");
  const pendingParent = parentProfiles.filter(p => p.approval_status === "pending");
  const totalPending  = pendingInstr.length + pendingParent.length;
  const todayLearnerIds = new Set(learningResults.filter(r => r.played_at?.startsWith(todayStr)).map(r => r.user_id));
  const todayLearnersCount = todayLearnerIds.size;

  // 게임별 통계
  const gameStats = {};
  learningResults.forEach(r => {
    const g = r.game_type || "unknown";
    if (!gameStats[g]) gameStats[g] = { count:0, scores:[], ratings:[] };
    gameStats[g].count++;
    gameStats[g].scores.push(r.score || 0);
  });
  gameReviews.forEach(r => {
    const g = r.game_type || "unknown";
    if (!gameStats[g]) gameStats[g] = { count:0, scores:[], ratings:[] };
    gameStats[g].ratings.push(r.rating || 0);
  });
  const gameStatList = Object.entries(gameStats)
    .map(([type, data]) => ({
      type,
      label: GAME_LABELS[type] || type,
      count: data.count,
      avgScore: data.scores.length > 0 ? Math.round(data.scores.reduce((a,b)=>a+b,0)/data.scores.length) : 0,
      avgRating: data.ratings.length > 0 ? (data.ratings.reduce((a,b)=>a+b,0)/data.ratings.length).toFixed(1) : "-",
    }))
    .sort((a,b) => b.count - a.count);

  // 랭킹 데이터
  const rankData = (() => {
    if (rankType === "score") {
      return [...learners].sort((a,b)=>(b.total_score||0)-(a.total_score||0)).slice(0,10)
        .map(l=>({ name:l.display_name, value:`${(l.total_score||0).toLocaleString()}점`, sub:`정확도 ${l.accuracy_word||0}%` }));
    }
    if (rankType === "accuracy") {
      return [...learners].filter(l=>l.accuracy_word>0).sort((a,b)=>(b.accuracy_word||0)-(a.accuracy_word||0)).slice(0,10)
        .map(l=>({ name:l.display_name, value:`${l.accuracy_word||0}%`, sub:`총 ${learningResults.filter(r=>r.user_id===l.user_id).length}회 플레이` }));
    }
    if (rankType === "streak") {
      return [...learners].sort((a,b)=>(b.streak_days||0)-(a.streak_days||0)).slice(0,10)
        .map(l=>({ name:l.display_name, value:`${l.streak_days||0}일 연속`, sub:`총점 ${(l.total_score||0).toLocaleString()}점` }));
    }
    if (rankType === "weekly") {
      const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate()-7);
      const weekMap = {};
      learningResults.filter(r=>r.played_at && new Date(r.played_at)>=weekAgo).forEach(r=>{
        weekMap[r.user_id] = (weekMap[r.user_id]||0) + 1;
      });
      return Object.entries(weekMap).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([uid,count])=>{
        const p = learners.find(l=>l.user_id===uid);
        return { name:p?.display_name||uid, value:`${count}회`, sub:`이번 주 게임 횟수` };
      });
    }
    return [];
  })();

  // 필터된 회원
  const filteredProfiles = profiles.filter(p => {
    const matchSearch = !searchTerm ||
      (p.display_name||"").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.email||"").toLowerCase().includes(searchTerm.toLowerCase());
    const matchRole = roleFilter === "all" || p.primary_role === roleFilter;
    return matchSearch && matchRole;
  });

  // ═══ 뮤테이션 ══════════════════════════════════════════════════════════════
  const approveInstr = useMutation({
    mutationFn: async (profile) => {
      await base44.entities.InstructorProfile.update(profile.id, {
        ...profile, approval_status:"approved", approved_at:new Date().toISOString(), approved_by:user.id,
      });
      const ups = await base44.entities.UserProfile.filter({ user_id: profile.user_id });
      if (ups.length > 0) await base44.entities.UserProfile.update(ups[0].id, { approval_status:"approved", is_buddy:true, buddy_approved:true });
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey:["admin-instr-profiles"] }); queryClient.invalidateQueries({ queryKey:["admin-profiles"] }); },
  });

  const rejectInstr = useMutation({
    mutationFn: async ({ profile, reason }) => {
      await base44.entities.InstructorProfile.update(profile.id, {
        ...profile, approval_status:"rejected", rejected_at:new Date().toISOString(), reject_reason:reason,
      });
      const ups = await base44.entities.UserProfile.filter({ user_id: profile.user_id });
      if (ups.length > 0) await base44.entities.UserProfile.update(ups[0].id, { approval_status:"rejected", buddy_approved:false });
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey:["admin-instr-profiles"] }); setShowReject(false); setRejectTarget(null); setRejectReason(""); },
  });

  const approveParent = useMutation({
    mutationFn: async (profile) => base44.entities.UserProfile.update(profile.id, { approval_status:"approved", parent_approved:true }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey:["admin-profiles"] }),
  });

  const rejectParent = useMutation({
    mutationFn: async ({ profile, reason }) => base44.entities.UserProfile.update(profile.id, { approval_status:"rejected", reject_reason:reason }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey:["admin-profiles"] }); setShowReject(false); setRejectTarget(null); setRejectReason(""); },
  });

  const updateUser = useMutation({
    mutationFn: ({ id, data }) => base44.entities.UserProfile.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey:["admin-profiles"] }); setSelectedUser(null); },
  });

  // ═══ 접근 제한 ═════════════════════════════════════════════════════════════
  const isAdmin = ADMIN_EMAILS.includes(user?.email) || user?.role==="admin" || user?.primary_role==="admin";
  if (!isAdmin) return (
    <div className="max-w-lg mx-auto px-4 py-24 text-center">
      <AlertCircle className="w-16 h-16 mx-auto text-destructive mb-4" />
      <h2 className="text-2xl font-black text-primary mb-2">접근 권한 없음</h2>
      <p className="text-muted-foreground">최고관리자 전용 페이지입니다.</p>
    </div>
  );

  // ─── 강사 프로필 카드 ─────────────────────────────────────────────────────
  function InstrProfileCard({ profile }) {
    const expanded = expandedId === profile.id;
    return (
      <Card className="rounded-2xl overflow-hidden">
        <div className="p-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center font-bold text-primary text-lg flex-shrink-0">
              {(profile.full_name||"?")[0]}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="font-bold text-primary">{profile.full_name}</span>
                <Badge color={profile.approval_status==="approved"?"green":profile.approval_status==="rejected"?"red":"amber"}>
                  {profile.approval_status==="approved"?"승인됨":profile.approval_status==="rejected"?"거절됨":"대기중"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{profile.email}</p>
              <div className="flex flex-wrap gap-1 mt-2">
                {(profile.specialties||[]).slice(0,3).map(sp=>(
                  <span key={sp} className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">{sp}</span>
                ))}
              </div>
              <div className="flex gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                {profile.phone      && <span className="flex items-center gap-1"><Phone className="w-3 h-3"/>{profile.phone}</span>}
                {profile.edu_school && <span className="flex items-center gap-1"><BookOpen className="w-3 h-3"/>{profile.edu_school}</span>}
                {profile.submitted_at && <span className="flex items-center gap-1"><Clock className="w-3 h-3"/>{profile.submitted_at?.slice(0,10)}</span>}
              </div>
            </div>
            <div className="flex flex-col gap-2 items-end flex-shrink-0">
              {profile.approval_status === "pending" && (
                <>
                  <Button size="sm" className="rounded-xl bg-green-500 hover:bg-green-600 text-white gap-1 text-xs"
                    onClick={()=>approveInstr.mutate(profile)} disabled={approveInstr.isPending}>
                    <CheckCircle2 className="w-3 h-3"/> 승인
                  </Button>
                  <Button size="sm" variant="outline" className="rounded-xl border-red-300 text-red-500 hover:bg-red-50 gap-1 text-xs"
                    onClick={()=>{ setRejectTarget({profile,type:"instructor"}); setShowReject(true); }}>
                    <XCircle className="w-3 h-3"/> 거절
                  </Button>
                </>
              )}
              {profile.approval_status === "rejected" && (
                <Button size="sm" className="rounded-xl bg-green-500 hover:bg-green-600 text-white gap-1 text-xs"
                  onClick={()=>approveInstr.mutate(profile)}>
                  <CheckCircle2 className="w-3 h-3"/> 재승인
                </Button>
              )}
              <Button size="sm" variant="ghost" className="rounded-xl gap-1 text-xs"
                onClick={()=>setExpandedId(expanded?null:profile.id)}>
                {expanded?<><ChevronUp className="w-3 h-3"/>접기</>:<><Eye className="w-3 h-3"/>상세</>}
              </Button>
            </div>
          </div>
          {expanded && (
            <div className="mt-4 pt-4 border-t space-y-3">
              {profile.bio && (
                <div>
                  <p className="text-xs font-bold text-primary mb-1">자기소개</p>
                  <p className="text-xs text-foreground/80 bg-muted rounded-xl p-3 leading-relaxed">{profile.bio}</p>
                </div>
              )}
              {profile.edu_school && (
                <div>
                  <p className="text-xs font-bold text-primary mb-1">학력</p>
                  <p className="text-xs bg-muted rounded-xl p-3">
                    {profile.edu_school}{profile.edu_major&&` · ${profile.edu_major}`}{profile.edu_degree&&` · ${profile.edu_degree}`}
                  </p>
                </div>
              )}
              {(profile.careers||[]).filter(c=>c.company).length > 0 && (
                <div>
                  <p className="text-xs font-bold text-primary mb-1">경력</p>
                  {profile.careers.filter(c=>c.company).map((c,i)=>(
                    <div key={i} className="text-xs bg-muted rounded-xl p-2 mb-1">
                      <span className="font-semibold">{c.company}</span>
                      {c.role&&<span className="text-muted-foreground ml-2">{c.role}</span>}
                      {c.period&&<span className="text-muted-foreground ml-2">({c.period})</span>}
                    </div>
                  ))}
                </div>
              )}
              {(profile.certs||[]).filter(c=>c.name).length > 0 && (
                <div>
                  <p className="text-xs font-bold text-primary mb-1">자격증</p>
                  <div className="flex flex-wrap gap-2">
                    {profile.certs.filter(c=>c.name).map((c,i)=>(
                      <span key={i} className="text-xs px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
                        {c.name}{c.score&&` (${c.score})`}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {profile.approval_status==="rejected" && profile.reject_reason && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                  <p className="text-xs font-bold text-red-600 mb-1">거절 사유</p>
                  <p className="text-xs text-red-600">{profile.reject_reason}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>
    );
  }

  // ─── 학생 상세 모달 내용 ──────────────────────────────────────────────────
  function StudentDetail({ learner }) {
    const results    = learningResults.filter(r => r.user_id === learner.user_id);
    const hws        = hwCompletions.filter(c => c.learner_id === learner.user_id);
    const atts       = attendances.filter(a => a.learner_id === learner.user_id);
    const avgScore   = results.length > 0 ? Math.round(results.reduce((s,r)=>s+(r.score||0),0)/results.length) : 0;
    const wrongMap   = {};
    results.forEach(r=>(r.wrong_words||[]).forEach(w=>{wrongMap[w]=(wrongMap[w]||0)+1}));
    const topWrong   = Object.entries(wrongMap).sort((a,b)=>b[1]-a[1]).slice(0,8);
    const gameMap    = {};
    results.forEach(r=>{ gameMap[r.game_type]=(gameMap[r.game_type]||0)+1; });
    const presentDays = atts.filter(a=>a.status==="present").length;

    const sorted = [...results].sort((a,b)=>b.played_at?.localeCompare(a.played_at));
    const r10 = sorted.slice(0,10).map(r=>r.score||0);
    const p10 = sorted.slice(10,20).map(r=>r.score||0);
    const r10avg = r10.length>0 ? Math.round(r10.reduce((a,b)=>a+b,0)/r10.length) : 0;
    const p10avg = p10.length>0 ? Math.round(p10.reduce((a,b)=>a+b,0)/p10.length) : r10avg;
    const trend  = r10avg - p10avg;

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { label:"총 게임",   value:`${results.length}회`,          color:"text-primary"   },
            { label:"평균 점수", value:`${avgScore}점`,                 color:"text-green-600" },
            { label:"정확도",    value:`${learner.accuracy_word||0}%`,  color:"text-purple-600"},
            { label:"연속 학습", value:`${learner.streak_days||0}일`,   color:"text-amber-600" },
          ].map(s=>(
            <div key={s.label} className="bg-muted rounded-xl p-3 text-center">
              <div className={`text-lg font-black ${s.color}`}>{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>

        <div className="bg-muted rounded-xl p-3">
          <p className="text-xs font-bold text-primary mb-2">실력 향상 분석</p>
          <div className="flex items-center gap-3">
            <div className="text-center"><div className="text-sm font-black text-primary">{p10avg}점</div><div className="text-xs text-muted-foreground">이전 10회</div></div>
            <div className={`flex-1 text-center font-black text-lg ${trend>0?"text-green-600":trend<0?"text-red-500":"text-gray-500"}`}>
              {trend>0?`▲ +${trend}`:trend<0?`▼ ${trend}`:"➡ 유지"}
            </div>
            <div className="text-center"><div className="text-sm font-black text-primary">{r10avg}점</div><div className="text-xs text-muted-foreground">최근 10회</div></div>
          </div>
        </div>

        {Object.keys(gameMap).length > 0 && (
          <div>
            <p className="text-xs font-bold text-primary mb-2">게임별 참여 횟수</p>
            <div className="space-y-1">
              {Object.entries(gameMap).sort((a,b)=>b[1]-a[1]).map(([type,count])=>{
                const maxC = Math.max(...Object.values(gameMap));
                return (
                  <div key={type} className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground w-20 truncate">{GAME_LABELS[type]||type}</span>
                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary/60 rounded-full" style={{width:`${(count/maxC)*100}%`}}/>
                    </div>
                    <span className="text-xs font-bold text-primary w-6 text-right">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {topWrong.length > 0 && (
          <div>
            <p className="text-xs font-bold text-primary mb-2">자주 틀리는 단어</p>
            <div className="flex flex-wrap gap-2">
              {topWrong.map(([w,c])=>(
                <span key={w} className={`text-xs px-2 py-1 rounded-full font-semibold ${c>=3?"bg-red-100 text-red-700":c>=2?"bg-amber-100 text-amber-700":"bg-gray-100 text-gray-600"}`}>
                  {w} ({c}회)
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-muted rounded-xl p-3">
            <p className="text-xs font-bold text-primary mb-1">숙제 완료</p>
            <div className="text-xl font-black text-green-600">{hws.length}개</div>
          </div>
          <div className="bg-muted rounded-xl p-3">
            <p className="text-xs font-bold text-primary mb-1">출석</p>
            <div className="text-xl font-black text-blue-600">{presentDays}/{atts.length}일</div>
          </div>
        </div>

        <div className="border-t pt-3 space-y-2">
          <p className="text-sm font-bold text-primary">관리자 설정</p>
          <Select value={editRole} onValueChange={setEditRole}>
            <SelectTrigger className="rounded-xl"><SelectValue placeholder="역할 변경"/></SelectTrigger>
            <SelectContent>
              <SelectItem value="admin">관리자</SelectItem>
              <SelectItem value="instructor">강사</SelectItem>
              <SelectItem value="learner">학생</SelectItem>
              <SelectItem value="parent">학부모</SelectItem>
            </SelectContent>
          </Select>
          {editRole === "learner" && (
            <Select value={editLevel} onValueChange={setEditLevel}>
              <SelectTrigger className="rounded-xl"><SelectValue placeholder="레벨 변경"/></SelectTrigger>
              <SelectContent>
                {Array.from({length:10},(_,i)=>(
                  <SelectItem key={i+1} value={String(i+1)}>Lv.{i+1}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button onClick={()=>updateUser.mutate({id:learner.id,data:{primary_role:editRole,...(editRole==="learner"&&{level:parseInt(editLevel)})}})}
            disabled={updateUser.isPending||!editRole}
            className="w-full rounded-xl bg-primary hover:bg-primary/90 text-white">
            {updateUser.isPending?"저장 중...":"저장하기"}
          </Button>
        </div>
      </div>
    );
  }

  // ═══ 렌더 ══════════════════════════════════════════════════════════════════
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

      {/* 헤더 */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-[#0d2240] flex items-center justify-center text-white shadow-lg">
            <Shield className="w-6 h-6"/>
          </div>
          <div>
            <h1 className="text-2xl font-black text-primary">영고클릭 관리자 대시보드</h1>
            <p className="text-muted-foreground text-sm">영고클릭 회원, 학습, 게임, 문제 및 운영 현황을 관리합니다.</p>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {/* ❓ 사용법 — 지금 열린 탭(테마·강사·예약전화·회원)에 맞는 순서를 보여 준다 */}
          <UsageGuideButton
            guideId={activeTab === "theme" ? "admin-theme" : "admin"}
            testId="admin-usage-guide"
          />
          {/* 📞 예약 전화 현황 — 모바일·PC 모두 맨 위에서 바로 열기 */}
          <button
            type="button"
            onClick={openScheduledCalls}
            aria-label="예약 전화 현황 열기"
            className={`order-first sm:order-none inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl font-bold text-sm shadow-md transition-all active:scale-[0.98] border-2 text-white
              ${activeTab === "sched-calls"
                ? "bg-emerald-700 border-emerald-800 ring-2 ring-emerald-300"
                : "bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 border-emerald-600/40"}`}
          >
            <span className="relative flex items-center justify-center w-2.5 h-2.5">
              <span className="absolute inline-flex w-full h-full rounded-full bg-lime-300 opacity-75 animate-ping"/>
              <span className="relative inline-flex w-2.5 h-2.5 rounded-full bg-lime-300 ring-1 ring-white/70"/>
            </span>
            <PhoneIncoming className="w-4 h-4"/>
            <span className="whitespace-nowrap">예약 전화 현황</span>
            <span className="text-[10px] font-black tracking-wider px-1.5 py-0.5 rounded bg-white/20">LIVE</span>
            <ChevronRight className="w-4 h-4 opacity-80"/>
          </button>
          <span className="text-xs text-muted-foreground hidden sm:inline">
            마지막 갱신 {lastUpdated.toLocaleTimeString("ko-KR")}
          </span>
          <Button variant="outline" size="sm" className="rounded-xl gap-2" onClick={handleRefresh}>
            <RefreshCw className="w-4 h-4"/> 새로고침
          </Button>
          {totalPending > 0 && (
            <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 border border-amber-300 rounded-2xl">
              <Bell className="w-5 h-5 text-amber-500 animate-bounce"/>
              <span className="text-sm font-bold text-amber-700">승인 대기 {totalPending}건</span>
            </div>
          )}
          <Link to="/admin/game-content"
            className="flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/20 rounded-2xl hover:bg-primary/20 transition-colors">
            <BookOpen className="w-4 h-4 text-primary"/>
            <span className="text-sm font-bold text-primary">게임 교재 관리</span>
          </Link>
          <Link to="/admin/webzines"
            className="flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/20 rounded-2xl hover:bg-primary/20 transition-colors">
            <BookOpen className="w-4 h-4 text-primary"/>
            <span className="text-sm font-bold text-primary">웹교재 관리</span>
          </Link>
          <Link to="/admin/listening-textbooks"
            className="flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/20 rounded-2xl hover:bg-primary/20 transition-colors">
            <Headphones className="w-4 h-4 text-primary"/>
            <span className="text-sm font-bold text-primary">듣기교재 관리</span>
          </Link>
        </div>
      </div>

      {/* 핵심 숫자 카드 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 mb-8">
        {[
          { icon:Users,         label:"전체 회원",  value:profiles.length,       desc:"영고클릭 가입 전체",   color:"text-primary",    bg:"bg-primary/10"   },
          { icon:UserCheck,     label:"오늘 접속",  value:todayActive,            desc:"오늘 접속한 회원",     color:"text-green-600",  bg:"bg-green-100"    },
          { icon:BookOpen,      label:"학생",       value:learners.length,        desc:"학생 역할 회원",      color:"text-purple-600", bg:"bg-purple-100"  },
          { icon:Heart,         label:"학부모",     value:parents.length,         desc:"학부모 역할 회원",    color:"text-rose-500",   bg:"bg-rose-100"     },
          { icon:GraduationCap, label:"강사",       value:instructors.length,     desc:"강사 역할 회원",      color:"text-blue-600",   bg:"bg-blue-100"     },
          { icon:Clock,         label:"승인 대기",  value:totalPending,           desc:"승인 대기 중",        color:"text-amber-600",  bg:"bg-amber-100"    },
          { icon:TrendingUp,    label:"오늘 학습자", value:todayLearnersCount,     desc:"오늘 학습한 사용자",   color:"text-teal-600",   bg:"bg-teal-100"     },
          { icon:Activity,      label:"현재 접속자", value:"-",                   desc:"실시간 미지원",       color:"text-slate-500",  bg:"bg-slate-100"    },
        ].map(s=>(
          <Card key={s.label} className="p-4 rounded-2xl hover:shadow-md transition-shadow">
            <div className={`w-9 h-9 rounded-xl ${s.bg} flex items-center justify-center mb-2`}>
              <s.icon className={`w-4 h-4 ${s.color}`}/>
            </div>
            <div className={`text-xl font-black ${s.color}`}>{s.value}</div>
            <div className="text-xs font-semibold text-foreground/80">{s.label}</div>
            <div className="text-[11px] text-muted-foreground mt-0.5">{s.desc}</div>
          </Card>
        ))}
      </div>

      {/* 탭 - 사이드바 레이아웃 */}
      <Tabs ref={tabsRef} value={activeTab} onValueChange={(v) => { if (v === "news") { navigate("/admin/news"); } else if (v === "webzines") { navigate("/admin/webzines"); } else if (v === "game-content") { navigate("/admin/game-content"); } else if (v === "ai-content") { navigate("/admin/ai-content"); } else if (v === "listening-textbooks") { navigate("/admin/listening-textbooks"); } else setActiveTab(v); }} className="flex flex-col lg:flex-row gap-6 [&>*:not(:first-child)]:flex-1 [&>*:not(:first-child)]:min-w-0">
        {/* 왼쪽 메뉴 — 상단 정렬, 길면 패널 내 스크롤 */}
        <TabsList className="flex flex-row lg:flex-col h-auto w-full gap-1 bg-white border border-border rounded-2xl p-2 overflow-x-auto lg:overflow-visible lg:overflow-y-auto lg:w-56 lg:flex-shrink-0 lg:self-start lg:justify-start lg:items-stretch lg:max-h-[calc(100vh-220px)]">
          <TabsTrigger value="overview"     className="gap-2 justify-start w-full whitespace-nowrap"><LayoutDashboard className="w-4 h-4"/> 전체 현황</TabsTrigger>
          <TabsTrigger value="theme"        className="gap-2 justify-start w-full whitespace-nowrap" data-testid="admin-tab-theme"><Palette className="w-4 h-4"/> 게임 UI 테마</TabsTrigger>
          <TabsTrigger value="sched-calls"   className="gap-2 justify-start w-full whitespace-nowrap"><PhoneIncoming    className="w-4 h-4"/> 예약 전화 현황</TabsTrigger>
          <TabsTrigger value="webzines"     className="gap-2 justify-start w-full whitespace-nowrap"><BookOpen        className="w-4 h-4"/> 웹교재 관리</TabsTrigger>
          <TabsTrigger value="promovideo"   className="gap-2 justify-start w-full whitespace-nowrap"><Video           className="w-4 h-4"/> 홍보영상 관리</TabsTrigger>
          <TabsTrigger value="game-content" className="gap-2 justify-start w-full whitespace-nowrap"><BookOpen        className="w-4 h-4"/> 게임 교재 관리</TabsTrigger>
          <TabsTrigger value="ai-content"   className="gap-2 justify-start w-full whitespace-nowrap"><Brain           className="w-4 h-4"/> AI 교재 문제 만들기</TabsTrigger>
          <TabsTrigger value="listening-textbooks" className="gap-2 justify-start w-full whitespace-nowrap"><Headphones className="w-4 h-4"/> 듣기교재 관리</TabsTrigger>
          <TabsTrigger value="listen-analytics" className="gap-2 justify-start w-full whitespace-nowrap"><BarChart2        className="w-4 h-4"/> 듣기 학습 분석</TabsTrigger>
          <TabsTrigger value="webzine-listening-analytics" className="gap-2 justify-start w-full whitespace-nowrap"><BookOpen className="w-4 h-4"/> 교재 듣기 분석</TabsTrigger>
          <TabsTrigger value="students"     className="gap-2 justify-start w-full whitespace-nowrap"><BookOpen         className="w-4 h-4"/> 학생 관리</TabsTrigger>
          <TabsTrigger value="homework"     className="gap-2 justify-start w-full whitespace-nowrap"><ClipboardList   className="w-4 h-4"/> {t("hw.tab")}</TabsTrigger>
          <TabsTrigger value="growth"       className="gap-2 justify-start w-full whitespace-nowrap"><TrendingUp      className="w-4 h-4"/> {t("growth.tab")}</TabsTrigger>
          <TabsTrigger value="textbooks"    className="gap-2 justify-start w-full whitespace-nowrap"><BookOpenCheck   className="w-4 h-4"/> {t("tbk.tab")}</TabsTrigger>
          <TabsTrigger value="instructors"  className="gap-2 justify-start w-full whitespace-nowrap"><GraduationCap    className="w-4 h-4"/> 강사 관리</TabsTrigger>
          <TabsTrigger value="ranking"      className="gap-2 justify-start w-full whitespace-nowrap"><Trophy           className="w-4 h-4"/> 랭킹 관리</TabsTrigger>
          <TabsTrigger value="gamestats"    className="gap-2 justify-start w-full whitespace-nowrap"><Gamepad2         className="w-4 h-4"/> 게임 통계</TabsTrigger>
          <TabsTrigger value="approval"    className="gap-2 justify-start w-full whitespace-nowrap relative">
            <CheckCircle2 className="w-4 h-4"/> 승인 관리
            {totalPending > 0 && (
              <span className="ml-auto w-5 h-5 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center">{totalPending}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="reviews"      className="gap-2 justify-start w-full whitespace-nowrap"><Star             className="w-4 h-4"/> 후기 · 신고</TabsTrigger>
          <TabsTrigger value="notify"       className="gap-2 justify-start w-full whitespace-nowrap"><Bell              className="w-4 h-4"/> 알림 발송</TabsTrigger>
          <TabsTrigger value="news"         className="gap-2 justify-start w-full whitespace-nowrap"><FileText          className="w-4 h-4"/> 공지사항 관리</TabsTrigger>
          <TabsTrigger value="teambattle"   className="gap-2 justify-start w-full whitespace-nowrap"><Gamepad2          className="w-4 h-4"/> 팀전 관리</TabsTrigger>
          <TabsTrigger value="users"        className="gap-2 justify-start w-full whitespace-nowrap"><Users             className="w-4 h-4"/> 전체 회원</TabsTrigger>
        </TabsList>

        {/* ── 전체 현황 ── */}
        <TabsContent value="theme">
          <GameUiThemeAdmin user={user} />
        </TabsContent>

        <TabsContent value="overview">
          <AdminOverview profiles={profiles} learningResults={learningResults} todayStr={todayStr} />
        </TabsContent>

        {/* ── 예약 전화 실시간 현황 ── */}
        <TabsContent value="sched-calls" ref={schedCallsRef} className="scroll-mt-20">
          <ScheduledCallAdmin />
        </TabsContent>

        {/* ── 승인 관리 ── */}
        <TabsContent value="approval">
          <Tabs defaultValue="instr-pending">
            <TabsList className="mb-4">
              <TabsTrigger value="instr-pending">강사 대기 ({pendingInstr.length})</TabsTrigger>
              <TabsTrigger value="instr-approved">승인됨 ({instrProfiles.filter(p=>p.approval_status==="approved").length})</TabsTrigger>
              <TabsTrigger value="instr-rejected">거절됨 ({instrProfiles.filter(p=>p.approval_status==="rejected").length})</TabsTrigger>
              <TabsTrigger value="parent-pending">학부모 대기 ({pendingParent.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="instr-pending">
              {pendingInstr.length===0 ? <EmptyState icon={CheckCircle2} message="대기중인 강사 신청이 없습니다"/> :
                <div className="space-y-4">{pendingInstr.map(p=><InstrProfileCard key={p.id} profile={p}/>)}</div>}
            </TabsContent>
            <TabsContent value="instr-approved">
              <div className="space-y-4">{instrProfiles.filter(p=>p.approval_status==="approved").map(p=><InstrProfileCard key={p.id} profile={p}/>)}</div>
            </TabsContent>
            <TabsContent value="instr-rejected">
              <div className="space-y-4">{instrProfiles.filter(p=>p.approval_status==="rejected").map(p=><InstrProfileCard key={p.id} profile={p}/>)}</div>
            </TabsContent>
            <TabsContent value="parent-pending">
              {pendingParent.length===0 ? <EmptyState icon={Heart} message="대기중인 학부모 신청이 없습니다"/> : (
                <div className="space-y-3">
                  {pendingParent.map(p=>(
                    <Card key={p.user_id} className="rounded-2xl p-4 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-rose-100 flex items-center justify-center font-bold text-rose-600 text-lg flex-shrink-0">
                        {(p.display_name||"?")[0]}
                      </div>
                      <div className="flex-1">
                        <div className="font-bold text-primary">{p.display_name}</div>
                        <div className="text-xs text-muted-foreground">{p.email}</div>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" className="rounded-xl bg-green-500 hover:bg-green-600 text-white gap-1 text-xs"
                          onClick={()=>approveParent.mutate(p)} disabled={approveParent.isPending}>
                          <CheckCircle2 className="w-3 h-3"/> 승인
                        </Button>
                        <Button size="sm" variant="outline" className="rounded-xl border-red-300 text-red-500 text-xs"
                          onClick={()=>{ setRejectTarget({profile:p,type:"parent"}); setShowReject(true); }}>
                          <XCircle className="w-3 h-3"/> 거절
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </TabsContent>

        {/* ── 듣기 학습 분석 ── */}
        <TabsContent value="listen-analytics">
          <ListenRepeatAnalytics />
        </TabsContent>

        {/* ── 일반 교재 듣기 학습 분석 ── */}
        <TabsContent value="webzine-listening-analytics">
          <WebzineListeningAnalytics />
        </TabsContent>

        {/* ── 학생 관리 ── */}
        <TabsContent value="students">
          <div className="mb-4">
            <Input placeholder="학생 이름/이메일 검색..." value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} className="rounded-xl max-w-xs"/>
          </div>
          <Card className="rounded-2xl overflow-hidden">
            <div className="p-4 border-b flex items-center justify-between">
              <h3 className="font-bold text-primary">학생 목록 ({learners.length}명)</h3>
              <span className="text-xs text-muted-foreground">클릭 → 상세 학습현황 확인</span>
            </div>
            <div className="divide-y max-h-[600px] overflow-y-auto">
              {learners.filter(l=>!searchTerm||(l.display_name||"").toLowerCase().includes(searchTerm.toLowerCase())||(l.email||"").toLowerCase().includes(searchTerm.toLowerCase()))
                .map(learner=>{
                const results   = learningResults.filter(r=>r.user_id===learner.user_id);
                const todayGame = results.some(r=>r.played_at?.startsWith(todayStr));
                const avgScore  = results.length>0 ? Math.round(results.reduce((s,r)=>s+(r.score||0),0)/results.length) : 0;
                const isExpanded = expandedId === ("s"+learner.user_id);
                return (
                  <div key={learner.user_id}>
                    <div className="p-4 flex items-center gap-4 hover:bg-muted/50 cursor-pointer"
                      onClick={()=>setExpandedId(isExpanded?null:("s"+learner.user_id))}>
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center font-bold text-primary flex-shrink-0">
                        {(learner.display_name||"?")[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-sm text-primary">{learner.display_name||"이름없음"}</div>
                        <div className="text-xs text-muted-foreground">{maskEmail(learner.email)}</div>
                        <div className="flex gap-2 mt-1 flex-wrap">
                          {todayGame && <Badge color="green">오늘 학습</Badge>}
                          <Badge color="blue">총 {results.length}회</Badge>
                          {avgScore>0 && <Badge color={avgScore>=80?"green":avgScore>=60?"amber":"red"}>평균 {avgScore}점</Badge>}
                          {learner.streak_days>0 && <Badge color="amber">🔥{learner.streak_days}일 연속</Badge>}
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0 hidden sm:block">
                        <div className="text-sm font-black text-primary">{(learner.total_score||0).toLocaleString()}점</div>
                        <div className="text-xs text-muted-foreground">Lv.{learner.level||1}</div>
                      </div>
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0"/> : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0"/>}
                    </div>
                    {isExpanded && (
                      <div className="px-6 pb-5 bg-muted/20 border-t">
                        <div className="pt-4">
                          <StudentDetail learner={learner}/>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {learners.length===0 && <EmptyState icon={Users} message="등록된 학생이 없습니다"/>}
            </div>
          </Card>
        </TabsContent>

        {/* ── 숙제 현황 ── */}
        <TabsContent value="homework">
          <HomeworkStatusPanel learners={learners} senderName={user?.full_name || "선생님"} />
        </TabsContent>

        {/* ── 학습 상승 그래프 ── */}
        <TabsContent value="growth">
          <GrowthChart results={learningResults} learners={learners} />
        </TabsContent>

        {/* ── 교재 학습 ── */}
        <TabsContent value="textbooks">
          <TextbookStudyPanel mode="admin" learners={learners} />
        </TabsContent>

        {/* ── 랭킹 ── */}
        <TabsContent value="ranking">
          <div className="flex gap-2 mb-6 flex-wrap">
            {[["score","🏆 총점 랭킹"],["accuracy","🎯 정확도 랭킹"],["streak","🔥 연속학습 랭킹"],["weekly","📅 이번 주 학습왕"]].map(([v,label])=>(
              <button key={v} onClick={()=>setRankType(v)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${rankType===v?"bg-primary text-white border-primary":"border-border text-muted-foreground hover:border-primary/40"}`}>
                {label}
              </button>
            ))}
          </div>
          <Card className="rounded-2xl overflow-hidden">
            <div className="p-4 border-b">
              <h3 className="font-bold text-primary flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500"/>
                {rankType==="score"?"총점 랭킹 TOP 10":rankType==="accuracy"?"정확도 랭킹 TOP 10":rankType==="streak"?"연속학습 랭킹 TOP 10":"이번 주 학습왕 TOP 10"}
              </h3>
            </div>
            <div className="divide-y">
              {rankData.length===0 ? <EmptyState icon={Trophy} message="랭킹 데이터가 없습니다"/> :
                rankData.map((item,idx)=>(
                  <div key={idx} className="p-4 flex items-center gap-4">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-sm flex-shrink-0 ${
                      idx===0?"bg-amber-100 text-amber-600":idx===1?"bg-gray-100 text-gray-600":idx===2?"bg-orange-100 text-orange-600":"bg-muted text-muted-foreground"
                    }`}>
                      {idx===0?"🥇":idx===1?"🥈":idx===2?"🥉":idx+1}
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold text-sm text-primary">{item.name}</div>
                      <div className="text-xs text-muted-foreground">{item.sub}</div>
                    </div>
                    {idx === 0 && (
                      <img
                        src="https://pub-02149d5eba074d778bfdc75f5af1933f.r2.dev/logo/Character%20Mainsu4.png"
                        alt="고고 - 랭킹 1위"
                        className="w-20 h-auto flex-shrink-0"
                      />
                    )}
                    <div className={`text-lg font-black ${idx===0?"text-amber-600":idx===1?"text-gray-500":idx===2?"text-orange-500":"text-primary"}`}>
                      {item.value}
                    </div>
                  </div>
                ))
              }
            </div>
          </Card>
        </TabsContent>

        {/* ── 게임 통계 ── */}
        <TabsContent value="gamestats">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="rounded-2xl p-5">
              <h3 className="font-bold text-primary mb-4 flex items-center gap-2"><Gamepad2 className="w-5 h-5"/> 게임별 플레이 횟수</h3>
              {gameStatList.length===0 ? <EmptyState icon={Gamepad2} message="게임 기록이 없습니다"/> : (
                <div className="space-y-2">
                  {gameStatList.map(g=>{
                    const maxC = Math.max(...gameStatList.map(x=>x.count),1);
                    return (
                      <div key={g.type} className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground w-20 flex-shrink-0 truncate">{g.label}</span>
                        <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-primary/70 rounded-full" style={{width:`${(g.count/maxC)*100}%`}}/>
                        </div>
                        <span className="text-xs font-bold text-primary w-8 text-right">{g.count}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
            <Card className="rounded-2xl p-5">
              <h3 className="font-bold text-primary mb-4 flex items-center gap-2"><Target className="w-5 h-5"/> 게임별 평균점수 & 별점</h3>
              <div className="space-y-3">
                {gameStatList.map(g=>(
                  <div key={g.type} className="flex items-center gap-3 p-2 bg-muted rounded-xl">
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-primary">{g.label}</div>
                      <div className="text-xs text-muted-foreground">{g.count}회 플레이</div>
                    </div>
                    <div className="text-center">
                      <div className={`text-sm font-black ${g.avgScore>=80?"text-green-600":g.avgScore>=60?"text-amber-600":"text-red-500"}`}>{g.avgScore}점</div>
                      <div className="text-xs text-amber-500">★{g.avgRating}</div>
                    </div>
                  </div>
                ))}
                {gameStatList.length===0 && <EmptyState icon={Target} message="데이터가 없습니다"/>}
              </div>
            </Card>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
            {[
              { label:"총 게임 플레이", value:`${learningResults.length}회` },
              { label:"오늘 플레이",    value:`${learningResults.filter(r=>r.played_at?.startsWith(todayStr)).length}회` },
              { label:"총 후기 수",     value:`${gameReviews.length}개` },
              { label:"평균 별점",      value: gameReviews.length>0?`${(gameReviews.reduce((s,r)=>s+(r.rating||0),0)/gameReviews.length).toFixed(1)}★`:"없음" },
            ].map(item=>(
              <Card key={item.label} className="p-4 rounded-2xl text-center">
                <div className="text-xl font-black text-primary">{item.value}</div>
                <div className="text-xs text-muted-foreground">{item.label}</div>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* ── 후기 & 별점 ── */}
        <TabsContent value="reviews">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="rounded-2xl p-5">
              <h3 className="font-bold text-primary mb-4 flex items-center gap-2"><Star className="w-5 h-5 text-amber-500"/> 게임별 평균 별점</h3>
              {(() => {
                const ratingMap = {};
                gameReviews.forEach(r=>{ if(!ratingMap[r.game_type])ratingMap[r.game_type]=[]; ratingMap[r.game_type].push(r.rating||0); });
                const list = Object.entries(ratingMap).map(([type,ratings])=>({
                  type, label:GAME_LABELS[type]||type, avg:(ratings.reduce((a,b)=>a+b,0)/ratings.length), count:ratings.length
                })).sort((a,b)=>b.avg-a.avg);
                return list.length===0 ? <EmptyState icon={Star} message="후기가 없습니다"/> : (
                  <div className="space-y-2">
                    {list.map(g=>(
                      <div key={g.type} className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground w-20 flex-shrink-0 truncate">{g.label}</span>
                        <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-amber-400 rounded-full" style={{width:`${(g.avg/5)*100}%`}}/>
                        </div>
                        <span className="text-xs font-bold text-amber-600 w-8 text-right">{g.avg.toFixed(1)}</span>
                        <span className="text-xs text-muted-foreground">({g.count})</span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </Card>
            <Card className="rounded-2xl overflow-hidden">
              <div className="p-4 border-b">
                <h3 className="font-bold text-primary flex items-center gap-2"><Star className="w-5 h-5 text-amber-500"/> 최근 후기</h3>
              </div>
              <div className="divide-y max-h-96 overflow-y-auto">
                {gameReviews.length===0 ? <EmptyState icon={Star} message="후기가 없습니다"/> :
                  gameReviews.slice(0,20).map((r,i)=>(
                    <div key={i} className="p-4">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-primary">{r.display_name||"익명"}</span>
                          <span className="text-xs text-muted-foreground">{GAME_LABELS[r.game_type]||r.game_type}</span>
                        </div>
                        <span className="text-amber-400 text-sm">{"★".repeat(r.rating||0)}{"☆".repeat(5-(r.rating||0))}</span>
                      </div>
                      {r.comment && <p className="text-xs text-foreground/70 leading-relaxed">{r.comment}</p>}
                      <p className="text-xs text-muted-foreground mt-1">{r.played_at?.slice(0,10)}</p>
                    </div>
                  ))
                }
              </div>
            </Card>
          </div>
        </TabsContent>

        {/* ── 알림 보내기 ── */}
        <TabsContent value="notify">
          <NotificationSender profiles={profiles} />
        </TabsContent>

        {/* ── 강사 현황 ── */}
        <TabsContent value="instructors">
          <div className="space-y-4">
            {instructors.length===0 ? <EmptyState icon={GraduationCap} message="등록된 강사가 없습니다"/> :
              instructors.map(inst=>{
                const myLinks    = buddyLinks.filter(l=>l.buddy_id===inst.user_id);
                const myStudents = learners.filter(l=>myLinks.some(lk=>lk.learner_id===l.user_id));
                const instrProf  = instrProfiles.find(p=>p.user_id===inst.user_id);
                return (
                  <Card key={inst.user_id} className="rounded-2xl p-5">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center font-bold text-blue-600 text-lg flex-shrink-0">
                        {(inst.display_name||"?")[0]}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="font-bold text-primary">{inst.display_name}</span>
                          <Badge color={inst.buddy_approved?"green":"amber"}>{inst.buddy_approved?"승인된 강사":"승인 대기"}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mb-2">{inst.email}</p>
                        {instrProf?.specialties?.length>0 && (
                          <div className="flex flex-wrap gap-1">
                            {instrProf.specialties.slice(0,4).map(sp=>(
                              <span key={sp} className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">{sp}</span>
                            ))}
                          </div>
                        )}
                        {myStudents.length>0 && (
                          <div className="mt-2">
                            <p className="text-xs text-muted-foreground mb-1">담당 학생:</p>
                            <div className="flex flex-wrap gap-1">
                              {myStudents.map(s=>(
                                <span key={s.user_id} className="text-xs px-2 py-0.5 rounded-full bg-muted text-foreground">{s.display_name}</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className="text-2xl font-black text-primary">{myStudents.length}</div>
                        <div className="text-xs text-muted-foreground">담당 학생</div>
                      </div>
                    </div>
                  </Card>
                );
              })
            }
          </div>
        </TabsContent>

        {/* ── 팀전 관리 ── */}
        <TabsContent value="teambattle">
          <TeamBattleAdmin />
        </TabsContent>

        {/* ── 메인 홍보 영상 관리 ── */}
        <TabsContent value="promovideo">
          <PromoVideoAdmin />
        </TabsContent>

        {/* ── 전체 회원 ── */}
        <TabsContent value="users">
          <Card className="rounded-2xl overflow-hidden">
            <div className="p-5 border-b flex flex-wrap items-center gap-3">
              <Input placeholder="이름/이메일 검색..." value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} className="rounded-xl h-9 text-sm flex-1 min-w-40"/>
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="w-32 rounded-xl h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">전체</SelectItem>
                  <SelectItem value="learner">학생</SelectItem>
                  <SelectItem value="instructor">강사</SelectItem>
                  <SelectItem value="parent">학부모</SelectItem>
                  <SelectItem value="admin">관리자</SelectItem>
                </SelectContent>
              </Select>
              <span className="text-xs text-muted-foreground">{filteredProfiles.length}명</span>
            </div>
            <div className="divide-y max-h-[600px] overflow-y-auto">
              {filteredProfiles.length===0 ? <EmptyState icon={Users} message="검색 결과가 없습니다"/> :
                filteredProfiles.map(p=>(
                  <button key={p.user_id} onClick={()=>{ setSelectedUser(p); setEditRole(p.primary_role||"learner"); setEditLevel(String(p.level||1)); }}
                    className="w-full p-4 flex items-center gap-4 hover:bg-muted/50 transition-colors text-left">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center font-bold text-primary flex-shrink-0">
                      {(p.display_name||p.email||"?")[0].toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm text-primary">{p.display_name||"이름없음"}</div>
                      <div className="text-xs text-muted-foreground truncate">{maskEmail(p.email)}</div>
                    </div>
                    <Badge color={p.primary_role==="learner"?"green":p.primary_role==="instructor"?"blue":p.primary_role==="parent"?"rose":p.primary_role==="admin"?"red":"gray"}>
                      {ROLE_LABELS[p.primary_role]||"미설정"}
                    </Badge>
                    <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0"/>
                  </button>
                ))
              }
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── 학생/회원 상세 다이얼로그 ── */}
      <Dialog open={!!selectedUser} onOpenChange={()=>setSelectedUser(null)}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center font-bold text-primary text-sm">
                {(selectedUser?.display_name||"?")[0]}
              </div>
              {selectedUser?.display_name} 상세 정보
            </DialogTitle>
          </DialogHeader>
          {selectedUser && <StudentDetail learner={selectedUser}/>}
        </DialogContent>
      </Dialog>

      {/* ── 거절 사유 다이얼로그 ── */}
      <Dialog open={showReject} onOpenChange={setShowReject}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-red-600 flex items-center gap-2">
              <XCircle className="w-5 h-5"/>
              {rejectTarget?.type==="instructor"?"강사 신청":"학부모 신청"} 거절
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-muted rounded-xl p-3">
              <p className="text-sm font-semibold text-primary">{rejectTarget?.profile?.display_name||rejectTarget?.profile?.full_name}</p>
              <p className="text-xs text-muted-foreground">{rejectTarget?.profile?.email}</p>
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">거절 사유 *</label>
              <Textarea placeholder="거절 사유를 입력해 주세요." value={rejectReason} onChange={e=>setRejectReason(e.target.value)} rows={4} className="rounded-xl"/>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={()=>setShowReject(false)}>취소</Button>
              <Button className="flex-1 rounded-xl bg-red-500 hover:bg-red-600 text-white"
                disabled={!rejectReason||rejectInstr.isPending||rejectParent.isPending}
                onClick={()=>{
                  if(!rejectTarget) return;
                  if(rejectTarget.type==="instructor") rejectInstr.mutate({profile:rejectTarget.profile,reason:rejectReason});
                  else rejectParent.mutate({profile:rejectTarget.profile,reason:rejectReason});
                }}>
                거절하기
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}