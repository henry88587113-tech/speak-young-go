import React, { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ChevronDown, LayoutDashboard, Users, GraduationCap, BookOpen, BarChart2,
  Settings, LogOut, FileText, Globe, Shield, Smartphone,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useI18n } from "@/lib/i18n";
import "@/lib/installux";
import NotificationBell from "./NotificationBell";
import { BgmToggle } from "@/components/common/BackgroundMusic";

// 상단 메뉴 그룹 (4개). path가 있으면 직접 링크, items가 있으면 드롭다운/아코디언.
// labelKey 는 화면 언어(i18n) 키 — 언어를 바꾸면 메뉴 이름도 함께 바뀐다.
const MENU_GROUPS = [
  {
    labelKey: "nav.about",
    path: "/about",
    items: [
      { labelKey: "nav.aboutClick", path: "/about" },
      { labelKey: "nav.learnSystem", path: "/koreanclick" },
      { labelKey: "nav.curriculum", path: "/curriculum" },
      { labelKey: "nav.zoomGuide", path: "/zoom-guide" },
      { labelKey: "nav.company", path: "/company" },
    ],
  },
  {
    labelKey: "nav.learning",
    items: [
      { labelKey: "nav.personalLesson", path: "/study" },
      { labelKey: "nav.englishLearning", path: "/dashboard" },
      { labelKey: "sg.navLabel", path: "/sentence-guide" },
      { labelKey: "nav.gameLearning", path: "/games" },
      { labelKey: "nav.aiTutor", path: "/ai-tutor" },
      { labelKey: "nav.escape", path: "/escape" },
      { labelKey: "nav.battle", path: "/battle" },
      { labelKey: "nav.webzine", path: "/webzine" },
      { labelKey: "nav.listeningTextbook", path: "/listening-textbooks" },
      { labelKey: "nav.myPdf", path: "/listen-and-repeat" },
    ],
  },
  {
    labelKey: "nav.community",
    items: [
      { labelKey: "nav.notice", path: "/news" },
      { labelKey: "nav.younggoTv", path: "/younggo-tv" },
      { labelKey: "nav.ranking", path: "/ranking" },
    ],
  },
  // 🏆 학습 보상 — 불꽃 연속 출석 · 학습 별 꾸미기 상점 · 주간 리그 · 30일 완주(2026-12-28)
  {
    labelKey: "rw.navLabel",
    path: "/rewards",
  },
  {
    labelKey: "nav.mypage",
    items: [
      { labelKey: "nav.myReport", path: "/my-report" },
      { labelKey: "nav.diary", path: "/diary" },
      { labelKey: "nav.settings", path: "/settings" },
    ],
  },
];

const ADMIN_EMAILS = ["henry7113@gmail.com"];

