import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import { GraduationCap, BookOpen, Shield, Eye, EyeOff, ArrowRight, Heart } from "lucide-react";

const ROLES = [
  {
    id: "learner",
    label: "학습자",
    desc: "영어 말하기 게임과 AI 일기로 실력 향상",
    icon: BookOpen,
    color: "border-secondary text-secondary bg-secondary/5",
    activeColor: "border-secondary bg-secondary text-white",
  },
  {
    id: "instructor",
    label: "강사",
    desc: "학습자 관리, 피드백, 숙제 배정",
    icon: GraduationCap,
    color: "border-primary text-primary bg-primary/5",
    activeColor: "border-primary bg-primary text-white",
  },
  {
    id: "parent",
    label: "학부모",
    desc: "자녀 학습 현황 모니터링 및 알림",
    icon: Heart,
    color: "border-pink-500 text-pink-600 bg-pink-50",
    activeColor: "border-pink-500 bg-pink-500 text-white",
  },
  {
    id: "admin",
    label: "관리자",
    desc: "전체 서비스 현황 및 회원 관리",
    icon: Shield,
    color: "border-red-500 text-red-600 bg-red-50",
    activeColor: "border-red-500 bg-red-600 text-white",
  },
];

export default function AuthPage() {
  const [mode, setMode] = useState("login"); // login | register
  const [role, setRole] = useState("learner");
  const [showPw, setShowPw] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [parentForm, setParentForm] = useState({ childName: "", childEmail: "" });
  const [parentMsg, setParentMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (mode === "register") {
      if (!form.name.trim()) { setError("이름을 입력해주세요."); setLoading(false); return; }
      if (!form.email.trim()) { setError("이메일을 입력해주세요."); setLoading(false); return; }
      if (form.password.length < 6) { setError("비밀번호는 6자 이상이어야 합니다."); setLoading(false); return; }
    }

    if (mode === "register") {
      localStorage.setItem("pendingRole", role);
      if (role === "parent") {
        localStorage.setItem("pendingParentChild", JSON.stringify(parentForm));
      }
    }
    base44.auth.redirectToLogin();
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5 flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-lg">
        {/* 로고 */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary shadow-lg mb-4">
            <span className="text-white font-black text-xl">YG</span>
          </div>
          <h1 className="text-3xl font-black text-primary">영고클릭 English Go</h1>
          <p className="text-muted-foreground text-sm mt-1">말문이 트이는 영어 학습 플랫폼</p>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-border overflow-hidden">
          {/* 탭 */}
          <div className="flex border-b border-border">
            {[{ id: "login", label: "로그인" }, { id: "register", label: "회원가입" }].map(tab => (
              <button
                key={tab.id}
                onClick={() => { setMode(tab.id); setError(""); }}
                className={`flex-1 py-4 text-sm font-bold transition-colors ${
                  mode === tab.id
                    ? "text-primary border-b-2 border-primary bg-primary/5"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                {/* 역할 선택 (회원가입 시) */}
                {mode === "register" && (
                  <div className="mb-6">
                    <p className="text-sm font-bold text-primary mb-3">역할 선택</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {ROLES.map(r => {
                        const Icon = r.icon;
                        const isActive = role === r.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setRole(r.id)}
                            className={`border-2 rounded-2xl p-3 text-center transition-all ${
                              isActive ? r.activeColor : r.color
                            }`}
                          >
                            <Icon className="w-6 h-6 mx-auto mb-1" />
                            <div className="text-xs font-black">{r.label}</div>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-muted-foreground mt-2 text-center">
                      {ROLES.find(r => r.id === role)?.desc}
                    </p>
                  </div>
                )}

                {/* 학부모 자녀 연동 추가 입력 */}
                {mode === "register" && role === "parent" && (
                  <div className="mb-4 p-4 bg-pink-50 border border-pink-200 rounded-2xl space-y-3">
                    <p className="text-sm font-bold text-pink-700">자녀 연동 정보 (선택)</p>
                    <div>
                      <label className="text-xs font-bold text-muted-foreground block mb-1">자녀 이름</label>
                      <Input
                        placeholder="홍길동"
                        value={parentForm.childName}
                        onChange={e => setParentForm(p => ({ ...p, childName: e.target.value }))}
                        className="rounded-xl h-10"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-muted-foreground block mb-1">자녀 이메일 (영고클릭 가입된 계정)</label>
                      <Input
                        placeholder="child@email.com"
                        value={parentForm.childEmail}
                        onChange={e => setParentForm(p => ({ ...p, childEmail: e.target.value }))}
                        className="rounded-xl h-10"
                      />
                    </div>
                    <p className="text-xs text-pink-600">가입 후 대시보드에서 연동 요청을 전송할 수 있습니다.</p>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === "register" && (
                    <div>
                      <label className="text-xs font-bold text-muted-foreground block mb-1.5">이름</label>
                      <Input
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        placeholder="홍길동"
                        className="rounded-xl h-12"
                        required
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-bold text-muted-foreground block mb-1.5">이메일</label>
                    <Input
                      name="email"
                      type="email"
                      value={form.email}
                      onChange={handleChange}
                      placeholder="example@email.com"
                      className="rounded-xl h-12"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-muted-foreground block mb-1.5">비밀번호</label>
                    <div className="relative">
                      <Input
                        name="password"
                        type={showPw ? "text" : "password"}
                        value={form.password}
                        onChange={handleChange}
                        placeholder={mode === "register" ? "6자 이상 입력" : "비밀번호 입력"}
                        className="rounded-xl h-12 pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw(!showPw)}
                        className="absolute right-3 top-3 text-muted-foreground"
                      >
                        {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
                      {error}
                    </div>
                  )}

                  <Button
                    type="submit"
                    disabled={loading}
                    size="lg"
                    className="w-full rounded-xl py-6 bg-secondary hover:bg-secondary/90 text-white font-bold text-base mt-2"
                  >
                    {loading ? "처리중..." : mode === "login" ? (
                      <><ArrowRight className="w-5 h-5 mr-2" /> 로그인</>
                    ) : (
                      <><ArrowRight className="w-5 h-5 mr-2" /> 가입하기</>
                    )}
                  </Button>
                </form>

                {mode === "login" && (
                  <div className="mt-6 pt-5 border-t border-border">
                    <p className="text-center text-sm text-muted-foreground mb-4">처음 방문하셨나요?</p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setMode("register")}
                      className="w-full rounded-xl border-2"
                    >
                      회원가입 →
                    </Button>
                  </div>
                )}

                {mode === "register" && (
                  <p className="text-center text-xs text-muted-foreground mt-4">
                    이미 계정이 있으신가요?{" "}
                    <button onClick={() => setMode("login")} className="text-secondary font-bold hover:underline">
                      로그인
                    </button>
                  </p>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground mt-6">
          코리언클릭 국제교육원 공식 플랫폼 · 2001년 설립
        </p>
      </div>
    </div>
  );
}