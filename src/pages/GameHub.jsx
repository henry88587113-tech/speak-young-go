import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useOutletContext, useNavigate, Link } from "react-router-dom";
import { GAME_LIST } from "../lib/gameData";
import TextbookSection from "../components/games/TextbookSection";
import { fetchGameStats } from "../lib/gameStats";
import { ArrowLeft, ChevronRight, Trophy, Target, Flame } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useI18n } from "@/lib/i18n";
import UsageGuideButton from "@/components/help/UsageGuide";
import {
  lastPlayEmoji,
  lastPlayLabel,
  lastPlayUrl,
  readLastPlay,
  writeLastPlay,
} from "@/lib/lastPlay";

const DIFFICULTIES = [
  { id: "beginner", nameKey: "diff.beginner", emoji: "🌱", descKey: "diff.beginnerDesc", xp: "+10 XP", color: "#22c55e", bg: "#f0fdf4", border: "#86efac" },
  { id: "intermediate", nameKey: "diff.intermediate", emoji: "⭐", descKey: "diff.intermediateDesc", xp: "+15 XP", color: "#3b82f6", bg: "#eff6ff", border: "#93c5fd" },
  { id: "advanced", nameKey: "diff.advanced", emoji: "🔥", descKey: "diff.advancedDesc", xp: "+20 XP", color: "#ef4444", bg: "#fef2f2", border: "#fca5a5" },
];

const CATEGORIES = [
  { id: "all", labelKey: "cat.all" },
  { id: "word", labelKey: "cat.단어" },
  { id: "sentence", labelKey: "cat.문장" },
  { id: "speak", labelKey: "cat.말하기" },
];

const GAME_CATEGORIES = {
  word: ["image_click", "card_flip", "typing", "spelling", "vocab_match", "synonym_hunt", "context_vocab"],
  sentence: ["fill_blank", "sentence_order", "pattern", "pattern_training", "pattern_expansion", "mock_exam"],
  speak: ["timed_quiz", "shadowing"],
};

/** 같은 라우트 안에서 목록으로 돌아갈 때 화면 맨 위로 — 가능하면 부드럽게 */
function resetViewScroll() {
  try {
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  } catch (e) {
    window.scrollTo(0, 0);
  }
}

