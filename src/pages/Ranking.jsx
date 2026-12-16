import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Trophy, School, Calendar, Gamepad2, Users, Lock, ChevronLeft, ChevronRight, Globe } from "lucide-react";
import { maskName, getSchoolLabel, SAMPLE_DATA, ADULT_TYPES, GAME_LABELS, MEDAL } from "@/lib/rankingUtils";
import { normalizeGameId } from "@/lib/homeworkStatus";
import { useI18n } from "@/lib/i18n";

const TABS = [
  { id: "total",  labelKey: "rankb.total",  icon: Trophy    },
  { id: "school", labelKey: "rankb.school", icon: School    },
  { id: "weekly", labelKey: "rankb.weekly", icon: Calendar  },
  { id: "game",   labelKey: "rankb.game",   icon: Gamepad2  },
  { id: "adult",  labelKey: "rankb.adult",  icon: Users     },
];

const PAGE_SIZE = 20;

// 국가명을 국기 이모지로 변환
const COUNTRY_FLAGS = {
  "korea": "🇰🇷", "south korea": "🇰🇷", "한국": "🇰🇷", "대한민국": "🇰🇷", "korean": "🇰🇷",
  "usa": "🇺🇸", "united states": "🇺🇸", "america": "🇺🇸", "us": "🇺🇸", "미국": "🇺🇸",
  "japan": "🇯🇵", "일본": "🇯🇵", "japanese": "🇯🇵",
  "china": "🇨🇳", "중국": "🇨🇳", "chinese": "🇨🇳",
  "canada": "🇨🇦", "캐나다": "🇨🇦",
  "australia": "🇦🇺", "호주": "🇦🇺",
  "uk": "🇬🇧", "united kingdom": "🇬🇧", "england": "🇬🇧", "영국": "🇬🇧",
  "philippines": "🇵🇭", "필리핀": "🇵🇭",
  "vietnam": "🇻🇳", "베트남": "🇻🇳",
  "thailand": "🇹🇭", "태국": "🇹🇭",
  "indonesia": "🇮🇩", "인도네시아": "🇮🇩",
  "india": "🇮🇳", "인도": "🇮🇳",
  "germany": "🇩🇪", "독일": "🇩🇪",
  "france": "🇫🇷", "프랑스": "🇫🇷",
  "spain": "🇪🇸", "스페인": "🇪🇸",
  "italy": "🇮🇹", "이탈리아": "🇮🇹",
  "russia": "🇷🇺", "러시아": "🇷🇺",
  "brazil": "🇧🇷", "브라질": "🇧🇷",
  "mexico": "🇲🇽", "멕시코": "🇲🇽",
  "taiwan": "🇹🇼", "대만": "🇹🇼",
  "mongolia": "🇲🇳", "몽골": "🇲🇳",
};

function getCountryFlag(profile) {
  const c = (profile.residence_country || profile.country || "").trim().toLowerCase();
  if (!c) return null;
  if (COUNTRY_FLAGS[c]) return COUNTRY_FLAGS[c];
  // 2글자 ISO 코드인 경우 직접 변환
  if (c.length === 2) {
    return c.toUpperCase().replace(/./g, ch => String.fromCodePoint(127397 + ch.charCodeAt(0)));
  }
  return null;
}

function getDisplayName(profile, t) {
  if (!profile) return t ? t("rankb.anonymous") : "?";
  if (profile.nickname) return profile.nickname;
  return maskName(profile);
}

