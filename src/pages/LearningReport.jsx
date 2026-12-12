import React, { useState, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileDown, Star, Trophy, BookOpen, Target, Clock, Award, TrendingUp, Calendar, BarChart3, GraduationCap } from "lucide-react";
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { format, startOfWeek, endOfWeek, eachDayOfInterval, isToday } from "date-fns";
import { motion } from "framer-motion";

const BADGES = [
  { id: "streak_3", name: "3 일 연속 학습", emoji: "🏅", threshold: 3, type: "streak" },
  { id: "streak_7", name: "7 일 연속 학습", emoji: "🏅", threshold: 7, type: "streak" },
  { id: "perfect_100", name: "첫 100% 달성", emoji: "🥇", threshold: 100, type: "perfect_score" },
  { id: "word_50", name: "단어 50 개 돌파", emoji: "📚", threshold: 50, type: "word_count" },
  { id: "word_100", name: "단어 100 개 돌파", emoji: "📚", threshold: 100, type: "word_count" },
  { id: "accuracy_90", name: "평균 90% 이상", emoji: "⭐", threshold: 90, type: "accuracy" },
  { id: "study_10", name: "10 회 학습 완료", emoji: "🎮", threshold: 10, type: "study_count" },
  { id: "study_30", name: "30 회 학습 완료", emoji: "🎮", threshold: 30, type: "study_count" },
];

const GRADE_INFO = {
  "A+": { min: 90, color: "text-green-600", bg: "bg-green-100" },
  "A": { min: 80, color: "text-green-600", bg: "bg-green-50" },
  "B": { min: 70, color: "text-blue-600", bg: "bg-blue-100" },
  "C": { min: 60, color: "text-yellow-600", bg: "bg-yellow-100" },
  "D": { min: 0, color: "text-red-600", bg: "bg-red-100" },
};

function calculateGrade(score) {
  if (score >= 90) return "A+";
  if (score >= 80) return "A";
  if (score >= 70) return "B";
  if (score >= 60) return "C";
  return "D";
}

