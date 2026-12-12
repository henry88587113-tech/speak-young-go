import React, { useState, useMemo, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Upload, Loader2, AlertCircle, CheckCircle2, XCircle, AlertTriangle,
  Search, FileSearch, Download, ChevronLeft, ChevronRight, ShieldCheck,
} from "lucide-react";

const CATEGORY_META = {
  "퀴즈 질문 정답 노출": {
    label: "퀴즈 질문 정답 노출",
    short: "정답노출",
    color: "bg-red-100 text-red-700",
    icon: "⚠️",
    desc: "timed-quiz 질문에 영어 동사가 그대로 노출되어 정답이 보임. 한국어 뜻으로 질문 재구성 필요.",
    canAutoFix: true,
  },
  "질문 모호성": {
    label: "질문 모호성",
    short: "모호성",
    color: "bg-amber-100 text-amber-700",
    icon: "❓",
    desc: "한국어 동사가 여러 영어 동사에 대응 가능. 교재 원본 확인 후 질문 개선 필요.",
    canAutoFix: false,
  },
  "스펠링 공백 처리": {
    label: "스펠링 공백 처리",
    short: "스펠링",
    color: "bg-blue-100 text-blue-700",
    icon: "🔤",
    desc: "공백 포함 정답(get dressed 등)은 스펠링 게임 출제 부적합. 이미 spelling_excluded 처리됨.",
    canAutoFix: false,
  },
  "교재 동의어 개별 확인": {
    label: "교재 동의어 개별 확인",
    short: "동의어",
    color: "bg-purple-100 text-purple-700",
    icon: "📖",
    desc: "한국어 동사가 교재에서 어떤 영어 동사에 대응하는지 원본 교재 페이지·행 확인 필요.",
    canAutoFix: false,
  },
};

const GAME_LABELS = {
  "typing": "타이핑",
  "spelling": "스펠링",
  "card-flip": "카드 뒤집기",
  "timed-quiz": "시간제한 퀴즈",
};

const PAGE_SIZE = 25;

// CSV 파서 (quoted fields 지원)
const parseCSV = (text) => {
  const lines = text.split(/\r?\n/);
  if (lines.length < 2) return { headers: [], rows: [] };
  const parseLine = (line) => {
    const cells = [];
    let cur = "";
    let inQ = false;
    for (const ch of line) {
      if (ch === '"') { inQ = !inQ; }
      else if (ch === ',' && !inQ) { cells.push(cur); cur = ""; }
      else cur += ch;
    }
    cells.push(cur);
    return cells;
  };
  const headers = parseLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const cells = parseLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => { row[h] = cells[idx] || ""; });
    rows.push(row);
  }
  return { headers, rows };
};

// hint 필드에서 한국어 뜻 추출 (예: "쓰다 | 현재형(동사원형)" → "쓰다")
const extractKoreanFromHint = (hint) => {
  if (!hint) return "";
  const parts = hint.split("|");
  return parts[0].trim();
};

// timed-quiz 질문에서 영어 동사 추출 (예: "write — 현재형..." → "write")
const extractVerbFromQuestion = (question) => {
  if (!question) return "";
  const m = question.match(/^([a-zA-Z\s]+)\s*—/);
  return m ? m[1].trim() : "";
};

// timed-quiz 수정안 생성: 영어 동사 → 한국어 뜻
const buildTimedQuizFix = (draft) => {
  if (!draft || !draft.question) return null;
  const verb = extractVerbFromQuestion(draft.question);
  if (!verb) return null;
  const korean = extractKoreanFromHint(draft.hint);
  if (!korean) return null;
  // 질문에서 영어 동사를 한국어 뜻으로 교체
  const proposedQuestion = draft.question.replace(
    new RegExp(`^${verb.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*—`),
    `${korean} —`
  );
  if (proposedQuestion === draft.question) return null;
  return {
    type: "timed_quiz_answer_hidden",
    field: "question",
    original_question: draft.question,
    proposed_question: proposedQuestion,
    reason: `질문에 영어 동사 "${verb}"가 노출되어 정답이 됨. hint의 한국어 뜻 "${korean}"으로 교체.`,
  };
};

