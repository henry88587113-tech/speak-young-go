import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Brain, FileCheck, List, ShieldAlert, Upload, ShieldCheck, ClipboardCheck } from "lucide-react";
import { isPdfOnlyMode, setPdfOnlyMode } from "@/lib/pdfOnlyMode";
import GeneratePanel from "@/components/admin/ai-content/GeneratePanel";
import DraftReviewPanel from "@/components/admin/ai-content/DraftReviewPanel";
import CsvUploadPanel from "@/components/admin/ai-content/CsvUploadPanel";
import AutoReviewPanel from "@/components/admin/ai-content/AutoReviewPanel";
import ExternalReviewPanel from "@/components/admin/ai-content/ExternalReviewPanel";

export default function AIContentGenerator() {
  const [activeTab, setActiveTab] = useState("csv");
  const [selectedBatchId, setSelectedBatchId] = useState("");
  const [pdfOnly, setPdfOnly] = useState(isPdfOnlyMode());
  const queryClient = useQueryClient();

  const handleTogglePdfOnly = (enabled) => {
    setPdfOnlyMode(enabled);
    setPdfOnly(enabled);
  };

  const { data: batches = [], error: batchesError } = useQuery({
    queryKey: ["ai-batches-v2"],
    queryFn: async () => {
      const { items: batchIdItems } = await base44.entities.AIContentDraft.filter(
        {},
        { distinct: "batch_id", limit: 100 }
      );
      const batchIds = (batchIdItems || []).filter(Boolean);
      const result = [];
      for (const bid of batchIds) {
        const [total, pending, approved, rejected, metaRes] = await Promise.all([
          base44.entities.AIContentDraft.count({ batch_id: bid }),
          base44.entities.AIContentDraft.count({ batch_id: bid, review_status: "pending" }),
          base44.entities.AIContentDraft.count({ batch_id: bid, review_status: "approved" }),
          base44.entities.AIContentDraft.count({ batch_id: bid, review_status: "rejected" }),
          base44.entities.AIContentDraft.filter({ batch_id: bid }, { limit: 1, fields: ["source_pdf_name", "created_date"], sort: "-created_date" }),
        ]);
        const meta = metaRes.items && metaRes.items[0] ? metaRes.items[0] : {};
        result.push({
          batch_id: bid,
          source_pdf_name: meta.source_pdf_name || "",
          created_date: meta.created_date,
          total, pending, approved, rejected,
          registered: 0,
        });
      }
      return result.sort((a, b) => (b.created_date || "").localeCompare(a.created_date || ""));
    },
  });

  const handleGenerated = (result) => {
    setSelectedBatchId(result.batch_id);
    setActiveTab("review");
    queryClient.invalidateQueries({ queryKey: ["ai-batches-v2"] });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center gap-4 mb-8">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
          <Brain className="w-7 h-7 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-primary">교재 문제 관리</h1>
          <p className="text-sm text-muted-foreground">CSV 업로드로 게임 문제를 대량 등록합니다 · 승인 후 기존 게임에 등록</p>
        </div>
      </div>

      <Card className={`p-4 mb-6 ${pdfOnly ? 'border-amber-300 bg-amber-50' : ''}`}>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <ShieldAlert className={`w-5 h-5 ${pdfOnly ? 'text-amber-600' : 'text-muted-foreground'}`} />
            <div>
              <p className="font-bold text-sm text-primary">PDF 교재 문제 전용 모드</p>
              <p className="text-xs text-muted-foreground">
                {pdfOnly
                  ? "활성화됨 · 승인된 PDF 문제만 출제, 기존 기본 문제 사용 안 함, 부족 시 안내 메시지 표시"
                  : "비활성화됨 · DB 문제 부족 시 기존 기본 문제(fallback) 자동 사용 (현재 운영 모드)"}
              </p>
            </div>
          </div>
          <Switch checked={pdfOnly} onCheckedChange={handleTogglePdfOnly} />
        </div>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="csv" className="gap-2"><Upload className="w-4 h-4" /> CSV 업로드</TabsTrigger>
          <TabsTrigger value="generate" className="gap-2"><Brain className="w-4 h-4" /> AI 생성</TabsTrigger>
          <TabsTrigger value="review" className="gap-2"><FileCheck className="w-4 h-4" /> 검수 및 등록</TabsTrigger>
          <TabsTrigger value="auto-review" className="gap-2"><ShieldCheck className="w-4 h-4" /> 자동 검수</TabsTrigger>
          <TabsTrigger value="external-review" className="gap-2"><ClipboardCheck className="w-4 h-4" /> 외부 검수</TabsTrigger>
          <TabsTrigger value="batches" className="gap-2"><List className="w-4 h-4" /> 배치 목록</TabsTrigger>
        </TabsList>

        <TabsContent value="csv">
          <CsvUploadPanel onUploaded={handleGenerated} />
        </TabsContent>

        <TabsContent value="generate">
          <GeneratePanel onGenerated={handleGenerated} />
        </TabsContent>

        <TabsContent value="review">
          <DraftReviewPanel batchId={selectedBatchId} />
        </TabsContent>

        <TabsContent value="auto-review">
          <AutoReviewPanel batchId={selectedBatchId} />
        </TabsContent>

        <TabsContent value="external-review">
          <ExternalReviewPanel batchId={selectedBatchId} />
        </TabsContent>

        <TabsContent value="batches">
          <div className="space-y-3">
            {batchesError ? (
              <Card className="p-6 bg-red-50 border-red-200">
                <p className="text-sm font-bold text-red-700">배치 목록 조회 실패</p>
                <p className="text-xs text-red-600 mt-1">{batchesError?.message || String(batchesError)}</p>
              </Card>
            ) : batches.length === 0 ? (
              <Card className="p-12 text-center">
                <List className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
                <p className="text-sm font-semibold text-primary">생성된 배치가 없습니다</p>
                <p className="text-xs text-muted-foreground">문제 생성 탭에서 PDF를 업로드해주세요</p>
              </Card>
            ) : batches.map(b => (
              <Card
                key={b.batch_id}
                className={`p-4 cursor-pointer hover:border-primary/40 transition-all ${selectedBatchId === b.batch_id ? 'border-primary' : ''}`}
                onClick={() => { setSelectedBatchId(b.batch_id); setActiveTab('review'); }}
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="font-semibold text-primary">{b.source_pdf_name || '이름 없음'}</p>
                    <p className="text-xs text-muted-foreground font-mono">{b.batch_id?.substring(0, 12)}...</p>
                  </div>
                  <div className="flex gap-2 text-xs">
                    <span className="px-2 py-1 rounded-full bg-muted">전체 {b.total}</span>
                    <span className="px-2 py-1 rounded-full bg-amber-100 text-amber-700">대기 {b.pending}</span>
                    <span className="px-2 py-1 rounded-full bg-green-100 text-green-700">승인 {b.approved}</span>
                    <span className="px-2 py-1 rounded-full bg-red-100 text-red-700">제외 {b.rejected}</span>
                    {b.registered > 0 && <span className="px-2 py-1 rounded-full bg-blue-100 text-blue-700">등록 {b.registered}</span>}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}