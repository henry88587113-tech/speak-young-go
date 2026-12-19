// src/components/games/TextbookSection.jsx
// GameHub 내 '교재로 학습하기' 섹션 — 웹교재실 교재 + 게임 교재 통합 표시
// 게임 문제가 있는 교재만 '이 교재로 게임하기' 버튼 제공, 없으면 '학습 준비 중'

import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { BookOpen, Search, Gamepad2, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { loadPublicTextbooks } from "@/lib/textbookLoader";
import { resolveWebzineCover } from "@/lib/textbookCover";
import { useI18n } from "@/lib/i18n";

const TB_CATEGORIES = ["전체", "단어", "회화", "문법", "게임북"];

export default function TextbookSection() {
  const { t, tk, tCategory } = useI18n();
  const navigate = useNavigate();
  const [gameTextbooks, setGameTextbooks] = useState([]);
  const [webzines, setWebzines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("전체");

  useEffect(() => {
    Promise.all([
      loadPublicTextbooks().catch(() => []),
      base44.entities.Webzine.list("sort_order", 100).catch(() => []),
    ]).then(([tbs, wzList]) => {
      setGameTextbooks(tbs || []);
      const published = (wzList || []).filter(
        (w) => w.is_published === true && w.is_deleted !== true
      );
      setWebzines(published);
    }).finally(() => setLoading(false));
  }, []);

  // 통합 목록: textbook_id가 일치하는 교재는 하나의 카드로 통합
  // 1) 연결된 교재: webzine + game textbook 통합 카드 (교재 보기 + 게임 시작)
  // 2) 연결되지 않은 게임 교재: '이 교재로 게임하기' 버튼만
  // 3) 연결되지 않은 웹교재: '학습 준비 중' 표시
  const mergedList = useMemo(() => {
    const gameTbMap = new Map(gameTextbooks.map((tb) => [tb.textbook_id, tb]));
    const linkedTbIds = new Set(
      webzines.filter((w) => w.textbook_id && gameTbMap.has(w.textbook_id)).map((w) => w.textbook_id)
    );

    const result = [];

    // 1. 연결된 교재 — 통합 카드
    for (const wz of webzines) {
      if (wz.textbook_id && gameTbMap.has(wz.textbook_id)) {
        const gt = gameTbMap.get(wz.textbook_id);
        result.push({
          id: `linked_${wz.id}`,
          title: wz.title,
          cover_url: resolveWebzineCover(wz),
          category: wz.category || "게임북",
          hasGames: true,
          textbook_id: gt.textbook_id,
          games: gt.games || [],
          webzine_id: wz.id,
          linked: true,
        });
      }
    }

    // 2. 연결되지 않은 게임 교재
    for (const tb of gameTextbooks) {
      if (!linkedTbIds.has(tb.textbook_id)) {
        result.push({
          id: `game_${tb.textbook_id}`,
          title: tb.source_pdf_name || tb.textbook_id,
          cover_url: null,
          category: "게임북",
          hasGames: true,
          textbook_id: tb.textbook_id,
          games: tb.games || [],
          linked: false,
        });
      }
    }

    // 3. 연결되지 않은 웹교재
    for (const wz of webzines) {
      if (!wz.textbook_id || !gameTbMap.has(wz.textbook_id)) {
        result.push({
          id: `wz_${wz.id}`,
          title: wz.title,
          cover_url: resolveWebzineCover(wz),
          category: wz.category || "게임북",
          hasGames: false,
          textbook_id: null,
          games: [],
          webzine_id: wz.id,
          linked: false,
        });
      }
    }

    return result;
  }, [gameTextbooks, webzines]);

  const filteredList = useMemo(() => {
    let result = mergedList;
    if (categoryFilter !== "전체") {
      result = result.filter((t) => t.category === categoryFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((t) => t.title?.toLowerCase().includes(q));
    }
    return result;
  }, [mergedList, categoryFilter, searchQuery]);

  const handlePlayGame = (textbook_id) => {
    navigate(`/textbook-learn?textbook=${encodeURIComponent(textbook_id)}`);
  };

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "32px 0" }}>
        <Loader2
          className="animate-spin"
          size={28}
          color="#2563eb"
          style={{ margin: "0 auto 10px", display: "block" }}
        />
        <p style={{ color: "#94a3b8", fontSize: "13px" }}>{t("hub.tbLoading")}</p>
      </div>
    );
  }

  return (
    <div style={{ marginBottom: "32px" }}>
      {/* 섹션 제목 */}
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
        <span style={{ fontSize: "20px" }}>📚</span>
        <h2 style={{ fontSize: "20px", fontWeight: 900, color: "#1e293b", margin: 0 }}>
          {t("hub.tbTitle")}
        </h2>
      </div>
      <p style={{ color: "#64748b", fontSize: "14px", margin: "0 0 16px" }}>
        {t("hub.tbDesc")}
      </p>

      {/* 검색 */}
      <div style={{ position: "relative", marginBottom: "12px" }}>
        <Search
          size={16}
          color="#94a3b8"
          style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }}
        />
        <input
          type="text"
          placeholder={t("hub.tbSearch")}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            width: "100%",
            padding: "10px 12px 10px 36px",
            borderRadius: "12px",
            border: "1.5px solid #e2e8f0",
            fontSize: "14px",
            outline: "none",
            background: "white",
            boxSizing: "border-box",
          }}
        />
      </div>

      {/* 분류 필터 */}
      <div style={{ display: "flex", gap: "6px", marginBottom: "16px", flexWrap: "wrap" }}>
        {TB_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            style={{
              padding: "6px 14px",
              borderRadius: "99px",
              fontSize: "13px",
              fontWeight: 700,
              border: "none",
              cursor: "pointer",
              transition: "all 0.2s",
              background: categoryFilter === cat ? "#2563eb" : "white",
              color: categoryFilter === cat ? "white" : "#64748b",
              boxShadow:
                categoryFilter === cat
                  ? "0 2px 8px rgba(37,99,235,0.3)"
                  : "0 1px 3px rgba(0,0,0,0.06)",
            }}
          >
            {cat === "전체" ? t("cat.all") : t(`cat.${cat}`)}
          </button>
        ))}
      </div>

      {/* 교재 카드 */}
      {filteredList.length === 0 ? (
        <div style={{ textAlign: "center", padding: "32px 0" }}>
          <p style={{ color: "#94a3b8", fontSize: "14px" }}>{t("hub.tbEmpty")}</p>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
            gap: "12px",
          }}
        >
          {filteredList.map((tb, i) => (
            <motion.div
              key={tb.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              whileHover={{ y: -3, boxShadow: "0 10px 28px rgba(0,0,0,0.1)" }}
              style={{
                background: "white",
                borderRadius: "16px",
                overflow: "hidden",
                border: "1.5px solid #e2e8f0",
                boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
                display: "flex",
                flexDirection: "row",
                alignItems: "stretch",
              }}
            >
              {/* 표지 — 3:4 교재 표지를 잘리지 않게 그대로 보여 준다 */}
              <div
                style={{
                  width: "104px",
                  flexShrink: 0,
                  padding: "10px 8px",
                  background: tb.cover_url ?
                    "linear-gradient(135deg, #f8fafc 0%, #eef2f7 100%)" :
                    "#eff6ff",
                  borderRight: "1px solid #eef2f7",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {tb.cover_url ? (
                  <img
                    src={tb.cover_url}
                    alt={tk(tb.title)}
                    loading="lazy"
                    style={{
                      width: "88px",
                      height: "117px",
                      objectFit: "contain",
                      borderRadius: "6px",
                      boxShadow: "0 2px 6px rgba(15,23,42,0.14)",
                      display: "block",
                    }}
                  />
                ) : (
                  <BookOpen size={28} color="#2563eb" />
                )}
              </div>

              {/* 정보 */}
              <div
                style={{
                  padding: "12px 14px",
                  flex: 1,
                  minWidth: 0,
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <span
                  style={{
                    fontSize: "10px",
                    background: "#f1f5f9",
                    color: "#64748b",
                    padding: "2px 8px",
                    borderRadius: "5px",
                    fontWeight: 600,
                    display: "inline-block",
                    marginBottom: "6px",
                    alignSelf: "flex-start",
                  }}
                >
                  {tCategory(tb.category)}
                </span>
                <h3
                  title={tk(tb.title)}
                  style={{
                    fontSize: "14px",
                    fontWeight: 800,
                    color: "#1e293b",
                    margin: "0 0 8px",
                    lineHeight: 1.35,
                    overflow: "hidden",
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    wordBreak: "keep-all",
                  }}
                >
                  {tk(tb.title)}
                </h3>

                {tb.linked ? (
                  <>
                    <p
                      style={{
                        fontSize: "11px",
                        color: "#22c55e",
                        margin: "0 0 10px",
                        fontWeight: 600,
                      }}
                    >
                      {t("hub.tbGamesAvailable", { n: tb.games.length })}
                    </p>
                    <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: "6px" }}>
                      <button
                        onClick={() => navigate("/webzine")}
                        style={{
                          flex: 1,
                          padding: "10px",
                          borderRadius: "10px",
                          background: "white",
                          color: "#2563eb",
                          border: "1.5px solid #2563eb",
                          fontSize: "13px",
                          fontWeight: 800,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "4px",
                        }}
                      >
                        <BookOpen size={14} /> {t("hub.tbView")}
                      </button>
                      <button
                        onClick={() => handlePlayGame(tb.textbook_id)}
                        style={{
                          flex: 1,
                          padding: "10px",
                          borderRadius: "10px",
                          background: "#2563eb",
                          color: "white",
                          border: "none",
                          fontSize: "13px",
                          fontWeight: 800,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "4px",
                        }}
                      >
                        <Gamepad2 size={14} /> {t("hub.tbStart")}
                      </button>
                    </div>
                  </>
                ) : tb.hasGames ? (
                  <>
                    <p
                      style={{
                        fontSize: "11px",
                        color: "#22c55e",
                        margin: "0 0 10px",
                        fontWeight: 600,
                      }}
                    >
                      {t("hub.tbGamesAvailable", { n: tb.games.length })}
                    </p>
                    <button
                      onClick={() => handlePlayGame(tb.textbook_id)}
                      style={{
                        marginTop: "auto",
                        padding: "10px",
                        borderRadius: "10px",
                        background: "#2563eb",
                        color: "white",
                        border: "none",
                        fontSize: "13px",
                        fontWeight: 800,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                      }}
                    >
                      <Gamepad2 size={14} /> {t("hub.tbPlayThis")}
                    </button>
                  </>
                ) : (
                  <>
                    <p
                      style={{
                        fontSize: "11px",
                        color: "#94a3b8",
                        margin: "0 0 10px",
                      }}
                    >
                      {t("hub.tbPreparing")}
                    </p>
                    <div
                      style={{
                        marginTop: "auto",
                        padding: "10px",
                        borderRadius: "10px",
                        background: "#f1f5f9",
                        color: "#94a3b8",
                        fontSize: "13px",
                        fontWeight: 700,
                        textAlign: "center",
                      }}
                    >
                      {t("hub.tbNotReady")}
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}