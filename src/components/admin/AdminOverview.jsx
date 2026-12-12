import React, { useMemo } from "react";
import { Card } from "@/components/ui/card";
import {
  BarChart, Bar, ComposedChart, Line, XAxis, YAxis,
  ResponsiveContainer, Tooltip, CartesianGrid, Cell,
} from "recharts";
import {
  UserPlus, Activity, Globe, Layers, Clock, Wifi,
  TrendingUp, Calendar, Flame,
} from "lucide-react";

// ─── 이메일 마스킹 ─────────────────────────────────────────────────────────
export function maskEmail(email) {
  if (!email) return "-";
  const [name, domain] = email.split("@");
  if (!domain) return email;
  if (name.length <= 2) return name[0] + "*".repeat(Math.max(1, name.length - 1)) + "@" + domain;
  return name.slice(0, 2) + "*".repeat(name.length - 2) + "@" + domain;
}

// ─── 유틸 ───────────────────────────────────────────────────────────────────
function last7Days() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split("T")[0]);
  }
  return days;
}

function shortDate(iso) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

const LEVEL_BANDS = [
  { label: "초급", test: (lv) => lv >= 1 && lv <= 3, color: "#22c55e" },
  { label: "중급", test: (lv) => lv >= 4 && lv <= 6, color: "#3b82f6" },
  { label: "고급", test: (lv) => lv >= 7 && lv <= 10, color: "#ef4444" },
  { label: "미설정", test: (lv) => !lv || lv < 1, color: "#94a3b8" },
];

const COUNTRY_LABELS = {
  KR: "대한민국", JP: "일본", VN: "베트남", TH: "태국",
  CN: "중국", US: "미국", PH: "필리핀", ID: "인도네시아",
  MN: "몽골", KZ: "카자흐스탄", CA: "캐나다", AU: "호주",
};

function resolveCountry(p) {
  return p.residence_country || p.country || null;
}

