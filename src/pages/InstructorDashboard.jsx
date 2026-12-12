import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Users, UserCheck, Target, TrendingUp, Send, ChevronRight, FileText, BookOpen, ClipboardList, Calendar,
  CheckCircle2, UserPlus, Printer, AlertCircle, BarChart2,
  Heart, Mail, Clock
} from "lucide-react";
import { motion } from "framer-motion";
import { useI18n } from "@/lib/i18n";
import HomeworkStatusPanel from "@/components/admin/HomeworkStatusPanel";
import GrowthChart from "@/components/reports/GrowthChart";
import TextbookStudyPanel from "@/components/reports/TextbookStudyPanel";

// ─── 상수 ────────────────────────────────────────────────────────────────────
const LEVEL_COLORS = {
  1: "bg-gray-100 text-gray-600",    2: "bg-blue-100 text-blue-600",
  3: "bg-green-100 text-green-600",  4: "bg-yellow-100 text-yellow-600",
  5: "bg-orange-100 text-orange-600",6: "bg-red-100 text-red-600",
  7: "bg-purple-100 text-purple-600",8: "bg-pink-100 text-pink-600",
  9: "bg-indigo-100 text-indigo-600",10:"bg-amber-100 text-amber-700"
};

const SCHOOL_LEVELS = [
  { id: "elem34",  label: "초등 3~4학년" },
  { id: "elem56",  label: "초등 5~6학년" },
  { id: "middle1", label: "중학교 1학년" },
  { id: "middle2", label: "중학교 2학년" },
  { id: "middle3", label: "중학교 3학년" },
  { id: "high",    label: "고등/수능" },
  { id: "toeic",   label: "토익" },
];

const GAME_TYPES = [
  { id: "image-click",    label: "이미지 클릭" },
  { id: "card-flip",      label: "카드 뒤집기" },
  { id: "typing",         label: "타이핑 연습" },
  { id: "spelling",       label: "스펠링 조합" },
  { id: "fill-blank",     label: "빈칸 채우기" },
  { id: "sentence-order", label: "문장 나열" },
  { id: "pattern",        label: "패턴 변환" },
  { id: "timed-quiz",     label: "시간제한 퀴즈" },
];

