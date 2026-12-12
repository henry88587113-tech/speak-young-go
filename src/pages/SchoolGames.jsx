import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { CURRICULUM, CURRICULUM_TABS, SCHOOL_GAMES } from "../lib/gameData";

const COLOR_MAP = {
  green:  { hex: "#22c55e", light: "#f0fdf4", border: "#86efac", tab: "bg-green-500" },
  teal:   { hex: "#14b8a6", light: "#f0fdfa", border: "#99f6e4", tab: "bg-teal-500" },
  blue:   { hex: "#3b82f6", light: "#eff6ff", border: "#93c5fd", tab: "bg-blue-500" },
  orange: { hex: "#f97316", light: "#fff7ed", border: "#fdba74", tab: "bg-orange-500" },
  red:    { hex: "#ef4444", light: "#fef2f2", border: "#fca5a5", tab: "bg-red-500" },
  purple: { hex: "#a855f7", light: "#faf5ff", border: "#d8b4fe", tab: "bg-purple-500" },
  yellow: { hex: "#eab308", light: "#fefce8", border: "#fde047", tab: "bg-yellow-500" },
};

const HIGH_ONLY_GAMES = ["synonym-hunt", "mock-exam"];
const MID_UP_GAMES = ["context-vocab"];

export default function SchoolGames() {
  const [activeTab, setActiveTab] = useState("elem34");
  const navigate = useNavigate();

  const curr = CURRICULUM[activeTab];
  const colors = COLOR_MAP[curr.color];

  const filteredGames = SCHOOL_GAMES.filter(game => {
    const isHighLevel = activeTab === "high" || activeTab === "toeic";
    const isMidUp = activeTab !== "elem34" && activeTab !== "elem56";
    if (HIGH_ONLY_GAMES.includes(game.id) && !isHighLevel) return false;
    if (MID_UP_GAMES.includes(game.id) && !isMidUp) return false;
    return true;
  });

  const regularGames = filteredGames.filter(g => !g.isNew);
  const newGames = filteredGames.filter(g => g.isNew);

  const handleGameClick = (game) => {
    navigate(`${game.path}?mode=${game.mode}&category=school&grade=${activeTab}`);
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc" }}>
      <div style={{ maxWidth: "800px", margin: "0 auto", padding: "32px 16px" }}>

        {/* 헤더 */}
        <div style={{ textAlign: "center", marginBottom: "28px" }}>
          <h1 style={{ fontSize: "clamp(22px, 4vw, 30px)", fontWeight: 900, color: "#1e293b", margin: "0 0 6px" }}>
            학교교재 게임
          </h1>
          <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>학년별 교과서 단어와 문장으로 게임하기!</p>
        </div>

        {/* 학년 탭 */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", justifyContent: "center", marginBottom: "28px" }}>
          {CURRICULUM_TABS.map(tab => {
            const c = CURRICULUM[tab.id];
            const tc = COLOR_MAP[c.color];
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "99px",
                  fontSize: "13px",
                  fontWeight: 700,
                  border: isActive ? "none" : "1.5px solid #e2e8f0",
                  cursor: "pointer",
                  transition: "all 0.2s",
                  background: isActive ? tc.hex : "white",
                  color: isActive ? "white" : "#64748b",
                  boxShadow: isActive ? `0 4px 12px ${tc.hex}44` : "0 1px 4px rgba(0,0,0,0.06)",
                }}
              >
                {c.emoji} {tab.label}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            {/* 학년 정보 카드 */}
            <div style={{
              background: colors.light,
              borderRadius: "20px",
              padding: "20px 24px",
              marginBottom: "24px",
              border: `1.5px solid ${colors.border}`,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "16px" }}>
                <div style={{
                  width: "52px", height: "52px", borderRadius: "14px",
                  background: "white", display: "flex", alignItems: "center",
                  justifyContent: "center", fontSize: "26px",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.08)"
                }}>
                  {curr.emoji}
                </div>
                <div>
                  <h2 style={{ fontSize: "18px", fontWeight: 900, color: "#1e293b", margin: "0 0 2px" }}>{curr.label}</h2>
                  <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>
                    단어 {curr.words.length}개 · 문장 {curr.sentences.length}개
                  </p>
                </div>
              </div>
              <div>
                <p style={{ fontSize: "11px", fontWeight: 700, color: "#94a3b8", marginBottom: "10px", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  학습 단어
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {curr.words.map(w => (
                    <span key={w.en} style={{
                      background: "white",
                      borderRadius: "8px",
                      padding: "4px 10px",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#475569",
                      border: `1px solid ${colors.border}`,
                    }}>
                      {w.emoji} {w.en}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* 기본 게임 */}
            <div style={{ marginBottom: "24px" }}>
              <h3 style={{ fontWeight: 900, color: "#1e293b", marginBottom: "14px", fontSize: "16px" }}>게임 선택</h3>
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
                gap: "12px",
              }}>
                {regularGames.map((game, i) => (
                  <motion.button
                    key={game.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.04 }}
                    whileHover={{ y: -3, boxShadow: `0 8px 24px ${colors.hex}22` }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handleGameClick(game)}
                    style={{
                      background: "white",
                      borderRadius: "16px",
                      border: `1.5px solid #e2e8f0`,
                      padding: "16px 12px",
                      textAlign: "center",
                      cursor: "pointer",
                      boxShadow: "0 2px 6px rgba(0,0,0,0.05)",
                      transition: "all 0.2s",
                      position: "relative",
                    }}
                  >
                    <div style={{ fontSize: "32px", marginBottom: "10px" }}>{game.emoji}</div>
                    <p style={{ fontWeight: 800, color: "#1e293b", fontSize: "13px", margin: "0 0 4px", lineHeight: 1.3 }}>{game.name}</p>
                    <p style={{ fontSize: "11px", color: "#94a3b8", margin: 0, lineHeight: 1.4 }}>{game.desc}</p>
                    {game.mode === "exam" && (
                      <span style={{
                        display: "inline-block", marginTop: "8px",
                        fontSize: "10px", background: "#fef2f2", color: "#ef4444",
                        fontWeight: 700, padding: "2px 8px", borderRadius: "99px",
                      }}>시험</span>
                    )}
                  </motion.button>
                ))}
              </div>
            </div>

            {/* 신규 특화 게임 */}
            {newGames.length > 0 && (
              <div style={{ marginBottom: "24px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
                  <h3 style={{ fontWeight: 900, color: "#1e293b", fontSize: "16px", margin: 0 }}>어휘 특화 게임</h3>
                  <span style={{ background: "#3b82f6", color: "white", fontSize: "10px", fontWeight: 700, padding: "2px 8px", borderRadius: "99px" }}>NEW</span>
                </div>
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
                  gap: "12px",
                }}>
                  {newGames.map((game, i) => (
                    <motion.button
                      key={game.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: i * 0.04 }}
                      whileHover={{ y: -3, boxShadow: "0 8px 24px rgba(59,130,246,0.15)" }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handleGameClick(game)}
                      style={{
                        background: "white",
                        borderRadius: "16px",
                        border: "1.5px solid #bfdbfe",
                        padding: "16px 12px",
                        textAlign: "center",
                        cursor: "pointer",
                        boxShadow: "0 2px 6px rgba(59,130,246,0.08)",
                        transition: "all 0.2s",
                        position: "relative",
                      }}
                    >
                      <span style={{
                        position: "absolute", top: "-8px", right: "-8px",
                        background: "#3b82f6", color: "white",
                        fontSize: "9px", fontWeight: 700,
                        padding: "2px 6px", borderRadius: "99px",
                      }}>NEW</span>
                      <div style={{ fontSize: "32px", marginBottom: "10px" }}>{game.emoji}</div>
                      <p style={{ fontWeight: 800, color: "#1e293b", fontSize: "13px", margin: "0 0 4px", lineHeight: 1.3 }}>{game.name}</p>
                      <p style={{ fontSize: "11px", color: "#94a3b8", margin: 0, lineHeight: 1.4 }}>{game.desc}</p>
                      {game.mode === "exam" && (
                        <span style={{
                          display: "inline-block", marginTop: "8px",
                          fontSize: "10px", background: "#fef2f2", color: "#ef4444",
                          fontWeight: 700, padding: "2px 8px", borderRadius: "99px",
                        }}>시험</span>
                      )}
                    </motion.button>
                  ))}
                </div>
              </div>
            )}

            {/* 학습 문장 미리보기 */}
            <div>
              <h3 style={{ fontWeight: 900, color: "#1e293b", marginBottom: "12px", fontSize: "16px" }}>학습 문장 미리보기</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {curr.sentences.map((s, i) => (
                  <div key={i} style={{
                    background: "white",
                    borderRadius: "12px",
                    border: "1.5px solid #f1f5f9",
                    padding: "12px 16px",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "12px",
                    boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
                  }}>
                    <span style={{
                      minWidth: "24px", height: "24px", borderRadius: "8px",
                      background: colors.light, color: colors.hex,
                      fontSize: "12px", fontWeight: 800,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>{i + 1}</span>
                    <div>
                      <p style={{ fontWeight: 700, color: "#1e293b", fontSize: "14px", margin: "0 0 2px" }}>
                        {s.words.join(" ")}
                      </p>
                      <p style={{ fontSize: "12px", color: "#94a3b8", margin: 0 }}>{s.ko}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}