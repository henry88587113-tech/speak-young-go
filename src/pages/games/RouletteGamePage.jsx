import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";

/**
 * 🎰 일상 짝꿍 동사 룰렛 100쌍 (#/game/collocation-roulette)
 * 🗣️ 4단계 자동 입트임 드릴 (#/game/pattern-drill)
 * 🔤 영어 파닉스 룰렛 (#/game/phonics-roulette)
 * 🔄 영어 동사 활용 룰렛 (#/game/verb-roulette)
 * 🎬 영화·미드 말투 변신 (#/game/drama-tone · public/games/drama-tone.html · 10상황 × 4말투 = 40문장 · en-US)
 *
 * 2026-12-31 정식 탑재 (성헌님 확정 지시):
 *  · public/games/*.html 단일 완결 HTML(외부 요청 0 · ₩0 · 원어민 MP3 내장)을 같은 출처 iframe 으로 전체 화면 재생
 *  · collocation-roulette.html → localStorage collocation100.yg.v1 · 기본 언어 en
 *  · pattern-drill.html → 기본 English · 🎤 말하기 체크(무료 브라우저 음성 인식 · 발음 다시 공부 patternDrill.pronWeak.v1)
 *  · phonics-roulette.html → ?lang=en (10 첫소리 × 6 모음소리 = 60단어 · 기본 en)
 *  · verb-roulette.html → ?lang=en (English 동사 활용 룰렛 v2 · 60칸)
 */
const GAME_CFG = {
  "collocation-roulette": {
    file: "games/collocation-roulette.html",
    query: "",
    emoji: "🎰",
    title: "일상 짝꿍 동사 룰렛 100쌍",
    sub: "Everyday Collocation Roulette · 100 pairs",
  },
  "pattern-drill": {
    file: "games/pattern-drill.html",
    query: "",
    emoji: "🗣️",
    title: "4단계 자동 입트임 드릴",
    sub: "4-Step Automatic Speaking Drill · mic check",
  },
  "phonics-roulette": {
    file: "games/phonics-roulette.html",
    query: "?lang=en",
    emoji: "🔤",
    title: "영어 파닉스 룰렛",
    sub: "Phonics Sound Wheel · 60 words",
  },
  "verb-roulette": {
    file: "games/verb-roulette.html",
    query: "?lang=en",
    emoji: "🔄",
    title: "영어 동사 활용 룰렛",
    sub: "English Verb Conjugation Roulette · 60 cells",
  },
  "drama-tone": {
    file: "games/drama-tone.html",
    query: "",
    emoji: "🎬",
    title: "영화·미드 말투 변신",
    sub: "Movie & Drama Tone Switch · 40 lines",
  },
};

const CSS = `
.rl-root{position:fixed; inset:0; z-index:70; display:flex; flex-direction:column; background:#f8fbff; overflow:hidden;
  font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif}
.rl-topbar{display:flex; align-items:center; gap:6px; padding:5px 8px; min-height:46px; flex:none;
  background:linear-gradient(180deg,#2563eb,#1d4ed8); color:#fff; box-shadow:0 2px 8px rgba(29,78,216,.35)}
.rl-btn{width:38px; height:36px; border-radius:12px; background:rgba(255,255,255,.16); border:1.5px solid rgba(255,255,255,.38); color:#fff;
  font-size:18px; font-weight:800; display:flex; align-items:center; justify-content:center; text-decoration:none; cursor:pointer; padding:0; flex:none}
.rl-btn:active{transform:translateY(1px)}
.rl-title{flex:1; min-width:0; font-weight:900; font-size:15px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; padding:0 4px}
.rl-title small{font-weight:700; font-size:11px; color:#cfe0ff; margin-left:4px}
@media (max-width:420px){ .rl-title small{display:none} }
.rl-frame{flex:1; width:100%; border:0; display:block; background:#f8fbff; min-height:0}
`;

export default function RouletteGamePage({ game = "collocation-roulette" }) {
  const cfg = GAME_CFG[game] || GAME_CFG["collocation-roulette"];
  const { t } = useI18n();

  const src = useMemo(() => {
    let base = cfg.file;
    try {
      base = new URL(cfg.file, document.baseURI).href;
    } catch (e) { /* 무시 */ }
    return base + (cfg.query || "");
  }, [cfg.file, cfg.query]);

  return (
    <div className="rl-root" data-testid="rl-root" data-game={game} dir="ltr">
      <style>{CSS}</style>
      <header className="rl-topbar">
        <Link to="/games" className="rl-btn" aria-label={t("lg.homeAria") || "Back to games"} data-testid="rl-home-link">🏠</Link>
        <div className="rl-title">
          {cfg.emoji} {cfg.title} <small>{cfg.sub}</small>
        </div>
        <Link to="/rewards" className="rl-btn" aria-label={t("lg.rewardsAria") || "Rewards"} title="Rewards" data-testid="rl-rewards-link">🏆</Link>
      </header>
      <iframe
        className="rl-frame"
        src={src}
        title={cfg.title}
        data-testid="rl-frame"
        allow="autoplay; microphone; fullscreen"
      />
    </div>
  );
}