// ─── 서브 컴포넌트: 배지 ─────────────────────────────────────────────────────
function Badge({ children, color = "gray" }) {
  const colors = {
    green:  "bg-green-100 text-green-700 border border-green-200",
    red:    "bg-red-100 text-red-600 border border-red-200",
    amber:  "bg-amber-100 text-amber-700 border border-amber-200",
    blue:   "bg-blue-100 text-blue-600 border border-blue-200",
    purple: "bg-purple-100 text-purple-700 border border-purple-200",
    gray:   "bg-gray-100 text-gray-600 border border-gray-200",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${colors[color]}`}>
      {children}
    </span>
  );
}

// ─── 서브 컴포넌트: 빈 상태 ──────────────────────────────────────────────────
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

// ─── 메인 컴포넌트 ───────────────────────────────────────────────────────────
export default function InstructorDashboard() {
  const { user } = useOutletContext();
  const { t } = useI18n();
  const queryClient = useQueryClient();

  // ── 학습자 관련 상태
  const [selectedLearner, setSelectedLearner] = useState(null);
  const [searchTerm, setSearchTerm]           = useState("");

  // ── 숙제 관련 상태
  const [hwTitle, setHwTitle]           = useState("");
  const [hwDesc, setHwDesc]             = useState("");
  const [hwGames, setHwGames]           = useState([]);   // 복수 게임
  const [hwLevel, setHwLevel]           = useState("");
  const [hwDue, setHwDue]               = useState("");
  const [hwTarget, setHwTarget]         = useState("all"); // "all" | learner_id

  // ── 출석 관련 상태
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split("T")[0]);
  const [attMap, setAttMap]                 = useState({});  // { learner_id: "present"|"absent" }
  const [hwCheckMap, setHwCheckMap]         = useState({});  // { learner_id: bool }
  const [noteMap, setNoteMap]               = useState({});  // { learner_id: string }
  const [attSaved, setAttSaved]             = useState(false);

  // ── 학생 초대 상태
  const [inviteEmail, setInviteEmail]   = useState("");
  const [inviteMsg, setInviteMsg]       = useState("");
  const [showInvite, setShowInvite]     = useState(false);

  // ── 학부모 초대 상태
  const [parentEmail, setParentEmail]   = useState("");
  const [parentTarget, setParentTarget] = useState("");
  const [parentMsg, setParentMsg]       = useState("");
  const [showParentInvite, setShowParentInvite] = useState(false);

  // ── 피드백 상태
  const [feedbackText, setFeedbackText]   = useState("");
  const [recommendation, setRecommendation] = useState("");

  // ═══ 데이터 쿼리 ═══════════════════════════════════════════════════════════

  // 강사-학생 연결
  const { data: buddyLinks = [] } = useQuery({
    queryKey: ["buddy-links", user?.id],
    queryFn:  () => base44.entities.BuddyStudentLink.filter({ buddy_id: user?.id, status: "accepted" }),
    enabled:  !!user?.id,
  });

  // 초대 대기중인 링크
  const { data: pendingLinks = [] } = useQuery({
    queryKey: ["buddy-links-pending", user?.id],
    queryFn:  () => base44.entities.BuddyStudentLink.filter({ buddy_id: user?.id, status: "pending" }),
    enabled:  !!user?.id,
  });

  // 전체 학습자
  const { data: allLearners = [] } = useQuery({
    queryKey: ["all-learners"],
    queryFn:  () => base44.entities.UserProfile.list("-created_date", 300),
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const myLearnerIds  = buddyLinks.map(l => l.learner_id);
  const myLearners    = allLearners.filter(l => myLearnerIds.includes(l.user_id));
  const pendingIds    = pendingLinks.map(l => l.learner_id);
  const pendingLearners = allLearners.filter(l => pendingIds.includes(l.user_id));

  const filteredLearners = myLearners.filter(l =>
    !searchTerm ||
    (l.display_name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
    (l.email || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  // 숙제 목록
  const { data: homeworks = [] } = useQuery({
    queryKey: ["instructor-homeworks", user?.id],
    queryFn:  () => base44.entities.Homework.filter({ buddy_id: user?.id }, "-created_date", 30),
    enabled:  !!user?.id,
  });

  // 숙제 완료 목록
  const { data: hwCompletions = [] } = useQuery({
    queryKey: ["hw-completions", user?.id],
    queryFn:  () => base44.entities.HomeworkCompletion.list("-completed_at", 100),
    enabled:  !!user?.id,
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // 출석 데이터 (선택 날짜)
  const { data: savedAttendances = [] } = useQuery({
    queryKey: ["attendances", user?.id, attendanceDate],
    queryFn:  async () => {
      const all = await base44.entities.Attendance.filter({ class_date: attendanceDate });
      return all.filter(a => myLearnerIds.includes(a.learner_id));
    },
    enabled: !!user?.id && myLearnerIds.length > 0,
    onSuccess: (data) => {
      // DB 데이터를 로컬 상태에 반영
      const am = {}, hm = {}, nm = {};
      data.forEach(a => {
        am[a.learner_id] = a.status;
        hm[a.learner_id] = a.homework_checked;
        nm[a.learner_id] = a.note || "";
      });
      setAttMap(am); setHwCheckMap(hm); setNoteMap(nm);
    },
  });

  // 학부모 연결 목록
  const { data: parentLinks = [] } = useQuery({
    queryKey: ["parent-links", user?.id],
    queryFn:  () => base44.entities.ParentStudentLink?.filter({ instructor_id: user?.id }) ?? [],
    enabled:  !!user?.id,
  });

  // 게임 기록
  const { data: gameResults = [] } = useQuery({
    queryKey: ["game-results-instructor", user?.id],
    queryFn:  async () => {
      const all = await base44.entities.LearningResult.list("-played_at", 200);
      return all.filter(r => myLearnerIds.includes(r.user_id));
    },
    enabled: !!user?.id && myLearnerIds.length > 0,
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // ═══ 통계 ══════════════════════════════════════════════════════════════════
  const todayStr    = new Date().toISOString().split("T")[0];
  const todayActive = myLearners.filter(l => l.last_active_date === todayStr).length;
  const avgAccuracy = myLearners.length > 0
    ? Math.round(myLearners.reduce((s, l) => s + (l.accuracy_word || 0), 0) / myLearners.length) : 0;
  const pendingHwCount = homeworks.filter(hw => {
    const done = hwCompletions.filter(c => c.homework_id === hw.id).length;
    return done < myLearnerIds.length;
  }).length;

  // 학습자별 오늘 게임 여부
  const todayGameSet = new Set(
    gameResults.filter(r => r.played_at?.startsWith(todayStr)).map(r => r.user_id)
  );

  // 자주 틀린 단어 집계
  const wrongWordMap = {};
  gameResults.forEach(r => {
    (r.wrong_words || []).forEach(w => {
      wrongWordMap[w] = (wrongWordMap[w] || 0) + 1;
    });
  });
  const topWrongWords = Object.entries(wrongWordMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  // ═══ 뮤테이션 ══════════════════════════════════════════════════════════════

  // 학생 초대
  const inviteMutation = useMutation({
    mutationFn: (data) => base44.entities.BuddyStudentLink.create(data),
    onSuccess:  () => {
      queryClient.invalidateQueries({ queryKey: ["buddy-links-pending"] });
      setInviteEmail(""); setInviteMsg(""); setShowInvite(false);
    },
  });

  // 숙제 출제 (복수 게임, 복수 학생)
  const createHwMutation = useMutation({
    mutationFn: (data) => base44.entities.Homework.create(data),
    onSuccess:  () => {
      queryClient.invalidateQueries({ queryKey: ["instructor-homeworks"] });
      setHwTitle(""); setHwDesc(""); setHwGames([]);
      setHwLevel(""); setHwDue(""); setHwTarget("all");
    },
  });

  // 출석 저장
  const saveAttMutation = useMutation({
    mutationFn: async () => {
      const promises = myLearnerIds.map(lid => {
        const existing = savedAttendances.find(a => a.learner_id === lid);
        const payload = {
          buddy_id:        user.id,
          learner_id:      lid,
          class_date:      attendanceDate,
          status:          attMap[lid] || "absent",
          homework_checked:!!hwCheckMap[lid],
          note:            noteMap[lid] || "",
        };
        return existing
          ? base44.entities.Attendance.update(existing.id, payload)
          : base44.entities.Attendance.create(payload);
      });
      return Promise.all(promises);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendances"] });
      setAttSaved(true);
      setTimeout(() => setAttSaved(false), 2500);
    },
  });

  // 피드백 저장
  const saveFeedback = useMutation({
    mutationFn: (data) => base44.entities.InstructorFeedback.create(data),
    onSuccess:  () => {
      queryClient.invalidateQueries({ queryKey: ["instructor-feedbacks"] });
      setFeedbackText(""); setRecommendation(""); setSelectedLearner(null);
    },
  });

  // ═══ 핸들러 ════════════════════════════════════════════════════════════════

  function toggleGame(id) {
    setHwGames(prev => prev.includes(id) ? prev.filter(g => g !== id) : [...prev, id]);
  }

  function handleCreateHomework() {
    if (!hwTitle || hwGames.length === 0 || !user) return;
    const targetIds = hwTarget === "all" ? myLearnerIds : [hwTarget];
    createHwMutation.mutate({
      buddy_id:    user.id,
      title:       hwTitle,
      description: hwDesc,
      types:       hwGames,
      level:       hwLevel,
      due_date:    hwDue || null,
      assigned_to: targetIds,
      status:      "active",
    });
  }

  function handleInvite() {
    if (!inviteEmail || !user) return;
    inviteMutation.mutate({
      buddy_id:        user.id,
      learner_email:   inviteEmail,
      invite_message:  inviteMsg,
      status:          "pending",
    });
  }

  // 출석 카운트
  const presentCount = Object.values(attMap).filter(v => v === "present").length;
  const absentCount  = Object.values(attMap).filter(v => v === "absent").length;
  const hwDoneCount  = Object.values(hwCheckMap).filter(Boolean).length;
  const uncheckCount = myLearnerIds.length - Object.keys(attMap).length;

  // ═══ 렌더 ══════════════════════════════════════════════════════════════════
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

      {/* ── 헤더 ── */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-[#0d2240] flex items-center justify-center text-white font-black text-2xl shadow-lg">
            {(user?.full_name || user?.display_name || "T")[0]}
          </div>
          <div>
            <h1 className="text-2xl font-black text-primary">
              {user?.full_name || user?.display_name || "강사"}님 👨‍🏫
            </h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              영고 강사 대시보드 · 코리언클릭 국제교육원
            </p>
          </div>
        </div>
        <Button
          onClick={() => setShowInvite(true)}
          className="rounded-xl bg-primary hover:bg-primary/90 text-white gap-2"
        >
          <UserPlus className="w-4 h-4" /> 학생 초대하기
        </Button>
      </div>

      {/* ── 요약 통계 ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { icon: Users,      label: "담당 학생",   value: myLearners.length,    color: "text-primary",    bg: "bg-primary/10"  },
          { icon: UserCheck,  label: "오늘 접속",   value: todayActive,           color: "text-green-600",  bg: "bg-green-100"   },
          { icon: ClipboardList,label:"진행중 숙제", value: pendingHwCount,        color: "text-amber-600",  bg: "bg-amber-100"   },
          { icon: Target,     label: "평균 정확도", value: `${avgAccuracy}%`,     color: "text-purple-600", bg: "bg-purple-100"  },
        ].map(s => (
          <Card key={s.label} className="p-5 rounded-2xl hover:shadow-md transition-shadow">
            <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center mb-3`}>
              <s.icon className={`w-5 h-5 ${s.color}`} />
            </div>
            <div className="text-2xl font-black text-primary">{s.value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
          </Card>
        ))}
      </div>

      {/* ── 초대 대기중 알림 ── */}
      {pendingLearners.length > 0 && (
        <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0" />
          <p className="text-sm text-amber-700">
            <strong>{pendingLearners.length}명</strong>의 학생이 초대 수락을 기다리고 있습니다.
            {pendingLearners.map(l => (
              <span key={l.user_id} className="ml-2 font-semibold">{l.display_name || l.email}</span>
            ))}
          </p>
        </div>
      )}

      {/* ── 탭 ── */}
      <Tabs defaultValue="students">
        <TabsList className="mb-6 flex-wrap h-auto gap-1">
          <TabsTrigger value="students"   className="gap-1.5"><Users         className="w-4 h-4" /> 학생 관리</TabsTrigger>
          <TabsTrigger value="homework"   className="gap-1.5"><ClipboardList className="w-4 h-4" /> 숙제 관리</TabsTrigger>
          <TabsTrigger value="hwStatus"   className="gap-1.5"><AlertCircle   className="w-4 h-4" /> {t("hw.tabPending")}</TabsTrigger>
          <TabsTrigger value="growth"     className="gap-1.5"><TrendingUp    className="w-4 h-4" /> {t("growth.tab")}</TabsTrigger>
          <TabsTrigger value="textbooks"  className="gap-1.5"><BookOpen      className="w-4 h-4" /> {t("tbk.tab")}</TabsTrigger>
          <TabsTrigger value="attendance" className="gap-1.5"><Calendar      className="w-4 h-4" /> 출석 관리</TabsTrigger>
          <TabsTrigger value="report"     className="gap-1.5"><BarChart2     className="w-4 h-4" /> 성적 현황</TabsTrigger>
          <TabsTrigger value="parents"    className="gap-1.5"><Heart         className="w-4 h-4" /> 학부모 관리</TabsTrigger>
        </TabsList>

        {/* ════ 학생 관리 탭 ════ */}
        <TabsContent value="students">
          <Card className="rounded-2xl overflow-hidden">
            <div className="p-5 border-b flex items-center gap-3">
              <h3 className="font-bold text-primary flex-shrink-0">
                내 학생 관리
                <span className="ml-2 text-sm font-normal text-muted-foreground">({filteredLearners.length}명)</span>
              </h3>
              <Input
                placeholder="이름 또는 이메일 검색..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="rounded-xl h-8 text-sm"
              />
            </div>
            <div className="divide-y max-h-[600px] overflow-y-auto">
              {filteredLearners.length === 0 ? (
                <EmptyState icon={Users} message="등록된 학생이 없습니다. 학생 초대를 눌러 초대해 주세요." />
              ) : filteredLearners.map(learner => {
                const todayGame = todayGameSet.has(learner.user_id);
                const lastHw    = hwCompletions.filter(c =>
                  homeworks.some(h => h.id === c.homework_id) &&
                  c.learner_id === learner.user_id
                ).sort((a, b) => b.completed_at?.localeCompare(a.completed_at))[0];
                return (
                  <button
                    key={learner.user_id}
                    onClick={() => setSelectedLearner(learner)}
                    className="w-full p-4 flex items-center gap-4 hover:bg-muted/50 transition-colors text-left"
                  >
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center font-bold text-primary flex-shrink-0">
                      {(learner.display_name || "?")[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm text-primary">{learner.display_name || "이름없음"}</div>
                      <div className="text-xs text-muted-foreground">{learner.email}</div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        {learner.primary_role && (
                          <Badge color="blue">{learner.primary_role}</Badge>
                        )}
                        {lastHw ? (
                          <Badge color="green">숙제: 완료</Badge>
                        ) : (
                          <Badge color="red">숙제: 미완료</Badge>
                        )}
                        {todayGame ? (
                          <Badge color="green">오늘 게임 함</Badge>
                        ) : (
                          <Badge color="amber">오늘 게임 없음</Badge>
                        )}
                      </div>
                    </div>
                    <div className="hidden sm:flex items-center gap-6 flex-shrink-0">
                      <div className="text-center">
                        <div className="text-base font-black text-primary">{learner.accuracy_word || 0}%</div>
                        <div className="text-xs text-muted-foreground">정확도</div>
                      </div>
                      <div className="text-center">
                        <div className="text-base font-black text-primary">
                          {gameResults.filter(r => r.user_id === learner.user_id).length}
                        </div>
                        <div className="text-xs text-muted-foreground">게임수</div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  </button>
                );
              })}
            </div>
          </Card>
        </TabsContent>

        {/* ════ 숙제 관리 탭 ════ */}
        <TabsContent value="homework">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            {/* 숙제 출제 폼 */}
            <Card className="rounded-2xl p-6">
              <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                <ClipboardList className="w-5 h-5" /> 새 숙제 출제
              </h3>
              <div className="space-y-3">
                <Input
                  placeholder="숙제 제목 *"
                  value={hwTitle}
                  onChange={e => setHwTitle(e.target.value)}
                  className="rounded-xl"
                />
                <Textarea
                  placeholder="설명 (선택)"
                  value={hwDesc}
                  onChange={e => setHwDesc(e.target.value)}
                  className="rounded-xl text-sm"
                  rows={2}
                />

                {/* 게임 유형 (복수 선택) */}
                <div>
                  <p className="text-xs text-muted-foreground mb-2 font-semibold">게임 유형 선택 (복수 가능) *</p>
                  <div className="grid grid-cols-2 gap-2">
                    {GAME_TYPES.map(g => (
                      <label
                        key={g.id}
                        className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer text-sm transition-all ${
                          hwGames.includes(g.id)
                            ? "border-primary bg-primary/5 text-primary font-semibold"
                            : "border-border text-muted-foreground hover:border-primary/40"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={hwGames.includes(g.id)}
                          onChange={() => toggleGame(g.id)}
                          className="accent-primary"
                        />
                        {g.label}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Select value={hwLevel} onValueChange={setHwLevel}>
                    <SelectTrigger className="rounded-xl">
                      <SelectValue placeholder="레벨 선택" />
                    </SelectTrigger>
                    <SelectContent>
                      {SCHOOL_LEVELS.map(l => (
                        <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="date"
                    value={hwDue}
                    onChange={e => setHwDue(e.target.value)}
                    className="rounded-xl"
                  />
                </div>

                <Select value={hwTarget} onValueChange={setHwTarget}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="대상 학생" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체 학생 ({myLearners.length}명)</SelectItem>
                    {myLearners.map(l => (
                      <SelectItem key={l.user_id} value={l.user_id}>
                        {l.display_name || l.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  onClick={handleCreateHomework}
                  disabled={!hwTitle || hwGames.length === 0 || createHwMutation.isPending}
                  className="w-full rounded-xl bg-primary hover:bg-primary/90 text-white"
                >
                  <Send className="w-4 h-4 mr-2" />
                  {createHwMutation.isPending ? "출제 중..." : "숙제 출제하기"}
                </Button>
              </div>
            </Card>

            {/* 숙제 목록 */}
            <Card className="rounded-2xl overflow-hidden">
              <div className="p-5 border-b">
                <h3 className="font-bold text-primary">배정된 숙제 목록</h3>
              </div>
              <div className="divide-y max-h-[520px] overflow-y-auto">
                {homeworks.length === 0 ? (
                  <EmptyState icon={ClipboardList} message="배정된 숙제가 없습니다" />
                ) : homeworks.map(hw => {
                  const completions = hwCompletions.filter(c => c.homework_id === hw.id);
                  const totalTarget = (hw.assigned_to || myLearnerIds).length;
                  const ratio = totalTarget > 0 ? Math.round((completions.length / totalTarget) * 100) : 0;
                  const isPast = hw.due_date && hw.due_date < todayStr;
                  return (
                    <div key={hw.id} className="p-4">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <div className="text-sm font-semibold text-primary">{hw.title}</div>
                          {hw.description && (
                            <div className="text-xs text-muted-foreground mt-0.5">{hw.description}</div>
                          )}
                        </div>
                        <Badge color={isPast && ratio < 100 ? "red" : ratio === 100 ? "green" : "amber"}>
                          {isPast && ratio < 100 ? "기한지남" : ratio === 100 ? "완료" : "진행중"}
                        </Badge>
                      </div>
                      {/* 게임 태그들 */}
                      <div className="flex flex-wrap gap-1 mb-2">
                        {(hw.types || [hw.game_type]).filter(Boolean).map(t => (
                          <span key={t} className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                            {GAME_TYPES.find(g => g.id === t)?.label || t}
                          </span>
                        ))}
                        {hw.level && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                            {SCHOOL_LEVELS.find(l => l.id === hw.level)?.label || hw.level}
                          </span>
                        )}
                        {hw.due_date && (
                          <span className={`text-xs px-2 py-0.5 rounded-full flex items-center gap-1 ${
                            isPast ? "bg-red-100 text-red-600" : "bg-gray-100 text-gray-600"
                          }`}>
                            <Clock className="w-3 h-3" /> {hw.due_date}
                          </span>
                        )}
                      </div>
                      {/* 진행률 */}
                      <div>
                        <Progress value={ratio} className="h-2 mb-1" />
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>완료 {completions.length}/{totalTarget}명</span>
                          <span className="font-semibold">{ratio}%</span>
                        </div>
                      </div>
                      {/* 학생별 완료 현황 */}
                      <div className="mt-3 space-y-1">
                        {(hw.assigned_to || myLearnerIds).map(lid => {
                          const learner = myLearners.find(l => l.user_id === lid);
                          const comp    = completions.find(c => c.learner_id === lid);
                          return (
                            <div key={lid} className="flex items-center gap-2 text-xs">
                              <span className="w-20 text-primary font-medium truncate">
                                {learner?.display_name || lid}
                              </span>
                              {comp ? (
                                <>
                                  <Badge color="green">완료</Badge>
                                  <span className="text-muted-foreground">점수: {comp.score || "-"}점</span>
                                  <span className="text-muted-foreground">
                                    {comp.completed_at?.slice(0, 10)}
                                  </span>
                                </>
                              ) : (
                                <Badge color="red">미완료</Badge>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </TabsContent>

        {/* ════ 숙제 미완료 현황 ════ */}
        <TabsContent value="hwStatus">
          <HomeworkStatusPanel
            learners={myLearners}
            learnerIds={myLearnerIds}
            senderName={user?.full_name || user?.display_name || "선생님"}
          />
        </TabsContent>

        {/* ════ 학습 상승 그래프 ════ */}
        <TabsContent value="growth">
          <GrowthChart results={gameResults} learners={myLearners} />
        </TabsContent>

        {/* ════ 교재 학습 ════ */}
        <TabsContent value="textbooks">
          <TextbookStudyPanel mode="instructor" learners={myLearners} learnerIds={myLearnerIds} />
        </TabsContent>

        {/* ════ 출석 관리 탭 ════ */}
        <TabsContent value="attendance">
          <Card className="rounded-2xl overflow-hidden">
            <div className="p-5 border-b flex items-center flex-wrap gap-3">
              <h3 className="font-bold text-primary flex-shrink-0">출석부</h3>
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  value={attendanceDate}
                  onChange={e => { setAttendanceDate(e.target.value); setAttSaved(false); }}
                  className="rounded-xl h-9 w-42"
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl gap-1"
                  onClick={() => setAttendanceDate(todayStr)}
                >
                  오늘
                </Button>
              </div>
              <div className="flex gap-4 text-sm ml-2 flex-wrap">
                <span>전체: <strong>{myLearners.length}</strong>명</span>
                <span className="text-green-600">출석: <strong>{presentCount}</strong>명</span>
                <span className="text-red-500">결석: <strong>{absentCount}</strong>명</span>
                <span className="text-amber-600">숙제완료: <strong>{hwDoneCount}</strong>명</span>
                <span className="text-muted-foreground">미체크: <strong>{uncheckCount}</strong>명</span>
              </div>
              <div className="ml-auto flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl gap-1"
                  onClick={() => window.print()}
                >
                  <Printer className="w-4 h-4" /> 인쇄
                </Button>
                <Button
                  size="sm"
                  className="rounded-xl gap-1 bg-primary hover:bg-primary/90 text-white"
                  onClick={() => saveAttMutation.mutate()}
                  disabled={saveAttMutation.isPending}
                >
                  {attSaved
                    ? <><CheckCircle2 className="w-4 h-4" /> 저장됨</>
                    : saveAttMutation.isPending
                    ? "저장 중..."
                    : "출석 저장"}
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted">
                  <tr>
                    <th className="p-3 text-left text-xs font-bold text-primary w-8">번호</th>
                    <th className="p-3 text-left text-xs font-bold text-primary">학생</th>
                    <th className="p-3 text-center text-xs font-bold text-primary">출결현황</th>
                    <th className="p-3 text-center text-xs font-bold text-primary">숙제확인</th>
                    <th className="p-3 text-center text-xs font-bold text-primary">오늘 게임</th>
                    <th className="p-3 text-left text-xs font-bold text-primary">메모</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {myLearners.length === 0 ? (
                    <tr><td colSpan={6} className="p-8 text-center text-muted-foreground text-sm">등록된 학생이 없습니다</td></tr>
                  ) : myLearners.map((learner, idx) => {
                    const att       = attMap[learner.user_id];
                    const hwChecked = hwCheckMap[learner.user_id];
                    const note      = noteMap[learner.user_id] || "";
                    const gameToday = todayGameSet.has(learner.user_id);
                    return (
                      <tr key={learner.user_id} className="hover:bg-muted/30">
                        <td className="p-3 text-sm text-muted-foreground">{idx + 1}</td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                              {(learner.display_name || "?")[0]}
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-primary">{learner.display_name}</div>
                              <div className="text-xs text-muted-foreground">{learner.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="p-3 text-center">
                          <div className="flex gap-1 justify-center">
                            <button
                              onClick={() => setAttMap(prev => ({ ...prev, [learner.user_id]: "present" }))}
                              className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                                att === "present"
                                  ? "bg-green-500 text-white border-green-500"
                                  : "border-border hover:border-green-300 text-muted-foreground"
                              }`}
                            >출석</button>
                            <button
                              onClick={() => setAttMap(prev => ({ ...prev, [learner.user_id]: "absent" }))}
                              className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                                att === "absent"
                                  ? "bg-red-500 text-white border-red-500"
                                  : "border-border hover:border-red-300 text-muted-foreground"
                              }`}
                            >결석</button>
                          </div>
                        </td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => setHwCheckMap(prev => ({ ...prev, [learner.user_id]: !prev[learner.user_id] }))}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                              hwChecked
                                ? "bg-green-100 text-green-700 border-green-300"
                                : "bg-amber-50 text-amber-600 border-amber-200"
                            }`}
                          >
                            {hwChecked ? "✓ 완료" : "미확인"}
                          </button>
                        </td>
                        <td className="p-3 text-center">
                          {gameToday
                            ? <Badge color="green">게임 함</Badge>
                            : <Badge color="gray">없음</Badge>}
                        </td>
                        <td className="p-3">
                          <input
                            type="text"
                            value={note}
                            onChange={e => setNoteMap(prev => ({ ...prev, [learner.user_id]: e.target.value }))}
                            placeholder="메모..."
                            className="w-full text-xs border border-border rounded-lg px-2 py-1 bg-background text-foreground focus:outline-none focus:border-primary"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* ════ 성적 현황 탭 ════ */}
        <TabsContent value="report">
          <div className="space-y-6">
            {/* 학생별 정확도 */}
            <Card className="rounded-2xl p-6">
              <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                <BarChart2 className="w-5 h-5" /> 학생별 평균 정확도
              </h3>
              {myLearners.length === 0 ? (
                <EmptyState icon={BarChart2} message="학생 데이터가 없습니다" />
              ) : (
                <div className="space-y-3">
                  {[...myLearners]
                    .sort((a, b) => (b.accuracy_word || 0) - (a.accuracy_word || 0))
                    .map(learner => {
                      const acc = learner.accuracy_word || 0;
                      const color = acc >= 80 ? "bg-green-500" : acc >= 60 ? "bg-amber-400" : "bg-red-400";
                      const textColor = acc >= 80 ? "text-green-600" : acc >= 60 ? "text-amber-600" : "text-red-500";
                      return (
                        <div key={learner.user_id} className="flex items-center gap-3">
                          <span className="w-20 text-sm text-primary font-medium truncate">
                            {learner.display_name}
                          </span>
                          <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${acc}%` }} />
                          </div>
                          <span className={`text-sm font-black w-10 text-right ${textColor}`}>{acc}%</span>
                          <span className="text-xs text-muted-foreground w-16">
                            {gameResults.filter(r => r.user_id === learner.user_id).length}회 플레이
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
            </Card>

            {/* 자주 틀린 단어 */}
            <Card className="rounded-2xl p-6">
              <h3 className="font-bold text-primary mb-4">자주 틀린 단어 Top 10 (전체 학생)</h3>
              {topWrongWords.length === 0 ? (
                <EmptyState icon={FileText} message="틀린 단어 기록이 없습니다" />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {topWrongWords.map(([word, count]) => (
                    <span
                      key={word}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold border ${
                        count >= 3
                          ? "bg-red-100 text-red-700 border-red-200"
                          : count >= 2
                          ? "bg-amber-100 text-amber-700 border-amber-200"
                          : "bg-gray-100 text-gray-600 border-gray-200"
                      }`}
                    >
                      {word}
                      <span className="text-xs opacity-70">{count}회</span>
                    </span>
                  ))}
                </div>
              )}
            </Card>

            {/* 게임별 참여 현황 */}
            <Card className="rounded-2xl p-6">
              <h3 className="font-bold text-primary mb-4">게임별 참여 횟수</h3>
              {(() => {
                const gameCounts = {};
                gameResults.forEach(r => {
                  gameCounts[r.game_type] = (gameCounts[r.game_type] || 0) + 1;
                });
                const sorted = Object.entries(gameCounts).sort((a, b) => b[1] - a[1]);
                const max = sorted[0]?.[1] || 1;
                return sorted.length === 0 ? (
                  <EmptyState icon={BarChart2} message="게임 기록이 없습니다" />
                ) : (
                  <div className="space-y-2">
                    {sorted.map(([type, count]) => (
                      <div key={type} className="flex items-center gap-3">
                        <span className="w-24 text-xs text-muted-foreground truncate">
                          {GAME_TYPES.find(g => g.id === type)?.label || type}
                        </span>
                        <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary/70 transition-all"
                            style={{ width: `${(count / max) * 100}%` }}
                          />
                        </div>
                        <span className="text-sm font-bold text-primary w-8 text-right">{count}</span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </Card>
          </div>
        </TabsContent>

        {/* ════ 학부모 관리 탭 ════ */}
        <TabsContent value="parents">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-primary">학부모 관리</h3>
              <Button
                onClick={() => setShowParentInvite(true)}
                className="rounded-xl bg-primary hover:bg-primary/90 text-white gap-2"
                size="sm"
              >
                <UserPlus className="w-4 h-4" /> 학부모 초대
              </Button>
            </div>

            {/* 학부모-학생 연결 현황 */}
            <div className="space-y-3">
              {myLearners.map(learner => {
                const link = parentLinks.find(pl => pl.learner_id === learner.user_id);
                return (
                  <Card key={learner.user_id} className="rounded-2xl p-4 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center font-bold text-primary">
                      {(learner.display_name || "?")[0]}
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold text-sm text-primary">{learner.display_name}</div>
                      <div className="text-xs text-muted-foreground">{learner.email}</div>
                    </div>
                    {link ? (
                      <div className="flex items-center gap-3">
                        <div className="text-right hidden sm:block">
                          <div className="text-xs font-semibold text-primary">{link.parent_email}</div>
                          <Badge color={link.status === "accepted" ? "green" : "amber"}>
                            {link.status === "accepted" ? "연결됨" : "초대중"}
                          </Badge>
                        </div>
                        <Button variant="outline" size="sm" className="rounded-xl gap-1 text-xs">
                          <Mail className="w-3 h-3" /> 메시지
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Badge color="gray">미연결</Badge>
                        <Button
                          size="sm"
                          className="rounded-xl bg-primary hover:bg-primary/90 text-white gap-1 text-xs"
                          onClick={() => { setParentTarget(learner.user_id); setShowParentInvite(true); }}
                        >
                          <UserPlus className="w-3 h-3" /> 초대
                        </Button>
                      </div>
                    )}
                  </Card>
                );
              })}
              {myLearners.length === 0 && (
                <EmptyState icon={Heart} message="등록된 학생이 없습니다" />
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* ════ 학생 상세 다이얼로그 ════ */}
      <Dialog open={!!selectedLearner} onOpenChange={() => setSelectedLearner(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center font-bold text-primary text-sm">
                {(selectedLearner?.display_name || "?")[0]}
              </div>
              {selectedLearner?.display_name} 상세 정보
            </DialogTitle>
          </DialogHeader>
          {selectedLearner && (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "총 게임", value: gameResults.filter(r => r.user_id === selectedLearner.user_id).length + "회" },
                  { label: "정확도", value: (selectedLearner.accuracy_word || 0) + "%" },
                  { label: "연속출석", value: (selectedLearner.streak_days || 0) + "일" },
                ].map(item => (
                  <div key={item.label} className="bg-muted rounded-xl p-3 text-center">
                    <div className="text-lg font-black text-primary">{item.value}</div>
                    <div className="text-xs text-muted-foreground">{item.label}</div>
                  </div>
                ))}
              </div>

              {/* 숙제 이력 */}
              <div>
                <p className="text-sm font-bold text-primary mb-2">숙제 완료 이력</p>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {hwCompletions.filter(c => c.learner_id === selectedLearner.user_id).length === 0 ? (
                    <p className="text-xs text-muted-foreground">완료한 숙제가 없습니다</p>
                  ) : hwCompletions
                    .filter(c => c.learner_id === selectedLearner.user_id)
                    .sort((a, b) => b.completed_at?.localeCompare(a.completed_at))
                    .map(c => {
                      const hw = homeworks.find(h => h.id === c.homework_id);
                      return (
                        <div key={c.id} className="flex items-center gap-2 text-xs">
                          <CheckCircle2 className="w-3 h-3 text-green-500 flex-shrink-0" />
                          <span className="flex-1 text-foreground">{hw?.title || "숙제"}</span>
                          <span className="text-muted-foreground">{c.score || "-"}점</span>
                          <span className="text-muted-foreground">{c.completed_at?.slice(0, 10)}</span>
                        </div>
                      );
                    })
                  }
                </div>
              </div>

              {/* 피드백 작성 */}
              <div>
                <p className="text-sm font-bold text-primary mb-2">피드백 작성</p>
                <Textarea
                  placeholder="학생에게 피드백을 작성하세요..."
                  value={feedbackText}
                  onChange={e => setFeedbackText(e.target.value)}
                  className="rounded-xl mb-2"
                  rows={3}
                />
                <Input
                  placeholder="추천 학습 방법 (선택)"
                  value={recommendation}
                  onChange={e => setRecommendation(e.target.value)}
                  className="rounded-xl mb-3"
                />
                <Button
                  onClick={() => saveFeedback.mutate({
                    instructor_id: user.id,
                    learner_id:    selectedLearner.user_id,
                    feedback:      feedbackText,
                    recommendation,
                  })}
                  disabled={!feedbackText || saveFeedback.isPending}
                  className="w-full rounded-xl bg-primary hover:bg-primary/90 text-white"
                >
                  <FileText className="w-4 h-4 mr-2" />
                  {saveFeedback.isPending ? "저장 중..." : "피드백 저장"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ════ 학생 초대 다이얼로그 ════ */}
      <Dialog open={showInvite} onOpenChange={setShowInvite}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="w-5 h-5" /> 학생 초대하기
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">학습자 이메일 *</label>
              <Input
                type="email"
                placeholder="student@example.com"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                className="rounded-xl"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">초대 메시지 (선택)</label>
              <Textarea
                placeholder="안녕하세요! 영고에서 함께 영어 공부해요 :)"
                value={inviteMsg}
                onChange={e => setInviteMsg(e.target.value)}
                className="rounded-xl"
                rows={3}
              />
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setShowInvite(false)}>취소</Button>
              <Button
                className="flex-1 rounded-xl bg-primary hover:bg-primary/90 text-white"
                onClick={handleInvite}
                disabled={!inviteEmail || inviteMutation.isPending}
              >
                {inviteMutation.isPending ? "초대 중..." : "초대하기"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ════ 학부모 초대 다이얼로그 ════ */}
      <Dialog open={showParentInvite} onOpenChange={setShowParentInvite}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Heart className="w-5 h-5" /> 학부모 초대하기
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">학부모 이메일 *</label>
              <Input
                type="email"
                placeholder="parent@example.com"
                value={parentEmail}
                onChange={e => setParentEmail(e.target.value)}
                className="rounded-xl"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">연결할 학생</label>
              <Select value={parentTarget} onValueChange={setParentTarget}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="학생 선택" />
                </SelectTrigger>
                <SelectContent>
                  {myLearners.map(l => (
                    <SelectItem key={l.user_id} value={l.user_id}>
                      {l.display_name || l.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">초대 메시지 (선택)</label>
              <Textarea
                placeholder="안녕하세요! 영고 학부모 앱으로 자녀 학습 현황을 확인하세요 :)"
                value={parentMsg}
                onChange={e => setParentMsg(e.target.value)}
                className="rounded-xl"
                rows={3}
              />
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setShowParentInvite(false)}>취소</Button>
              <Button
                className="flex-1 rounded-xl bg-primary hover:bg-primary/90 text-white"
                disabled={!parentEmail}
                onClick={() => {
                  setShowParentInvite(false);
                  setParentEmail(""); setParentTarget(""); setParentMsg("");
                }}
              >
                초대하기
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}