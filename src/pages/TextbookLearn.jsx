import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ChevronRight, BookOpen, Sparkles } from "lucide-react";
import { loadPublicTextbooks } from "@/lib/textbookLoader";
import { LEVEL_LABELS } from "@/lib/wordLevelMap";
import { useI18n } from "@/lib/i18n";

const SUPPORTED_GAMES = [
  { id: "typing", nameKey: "game.typing.name", emoji: "⌨️", path: "/game/typing", descKey: "tl.g1" },
  { id: "spelling", nameKey: "game.spelling.name", emoji: "🔡", path: "/game/spelling", descKey: "tl.g2" },
  { id: "card-flip", nameKey: "game.card_flip.name", emoji: "🃏", path: "/game/card-flip", descKey: "tl.g3" },
  { id: "timed-quiz", nameKey: "game.timed_quiz.name", emoji: "⏰", path: "/game/timed-quiz", descKey: "tl.g4" },
];

const LEVELS = [1, 2, 3, 4, 5];

export default function TextbookLearn() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState(1); // 1: 교재, 2: 레벨, 3: 게임
  const [textbooks, setTextbooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTextbook, setSelectedTextbook] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState(null);

  useEffect(() => {
    loadPublicTextbooks()
      .then(list => {
        setTextbooks(list);
        // URL 파라미터로 교재가 지정된 경우 step 2로 바로 이동
        const tbParam = searchParams.get("textbook");
        if (tbParam) {
          const matched = list.find(t => t.textbook_id === tbParam);
          if (matched) {
            setSelectedTextbook(matched);
            setStep(2);
          }
        }
      })
      .catch(() => setTextbooks([]))
      .finally(() => setLoading(false));
  }, []);

  const handleSelectTextbook = (tb) => {
    setSelectedTextbook(tb);
    setSelectedLevel(null);
    setStep(2);
  };

  const handleSelectLevel = (lv) => {
    setSelectedLevel(lv);
    setStep(3);
  };

  const handleSelectGame = (game) => {
    navigate(`${game.path}?textbook=${encodeURIComponent(selectedTextbook.textbook_id)}&tb_level=${selectedLevel}&mode=study`);
  };

  const tbName = (tb) => tb.source_pdf_name || tb.textbook_id;

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc" }}>
      <div style={{ maxWidth: "900px", margin: "0 auto", padding: "32px 16px" }}>

        {/* 헤더 */}
        <div style={{ marginBottom: "28px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" }}>
            <span style={{ fontSize: "28px" }}>📖</span>
            <h1 style={{ fontSize: "clamp(22px, 4vw, 30px)", fontWeight: 900, color: "#1e293b", margin: 0 }}>
              {t("tl.title")}
            </h1>
          </div>
          <p style={{ color: "#64748b", fontSize: "15px", margin: 0 }}>{t("tl.desc")}</p>
        </div>

        {/* 단계 표시 */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "24px", flexWrap: "wrap" }}>
          {[
            { n: 1, label: t("tl.step1") },
            { n: 2, label: t("tl.step2") },
            { n: 3, label: t("tl.step3") },
          ].map((s, i) => (
            <div key={s.n} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div style={{
                display: "flex", alignItems: "center", gap: "6px",
                padding: "6px 14px", borderRadius: "99px",
                background: step >= s.n ? "#2563eb" : "white",
                color: step >= s.n ? "white" : "#94a3b8",
                border: `1.5px solid ${step >= s.n ? "#2563eb" : "#e2e8f0"}`,
                fontSize: "13px", fontWeight: 700,
              }}>
                <span>{s.n}</span><span>{s.label}</span>
              </div>
              {i < 2 && <ChevronRight size={14} color="#cbd5e1" />}
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {/* Step 1: 교재 선택 */}
          {step === 1 && (
            <motion.div key="step1" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {loading ? (
                <div style={{ textAlign: "center", padding: "80px 0" }}>
                  <div style={{ width: "40px", height: "40px", border: "4px solid #2563eb", borderTopColor: "transparent", borderRadius: "50%", margin: "0 auto 16px", animation: "spin 1s linear infinite" }} />
                  <p style={{ color: "#64748b", fontSize: "14px" }}>{t("hub.tbLoading")}</p>
                </div>
              ) : textbooks.length === 0 ? (
                <div style={{ textAlign: "center", padding: "80px 20px", background: "white", borderRadius: "20px", border: "1.5px solid #e2e8f0" }}>
                  <div style={{ width: "64px", height: "64px", borderRadius: "16px", background: "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
                    <BookOpen size={28} color="#94a3b8" />
                  </div>
                  <h2 style={{ fontSize: "20px", fontWeight: 800, color: "#1e293b", margin: "0 0 8px" }}>{t("tl.preparing")}</h2>
                  <p style={{ color: "#64748b", fontSize: "14px", maxWidth: "360px", margin: "0 auto" }}>
                    {t("tl.preparingBody")}
                  </p>
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "16px" }}>
                  {textbooks.map((tb, i) => (
                    <motion.button
                      key={tb.textbook_id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      whileHover={{ y: -4, boxShadow: "0 12px 32px rgba(0,0,0,0.1)" }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handleSelectTextbook(tb)}
                      style={{
                        background: "white", borderRadius: "20px", padding: "24px 20px",
                        border: "1.5px solid #e2e8f0", cursor: "pointer", textAlign: "left",
                        boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
                      }}
                    >
                      <div style={{ width: "48px", height: "48px", borderRadius: "12px", background: "#eff6ff", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "12px" }}>
                        <BookOpen size={22} color="#2563eb" />
                      </div>
                      <h3 style={{ fontSize: "16px", fontWeight: 800, color: "#1e293b", margin: "0 0 6px", lineHeight: 1.3 }}>
                        {tbName(tb)}
                      </h3>
                      <p style={{ fontSize: "12px", color: "#94a3b8", margin: "0 0 12px" }}>
                        {t("hub.tbGamesAvailable", { n: tb.games.length })}
                      </p>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                        {tb.games.slice(0, 4).map(g => (
                          <span key={g} style={{ fontSize: "11px", background: "#f1f5f9", color: "#64748b", padding: "3px 8px", borderRadius: "6px", fontWeight: 600 }}>{g}</span>
                        ))}
                      </div>
                    </motion.button>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* Step 2: 레벨 선택 */}
          {step === 2 && (
            <motion.div key="step2" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
                <button onClick={() => setStep(1)} style={{ width: "40px", height: "40px", borderRadius: "12px", border: "1.5px solid #e2e8f0", background: "white", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <ArrowLeft size={18} color="#64748b" />
                </button>
                <div>
                  <span style={{ fontSize: "13px", color: "#94a3b8", fontWeight: 600 }}>{t("tl.selectedTb")}</span>
                  <h2 style={{ fontSize: "20px", fontWeight: 900, color: "#1e293b", margin: 0 }}>{tbName(selectedTextbook)}</h2>
                </div>
              </div>

              <h3 style={{ fontSize: "18px", fontWeight: 800, color: "#1e293b", margin: "0 0 8px" }}>{t("tl.chooseLevel")}</h3>
              <p style={{ color: "#64748b", fontSize: "14px", margin: "0 0 24px" }}>{t("tl.levelDesc")}</p>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "12px" }}>
                {LEVELS.map((lv, i) => (
                  <motion.button
                    key={lv}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.06 }}
                    whileHover={{ y: -4, boxShadow: "0 12px 28px rgba(37,99,235,0.18)" }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handleSelectLevel(lv)}
                    style={{
                      background: "white", borderRadius: "18px", padding: "24px 16px",
                      border: "2px solid #bfdbfe", cursor: "pointer", textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: "32px", fontWeight: 900, color: "#2563eb", lineHeight: 1, marginBottom: "8px" }}>{lv}</div>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#1e293b" }}>{LEVEL_LABELS[lv]}</div>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Step 3: 게임 선택 */}
          {step === 3 && (
            <motion.div key="step3" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
                <button onClick={() => setStep(2)} style={{ width: "40px", height: "40px", borderRadius: "12px", border: "1.5px solid #e2e8f0", background: "white", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <ArrowLeft size={18} color="#64748b" />
                </button>
                <div>
                  <div style={{ fontSize: "13px", color: "#94a3b8", fontWeight: 600 }}>{tbName(selectedTextbook)}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ background: "#2563eb", color: "white", borderRadius: "99px", padding: "3px 10px", fontSize: "12px", fontWeight: 700 }}>{LEVEL_LABELS[selectedLevel]}</span>
                  </div>
                </div>
              </div>

              <h3 style={{ fontSize: "18px", fontWeight: 800, color: "#1e293b", margin: "0 0 8px" }}>{t("tl.chooseGame")}</h3>
              <p style={{ color: "#64748b", fontSize: "14px", margin: "0 0 24px" }}>{t("tl.gameDesc")}</p>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
                {SUPPORTED_GAMES.map((game, i) => (
                  <motion.button
                    key={game.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.06 }}
                    whileHover={{ y: -4, boxShadow: "0 12px 32px rgba(0,0,0,0.1)" }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handleSelectGame(game)}
                    style={{
                      background: "white", borderRadius: "20px", padding: "24px 20px",
                      border: "1.5px solid #e2e8f0", cursor: "pointer", textAlign: "left",
                    }}
                  >
                    <div style={{ fontSize: "36px", marginBottom: "10px" }}>{game.emoji}</div>
                    <h4 style={{ fontSize: "16px", fontWeight: 800, color: "#1e293b", margin: "0 0 4px" }}>{t(game.nameKey)}</h4>
                    <p style={{ fontSize: "12px", color: "#94a3b8", margin: "0 0 14px" }}>{t(game.descKey)}</p>
                    <div style={{ background: "#2563eb", color: "white", borderRadius: "12px", padding: "10px", textAlign: "center", fontWeight: 800, fontSize: "14px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                      {t("tl.start")} <ChevronRight size={14} />
                    </div>
                  </motion.button>
                ))}
              </div>

              <div style={{ marginTop: "20px", display: "flex", alignItems: "center", gap: "8px", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "12px", padding: "12px 16px" }}>
                <Sparkles size={16} color="#d97706" />
                <span style={{ fontSize: "13px", color: "#92400e", fontWeight: 600 }}>{t("tl.note")}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}