export default function Navbar({ user }) {
  const { t, lang, langMeta, setLang, languages } = useI18n();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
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

  // 앱 다운로드 — InstallUX 가 네이티브 설치창 또는 브라우저별 안내를 띄운다(무반응 없음)
  const installApp = () => {
    if (window.InstallUX?.start) window.InstallUX.start();
  };

  return (
    <nav
      className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-border shadow-sm"
      style={{ paddingRight: "env(safe-area-inset-right)" }}
    >
      <div className="max-w-[1440px] mx-auto px-2.5 sm:px-6 lg:px-8">
        <div className="flex items-center h-16 gap-1.5 sm:gap-4 min-w-0">

          {/* 왼쪽: 로고 + 이름
              영어(EN)·일본어(JA)에서 이름이 "YoungGoClick"·"ヤングゴクリック"처럼 길어져
              말줄임표로 잘렸다(2026-12-19 수정). 1280px 에서는 로고 폭을 줄이고
              이름은 줄바꿈·말줄임 없이 통째로 보여 준다. */}
          <Link to="/" className="flex items-center gap-2 shrink min-w-0 max-w-[42%] sm:max-w-none sm:shrink-0">
            <img
              src="https://pub-02149d5eba074d778bfdc75f5af1933f.r2.dev/logo/%EC%83%81%EB%8B%A8%EC%99%BC%EC%AA%BD%EB%A1%9C%EA%B3%A0.png"
              alt={t("hero.logoAlt")}
              className="h-9 sm:h-12 md:h-12 w-auto max-w-[104px] sm:max-w-[132px] lg:max-w-[112px] xl:max-w-[140px] 2xl:max-w-[168px] object-contain shrink"
            />
            <span className="hidden xl:block shrink-0 whitespace-nowrap font-black text-base 2xl:text-lg text-primary">{t("footer.brand")}</span>
          </Link>

          {/* 가운데: 메뉴 (데스크톱) — 그룹 드롭다운 */}
          <div ref={menuRef} className="hidden lg:flex flex-1 min-w-0 items-center justify-center flex-nowrap gap-0.5">
            {MENU_GROUPS.map((group) => {
              if (group.path && !group.items) {
                return (
                  <Link
                    key={group.labelKey}
                    to={group.path}
                    className={`relative px-2 py-2.5 text-[14px] font-bold transition-all whitespace-nowrap rounded-xl ${
                      isActive(group.path)
                        ? "text-primary bg-primary/5"
                        : "text-foreground/60 hover:text-foreground hover:bg-muted/50"
                    }`}
                  >
                    {t(group.labelKey)}
                    {isActive(group.path) && (
                      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-secondary rounded-full" />
                    )}
                  </Link>
                );
              }
              const isOpen = openGroup === group.labelKey;
              const hasActive = group.items.some((it) => it.path && isActive(it.path));
              return (
                <div key={group.labelKey} className="relative flex items-center">
                  {group.path ? (
                    <>
                      <Link
                        to={group.path}
                        onClick={() => setOpenGroup(null)}
                        className={`relative px-2 py-2.5 rounded-l-xl text-[14px] font-bold transition-all whitespace-nowrap ${
                          (group.path && isActive(group.path)) || isOpen || hasActive
                            ? "text-primary bg-primary/5"
                            : "text-foreground/60 hover:text-foreground hover:bg-muted/50"
                        }`}
                      >
                        {t(group.labelKey)}
                        {((group.path && isActive(group.path)) || hasActive) && !isOpen && (
                          <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-secondary rounded-full" />
                        )}
                      </Link>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-haspopup="true"
                        aria-controls={`megamenu-${group.labelKey}`}
                        onClick={() => setOpenGroup(isOpen ? null : group.labelKey)}
                        className={`px-1.5 py-2.5 rounded-r-xl text-[15px] font-bold transition-all ${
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
                      aria-controls={`megamenu-${group.labelKey}`}
                      onClick={() => setOpenGroup(isOpen ? null : group.labelKey)}
                      className={`relative px-2 xl:px-4 py-2.5 rounded-xl text-[15px] font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                        isOpen || hasActive
                          ? "text-primary bg-primary/5"
                          : "text-foreground/60 hover:text-foreground hover:bg-muted/50"
                      }`}
                    >
                      {t(group.labelKey)}
                      <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                      {hasActive && !isOpen && (
                        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-secondary rounded-full" />
                      )}
                    </button>
                  )}
                  {isOpen && (
                    <div id={`megamenu-${group.labelKey}`} className="absolute left-0 top-full pt-3 z-50">
                      <div className="w-72 bg-white rounded-2xl shadow-2xl border border-border overflow-hidden">
                        <div className="px-5 pt-4 pb-2 bg-gradient-to-r from-primary/5 to-transparent">
                          <span className="text-xs font-bold text-primary uppercase tracking-wider">{t(group.labelKey)}</span>
                        </div>
                        <div className="p-2">
                          {group.items.map((item) =>
                            item.comingSoon ? (
                              <div
                                key={item.labelKey}
                                className="flex items-center justify-between px-4 py-3 rounded-xl text-[15px] font-semibold text-muted-foreground/50 cursor-not-allowed"
                              >
                                <span>{t(item.labelKey)}</span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                                  {t("nav.comingSoon")}
                                </span>
                              </div>
                            ) : (
                              <Link
                                key={item.labelKey}
                                to={item.path}
                                onClick={() => setOpenGroup(null)}
                                className={`flex items-center px-4 py-3 rounded-xl text-[15px] font-semibold transition-all ${
                                  isActive(item.path)
                                    ? "text-primary bg-primary/10"
                                    : "text-foreground/80 hover:bg-muted hover:text-primary"
                                }`}
                              >
                                {t(item.labelKey)}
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
          <div className="flex items-center gap-0.5 sm:gap-1 ml-auto shrink-0">

            {/* 개인레슨 신청 — 상담 신청 페이지로 바로 */}
            <Link
              to="/study"
              title={t("nav.personalLesson")}
              className="hidden min-[1760px]:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-white text-sm font-bold shadow-sm hover:bg-primary/90 transition-colors whitespace-nowrap"
            >
              <GraduationCap className="w-4 h-4 shrink-0 text-secondary" />
              {t("nav.personalLesson")}
            </Link>

            {/* 앱 다운로드 — 상단에서 바로 보이는 설치 버튼 */}
            <button
              onClick={installApp}
              title={t("app.installTitle")}
              className="flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-xl bg-secondary text-white text-sm font-bold shadow-sm hover:bg-secondary/90 transition-colors whitespace-nowrap"
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span className="hidden min-[1760px]:inline">{t("app.install")}</span>
            </button>
            {/* 🎵 배경음악 토글 (₩0 Web Audio · 3배 증폭판) */}
            <BgmToggle />
            {/* 언어 선택 — 한국어·영어·일본어·중국어·스페인어·베트남어 */}
            <div className="relative" ref={langRef}>
              <button
                onClick={() => setLangOpen(!langOpen)}
                aria-label={t("nav.languageLabel")}
                className="flex items-center gap-1 px-1.5 py-2 sm:px-3 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <Globe className="w-4 h-4 shrink-0" />
                <span className="text-[11px] sm:text-sm font-semibold">{langMeta.short}</span>
                <ChevronDown className={`hidden sm:block w-3 h-3 transition-transform ${langOpen ? "rotate-180" : ""}`} />
              </button>
              {langOpen && (
                <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-2xl shadow-xl border border-border py-1 z-50">
                  {languages.map((l) => (
                    <button
                      key={l.code}
                      onClick={() => { setLang(l.code); setLangOpen(false); }}
                      className={`flex items-center justify-between w-full px-4 py-2 text-sm font-semibold transition-colors ${
                        lang === l.code ? "text-primary bg-primary/5" : "text-foreground/70 hover:bg-muted"
                      }`}
                    >
                      <span>{l.label}</span>
                      <span className="text-[10px] font-bold text-muted-foreground">{l.short}</span>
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
                    title={t("nav.adminMode")}
                  >
                    <Shield className="w-4 h-4" />
                    {t("nav.adminMode")}
                  </Link>
                )}

                {/* 사용자 드롭다운 */}
                <div className="relative" ref={dropdownRef}>
                  <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="flex items-center gap-1 sm:gap-2 px-1 sm:px-3 py-2 rounded-xl hover:bg-muted transition-colors"
                  >
                    <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-white text-xs font-black shrink-0">
                      {user.full_name?.charAt(0) || "U"}
                    </div>
                    <span className="hidden sm:block text-sm font-semibold text-foreground max-w-[100px] truncate">
                      {user.full_name}
                    </span>
                    <ChevronDown className={`hidden sm:block w-4 h-4 text-muted-foreground transition-transform shrink-0 ${dropdownOpen ? "rotate-180" : ""}`} />
                  </button>

                  {dropdownOpen && (
                    <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl shadow-xl border border-border py-2 z-50">
                      <div className="px-4 py-3 border-b border-border">
                        <div className="font-bold text-sm text-foreground truncate">{user.full_name}</div>
                        <div className="text-xs text-muted-foreground truncate mt-0.5">{user.email}</div>
                        <div className="mt-1.5 inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                          {isAdmin ? t("nav.admin") : isInstructor ? t("nav.instructor") : isParent ? t("nav.parent") : t("nav.learner")}
                        </div>
                      </div>
                      <div className="py-1.5">
                        <DropItem icon={<LayoutDashboard className="w-4 h-4" />} label={t("nav.dashboard")} to={dashboardPath} onClick={() => setDropdownOpen(false)} />
                        <DropItem icon={<FileText className="w-4 h-4" />} label={t("nav.report")} to="/report" onClick={() => setDropdownOpen(false)} />
                        {isAdmin && (
                          <>
                            <div className="px-4 pt-2 pb-1">
                              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{t("nav.admin")}</span>
                            </div>
                            <DropItem icon={<Users className="w-4 h-4" />} label={t("nav.users")} to="/admin" onClick={() => setDropdownOpen(false)} />
                            <DropItem icon={<GraduationCap className="w-4 h-4" />} label={t("nav.instructors")} to="/admin" onClick={() => setDropdownOpen(false)} />
                            <DropItem icon={<BookOpen className="w-4 h-4" />} label={t("nav.content")} to="/admin/content" onClick={() => setDropdownOpen(false)} />
                            <DropItem icon={<BarChart2 className="w-4 h-4" />} label={t("nav.stats")} to="/admin" onClick={() => setDropdownOpen(false)} />
                          </>
                        )}
                        <div className="mx-3 my-1.5 border-t border-border" />
                        <DropItem icon={<Settings className="w-4 h-4" />} label={t("nav.settings")} to="/settings" onClick={() => setDropdownOpen(false)} />
                        <button
                          onClick={() => { setDropdownOpen(false); base44.auth.logout(); }}
                          className="flex items-center gap-3 w-full px-4 py-2 text-sm font-semibold text-destructive hover:bg-destructive/5 transition-colors"
                        >
                          <LogOut className="w-4 h-4" />
                          {t("nav.logout")}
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
                  className="text-sm font-semibold text-foreground/70 hover:text-foreground px-2 sm:px-3 py-2 rounded-xl hover:bg-muted transition-colors whitespace-nowrap"
                >
                  {t("nav.login")}
                </button>
                <button
                  onClick={() => base44.auth.redirectToLogin()}
                  className="text-sm font-bold bg-secondary text-white px-2.5 sm:px-4 py-2 rounded-xl hover:bg-secondary/90 transition-colors whitespace-nowrap"
                >
                  {t("nav.signup")}
                </button>
              </>
            )}

            {/* 모바일 햄버거 */}
            <button
              className="lg:hidden p-1.5 sm:p-2 rounded-xl hover:bg-muted text-muted-foreground shrink-0 relative z-10"
              onClick={() => { setMobileOpen(!mobileOpen); setOpenMobileGroup(null); }}
              aria-label={t("nav.menuOpen")}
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
          {/* 모바일 개인레슨 신청 */}
          <Link
            to="/study"
            onClick={() => { setMobileOpen(false); setOpenMobileGroup(null); }}
            className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl bg-primary text-white text-[15px] font-bold"
          >
            <GraduationCap className="w-4 h-4 text-secondary" /> {t("nav.personalLesson")}
          </Link>

          {/* 모바일 앱 다운로드 */}
          <button
            onClick={() => { setMobileOpen(false); installApp(); }}
            className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl bg-secondary text-white text-[15px] font-bold"
          >
            <Smartphone className="w-4 h-4" /> {t("app.install")}
          </button>

          {/* 모바일 언어 선택 */}
          <div className="flex flex-wrap gap-1.5 py-1">
            {languages.map((l) => (
              <button
                key={l.code}
                onClick={() => setLang(l.code)}
                className={`px-2.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                  lang === l.code
                    ? "bg-primary text-white border-primary"
                    : "bg-muted text-muted-foreground border-transparent"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          {MENU_GROUPS.map((group) => {
            if (group.path && !group.items) {
              return (
                <Link
                  key={group.labelKey}
                  to={group.path}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center px-4 py-3.5 rounded-xl text-[15px] font-bold transition-colors ${
                    isActive(group.path) ? "bg-primary/10 text-primary" : "text-foreground/70 hover:bg-muted"
                  }`}
                >
                  {t(group.labelKey)}
                </Link>
              );
            }
            const isOpen = openMobileGroup === group.labelKey;
            const hasActive = group.items.some((it) => it.path && isActive(it.path));
            return (
              <div key={group.labelKey}>
                {group.path ? (
                  <div className="flex items-center">
                    <Link
                      to={group.path}
                      onClick={() => { setMobileOpen(false); setOpenMobileGroup(null); }}
                      className={`flex-1 px-4 py-3.5 rounded-l-xl text-[15px] font-bold transition-colors ${
                        (group.path && isActive(group.path)) || isOpen || hasActive ? "bg-primary/10 text-primary" : "text-foreground/70 hover:bg-muted"
                      }`}
                    >
                      {t(group.labelKey)}
                    </Link>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenMobileGroup(isOpen ? null : group.labelKey)}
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
                    onClick={() => setOpenMobileGroup(isOpen ? null : group.labelKey)}
                    className={`flex items-center justify-between w-full px-4 py-3.5 rounded-xl text-[15px] font-bold transition-colors ${
                      isOpen || hasActive ? "bg-primary/10 text-primary" : "text-foreground/70 hover:bg-muted"
                    }`}
                  >
                    {t(group.labelKey)}
                    <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                )}
                <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? "max-h-96 opacity-100" : "max-h-0 opacity-0"}`}>
                  <div className="pl-4 pt-1 pb-1 space-y-0.5">
                    {group.items.map((item) =>
                      item.comingSoon ? (
                        <div
                          key={item.labelKey}
                          className="flex items-center justify-between px-4 py-3 rounded-xl text-[15px] font-semibold text-muted-foreground/50 cursor-not-allowed"
                        >
                          <span>{t(item.labelKey)}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{t("nav.comingSoon")}</span>
                        </div>
                      ) : (
                        <Link
                          key={item.labelKey}
                          to={item.path}
                          onClick={() => { setMobileOpen(false); setOpenMobileGroup(null); }}
                          className={`flex items-center px-4 py-3 rounded-xl text-[15px] font-semibold transition-colors ${
                            isActive(item.path) ? "text-primary bg-primary/5" : "text-foreground/70 hover:bg-muted"
                          }`}
                        >
                          {t(item.labelKey)}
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
                <LayoutDashboard className="w-4 h-4" /> {t("nav.dashboard")}
              </Link>
              {isAdmin && (
                <Link to="/admin" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-primary hover:bg-primary/5">
                  <Shield className="w-4 h-4" /> {t("nav.adminMode")}
                </Link>
              )}
              <button
                onClick={() => { setMobileOpen(false); base44.auth.logout(); }}
                className="flex items-center gap-2 w-full px-4 py-3 rounded-xl text-sm font-semibold text-destructive hover:bg-destructive/5"
              >
                <LogOut className="w-4 h-4" /> {t("nav.logout")}
              </button>
            </div>
          ) : (
            <div className="border-t border-border pt-3 mt-2 space-y-2">
              <button
                onClick={() => { setMobileOpen(false); base44.auth.redirectToLogin(); }}
                className="w-full px-4 py-3 rounded-xl text-sm font-semibold text-foreground/70 hover:bg-muted"
              >
                {t("nav.login")}
              </button>
              <button
                onClick={() => { setMobileOpen(false); base44.auth.redirectToLogin(); }}
                className="w-full px-4 py-3 rounded-xl text-sm font-bold bg-secondary text-white hover:bg-secondary/90"
              >
                {t("nav.signup")}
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
