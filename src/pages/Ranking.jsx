import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Trophy, School, Calendar, Gamepad2, Users, Lock, ChevronLeft, ChevronRight, DoorOpen } from "lucide-react";
import { maskName, maskSchool, getSchoolLabel, SAMPLE_DATA, ADULT_TYPES, GAME_LABELS, MEDAL } from "@/lib/rankingUtils";
import { normalizeGameId } from "@/lib/homeworkStatus";
import { ESCAPE_COURSES, formatEscapeClock } from "@/lib/escapeMaze";
import { getRouteQuery } from "@/lib/routeQuery";
import { useI18n } from "@/lib/i18n";

const TABS = [
  { id: "total",  labelKey: "rankb.total",  icon: Trophy    },
  { id: "school", labelKey: "rankb.school", icon: School    },
  { id: "weekly", labelKey: "rankb.weekly", icon: Calendar  },
  { id: "game",   labelKey: "rankb.game",   icon: Gamepad2  },
  { id: "adult",  labelKey: "rankb.adult",  icon: Users     },
  // 🔑 방탈랭킹 — 방탈출 완주 기록 전용 탭 (라벨에 열쇠 이모지가 들어가 이모지를 따로 그리지 않는다)
  { id: "escape", labelKey: "rankb.escape", icon: null      },
];

