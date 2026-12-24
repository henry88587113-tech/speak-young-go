import React from "react";
import { useOutletContext, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Star, Target, Gamepad2, BookOpen, FileText, Volume2, Trophy, TrendingUp, Calendar, Bell } from "lucide-react";
import { motion } from "framer-motion";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import { DAILY_SENTENCES } from "../lib/gameData";
import { useI18n } from "@/lib/i18n";
import { applyVoiceToUtterance } from "@/lib/ttsVoice";
import { useHomeworkAlerts } from "@/hooks/useHomeworkAlerts";
import ShareButton from "@/components/ShareButton";
import { gameLabel } from "@/lib/homeworkStatus";
import UnifiedHistoryTab from "@/components/mypage/UnifiedHistoryTab";
import YoungGoUnifiedStudyCard from "@/components/mypage/YoungGoUnifiedStudyCard";

const LEVEL_NAMES = { 1: "Starter", 2: "Beginner", 3: "Elementary", 4: "Pre-Intermediate", 5: "Intermediate", 6: "Upper-Intermediate", 7: "Advanced", 8: "Expert", 9: "Master", 10: "Champion" };
const GOAL_KEYS = { toeic: "goal.toeic", csat: "goal.csat", conversation: "goal.conversation", elementary: "goal.elementary", middle_high: "goal.middle_high" };

