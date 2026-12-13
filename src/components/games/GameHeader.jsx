import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Trophy, Target, XCircle, CheckCircle, Swords } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function GameHeader({ 
  title, emoji, score, combo, current, total,
  correctCount, incorrectCount, timer, isExamMode, teamMode
}) {
  const { t, tk } = useI18n();
  // 정확도는 0~100% 를 넘지 않게 (101% 표시 버그 수정)
  const accuracy = (correctCount + incorrectCount) > 0
    ? Math.max(0, Math.min(100, Math.round((correctCount / (correctCount + incorrectCount)) * 100)))
    : 0;

  const progress = ((current - 1) / total) * 100;

  const getTimerColor = () => {
    if (!isExamMode || timer === undefined) return "#10b981";
    if (timer > 10) return "#10b981";
    if (timer > 5) return "#eab308";
    return "#ef4444";
  };

  const timerColor = getTimerColor();
  const isUrgent = isExamMode && timer !== undefined && timer <= 5;

  return (
    <div style={{
      position: "sticky", top: 0, zIndex: 50,
      background: "white",
      borderBottom: "1px solid #f1f5f9",
      boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
    }}>
      {/* 상단 행 */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px 8px" }}>

        {/* 왼쪽: 뒤로가기 */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Link to="/games" style={{
            display: "flex", alignItems: "center", gap: "6px",
            color: "#64748b", textDecoration: "none", fontSize: "13px", fontWeight: 600,
            padding: "6px 10px", borderRadius: "10px", background: "#f8fafc",
            border: "1px solid #e2e8f0",
          }}>
            <ArrowLeft size={15} />
            {t("gh.back")}
          </Link>
          {teamMode && (
            <Link to="/team-battle" style={{
              display: "flex", alignItems: "center", gap: "6px",
              color: "#7c3aed", textDecoration: "none", fontSize: "13px", fontWeight: 700,
              padding: "6px 12px", borderRadius: "10px",
              background: "#f5f3ff", border: "1px solid #ddd6fe",
            }}>
              <Swords size={14} />
              {t("gh.toTeam")}
            </Link>
          )}
        </div>

        {/* 가운데: 타이머 */}
        {isExamMode && timer !== undefined && (
          <div style={{
            display: "flex", alignItems: "center", gap: "8px",
            background: `${timerColor}11`,
            border: `1.5px solid ${timerColor}44`,
            borderRadius: "12px", padding: "6px 14px",
            animation: isUrgent ? "pulse 1s infinite" : "none",
          }}>
            <span style={{ fontSize: "18px" }}>⏱️</span>
            <span style={{
              fontSize: "22px", fontWeight: 900, color: timerColor,
              fontVariantNumeric: "tabular-nums",
            }}>
              {t("gh.seconds", { n: timer })}
            </span>
          </div>
        )}

        {/* 오른쪽: 점수 */}
        <div style={{
          display: "flex", alignItems: "center", gap: "6px",
          background: "#fefce8", border: "1.5px solid #fde047",
          borderRadius: "12px", padding: "6px 14px",
        }}>
          <Trophy size={16} color="#eab308" />
          <span style={{ fontSize: "18px", fontWeight: 900, color: "#92400e" }}>{score?.toLocaleString()}</span>
          <span style={{ fontSize: "12px", color: "#a16207" }}>{t("gh.points")}</span>
        </div>
      </div>

      {/* 하단 행 */}
      <div style={{ padding: "0 16px 12px" }}>
        {/* 게임 이름 + 스탯 */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "20px" }}>{emoji}</span>
            <span style={{ fontWeight: 800, color: "#1e293b", fontSize: "14px" }}>{tk(title)}</span>
            {combo >= 2 && (
              <span style={{
                background: "#fef3c7", color: "#d97706",
                fontSize: "11px", fontWeight: 800,
                padding: "2px 8px", borderRadius: "99px",
                border: "1px solid #fde68a",
              }}>
                🔥 {t("gh.combo", { n: combo })}
              </span>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              <CheckCircle size={14} color="#22c55e" />
              <span style={{ fontWeight: 800, color: "#16a34a", fontSize: "13px" }}>{correctCount}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              <XCircle size={14} color="#ef4444" />
              <span style={{ fontWeight: 800, color: "#dc2626", fontSize: "13px" }}>{incorrectCount}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              <Target size={14} color="#3b82f6" />
              <span style={{ fontWeight: 800, color: "#2563eb", fontSize: "13px" }}>{accuracy}%</span>
            </div>
          </div>
        </div>

        {/* 진행률 바 */}
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
            <span style={{ fontSize: "11px", color: "#94a3b8", fontWeight: 600 }}>{t("gh.progress")}</span>
            <span style={{ fontSize: "11px", color: "#94a3b8", fontWeight: 600 }}>{current}/{total}</span>
          </div>
          <div style={{ height: "6px", background: "#f1f5f9", borderRadius: "99px", overflow: "hidden" }}>
            <div style={{
              height: "100%",
              width: `${progress}%`,
              background: "linear-gradient(90deg, #3b82f6, #06b6d4)",
              borderRadius: "99px",
              transition: "width 0.4s ease",
            }} />
          </div>
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.02); }
        }
      `}</style>
    </div>
  );
}