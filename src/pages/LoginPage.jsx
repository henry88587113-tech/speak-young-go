import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { unlockDeviceLimit, relockDeviceLimit, isDeviceLimitBypassed } from "@/lib/deviceId";
import { useI18n } from "@/lib/i18n";
import { ROLE_OPTIONS, signInEmail, signInGoogle, signUp } from "@/lib/account";
import {
  GraduationCap, BookOpen, Heart, Shield, ChevronRight, LogIn, Mail, Lock, UserPlus, User, Sparkles, Loader2, AlertCircle,
} from "lucide-react";

// 로그인 화면 — ① 이메일 로그인 ② 회원가입 ③ 데모 체험(시드 계정 4종)
const ROLE_META = [
  { key: "learner", icon: GraduationCap, labelKey: "nav.learner", home: "/dashboard" },
  { key: "parent", icon: Heart, labelKey: "nav.parent", home: "/parent" },
  { key: "instructor", icon: BookOpen, labelKey: "nav.instructor", home: "/instructor" },
  { key: "admin", icon: Shield, labelKey: "nav.admin", home: "/admin" },
];

const TABS = [
  { id: "login", label: "이메일 로그인", icon: LogIn },
  { id: "signup", label: "회원가입", icon: UserPlus },
  { id: "demo", label: "데모 체험", icon: Sparkles },
];

