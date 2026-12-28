import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/AuthContext";
import { recordGameComplete } from "@/lib/rewards";
import { saveGameResult, generateGameSessionId } from "@/lib/saveGameResult";
import { recordUnifiedSession } from "@/lib/unifiedHistory";

/**
 * 🧩 링고 매치 (#/game/lingo-match) · 🌧️ 링고 클릭: 워드 레인 (#/game/word-rain) — 영고 정식판
 *
 * 2026-12-28 정식 탑재 (주은 님 기획 v2 샘플 → 정식):
 *  · public/games/lingo-match.html · public/games/word-rain.html (같은 출처 iframe · 전체 화면)
 *  · 원어민 Edge-TTS MP3 138개(public/audio/lingo/*.mp3 · ₩0) 재생 · 실패 시 speechSynthesis 폴백
 *  · Web Audio 자체 합성 BGM(₩0 · 자동 덕킹: 평소 0.12 · 발음 중 0.03 · 🎤 마이크 0 · 🎵 토글)
 *  · 게임 완료 → 부모(이 화면)로 postMessage(LINGO_GAME_COMPLETE) →
 *      · 🏆 학습 보상 자동 적립(recordGameComplete)
 *      · 📊 통합 학습 이력(student_history · site 'younggo') · 로그인 학생 LearningResult 저장
 *      · 비로그인도 100% 무료(기기 보상 적립 · 통합 이력은 키 연결 시 대기열에서 합산)
 *  · 모바일 키보드: 부모 visualViewport 높이를 iframe 에 그대로 넘겨 → 게임 내부 컴팩트(낙하 공간 확보)
 */
const GAME_CFG = {
  "lingo-match": {
    file: "games/lingo-match.html",
    gameType: "lingo_match",
    emoji: "🧩",
    titleKey: "lg.matchTitle",
    subKey: "lg.matchSub",
    other: "word-rain",
  },
  "word-rain": {
    file: "games/word-rain.html",
    gameType: "word_rain",
    emoji: "🌧️",
    titleKey: "lg.rainTitle",
    subKey: "lg.rainSub",
    other: "lingo-match",
  },
};

const CSS = `
.lg-root{position:fixed; left:0; right:0; top:var(--lg-vtop, 0px); height:var(--lg-vh, 100dvh); z-index:70; display:flex; flex-direction:column;
  background:#0b1230; color:#eaf6ff; overflow:hidden; font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif}
.lg-topbar{display:flex; align-items:center; gap:6px; padding:5px 8px; min-height:44px; flex:none;
  background:linear-gradient(180deg,#101a3f,#0c1433); border-bottom:1px solid rgba(95,245,255,.28)}
.lg-btn{width:38px; height:36px; border-radius:12px; background:rgba(255,255,255,.08); border:1.5px solid rgba(95,245,255,.35); color:#eaf6ff;
  font-size:18px; font-weight:800; display:flex; align-items:center; justify-content:center; text-decoration:none; cursor:pointer; padding:0; flex:none}
.lg-btn:active{transform:translateY(1px)}
.lg-title{flex:1; min-width:0; font-weight:900; font-size:15px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; padding:0 4px}
.lg-title small{font-weight:700; font-size:11px; color:#9fb4e8; margin-left:4px}
.lg-reward{flex:none; font-size:11.5px; font-weight:900; color:#3d2500; background:linear-gradient(180deg,#ffe07a,#ff9f1c);
  border-radius:999px; padding:4px 9px; white-space:nowrap; animation:lgPop .35s ease}
@keyframes lgPop{from{transform:scale(.7); opacity:0} to{transform:scale(1); opacity:1}}
.lg-frame{flex:1; width:100%; border:0; display:block; background:#0b1230; min-height:0}
.lg-toast{position:fixed; left:50%; bottom:16px; transform:translateX(-50%); z-index:75; background:rgba(10,16,44,.94); color:#eaf6ff;
  border:1.5px solid rgba(95,245,255,.5); border-radius:999px; padding:8px 16px; font-size:13px; font-weight:800; white-space:nowrap;
  box-shadow:0 8px 22px rgba(0,0,0,.35); pointer-events:none}
`;

function buildStats(cfg, payload) {
  const isMatch = payload.game === "lingo-match";
  const total = Number(payload.total) || 0;
  const correct = isMatch ? Number(payload.matched) || 0 : Number(payload.correct) || 0;
  const wrong = isMatch ? Number(payload.wrong) || 0 : Number(payload.misses) || 0;
  const accuracy = Number(payload.accuracy) || (total > 0 ? Math.round((correct / total) * 100) : 0);
  const durationSec = Math.max(1, Math.round(Number(payload.durationSec) || 60));
  const words = Array.isArray(payload.words) ? payload.words : [];
  const wrongWords = words.filter((it) => it && it.ok === false).map((it) => String(it.w || it.ko || "")).filter(Boolean).slice(0, 20);
  return {
    total: total || Math.max(1, words.length),
    correct,
    wrong,
    accuracy,
    durationSec,
    words,
    wrongWords,
    score: Number(payload.score) || 0,
    level: isMatch ? `grid_${payload.gridKey || "6x4"}_l${payload.level || 1}` : String(payload.difficulty || "normal"),
  };
}

