import React, { useEffect, useState } from "react";
import { Loader2, AlertCircle, Headphones } from "lucide-react";
import { base44 } from "@/api/base44Client";
import MemberLearningReport from "@/components/listen-repeat/MemberLearningReport";

// 🎧 학생 마이페이지 — 듣고 따라 말하기 학습이력/학습효과 영역
export default function ListenRepeatTab({ userId }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    setLoading(true);
    setFailed(false);
    base44.functions
      .invoke("getListenRepeatAnalytics", { action: "member", user_id: userId })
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
  }, [userId]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="w-7 h-7 animate-spin mb-3" />
        <p className="text-sm">학습이력을 불러오는 중...</p>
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
        <Headphones className="w-5 h-5 text-secondary" />
        <h2 className="font-black text-primary">🎧 듣고 따라 말하기</h2>
      </div>
      <MemberLearningReport report={report} />
    </div>
  );
}