import React, { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bell, ChevronDown, LayoutDashboard, Users, GraduationCap, BookOpen, BarChart2, Settings, LogOut, FileText, Globe, Shield } from "lucide-react";
import { base44 } from "@/api/base44Client";
import NotificationBell from "./NotificationBell";

// 상단 메뉴 그룹 (5개). path가 있으면 직접 링크, items가 있으면 드롭다운/아코디언.
// comingSoon: true 항목은 신규 페이지 미생성으로 임의 URL 연결 없이 비활성 "준비중" 표시.
const MENU_GROUPS = [
  {
    label: "영고 소개",
    path: "/about",
    items: [
      { label: "영고클릭 소개", path: "/about" },
      { label: "학습 시스템 및 교육 소개", path: "/koreanclick" },
      { label: "학습과정", path: "/curriculum" },
      { label: "Zoom 수업 안내", path: "/zoom-guide" },
      { label: "회사소개", path: "/company" },
    ],
  },
  {
    label: "학습하기",
    items: [
      { label: "영어 학습", path: "/dashboard" },
      { label: "게임학습", path: "/games" },
      { label: "웹교재실", path: "/webzine" },
      { label: "🎧 듣고 따라 말하기 교재", path: "/listening-textbooks" },
      { label: "📄 내 이미지/PDF로 듣기", path: "/listen-and-repeat" },
    ],
  },
  {
  label: "커뮤니티",
  items: [
    { label: "공지사항", path: "/news" },
    { label: "영고클릭 TV", path: "/younggo-tv" },
    { label: "랭킹", path: "/ranking" },
  ],
  },
  {
    label: "마이페이지",
    items: [
      { label: "내 학습기록", path: "/my-report" },
      { label: "일기장", path: "/diary" },
      { label: "설정", path: "/settings" },
    ],
  },
];

const ADMIN_EMAILS = ["henry7113@gmail.com"];

