import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useOutletContext } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GraduationCap, BookOpen, Heart, ChevronRight, CheckCircle2, Loader2, Globe, Lock } from "lucide-react";
import { motion } from "framer-motion";

const ROLES = [
  {
    id: "learner", icon: GraduationCap, label: "학생",
    desc: "영고 게임으로 영어를 배우고 싶어요!",
    sub: "가입 즉시 이용 가능",
    color: "border-blue-300 bg-blue-50 hover:border-blue-500",
    iconColor: "text-blue-500", iconBg: "bg-blue-100",
    badge: "즉시 승인", badgeColor: "bg-green-100 text-green-700",
  },
  {
    id: "instructor", icon: BookOpen, label: "강사",
    desc: "학생들을 가르치고 관리하고 싶어요!",
    sub: "최고관리자 승인 후 이용 가능",
    color: "border-purple-300 bg-purple-50 hover:border-purple-500",
    iconColor: "text-purple-500", iconBg: "bg-purple-100",
    badge: "승인 필요", badgeColor: "bg-amber-100 text-amber-700",
  },
  {
    id: "parent", icon: Heart, label: "학부모",
    desc: "자녀의 학습 현황을 모니터링하고 싶어요!",
    sub: "강사 또는 관리자 승인 후 이용 가능",
    color: "border-rose-300 bg-rose-50 hover:border-rose-500",
    iconColor: "text-rose-500", iconBg: "bg-rose-100",
    badge: "승인 필요", badgeColor: "bg-amber-100 text-amber-700",
  },
];

const SCHOOL_TYPES = ["초등", "중학", "고등", "대학", "성인"];
const ADMIN_EMAILS = ["henry7113@gmail.com"];

function getRedirectPath(role, approvalStatus) {
  if (role === "admin")      return "/admin";
  if (role === "learner")    return "/dashboard";
  if (role === "instructor") return approvalStatus === "approved" ? "/instructor" : "/instructor/profile-setup";
  if (role === "parent")     return "/parent";
  return "/dashboard";
}

