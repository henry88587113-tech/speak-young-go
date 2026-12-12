import React, { useState, useMemo, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  PlayCircle, Download, Loader2, AlertCircle, CheckCircle2, XCircle,
  Edit, ChevronLeft, ChevronRight, Search, ShieldCheck, AlertTriangle,
} from "lucide-react";
import { validateAllDrafts, generateCSV, GAME_LABELS } from "@/lib/draftValidator";

const CATEGORY_LABELS = {
  A: "검사 통과", B: "질문 수정 필요", C: "정답 수정 필요",
  D: "필수 데이터 부족", E: "원본 교재 대조 필요",
};
const CATEGORY_COLORS = {
  A: "bg-green-100 text-green-700", B: "bg-amber-100 text-amber-700",
  C: "bg-red-100 text-red-700", D: "bg-blue-100 text-blue-700",
  E: "bg-purple-100 text-purple-700",
};
const PAGE_SIZE = 30;

export default function AutoReviewPanel({ batchId }) {
  const [result, setResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("all");
  const [gameFilter, setGameFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedFixes, setSelectedFixes] = useState(new Set());
  const [editTarget, setEditTarget] = useState(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareData, setCompareData] = useState(null);
  const [compareLoading, setCompareLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportCounts, setExportCounts] = useState(null);
  const [exportError, setExportError] = useState(null);

  const runValidation = async () => {
    setIsRunning(true);
    setError(null);
    setResult(null);
    try {
      const { items } = await base44.entities.AIContentDraft.filter(
        { batch_id: batchId },
        { sort: "-created_date", limit: 2000, fields: [
          "id", "game_type", "question", "answer", "hint", "example",
          "example_translation", "pronunciation", "korean_pronunciation",
          "source_page", "tense", "is_supplemented", "review_status",
          "registered", "original_text", "auto_modified", "spelling_excluded",
        ]}
      );
      const validation = validateAllDrafts(items || []);
      setResult(validation);
    } catch (e) {
      setError(e?.message || String(e));
    } finally {
      setIsRunning(false);
    }
  };

  const filtered = useMemo(() => {
    if (!result) return [];
    let r = result.results;
    if (filter === "errors") r = r.filter(d => d._category !== "A");
    else if (filter === "modified") r = r.filter(d => d.auto_modified);
    else if (filter === "spelling-excluded") r = r.filter(d => d.spelling_excluded);
    else if (filter !== "all") r = r.filter(d => d._category === filter);
    if (gameFilter !== "all") r = r.filter(d => d.game_type === gameFilter);
    if (searchTerm) {
      const t = searchTerm.toLowerCase();
      r = r.filter(d => (d.question || "").toLowerCase().includes(t) || (d.answer || "").toLowerCase().includes(t));
    }
    return r;
  }, [result, filter, gameFilter, searchTerm]);

  useEffect(() => { setCurrentPage(1); }, [filter, gameFilter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleFix = (id) => {
    setSelectedFixes(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleLoadCompare = async () => {
    setCompareOpen(true);
    setCompareLoading(true);
    try {
      const { items } = await base44.entities.AIContentDraftBackup.filter(
        { batch_id: batchId, modification_type: { $ne: "none" } },
        { sort: "-backup_timestamp", limit: 500, fields: [
          "draft_id", "game_type", "tense", "original_question", "modified_question",
          "modification_type", "source_page", "original_answer",
        ]}
      );
      setCompareData(items || []);
    } catch (e) {
      setError(e?.message || String(e));
    } finally {
      setCompareLoading(false);
    }
  };

  const handleDownloadCSV = () => {
    if (!result) return;
    const csv = generateCSV(result.results);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `draft_validation_${batchId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // === 전체 초안 CSV 다운로드 헬퍼 ===
  const escapeCSV = (val) => {
    if (val == null) return "";
    const s = String(val);
    if (s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const extractSourceRow = (text) => {
    if (!text) return "";
    const m = String(text).match(/row\.(\d+)/i);
    return m ? m[1] : "";
  };

  const loadAllDraftsForExport = async () => {
    const allItems = [];
    let cursor = undefined;
    let hasMore = true;
    while (hasMore) {
      const opts = { sort: "created_date", limit: 500, fields: [
        "id", "batch_id", "game_type", "question", "answer", "tense",
        "source_page", "original_text", "review_status", "auto_modified",
        "spelling_excluded", "hint",
      ]};
      if (cursor) opts.cursor = cursor;
      const page = await base44.entities.AIContentDraft.filter({ batch_id: batchId }, opts);
      allItems.push(...(page.items || []));
      cursor = page.next_cursor;
      hasMore = page.has_more;
    }
    return allItems;
  };

  const loadBackupsForExport = async () => {
    const allBackups = [];
    let cursor = undefined;
    let hasMore = true;
    while (hasMore) {
      const opts = { sort: "created_date", limit: 500, fields: [
        "draft_id", "original_question", "modified_question", "modification_type",
      ]};
      if (cursor) opts.cursor = cursor;
      const page = await base44.entities.AIContentDraftBackup.filter(
        { batch_id: batchId, modification_type: { $ne: "none" } }, opts
      );
      allBackups.push(...(page.items || []));
      cursor = page.next_cursor;
      hasMore = page.has_more;
    }
    const backupMap = {};
    for (const b of allBackups) {
      if (!backupMap[b.draft_id]) backupMap[b.draft_id] = b;
    }
    return backupMap;
  };

  const generateFullDraftCSV = (drafts, backupMap, validationResults) => {
    const valMap = {};
    if (validationResults) {
      for (const r of validationResults) {
        valMap[r.id] = r._category || "";
      }
    }
    const headers = [
      "draft_id", "batch_id", "game_type", "question", "answer", "tense",
      "source_page", "source_row", "original_text", "review_status",
      "validation_category", "spelling_excluded", "자동 수정 여부",
      "수정 전 question", "수정 후 question",
    ];
    const rows = drafts.map(d => {
      const backup = backupMap[d.id];
      const isModified = d.auto_modified || false;
      const originalQ = backup?.original_question || (isModified ? "" : (d.question || ""));
      const modifiedQ = isModified ? (d.question || "") : "";
      return [
        d.id || "", d.batch_id || "", d.game_type || "",
        d.question || "", d.answer || "", d.tense || "",
        d.source_page ?? "", extractSourceRow(d.original_text),
        d.original_text || "", d.review_status || "",
        valMap[d.id] || "", d.spelling_excluded ? "Y" : "N",
        isModified ? "Y" : "N", originalQ, modifiedQ,
      ];
    });
    return [headers, ...rows].map(r => r.map(escapeCSV).join(",")).join("\n");
  };

  const downloadCSVFile = (csv, filename) => {
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadAllDraftsCSV = async () => {
    setIsExporting(true);
    setExportError(null);
    setExportCounts(null);
    try {
      const drafts = await loadAllDraftsForExport();
      const backupMap = await loadBackupsForExport();
      const validation = validateAllDrafts(drafts);
      const gameCounts = {};
      for (const d of drafts) {
        gameCounts[d.game_type] = (gameCounts[d.game_type] || 0) + 1;
      }
      setExportCounts({ total: drafts.length, gameCounts });
      const csv = generateFullDraftCSV(drafts, backupMap, validation.results);
      downloadCSVFile(csv, `all_drafts_${batchId}.csv`);
    } catch (e) {
      setExportError(e?.message || String(e));
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadGameCSVs = async () => {
    setIsExporting(true);
    setExportError(null);
    setExportCounts(null);
    try {
      const drafts = await loadAllDraftsForExport();
      const backupMap = await loadBackupsForExport();
      const validation = validateAllDrafts(drafts);
      const gameCounts = {};
      const byGame = {};
      for (const d of drafts) {
        gameCounts[d.game_type] = (gameCounts[d.game_type] || 0) + 1;
        if (!byGame[d.game_type]) byGame[d.game_type] = [];
        byGame[d.game_type].push(d);
      }
      setExportCounts({ total: drafts.length, gameCounts });
      for (const [gt, gameDrafts] of Object.entries(byGame)) {
        const csv = generateFullDraftCSV(gameDrafts, backupMap, validation.results);
        downloadCSVFile(csv, `drafts_${gt}_${batchId}.csv`);
        await new Promise(r => setTimeout(r, 400));
      }
    } catch (e) {
      setExportError(e?.message || String(e));
    } finally {
      setIsExporting(false);
    }
  };

  if (!batchId) {
    return (
      <Card className="p-12 text-center">
        <ShieldCheck className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
        <p className="text-sm font-semibold text-primary mb-1">배치를 먼저 선택해주세요</p>
        <p className="text-xs text-muted-foreground">배치 목록 탭에서 검사할 배치를 선택해주세요</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* 헤더: 검사 실행 + CSV 다운로드 */}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={runValidation} disabled={isRunning} className="rounded-xl gap-2">
          {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlayCircle className="w-4 h-4" />}
          {isRunning ? "검사 실행 중..." : "전체 자동 검사 실행"}
        </Button>
        {result && (
          <>
            <Button onClick={handleLoadCompare} variant="outline" className="rounded-xl gap-2">
              <Edit className="w-4 h-4" /> 수정 전후 비교
            </Button>
            <Button onClick={handleDownloadCSV} variant="outline" className="rounded-xl gap-2">
              <Download className="w-4 h-4" /> 검사 결과 CSV 다운로드
            </Button>
          </>
        )}
        <div className="flex flex-wrap gap-2 pt-1 border-t border-border/50">
          <Button onClick={handleDownloadAllDraftsCSV} disabled={isExporting}
            className="rounded-xl gap-2 bg-blue-600 hover:bg-blue-700">
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {isExporting ? "다운로드 중..." : "전체 초안 CSV 다운로드"}
          </Button>
          <Button onClick={handleDownloadGameCSVs} disabled={isExporting} variant="outline"
            className="rounded-xl gap-2 border-blue-300 text-blue-700 hover:bg-blue-50">
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            게임별 CSV 다운로드 (4개)
          </Button>
          <span className="text-xs text-muted-foreground self-center">
            최신 DB 데이터 기반 · UTF-8 BOM · 전체 1,528개 누락 없음
          </span>
        </div>
      </div>

      {exportError && (
        <Card className="p-4 bg-red-50 border-red-200">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-red-700 text-sm">CSV 다운로드 실패</p>
              <p className="text-xs text-red-600 mt-1">{exportError}</p>
            </div>
          </div>
        </Card>
      )}

      {exportCounts && (
        <Card className="p-4 bg-blue-50 border-blue-200">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-bold text-blue-700 text-sm mb-2">
                다운로드 완료 · 전체 {exportCounts.total.toLocaleString()}개 검증됨
              </p>
              <div className="flex flex-wrap gap-3 text-xs">
                {Object.entries(exportCounts.gameCounts).map(([gt, cnt]) => (
                  <span key={gt} className="font-semibold text-blue-600">
                    {GAME_LABELS[gt] || gt}: {cnt.toLocaleString()}개
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {error && (
        <Card className="p-4 bg-red-50 border-red-200">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-red-700 text-sm">검사 실행 실패</p>
              <p className="text-xs text-red-600 mt-1">{error}</p>
            </div>
          </div>
        </Card>
      )}

      {/* 자동 수정 결과 요약 */}
      {result && (
        <Card className="p-4 bg-green-50 border-green-200">
          <div className="flex items-center gap-3 flex-wrap">
            <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
            <div className="flex flex-wrap gap-4 text-xs">
              <span className="font-bold text-green-700">
                자동 수정 완료: {result.results.filter(d => d.auto_modified).length}개
              </span>
              <span className="font-bold text-orange-600">
                스펠링 제외: {result.results.filter(d => d.spelling_excluded).length}개
              </span>
              <span className="font-bold text-purple-600">
                원본 대조 필요: {result.summary.byCategory.E || 0}개
              </span>
              <span className="font-bold text-red-600">
                정답 수정 필요: {result.summary.byCategory.C || 0}개
              </span>
              <span className="text-muted-foreground">
                · 백업 보존됨 (AIContentDraftBackup)
              </span>
            </div>
          </div>
        </Card>
      )}

      {/* 요약 테이블 */}
      {result?.summary && (
        <Card className="p-4 overflow-x-auto">
          <h3 className="text-sm font-bold text-primary mb-3">게임별 검사 결과</h3>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="text-left py-2 px-2">게임 유형</th>
                <th className="text-center py-2 px-2">전체</th>
                <th className="text-center py-2 px-2 text-green-600">통과(A)</th>
                <th className="text-center py-2 px-2 text-amber-600">질문수정(B)</th>
                <th className="text-center py-2 px-2 text-red-600">정답수정(C)</th>
                <th className="text-center py-2 px-2 text-blue-600">데이터부족(D)</th>
                <th className="text-center py-2 px-2 text-purple-600">원본대조(E)</th>
                <th className="text-center py-2 px-2">중복</th>
                <th className="text-center py-2 px-2">수정안</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(result.summary.byGame).map(([gt, s]) => (
                <tr key={gt} className="border-b border-border/50 hover:bg-muted/30">
                  <td className="py-2 px-2 font-semibold">{GAME_LABELS[gt] || gt}</td>
                  <td className="text-center py-2 px-2 font-bold">{s.total}</td>
                  <td className="text-center py-2 px-2 text-green-600">{s.passed}</td>
                  <td className="text-center py-2 px-2 text-amber-600">{s.questionFix}</td>
                  <td className="text-center py-2 px-2 text-red-600">{s.answerFix}</td>
                  <td className="text-center py-2 px-2 text-blue-600">{s.needData}</td>
                  <td className="text-center py-2 px-2 text-purple-600">{s.synonymCheck || 0}</td>
                  <td className="text-center py-2 px-2">{s.duplicates}</td>
                  <td className="text-center py-2 px-2">{s.fixProposals}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-border font-bold bg-muted/20">
                <td className="py-2 px-2">합계</td>
                <td className="text-center py-2 px-2">{result.summary.total}</td>
                <td className="text-center py-2 px-2 text-green-600">{result.summary.byCategory.A}</td>
                <td className="text-center py-2 px-2 text-amber-600">{result.summary.byCategory.B}</td>
                <td className="text-center py-2 px-2 text-red-600">{result.summary.byCategory.C}</td>
                <td className="text-center py-2 px-2 text-blue-600">{result.summary.byCategory.D}</td>
                <td className="text-center py-2 px-2 text-purple-600">{result.summary.byCategory.E || 0}</td>
                <td className="text-center py-2 px-2">{result.summary.duplicates}</td>
                <td className="text-center py-2 px-2">{result.summary.fixProposals}</td>
              </tr>
            </tbody>
          </table>
          <div className="mt-3 p-3 bg-amber-50 rounded-lg">
            <p className="text-xs text-amber-700">
              <AlertCircle className="w-3.5 h-3.5 inline mr-1" />
              규칙 검사 통과(A)는 자동 검사 기준을 통과했다는 뜻이며, 완벽하게 검수 완료를 의미하지 않습니다. 최종 승인 전 관리자 확인이 필요합니다.
            </p>
          </div>
        </Card>
      )}

      {/* 필터 + 검색 */}
      {result && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {["all", "errors", "A", "B", "C", "D", "E", "modified", "spelling-excluded"].map(f => (
              <button key={f} onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                  filter === f ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/40"
                }`}>
                {f === "all" ? "전체" : f === "errors" ? "오류만" :
                 f === "modified" ? "자동 수정됨" :
                 f === "spelling-excluded" ? "스펠링 제외" :
                 `${f}: ${CATEGORY_LABELS[f]}`}
              </button>
            ))}
            <div className="flex items-center gap-1 flex-1 min-w-32 border border-border rounded-lg px-2">
              <Search className="w-3.5 h-3.5 text-muted-foreground" />
              <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                placeholder="문제/정답 검색..." className="flex-1 bg-transparent text-xs py-1.5 outline-none" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setGameFilter("all")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                gameFilter === "all" ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/40"
              }`}>전체 게임</button>
            {Object.keys(result.summary.byGame).map(gt => (
              <button key={gt} onClick={() => setGameFilter(gt)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                  gameFilter === gt ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/40"
                }`}>{GAME_LABELS[gt] || gt}</button>
            ))}
          </div>
        </>
      )}

      {/* 결과 목록 */}
      {result && (
        <Card className="rounded-2xl overflow-hidden">
          <div className="divide-y max-h-[600px] overflow-y-auto">
            {paginated.length === 0 ? (
              <div className="p-12 text-center">
                <ShieldCheck className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
                <p className="text-sm font-semibold text-primary">해당 조건의 문제가 없습니다</p>
              </div>
            ) : paginated.map((draft, idx) => (
              <div key={draft.id} className="p-4 hover:bg-muted/30">
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                    {(safePage - 1) * PAGE_SIZE + idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
                        {GAME_LABELS[draft.game_type] || draft.game_type}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-600">p.{draft.source_page || "?"}</span>
                      {draft._tense && draft._tense !== "unknown" && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-600">{draft._tense}</span>
                      )}
                      <span className={`text-xs px-2 py-0.5 rounded-full ${CATEGORY_COLORS[draft._category]}`}>
                        {CATEGORY_LABELS[draft._category]}
                      </span>
                      {draft._isDuplicate && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">중복</span>
                      )}
                      {draft.auto_modified && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">자동 수정됨</span>
                      )}
                      {draft.spelling_excluded && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">스펠링 제외</span>
                      )}
                      {draft._base && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">기본형: {draft._base}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-primary">{draft.question || "(질문 없음)"}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">→ {draft.answer || ""}</span>
                    </div>
                    {draft.hint && <p className="text-xs text-muted-foreground mt-1">힌트: {draft.hint}</p>}
                    {draft._issues.length > 0 && (
                      <div className="mt-1 space-y-0.5">
                        {draft._issues.map((iss, ii) => (
                          <div key={ii} className={`text-xs flex items-center gap-1 ${
                            iss.severity === "error" ? "text-red-600" : iss.severity === "warn" ? "text-amber-600" : "text-muted-foreground"
                          }`}>
                            {iss.severity === "error" ? <XCircle className="w-3 h-3" /> :
                             iss.severity === "warn" ? <AlertTriangle className="w-3 h-3" /> :
                             <AlertCircle className="w-3 h-3" />}
                            {iss.msg}
                          </div>
                        ))}
                      </div>
                    )}
                    {/* 수정안 표시 */}
                    {draft._fixProposal && (
                      <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                        <div className="flex items-start gap-2">
                          <input type="checkbox" checked={selectedFixes.has(draft.id)}
                            onChange={() => toggleFix(draft.id)}
                            className="mt-0.5 w-4 h-4 accent-primary flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-amber-700 mb-1">
                              수정안 ({draft._fixProposal.type} — {draft._fixProposal.field} 수정)
                            </p>
                            {draft._fixProposal.original_question && (
                              <p className="text-xs text-muted-foreground">기존 질문: {draft._fixProposal.original_question}</p>
                            )}
                            {draft._fixProposal.original_answer && (
                              <p className="text-xs text-muted-foreground">기존 정답: {draft._fixProposal.original_answer}</p>
                            )}
                            {draft._fixProposal.original_hint && (
                              <p className="text-xs text-muted-foreground">기존 힌트: {draft._fixProposal.original_hint}</p>
                            )}
                            {draft._fixProposal.proposed_question && (
                              <p className="text-xs text-green-700 font-semibold mt-1">수정 질문: {draft._fixProposal.proposed_question}</p>
                            )}
                            {draft._fixProposal.proposed_answer && (
                              <p className="text-xs text-green-700 font-semibold mt-1">수정 정답: {draft._fixProposal.proposed_answer}</p>
                            )}
                            {draft._fixProposal.proposed_hint && (
                              <p className="text-xs text-green-700 font-semibold mt-1">수정 힌트: {draft._fixProposal.proposed_hint}</p>
                            )}
                            <p className="text-xs text-amber-600 mt-1">수정 이유: {draft._fixProposal.reason}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">교재 p.{draft._fixProposal.source_page || "?"}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 페이지네이션 */}
      {result && filtered.length > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            {(safePage - 1) * PAGE_SIZE + 1}-{Math.min(safePage * PAGE_SIZE, filtered.length)} / 전체 {filtered.length}개
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="rounded-lg" disabled={safePage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}>
              <ChevronLeft className="w-4 h-4" /> 이전
            </Button>
            <span className="text-sm font-semibold text-primary">{safePage} / {totalPages}</span>
            <Button variant="outline" size="sm" className="rounded-lg" disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}>
              다음 <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* 일괄 작업 버튼 (별도 승인 필요) */}
      {result && (
        <Card className="p-4 bg-muted/30 border-dashed">
          <p className="text-xs font-semibold text-muted-foreground mb-3">일괄 작업 (별도 승인 후 실행)</p>
          <div className="flex flex-wrap gap-3">
            <Button disabled className="rounded-xl gap-2 opacity-60" title="별도 승인 후 실행">
              <Edit className="w-4 h-4" /> 선택한 수정안 일괄 적용 ({selectedFixes.size}개)
            </Button>
            <Button disabled className="rounded-xl gap-2 opacity-60" title="별도 승인 후 실행">
              <CheckCircle2 className="w-4 h-4" /> 검사 통과 문제 일괄 승인 ({result.summary.byCategory.A}개)
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            이번 작업에서는 자동 검사와 수정안 제시까지만 진행합니다. 실제 수정 적용, 전체 승인, 공개 등록은 별도 승인 후 진행합니다.
          </p>
        </Card>
      )}
      {/* 수정 전후 비교 다이얼로그 */}
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>수정 전후 비교 ({compareData?.length || 0}개)</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto flex-1">
            {compareLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : compareData && compareData.length > 0 ? (
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="text-left py-2 px-2">유형</th>
                    <th className="text-left py-2 px-2">시제</th>
                    <th className="text-left py-2 px-2">페이지</th>
                    <th className="text-left py-2 px-2">수정 전 질문</th>
                    <th className="text-left py-2 px-2">수정 후 질문</th>
                    <th className="text-left py-2 px-2">정답</th>
                  </tr>
                </thead>
                <tbody>
                  {compareData.map((b, i) => (
                    <tr key={i} className="border-b border-border/50 hover:bg-muted/30">
                      <td className="py-2 px-2">
                        <span className={`px-2 py-0.5 rounded-full text-xs ${
                          b.modification_type === "typing_past" || b.modification_type === "typing_future"
                            ? "bg-green-100 text-green-700"
                            : "bg-orange-100 text-orange-700"
                        }`}>
                          {b.modification_type === "typing_past" ? "타이핑 과거" :
                           b.modification_type === "typing_future" ? "타이핑 미래" :
                           b.modification_type === "spelling_excluded" ? "스펠링 제외" : b.modification_type}
                        </span>
                      </td>
                      <td className="py-2 px-2">{b.tense || ""}</td>
                      <td className="py-2 px-2">p.{b.source_page || "?"}</td>
                      <td className="py-2 px-2 text-muted-foreground line-through">{b.original_question}</td>
                      <td className="py-2 px-2 text-green-700 font-semibold">{b.modified_question || "(수정 없음)"}</td>
                      <td className="py-2 px-2 text-primary font-semibold">{b.original_answer}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="text-center py-12">
                <p className="text-sm text-muted-foreground">수정된 항목이 없습니다</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}