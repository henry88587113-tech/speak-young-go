import React, { useState, useMemo, useEffect } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import { GAME_LIST } from "../lib/gameData";
import TextbookSection from "../components/games/TextbookSection";
import { fetchGameStats } from "../lib/gameStats";
import { Lock, ArrowLeft, ChevronRight, Trophy, Target, Flame } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const DIFFICULTIES = [
  { id: "beginner", name: "초급", emoji: "🌱", description: "기초 단어와 문장", xp: "+10 XP", color: "#22c55e", bg: "#f0fdf4", border: "#86efac" },
  { id: "intermediate", name: "중급", emoji: "⭐", description: "일상적인 표현과 문장", xp: "+15 XP", color: "#3b82f6", bg: "#eff6ff", border: "#93c5fd" },
  { id: "advanced", name: "고급", emoji: "🔥", description: "심화 어휘와 복잡한 문장", xp: "+20 XP", color: "#ef4444", bg: "#fef2f2", border: "#fca5a5" },
];

const CATEGORIES = [
  { id: "all", label: "전체" },
  { id: "word", label: "단어" },
  { id: "sentence", label: "문장" },
  { id: "speak", label: "말하기" },
];

const GAME_CATEGORIES = {
  word: ["image_click", "card_flip", "typing", "spelling", "vocab_match", "synonym_hunt", "context_vocab"],
  sentence: ["fill_blank", "sentence_order", "pattern", "pattern_training", "pattern_expansion", "mock_exam"],
  speak: ["timed_quiz", "shadowing"],
};