export default function ExternalReviewPanel({ batchId }) {
  const [csvData, setCsvData] = useState(null);
  const [csvFileName, setCsvFileName] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState(null);
  const [dbDrafts, setDbDrafts] = useState({});
  const [isLoadingDb, setIsLoadingDb] = useState(false);
  const [dbError, setDbError] = useState(null);
  const [dbLoaded, setDbLoaded] = useState(false);
  const [filter, setFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [compareOpen, setCompareOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState(null);

  // CSV 파일 파싱
  const handleFileUpload = useCallback(async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsParsing(true);
    setParseError(null);
    setCsvData(null);
    setDbLoaded(false);
    setDbDrafts({});
    try {
      const text = await file.text();
      const { headers, rows } = parseCSV(text);
      if (!headers.includes("초안 ID")) {
        throw new Error("CSV에 '초안 ID' 컬럼이 없습니다. 올바른 검토 파일인지 확인해주세요.");
      }
      setCsvData({ headers, rows });
      setCsvFileName(file.name);
    } catch (e) {
      setParseError(e?.message || String(e));
    } finally {
      setIsParsing(false);
    }
  }, []);

  // DB에서 초안 데이터 로드
  const loadDraftsFromDb = useCallback(async () => {
    if (!csvData || csvData.rows.length === 0) return;
    setIsLoadingDb(true);
    setDbError(null);
    try {
      const allIds = csvData.rows.map(r => r["초안 ID"]).filter(Boolean);
      const allDrafts = [];
      // 500개씩 분할 조회
      for (let i = 0; i < allIds.length; i += 500) {
        const chunk = allIds.slice(i, i + 500);
        const res = await base44.entities.AIContentDraft.filter(
          { id: { $in: chunk } },
          { limit: 500, fields: [
            "id", "game_type", "question", "answer", "hint", "tense",
            "source_page", "original_text", "review_status", "auto_modified",
            "spelling_excluded", "batch_id",
          ]}
        );
        const items = res.items || res;
        allDrafts.push(...items);
      }
      const map = {};
      for (const d of allDrafts) { map[d.id] = d; }
      setDbDrafts(map);
      setDbLoaded(true);
    } catch (e) {
      setDbError(e?.message || String(e));
    } finally {
      setIsLoadingDb(false);
    }
  }, [csvData]);

  // 수정안 생성
  const fixProposals = useMemo(() => {
    if (!csvData || !dbLoaded) return [];
    const proposals = [];
    for (const row of csvData.rows) {
      const draftId = row["초안 ID"];
      const draft = dbDrafts[draftId];
      const category = row["검토 분류"];
      const meta = CATEGORY_META[category];

      const baseItem = {
        csvRow: row,
        draftId,
        draft,
        category,
        meta,
        found: !!draft,
        recommended: row["권장 확인·조치"] || "",
      };

      if (!draft) {
        proposals.push({ ...baseItem, fixProposal: null, fixStatus: "not_found" });
        continue;
      }

      // timed-quiz 정답 노출 → 자동 수정안 생성
      if (category === "퀴즈 질문 정답 노출") {
        const fix = buildTimedQuizFix(draft);
        proposals.push({
          ...baseItem,
          fixProposal: fix,
          fixStatus: fix ? "auto_fixable" : "no_fix",
        });
      }
      // 스펠링 공백 처리 → 이미 excluded 확인
      else if (category === "스펠링 공백 처리") {
        proposals.push({
          ...baseItem,
          fixProposal: draft.spelling_excluded ? {
            type: "spelling_already_excluded",
            field: "spelling_excluded",
            reason: "이미 spelling_excluded=true 처리됨. 추가 수정 불필요.",
          } : {
            type: "spelling_needs_exclusion",
            field: "spelling_excluded",
            reason: "spelling_excluded=false. 공백 포함 정답이므로 excluded 처리 권장.",
          },
          fixStatus: draft.spelling_excluded ? "already_done" : "needs_exclusion",
        });
      }
      // 질문 모호성 → 수동 검토 필요
      else if (category === "질문 모호성") {
        proposals.push({
          ...baseItem,
          fixProposal: {
            type: "manual_review_ambiguity",
            field: "question",
            reason: "한국어 동사가 여러 영어 동사에 대응 가능. 교재 원본 확인 후 질문 개선 필요.",
          },
          fixStatus: "manual_review",
        });
      }
      // 교재 동의어 → 수동 검토 필요
      else if (category === "교재 동의어 개별 확인") {
        proposals.push({
          ...baseItem,
          fixProposal: {
            type: "manual_review_synonym",
            field: "question",
            reason: `교재 p.${row["교재 페이지"]} row.${row["교재 행"]}의 원본 동사 확인 필요. 임의 수정 금지.`,
          },
          fixStatus: "manual_review",
        });
      }
      else {
        proposals.push({ ...baseItem, fixProposal: null, fixStatus: "no_fix" });
      }
    }
    return proposals;
  }, [csvData, dbDrafts, dbLoaded]);

  // 통계
  const stats = useMemo(() => {
    if (fixProposals.length === 0) return null;
    const byCategory = {};
    const byStatus = {};
    const byGame = {};
    for (const p of fixProposals) {
      byCategory[p.category] = (byCategory[p.category] || 0) + 1;
      byStatus[p.fixStatus] = (byStatus[p.fixStatus] || 0) + 1;
      if (p.draft) {
        byGame[p.draft.game_type] = (byGame[p.draft.game_type] || 0) + 1;
      }
    }
    return {
      total: fixProposals.length,
      found: fixProposals.filter(p => p.found).length,
      notFound: fixProposals.filter(p => !p.found).length,
      autoFixable: fixProposals.filter(p => p.fixStatus === "auto_fixable").length,
      alreadyDone: fixProposals.filter(p => p.fixStatus === "already_done").length,
      needsExclusion: fixProposals.filter(p => p.fixStatus === "needs_exclusion").length,
      manualReview: fixProposals.filter(p => p.fixStatus === "manual_review").length,
      byCategory,
      byStatus,
      byGame,
    };
  }, [fixProposals]);

  // 필터링
  const filtered = useMemo(() => {
    if (fixProposals.length === 0) return [];
    let r = fixProposals;
    if (filter === "auto_fixable") r = r.filter(p => p.fixStatus === "auto_fixable");
    else if (filter === "manual_review") r = r.filter(p => p.fixStatus === "manual_review");
    else if (filter === "already_done") r = r.filter(p => p.fixStatus === "already_done");
    else if (filter === "not_found") r = r.filter(p => p.fixStatus === "not_found");
    else if (filter !== "all") r = r.filter(p => p.category === filter);
    if (searchTerm) {
      const t = searchTerm.toLowerCase();
      r = r.filter(p =>
        (p.draft?.question || "").toLowerCase().includes(t) ||
        (p.draft?.answer || "").toLowerCase().includes(t) ||
        (p.draftId || "").toLowerCase().includes(t)
      );
    }
    return r;
  }, [fixProposals, filter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // 수정안 CSV 내보내기
  const handleExportFixProposals = () => {
    if (fixProposals.length === 0) return;
    setIsExporting(true);
    setExportMsg(null);
    try {
      const headers = [
        "초안ID", "검토분류", "게임", "시제", "교재페이지", "교재행",
        "현재질문", "현재정답", "수정상태", "수정필드", "수정안_수정전질문",
        "수정안_수정후질문", "수정사유", "권장확인조치", "DB연결",
      ];
      const rows = fixProposals.map(p => {
        const fix = p.fixProposal;
        return [
          p.draftId || "",
          p.category || "",
          p.draft?.game_type || p.csvRow["게임"] || "",
          p.draft?.tense || p.csvRow["시제"] || "",
          p.csvRow["교재 페이지"] || p.draft?.source_page || "",
          p.csvRow["교재 행"] || "",
          p.draft?.question || p.csvRow["현재 질문"] || "",
          p.draft?.answer || p.csvRow["정답"] || "",
          p.fixStatus || "",
          fix?.field || "",
          fix?.original_question || "",
          fix?.proposed_question || "",
          fix?.reason || "",
          p.recommended || "",
          p.found ? "Y" : "N",
        ];
      });
      const escapeCSV = (val) => {
        if (val == null) return "";
        const s = String(val);
        if (s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
          return `"${s.replace(/"/g, '""')}"`;
        }
        return s;
      };
      const csv = [headers, ...rows].map(r => r.map(escapeCSV).join(",")).join("\n");
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fix_proposals_276_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setExportMsg(`${fixProposals.length}개 수정안 CSV 내보내기 완료`);
    } catch (e) {
      setExportMsg(`내보내기 실패: ${e?.message || String(e)}`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 안내 카드 */}
      <Card className="p-4 bg-blue-50 border-blue-200">
        <div className="flex items-start gap-2">
          <ShieldCheck className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-blue-700 text-sm mb-1">외부 검수 CSV 연결 · 수정안 작성 (안전 모드)</p>
            <p className="text-xs text-blue-600">
              첨부한 검토 CSV 276개를 기존 AIContentDraft 초안 ID와 연결하여 수정안을 작성합니다.
              이 패널은 수정안 제시까지만 진행하며, 실제 DB 수정·삭제·승인·등록은 수행하지 않습니다.
            </p>
          </div>
        </div>
      </Card>

      {/* CSV 업로드 */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white cursor-pointer hover:bg-primary/90 text-sm font-semibold">
            <Upload className="w-4 h-4" />
            검토 CSV 업로드
            <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" disabled={isParsing} />
          </label>
          {csvFileName && (
            <span className="text-xs text-muted-foreground">
              파일: <span className="font-semibold text-primary">{csvFileName}</span>
              {csvData && <span className="ml-2">· {csvData.rows.length}행</span>}
            </span>
          )}
          {csvData && !dbLoaded && (
            <Button onClick={loadDraftsFromDb} disabled={isLoadingDb} className="rounded-xl gap-2">
              {isLoadingDb ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSearch className="w-4 h-4" />}
              {isLoadingDb ? "DB 연결 중..." : "기존 초안과 연결"}
            </Button>
          )}
          {dbLoaded && stats && (
            <Button onClick={handleExportFixProposals} disabled={isExporting} variant="outline" className="rounded-xl gap-2">
              {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              수정안 CSV 내보내기
            </Button>
          )}
        </div>
        {parseError && (
          <div className="mt-3 p-3 bg-red-50 rounded-lg flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-red-600">{parseError}</p>
          </div>
        )}
        {dbError && (
          <div className="mt-3 p-3 bg-red-50 rounded-lg flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-red-600">DB 연결 실패: {dbError}</p>
          </div>
        )}
        {exportMsg && (
          <div className="mt-3 p-3 bg-green-50 rounded-lg flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-green-700">{exportMsg}</p>
          </div>
        )}
      </Card>

      {/* 통계 */}
      {dbLoaded && stats && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card className="p-3 text-center">
              <p className="text-2xl font-black text-primary">{stats.total}</p>
              <p className="text-xs text-muted-foreground">전체 검토 대상</p>
            </Card>
            <Card className="p-3 text-center">
              <p className="text-2xl font-black text-green-600">{stats.autoFixable}</p>
              <p className="text-xs text-muted-foreground">자동 수정 가능</p>
            </Card>
            <Card className="p-3 text-center">
              <p className="text-2xl font-black text-amber-600">{stats.manualReview}</p>
              <p className="text-xs text-muted-foreground">수동 검토 필요</p>
            </Card>
            <Card className="p-3 text-center">
              <p className="text-2xl font-black text-blue-600">{stats.alreadyDone}</p>
              <p className="text-xs text-muted-foreground">이미 처리됨</p>
            </Card>
          </div>

          {/* 카테고리별 요약 */}
          <Card className="p-4 overflow-x-auto">
            <h3 className="text-sm font-bold text-primary mb-3">검토 분류별 수정안 현황</h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="text-left py-2 px-2">검토 분류</th>
                  <th className="text-center py-2 px-2">건수</th>
                  <th className="text-center py-2 px-2">자동수정가능</th>
                  <th className="text-center py-2 px-2">수동검토</th>
                  <th className="text-center py-2 px-2">이미처리</th>
                  <th className="text-center py-2 px-2">DB연결안됨</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(CATEGORY_META).map(([cat, meta]) => {
                  const count = stats.byCategory[cat] || 0;
                  const catItems = fixProposals.filter(p => p.category === cat);
                  const autoFixable = catItems.filter(p => p.fixStatus === "auto_fixable").length;
                  const manual = catItems.filter(p => p.fixStatus === "manual_review").length;
                  const done = catItems.filter(p => p.fixStatus === "already_done").length;
                  const notFound = catItems.filter(p => p.fixStatus === "not_found").length;
                  return (
                    <tr key={cat} className="border-b border-border/50 hover:bg-muted/30">
                      <td className="py-2 px-2">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${meta.color} font-semibold`}>
                          {meta.icon} {meta.label}
                        </span>
                      </td>
                      <td className="text-center py-2 px-2 font-bold">{count}</td>
                      <td className="text-center py-2 px-2 text-green-600 font-semibold">{autoFixable || "—"}</td>
                      <td className="text-center py-2 px-2 text-amber-600 font-semibold">{manual || "—"}</td>
                      <td className="text-center py-2 px-2 text-blue-600 font-semibold">{done || "—"}</td>
                      <td className="text-center py-2 px-2 text-red-600 font-semibold">{notFound || "—"}</td>
                    </tr>
                  );
                })}
                <tr className="border-t-2 border-border font-bold bg-muted/20">
                  <td className="py-2 px-2">합계</td>
                  <td className="text-center py-2 px-2">{stats.total}</td>
                  <td className="text-center py-2 px-2 text-green-600">{stats.autoFixable}</td>
                  <td className="text-center py-2 px-2 text-amber-600">{stats.manualReview}</td>
                  <td className="text-center py-2 px-2 text-blue-600">{stats.alreadyDone}</td>
                  <td className="text-center py-2 px-2 text-red-600">{stats.notFound}</td>
                </tr>
              </tbody>
            </table>
          </Card>

          {/* 게임별 분포 */}
          <Card className="p-4">
            <h3 className="text-sm font-bold text-primary mb-3">게임 유형별 분포</h3>
            <div className="flex flex-wrap gap-3">
              {Object.entries(stats.byGame).map(([gt, cnt]) => (
                <span key={gt} className="text-xs px-3 py-1.5 rounded-full bg-primary/10 text-primary font-semibold">
                  {GAME_LABELS[gt] || gt}: {cnt}개
                </span>
              ))}
            </div>
          </Card>
        </>
      )}

      {/* 필터 + 검색 */}
      {dbLoaded && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setFilter("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                filter === "all" ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/40"
              }`}>전체 ({stats.total})</button>
            <button onClick={() => setFilter("auto_fixable")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                filter === "auto_fixable" ? "bg-green-600 text-white border-green-600" : "border-border text-muted-foreground hover:border-green-400"
              }`}>자동 수정 가능 ({stats.autoFixable})</button>
            <button onClick={() => setFilter("manual_review")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                filter === "manual_review" ? "bg-amber-500 text-white border-amber-500" : "border-border text-muted-foreground hover:border-amber-400"
              }`}>수동 검토 ({stats.manualReview})</button>
            <button onClick={() => setFilter("already_done")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                filter === "already_done" ? "bg-blue-600 text-white border-blue-600" : "border-border text-muted-foreground hover:border-blue-400"
              }`}>이미 처리됨 ({stats.alreadyDone})</button>
            {stats.notFound > 0 && (
              <button onClick={() => setFilter("not_found")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                  filter === "not_found" ? "bg-red-600 text-white border-red-600" : "border-border text-muted-foreground hover:border-red-400"
                }`}>DB 연결 안됨 ({stats.notFound})</button>
            )}
            {Object.entries(CATEGORY_META).map(([cat, meta]) => (
              <button key={cat} onClick={() => setFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                  filter === cat ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/40"
                }`}>{meta.icon} {meta.short} ({stats.byCategory[cat] || 0})</button>
            ))}
            <div className="flex items-center gap-1 flex-1 min-w-32 border border-border rounded-lg px-2">
              <Search className="w-3.5 h-3.5 text-muted-foreground" />
              <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                placeholder="질문/정답/ID 검색..." className="flex-1 bg-transparent text-xs py-1.5 outline-none" />
            </div>
          </div>

          {/* 수정안 목록 */}
          <Card className="rounded-2xl overflow-hidden">
            <div className="divide-y max-h-[600px] overflow-y-auto">
              {paginated.length === 0 ? (
                <div className="p-12 text-center">
                  <ShieldCheck className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
                  <p className="text-sm font-semibold text-primary">해당 조건의 수정안이 없습니다</p>
                </div>
              ) : paginated.map((item, idx) => (
                <div key={item.draftId || idx} className="p-4 hover:bg-muted/30">
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                      {(safePage - 1) * PAGE_SIZE + idx + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      {/* 헤더 라인 */}
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        {item.meta && (
                          <span className={`text-xs px-2 py-0.5 rounded-full ${item.meta.color} font-semibold`}>
                            {item.meta.icon} {item.meta.label}
                        </span>
                        )}
                        {item.draft && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
                            {GAME_LABELS[item.draft.game_type] || item.draft.game_type}
                          </span>
                        )}
                        {item.draft?.tense && item.draft.tense !== "none" && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-600">{item.draft.tense}</span>
                        )}
                        {item.csvRow["교재 페이지"] && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-600">
                            p.{item.csvRow["교재 페이지"]} r.{item.csvRow["교재 행"]}
                          </span>
                        )}
                        {/* 수정 상태 배지 */}
                        {item.fixStatus === "auto_fixable" && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-semibold">자동 수정 가능</span>
                        )}
                        {item.fixStatus === "manual_review" && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold">수동 검토 필요</span>
                        )}
                        {item.fixStatus === "already_done" && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-semibold">이미 처리됨</span>
                        )}
                        {item.fixStatus === "needs_exclusion" && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-semibold">제외 처리 필요</span>
                        )}
                        {item.fixStatus === "not_found" && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold">DB에 없음</span>
                        )}
                      </div>

                      {/* 현재 질문/정답 */}
                      {item.draft ? (
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="text-sm font-semibold text-primary">
                            {item.draft.question || "(질문 없음)"}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                            → {item.draft.answer || ""}
                          </span>
                        </div>
                      ) : (
                        <p className="text-sm text-red-600 mb-1">
                          DB에서 초안을 찾을 수 없음 (ID: {item.draftId})
                        </p>
                      )}

                      {/* 수정안 표시 */}
                      {item.fixProposal && item.fixProposal.type === "timed_quiz_answer_hidden" && (
                        <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                          <p className="text-xs font-bold text-green-700 mb-1">
                            ✏️ 수정안: 질문에서 정답 노출 제거
                          </p>
                          <div className="space-y-1">
                            <p className="text-xs text-muted-foreground">
                              <span className="font-semibold text-red-600">수정 전:</span> {item.fixProposal.original_question}
                            </p>
                            <p className="text-xs text-green-700 font-semibold">
                              <span className="font-semibold">수정 후:</span> {item.fixProposal.proposed_question}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">{item.fixProposal.reason}</p>
                          </div>
                        </div>
                      )}

                      {item.fixProposal && item.fixProposal.type === "spelling_already_excluded" && (
                        <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                          <p className="text-xs font-bold text-blue-700">
                            ✅ {item.fixProposal.reason}
                          </p>
                        </div>
                      )}

                      {item.fixProposal && item.fixProposal.type === "spelling_needs_exclusion" && (
                        <div className="mt-2 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                          <p className="text-xs font-bold text-orange-700">
                            ⚠️ {item.fixProposal.reason}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            정답: "{item.draft?.answer}" (공백 포함)
                          </p>
                        </div>
                      )}

                      {item.fixProposal && (item.fixProposal.type === "manual_review_ambiguity" || item.fixProposal.type === "manual_review_synonym") && (
                        <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                          <p className="text-xs font-bold text-amber-700 mb-1">
                            🔍 {item.fixProposal.type === "manual_review_ambiguity" ? "질문 모호성 검토" : "교재 동의어 확인"}
                          </p>
                          <p className="text-xs text-muted-foreground">{item.fixProposal.reason}</p>
                          <p className="text-xs text-amber-600 mt-1 font-semibold">권장: {item.recommended}</p>
                          <p className="text-xs text-red-600 mt-1">⚠️ 임의 수정 금지 · 교재 원본 확인 후 수동 수정</p>
                        </div>
                      )}

                      {/* hint 정보 */}
                      {item.draft?.hint && (
                        <p className="text-xs text-muted-foreground mt-1">힌트: {item.draft.hint}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* 페이지네이션 */}
          {filtered.length > PAGE_SIZE && (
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

          {/* 안전 안내 */}
          <Card className="p-4 bg-amber-50 border-amber-200 border-dashed">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-amber-700 mb-1">안전 조건 · 이 패널이 수행하지 않는 작업</p>
                <ul className="text-xs text-amber-600 space-y-0.5">
                  <li>• 첨부 CSV를 새로운 문제로 등록하지 않음</li>
                  <li>• 기존 초안 삭제 금지</li>
                  <li>• 기존 정답 임의 변경 금지</li>
                  <li>• 기존 게임 채점·점수·랭킹·학습이력 수정 금지</li>
                  <li>• 자동 승인 금지</li>
                  <li>• GameContent 공개 등록 금지</li>
                  <li>• PDF 교재 문제 전용 모드 변경 금지</li>
                </ul>
                <p className="text-xs text-amber-700 mt-2 font-semibold">
                  실제 데이터 수정은 별도 승인 후 진행됩니다.
                </p>
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}