// ─── 섹션 카드 ─────────────────────────────────────────────────────────────
function SectionCard({ icon: Icon, title, subtitle, children, className = "" }) {
  return (
    <Card className={`rounded-2xl p-5 ${className}`}>
      <div className="flex items-center gap-2 mb-4">
        {Icon && <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center"><Icon className="w-4 h-4 text-primary" /></div>}
        <div>
          <h3 className="font-bold text-primary text-sm leading-tight">{title}</h3>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {children}
    </Card>
  );
}

// ─── 메인 ───────────────────────────────────────────────────────────────────
export default function AdminOverview({ profiles, learningResults, todayStr }) {
  // 최근 7일 가입 추이
  const signupData = useMemo(() => {
    const days = last7Days();
    return days.map(d => ({
      date: shortDate(d),
      가입자: profiles.filter(p => p.created_date?.startsWith(d)).length,
    }));
  }, [profiles]);

  const totalSignup7 = signupData.reduce((s, d) => s + d.가입자, 0);

  // 최근 7일 학습 활동
  const activityData = useMemo(() => {
    const days = last7Days();
    return days.map(d => {
      const dayResults = learningResults.filter(r => r.played_at?.startsWith(d));
      const users = new Set(dayResults.map(r => r.user_id));
      return {
        date: shortDate(d),
        학습횟수: dayResults.length,
        학습자수: users.size,
      };
    });
  }, [learningResults]);

  const totalActivity7 = activityData.reduce((s, d) => s + d.학습횟수, 0);
  const totalLearners7 = new Set(learningResults.filter(r => {
    const days = last7Days();
    return days.some(d => r.played_at?.startsWith(d));
  }).map(r => r.user_id)).size;

  // 국가별 회원 (상위 5)
  const countryData = useMemo(() => {
    const map = {};
    profiles.forEach(p => {
      const c = resolveCountry(p);
      const key = c ? (COUNTRY_LABELS[c] || c) : "미설정";
      map[key] = (map[key] || 0) + 1;
    });
    const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]);
    const top5 = sorted.slice(0, 5);
    const etcCount = sorted.slice(5).reduce((s, [, n]) => s + n, 0);
    if (etcCount > 0) top5.push(["기타", etcCount]);
    return top5;
  }, [profiles]);

  // 레벨별 회원
  const levelData = useMemo(() => {
    const bands = { 초급: 0, 중급: 0, 고급: 0, 미설정: 0 };
    profiles.forEach(p => {
      const lv = p.level || 0;
      if (lv >= 1 && lv <= 3) bands["초급"]++;
      else if (lv >= 4 && lv <= 6) bands["중급"]++;
      else if (lv >= 7 && lv <= 10) bands["고급"]++;
      else bands["미설정"]++;
    });
    return Object.entries(bands).map(([label, count]) => ({ label, count }));
  }, [profiles]);

  // 오늘 학습 시간대
  const hourData = useMemo(() => {
    const hours = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];
    const map = {};
    hours.forEach(h => (map[h] = 0));
    learningResults.filter(r => r.played_at?.startsWith(todayStr)).forEach(r => {
      const h = new Date(r.played_at).getHours();
      const bucket = hours.find(hh => h >= hh && h < hh + 2) ?? 22;
      map[bucket]++;
    });
    return hours.map(h => ({ hour: `${h}시`, count: map[h] }));
  }, [learningResults, todayStr]);

  const maxHour = hourData.reduce((max, d) => (d.count > max.count ? d : max), { count: 0 });

  // 오늘 학습자 표
  const todayLearners = useMemo(() => {
    const todayResults = learningResults.filter(r => r.played_at?.startsWith(todayStr));
    const byUser = {};
    todayResults.forEach(r => {
      if (!byUser[r.user_id]) {
        byUser[r.user_id] = {
          user_id: r.user_id,
          count: 0,
          scores: [],
          correct: 0,
          total: 0,
          lastPlayed: r.played_at,
          lastGame: r.game_type,
        };
      }
      byUser[r.user_id].count++;
      byUser[r.user_id].scores.push(r.score || 0);
      byUser[r.user_id].correct += r.correct_count || 0;
      byUser[r.user_id].total += r.questions_total || 0;
      if (r.played_at > byUser[r.user_id].lastPlayed) {
        byUser[r.user_id].lastPlayed = r.played_at;
        byUser[r.user_id].lastGame = r.game_type;
      }
    });
    return Object.values(byUser).map(u => {
      const profile = profiles.find(p => p.user_id === u.user_id);
      return {
        ...u,
        name: profile?.display_name || profile?.nickname || "이름없음",
        email: profile?.email,
        avgScore: u.scores.length > 0 ? Math.round(u.scores.reduce((a, b) => a + b, 0) / u.scores.length) : 0,
        avgAccuracy: u.total > 0 ? Math.round((u.correct / u.total) * 100) : 0,
        wrong: u.total - u.correct,
      };
    }).sort((a, b) => b.count - a.count);
  }, [learningResults, profiles, todayStr]);

  const GAME_LABELS = {
    "image-click": "이미지 단어 맞추기", "card-flip": "카드 뒤집기", "typing": "타이핑 연습",
    "spelling": "스펠링 맞추기", "fill-blank": "빈칸 채우기", "sentence-order": "문장 순서 맞추기",
    "pattern": "문장 패턴 바꾸기", "timed-quiz": "시간 제한 퀴즈", "pattern-training": "문장 패턴 훈련",
    "shadowing": "따라 말하기", "pattern-expansion": "문장 늘리기", "vocab-match": "단어 빠르게 맞추기",
    "synonym-hunt": "동의어 찾기", "context-vocab": "문맥에 맞는 단어 찾기", "mock-exam": "모의고사",
  };

  return (
    <div className="space-y-6">
      {/* 차트 2개 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard icon={UserPlus} title="최근 7일 회원 가입 추이" subtitle={`최근 7일 총 가입자 ${totalSignup7}명`}>
          {totalSignup7 === 0 && profiles.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">가입 데이터가 없습니다.</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={signupData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} />
                <Bar dataKey="가입자" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </SectionCard>

        <SectionCard icon={Activity} title="최근 7일 학습 활동" subtitle={`완료 ${totalActivity7}회 · 학습자 ${totalLearners7}명`}>
          {totalActivity7 === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">학습 기록이 없습니다.</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <ComposedChart data={activityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} />
                <Bar dataKey="학습횟수" fill="#22c55e" radius={[6, 6, 0, 0]} maxBarSize={40} />
                <Line type="monotone" dataKey="학습자수" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </SectionCard>
      </div>

      {/* 회원 구성 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard icon={Globe} title="국가별 회원 구성" subtitle="상위 5개 국가">
          {countryData.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">회원 데이터가 없습니다.</p>
          ) : (
            <div className="space-y-2.5">
              {countryData.map(([name, count]) => {
                const max = Math.max(...countryData.map(([, n]) => n));
                return (
                  <div key={name} className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-16 flex-shrink-0 truncate">{name}</span>
                    <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary/70 rounded-full" style={{ width: `${(count / max) * 100}%` }} />
                    </div>
                    <span className="text-xs font-bold text-primary w-8 text-right">{count}</span>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>

        <SectionCard icon={Layers} title="레벨별 회원 구성" subtitle="초급 · 중급 · 고급 · 미설정">
          {profiles.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">회원 데이터가 없습니다.</p>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={levelData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <YAxis dataKey="label" type="category" tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} width={56} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} />
                <Bar dataKey="count" radius={[0, 6, 6, 0]} maxBarSize={28}>
                  {levelData.map((entry, i) => (
                    <Cell key={i} fill={LEVEL_BANDS.find(b => b.label === entry.label)?.color || "#94a3b8"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </SectionCard>
      </div>

      {/* 오늘 학습 시간대 */}
      <SectionCard icon={Clock} title="오늘 학습 시간대" subtitle={maxHour.count > 0 ? `가장 많은 시간대: ${maxHour.hour} (${maxHour.count}회)` : "오늘 학습 기록 없음"}>
        {maxHour.count === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">오늘 학습한 사용자가 없습니다.</p>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={hourData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} />
              <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={32}>
                {hourData.map((entry, i) => (
                  <Cell key={i} fill={entry.hour === maxHour.hour ? "#f59e0b" : "#2563eb"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </SectionCard>

      {/* 현재 접속 중 */}
      <SectionCard icon={Wifi} title="현재 접속 중인 사용자" subtitle="실시간 접속 현황">
        <div className="py-8 text-center">
          <Wifi className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-sm text-muted-foreground">현재 접속 정보를 확인할 수 없습니다.</p>
        </div>
      </SectionCard>

      {/* 오늘 학습자 표 */}
      <SectionCard icon={TrendingUp} title="오늘 학습자" subtitle={`${todayLearners.length}명이 오늘 학습함`}>
        {todayLearners.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">오늘 학습한 사용자가 없습니다.</p>
        ) : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm min-w-[700px]">
              <thead>
                <tr className="text-xs text-muted-foreground border-b">
                  <th className="text-left font-semibold py-2 px-2">닉네임</th>
                  <th className="text-left font-semibold py-2 px-2">이메일</th>
                  <th className="text-right font-semibold py-2 px-2">학습수</th>
                  <th className="text-right font-semibold py-2 px-2">문제수</th>
                  <th className="text-right font-semibold py-2 px-2">정답</th>
                  <th className="text-right font-semibold py-2 px-2">오답</th>
                  <th className="text-right font-semibold py-2 px-2">정답률</th>
                  <th className="text-right font-semibold py-2 px-2">평균점수</th>
                  <th className="text-left font-semibold py-2 px-2">최근 학습</th>
                  <th className="text-left font-semibold py-2 px-2">최근 게임</th>
                </tr>
              </thead>
              <tbody>
                {todayLearners.map((u, i) => (
                  <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="py-2.5 px-2 font-semibold text-primary">{u.name}</td>
                    <td className="py-2.5 px-2 text-xs text-muted-foreground">{maskEmail(u.email)}</td>
                    <td className="py-2.5 px-2 text-right font-bold text-primary">{u.count}</td>
                    <td className="py-2.5 px-2 text-right">{u.total}</td>
                    <td className="py-2.5 px-2 text-right text-green-600 font-semibold">{u.correct}</td>
                    <td className="py-2.5 px-2 text-right text-red-500 font-semibold">{u.wrong}</td>
                    <td className="py-2.5 px-2 text-right">
                      <span className={u.avgAccuracy >= 80 ? "text-green-600" : u.avgAccuracy >= 60 ? "text-amber-600" : "text-red-500"}>
                        {u.avgAccuracy}%
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-bold">{u.avgScore}점</td>
                    <td className="py-2.5 px-2 text-xs text-muted-foreground">{u.lastPlayed?.slice(11, 16) || "-"}</td>
                    <td className="py-2.5 px-2 text-xs text-muted-foreground">{GAME_LABELS[u.lastGame] || u.lastGame || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}