import React, { useMemo } from "react";
import { useOutletContext, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Star, Target, Flame, Gamepad2, BookOpen, FileText, Volume2, Trophy, TrendingUp, Calendar } from "lucide-react";
import { motion } from "framer-motion";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import { DAILY_SENTENCES } from "../lib/gameData";

const LEVEL_NAMES = { 1: "Starter", 2: "Beginner", 3: "Elementary", 4: "Pre-Intermediate", 5: "Intermediate", 6: "Upper-Intermediate", 7: "Advanced", 8: "Expert", 9: "Master", 10: "Champion" };
const GOAL_LABELS = { toeic: "토익", csat: "수능", conversation: "일반회화", elementary: "초등", middle_high: "중고등" };

export default function LearnerDashboard() {
  const { user } = useOutletContext();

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
  const { data: learningResults = [] } = useQuery({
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

  // 숙제 데이터
  const { data: homeworks = [] } = useQuery({
    queryKey: ["my-homeworks", user?.id],
    queryFn: () => base44.entities.Homework.filter({ status: "active" }, "-created_date", 5),
    enabled: !!user?.id,
  });

  // 숙제 완료 데이터
  const { data: homeworkCompletions = [] } = useQuery({
    queryKey: ["my-homework-completions", user?.id],
    queryFn: () => base44.entities.HomeworkCompletion.filter({ learner_id: user?.id }, "-completed_at", 10),
    enabled: !!user?.id,
  });

  const todaySentence = DAILY_SENTENCES[new Date().getDate() % DAILY_SENTENCES.length];

  const speakSentence = () => {
    const utterance = new SpeechSynthesisUtterance(todaySentence);
    utterance.lang = "en-US";
    utterance.rate = 0.85;
    speechSynthesis.speak(utterance);
  };

  // 주간 학습 데이터 계산
  const weeklyData = React.useMemo(() => {
    const days = ["월", "화", "수", "목", "금", "토", "일"];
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
      return totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
    };

    return [
      { label: "단어게임", value: profile?.accuracy_word || calcAccuracy("image_click"), color: "bg-blue-400" },
      { label: "문장나열", value: profile?.accuracy_sentence || calcAccuracy("sentence_order"), color: "bg-green-400" },
      { label: "패턴변환", value: profile?.accuracy_pattern || calcAccuracy("pattern"), color: "bg-purple-400" },
      { label: "쉐도잉",   value: profile?.accuracy_shadowing || calcAccuracy("shadowing"), color: "bg-orange-400" },
      { label: "일기작성", value: profile?.accuracy_diary || (diaries.length > 0 ? Math.round(diaries.reduce((s, d) => s + (d.ai_score || 0), 0) / diaries.length) : 0), color: "bg-pink-400" },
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
    const overallAccuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

    return {
      totalScore,
      overallAccuracy: profile?.accuracy_word ? Math.round((profile.accuracy_word + profile.accuracy_sentence + profile.accuracy_pattern + profile.accuracy_shadowing) / 4) : overallAccuracy,
      gamesCompleted,
      diaryCount: diaries.length,
    };
  }, [profile, learningResults, diaries]);

  // 미완료 숙제 확인
  const pendingHomeworkCount = homeworks.filter(hw => hw.status === "active").length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

      {/* 헤더 */}
      <div className="flex items-center gap-4 mb-8">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-black text-2xl shadow-lg">
          {(user?.full_name || "U")[0]}
        </div>
        <div>
          <h1 className="text-2xl font-black text-primary">{user?.full_name || "학습자"}님, 안녕하세요! 👋</h1>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <span className="px-3 py-1 rounded-full bg-secondary/10 text-secondary text-sm font-bold">
              Lv.{profile?.level || user?.level || 1} {LEVEL_NAMES[profile?.level || user?.level || 1]}
            </span>
            {profile?.learning_goal && (
              <span className="px-3 py-1 rounded-full bg-accent/10 text-accent text-sm font-bold">
                🎯 {GOAL_LABELS[profile.learning_goal] || profile.learning_goal}
              </span>
            )}
            <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-bold">
              🔥 {profile?.streak_days || user?.streak_days || 0}일 연속출석
            </span>
          </div>
        </div>
      </div>

      {/* 오늘의 표현 */}
      <Card className="mb-6 p-5 rounded-2xl bg-gradient-to-r from-primary to-[#0d2240] text-white shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1">
            <p className="text-xs text-white/60 mb-1">📢 오늘의 표현</p>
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
          { icon: Star,     label: "누적점수",    value: stats.totalScore.toLocaleString(), color: "text-yellow-500", bg: "bg-yellow-50" },
          { icon: Target,   label: "전체정확도",  value: `${stats.overallAccuracy}%`,       color: "text-secondary",  bg: "bg-green-50"  },
          { icon: Gamepad2, label: "완료게임수",  value: stats.gamesCompleted,              color: "text-blue-500",   bg: "bg-blue-50"   },
          { icon: BookOpen, label: "이번달 일기", value: `${stats.diaryCount}편`,           color: "text-purple-500", bg: "bg-purple-50" },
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
            <h3 className="font-bold text-primary">토익 예상점수</h3>
          </div>
          <div className="flex items-center gap-6 mb-4">
            <div className="text-center">
              <div className="text-5xl font-black text-secondary">{profile?.toeic_estimated || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">예상 총점</p>
            </div>
            <div className="flex-1 space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-muted-foreground">LC (듣기)</span>
                  <span className="font-bold text-primary">{profile?.toeic_lc || 0}</span>
                </div>
                <Progress value={((profile?.toeic_lc || 0) / 495) * 100} className="h-2" />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-muted-foreground">RC (독해)</span>
                  <span className="font-bold text-primary">{profile?.toeic_rc || 0}</span>
                </div>
                <Progress value={((profile?.toeic_rc || 0) / 495) * 100} className="h-2" />
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground text-center bg-muted rounded-xl p-2">📈 30 일 꾸준히 학습 시 +50 점 예상</p>
        </Card>

        {/* 주간 학습 패턴 */}
        <Card className="p-6 rounded-2xl">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-secondary" />
            <h3 className="font-bold text-primary">주간 학습 패턴</h3>
          </div>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={weeklyData}>
              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
              <YAxis hide />
              <Tooltip formatter={(v) => [`${v}분`, "학습시간"]} />
              <Bar dataKey="minutes" fill="hsl(160, 100%, 39%)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* 영역별 정확도 */}
      <Card className="p-6 rounded-2xl mb-6">
        <h3 className="font-bold text-primary mb-5">🎯 영역별 정확도</h3>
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
        {homeworks.length > 0 && (
          <Card className="p-6 rounded-2xl">
            <div className="flex items-center gap-2 mb-4">
              <Calendar className="w-5 h-5 text-accent" />
              <h3 className="font-bold text-primary">진행 중 숙제 {pendingHomeworkCount > 0 && <span className="ml-1 px-2 py-0.5 bg-red-500 text-white text-xs rounded-full">{pendingHomeworkCount}</span>}</h3>
            </div>
            <div className="space-y-2">
              {homeworks.slice(0, 3).map(hw => (
                <div key={hw.id} className="flex items-center gap-3 p-3 bg-muted rounded-xl">
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-primary">{hw.title}</div>
                    <div className="text-xs text-muted-foreground">{hw.due_date ? `마감 ${hw.due_date}` : "기한 없음"}</div>
                  </div>
                  <span className="text-xs px-2 py-1 rounded-full bg-green-100 text-green-600 font-semibold">진행중</span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* 최근 숙제 완료 */}
        {homeworkCompletions && homeworkCompletions.length > 0 && (
          <Card className="p-6 rounded-2xl">
            <h3 className="font-bold text-primary mb-4">✅ 최근 완료한 숙제</h3>
            <div className="space-y-2">
              {homeworkCompletions.slice(0, 3).map(c => (
                <div key={c.id} className="flex items-center gap-3 p-3 bg-muted rounded-xl">
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-primary">숙제 #{c.homework_id?.slice(-4) || "N/A"}</div>
                    <div className="text-xs text-muted-foreground">{c.completed_at?.slice(0, 10)} · {c.status === "late" ? "지각제출" : "완료"}</div>
                  </div>
                  {c.score && <span className="text-sm font-bold text-primary">{c.score}점</span>}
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
            <h3 className="font-bold text-primary">✍️ 최근 일기</h3>
            <Link to="/diary" className="text-sm text-secondary hover:underline font-semibold">전체보기 →</Link>
          </div>
          <div className="space-y-3">
            {diaries.slice(0, 3).map(d => (
              <div key={d.id} className="flex items-center gap-4 p-3 bg-muted rounded-xl">
                <div className="text-center w-10 flex-shrink-0">
                  <div className="text-lg font-black text-secondary">{d.ai_score || 0}</div>
                  <div className="text-xs text-muted-foreground">점</div>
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
          <Link to="/games"><Gamepad2 className="w-5 h-5 mr-2" /> 게임 시작</Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="rounded-2xl py-6 text-base font-bold border-2">
          <Link to="/diary"><BookOpen className="w-5 h-5 mr-2" /> 일기 쓰기</Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="rounded-2xl py-6 text-base font-bold border-2">
          <Link to="/report"><FileText className="w-5 h-5 mr-2" /> 결과지 보기</Link>
        </Button>
      </div>
    </div>
  );
}