export default function GameHub() {
  const { user } = useOutletContext();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [selectedGame, setSelectedGame] = useState(null);
  const [activeCategory, setActiveCategory] = useState("all");
  const [selectedMode, setSelectedMode] = useState(null);
  // 🃏 2026-12-26 고스톱식 "탭 = 즉시 시작" — 마지막으로 고른 게임·모드·난이도(localStorage syg.lastPlay.v1)
  const [lastPlay, setLastPlay] = useState(() => readLastPlay());
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);
  // 게임 카드/모드 선택 뒤에는 상세(모드 선택·난이도) 영역이 화면 위로 오도록 부드럽게 스크롤한다.
  //  · 상세 화면은 AnimatePresence(mode="wait") 로 목록이 사라진 뒤에야 붙는다 → state 변경 직후에는
  //    detail 노드가 아직 없으므로, 노드가 붙을 때까지 rAF 로 잠깐 기다렸다가 스크롤한다.
  const detailRef = useRef(null);

  const scrollDetailIntoView = useCallback((el) => {
    if (!el) return;
    try {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  useEffect(() => {
    if (!selectedGame) return undefined;
    let raf = 0;
    const startedAt = Date.now();
    const tryScroll = () => {
      const el = detailRef.current;
      if (el) {
        scrollDetailIntoView(el);
        return;
      }
      if (Date.now() - startedAt < 1500) raf = requestAnimationFrame(tryScroll);
    };
    raf = requestAnimationFrame(tryScroll);
    return () => cancelAnimationFrame(raf);
  }, [selectedGame, selectedMode, scrollDetailIntoView]);

  const userLevel = user?.level || 1;

  useEffect(() => {
    if (!user?.id) return;
    setLoadingStats(true);
    fetchGameStats(user.id)
      .then(s => setStats(s))
      .catch(() => setStats(null))
      .finally(() => setLoadingStats(false));
  }, [user?.id]);

  // 🃏 게임 카드 한 번 누르면 모드→난이도 2화면을 건너뛰고 마지막 선택(모드·난이도)으로 즉시 시작.
  //    모드·난이도를 바꾸려면 [모드·난이도 바꾸기] 버튼 → 기존 2단계 화면 그대로.
  const handleGameClick = (game) => {
    const saved = readLastPlay();
    const next = writeLastPlay({ gameId: game.id, mode: saved.mode, level: saved.level });
    setLastPlay(next);
    navigate(lastPlayUrl(next));
  };

  // 모드·난이도 바꾸기 — 기존 2단계 선택 화면을 연다(지금 기억된 게임으로).
  const handleChangeOptions = (gameId) => {
    const id = gameId || readLastPlay().gameId;
    const game = GAME_LIST.find((g) => g.id === id) || GAME_LIST[0];
    if (!game) return;
    setSelectedGame(game);
    setSelectedMode(null);
  };

  const handleModeSelect = (mode) => {
    setSelectedMode(mode);
  };

  const handleDifficultySelect = (difficultyId) => {
    const game = GAME_LIST.find(g => g.id === selectedGame.id);
    if (game) {
      const mode = selectedMode || "study";
      // 이 선택을 기억해 둔다 — 다음에 게임 카드를 누르면 이 모드·난이도로 바로 시작
      const next = writeLastPlay({ gameId: game.id, mode, level: difficultyId });
      setLastPlay(next);
      navigate(`${game.path}?level=${difficultyId}&mode=${mode}`);
    }
  };

  const handleBack = () => {
    setSelectedGame(null);
    setSelectedMode(null);
    resetViewScroll();
  };

  const filteredGames = useMemo(() => {
    if (activeCategory === "all") return GAME_LIST;
    const categoryGames = GAME_CATEGORIES[activeCategory] || [];
    return GAME_LIST.filter(game => categoryGames.includes(game.id));
  }, [activeCategory]);

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc", wordBreak: "keep-all" }}>
      <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "32px 16px 104px" }}>

        {/* 헤더 */}
        <div style={{ marginBottom: "32px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "28px" }}>🎮</span>
            <h1 style={{ fontSize: "clamp(22px, 4vw, 32px)", fontWeight: 900, color: "#1e293b", margin: 0 }}>{t("hub.title")}</h1>
            {/* ❓ 사용법 — 게임 고르는 순서 · 오답노트 · AI 선생님 안내 + 학부모용 카톡 문구 */}
            <div style={{ marginLeft: "auto" }}>
              <UsageGuideButton guideId="games" testId="games-usage-guide" />
            </div>
          </div>
          <p style={{ color: "#64748b", fontSize: "15px", margin: 0 }}>{t("hub.desc")}</p>

          {/* 🃏 첫 화면 불빛 1개 — [▶ 바로 한 판] 과 [모드·난이도 바꾸기] */}
          {!selectedGame && (
            <div data-testid="hub-quick-play-row" style={{ marginTop: "18px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" }}>
              <Link
                to={lastPlayUrl(lastPlay)}
                data-testid="hub-quick-play"
                onClick={() => {
                  const next = writeLastPlay({ gameId: lastPlay.gameId });
                  setLastPlay(next);
                }}
                style={{
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  minHeight: "56px",
                  padding: "0 26px",
                  borderRadius: "18px",
                  background: "linear-gradient(90deg, #fcd34d, #fde047, #fbbf24)",
                  color: "#0f172a",
                  fontSize: "19px",
                  fontWeight: 900,
                  boxShadow: "0 0 0 2px rgba(254,240,138,.85), 0 0 32px -4px rgba(253,224,71,.95)",
                }}
              >
                <span aria-hidden="true">{lastPlayEmoji(lastPlay)}</span>
                {t("gp.quickPlay")}
              </Link>
              <button
                type="button"
                data-testid="hub-change-options"
                onClick={() => handleChangeOptions(lastPlay.gameId)}
                style={{
                  minHeight: "44px",
                  padding: "0 16px",
                  borderRadius: "14px",
                  border: "1.5px solid #cbd5e1",
                  background: "white",
                  color: "#475569",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ⚙️ {t("gp.changeOptions")}
              </button>
              <span data-testid="hub-quick-play-label" style={{ fontSize: "12.5px", fontWeight: 700, color: "#64748b" }}>
                {t("gp.lastPlay", { label: lastPlayLabel(lastPlay, t) })}
              </span>
            </div>
          )}
        </div>

        {/* 새 기능 — AI 아바타 대화 · 영어 미로 방탈출 */}
        <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", marginBottom: "24px" }}>
          {/* 🧩🌧️ 링고 매치 · 링고 클릭: 워드 레인 — 2026-12-28 정식 탑재 · 허브 맨 위 NEW 카드 (주은 님 기획 v2) */}
          <Link to="/game/lingo-match" data-testid="hub-lingo-match" style={{ textDecoration: "none", background: "linear-gradient(135deg, #fff7e6, #ffe4c4)", border: "1.5px solid #f6c177", borderRadius: "18px", padding: "16px 18px", color: "#1e293b", display: "flex", alignItems: "center", gap: "12px", boxShadow: "0 6px 18px rgba(246,193,119,0.22)" }}>
            <span style={{ fontSize: "26px" }}>🧩</span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontSize: "11px", fontWeight: 800, color: "#b45309", letterSpacing: "0.04em" }}>NEW</span>
              <span style={{ display: "block", fontSize: "15px", fontWeight: 900 }}>{t("lg.matchTitle")}</span>
              <span style={{ display: "block", fontSize: "11.5px", color: "#475569", marginTop: "2px" }}>{t("lg.hubMatchDesc")}</span>
            </span>
          </Link>
          <Link to="/game/word-rain" data-testid="hub-word-rain" style={{ textDecoration: "none", background: "linear-gradient(135deg, #e0f4ff, #dbeafe)", border: "1.5px solid #7dd3fc", borderRadius: "18px", padding: "16px 18px", color: "#1e293b", display: "flex", alignItems: "center", gap: "12px", boxShadow: "0 6px 18px rgba(56,189,248,0.2)" }}>
            <span style={{ fontSize: "26px" }}>🌧️</span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontSize: "11px", fontWeight: 800, color: "#0369a1", letterSpacing: "0.04em" }}>NEW</span>
              <span style={{ display: "block", fontSize: "15px", fontWeight: 900 }}>{t("lg.rainTitle")}</span>
              <span style={{ display: "block", fontSize: "11.5px", color: "#475569", marginTop: "2px" }}>{t("lg.hubRainDesc")}</span>
            </span>
          </Link>
          {/* 🐝 한·영 스펠링 비 — 2026-12-29 정식 탑재 · 허브 맨 위 NEW 카드 */}
          <Link to="/game/spelling-bee" data-testid="hub-spelling-bee" style={{ textDecoration: "none", background: "linear-gradient(135deg, #fff7d6, #ffe9a8)", border: "1.5px solid #f5c542", borderRadius: "18px", padding: "16px 18px", color: "#1e293b", display: "flex", alignItems: "center", gap: "12px", boxShadow: "0 6px 18px rgba(245,197,66,0.25)" }}>
            <span style={{ fontSize: "26px" }}>🐝</span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontSize: "11px", fontWeight: 800, color: "#b45309", letterSpacing: "0.04em" }}>NEW</span>
              <span style={{ display: "block", fontSize: "15px", fontWeight: 900 }}>한·영 스펠링 비</span>
              <span style={{ display: "block", fontSize: "11.5px", color: "#475569", marginTop: "2px" }}>듣고 한 글자씩! 120단어 · 3하트 · 콤보</span>
            </span>
          </Link>
          {/* 🎰 일상 짝꿍 동사 룰렛 · 🗣️ 4단계 자동 입트임 드릴 · 🔤 영어 파닉스 룰렛 · 🔄 영어 동사 활용 룰렛 — 2026-12-31 정식 탑재 */}
          {[
            { key: "drama-tone", emoji: "🎬", title: "영화·미드 말투 변신", desc: "10상황 × 4말투 = 40문장 · 👔Office 😎Buddy 🎩Classic 💘Rom-Com · 🎤 따라 말하기", bg: "linear-gradient(135deg, #fff1f2, #fce7f3)", border: "1.5px solid #f9a8d4", shadow: "0 6px 18px rgba(236,72,153,0.18)", tone: "#be185d" },
            { key: "collocation-roulette", emoji: "🎰", title: "일상 짝꿍 동사 룰렛 100쌍", desc: "명사 + 동사 짝꿍 100쌍을 룰렛으로! ⭕ / ❌ 판정 · ⭐ 100칸 별판", bg: "linear-gradient(135deg, #eef2ff, #e0e7ff)", border: "1.5px solid #a5b4fc", shadow: "0 6px 18px rgba(99,102,241,0.20)", tone: "#3730a3" },
            { key: "pattern-drill", emoji: "🗣️", title: "4단계 자동 입트임 드릴", desc: "480문장 · 시제 확장 · 🎤 말하기 체크 → 발음 다시 공부", bg: "linear-gradient(135deg, #fff1f2, #ffe4e6)", border: "1.5px solid #fda4af", shadow: "0 6px 18px rgba(244,63,94,0.18)", tone: "#9f1239" },
            { key: "phonics-roulette", emoji: "🔤", title: "영어 파닉스 룰렛", desc: "10첫소리 × 6모음소리 = 60단어 · 원어민 MP3 · ⭐ 60칸 도장판", bg: "linear-gradient(135deg, #ecfeff, #cffafe)", border: "1.5px solid #67e8f9", shadow: "0 6px 18px rgba(6,182,212,0.18)", tone: "#155e75" },
            { key: "verb-roulette", emoji: "🔄", title: "영어 동사 활용 룰렛", desc: "10동사 × 6활용 60칸 · 소리 퀴즈 · 따라하기", bg: "linear-gradient(135deg, #f0fdf4, #dcfce7)", border: "1.5px solid #86efac", shadow: "0 6px 18px rgba(22,163,74,0.18)", tone: "#166534" },
          ].map((g) => (
            <Link key={g.key} to={`/game/${g.key}`} data-testid={`hub-${g.key}`} style={{ textDecoration: "none", background: g.bg, border: g.border, borderRadius: "18px", padding: "16px 18px", color: "#1e293b", display: "flex", alignItems: "center", gap: "12px", boxShadow: g.shadow }}>
              <span style={{ fontSize: "26px" }}>{g.emoji}</span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontSize: "11px", fontWeight: 800, color: g.tone, letterSpacing: "0.04em" }}>NEW</span>
                <span style={{ display: "block", fontSize: "15px", fontWeight: 900 }}>{g.title}</span>
                <span style={{ display: "block", fontSize: "11.5px", color: "#475569", marginTop: "2px", wordBreak: "keep-all" }}>{g.desc}</span>
              </span>
            </Link>
          ))}
          {/* 👾 몬스터 단어 막기 — 2026-12-28 정식 탑재 · 허브 맨 위 NEW 카드 */}
          <Link to="/game/word-defense" data-testid="hub-word-defense" style={{ textDecoration: "none", background: "linear-gradient(135deg, #e0f2fe, #ede9fe)", border: "1.5px solid #a5b4fc", borderRadius: "18px", padding: "16px 18px", color: "#1e293b", display: "flex", alignItems: "center", gap: "12px", boxShadow: "0 6px 18px rgba(99,102,241,0.16)" }}>
            <span style={{ fontSize: "26px" }}>👾</span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontSize: "11px", fontWeight: 800, color: "#4f46e5", letterSpacing: "0.04em" }}>NEW</span>
              <span style={{ display: "block", fontSize: "15px", fontWeight: 900 }}>{t("wd.title")}</span>
              <span style={{ display: "block", fontSize: "11.5px", color: "#475569", marginTop: "2px" }}>{t("wd.hubDesc")}</span>
            </span>
          </Link>
          <Link to="/ai-tutor" style={{ textDecoration: "none", background: "linear-gradient(135deg, #0f2f4d, #164e5b)", borderRadius: "18px", padding: "16px 18px", color: "white", display: "flex", alignItems: "center", gap: "12px", boxShadow: "0 6px 18px rgba(15,47,77,0.18)" }}>
            <span style={{ fontSize: "26px" }}>🗣️</span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontSize: "11px", fontWeight: 800, color: "#4ade80", letterSpacing: "0.04em" }}>NEW</span>
              <span style={{ display: "block", fontSize: "15px", fontWeight: 900 }}>{t("aie.tutor.title")}</span>
              <span style={{ display: "block", fontSize: "11.5px", color: "rgba(255,255,255,0.65)", marginTop: "2px" }}>{t("aie.tutor.b1")}</span>
            </span>
          </Link>
          <Link to="/escape" style={{ textDecoration: "none", background: "linear-gradient(135deg, #0d1b30, #123050)", border: "1px solid rgba(255,183,77,0.35)", borderRadius: "18px", padding: "16px 18px", color: "white", display: "flex", alignItems: "center", gap: "12px", boxShadow: "0 6px 18px rgba(13,27,48,0.2)" }}>
            <span style={{ fontSize: "26px" }}>🗝️</span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontSize: "11px", fontWeight: 800, color: "#ffb74d", letterSpacing: "0.04em" }}>NEW</span>
              <span style={{ display: "block", fontSize: "15px", fontWeight: 900 }}>{t("aie.escape.title")}</span>
              <span style={{ display: "block", fontSize: "11.5px", color: "rgba(255,255,255,0.65)", marginTop: "2px", textWrap: "pretty" }}>{t("aie.escape.b1")}</span>
            </span>
          </Link>
          <Link to="/battle" data-testid="hub-battle" style={{ textDecoration: "none", background: "linear-gradient(135deg, #070c1d, #1b2a52)", border: "1px solid rgba(246,222,148,0.45)", borderRadius: "18px", padding: "16px 18px", color: "white", display: "flex", alignItems: "center", gap: "12px", boxShadow: "0 6px 18px rgba(7,12,29,0.35)" }}>
            <span style={{ fontSize: "26px" }}>⚔️</span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontSize: "11px", fontWeight: 800, color: "#f6de94", letterSpacing: "0.04em" }}>NEW</span>
              <span style={{ display: "block", fontSize: "15px", fontWeight: 900 }}>{t("battle.hub.title")}</span>
              <span style={{ display: "block", fontSize: "11.5px", color: "rgba(255,255,255,0.65)", marginTop: "2px" }}>{t("battle.hub.desc")}</span>
            </span>
          </Link>
          <Link to="/wrong-notebook" data-testid="hub-wrong-notebook" style={{ textDecoration: "none", background: "linear-gradient(135deg, #7c2d12, #c2410c)", borderRadius: "18px", padding: "16px 18px", color: "white", display: "flex", alignItems: "center", gap: "12px", boxShadow: "0 6px 18px rgba(124,45,18,0.2)" }}>
            <span style={{ fontSize: "26px" }}>📝</span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontSize: "11px", fontWeight: 800, color: "#fde68a", letterSpacing: "0.04em" }}>NEW</span>
              <span style={{ display: "block", fontSize: "15px", fontWeight: 900 }}>{t("hub.wn.title")}</span>
              <span style={{ display: "block", fontSize: "11.5px", color: "rgba(255,255,255,0.65)", marginTop: "2px" }}>{t("hub.wn.desc")}</span>
            </span>
          </Link>
        </div>

        {/* 학습 통계 요약 */}
        <div style={{
          display: "flex", gap: "12px", marginBottom: "28px", flexWrap: "wrap",
        }}>
          {!user ? (
            <div data-testid="hub-stats-note" style={{ flex: "1 1 100%", background: "#eff6ff", border: "1px solid #bfdbfe", color: "#1d4ed8", borderRadius: "12px", padding: "10px 14px", fontSize: "12px", fontWeight: 700 }}>
              {t("hub.statLogin")}
            </div>
          ) : stats?.isDemo ? (
            <div data-testid="hub-stats-note" style={{ flex: "1 1 100%", background: "#fffbeb", border: "1px solid #fde68a", color: "#92400e", borderRadius: "12px", padding: "10px 14px", fontSize: "12px", fontWeight: 700 }}>
              {t("hub.statDemo")}
            </div>
          ) : null}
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
              <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: 600 }}>{t("hub.statScore")}</div>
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
              <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: 600 }}>{t("hub.statCompleted")}</div>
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
              <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: 600 }}>{t("hub.statTypes")}</div>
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
                  <h2 style={{ fontSize: "20px", fontWeight: 900, color: "#1e293b", margin: 0 }}>{t("hub.freeTitle")}</h2>
                </div>
                <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>{t("hub.freeDesc")}</p>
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
                    {t(cat.labelKey)}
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
                      <h3 style={{ fontWeight: 800, color: "#1e293b", fontSize: "15px", margin: "0 0 4px" }}>{t(`game.${game.id}.name`)}</h3>
                      <p style={{ color: "#94a3b8", fontSize: "12px", margin: 0, lineHeight: 1.5 }}>{t(`game.${game.id}.desc`)}</p>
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
                                {playCount > 0 ? t("hub.playInfo", { count: playCount, best: bestScore.toLocaleString(), acc: avgAcc }) : t("hub.notPlayed")}
                              </span>
                              <span style={{ color: playCount > 0 ? "#22c55e" : "#2563eb", fontSize: "12px", fontWeight: 700, display: "flex", alignItems: "center", gap: "2px" }}>
                                {playCount > 0 ? t("hub.again") : t("hub.start")} <ChevronRight size={12} />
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
              ref={detailRef}
              data-testid="hub-detail"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              style={{ scrollMarginTop: 84 }}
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
                        <span style={{ background: "#eff6ff", color: "#2563eb", borderRadius: "99px", padding: "3px 12px", fontSize: "13px", fontWeight: 700 }}>{t(`game.${selectedGame.id}.name`)}</span>
                      </div>
                      <h2 style={{ fontSize: "clamp(20px, 3vw, 26px)", fontWeight: 900, color: "#1e293b", margin: 0 }}>{t("hub.modeTitle")}</h2>
                      <p style={{ color: "#64748b", fontSize: "14px", margin: "2px 0 0" }}>{t("hub.modeDesc")}</p>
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
                        <span style={{ background: "#dbeafe", color: "#1d4ed8", borderRadius: "99px", padding: "4px 12px", fontSize: "12px", fontWeight: 700 }}>{t("hub.recommended")}</span>
                      </div>
                      <h3 style={{ fontSize: "22px", fontWeight: 900, color: "#1e40af", margin: "0 0 6px" }}>{t("hub.modeStudy")}</h3>
                      <p style={{ color: "#3b82f6", fontSize: "14px", margin: "0 0 20px" }}>{t("hub.modeStudySub")}</p>
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "24px" }}>
                        {[t("hub.modeStudyP1"), t("hub.modeStudyP2"), t("hub.modeStudyP3")].map((text, i) => (
                          <div key={i} style={{ display: "flex", alignItems: "center", gap: "8px", color: "#64748b", fontSize: "13px" }}>
                            <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#3b82f6", flexShrink: 0 }} />
                            {text}
                          </div>
                        ))}
                      </div>
                      <div style={{ display: "flex", gap: "12px" }}>
                        <div style={{ flex: 1, background: "#eff6ff", borderRadius: "12px", padding: "10px", textAlign: "center" }}>
                          <div style={{ fontSize: "11px", color: "#94a3b8", marginBottom: "2px" }}>{t("hub.xpPredict")}</div>
                          <div style={{ fontWeight: 800, color: "#1d4ed8", fontSize: "14px" }}>⭐ +10~15 XP</div>
                        </div>
                        <div style={{ flex: 1, background: "#eff6ff", borderRadius: "12px", padding: "10px", textAlign: "center" }}>
                          <div style={{ fontSize: "11px", color: "#94a3b8", marginBottom: "2px" }}>{t("hub.bonus")}</div>
                          <div style={{ fontWeight: 800, color: "#1d4ed8", fontSize: "14px" }}>{t("hub.hintAvailable")}</div>
                        </div>
                      </div>
                      <div style={{ marginTop: "16px", background: "#2563eb", borderRadius: "14px", padding: "14px", textAlign: "center", color: "white", fontWeight: 800, fontSize: "15px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                        {t("hub.choose")} <ChevronRight size={16} />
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
                        <span style={{ background: "#fee2e2", color: "#dc2626", borderRadius: "99px", padding: "4px 12px", fontSize: "12px", fontWeight: 700 }}>{t("hub.challenge")}</span>
                      </div>
                      <h3 style={{ fontSize: "22px", fontWeight: 900, color: "#dc2626", margin: "0 0 6px" }}>{t("hub.modeExam")}</h3>
                      <p style={{ color: "#ef4444", fontSize: "14px", margin: "0 0 20px" }}>{t("hub.modeExamSub")}</p>
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "24px" }}>
                        {[t("hub.modeExamP1"), t("hub.modeExamP2"), t("hub.modeExamP3")].map((text, i) => (
                          <div key={i} style={{ display: "flex", alignItems: "center", gap: "8px", color: "#64748b", fontSize: "13px" }}>
                            <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#ef4444", flexShrink: 0 }} />
                            {text}
                          </div>
                        ))}
                      </div>
                      <div style={{ display: "flex", gap: "12px" }}>
                        <div style={{ flex: 1, background: "#fef2f2", borderRadius: "12px", padding: "10px", textAlign: "center" }}>
                          <div style={{ fontSize: "11px", color: "#94a3b8", marginBottom: "2px" }}>{t("hub.xpPredict")}</div>
                          <div style={{ fontWeight: 800, color: "#dc2626", fontSize: "14px" }}>⭐ +15~20 XP</div>
                        </div>
                        <div style={{ flex: 1, background: "#fef2f2", borderRadius: "12px", padding: "10px", textAlign: "center" }}>
                          <div style={{ fontSize: "11px", color: "#94a3b8", marginBottom: "2px" }}>{t("hub.bonus")}</div>
                          <div style={{ fontWeight: 800, color: "#dc2626", fontSize: "14px" }}>{t("hub.highScoreBonus")}</div>
                        </div>
                      </div>
                      <div style={{ marginTop: "16px", background: "#ef4444", borderRadius: "14px", padding: "14px", textAlign: "center", color: "white", fontWeight: 800, fontSize: "15px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                        {t("hub.choose")} <ChevronRight size={16} />
                      </div>
                    </motion.button>
                  </div>

                  {/* 팁 배너 */}
                  <div style={{ marginTop: "24px", background: "white", borderRadius: "16px", padding: "16px 20px", border: "1.5px solid #e2e8f0", display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                    <span style={{ fontSize: "20px" }}>💡</span>
                    <span style={{ fontWeight: 700, color: "#1e293b", fontSize: "14px" }}>TIP</span>
                    <span style={{ color: "#64748b", fontSize: "13px" }}>{t("hub.tip1")} <strong style={{ color: "#2563eb" }}>{t("hub.tipBold1")}</strong>{t("hub.tip2")} <strong style={{ color: "#ef4444" }}>{t("hub.tipBold2")}</strong>{t("hub.tip3")}</span>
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
                      <span style={{ color: "#64748b", fontSize: "14px" }}>{t(`game.${selectedGame.id}.name`)}</span>
                      <span style={{ color: "#cbd5e1" }}>|</span>
                      <span style={{ background: selectedMode === 'study' ? "#eff6ff" : "#fef2f2", color: selectedMode === 'study' ? "#2563eb" : "#dc2626", borderRadius: "99px", padding: "3px 12px", fontSize: "13px", fontWeight: 700 }}>
                        {t("hub.selectedMode", { mode: selectedMode === 'study' ? `📚 ${t("hub.modeStudy")}` : `⏱️ ${t("hub.modeExam")}` })}
                      </span>
                    </div>
                  </div>

                  <h2 style={{ fontSize: "clamp(20px, 3vw, 26px)", fontWeight: 900, color: "#1e293b", margin: "0 0 8px" }}>{t("hub.diffTitle")}</h2>
                  <p style={{ color: "#64748b", fontSize: "14px", margin: "0 0 28px" }}>{t("hub.diffDesc")}</p>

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
                        <h3 style={{ fontSize: "22px", fontWeight: 900, color: diff.color, margin: "0 0 6px" }}>{t(diff.nameKey)}</h3>
                        <p style={{ color: "#64748b", fontSize: "13px", margin: "0 0 16px" }}>{t(diff.descKey)}</p>
                        <div style={{ background: diff.bg, borderRadius: "10px", padding: "8px 12px", display: "inline-flex", alignItems: "center", gap: "6px", marginBottom: "16px" }}>
                          <span style={{ fontSize: "14px" }}>⭐</span>
                          <span style={{ fontWeight: 700, color: diff.color, fontSize: "13px" }}>{t("hub.recommendedXp", { xp: diff.xp })}</span>
                        </div>
                        <div style={{ background: diff.color, borderRadius: "12px", padding: "12px", textAlign: "center", color: "white", fontWeight: 800, fontSize: "14px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                          {t("hub.startBtn")} <ChevronRight size={14} />
                        </div>
                      </motion.button>
                    ))}
                  </div>

                  {/* 하단 배너 */}
                  <div style={{ marginTop: "24px", background: "linear-gradient(135deg, #1e293b, #334155)", borderRadius: "16px", padding: "20px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <span style={{ fontSize: "24px" }}>🏆</span>
                      <div>
                        <div style={{ fontWeight: 800, color: "white", fontSize: "14px" }}>{t("hub.bannerTitle")}</div>
                        <div style={{ color: "#94a3b8", fontSize: "12px" }}>{t("hub.bannerDesc")}</div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "16px" }}>
                      {[{ icon: "📈", label: t("hub.b1"), sub: t("hub.b1sub") }, { icon: "💎", label: t("hub.b2"), sub: t("hub.b2sub") }, { icon: "🔥", label: t("hub.b3"), sub: t("hub.b3sub") }].map((item, i) => (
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