export default function Navbar({ user }) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [lang, setLang] = useState("KO");
  const [openGroup, setOpenGroup] = useState(null);
  const [openMobileGroup, setOpenMobileGroup] = useState(null);
  const dropdownRef = useRef(null);
  const langRef = useRef(null);
  const menuRef = useRef(null);
  const location = useLocation();

  const isAdmin = ADMIN_EMAILS.includes(user?.email) || user?.role === "admin" || user?.primary_role === "admin";
  const isInstructor = user?.role === "instructor" || user?.primary_role === "instructor";
  const isParent = user?.role === "parent" || user?.primary_role === "parent";
  const dashboardPath = isAdmin ? "/admin" : isInstructor ? "/instructor" : isParent ? "/parent" : "/dashboard";

  const isActive = (path) => location.pathname === path;

  useEffect(() => {
    setOpenGroup(null);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
      if (langRef.current && !langRef.current.contains(e.target)) {
        setLangOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpenGroup(null);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpenGroup(null);
        setDropdownOpen(false);
        setLangOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-border shadow-sm" style={{ paddingRight: "env(safe-area-inset-right)" }}>
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center h-16 gap-2 sm:gap-4 min-w-0">

          {/* 왼쪽: 로고 + 이름 */}
          <Link to="/" className="flex items-center gap-2 shrink min-w-[80px] sm:min-w-[160px] xl:min-w-[180px]">
            <img
              src="https://pub-02149d5eba074d778bfdc75f5af1933f.r2.dev/logo/%EC%83%81%EB%8B%A8%EC%99%BC%EC%AA%BD%EB%A1%9C%EA%B3%A0.png"
              alt="영고클릭 로고"
              className="h-7 sm:h-12 md:h-12 w-auto max-w-[80px] sm:max-w-none"
            />
            <span className="hidden sm:block font-black text-lg text-primary whitespace-nowrap">영고클릭</span>
          </Link>

          {/* 가운데: 메뉴 (데스크톱) — 5개 그룹 드롭다운 */}
          <div ref={menuRef} className="hidden lg:flex flex-1 items-center justify-center gap-1 xl:gap-2">
            {MENU_GROUPS.map((group) => {
              if (group.path && !group.items) {
                return (
                  <Link
                    key={group.label}
                    to={group.path}
                    className={`relative px-3 xl:px-5 py-2.5 text-[15px] font-bold transition-all whitespace-nowrap rounded-xl ${
                      isActive(group.path)
                        ? "text-primary bg-primary/5"
                        : "text-foreground/60 hover:text-foreground hover:bg-muted/50"
                    }`}
                  >
                    {group.label}
                    {isActive(group.path) && (
                      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-secondary rounded-full" />
                    )}
                  </Link>
                );
              }
              const isOpen = openGroup === group.label;
              const hasActive = group.items.some((it) => it.path && isActive(it.path));
              return (
                <div key={group.label} className="relative flex items-center">
                  {group.path ? (
                    <>
                      <Link
                        to={group.path}
                        onClick={() => setOpenGroup(null)}
                        className={`relative px-3 xl:px-5 py-2.5 rounded-l-xl text-[15px] font-bold transition-all whitespace-nowrap ${
                          (group.path && isActive(group.path)) || isOpen || hasActive
                            ? "text-primary bg-primary/5"
                            : "text-foreground/60 hover:text-foreground hover:bg-muted/50"
                        }`}
                      >
                        {group.label}
                        {((group.path && isActive(group.path)) || hasActive) && !isOpen && (
                          <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-secondary rounded-full" />
                        )}
                      </Link>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-haspopup="true"
                        aria-controls={`megamenu-${group.label}`}
                        onClick={() => setOpenGroup(isOpen ? null : group.label)}
                        className={`px-2 py-2.5 rounded-r-xl text-[15px] font-bold transition-all ${
                          isOpen || hasActive
                            ? "text-primary bg-primary/5"
                            : "text-foreground/60 hover:text-foreground hover:bg-muted/50"
                        }`}
                      >
                        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-haspopup="true"
                      aria-controls={`megamenu-${group.label}`}
                      onClick={() => setOpenGroup(isOpen ? null : group.label)}
                      className={`relative px-3 xl:px-5 py-2.5 rounded-xl text-[15px] font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                        isOpen || hasActive
                          ? "text-primary bg-primary/5"
                          : "text-foreground/60 hover:text-foreground hover:bg-muted/50"
                      }`}
                    >
                      {group.label}
                      <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                      {hasActive && !isOpen && (
                        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-secondary rounded-full" />
                      )}
                    </button>
                  )}
                  {isOpen && (
                    <div id={`megamenu-${group.label}`} className="absolute left-0 top-full pt-3 z-50">
                      <div className="w-72 bg-white rounded-2xl shadow-2xl border border-border overflow-hidden">
                        <div className="px-5 pt-4 pb-2 bg-gradient-to-r from-primary/5 to-transparent">
                          <span className="text-xs font-bold text-primary uppercase tracking-wider">{group.label}</span>
                        </div>
                        <div className="p-2">
                          {group.items.map((item) =>
                            item.comingSoon ? (
                              <div
                                key={item.label}
                                className="flex items-center justify-between px-4 py-3 rounded-xl text-[15px] font-semibold text-muted-foreground/50 cursor-not-allowed"
                              >
                                <span>{item.label}</span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">준비중</span>
                              </div>
                            ) : (
                              <Link
                                key={item.label}
                                to={item.path}
                                onClick={() => setOpenGroup(null)}
                                className={`flex items-center px-4 py-3 rounded-xl text-[15px] font-semibold transition-all ${
                                  isActive(item.path)
                                    ? "text-primary bg-primary/10"
                                    : "text-foreground/80 hover:bg-muted hover:text-primary"
                                }`}
                              >
                                {item.label}
                              </Link>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* 오른쪽 */}
          <div className="flex items-center gap-1 ml-auto shrink-0">

            {/* 언어 선택 */}
            <div className="relative" ref={langRef}>
              <button
                onClick={() => setLangOpen(!langOpen)}
                className="flex items-center gap-1 px-2 py-2 sm:px-3 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <Globe className="w-4 h-4 shrink-0" />
                <span className="hidden min-[400px]:inline text-sm font-semibold">{lang}</span>
                <ChevronDown className={`hidden min-[400px]:block w-3 h-3 transition-transform ${langOpen ? "rotate-180" : ""}`} />
              </button>
              {langOpen && (
                <div className="absolute right-0 top-full mt-2 w-28 bg-white rounded-2xl shadow-xl border border-border py-1 z-50">
                  {["KO", "EN"].map(l => (
                    <button key={l} onClick={() => { setLang(l); setLangOpen(false); }}
                      className={`flex items-center w-full px-4 py-2 text-sm font-semibold transition-colors ${
                        lang === l ? "text-primary bg-primary/5" : "text-foreground/70 hover:bg-muted"
                      }`}>
                      {l === "KO" ? "한국어" : "English"}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {user ? (
              <>
                {/* 알림 벨 */}
                <NotificationBell user={user} />

                {/* 관리자 모드 버튼 (관리자만 표시) */}
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold text-primary border border-primary/20 hover:bg-primary/5 transition-colors whitespace-nowrap"
                    title="관리자 모드"
                  >
                    <Shield className="w-4 h-4" />
                    관리자 모드
                  </Link>
                )}

                {/* 사용자 드롭다운 */}
                <div className="relative" ref={dropdownRef}>
                  <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-2 rounded-xl hover:bg-muted transition-colors"
                  >
                    <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-white text-xs font-black shrink-0">
                      {user.full_name?.charAt(0) || "U"}
                    </div>
                    <span className="hidden sm:block text-sm font-semibold text-foreground max-w-[100px] truncate">
                      {user.full_name}
                    </span>
                    <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform shrink-0 ${dropdownOpen ? "rotate-180" : ""}`} />
                  </button>

                  {dropdownOpen && (
                    <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl shadow-xl border border-border py-2 z-50">
                      <div className="px-4 py-3 border-b border-border">
                        <div className="font-bold text-sm text-foreground truncate">{user.full_name}</div>
                        <div className="text-xs text-muted-foreground truncate mt-0.5">{user.email}</div>
                        <div className="mt-1.5 inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                          {isAdmin ? "관리자" : isInstructor ? "강사" : isParent ? "학부모" : "학습자"}
                        </div>
                      </div>
                      <div className="py-1.5">
                        <DropItem icon={<LayoutDashboard className="w-4 h-4" />} label="대시보드" to={dashboardPath} onClick={() => setDropdownOpen(false)} />
                        <DropItem icon={<FileText className="w-4 h-4" />} label="결과지" to="/report" onClick={() => setDropdownOpen(false)} />
                        {isAdmin && (
                          <>
                            <div className="px-4 pt-2 pb-1">
                              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">관리자</span>
                            </div>
                            <DropItem icon={<Users className="w-4 h-4" />} label="사용자관리" to="/admin" onClick={() => setDropdownOpen(false)} />
                            <DropItem icon={<GraduationCap className="w-4 h-4" />} label="강사관리" to="/admin" onClick={() => setDropdownOpen(false)} />
                            <DropItem icon={<BookOpen className="w-4 h-4" />} label="콘텐츠" to="/admin/content" onClick={() => setDropdownOpen(false)} />
                            <DropItem icon={<BarChart2 className="w-4 h-4" />} label="통계" to="/admin" onClick={() => setDropdownOpen(false)} />
                          </>
                        )}
                        <div className="mx-3 my-1.5 border-t border-border" />
                        <DropItem icon={<Settings className="w-4 h-4" />} label="설정" to="/settings" onClick={() => setDropdownOpen(false)} />
                        <button
                          onClick={() => { setDropdownOpen(false); base44.auth.logout(); }}
                          className="flex items-center gap-3 w-full px-4 py-2 text-sm font-semibold text-destructive hover:bg-destructive/5 transition-colors"
                        >
                          <LogOut className="w-4 h-4" />
                          로그아웃
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <button
                  onClick={() => base44.auth.redirectToLogin()}
                  className="text-sm font-semibold text-foreground/70 hover:text-foreground px-3 py-2 rounded-xl hover:bg-muted transition-colors"
                >
                  로그인
                </button>
                <button
                  onClick={() => base44.auth.redirectToLogin()}
                  className="text-sm font-bold bg-secondary text-white px-4 py-2 rounded-xl hover:bg-secondary/90 transition-colors"
                >
                  회원가입
                </button>
              </>
            )}

            {/* 모바일 햄버거 */}
            <button
              className="lg:hidden p-2 rounded-xl hover:bg-muted text-muted-foreground shrink-0 relative z-10"
              onClick={() => { setMobileOpen(!mobileOpen); setOpenMobileGroup(null); }}
              aria-label="메뉴 열기"
            >
              <div className={`w-5 h-0.5 bg-current mb-1 transition-all ${mobileOpen ? "rotate-45 translate-y-2" : ""}`} />
              <div className={`w-5 h-0.5 bg-current mb-1 transition-all ${mobileOpen ? "opacity-0" : ""}`} />
              <div className={`w-5 h-0.5 bg-current transition-all ${mobileOpen ? "-rotate-45 -translate-y-2" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* 모바일 메뉴 */}
      <div className={`lg:hidden border-t border-border bg-white transition-all duration-300 ease-in-out overflow-hidden ${mobileOpen ? "max-h-[80vh] overflow-y-auto opacity-100" : "max-h-0 opacity-0"}`}>
        <div className="px-4 py-3 space-y-1.5">
          {MENU_GROUPS.map((group) => {
            if (group.path && !group.items) {
              return (
                <Link
                  key={group.label}
                  to={group.path}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center px-4 py-3.5 rounded-xl text-[15px] font-bold transition-colors ${
                    isActive(group.path) ? "bg-primary/10 text-primary" : "text-foreground/70 hover:bg-muted"
                  }`}
                >
                  {group.label}
                </Link>
              );
            }
            const isOpen = openMobileGroup === group.label;
            const hasActive = group.items.some((it) => it.path && isActive(it.path));
            return (
              <div key={group.label}>
                {group.path ? (
                  <div className="flex items-center">
                    <Link
                      to={group.path}
                      onClick={() => { setMobileOpen(false); setOpenMobileGroup(null); }}
                      className={`flex-1 px-4 py-3.5 rounded-l-xl text-[15px] font-bold transition-colors ${
                        (group.path && isActive(group.path)) || isOpen || hasActive ? "bg-primary/10 text-primary" : "text-foreground/70 hover:bg-muted"
                      }`}
                    >
                      {group.label}
                    </Link>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenMobileGroup(isOpen ? null : group.label)}
                      className={`px-4 py-3.5 rounded-r-xl text-[15px] font-bold transition-colors ${
                        isOpen || hasActive ? "bg-primary/10 text-primary" : "text-foreground/70 hover:bg-muted"
                      }`}
                    >
                      <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenMobileGroup(isOpen ? null : group.label)}
                    className={`flex items-center justify-between w-full px-4 py-3.5 rounded-xl text-[15px] font-bold transition-colors ${
                      isOpen || hasActive ? "bg-primary/10 text-primary" : "text-foreground/70 hover:bg-muted"
                    }`}
                  >
                    {group.label}
                    <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                )}
                <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? "max-h-96 opacity-100" : "max-h-0 opacity-0"}`}>
                  <div className="pl-4 pt-1 pb-1 space-y-0.5">
                    {group.items.map((item) =>
                      item.comingSoon ? (
                        <div
                          key={item.label}
                          className="flex items-center justify-between px-4 py-3 rounded-xl text-[15px] font-semibold text-muted-foreground/50 cursor-not-allowed"
                        >
                          <span>{item.label}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">준비중</span>
                        </div>
                      ) : (
                        <Link
                          key={item.label}
                          to={item.path}
                          onClick={() => { setMobileOpen(false); setOpenMobileGroup(null); }}
                          className={`flex items-center px-4 py-3 rounded-xl text-[15px] font-semibold transition-colors ${
                            isActive(item.path) ? "text-primary bg-primary/5" : "text-foreground/70 hover:bg-muted"
                          }`}
                        >
                          {item.label}
                        </Link>
                      )
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {user ? (
            <div className="border-t border-border pt-3 mt-2 space-y-1">
              <Link to={dashboardPath} onClick={() => setMobileOpen(false)} className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-foreground/70 hover:bg-muted">
                <LayoutDashboard className="w-4 h-4" /> 대시보드
              </Link>
              {isAdmin && (
                <Link to="/admin" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-primary hover:bg-primary/5">
                  <Shield className="w-4 h-4" /> 관리자 모드
                </Link>
              )}
              <button
                onClick={() => { setMobileOpen(false); base44.auth.logout(); }}
                className="flex items-center gap-2 w-full px-4 py-3 rounded-xl text-sm font-semibold text-destructive hover:bg-destructive/5"
              >
                <LogOut className="w-4 h-4" /> 로그아웃
              </button>
            </div>
          ) : (
            <div className="border-t border-border pt-3 mt-2 space-y-2">
              <button
                onClick={() => { setMobileOpen(false); base44.auth.redirectToLogin(); }}
                className="w-full px-4 py-3 rounded-xl text-sm font-semibold text-foreground/70 hover:bg-muted"
              >
                로그인
              </button>
              <button
                onClick={() => { setMobileOpen(false); base44.auth.redirectToLogin(); }}
                className="w-full px-4 py-3 rounded-xl text-sm font-bold bg-secondary text-white hover:bg-secondary/90"
              >
                회원가입
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}

function DropItem({ icon, label, to, onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="flex items-center gap-3 px-4 py-2 text-sm font-semibold text-foreground/80 hover:bg-muted hover:text-foreground transition-colors"
    >
      <span className="text-muted-foreground">{icon}</span>
      {label}
    </Link>
  );
}