export default function GameHub() {
  const { user } = useOutletContext();
  const navigate = useNavigate();
  const [selectedGame, setSelectedGame] = useState(null);
  const [activeCategory, setActiveCategory] = useState("all");
  const [selectedMode, setSelectedMode] = useState(null);
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);

  const userLevel = user?.level || 1;

  useEffect(() => {
    if (!user?.id) return;
    setLoadingStats(true);
    fetchGameStats(user.id)
      .then(s => setStats(s))
      .catch(() => setStats(null))
      .finally(() => setLoadingStats(false));
  }, [user?.id]);

  const handleGameClick = (game) => {
    setSelectedGame(game);
    setSelectedMode(null);
  };

  const handleModeSelect = (mode) => {
    setSelectedMode(mode);
  };

  const handleDifficultySelect = (difficultyId) => {
    const game = GAME_LIST.find(g => g.id === selectedGame.id);
    if (game) {
      navigate(`${game.path}?level=${difficultyId}&mode=${selectedMode || 'study'}`);
    }
  };

  const handleBack = () => {
    setSelectedGame(null);
  };

  const filteredGames = useMemo(() => {
    if (activeCategory === "all") return GAME_LIST;
    const categoryGames = GAME_CATEGORIES[activeCategory] || [];
    return GAME_LIST.filter(game => categoryGames.includes(game.id));
  }, [activeCategory]);

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc" }}>
      <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "32px 16px" }}>

        {/* 헤더 */}
        <div style={{ marginBottom: "32px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" }}>
            <span style={{ fontSize: "28px" }}>🎮</span>
            <h1 style={{ fontSize: "clamp(22px, 4vw, 32px)", fontWeight: 900, color: "#1e293b", margin: 0 }}>게임 허브</h1>
          </div>
          <p style={{ color: "#64748b", fontSize: "15px", margin: 0 }}>재미있는 게임으로 즐겁게 영어 실력을 키워요!</p>
        </div>

        {/* 학습 통계 요약 */}
        <div style={{
          display: "flex", gap: "12px", marginBottom: "28px", flexWrap: "wrap",
        }}>
          <div style={{
            flex: "1 1 140px", background: "white", borderRadius: "16px", padding: "16px 20px",
            border: "1.5px solid #e2e8f0", boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
            display: "flex", alignItems: "center", gap: "12px",
          }}>
            <div style={{ width: "40px", height: "40px", borderRadius: "12px", background: "#fefce8", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <Trophy size={20} color="#eab308" />
            </div>
            <div>
              <div style={{ fontSize: "22px", fontWeight: 900, color: "#1e293b", lineHeight: 1.1 }}>
                {(stats?.totalScore || 0).toLocaleString()}
              </div>
              <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: 600 }}>누적 점수</div>
            </div>
          </div>

          <div style={{
            flex: "1 1 140px", background: "white", borderRadius: "16px", padding: "16px 20px",
            border: "1.5px solid #e2e8f0", boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
            display: "flex", alignItems: "center", gap: "12px",
          }}>
            <div style={{ width: "40px", height: "40px", borderRadius: "12px", background: "#f0fdf4", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <Target size={20} color="#22c55e" />
            </div>
            <div>
              <div style={{ fontSize: "22px", fontWeight: 900, color: "#1e293b", lineHeight: 1.1 }}>
                {stats?.gamesCompleted || 0}
              </div>
              <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: 600 }}>완료한 게임</div>
            </div>
          </div>

          <div style={{
            flex: "1 1 140px", background: "white", borderRadius: "16px", padding: "16px 20px",
            border: "1.5px solid #e2e8f0", boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
            display: "flex", alignItems: "center", gap: "12px",
          }}>
            <div style={{ width: "40px", height: "40px", borderRadius: "12px", background: "#eff6ff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <Flame size={20} color="#3b82f6" />
            </div>
            <div>
              <div style={{ fontSize: "22px", fontWeight: 900, color: "#1e293b", lineHeight: 1.1 }}>
                {stats?.gamesPlayed || 0}<span style={{ fontSize: "14px", color: "#94a3b8" }}>/{stats?.totalGameTypes || 15}</span>
              </div>
              <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: 600 }}>플레이한 게임 종류</div>
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {!selectedGame ? (
            <motion.div key="game-list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>

              {/* 교재로 학습하기 섹션 */}
              <TextbookSection />

              {/* 자유 게임학습 섹션 */}
              <div style={{ marginBottom: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                  <span style={{ fontSize: "20px" }}>🎮</span>
                  <h2 style={{ fontSize: "20px", fontWeight: 900, color: "#1e293b", margin: 0 }}>자유 게임학습</h2>
                </div>
                <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>원하는 게임을 골라 자유롭게 학습해요</p>
              </div>

              {/* 카테고리 탭 */}
              <div style={{ display: "flex", gap: "8px", marginBottom: "28px", flexWrap: "wrap" }}>
                {CATEGORIES.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                    style={{
                      padding: "8px 20px",
                      borderRadius: "99px",
                      fontSize: "14px",
                      fontWeight: 700,
                      border: "none",
                      cursor: "pointer",
                      transition: "all 0.2s",
                      background: activeCategory === cat.id ? "#2563eb" : "white",
                      color: activeCategory === cat.id ? "white" : "#64748b",
                      boxShadow: activeCategory === cat.id ? "0 4px 12px rgba(37,99,235,0.3)" : "0 1px 4px rgba(0,0,0,0.08)",
                    }}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* 게임 카드 그리드 */}
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
                gap: "16px",
              }}>
                {filteredGames.map((game, i) => (
                  <motion.button
                    key={game.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    onClick={() => handleGameClick(game)}
                    whileHover={{ y: -4, boxShadow: "0 12px 32px rgba(0,0,0,0.12)" }}
                    whileTap={{ scale: 0.97 }}
                    style={{
                      background: "white",
                      borderRadius: "20px",
                      padding: "24px 20px",
                      border: "1.5px solid #e2e8f0",
                      cursor: "pointer",
                      textAlign: "left",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
                      transition: "all 0.2s",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    {/* 아이콘 배경 */}
                    <div style={{
                      width: "52px",
                      height: "52px",
                      borderRadius: "14px",
                      background: "#f1f5f9",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "26px",
                      marginBottom: "4px",
                    }}>
                      {game.emoji}
                    </div>

                    <div>
                      <h3 style={{ fontWeight: 800, color: "#1e293b", fontSize: "15px", margin: "0 0 4px" }}>{game.name}</h3>
                      <p style={{ color: "#94a3b8", fontSize: "12px", margin: 0, lineHeight: 1.5 }}>{game.description}</p>
                    </div>

                    {/* 진행바 (실제 데이터) */}
                    <div style={{ marginTop: "8px" }}>
                      {(() => {
                        const g = stats?.perGame?.[game.id];
                        const playCount = g?.playCount || 0;
                        const bestScore = g?.bestScore || 0;
                        const avgAcc = g?.avgAccuracy || 0;
                        const progressPct = playCount > 0 ? Math.min(100, Math.round((playCount / 10) * 100)) : 0;
                        return (
                          <>
                            <div style={{ height: "4px", background: "#f1f5f9", borderRadius: "99px", overflow: "hidden" }}>
                              <div style={{ height: "100%", width: `${progressPct}%`, background: playCount > 0 ? "#22c55e" : "#2563eb", borderRadius: "99px", transition: "width 0.4s ease" }} />
                            </div>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "8px" }}>
                              <span style={{ color: "#94a3b8", fontSize: "11px" }}>
                                {playCount > 0 ? `${playCount}회 · 최고 ${bestScore.toLocaleString()}점 · 정확도 ${avgAcc}%` : "미플레이"}
                              </span>
                              <span style={{ color: playCount > 0 ? "#22c55e" : "#2563eb", fontSize: "12px", fontWeight: 700, display: "flex", alignItems: "center", gap: "2px" }}>
                                {playCount > 0 ? "다시 하기" : "학습 시작"} <ChevronRight size={12} />
                              </span>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </motion.button>
                ))}
              </div>
            </motion.div>

          ) : (
            <motion.div
              key="detail"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              {/* 모드 선택 */}
              {!selectedMode ? (
                <div>
                  {/* 상단 */}
                  <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "32px" }}>
                    <button onClick={handleBack}
                      style={{ width: "40px", height: "40px", borderRadius: "12px", border: "1.5px solid #e2e8f0", background: "white", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <ArrowLeft size={18} color="#64748b" />
                    </button>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                        <span style={{ fontSize: "22px" }}>{selectedGame.emoji}</span>
                        <span style={{ background: "#eff6ff", color: "#2563eb", borderRadius: "99px", padding: "3px 12px", fontSize: "13px", fontWeight: 700 }}>{selectedGame.name}</span>
                      </div>
                      <h2 style={{ fontSize: "clamp(20px, 3vw, 26px)", fontWeight: 900, color: "#1e293b", margin: 0 }}>모드 선택</h2>
                      <p style={{ color: "#64748b", fontSize: "14px", margin: "2px 0 0" }}>나에게 맞는 플레이 방식을 골라요</p>
                    </div>
                  </div>

                  {/* 모드 카드 */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "20px" }}>
                    {/* 일반 학습 */}
                    <motion.button
                      whileHover={{ y: -4, boxShadow: "0 16px 40px rgba(37,99,235,0.2)" }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handleModeSelect('study')}
                      style={{ background: "white", borderRadius: "24px", border: "2px solid #bfdbfe", padding: "32px", textAlign: "left", cursor: "pointer", boxShadow: "0 4px 16px rgba(37,99,235,0.08)" }}
                    >
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "20px" }}>
                        <div style={{ background: "#eff6ff", borderRadius: "16px", padding: "14px", fontSize: "36px", lineHeight: 1 }}>📚</div>
                        <span style={{ background: "#dbeafe", color: "#1d4ed8", borderRadius: "99px", padding: "4px 12px", fontSize: "12px", fontWeight: 700 }}>추천</span>
                      </div>
                      <h3 style={{ fontSize: "22px", fontWeight: 900, color: "#1e40af", margin: "0 0 6px" }}>일반 학습</h3>
                      <p style={{ color: "#3b82f6", fontSize: "14px", margin: "0 0 20px" }}>타이머 없음, 힌트 있음</p>
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "24px" }}>
                        {["여유롭게 학습하며 이해를 높여요", "힌트를 활용해 더 잘 맞춰봐요", "꾸준한 연습으로 실력을 쌓아요"].map((t, i) => (
                          <div key={i} style={{ display: "flex", alignItems: "center", gap: "8px", color: "#64748b", fontSize: "13px" }}>
                            <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#3b82f6", flexShrink: 0 }} />
                            {t}
                          </div>
                        ))}
                      </div>
                      <div style={{ display: "flex", gap: "12px" }}>
                        <div style={{ flex: 1, background: "#eff6ff", borderRadius: "12px", padding: "10px", textAlign: "center" }}>
                          <div style={{ fontSize: "11px", color: "#94a3b8", marginBottom: "2px" }}>예상 획득 XP</div>
                          <div style={{ fontWeight: 800, color: "#1d4ed8", fontSize: "14px" }}>⭐ +10~15 XP</div>
                        </div>
                        <div style={{ flex: 1, background: "#eff6ff", borderRadius: "12px", padding: "10px", textAlign: "center" }}>
                          <div style={{ fontSize: "11px", color: "#94a3b8", marginBottom: "2px" }}>보너스</div>
                          <div style={{ fontWeight: 800, color: "#1d4ed8", fontSize: "14px" }}>💡 힌트 사용 가능</div>
                        </div>
                      </div>
                      <div style={{ marginTop: "16px", background: "#2563eb", borderRadius: "14px", padding: "14px", textAlign: "center", color: "white", fontWeight: 800, fontSize: "15px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                        선택하기 <ChevronRight size={16} />
                      </div>
                    </motion.button>

                    {/* 시험 모드 */}
                    <motion.button
                      whileHover={{ y: -4, boxShadow: "0 16px 40px rgba(239,68,68,0.2)" }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handleModeSelect('exam')}
                      style={{ background: "white", borderRadius: "24px", border: "2px solid #fecaca", padding: "32px", textAlign: "left", cursor: "pointer", boxShadow: "0 4px 16px rgba(239,68,68,0.08)" }}
                    >
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "20px" }}>
                        <div style={{ background: "#fef2f2", borderRadius: "16px", padding: "14px", fontSize: "36px", lineHeight: 1 }}>⏱️</div>
                        <span style={{ background: "#fee2e2", color: "#dc2626", borderRadius: "99px", padding: "4px 12px", fontSize: "12px", fontWeight: 700 }}>도전 모드</span>
                      </div>
                      <h3 style={{ fontSize: "22px", fontWeight: 900, color: "#dc2626", margin: "0 0 6px" }}>시험 모드</h3>
                      <p style={{ color: "#ef4444", fontSize: "14px", margin: "0 0 20px" }}>10 초 타이머, 힌트 없음</p>
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "24px" }}>
                        {["10 초 안에 빠르게 맞춰봐요", "힌트 없이 실력을 시험해요", "더 높은 점수에 도전해봐요"].map((t, i) => (
                          <div key={i} style={{ display: "flex", alignItems: "center", gap: "8px", color: "#64748b", fontSize: "13px" }}>
                            <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#ef4444", flexShrink: 0 }} />
                            {t}
                          </div>
                        ))}
                      </div>
                      <div style={{ display: "flex", gap: "12px" }}>
                        <div style={{ flex: 1, background: "#fef2f2", borderRadius: "12px", padding: "10px", textAlign: "center" }}>
                          <div style={{ fontSize: "11px", color: "#94a3b8", marginBottom: "2px" }}>예상 획득 XP</div>
                          <div style={{ fontWeight: 800, color: "#dc2626", fontSize: "14px" }}>⭐ +15~20 XP</div>
                        </div>
                        <div style={{ flex: 1, background: "#fef2f2", borderRadius: "12px", padding: "10px", textAlign: "center" }}>
                          <div style={{ fontSize: "11px", color: "#94a3b8", marginBottom: "2px" }}>보너스</div>
                          <div style={{ fontWeight: 800, color: "#dc2626", fontSize: "14px" }}>🎁 고득점 보너스!</div>
                        </div>
                      </div>
                      <div style={{ marginTop: "16px", background: "#ef4444", borderRadius: "14px", padding: "14px", textAlign: "center", color: "white", fontWeight: 800, fontSize: "15px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                        선택하기 <ChevronRight size={16} />
                      </div>
                    </motion.button>
                  </div>

                  {/* 팁 배너 */}
                  <div style={{ marginTop: "24px", background: "white", borderRadius: "16px", padding: "16px 20px", border: "1.5px solid #e2e8f0", display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                    <span style={{ fontSize: "20px" }}>💡</span>
                    <span style={{ fontWeight: 700, color: "#1e293b", fontSize: "14px" }}>TIP</span>
                    <span style={{ color: "#64748b", fontSize: "13px" }}>처음이라면 <strong style={{ color: "#2563eb" }}>일반 학습</strong>으로 시작하고, 실력에 자신이 생기면 <strong style={{ color: "#ef4444" }}>시험 모드</strong>로 도전해보세요!</span>
                  </div>
                </div>

              ) : (
                /* 난이도 선택 */
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "32px" }}>
                    <button onClick={() => setSelectedMode(null)}
                      style={{ width: "40px", height: "40px", borderRadius: "12px", border: "1.5px solid #e2e8f0", background: "white", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <ArrowLeft size={18} color="#64748b" />
                    </button>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ fontSize: "22px" }}>{selectedGame.emoji}</span>
                      <span style={{ color: "#64748b", fontSize: "14px" }}>{selectedGame.name}</span>
                      <span style={{ color: "#cbd5e1" }}>|</span>
                      <span style={{ background: selectedMode === 'study' ? "#eff6ff" : "#fef2f2", color: selectedMode === 'study' ? "#2563eb" : "#dc2626", borderRadius: "99px", padding: "3px 12px", fontSize: "13px", fontWeight: 700 }}>
                        선택된 모드: {selectedMode === 'study' ? '📚 일반 학습' : '⏱️ 시험 모드'}
                      </span>
                    </div>
                  </div>

                  <h2 style={{ fontSize: "clamp(20px, 3vw, 26px)", fontWeight: 900, color: "#1e293b", margin: "0 0 8px" }}>난이도 선택</h2>
                  <p style={{ color: "#64748b", fontSize: "14px", margin: "0 0 28px" }}>나에게 맞는 수준을 골라요</p>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px" }}>
                    {DIFFICULTIES.map((diff, i) => (
                      <motion.button
                        key={diff.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.1 }}
                        whileHover={{ y: -4, boxShadow: `0 16px 40px ${diff.color}33` }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => handleDifficultySelect(diff.id)}
                        style={{ background: "white", borderRadius: "24px", border: `2px solid ${diff.border}`, padding: "28px 24px", textAlign: "left", cursor: "pointer", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}
                      >
                        <div style={{ fontSize: "48px", marginBottom: "16px", lineHeight: 1 }}>{diff.emoji}</div>
                        <h3 style={{ fontSize: "22px", fontWeight: 900, color: diff.color, margin: "0 0 6px" }}>{diff.name}</h3>
                        <p style={{ color: "#64748b", fontSize: "13px", margin: "0 0 16px" }}>{diff.description}</p>
                        <div style={{ background: diff.bg, borderRadius: "10px", padding: "8px 12px", display: "inline-flex", alignItems: "center", gap: "6px", marginBottom: "16px" }}>
                          <span style={{ fontSize: "14px" }}>⭐</span>
                          <span style={{ fontWeight: 700, color: diff.color, fontSize: "13px" }}>추천 XP: {diff.xp}</span>
                        </div>
                        <div style={{ background: diff.color, borderRadius: "12px", padding: "12px", textAlign: "center", color: "white", fontWeight: 800, fontSize: "14px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                          시작하기 <ChevronRight size={14} />
                        </div>
                      </motion.button>
                    ))}
                  </div>

                  {/* 하단 배너 */}
                  <div style={{ marginTop: "24px", background: "linear-gradient(135deg, #1e293b, #334155)", borderRadius: "16px", padding: "20px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <span style={{ fontSize: "24px" }}>🏆</span>
                      <div>
                        <div style={{ fontWeight: 800, color: "white", fontSize: "14px" }}>꾸준한 학습이 실력을 키워요!</div>
                        <div style={{ color: "#94a3b8", fontSize: "12px" }}>매일 게임을 플레이하고 더 많은 XP 를 모아보세요</div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "16px" }}>
                      {[{ icon: "📈", label: "레벨 업", sub: "더 높은 단계로!" }, { icon: "💎", label: "보상 획득", sub: "다양한 보상!" }, { icon: "🔥", label: "연속 학습", sub: "기록을 이어가요!" }].map((item, i) => (
                        <div key={i} style={{ textAlign: "center" }}>
                          <div style={{ fontSize: "20px" }}>{item.icon}</div>
                          <div style={{ color: "white", fontSize: "11px", fontWeight: 700 }}>{item.label}</div>
                          <div style={{ color: "#64748b", fontSize: "10px" }}>{item.sub}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}