export default function RoleSelect() {
  const { user } = useOutletContext();
  const navigate  = useNavigate();
  const [selected, setSelected]       = useState(null);
  const [step,     setStep]           = useState(1); // 1: 역할선택, 2: 학생 추가정보
  const [done,     setDone]           = useState(false);
  const [checking, setChecking]       = useState(true);

  // 학생 추가정보
  const [nickname,       setNickname]       = useState("");
  const [schoolName,     setSchoolName]     = useState("");
  const [schoolType,     setSchoolType]     = useState("");
  const [rankingPublic,  setRankingPublic]  = useState(true);

  useEffect(() => {
    if (!user?.id) return;
    async function checkRole() {
      try {
        if (ADMIN_EMAILS.includes(user.email)) {
          navigate("/admin", { replace: true });
          return;
        }
        const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
        if (profiles.length > 0 && profiles[0].primary_role) {
          const p    = profiles[0];
          const path = getRedirectPath(p.primary_role, p.approval_status);
          navigate(path, { replace: true });
          return;
        }
      } catch (e) { console.error("역할 확인 오류:", e); }
      setChecking(false);
    }
    checkRole();
  }, [user?.id, user?.email, navigate]);

  const saveRole = useMutation({
    mutationFn: async (role) => {
      const existing = await base44.entities.UserProfile.filter({ user_id: user.id });
      const payload  = {
        user_id:         user.id,
        email:           user.email,
        display_name:    user.full_name || user.email?.split("@")[0] || "사용자",
        primary_role:    role,
        approval_status: role === "learner" ? "approved" : "pending",
        is_buddy:        role === "instructor",
        buddy_approved:  false,
        parent_approved: role === "parent" ? false : null,
        ...(role === "learner" && {
          nickname:        nickname.trim() || null,
          school_name:     schoolName.trim() || null,
          school_type:     schoolType || null,
          ranking_public:  rankingPublic,
        }),
      };
      if (existing.length > 0) return base44.entities.UserProfile.update(existing[0].id, payload);
      return base44.entities.UserProfile.create(payload);
    },
    onSuccess: (_, role) => {
      setDone(true);
      setTimeout(() => {
        if (role === "learner")         navigate("/dashboard",                { replace: true });
        else if (role === "instructor") navigate("/instructor/profile-setup", { replace: true });
        else                            navigate("/parent",                   { replace: true });
      }, 1500);
    },
  });

  const handleRoleNext = () => {
    if (!selected) return;
    if (selected === "learner") {
      setStep(2);
    } else {
      saveRole.mutate(selected);
    }
  };

  if (checking) return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#f0f9ff] to-[#e0f2fe]">
      <div className="text-center">
        <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto mb-4" />
        <p className="text-muted-foreground text-sm">사용자 정보 확인 중...</p>
      </div>
    </div>
  );

  if (done) return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#f0f9ff] to-[#e0f2fe]">
      <div className="text-center">
        <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-10 h-10 text-green-500" />
        </div>
        <h2 className="text-xl font-black text-primary mb-2">
          {selected === "learner" ? "환영합니다! 🎉" : "신청 완료! 📋"}
        </h2>
        <p className="text-muted-foreground text-sm">
          {selected === "learner" ? "대시보드로 이동합니다..."
          : selected === "instructor" ? "강사 프로필 작성 페이지로 이동합니다..."
          : "학부모 대시보드로 이동합니다..."}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#f0f9ff] to-[#e0f2fe] px-4">
      <div className="w-full max-w-2xl">

        {/* 공통 헤더 */}
        <div className="text-center mb-8">
          <motion.img
            src="https://pub-02149d5eba074d778bfdc75f5af1933f.r2.dev/logo/Character%20Mainsu5.png"
            alt="고고 - 환영"
            className="w-36 h-auto mx-auto mb-4"
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          />
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center text-white font-black text-xl">YG</div>
            <span className="text-3xl font-black text-primary">영고</span>
          </div>
          {step === 1 ? (
            <>
              <h1 className="text-2xl font-black text-primary mb-2">어떤 역할로 이용하시나요?</h1>
              <p className="text-muted-foreground text-sm">역할에 따라 다른 기능을 제공합니다. 나중에 변경할 수 없으니 신중하게 선택해 주세요.</p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-black text-primary mb-2">학생 정보를 입력해 주세요</h1>
              <p className="text-muted-foreground text-sm">랭킹과 프로필에 사용됩니다. 나중에 수정할 수 있어요.</p>
            </>
          )}
        </div>

        {/* Step 1: 역할 선택 */}
        {step === 1 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              {ROLES.map(role => (
                <button key={role.id} onClick={() => setSelected(role.id)}
                  className={`relative p-6 rounded-2xl border-2 text-left transition-all duration-200 ${role.color} ${selected === role.id ? "ring-2 ring-primary ring-offset-2 scale-[1.02]" : ""}`}>
                  {selected === role.id && <div className="absolute top-3 right-3"><CheckCircle2 className="w-5 h-5 text-primary" /></div>}
                  <div className={`w-12 h-12 rounded-xl ${role.iconBg} flex items-center justify-center mb-4`}>
                    <role.icon className={`w-6 h-6 ${role.iconColor}`} />
                  </div>
                  <h3 className="text-lg font-black text-primary mb-1">{role.label}</h3>
                  <p className="text-xs text-foreground/70 mb-3 leading-relaxed">{role.desc}</p>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${role.badgeColor}`}>{role.badge}</span>
                  <p className="text-xs text-muted-foreground mt-2">{role.sub}</p>
                </button>
              ))}
            </div>
            <Button onClick={handleRoleNext} disabled={!selected || saveRole.isPending}
              className="w-full rounded-2xl h-12 text-base font-bold bg-primary hover:bg-primary/90 text-white gap-2">
              {saveRole.isPending ? <><Loader2 className="w-4 h-4 animate-spin" /> 처리 중...</> : (
                <>{selected ? `${ROLES.find(r => r.id === selected)?.label}으로 시작하기` : "역할을 선택해 주세요"}{selected && <ChevronRight className="w-5 h-5" />}</>
              )}
            </Button>
          </>
        )}

        {/* Step 2: 학생 추가정보 */}
        {step === 2 && (
          <div className="bg-white rounded-2xl shadow-lg p-6 space-y-5">

            {/* 닉네임 */}
            <div>
              <label className="block text-sm font-bold text-primary mb-1">랭킹 닉네임 <span className="text-muted-foreground font-normal">(선택)</span></label>
              <Input
                value={nickname}
                onChange={e => setNickname(e.target.value)}
                placeholder="예: 영어왕고고"
                className="rounded-xl"
                maxLength={20}
              />
              <p className="text-xs text-muted-foreground mt-1">입력하지 않으면 이름의 첫글자·끝글자만 표시됩니다.</p>
            </div>

            {/* 학교명 */}
            <div>
              <label className="block text-sm font-bold text-primary mb-1">학교명 <span className="text-muted-foreground font-normal">(선택)</span></label>
              <Input
                value={schoolName}
                onChange={e => setSchoolName(e.target.value)}
                placeholder="예: 홍길동중학교"
                className="rounded-xl"
                maxLength={30}
              />
            </div>

            {/* 학교 종류 */}
            <div>
              <label className="block text-sm font-bold text-primary mb-2">학교 종류</label>
              <div className="flex flex-wrap gap-2">
                {SCHOOL_TYPES.map(type => (
                  <button key={type} onClick={() => setSchoolType(type)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${schoolType === type ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/50"}`}>
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* 랭킹 공개 여부 */}
            <div>
              <label className="block text-sm font-bold text-primary mb-2">랭킹 공개 여부</label>
              <div className="flex gap-3">
                <button onClick={() => setRankingPublic(true)}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-sm font-semibold transition-all ${rankingPublic ? "bg-green-50 border-green-400 text-green-700" : "border-border text-muted-foreground hover:border-green-300"}`}>
                  <Globe className="w-4 h-4" /> 공개
                </button>
                <button onClick={() => setRankingPublic(false)}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-sm font-semibold transition-all ${!rankingPublic ? "bg-gray-100 border-gray-400 text-gray-700" : "border-border text-muted-foreground hover:border-gray-300"}`}>
                  <Lock className="w-4 h-4" /> 비공개
                </button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">공개 시 실시간 랭킹에 표시됩니다.</p>
            </div>

            <div className="flex gap-3 pt-2">
              <Button variant="outline" onClick={() => setStep(1)} className="rounded-xl flex-1">
                이전
              </Button>
              <Button onClick={() => saveRole.mutate("learner")} disabled={saveRole.isPending}
                className="flex-1 rounded-xl bg-primary hover:bg-primary/90 text-white gap-2">
                {saveRole.isPending ? <><Loader2 className="w-4 h-4 animate-spin" /> 처리 중...</> : "완료하고 시작하기 🎉"}
              </Button>
            </div>
          </div>
        )}

        <p className="text-center text-xs text-muted-foreground mt-4">영고 · 코리언클릭 국제교육원 · malmoonclick.com</p>
      </div>
    </div>
  );
}