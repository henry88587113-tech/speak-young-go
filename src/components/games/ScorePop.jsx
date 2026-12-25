import React from "react";
import { useI18n } from "@/lib/i18n";

// 🃏 2026-12-26 고스톱 손맛 — 정답 순간 탁 붙는 점수 팝업(+10 · 연속 콤보).
//   · GameStageShell 안에 absolute 로 뜬다. pointer-events: none 이라 보기·입력은 그대로.
//   · 기존 타이머·자동 진행은 건드리지 않는다.
export default function ScorePop({ show, combo = 0, points = 10 }) {
  const { t } = useI18n();
  if (!show) return null;
  return (
    <div
      aria-live="polite"
      data-testid="score-pop"
      data-combo={combo}
      data-points={points}
      className="gp-score-pop-wrap"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: "72px",
        zIndex: 60,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div className="gp-score-pop" style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <span
          style={{
            borderRadius: "999px",
            border: "2px solid #6EE7B7",
            background: "#34D399",
            padding: "4px 14px",
            fontSize: "19px",
            fontWeight: 900,
            fontVariantNumeric: "tabular-nums",
            color: "#041a10",
            boxShadow: "0 0 28px -2px rgba(52,211,153,0.95)",
          }}
        >
          +{points}
        </span>
        {combo >= 2 && (
          <span
            style={{
              marginTop: "4px",
              borderRadius: "999px",
              border: "1px solid rgba(253,224,71,0.7)",
              background: "rgba(251,191,36,0.25)",
              padding: "2px 10px",
              fontSize: "11.5px",
              fontWeight: 800,
              color: "#FDE68A",
            }}
          >
            {t("gp.combo", { n: combo })}
          </span>
        )}
      </div>
    </div>
  );
}
