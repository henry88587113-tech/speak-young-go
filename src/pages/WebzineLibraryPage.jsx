import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BookOpen, Search, RotateCcw, AlertCircle, Loader2, Library } from "lucide-react";
import { motion } from "framer-motion";
import WebzineCard from "@/components/webzine/WebzineCard";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { loadListenableWebzineIds } from "@/lib/webzineListening/access";

export default function WebzineLibraryPage() {
  const { user } = useAuth();
  const { t, tCategory } = useI18n();
  const [webzines, setWebzines] = useState([]);
  const [listeningIds, setListeningIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState("전체");
  const [sublevelFilter, setSublevelFilter] = useState("전체");
  const [categoryFilter, setCategoryFilter] = useState("전체");
  const [sortBy, setSortBy] = useState("default");

  const loadWebzines = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await base44.entities.Webzine.list("sort_order", 100);
      // 게시된 교재만 표시 — RLS가 학생에게 자동 필터, 클라이언트 이중 차단(is_deleted!==true)
      const published = data.filter((w) => w.is_published === true && w.is_deleted !== true);
      setWebzines(published);

      // 듣기 학습 버튼 대상 — 서버 함수가 접근 권한까지 검증한 교재 id만 반환
      // (WebzineListening 직접 읽기는 관리자 전용이므로 학생은 서버 검증 결과만 사용)
      setListeningIds(await loadListenableWebzineIds());
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWebzines();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // 동적 필터 옵션 — 데이터에서 추출, 하드코딩 금지
  const levels = useMemo(() => {
    const set = new Set(webzines.map((w) => w.level).filter(Boolean));
    return ["전체", ...Array.from(set).sort()];
  }, [webzines]);

  const sublevels = useMemo(() => {
    let filtered = webzines;
    if (levelFilter !== "전체") filtered = filtered.filter((w) => w.level === levelFilter);
    const set = new Set(filtered.map((w) => w.sublevel).filter(Boolean));
    return ["전체", ...Array.from(set).sort()];
  }, [webzines, levelFilter]);

  const categories = useMemo(() => {
    const set = new Set(webzines.map((w) => w.category).filter(Boolean));
    return ["전체", ...Array.from(set).sort()];
  }, [webzines]);

  // 레벨 변경 시 세부단계 초기화
  useEffect(() => {
    if (sublevelFilter !== "전체" && !sublevels.includes(sublevelFilter)) {
      setSublevelFilter("전체");
    }
  }, [sublevels, sublevelFilter]);

  // 필터 + 정렬 적용
  const filtered = useMemo(() => {
    let result = webzines;

    if (levelFilter !== "전체") result = result.filter((w) => w.level === levelFilter);
    if (sublevelFilter !== "전체") result = result.filter((w) => w.sublevel === sublevelFilter);
    if (categoryFilter !== "전체") result = result.filter((w) => w.category === categoryFilter);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((w) => {
        const titleMatch = w.title?.toLowerCase().includes(q);
        const descMatch = w.description?.toLowerCase().includes(q);
        const keywordMatch = w.keywords?.some((k) => k.toLowerCase().includes(q));
        return titleMatch || descMatch || keywordMatch;
      });
    }

    if (sortBy === "title") {
      result = [...result].sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    } else if (sortBy === "newest") {
      result = [...result].sort((a, b) => {
        const da = new Date(a.created_date || 0).getTime();
        const db = new Date(b.created_date || 0).getTime();
        return db - da;
      });
    } else {
      result = [...result].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    }

    return result;
  }, [webzines, levelFilter, sublevelFilter, categoryFilter, searchQuery, sortBy]);

  const selectClass =
    "px-3 py-2 rounded-xl border border-border bg-card text-sm font-medium text-foreground cursor-pointer hover:bg-muted/50 transition-colors";

  return (
    <div className="min-h-screen bg-background" style={{ wordBreak: "keep-all" }}>
      {/* 헤더 */}
      <section className="bg-gradient-to-br from-primary via-[#162d50] to-[#0d2240] text-white py-12 px-4">
        <div className="max-w-6xl mx-auto text-center">
          <Library className="w-12 h-12 mx-auto mb-4 text-secondary" />
          <h1 className="text-3xl sm:text-4xl font-black mb-2">{t("webzine.title")}</h1>
          <p className="text-white/80">{t("webzine.subtitle")}</p>
        </div>
      </section>

      {/* 필터 바 */}
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-4">
        {/* 검색 */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder={t("webzine.searchPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 rounded-xl"
          />
        </div>

        {/* 레벨 필터 */}
        <div className="flex flex-wrap gap-2 overflow-x-auto">
          {levels.map((lvl) => (
            <button
              key={lvl}
              onClick={() => setLevelFilter(lvl)}
              className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${
                levelFilter === lvl
                  ? "bg-primary text-white"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {lvl === "전체" ? t("webzine.all") : lvl}
            </button>
          ))}
        </div>

        {/* 드롭다운 필터 */}
        <div className="flex flex-wrap gap-3">
          <select
            value={sublevelFilter}
            onChange={(e) => setSublevelFilter(e.target.value)}
            className={selectClass}
          >
            {sublevels.map((s) => (
              <option key={s} value={s}>
                {s === "전체" ? `${t("webzine.sublevel")}: ${t("webzine.all")}` : `${t("webzine.sublevel")}: ${s}`}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={selectClass}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === "전체" ? `${t("webzine.category")}: ${t("webzine.all")}` : `${t("webzine.category")}: ${tCategory(c)}`}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className={selectClass}
          >
            <option value="default">{`${t("webzine.sort")}: ${t("webzine.sortDefault")}`}</option>
            <option value="title">{`${t("webzine.sort")}: ${t("webzine.sortTitle")}`}</option>
            <option value="newest">{`${t("webzine.sort")}: ${t("webzine.sortNew")}`}</option>
          </select>
        </div>
      </div>

      {/* 콘텐츠 */}
      <div className="max-w-6xl mx-auto px-4 pb-16">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin mb-3" />
            <p>{t("webzine.loading")}</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <AlertCircle className="w-12 h-12 text-red-400 mb-4" />
            <p className="text-lg font-semibold text-primary mb-2">{t("webzine.loadFailTitle")}</p>
            <p className="text-sm text-muted-foreground mb-4">{t("webzine.loadFailBody")}</p>
            <Button onClick={loadWebzines} variant="outline" className="rounded-xl">
              <RotateCcw className="w-4 h-4 mr-2" />
              {t("webzine.retry")}
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <BookOpen className="w-16 h-16 text-muted-foreground/40 mb-4" />
            <p className="text-lg font-semibold text-primary mb-2">
              {webzines.length === 0 ? t("webzine.emptyNone") : t("webzine.emptySearch")}
            </p>
            <p className="text-sm text-muted-foreground">
              {webzines.length === 0
                ? t("webzine.emptyNoneBody")
                : t("webzine.emptySearchBody")}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((wz, i) => (
              <motion.div
                key={wz.id}
                className="h-full"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.05, 0.5) }}
              >
                <WebzineCard webzine={wz} hasListening={listeningIds.has(wz.id)} />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}