// 방탈출 코스 id → esc.level.* 번역 키
const COURSE_KEY = { 초등: "elementary", 중등: "middle", 고등: "high", 수능: "suneung" };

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
  // #/ranking?tab=escape&course=중등 처럼 주소에 탭·코스를 미리 정해 둘 수 있다(방탈출 결과 화면의 '방탈랭킹 보기' 링크).
  const [activeTab, setActiveTab]       = useState(() => {
    const tab = getRouteQuery().get("tab");
    return TABS.some(x => x.id === tab) ? tab : "total";
  });
  const [selectedGame, setSelectedGame] = useState("typing");
  const [selectedCourse, setSelectedCourse] = useState(() => {
    const course = getRouteQuery().get("course");
    return ESCAPE_COURSES.some(c => c.id === course) ? course : "중등";
  });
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

  // 🔑 방탈출 완주 기록 — 일반 학습 기록(LearningResult·total_score)과 분리된 별도 엔티티
  const { data: escapeRecords = [] } = useQuery({
    queryKey: ["ranking-escape-records"],
    queryFn: () => base44.entities.EscapeRecord.list("-best_ms", 2000),
    staleTime: 5000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    base44.auth.me().then(user => {
      if (!user) return;
      base44.entities.UserProfile.filter({ user_id: user.id }).then(p => {
        if (p.length > 0) setMyProfile(p[0]);
      });
    }).catch(() => {});
  }, []);

  useEffect(() => { setPage(1); }, [activeTab, selectedGame, selectedCourse]);

  // 관리자 계정 제외 (국적/언어/거주국가와 관계없이 모든 사용자 포함)
  const publicLearners = profiles.filter(p =>
    p.ranking_public !== false && p.primary_role !== "admin"
  );
  const publicIds = new Set(publicLearners.map(p => p.user_id));

  // 전체 랭킹 (모든 사용자 · 점수가 0인 계정은 제외)
  const totalRank = [...publicLearners]
    .filter(p => (p.total_score || 0) > 0)
    .sort((a, b) => (b.total_score || 0) - (a.total_score || 0))
    .slice(0, 100)
    .map(p => ({
      name: getDisplayName(p, t),
      school: getSchoolLabel(p),
      value: t("rankb.points", { n: (p.total_score || 0).toLocaleString() }),
      uid: p.user_id,
      profile: p,
    }));

  // 학교별 — 다른 탭처럼 학교명을 마스킹해 보여 준다(영고중학교 → 영○중학교). 0점 계정은 제외.
  const schoolMap = {};
  publicLearners.filter(p => p.school_name && (p.total_score || 0) > 0).forEach(p => {
    const key = p.school_name;
    if (!schoolMap[key]) schoolMap[key] = { total: 0, count: 0 };
    schoolMap[key].total += p.total_score || 0;
    schoolMap[key].count += 1;
  });
  const schoolRank = Object.entries(schoolMap)
    .map(([school, d]) => ({ name: maskSchool(school), school: null, value: t("rankb.schoolAvg", { avg: Math.round(d.total / d.count).toLocaleString(), n: d.count }) }))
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
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 100)
    .map(([uid, score]) => {
      const p = publicLearners.find(l => l.user_id === uid);
      return { name: getDisplayName(p, t), school: p ? getSchoolLabel(p) : null, value: t("rankb.points", { n: score.toLocaleString() }), uid, profile: p };
    });

  // 일반인
  const adultRank = [...publicLearners]
    .filter(p => ADULT_TYPES.includes(p.school_type) && (p.total_score || 0) > 0)
    .sort((a, b) => (b.total_score || 0) - (a.total_score || 0))
    .slice(0, 100)
    .map(p => ({ name: getDisplayName(p, t), school: p.school_type, value: t("rankb.points", { n: (p.total_score || 0).toLocaleString() }), uid: p.user_id, profile: p }));

  // 🔑 방탈랭킹 — 선택한 코스의 완주 기록을 '최단 탈출 시간이 빠른 순'으로 정렬한다.
  //    (같은 시간이면 점수가 높은 쪽이 앞; 일반 학습 점수와는 완전히 별도)
  const escapeRank = escapeRecords
    .filter(r => r.course === selectedCourse && publicIds.has(r.user_id) && Number(r.best_ms) > 0)
    .sort((a, b) => (Number(a.best_ms) - Number(b.best_ms)) || ((Number(b.best_score) || 0) - (Number(a.best_score) || 0)))
    .slice(0, 100)
    .map(r => {
      const p = publicLearners.find(l => l.user_id === r.user_id);
      return {
        name: getDisplayName(p, t),
        school: p ? getSchoolLabel(p) : null,
        uid: r.user_id,
        profile: p,
        escapeMs: Number(r.best_ms) || 0,
        escapeScore: Number(r.best_score) || 0,
        escapeCount: Number(r.escape_count) || 0,
        value: formatEscapeClock(r.best_ms),
      };
    });

  const realRankMap = { total: totalRank, school: schoolRank, weekly: weeklyRank, game: gameRank, adult: adultRank, escape: escapeRank };
  const realRank = realRankMap[activeTab] || [];
  const isEscapeTab = activeTab === "escape";

  const sampleGameData = SAMPLE_DATA.game[selectedGame] || SAMPLE_DATA.game.typing;
  const sampleRank = activeTab === "game" ? sampleGameData : (SAMPLE_DATA[activeTab] || []);
  // 방탈랭킹은 샘플 기록 대신 '아직 기록 없음' 안내를 보여 준다(가짜 탈출 기록을 만들지 않는다).
  const isSample = !isEscapeTab && realRank.length === 0;
  const fullRank = isSample ? sampleRank : realRank;

  const totalPages = Math.ceil(fullRank.length / PAGE_SIZE);
  const pageRank = fullRank.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const myRankIdx = myProfile
    ? realRank.findIndex(r => r.uid === myProfile.user_id)
    : -1;
  const myRankNum = myRankIdx >= 0 ? myRankIdx + 1 : null;
  // 방탈랭킹처럼 라벨 자체에 이모지(🔑)가 있는 탭은 트로피 아이콘을 따로 그리지 않는다(🏆 🔑 중복 방지).
  const activeTabDef = TABS.find(x => x.id === activeTab) || TABS[0];
  const ActiveTabIcon = activeTabDef.icon || null;

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      {/* 헤더 */}
      <div className="text-center mb-8">
        <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-100 text-amber-700 text-sm font-bold mb-3">
          {ActiveTabIcon ? <ActiveTabIcon className="w-4 h-4" /> : null} {t(activeTabDef.labelKey || "rankb.total")}
        </span>
        <h1 className="text-3xl font-black text-primary">{t("rankb.title")}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{isEscapeTab ? t("rankb.escapeSubtitle") : t("rankb.subtitle")}</p>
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
            data-testid={`ranking-tab-${tab.id}`}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
              activeTab === tab.id ? "bg-primary text-white border-primary shadow-md" : "bg-white border-border text-muted-foreground hover:border-primary/40"
            }`}>
            {tab.icon ? <tab.icon className="w-4 h-4" /> : null}
            {t(tab.labelKey)}
          </button>
        ))}
      </div>

      {/* 🔑 방탈랭킹 코스 필터 + 정렬 안내 */}
      {isEscapeTab && (
        <div className="mb-4 space-y-2">
          <div className="flex flex-wrap gap-2 justify-center">
            {ESCAPE_COURSES.map(c => (
              <button key={c.id} onClick={() => setSelectedCourse(c.id)}
                data-testid={`escape-rank-course-${c.id}`}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                  selectedCourse === c.id ? "bg-secondary text-white border-secondary" : "border-border text-muted-foreground hover:border-secondary/40"
                }`}>
                {t(`esc.level.${COURSE_KEY[c.id] || "middle"}`)}
              </button>
            ))}
          </div>
          <p className="text-center text-[11px] font-semibold text-muted-foreground">{t("rankb.escapeOrder")}</p>
        </div>
      )}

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
      <div className="bg-white rounded-2xl shadow-lg overflow-hidden" data-testid="ranking-list">
        {isEscapeTab && realRank.length === 0 ? (
          <div className="px-5 py-10 text-center" data-testid="escape-rank-empty">
            <div className="text-4xl mb-2">🔑</div>
            <p className="font-bold text-sm text-primary">{t("rankb.escapeEmpty")}</p>
            <p className="text-xs text-muted-foreground mt-1">{t("rankb.escapeEmptyHint")}</p>
            <Link to="/escape" className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90">
              <DoorOpen className="w-4 h-4" /> {t("rankb.escapeGo")}
            </Link>
          </div>
        ) : (
        <div className="divide-y">
          {pageRank.map((item, i) => {
            const globalIdx = (page - 1) * PAGE_SIZE + i;
            const isMe = myProfile && item.uid === myProfile.user_id;
            const prof = item.profile;
            const flag = prof ? getCountryFlag(prof) : null;
            const level = prof?.level || 1;
            const rankColor = globalIdx === 0 ? "text-amber-600" : globalIdx === 1 ? "text-gray-500" : globalIdx === 2 ? "text-orange-500" : "text-primary";
            return (
              <div key={i}
                data-testid={isEscapeTab ? "escape-rank-row" : undefined}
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
                {isEscapeTab ? (
                  <div className="text-right flex-shrink-0" data-testid="escape-rank-stats">
                    <div className={`text-sm font-black tabular-nums ${rankColor}`}>{formatEscapeClock(item.escapeMs)}</div>
                    <div className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                      {t("rankb.points", { n: item.escapeScore.toLocaleString() })} · {t("rankb.escapeCount", { n: item.escapeCount })}
                    </div>
                  </div>
                ) : (
                  <div className={`text-sm font-black flex-shrink-0 ${rankColor}`}>
                    {item.value}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        )}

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
      {!isSample && !isEscapeTab && (
        <p className="text-center text-xs text-muted-foreground mt-4 flex items-center justify-center gap-1">
          <Lock className="w-3 h-3" /> {t("rankb.privacy2")}
        </p>
      )}
      {isEscapeTab && (
        <div className="mt-4 space-y-1 text-center">
          <p className="text-xs text-muted-foreground flex items-center justify-center gap-1">
            <Lock className="w-3 h-3" /> {t("rankb.escapeNote")}
          </p>
          <p className="text-xs text-muted-foreground flex items-center justify-center gap-1">
            <Lock className="w-3 h-3" /> {t("rankb.privacy2")}
          </p>
        </div>
      )}
    </div>
  );
}