import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Trophy, School, Calendar, Gamepad2, Users, Lock, ChevronRight } from "lucide-react";
import { maskName, getSchoolLabel, SAMPLE_DATA, ADULT_TYPES, GAME_LABELS, MEDAL } from "@/lib/rankingUtils";

const TABS = [
  { id: "total",  label: "전국 TOP",    icon: Trophy    },
  { id: "school", label: "학교별",      icon: School    },
  { id: "weekly", label: "주간 학습왕", icon: Calendar  },
  { id: "game",   label: "게임별",      icon: Gamepad2  },
  { id: "adult",  label: "일반인",      icon: Users     },
];

export default function RankingSection() {
  const [activeTab, setActiveTab]       = useState("total");
  const [selectedGame, setSelectedGame] = useState("typing");

  const Q = { staleTime: 120000, refetchOnWindowFocus: false };

  const { data: profiles = [] } = useQuery({
    queryKey: ["ranking-profiles"],
    queryFn: () => base44.entities.UserProfile.filter({ ranking_public: true }),
    ...Q,
  });

  const { data: results = [] } = useQuery({
    queryKey: ["ranking-results"],
    queryFn: () => base44.entities.LearningResult.list("-played_at", 500),
    ...Q,
  });

  const publicLearners = profiles.filter(p => p.ranking_public !== false);
  const publicIds = new Set(publicLearners.map(p => p.user_id));

  // 전국 TOP
  const totalRank = [...publicLearners]
    .sort((a, b) => (b.total_score || 0) - (a.total_score || 0))
    .slice(0, 5)
    .map(p => ({ name: maskName(p), school: getSchoolLabel(p), value: `${(p.total_score || 0).toLocaleString()}점` }));

  // 학교별
  const schoolMap = {};
  publicLearners.filter(p => p.school_name).forEach(p => {
    const key = p.school_name;
    if (!schoolMap[key]) schoolMap[key] = { total: 0, count: 0 };
    schoolMap[key].total += p.total_score || 0;
    schoolMap[key].count += 1;
  });
  const schoolRank = Object.entries(schoolMap)
    .map(([school, d]) => ({ name: school, school: null, value: `평균 ${Math.round(d.total / d.count).toLocaleString()}점 · ${d.count}명 참여` }))
    .sort((a, b) => parseInt(b.value) - parseInt(a.value))
    .slice(0, 5);

  // 주간 학습왕
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weekMap = {};
  results.filter(r => publicIds.has(r.user_id) && r.played_at && new Date(r.played_at) >= weekAgo).forEach(r => {
    weekMap[r.user_id] = (weekMap[r.user_id] || 0) + 1;
  });
  const weeklyRank = Object.entries(weekMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([uid, count]) => {
      const p = publicLearners.find(l => l.user_id === uid);
      return { name: maskName(p || {}), school: p ? getSchoolLabel(p) : null, value: `${count}회` };
    });

  // 게임별
  const gameTopMap = {};
  results.filter(r => publicIds.has(r.user_id) && r.game_type === selectedGame).forEach(r => {
    if (!gameTopMap[r.user_id] || r.score > gameTopMap[r.user_id]) gameTopMap[r.user_id] = r.score || 0;
  });
  const gameRank = Object.entries(gameTopMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([uid, score]) => {
      const p = publicLearners.find(l => l.user_id === uid);
      return { name: maskName(p || {}), school: p ? getSchoolLabel(p) : null, value: `${score.toLocaleString()}점` };
    });

  // 일반인
  const adultRank = [...publicLearners]
    .filter(p => ADULT_TYPES.includes(p.school_type))
    .sort((a, b) => (b.total_score || 0) - (a.total_score || 0))
    .slice(0, 5)
    .map(p => ({ name: maskName(p), school: p.school_type, value: `${(p.total_score || 0).toLocaleString()}점` }));

  const realRankMap = { total: totalRank, school: schoolRank, weekly: weeklyRank, game: gameRank, adult: adultRank };
  const realRank = realRankMap[activeTab] || [];

  const sampleGameData = SAMPLE_DATA.game[selectedGame] || SAMPLE_DATA.game.typing;
  const sampleRank = activeTab === "game" ? sampleGameData : (SAMPLE_DATA[activeTab] || []);
  const isSample = realRank.length === 0;
  const currentRank = isSample ? sampleRank : realRank;

  return (
    <section className="py-16 bg-gradient-to-b from-primary/5 to-background">
      <div className="max-w-4xl mx-auto px-4">

        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-100 text-amber-700 text-sm font-bold mb-3">
            <Trophy className="w-4 h-4" /> 실시간 랭킹
          </span>
          <h2 className="text-3xl font-black text-primary">지금 이 순간의 TOP 학습자</h2>
          <p className="text-muted-foreground mt-2 text-sm">공개 동의한 학습자만 표시됩니다</p>
        </div>

        {/* 탭 */}
        <div className="flex gap-2 justify-center flex-wrap mb-5">
          {TABS.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
                activeTab === tab.id ? "bg-primary text-white border-primary shadow-md" : "bg-white border-border text-muted-foreground hover:border-primary/40"
              }`}>
              <tab.icon className="w-4 h-4" />
              {tab.label}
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
                {label}
              </button>
            ))}
          </div>
        )}

        {/* 랭킹 리스트 */}
        <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
          <div className="divide-y">
            {currentRank.map((item, idx) => (
              <div key={idx} className={`flex items-center gap-4 px-5 py-3.5 ${idx === 0 ? "bg-amber-50" : ""} ${isSample ? "opacity-70" : ""}`}>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-sm flex-shrink-0 ${
                  idx === 0 ? "bg-amber-100 text-amber-600"
                  : idx === 1 ? "bg-gray-100 text-gray-500"
                  : idx === 2 ? "bg-orange-100 text-orange-500"
                  : "bg-muted text-muted-foreground"
                }`}>
                  {idx < 3 ? MEDAL[idx] : idx + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-sm text-primary truncate">{item.name}</div>
                  {item.school && <div className="text-xs text-muted-foreground">{item.school}</div>}
                </div>
                <div className={`text-sm font-black flex-shrink-0 ${
                  idx === 0 ? "text-amber-600" : idx === 1 ? "text-gray-500" : idx === 2 ? "text-orange-500" : "text-primary"
                }`}>
                  {item.value}
                </div>
              </div>
            ))}
          </div>

          {isSample && (
            <div className="px-5 py-3 bg-muted/50 border-t border-border space-y-1">
              <p className="text-xs text-muted-foreground text-center">* 샘플 데이터입니다. 실제 랭킹은 게임 플레이 후 표시됩니다</p>
              <p className="text-xs text-muted-foreground text-center flex items-center justify-center gap-1">
                <Lock className="w-3 h-3" /> 닉네임과 학교명만 공개됩니다. 대시보드에서 설정 가능
              </p>
            </div>
          )}
        </div>

        {/* 전체 랭킹 보기 버튼 */}
        <div className="text-center mt-5">
          <Link to="/ranking"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-white border border-border text-sm font-semibold text-muted-foreground hover:border-primary/50 hover:text-primary transition-all shadow-sm">
            전체 랭킹 보기
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {/* 개인정보 안내 */}
        <p className="text-center text-xs text-muted-foreground mt-3 flex items-center justify-center gap-1">
          <Lock className="w-3 h-3" /> 닉네임과 학교명만 공개됩니다
        </p>
      </div>
    </section>
  );
}