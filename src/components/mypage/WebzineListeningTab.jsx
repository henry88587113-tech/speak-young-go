import React, { useEffect, useState } from "react";
import { Loader2, AlertCircle, BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import WebzineListeningSummary from "@/components/webzine-listening/WebzineListeningSummary";
import WebzineBookProgressList from "@/components/webzine-listening/WebzineBookProgressList";
import WebzineRecentList from "@/components/webzine-listening/WebzineRecentList";

// 📖 학생 마이페이지 — 일반 교재 듣기 학습이력
// 본인 기록만 조회합니다 (서버가 인증 사용자 기준으로 강제, 관리자는 학생 상세 조회 가능)
export default function WebzineListeningTab({ userId }) {
  const { user } = useAuth();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const isSelf = !!user?.id && (!userId || userId === user.id);
  const isAdmin = user?.role === "admin";
  const allowed = isSelf || isAdmin;

  useEffect(() => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setFailed(false);
    const payload = isAdmin && !isSelf ? { action: "member", user_id: userId } : { action: "mine" };
    base44.functions
      .invoke("getWebzineListeningAnalytics", payload)
      .then((res) => {
        if (alive) setReport(res?.data?.report || null);
      })
      .catch(() => {
        if (alive) setFailed(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [allowed, isAdmin, isSelf, userId]);

  if (!allowed) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        일반 교재 듣기 학습기록은 본인만 확인할 수 있습니다.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="w-7 h-7 animate-spin mb-3" />
        <p className="text-sm">일반 교재 학습이력을 불러오는 중...</p>
      </div>
    );
  }

  if (failed || !report) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="w-10 h-10 text-muted-foreground/50 mb-3" />
        <p className="text-sm text-muted-foreground">학습이력을 불러오지 못했어요.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <BookOpen className="w-5 h-5 text-secondary" />
        <h2 className="font-black text-primary">📖 일반 교재 듣기 학습</h2>
      </div>

      <WebzineListeningSummary totals={report.totals} />
      <WebzineBookProgressList books={report.books} />
      <WebzineRecentList recent={report.recent} />
    </div>
  );
}