export default function Ranking() {
  const { t, tCategory } = useI18n();
  const [activeTab, setActiveTab]       = useState("total");
  const [selectedGame, setSelectedGame] = useState("typing");
  const [page, setPage]                 = useState(1);
  const [myProfile, setMyProfile]       = useState(null);

  const Q = { staleTime: 120000, refetchOnWindowFocus: false };

  const { data: profiles = [] } = useQuery({
    queryKey: ["ranking-profiles-full"],
    queryFn: () => base44.entities.UserProfile.filter({ ranking_public: true }),
    ...Q,
  });

  const { data: results = [] } = useQuery({
    queryKey: ["ranking-results-full"],
    queryFn: () => base44.entities.LearningResult.list("-played_at", 1000),
    ...Q,
  });

  useEffect(() => {
    base44.auth.me().then(user => {
      if (!user) return;
      base44.entities.UserProfile.filter({ user_id: user.id }).then(p => {
        if (p.length > 0) setMyProfile(p[0]);
      });
    }).catch(() => {});
  }, []);

  useEffect(() => { setPage(1); }, [activeTab, selectedGame]);

  // 관리자 계정 제외 (국적/언어/거주국가와 관계없이 모든 사용자 포함)
  const publicLearners = profiles.filter(p =>
    p.ranking_public !== false && p.primary_role !== "admin"
  );
  const publicIds = new Set(publicLearners.map(p => p.user_id));

  // 전체 랭킹 (모든 사용자)
  const totalRank = [...publicLearners]
    .sort((a, b) => (b.total_score || 0) - (a.total_score || 0))
    .slice(0, 100)
    .map(p => ({
      name: getDisplayName(p, t),
      school: getSchoolLabel(p),
      value: t("rankb.points", { n: (p.total_score || 0).toLocaleString() }),
      uid: p.user_id,
      profile: p,
    }));

  // 학교별
  const schoolMap = {};
  publicLearners.filter(p => p.school_name).forEach(p => {
    const key = p.school_name;
    if (!schoolMap[key]) schoolMap[key] = { total: 0, count: 0 };
    schoolMap[key].total += p.total_score || 0;
    schoolMap[key].count += 1;
  });
  const schoolRank = Object.entries(schoolMap)
    .map(([school, d]) => ({ name: school, school: null, value: t("rankb.schoolAvg", { avg: Math.round(d.total / d.count).toLocaleString(), n: d.count }) }))
    .sort((a, b) => {
      const aAvg = parseInt(a.value.replace(/[^0-9]/g, "")) || 0;
      const bAvg = parseInt(b.value.replace(/[^0-9]/g, "")) || 0;
      return bAvg - aAvg;
    })
    .slice(0, 100);

  // 주간 학습왕
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weekMap = {};
  results.filter(r =>
    publicIds.has(r.user_id) &&
    r.played_at &&
    new Date(r.played_at) >= weekAgo &&
    r.ranking_eligible !== false // 명시적으로 false인 기록만 제외
  ).forEach(r => {
    weekMap[r.user_id] = (weekMap[r.user_id] || 0) + 1;
  });
  const weeklyRank = Object.entries(weekMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 100)
    .map(([uid, count]) => {
      const p = publicLearners.find(l => l.user_id === uid);
      return { name: getDisplayName(p, t), school: p ? getSchoolLabel(p) : null, value: t("rankb.plays", { n: count }), uid, profile: p };
    });

  // 게임별
  const gameTopMap = {};
  results.filter(r =>
    publicIds.has(r.user_id) &&
    normalizeGameId(r.game_type) === selectedGame &&
    r.ranking_eligible !== false // 명시적으로 false인 기록만 제외
  ).forEach(r => {
    if (!gameTopMap[r.user_id] || r.score > gameTopMap[r.user_id]) gameTopMap[r.user_id] = r.score || 0;
  });
  const gameRank = Object.entries(gameTopMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 100)
    .map(([uid, score]) => {
      const p = publicLearners.find(l => l.user_id === uid);
      return { name: getDisplayName(p, t), school: p ? getSchoolLabel(p) : null, value: t("rankb.points", { n: score.toLocaleString() }), uid, profile: p };
    });

  // 일반인
  const adultRank = [...publicLearners]
    .filter(p => ADULT_TYPES.includes(p.school_type))
    .sort((a, b) => (b.total_score || 0) - (a.total_score || 0))
    .slice(0, 100)
    .map(p => ({ name: getDisplayName(p, t), school: p.school_type, value: t("rankb.points", { n: (p.total_score || 0).toLocaleString() }), uid: p.user_id, profile: p }));

  const realRankMap = { total: totalRank, school: schoolRank, weekly: weeklyRank, game: gameRank, adult: adultRank };
  const realRank = realRankMap[activeTab] || [];

  const sampleGameData = SAMPLE_DATA.game[selectedGame] || SAMPLE_DATA.game.typing;
  const sampleRank = activeTab === "game" ? sampleGameData : (SAMPLE_DATA[activeTab] || []);
  const isSample = realRank.length === 0;
  const fullRank = isSample ? sampleRank : realRank;

  const totalPages = Math.ceil(fullRank.length / PAGE_SIZE);
  const pageRank = fullRank.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const myRankIdx = myProfile
    ? realRank.findIndex(r => r.uid === myProfile.user_id)
    : -1;
  const myRankNum = myRankIdx >= 0 ? myRankIdx + 1 : null;

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      {/* 헤더 */}
      <div className="text-center mb-8">
        <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-100 text-amber-700 text-sm font-bold mb-3">
          <Trophy className="w-4 h-4" /> {t("rankb.total")}
        </span>
        <h1 className="text-3xl font-black text-primary">{t("rankb.title")}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{t("rankb.subtitle")}</p>
      </div>

      {/* 내 순위 배너 */}
      {myProfile && myRankNum && !isSample && (
        <div className="mb-6 p-4 rounded-2xl bg-primary text-white flex items-center gap-4 shadow-lg">
          <Trophy className="w-6 h-6 text-amber-300 flex-shrink-0" />
          <div className="flex-1">
            <div className="font-bold text-sm">{getDisplayName(myProfile, t)}</div>
            <div className="text-xs opacity-80">{getSchoolLabel(myProfile)}</div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-black text-amber-300">{t("rankb.myRank", { n: myRankNum })}</div>
            <div className="text-xs opacity-80">{t("rankb.myRankLabel")}</div>
          </div>
        </div>
      )}

      {/* 탭 */}
      <div className="flex gap-2 justify-center flex-wrap mb-5">
        {TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
              activeTab === tab.id ? "bg-primary text-white border-primary shadow-md" : "bg-white border-border text-muted-foreground hover:border-primary/40"
            }`}>
            <tab.icon className="w-4 h-4" />
            {t(tab.labelKey)}
          </button>
        ))}
      </div>

      {/* 게임 세부 선택 */}
      {activeTab === "game" && (
        <div className="flex flex-wrap gap-2 justify-center mb-4">
          {Object.entries(GAME_LABELS).map(([key, label]) => (
            <button key={key} onClick={() => setSelectedGame(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                selectedGame === key ? "bg-secondary text-white border-secondary" : "border-border text-muted-foreground hover:border-secondary/40"
              }`}>
              {t(`game.${key.replace(/-/g, "_")}.name`) || label}
            </button>
          ))}
        </div>
      )}

      {/* 랭킹 리스트 */}
      <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
        <div className="divide-y">
          {pageRank.map((item, i) => {
            const globalIdx = (page - 1) * PAGE_SIZE + i;
            const isMe = myProfile && item.uid === myProfile.user_id;
            const prof = item.profile;
            const flag = prof ? getCountryFlag(prof) : null;
            const level = prof?.level || 1;
            return (
              <div key={i}
                className={`flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 ${globalIdx === 0 ? "bg-amber-50" : ""} ${isSample ? "opacity-70" : ""} ${isMe ? "bg-primary/5 ring-1 ring-inset ring-primary/20" : ""}`}>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-sm flex-shrink-0 ${
                  globalIdx === 0 ? "bg-amber-100 text-amber-600"
                  : globalIdx === 1 ? "bg-gray-100 text-gray-500"
                  : globalIdx === 2 ? "bg-orange-100 text-orange-500"
                  : "bg-muted text-muted-foreground"
                }`}>
                  {globalIdx < 3 ? MEDAL[globalIdx] : globalIdx + 1}
                </div>
                {/* 프로필 아바타 */}
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-sm flex-shrink-0">
                  {(item.name || "?").charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-primary truncate">{item.name}</span>
                    {isMe && <span className="text-xs font-semibold text-secondary">{t("rankb.me")}</span>}
                    {flag && <span className="text-base leading-none">{flag}</span>}
                    <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">Lv.{level}</span>
                  </div>
                  {item.school && <div className="text-xs text-muted-foreground">{item.school}</div>}
                </div>
                <div className={`text-sm font-black flex-shrink-0 ${
                  globalIdx === 0 ? "text-amber-600" : globalIdx === 1 ? "text-gray-500" : globalIdx === 2 ? "text-orange-500" : "text-primary"
                }`}>
                  {item.value}
                </div>
              </div>
            );
          })}
        </div>

        {isSample && (
          <div className="px-5 py-3 bg-muted/50 border-t border-border space-y-1">
            <p className="text-xs text-muted-foreground text-center">{t("rankb.sample")}</p>
            <p className="text-xs text-muted-foreground text-center flex items-center justify-center gap-1">
              <Lock className="w-3 h-3" /> {t("rankb.privacy1")}
            </p>
          </div>
        )}
      </div>

      {/* 페이지네이션 */}
      {!isSample && totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-5">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="p-2 rounded-xl border border-border hover:bg-muted disabled:opacity-40 transition-colors">
            <ChevronLeft className="w-4 h-4" />
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
            <button key={p} onClick={() => setPage(p)}
              className={`w-9 h-9 rounded-xl text-sm font-bold border transition-all ${
                page === p ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:bg-muted"
              }`}>
              {p}
            </button>
          ))}
          <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            className="p-2 rounded-xl border border-border hover:bg-muted disabled:opacity-40 transition-colors">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 개인정보 안내 */}
      {!isSample && (
        <p className="text-center text-xs text-muted-foreground mt-4 flex items-center justify-center gap-1">
          <Lock className="w-3 h-3" /> {t("rankb.privacy2")}
        </p>
      )}
    </div>
  );
}