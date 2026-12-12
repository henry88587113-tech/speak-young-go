import React, { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import MemberLearningReport from "@/components/listen-repeat/MemberLearningReport";

// 🎧 관리자 회원 상세 — 회원별 듣기 학습 분석
export default function MemberDetailDialog({ open, onClose, userId }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open || !userId) return;
    let alive = true;
    setLoading(true);
    setFailed(false);
    setReport(null);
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
  }, [open, userId]);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-4xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>🎧 회원 듣기 학습 상세</DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="w-7 h-7 animate-spin mb-3" />
            <p className="text-sm">회원 학습이력을 불러오는 중...</p>
          </div>
        ) : failed || !report ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <AlertCircle className="w-10 h-10 text-muted-foreground/50 mb-3" />
            <p className="text-sm text-muted-foreground">학습이력을 불러오지 못했어요.</p>
          </div>
        ) : (
          <MemberLearningReport report={report} showUser />
        )}
      </DialogContent>
    </Dialog>
  );
}