export default function LoginPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const roles = base44.__demo.listDemoRoles();

  const [tab, setTab] = useState("login");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [signupForm, setSignupForm] = useState({ name: "", email: "", password: "", password2: "", role: "learner" });
  // 관리자·테스트 기기 해제 (1기기 1계정 제한 예외)
  const [showUnlock, setShowUnlock] = useState(false);
  const [unlockCode, setUnlockCode] = useState("");
  const [unlockMsg, setUnlockMsg] = useState("");
  const [bypassed, setBypassed] = useState(() => isDeviceLimitBypassed());

  const handleUnlock = (e) => {
    e.preventDefault();
    if (unlockDeviceLimit(unlockCode)) {
      setBypassed(true);
      setUnlockMsg("");
      setUnlockCode("");
    } else {
      setUnlockMsg("코드가 맞지 않아요.");
    }
  };

  const loginDemo = (key, fallbackHome) => {
    base44.__demo.setDemoRole(key);
    const role = roles.find((r) => r.key === key);
    navigate(role?.home || fallbackHome || "/", { replace: true });
  };

  const submitLogin = async (e) => {
    e?.preventDefault?.();
    if (busy) return;
    setMessage("");
    setBusy(true);
    const res = await signInEmail(loginForm);
    setBusy(false);
    if (!res.ok) {
      setMessage(res.message);
      return;
    }
    navigate(res.home || "/dashboard", { replace: true });
  };

  const submitSignup = async (e) => {
    e?.preventDefault?.();
    if (busy) return;
    setMessage("");
    if (signupForm.password !== signupForm.password2) {
      setMessage("비밀번호가 서로 달라요. 다시 확인해 주세요.");
      return;
    }
    setBusy(true);
    const res = await signUp({
      name: signupForm.name,
      email: signupForm.email,
      password: signupForm.password,
      role: signupForm.role,
    });
    setBusy(false);
    if (!res.ok) {
      setMessage(res.message);
      return;
    }
    navigate(res.home || "/dashboard", { replace: true });
  };

  const submitGoogle = async () => {
    if (busy) return;
    setMessage("");
    setBusy(true);
    const res = await signInGoogle();
    setBusy(false);
    if (!res.ok) {
      setMessage(res.message);
      return;
    }
    navigate(res.home || "/dashboard", { replace: true });
  };

  const field = "h-11 w-full rounded-xl border border-border bg-white pl-9 pr-3 text-sm text-primary outline-none transition focus:border-secondary/60";

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-br from-[#f0f6ff] to-[#e6eefb] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-3xl border border-border shadow-xl p-6 sm:p-8" data-testid="login-card">
        <div className="text-center mb-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-primary flex items-center justify-center mb-3">
            <LogIn className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-black text-primary">{t("login.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("login.subtitle")}</p>
        </div>

        {/* 구글 로그인 */}
        <button
          type="button"
          onClick={submitGoogle}
          disabled={busy}
          data-testid="login-google-btn"
          className="mb-4 flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:border-slate-300 active:scale-[0.99] disabled:opacity-50"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : (
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
          )}
          <span>Google 계정으로 로그인</span>
        </button>

        <div className="relative mb-4 flex items-center justify-center">
          <div className="w-full border-t border-slate-200" />
          <span className="absolute bg-white px-3 text-xs text-muted-foreground">또는 이메일 / 데모</span>
        </div>

        {/* 탭 */}
        <div className="mb-4 grid grid-cols-3 gap-1 rounded-2xl bg-muted p-1" data-testid="login-tabs">
          {TABS.map((item) => {
            const Icon = item.icon;
            const on = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => { setTab(item.id); setMessage(""); }}
                data-testid={`login-tab-${item.id}`}
                className={`flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11.5px] font-bold transition ${on ? "bg-white text-primary shadow-sm" : "text-muted-foreground hover:text-primary"}`}
              >
                <Icon className="h-3.5 w-3.5" /> {item.label}
              </button>
            );
          })}
        </div>

        {message && (
          <p className="mb-3 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[11.5px] leading-relaxed text-rose-700" data-testid="login-message">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {message}
          </p>
        )}

        {/* ① 이메일 로그인 */}
        {tab === "login" && (
          <form onSubmit={submitLogin} className="space-y-2.5" data-testid="login-form">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="email"
                value={loginForm.email}
                onChange={(e) => setLoginForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="이메일"
                autoComplete="username"
                className={field}
                data-testid="login-email"
                required
              />
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                value={loginForm.password}
                onChange={(e) => setLoginForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="비밀번호"
                autoComplete="current-password"
                className={field}
                data-testid="login-password"
                required
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[13px] font-black text-white transition hover:bg-primary/90 disabled:opacity-50"
              data-testid="login-submit"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />} 로그인
            </button>
            <p className="text-center text-[11px] text-muted-foreground">
              아직 회원이 아니신가요?{" "}
              <button type="button" onClick={() => { setTab("signup"); setMessage(""); }} className="font-bold text-secondary underline underline-offset-2">
                회원가입
              </button>
            </p>
          </form>
        )}

        {/* ② 회원가입 */}
        {tab === "signup" && (
          <form onSubmit={submitSignup} className="space-y-2.5" data-testid="signup-form">
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={signupForm.name}
                onChange={(e) => setSignupForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="이름 (예: 이하늘)"
                autoComplete="name"
                className={field}
                data-testid="signup-name"
                required
              />
            </div>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="email"
                value={signupForm.email}
                onChange={(e) => setSignupForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="이메일"
                autoComplete="username"
                className={field}
                data-testid="signup-email"
                required
              />
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                value={signupForm.password}
                onChange={(e) => setSignupForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="비밀번호 (6자 이상)"
                autoComplete="new-password"
                minLength={6}
                className={field}
                data-testid="signup-password"
                required
              />
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                value={signupForm.password2}
                onChange={(e) => setSignupForm((f) => ({ ...f, password2: e.target.value }))}
                placeholder="비밀번호 확인"
                autoComplete="new-password"
                className={field}
                data-testid="signup-password2"
                required
              />
            </div>
            <div>
              <p className="mb-1 text-[11px] font-bold text-primary">역할</p>
              <div className="grid grid-cols-3 gap-1.5" data-testid="signup-role">
                {ROLE_OPTIONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSignupForm((f) => ({ ...f, role: r.id }))}
                    data-testid={`signup-role-${r.id}`}
                    className={`rounded-xl border px-2 py-2 text-[11px] font-bold transition ${
                      signupForm.role === r.id
                        ? "border-secondary bg-secondary/10 text-secondary"
                        : "border-border bg-white text-muted-foreground hover:border-secondary/40"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-secondary text-[13px] font-black text-white transition hover:brightness-105 disabled:opacity-50"
              data-testid="signup-submit"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} 가입하고 시작하기
            </button>
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              비밀번호는 평문으로 저장하지 않고 해시로만 보관합니다. 가입하면 바로 로그인되어 학습 화면으로 들어갑니다.
            </p>
          </form>
        )}

        {/* ③ 데모 체험 */}
        {tab === "demo" && (
          <div className="space-y-2" data-testid="demo-login">
            {ROLE_META.map((meta) => {
              const Icon = meta.icon;
              const role = roles.find((r) => r.key === meta.key);
              return (
                <button
                  key={meta.key}
                  onClick={() => loginDemo(meta.key, meta.home)}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl border border-border hover:border-primary/40 hover:bg-primary/5 transition-colors text-left"
                  data-testid={`demo-login-${meta.key}`}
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
            <p className="pt-1 text-[11px] leading-relaxed text-muted-foreground">{t("login.hint")}</p>
          </div>
        )}

        <div className="mt-4 text-center">
          <Link to="/" className="text-xs font-semibold text-primary hover:underline">
            {t("login.backHome")}
          </Link>
        </div>

        {/* 관리자·테스트 기기 해제 — 1기기 1계정 제한의 예외 (대표님·QA용) */}
        <div className="mt-5 border-t border-border pt-3 text-center" data-testid="device-unlock-area">
          {bypassed ? (
            <p className="text-[11px] font-semibold text-green-600">
              이 기기는 테스트 기기로 해제돼 있어요.{" "}
              <button
                type="button"
                className="underline"
                onClick={() => { relockDeviceLimit(); setBypassed(false); setUnlockMsg(""); }}
              >
                다시 잠그기
              </button>
            </p>
          ) : (
            <>
              <button
                type="button"
                className="text-[11px] text-muted-foreground underline"
                onClick={() => { setShowUnlock((v) => !v); setUnlockMsg(""); }}
              >
                관리자·테스트 기기 해제
              </button>
              {showUnlock && (
                <form onSubmit={handleUnlock} className="mt-2 flex items-center justify-center gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    value={unlockCode}
                    onChange={(e) => setUnlockCode(e.target.value)}
                    placeholder="관리자 코드"
                    className="h-9 w-28 rounded-lg border border-border px-2 text-center text-sm"
                    data-testid="device-unlock-code"
                  />
                  <button type="submit" className="h-9 rounded-lg border border-border px-3 text-xs font-bold" data-testid="device-unlock-submit">해제</button>
                </form>
              )}
              {unlockMsg && <p className="mt-2 text-[11px] font-semibold text-red-500">{unlockMsg}</p>}
            </>
          )}
          <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
            같은 휴대폰에서는 1개 계정만 만들 수 있어요. (문자 인증 없이 0원으로 중복 가입만 막습니다 · 관리자 코드는 본사에서 안내)
          </p>
        </div>
      </div>
    </div>
  );
}
