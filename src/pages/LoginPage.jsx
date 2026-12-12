import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useI18n } from "@/lib/i18n";
import { GraduationCap, BookOpen, Heart, Shield, ChevronRight, LogIn } from "lucide-react";

// 데모 로그인 화면 — 역할을 고르면 그 역할의 사용자로 로그인되어 홈으로 들어간다.
// (정적 배포판에는 인증 서버가 없어, 시드 계정 4종으로 로그인한다)
const ROLE_META = [
  { key: "learner", icon: GraduationCap, labelKey: "nav.learner", home: "/dashboard" },
  { key: "parent", icon: Heart, labelKey: "nav.parent", home: "/parent" },
  { key: "instructor", icon: BookOpen, labelKey: "nav.instructor", home: "/instructor" },
  { key: "admin", icon: Shield, labelKey: "nav.admin", home: "/admin" },
];

export default function LoginPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const roles = base44.__demo.listDemoRoles();

  const login = (key, fallbackHome) => {
    base44.__demo.setDemoRole(key);
    const role = roles.find((r) => r.key === key);
    navigate(role?.home || fallbackHome || "/", { replace: true });
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-br from-[#f0f6ff] to-[#e6eefb] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-3xl border border-border shadow-xl p-6 sm:p-8">
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-primary flex items-center justify-center mb-3">
            <LogIn className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-black text-primary">{t("login.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("login.subtitle")}</p>
        </div>

        <div className="space-y-2">
          {ROLE_META.map((meta) => {
            const Icon = meta.icon;
            const role = roles.find((r) => r.key === meta.key);
            return (
              <button
                key={meta.key}
                onClick={() => login(meta.key, meta.home)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl border border-border hover:border-primary/40 hover:bg-primary/5 transition-colors text-left"
              >
                <span className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <Icon className="w-4.5 h-4.5 text-primary" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-foreground">
                    {t(meta.labelKey)}
                    {role?.name ? <span className="ml-1.5 text-xs font-semibold text-muted-foreground">{role.name}</span> : null}
                  </span>
                  <span className="block text-[11px] text-muted-foreground truncate">
                    {role?.description || meta.home}
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
              </button>
            );
          })}
        </div>

        <p className="mt-5 text-[11px] leading-relaxed text-muted-foreground text-center">{t("login.hint")}</p>

        <div className="mt-4 text-center">
          <Link to="/" className="text-xs font-semibold text-primary hover:underline">
            {t("login.backHome")}
          </Link>
        </div>
      </div>
    </div>
  );
}
