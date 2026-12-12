import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import WebzineListeningSummary from "@/components/webzine-listening/WebzineListeningSummary";
import WebzineBookProgressList from "@/components/webzine-listening/WebzineBookProgressList";

// 📖 관리자 — 학생 1명의 일반 교재 듣기 학습 상세 (관리자만 조회 가능)
export default function WebzineMemberDetailDialog({ open, onClose, userId }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !userId) return;
    let alive = true;
    setLoading(true);
    base44.functions
      .invoke("getWebzineListeningAnalytics", { action: "member", user_id: userId })
      .then((res) => {
        if (alive) setReport(res?.data?.report || null);
      })
      .catch(() => {
        if (alive) setReport(null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open, userId]);

  const progress = report?.progress || [];

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>일반 교재 듣기 학습 상세</DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : !report ? (
          <p className="py-10 text-center text-sm text-muted-foreground">학습이력을 불러오지 못했어요.</p>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="font-bold text-primary">{report.user?.name || "이름없음"}</div>
              <div className="text-xs text-muted-foreground">{report.user?.email || "-"}</div>
            </div>

            <WebzineListeningSummary totals={report.totals} />
            <WebzineBookProgressList books={report.books} />

            {progress.length > 0 && (
              <div className="rounded-2xl border border-border bg-card overflow-hidden">
                <div className="px-4 py-3 border-b border-border font-bold text-primary text-sm">페이지별 완료 현황</div>
                <div className="p-4 flex flex-wrap gap-2">
                  {progress.map((row) => (
                    <span
                      key={`${row.webzine_id}-${row.page_number}`}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        row.completed ? "bg-secondary/10 text-secondary" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {row.webzine_title || "교재"} {row.page_number}P · {row.sentence_count}/{row.total_page_sentences}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}