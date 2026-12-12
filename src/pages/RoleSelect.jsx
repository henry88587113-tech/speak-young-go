import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useOutletContext } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GraduationCap, BookOpen, Heart, ChevronRight, CheckCircle2, Loader2, Globe, Lock } from "lucide-react";
import { motion } from "framer-motion";
import { useI18n } from "@/lib/i18n";

const ROLES = [
  {
    id: "learner", icon: GraduationCap, key: "role.learner",
    color: "border-blue-300 bg-blue-50 hover:border-blue-500",
    iconColor: "text-blue-500", iconBg: "bg-blue-100",
    badgeKey: "role.badgeNow", badgeColor: "bg-green-100 text-green-700",
  },
  {
    id: "instructor", icon: BookOpen, key: "role.instructor",
    color: "border-purple-300 bg-purple-50 hover:border-purple-500",
    iconColor: "text-purple-500", iconBg: "bg-purple-100",
    badgeKey: "role.badgeNeed", badgeColor: "bg-amber-100 text-amber-700",
  },
  {
    id: "parent", icon: Heart, key: "role.parent",
    color: "border-rose-300 bg-rose-50 hover:border-rose-500",
    iconColor: "text-rose-500", iconBg: "bg-rose-100",
    badgeKey: "role.badgeNeed", badgeColor: "bg-amber-100 text-amber-700",
  },
];

const SCHOOL_TYPES = [
  { v: "초등", k: "set.grade.elementary" },
  { v: "중학", k: "set.grade.middle" },
  { v: "고등", k: "set.grade.high" },
  { v: "대학", k: "set.grade.university" },
  { v: "성인", k: "set.grade.adult" },
];
const ADMIN_EMAILS = ["henry7113@gmail.com"];

function getRedirectPath(role, approvalStatus) {
  if (role === "admin")      return "/admin";
  if (role === "learner")    return "/dashboard";
  if (role === "instructor") return approvalStatus === "approved" ? "/instructor" : "/instructor/profile-setup";
  if (role === "parent")     return "/parent";
  return "/dashboard";
}

export default function RoleSelect() {
  const { t, tCategory } = useI18n();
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
        <p className="text-muted-foreground text-sm">{t("role.checking")}</p>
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
          {selected === "learner" ? t("role.welcomeToast") : t("role.appliedToast")}
        </h2>
        <p className="text-muted-foreground text-sm">
          {selected === "learner" ? t("role.toDashboard")
          : selected === "instructor" ? t("role.toProfile")
          : t("role.toParent")}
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
              <h1 className="text-2xl font-black text-primary mb-2">{t("role.welcome")}</h1>
              <p className="text-muted-foreground text-sm">{t("role.welcomeDesc")}</p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-black text-primary mb-2">{t("role.studentTitle")}</h1>
              <p className="text-muted-foreground text-sm">{t("role.studentDesc")}</p>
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
                  <h3 className="text-lg font-black text-primary mb-1">{t(role.key)}</h3>
                  <p className="text-xs text-foreground/70 mb-3 leading-relaxed">{t(`${role.key}Desc`)}</p>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${role.badgeColor}`}>{t(role.badgeKey)}</span>
                  <p className="text-xs text-muted-foreground mt-2">{t(`${role.key}Sub`)}</p>
                </button>
              ))}
            </div>
            <Button onClick={handleRoleNext} disabled={!selected || saveRole.isPending}
              className="w-full rounded-2xl h-12 text-base font-bold bg-primary hover:bg-primary/90 text-white gap-2">
              {saveRole.isPending ? <><Loader2 className="w-4 h-4 animate-spin" /> {t("role.processing")}</> : (
                <>{selected ? t("role.startAs", { role: t(ROLES.find(r => r.id === selected)?.key) }) : t("role.chooseRole")}{selected && <ChevronRight className="w-5 h-5" />}</>
              )}
            </Button>
          </>
        )}

        {/* Step 2: 학생 추가정보 */}
        {step === 2 && (
          <div className="bg-white rounded-2xl shadow-lg p-6 space-y-5">

            {/* 닉네임 */}
            <div>
              <label className="block text-sm font-bold text-primary mb-1">{t("role.nickname")} <span className="text-muted-foreground font-normal">{t("role.nicknameOpt")}</span></label>
              <Input
                value={nickname}
                onChange={e => setNickname(e.target.value)}
                placeholder={t("role.nicknamePh")}
                className="rounded-xl"
                maxLength={20}
              />
              <p className="text-xs text-muted-foreground mt-1">{t("role.nicknameHint")}</p>
            </div>

            {/* 학교명 */}
            <div>
              <label className="block text-sm font-bold text-primary mb-1">{t("role.school")} <span className="text-muted-foreground font-normal">{t("role.nicknameOpt")}</span></label>
              <Input
                value={schoolName}
                onChange={e => setSchoolName(e.target.value)}
                placeholder={t("role.schoolPh")}
                className="rounded-xl"
                maxLength={30}
              />
            </div>

            {/* 학교 종류 */}
            <div>
              <label className="block text-sm font-bold text-primary mb-2">{t("role.schoolType")}</label>
              <div className="flex flex-wrap gap-2">
                {SCHOOL_TYPES.map((type) => (
                  <button key={type.v} onClick={() => setSchoolType(type.v)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${schoolType === type.v ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/50"}`}>
                    {t(type.k)}
                  </button>
                ))}
              </div>
            </div>

            {/* 랭킹 공개 여부 */}
            <div>
              <label className="block text-sm font-bold text-primary mb-2">{t("role.rankOpen")}</label>
              <div className="flex gap-3">
                <button onClick={() => setRankingPublic(true)}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-sm font-semibold transition-all ${rankingPublic ? "bg-green-50 border-green-400 text-green-700" : "border-border text-muted-foreground hover:border-green-300"}`}>
                  <Globe className="w-4 h-4" /> {t("role.open")}
                </button>
                <button onClick={() => setRankingPublic(false)}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-sm font-semibold transition-all ${!rankingPublic ? "bg-gray-100 border-gray-400 text-gray-700" : "border-border text-muted-foreground hover:border-gray-300"}`}>
                  <Lock className="w-4 h-4" /> {t("role.private")}
                </button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">{t("role.openHint")}</p>
            </div>

            <div className="flex gap-3 pt-2">
              <Button variant="outline" onClick={() => setStep(1)} className="rounded-xl flex-1">
                {t("role.prev")}
              </Button>
              <Button onClick={() => saveRole.mutate("learner")} disabled={saveRole.isPending}
                className="flex-1 rounded-xl bg-primary hover:bg-primary/90 text-white gap-2">
                {saveRole.isPending ? <><Loader2 className="w-4 h-4 animate-spin" /> {t("role.processing")}</> : t("role.doneStart")}
              </Button>
            </div>
          </div>
        )}

        <p className="text-center text-xs text-muted-foreground mt-4">{t("role.footer")}</p>
      </div>
    </div>
  );
}