export default function LingoGamePage({ game = "lingo-match" }) {
  const cfg = GAME_CFG[game] || GAME_CFG["lingo-match"];
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const rootRef = useRef(null);
  const iframeRef = useRef(null);
  const [reward, setReward] = useState(null);
  const rewardTimer = useRef(0);

  const src = useMemo(() => {
    try {
      return new URL(cfg.file, document.baseURI).href;
    } catch (e) {
      return cfg.file;
    }
  }, [cfg.file]);

  // 모바일 키보드: 부모 visualViewport 높이를 그대로 넘긴다 (게임 내부 compact 레이아웃 → 낙하 공간 확보)
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const apply = () => {
      try {
        const vv = window.visualViewport;
        const h = vv && typeof vv.height === "number" ? vv.height : window.innerHeight;
        const top = vv && typeof vv.offsetTop === "number" ? vv.offsetTop : 0;
        if (h && h > 0) {
          root.style.setProperty("--lg-vh", `${Math.round(h)}px`);
          root.style.setProperty("--lg-vtop", `${Math.round(top)}px`);
        }
      } catch (e) { /* 무시 */ }
    };
    apply();
    window.addEventListener("resize", apply);
    window.addEventListener("orientationchange", apply);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", apply);
      window.visualViewport.addEventListener("scroll", apply);
    }
    return () => {
      window.removeEventListener("resize", apply);
      window.removeEventListener("orientationchange", apply);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", apply);
        window.visualViewport.removeEventListener("scroll", apply);
      }
    };
  }, []);

  const onComplete = useCallback((payload) => {
    try {
      const st = buildStats(cfg, payload);
      // 🏆 학습 보상 — 게임을 끝까지 마치면 불꽃·별·XP 적립(이 기기 · 회원·비회원 모두 · 실패해도 게임 흐름을 막지 않는다)
      try {
        recordGameComplete({ gameType: cfg.gameType, accuracy: st.accuracy });
      } catch (e) { /* 무시 */ }

      if (user && user.id) {
        // 로그인 학생: LearningResult 저장 + 📊 통합 학습 이력(student_history · site younggo) 자동 합산
        //   (saveGameResult 안에서 recordUnifiedSession 을 호출한다 · 실패해도 게임 흐름과 무관)
        try {
          saveGameResult({
            userId: user.id,
            gameType: cfg.gameType,
            score: st.score,
            correctCount: st.correct,
            totalCount: st.total,
            wrongWords: st.wrongWords,
            timeSpentSeconds: st.durationSec,
            isExam: false,
            level: st.level,
            avgResponseTime: st.total > 0 ? Math.round((st.durationSec / st.total) * 10) / 10 : 0,
            sessionId: generateGameSessionId(user.id, cfg.gameType),
            answers: [],
          });
        } catch (e) { /* 무시 */ }
      } else {
        // 비로그인: 통합 이력 키가 이미 연결돼 있으면 바로 합산 · 아직 없으면 대기열에 저장해 두고 연결 시 합산
        try {
          recordUnifiedSession({
            site: "younggo",
            game: cfg.gameType,
            minutes: Math.max(1, Math.round(st.durationSec / 60)),
            score: st.score,
            total: st.total,
            accuracy: st.accuracy,
            wrongItems: st.wrongWords.map((w) => ({ item: w })),
            email: "",
          }).catch(() => {});
        } catch (e) { /* 무시 */ }
      }

      setReward({ accuracy: st.accuracy, score: st.score });
      if (rewardTimer.current) clearTimeout(rewardTimer.current);
      rewardTimer.current = window.setTimeout(() => setReward(null), 3600);
    } catch (e) {
      /* 보상·저장 실패는 게임 흐름을 막지 않는다 */
    }
  }, [cfg, user]);

  useEffect(() => {
    const onMsg = (e) => {
      const frame = iframeRef.current;
      if (!frame || e.source !== frame.contentWindow) return;
      const d = e.data;
      if (!d || typeof d !== "object" || d.type !== "LINGO_GAME_COMPLETE") return;
      onComplete(d);
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [onComplete]);

  useEffect(() => () => { if (rewardTimer.current) clearTimeout(rewardTimer.current); }, []);

  return (
    <div className="lg-root" ref={rootRef} data-testid="lingo-root" data-game={game} lang={lang} dir="ltr">
      <style>{CSS}</style>
      <header className="lg-topbar">
        <Link to="/games" className="lg-btn" aria-label={t("lg.homeAria")} data-testid="lingo-home-link">🏠</Link>
        <div className="lg-title">
          {cfg.emoji} {t(cfg.titleKey)} <small>{t(cfg.subKey)}</small>
        </div>
        {reward && (
          <span className="lg-reward" data-testid="lingo-reward">
            🏆 {t("lg.rewardToast", { n: reward.accuracy })}
          </span>
        )}
        <Link
          to={`/game/${cfg.other}`}
          className="lg-btn"
          aria-label={t("lg.switchAria")}
          title={t("lg.switchAria")}
          data-testid="lingo-switch-link"
          replace
        >
          🔁
        </Link>
        <Link to="/rewards" className="lg-btn" aria-label={t("lg.rewardsAria")} title={t("lg.rewardsAria")} data-testid="lingo-rewards-link">
          🏆
        </Link>
      </header>
      <iframe
        ref={iframeRef}
        className="lg-frame"
        src={src}
        title={t(cfg.titleKey)}
        data-testid="lingo-frame"
        allow="autoplay; microphone; fullscreen"
      />
      {reward && (
        <div className="lg-toast" data-testid="lingo-reward-toast">
          🏆 {t("lg.rewardToast", { n: reward.accuracy })}
        </div>
      )}
    </div>
  );
}