export default function LearnerDashboard() {
  const { user } = useOutletContext();
  const { t } = useI18n();
  // 마이페이지 탭 — 기존 내 학습 기록 / 4개 사이트 공용 📊 통합 학습 관리
  const [tab, setTab] = React.useState("overview");

  // UserProfile 데이터
  const { data: profile } = useQuery({
    queryKey: ["my-profile", user?.id],
    queryFn: async () => {
      const profiles = await base44.entities.UserProfile.filter({ user_id: user?.id });
      return profiles[0] || null;
    },
    enabled: !!user?.id,
  });

  // 학습 결과 데이터
  const { data: learningResults = [], isLoading: learningResultsLoading } = useQuery({
    queryKey: ["my-learning-results", user?.id],
    queryFn: () => base44.entities.LearningResult.filter({ user_id: user?.id }, "-completed_date", 50),
    enabled: !!user?.id,
  });

  // 일기 데이터
  const { data: diaries = [] } = useQuery({
    queryKey: ["my-diaries", user?.id],
    queryFn: () => base44.entities.Diary.filter({ user_id: user?.id }, "-created_date", 7),
    enabled: !!user?.id,
  });

  // 숙제 데이터 — 진행 중 숙제 전체(게임 숙제는 게임 이력으로 자동 판정)
  const { data: homeworks = [] } = useQuery({
    queryKey: ["my-homeworks", user?.id],
    queryFn: () => base44.entities.Homework.list("-created_date", 200),
    enabled: !!user?.id,
  });
  const { alerts: pendingAlerts = [] } = useHomeworkAlerts(user);

  // 숙제 완료 데이터
  const { data: homeworkCompletions = [] } = useQuery({
    queryKey: ["my-homework-completions", user?.id],
    queryFn: () => base44.entities.HomeworkCompletion.filter({ learner_id: user?.id }, "-completed_at", 10),
    enabled: !!user?.id,
  });

  // 기존 영고 학습 기록(LearningResult)을 통합 기록으로 한 번 가져오기 — 중복 id 는 건너뜀
  const unifiedSeed = React.useMemo(
    () =>
      (learningResults || []).map((r) => ({
        id: `younggo:${r.id}`,
        site: "younggo",
        game: r.game_type || "game",
        at: r.completed_date || r.played_at || r.created_date,
        // 옛 기록의 이상값(3시간 초과)은 1분으로 보정해 그래프가 망가지지 않게 한다.
        minutes: (() => {
          const sec = Number(r.time_spent_seconds) || 0;
          return sec > 0 && sec <= 10800 ? Math.max(1, Math.round(sec / 60)) : 1;
        })(),
        score: r.score || 0,
        total: r.questions_total || 0,
        accuracy: r.questions_total
          ? Math.round(((r.questions_correct || 0) / r.questions_total) * 100)
          : r.accuracy || 0,
      })),
    [learningResults]
  );

  const todaySentence = DAILY_SENTENCES[new Date().getDate() % DAILY_SENTENCES.length];

  const speakSentence = () => {
    const utterance = new SpeechSynthesisUtterance(todaySentence);
    utterance.lang = "en-US";
    utterance.rate = 0.85;
    applyVoiceToUtterance(utterance, "en-US"); // 2026-12-24 — 한국어 보이스로 영어를 읽지 않게
    speechSynthesis.speak(utterance);
  };

  // 주간 학습 데이터 계산
  const weeklyData = React.useMemo(() => {
    const days = [t("day.mon"), t("day.tue"), t("day.wed"), t("day.thu"), t("day.fri"), t("day.sat"), t("day.sun")];
    const today = new Date();
    const data = Array(7).fill(0).map((_, i) => {
      const date = new Date(today);
      date.setDate(date.getDate() - (6 - i));
      return { day: days[i], minutes: 0, date: date.toISOString().split("T")[0] };
    });

    learningResults.forEach(result => {
      const resultDate = result.completed_date?.split("T")[0];
      const dayIndex = data.findIndex(d => d.date === resultDate);
      if (dayIndex >= 0) {
        data[dayIndex].minutes = (data[dayIndex].minutes || 0) + (result.time_spent_seconds || 0) / 60;
      }
    });

    return data.map(d => ({ day: d.day, minutes: Math.round(d.minutes) }));
  }, [learningResults]);

  // 영역별 정확도 계산
  const accuracies = React.useMemo(() => {
    const calcAccuracy = (gameType) => {
      const results = learningResults.filter(r => r.game_type === gameType);
      if (results.length === 0) return 0;
      const totalCorrect = results.reduce((s, r) => s + (r.questions_correct || 0), 0);
      const totalQuestions = results.reduce((s, r) => s + (r.questions_total || 0), 0);
      return totalQuestions > 0 ? Math.max(0, Math.min(100, Math.round((totalCorrect / totalQuestions) * 100))) : 0;
    };

    return [
      { label: t("acc.word"), value: profile?.accuracy_word || calcAccuracy("image_click"), color: "bg-blue-400" },
      { label: t("acc.sentence"), value: profile?.accuracy_sentence || calcAccuracy("sentence_order"), color: "bg-green-400" },
      { label: t("acc.pattern"), value: profile?.accuracy_pattern || calcAccuracy("pattern"), color: "bg-purple-400" },
      { label: t("acc.shadowing"), value: profile?.accuracy_shadowing || calcAccuracy("shadowing"), color: "bg-orange-400" },
      { label: t("acc.diary"), value: profile?.accuracy_diary || (diaries.length > 0 ? Math.round(diaries.reduce((s, d) => s + (d.ai_score || 0), 0) / diaries.length) : 0), color: "bg-pink-400" },
    ];
  }, [learningResults, profile, diaries]);

  // 핵심 지표 계산
  const stats = React.useMemo(() => {
    const totalScore = profile?.total_score || learningResults.reduce((s, r) => s + (r.score || 0), 0);
    const gamesCompleted = profile?.games_completed || learningResults.length;
    
    let totalCorrect = 0;
    let totalQuestions = 0;
    learningResults.forEach(r => {
      totalCorrect += (r.questions_correct || 0);
      totalQuestions += (r.questions_total || 0);
    });
    const overallAccuracy = totalQuestions > 0 ? Math.max(0, Math.min(100, Math.round((totalCorrect / totalQuestions) * 100))) : 0;

    return {
      totalScore,
      overallAccuracy: profile?.accuracy_word ? Math.max(0, Math.min(100, Math.round((profile.accuracy_word + profile.accuracy_sentence + profile.accuracy_pattern + profile.accuracy_shadowing) / 4))) : overallAccuracy,
      gamesCompleted,
      diaryCount: diaries.length,
    };
  }, [profile, learningResults, diaries]);

  // 미완료 숙제 확인
  const pendingHomeworkCount = pendingAlerts.length;
  const activeHomeworks = homeworks.filter(
    (hw) => hw.is_deleted !== true && (!hw.status || hw.status === "active") && hw.is_active !== false
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

      {/* 헤더 */}
      <div className="flex flex-wrap items-center gap-4 mb-8">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-black text-2xl shadow-lg">
          {(user?.full_name || "U")[0]}
        </div>
        <div>
          <h1 className="text-2xl font-black text-primary">{t("dash.greeting", { name: user?.full_name || t("dash.learner") })}</h1>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <span className="px-3 py-1 rounded-full bg-secondary/10 text-secondary text-sm font-bold">
              Lv.{profile?.level || user?.level || 1} {LEVEL_NAMES[profile?.level || user?.level || 1]}
            </span>
            {profile?.learning_goal && (
              <span className="px-3 py-1 rounded-full bg-accent/10 text-accent text-sm font-bold">
                🎯 {GOAL_KEYS[profile.learning_goal] ? t(GOAL_KEYS[profile.learning_goal]) : profile.learning_goal}
              </span>
            )}
            <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-bold">
              {t("dash.streak", { n: profile?.streak_days || user?.streak_days || 0 })}
            </span>
          </div>
        </div>
        {/* 공유하기 — 친구에게 영고를 알려 주는 버튼 (모바일 공유 시트 · PC 링크 복사) */}
        <ShareButton
          text={t("share.mypageText")}
          className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-white px-4 py-2 text-sm font-bold text-primary shadow-sm transition-colors hover:border-primary/50 hover:bg-primary/5"
        />
      </div>

      {/* 마이페이지 탭 — 내 학습 기록 / 📊 통합 학습 관리 */}
      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="마이페이지 탭">
        {[
          { key: "overview", label: "📋 내 학습 기록" },
          { key: "unified", label: "📊 통합 학습 관리" },
        ].map((item) => {
          const on = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(item.key)}
              className={`rounded-full border px-4 py-2 text-sm font-bold transition ${
                on
                  ? "border-primary bg-primary text-white shadow-sm"
                  : "border-border bg-white text-muted-foreground hover:border-primary/40 hover:text-primary"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === "unified" ? (
        <UnifiedHistoryTab
          email={user?.email || ""}
          seed={unifiedSeed}
          seedKey={`${unifiedSeed.length}:${learningResults[0]?.id || ""}`}
        />
      ) : (
        <>
      {/* 📚 내 공부 이력 — 영고 × 영고학원 3D 통합 공부 카드 (게임 기록 + 3D 동사·방탈출 + 문장 만들기 진입) */}
      <div className="mb-6">
        <YoungGoUnifiedStudyCard results={learningResults} profile={profile} loading={learningResultsLoading} />
      </div>

      {/* 밀린 숙제 — 알림 벨과 같은 판정, 누르면 바로 그 게임으로 */}
      {pendingAlerts.length > 0 && (
        <Card className="mb-6 p-5 rounded-2xl border-2 border-accent/40 bg-accent/5">
          <div className="flex items-center gap-2 mb-3">
            <Bell className="w-5 h-5 text-accent" />
            <h3 className="font-bold text-primary">
              {t("hw.dash.title")}{" "}
              <span className="ml-1 px-2 py-0.5 bg-accent text-white text-xs rounded-full">{pendingHomeworkCount}</span>
            </h3>
          </div>
          <div className="space-y-2">
            {pendingAlerts.slice(0, 4).map((a) => (
              <div key={a.id} className="flex items-center gap-3 p-3 bg-white rounded-xl border border-border/60">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-primary truncate">{a.title}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {a.games.length ? a.games.map((g) => gameLabel(g)).join(" · ") : t("hw.bell.generic")}
                    {" · "}
                    {a.dueDate ? t("hw.dueAt", { date: String(a.dueDate).slice(0, 10) }) : t("hw.noDue")}
                  </div>
                </div>
                {a.overdue && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-600 flex-shrink-0">
                    {t("hw.bell.overdue")}
                  </span>
                )}
                <Button asChild size="sm" className="rounded-xl bg-accent hover:bg-accent/90 text-white text-xs flex-shrink-0">
                  <Link to={a.path || "/games"}>{t("hw.dash.go")}</Link>
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 오늘의 표현 */}
      <Card className="mb-6 p-5 rounded-2xl bg-gradient-to-r from-primary to-[#0d2240] text-white shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1">
            <p className="text-xs text-white/60 mb-1">{t("dash.today")}</p>
            <p className="text-lg font-bold leading-snug">{todaySentence}</p>
          </div>
          <button onClick={speakSentence} className="flex-shrink-0 p-3 rounded-xl bg-white/10 hover:bg-white/20 transition-colors">
            <Volume2 className="w-5 h-5" />
          </button>
        </div>
      </Card>

      {/* 핵심 통계 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          { icon: Star,     label: t("dash.statScore"),    value: stats.totalScore.toLocaleString(), color: "text-yellow-500", bg: "bg-yellow-50" },
          { icon: Target,   label: t("dash.statAcc"),  value: `${stats.overallAccuracy}%`,       color: "text-secondary",  bg: "bg-green-50"  },
          { icon: Gamepad2, label: t("dash.statGames"),  value: stats.gamesCompleted,              color: "text-blue-500",   bg: "bg-blue-50"   },
          { icon: BookOpen, label: t("dash.statDiary"), value: t("dash.diaryCount", { n: stats.diaryCount }), color: "text-purple-500", bg: "bg-purple-50" },
        ].map((stat, i) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
            <Card className="p-5 rounded-2xl hover:shadow-md transition-shadow">
              <div className={`w-10 h-10 rounded-xl ${stat.bg} flex items-center justify-center mb-3`}>
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
              </div>
              <div className="text-2xl font-black text-primary">{stat.value}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{stat.label}</div>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* 토익 예상점수 */}
        <Card className="p-6 rounded-2xl">
          <div className="flex items-center gap-2 mb-4">
            <Trophy className="w-5 h-5 text-yellow-500" />
            <h3 className="font-bold text-primary">{t("dash.toeicTitle")}</h3>
          </div>
          <div className="flex items-center gap-6 mb-4">
            <div className="text-center">
              <div className="text-5xl font-black text-secondary">{profile?.toeic_estimated || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">{t("dash.toeicTotal")}</p>
            </div>
            <div className="flex-1 space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-muted-foreground">{t("dash.lc")}</span>
                  <span className="font-bold text-primary">{profile?.toeic_lc || 0}</span>
                </div>
                <Progress value={((profile?.toeic_lc || 0) / 495) * 100} className="h-2" />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-muted-foreground">{t("dash.rc")}</span>
                  <span className="font-bold text-primary">{profile?.toeic_rc || 0}</span>
                </div>
                <Progress value={((profile?.toeic_rc || 0) / 495) * 100} className="h-2" />
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground text-center bg-muted rounded-xl p-2">{t("dash.toeicTip")}</p>
        </Card>

        {/* 주간 학습 패턴 */}
        <Card className="p-6 rounded-2xl">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-secondary" />
            <h3 className="font-bold text-primary">{t("dash.weekly")}</h3>
          </div>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={weeklyData}>
              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
              <YAxis hide />
              <Tooltip formatter={(v) => [t("dash.minutes", { v }), t("dash.studyTime")]} />
              <Bar dataKey="minutes" fill="hsl(160, 100%, 39%)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* 영역별 정확도 */}
      <Card className="p-6 rounded-2xl mb-6">
        <h3 className="font-bold text-primary mb-5">{t("dash.accTitle")}</h3>
        <div className="space-y-4">
          {accuracies.map(acc => (
            <div key={acc.label} className="flex items-center gap-4">
              <span className="text-sm font-semibold w-16 text-foreground/70 flex-shrink-0">{acc.label}</span>
              <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                <div className={`h-full ${acc.color} rounded-full transition-all duration-700`} style={{ width: `${acc.value}%` }} />
              </div>
              <span className="text-sm font-black text-primary w-10 text-right flex-shrink-0">{acc.value}%</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* 진행 중 숙제 */}
        {activeHomeworks.length > 0 && (
          <Card className="p-6 rounded-2xl">
            <div className="flex items-center gap-2 mb-4">
              <Calendar className="w-5 h-5 text-accent" />
              <h3 className="font-bold text-primary">{t("dash.hwTitle")} {pendingHomeworkCount > 0 && <span className="ml-1 px-2 py-0.5 bg-red-500 text-white text-xs rounded-full">{pendingHomeworkCount}</span>}</h3>
            </div>
            <div className="space-y-2">
              {activeHomeworks.slice(0, 3).map(hw => (
                <div key={hw.id} className="flex items-center gap-3 p-3 bg-muted rounded-xl">
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-primary">{hw.title}</div>
                    <div className="text-xs text-muted-foreground">{hw.due_date ? t("dash.due", { d: hw.due_date }) : t("dash.noDue")}</div>
                  </div>
                  <span className="text-xs px-2 py-1 rounded-full bg-green-100 text-green-600 font-semibold">{t("dash.inProgress")}</span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* 최근 숙제 완료 */}
        {homeworkCompletions && homeworkCompletions.length > 0 && (
          <Card className="p-6 rounded-2xl">
            <h3 className="font-bold text-primary mb-4">{t("dash.doneTitle")}</h3>
            <div className="space-y-2">
              {homeworkCompletions.slice(0, 3).map(c => (
                <div key={c.id} className="flex items-center gap-3 p-3 bg-muted rounded-xl">
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-primary">{t("dash.hwN", { n: c.homework_id?.slice(-4) || "N/A" })}</div>
                    <div className="text-xs text-muted-foreground">{c.completed_at?.slice(0, 10)} · {c.status === "late" ? t("dash.late") : t("dash.completed")}</div>
                  </div>
                  {c.score && <span className="text-sm font-bold text-primary">{t("dash.pts", { n: c.score })}</span>}
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      {/* 최근 일기 */}
      {diaries.length > 0 && (
        <Card className="p-6 rounded-2xl mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-primary">{t("dash.diaryTitle")}</h3>
            <Link to="/diary" className="text-sm text-secondary hover:underline font-semibold">{t("dash.viewAll")}</Link>
          </div>
          <div className="space-y-3">
            {diaries.slice(0, 3).map(d => (
              <div key={d.id} className="flex items-center gap-4 p-3 bg-muted rounded-xl">
                <div className="text-center w-10 flex-shrink-0">
                  <div className="text-lg font-black text-secondary">{d.ai_score || 0}</div>
                  <div className="text-xs text-muted-foreground">{t("dash.ptsShort")}</div>
                </div>
                <p className="text-sm text-foreground/80 line-clamp-2 flex-1">{d.content}</p>
                <span className="text-xs text-muted-foreground flex-shrink-0">{d.date}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 퀵 액션 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Button asChild size="lg" className="rounded-2xl py-6 bg-secondary hover:bg-secondary/90 text-white text-base font-bold shadow-lg">
          <Link to="/games"><Gamepad2 className="w-5 h-5 mr-2" /> {t("dash.startGame")}</Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="rounded-2xl py-6 text-base font-bold border-2">
          <Link to="/diary"><BookOpen className="w-5 h-5 mr-2" /> {t("dash.writeDiary")}</Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="rounded-2xl py-6 text-base font-bold border-2">
          <Link to="/report"><FileText className="w-5 h-5 mr-2" /> {t("dash.viewReport")}</Link>
        </Button>
      </div>
        </>
      )}
    </div>
  );
}