export default function LearningReport() {
  const { user } = useOutletContext();
  const [activeTab, setActiveTab] = useState("learning"); // 'learning' or 'exam'
  const [timeRange, setTimeRange] = useState("month");

  // 학습 결과 조회
  const { data: learningResults = [] } = useQuery({
    queryKey: ["report-learning-results", user?.id, timeRange],
    queryFn: async () => {
      const results = await base44.entities.LearningResult.filter({ user_id: user?.id }, "-completed_date", 200);
      const now = new Date();
      let filtered = results;
      if (timeRange === "week") {
        const weekStart = startOfWeek(now);
        filtered = results.filter(r => r.completed_date && new Date(r.completed_date) >= weekStart);
      } else if (timeRange === "month") {
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        filtered = results.filter(r => r.completed_date && new Date(r.completed_date) >= monthStart);
      }
      return filtered;
    },
    enabled: !!user?.id,
  });

  // 일기 조회
  const { data: diaries = [] } = useQuery({
    queryKey: ["report-diaries", user?.id],
    queryFn: () => base44.entities.Diary.filter({ user_id: user?.id }, "-created_date", 60),
    enabled: !!user?.id,
  });

  // 강사 피드백 조회
  const { data: feedbacks = [] } = useQuery({
    queryKey: ["report-feedbacks", user?.id],
    queryFn: () => base44.entities.InstructorFeedback.filter({ learner_id: user?.id }, "-created_date", 5),
    enabled: !!user?.id,
  });

  // 학습 모드 vs 시험 모드 분리
  const studyResults = useMemo(() => 
    learningResults.filter(r => !r.is_exam),
    [learningResults]
  );

  const examResults = useMemo(() => 
    learningResults.filter(r => r.is_exam),
    [learningResults]
  );

  // 출석 데이터 계산
  const attendanceData = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
    
    const studyDates = new Set(
      studyResults
        .filter(r => r.completed_date)
        .map(r => r.completed_date.slice(0, 10))
    );
    
    return days.map(day => ({
      date: day,
      dayOfMonth: day.getDate(),
      dayOfWeek: format(day, "EEE"),
      studied: studyDates.has(format(day, "yyyy-MM-dd")),
      isToday: isToday(day),
    }));
  }, [studyResults]);

  // 연속 학습 일수 계산
  const streakDays = useMemo(() => {
    if (studyResults.length === 0) return 0;
    const dates = [...new Set(studyResults.filter(r => r.completed_date).map(r => r.completed_date.slice(0, 10)))]
      .sort()
      .reverse();
    
    let streak = 0;
    const today = new Date();
    let checkDate = today;
    
    for (let i = 0; i < 365; i++) {
      const dateStr = format(checkDate, "yyyy-MM-dd");
      if (dates.includes(dateStr) || (i === 0 && !dates.includes(dateStr))) {
        if (dates.includes(dateStr)) streak++;
        checkDate = new Date(checkDate.setDate(checkDate.getDate() - 1));
      } else {
        break;
      }
    }
    return streak;
  }, [studyResults]);

  // 게임별 학습 횟수
  const gameCounts = useMemo(() => {
    const counts = {};
    studyResults.forEach(r => {
      counts[r.game_type] = (counts[r.game_type] || 0) + 1;
    });
    return counts;
  }, [studyResults]);

  // 취약 단어 TOP5
  const weakWords = useMemo(() => {
    const wordErrors = {};
    studyResults.forEach(r => {
      if (!r.questions_total || !r.questions_correct) return;
      const errors = r.questions_total - r.questions_correct;
      if (errors > 0) {
        wordErrors[r.game_type] = (wordErrors[r.game_type] || 0) + errors;
      }
    });
    
    return Object.entries(wordErrors)
      .map(([word, errors]) => ({ word, errors }))
      .sort((a, b) => b.errors - a.errors)
      .slice(0, 5);
  }, [studyResults]);

  // 배지 획득 상태
  const earnedBadges = useMemo(() => {
    const badges = {};
    
    BADGES.forEach(badge => {
      if (badge.type === "streak") {
        badges[badge.id] = streakDays >= badge.threshold;
      } else if (badge.type === "perfect_score") {
        badges[badge.id] = studyResults.some(r => r.accuracy === 100);
      } else if (badge.type === "word_count") {
        badges[badge.id] = studyResults.reduce((sum, r) => sum + (r.questions_total || 0), 0) >= badge.threshold;
      } else if (badge.type === "accuracy") {
        const avgAcc = studyResults.length > 0 ? studyResults.reduce((sum, r) => sum + (r.accuracy || 0), 0) / studyResults.length : 0;
        badges[badge.id] = avgAcc >= badge.threshold;
      } else if (badge.type === "study_count") {
        badges[badge.id] = studyResults.length >= badge.threshold;
      }
    });
    
    return badges;
  }, [streakDays, studyResults]);

  // 기간별 데이터 필터링
  const filteredStudyResults = useMemo(() => {
    const now = new Date();
    if (timeRange === "week") {
      const weekStart = startOfWeek(now);
      return studyResults.filter(r => r.completed_date && new Date(r.completed_date) >= weekStart);
    } else if (timeRange === "month") {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      return studyResults.filter(r => r.completed_date && new Date(r.completed_date) >= monthStart);
    }
    return studyResults;
  }, [studyResults, timeRange]);

  // 시험 결과 통계
  const examStats = useMemo(() => {
    const totalExams = examResults.length;
    const avgScore = totalExams > 0 ? Math.round(examResults.reduce((sum, r) => sum + (r.score || 0), 0) / totalExams) : 0;
    const maxScore = totalExams > 0 ? Math.max(...examResults.map(r => r.score || 0)) : 0;
    
    const gradeCounts = { "A+": 0, "A": 0, "B": 0, "C": 0, "D": 0 };
    examResults.forEach(r => {
      const grade = r.grade || calculateGrade(r.score);
      gradeCounts[grade] = (gradeCounts[grade] || 0) + 1;
    });

    const scoreTrend = examResults
      .filter(r => r.completed_date)
      .sort((a, b) => new Date(a.completed_date) - new Date(b.completed_date))
      .map(r => ({
        date: format(new Date(r.completed_date), "M/d"),
        score: r.score,
        grade: r.grade || calculateGrade(r.score),
      }));
    
    return { totalExams, avgScore, maxScore, gradeCounts, scoreTrend };
  }, [examResults]);

  // 학습 통계
  const stats = useMemo(() => {
    const totalStudies = studyResults.length;
    const totalWords = studyResults.reduce((sum, r) => sum + (r.questions_total || 0), 0);
    const avgAccuracy = totalStudies > 0
      ? Math.round(studyResults.reduce((sum, r) => sum + (r.accuracy || 0), 0) / totalStudies)
      : 0;
    
    return { totalStudies, totalWords, avgAccuracy };
  }, [studyResults]);

  // 주차별 정확도 데이터
  const weeklyAccuracyData = useMemo(() => {
    const weeks = {};
    studyResults.forEach(r => {
      // 날짜 필드 fallback: completed_date → played_at → created_date
      const dateStr = r.completed_date || r.played_at || r.created_date;
      if (!dateStr) return;
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return;

      // 정확도 계산: accuracy 우선, 없으면 correct/total로 계산
      let acc = r.accuracy;
      if (acc == null || isNaN(acc)) {
        const correct = r.questions_correct ?? r.correct_count ?? 0;
        const total = r.questions_total ?? r.total_count ?? 0;
        acc = total > 0 ? Math.round((correct / total) * 100) : 0;
      }
      if (acc == null || isNaN(acc)) acc = 0;

      const weekStart = format(startOfWeek(date), "M/d");
      if (!weeks[weekStart]) weeks[weekStart] = { total: 0, count: 0 };
      weeks[weekStart].total += acc;
      weeks[weekStart].count++;
    });

    return Object.entries(weeks)
      .map(([week, data]) => ({
        week,
        accuracy: data.count > 0 ? Math.round(data.total / data.count) : 0,
      }))
      .slice(-6);
  }, [studyResults]);

  const totalScore = filteredStudyResults.reduce((sum, r) => sum + (r.score || 0), 0);
  const avgAccuracy = filteredStudyResults.length > 0
    ? Math.round(filteredStudyResults.reduce((sum, r) => sum + (r.accuracy || 0), 0) / filteredStudyResults.length)
    : 0;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-black text-primary">성적표</h1>
          <p className="text-muted-foreground">학습 및 시험 결과</p>
        </div>
        <Button variant="outline" className="rounded-xl" onClick={() => window.print()}>
          <FileDown className="w-4 h-4 mr-1" /> PDF 출력
        </Button>
      </div>

      {/* 탭 선택 */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setActiveTab("learning")}
          className={`px-6 py-3 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
            activeTab === "learning"
              ? "bg-green-600 text-white"
              : "bg-muted text-foreground/70 hover:bg-muted/80"
          }`}
        >
          <BookOpen className="w-4 h-4" />
          학습 성적표
        </button>
        <button
          onClick={() => setActiveTab("exam")}
          className={`px-6 py-3 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
            activeTab === "exam"
              ? "bg-red-600 text-white"
              : "bg-muted text-foreground/70 hover:bg-muted/80"
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          시험 성적표
        </button>
      </div>

      {activeTab === "learning" ? (
        // 학습 성적표
        <>
          {/* 기간 탭 */}
          <div className="flex gap-2 mb-6">
            {[
              { id: "week", label: "이번주" },
              { id: "month", label: "이번달" },
              { id: "all", label: "전체" },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setTimeRange(tab.id)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                  timeRange === tab.id
                    ? "bg-secondary text-white"
                    : "bg-muted text-foreground/70 hover:bg-muted/80"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 초록 헤더 */}
          <Card className="rounded-2xl p-6 mb-6 bg-gradient-to-r from-[#10b981] to-[#059669] text-white">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-white/70">학습자</p>
                <p className="text-lg font-bold">{user?.full_name || "-"}</p>
              </div>
              <div>
                <p className="text-xs text-white/70">기간</p>
                <p className="text-lg font-bold">
                  {timeRange === "week" ? "이번주" : timeRange === "month" ? "이번달" : "전체기간"}
                </p>
              </div>
              <div>
                <p className="text-xs text-white/70">총점</p>
                <p className="text-2xl font-black">{totalScore}점</p>
              </div>
              <div>
                <p className="text-xs text-white/70">정확도</p>
                <p className="text-2xl font-black">{avgAccuracy}%</p>
              </div>
            </div>
          </Card>

          {/* 출석 현황 */}
          <Card className="rounded-2xl p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-primary flex items-center gap-2">
                <Calendar className="w-5 h-5" /> 이번달 출석 현황
              </h3>
              <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-sm font-bold">
                🔥 {streakDays}일 연속
              </div>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {["일", "월", "화", "수", "목", "금", "토"].map(day => (
                <div key={day} className="text-center text-xs font-bold text-muted-foreground mb-1">
                  {day}
                </div>
              ))}
              {attendanceData.map((day, i) => (
                <div
                  key={i}
                  className={`aspect-square rounded-full flex items-center justify-center text-xs ${
                    day.isToday
                      ? "bg-green-500 text-white font-bold ring-2 ring-green-300"
                      : day.studied
                      ? "bg-green-100 text-green-700 font-bold"
                      : "bg-muted/30 text-muted-foreground/30"
                  }`}
                >
                  {day.studied ? "✓" : day.dayOfMonth}
                </div>
              ))}
            </div>
          </Card>

          {/* 게임별 학습 횟수 */}
          <Card className="rounded-2xl p-6 mb-6">
            <h3 className="font-bold text-primary flex items-center gap-2 mb-4">
              <BarChart3 className="w-5 h-5" /> 게임별 학습 횟수
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {Object.entries(gameCounts).map(([game, count]) => (
                <div key={game} className="bg-muted/50 rounded-xl p-4 text-center">
                  <div className="text-2xl font-black text-primary">{count}</div>
                  <div className="text-xs text-muted-foreground mt-1">{game}</div>
                </div>
              ))}
            </div>
          </Card>

          {/* 주차별 정확도 추이 */}
          <Card className="rounded-2xl p-6 mb-6">
            <h3 className="font-bold text-primary flex items-center gap-2 mb-4">
              <TrendingUp className="w-5 h-5" /> 주차별 정확도 추이
            </h3>
            {weeklyAccuracyData.length > 0 ? (
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weeklyAccuracyData}>
                    <XAxis dataKey="week" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <Tooltip
                      formatter={(v) => [`${v}%`, "정확도"]}
                      contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="accuracy"
                      stroke="hsl(160, 100%, 39%)"
                      strokeWidth={3}
                      dot={{ r: 5, fill: "hsl(160, 100%, 39%)" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-48 flex items-center justify-center text-muted-foreground">
                아직 학습 기록이 없습니다
              </div>
            )}
          </Card>

          {/* 취약 단어 TOP5 */}
          <Card className="rounded-2xl p-6 mb-6">
            <h3 className="font-bold text-primary flex items-center gap-2 mb-4">
              <Target className="w-5 h-5" /> 취약 단어 TOP5
            </h3>
            {weakWords.length > 0 ? (
              <div className="space-y-3">
                {weakWords.map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-muted/50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-red-100 text-red-700 text-xs font-bold flex items-center justify-center">
                        {i + 1}
                      </span>
                      <span className="font-semibold text-foreground">{item.word}</span>
                    </div>
                    <div className="text-sm text-muted-foreground">틀린 횟수: <span className="font-bold text-red-600">{item.errors}</span>회</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                취약 단어가 없습니다 🎉
              </div>
            )}
          </Card>

          {/* 획득 배지 */}
          <Card className="rounded-2xl p-6 mb-6">
            <h3 className="font-bold text-primary flex items-center gap-2 mb-4">
              <Trophy className="w-5 h-5" /> 획득 배지
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
              {BADGES.map((badge, i) => {
                const earned = earnedBadges[badge.id];
                return (
                  <motion.div
                    key={badge.id}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.05 }}
                    className={`text-center p-4 rounded-xl ${
                      earned ? "bg-gradient-to-br from-yellow-50 to-orange-50" : "bg-muted/30 grayscale"
                    }`}
                  >
                    <div className={`text-4xl mb-2 ${earned ? "" : "opacity-30"}`}>{badge.emoji}</div>
                    <div className={`text-xs font-bold ${earned ? "text-foreground" : "text-muted-foreground"}`}>
                      {badge.name}
                    </div>
                    {earned && <div className="text-xs text-green-600 mt-1">획득!</div>}
                  </motion.div>
                );
              })}
            </div>
          </Card>
        </>
      ) : (
        // 시험 성적표
        <>
          {/* 시험 통계 헤더 */}
          <Card className="rounded-2xl p-6 mb-6 bg-gradient-to-r from-red-500 to-orange-500 text-white">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-white/70">응시 횟수</p>
                <p className="text-2xl font-black">{examStats.totalExams}회</p>
              </div>
              <div>
                <p className="text-xs text-white/70">최고 점수</p>
                <p className="text-2xl font-black">{examStats.maxScore}점</p>
              </div>
              <div>
                <p className="text-xs text-white/70">평균 점수</p>
                <p className="text-2xl font-black">{examStats.avgScore}점</p>
              </div>
              <div>
                <p className="text-xs text-white/70">최근 등급</p>
                <p className="text-xl font-black">
                  {examResults[0] ? (examResults[0].grade || calculateGrade(examResults[0].score)) : "-"}
                </p>
              </div>
            </div>
          </Card>

          {/* 점수 변화 그래프 */}
          <Card className="rounded-2xl p-6 mb-6">
            <h3 className="font-bold text-primary flex items-center gap-2 mb-4">
              <TrendingUp className="w-5 h-5" /> 점수 변화
            </h3>
            {examStats.scoreTrend.length > 0 ? (
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={examStats.scoreTrend}>
                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <Tooltip
                      formatter={(v, name, props) => [`${v}점 (${props.payload.grade})`, "점수"]}
                      contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="hsl(0, 84%, 60%)"
                      strokeWidth={3}
                      dot={{ r: 5, fill: "hsl(0, 84%, 60%)" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-48 flex items-center justify-center text-muted-foreground">
                시험 기록이 없습니다
              </div>
            )}
          </Card>

          {/* 등급별 통계 */}
          <Card className="rounded-2xl p-6 mb-6">
            <h3 className="font-bold text-primary flex items-center gap-2 mb-4">
              <Award className="w-5 h-5" /> 등급별 통계
            </h3>
            <div className="grid grid-cols-5 gap-4">
              {Object.entries(examStats.gradeCounts).map(([grade, count]) => {
                const info = GRADE_INFO[grade] || { color: "text-muted-foreground", bg: "bg-muted/30" };
                return (
                  <div key={grade} className={`${info.bg} rounded-xl p-4 text-center`}>
                    <div className={`text-2xl font-black ${info.color}`}>{grade}</div>
                    <div className="text-sm text-muted-foreground mt-1">{count}회</div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* 시험 목록 */}
          <Card className="rounded-2xl p-6">
            <h3 className="font-bold text-primary flex items-center gap-2 mb-4">
              <GraduationCap className="w-5 h-5" /> 시험 목록
            </h3>
            {examResults.length > 0 ? (
              <div className="space-y-3">
                {examResults.map((exam, i) => {
                  const grade = exam.grade || calculateGrade(exam.score);
                  const info = GRADE_INFO[grade] || { color: "text-muted-foreground", bg: "bg-muted/30" };
                  return (
                    <div key={i} className="flex items-center justify-between p-4 bg-muted/50 rounded-xl">
                      <div className="flex items-center gap-3">
                        <div className={`px-3 py-1 rounded-full text-sm font-bold ${info.bg} ${info.color}`}>
                          {grade}
                        </div>
                        <div>
                          <div className="font-semibold text-primary">{exam.game_type}</div>
                          <div className="text-xs text-muted-foreground">
                            {exam.completed_date ? format(new Date(exam.completed_date), "yyyy.MM.dd") : ""}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-black text-primary">{exam.score}점</div>
                        <div className="text-xs text-muted-foreground">
                          {exam.questions_correct}/{exam.questions_total}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                시험 기록이 없습니다
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}