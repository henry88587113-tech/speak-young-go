import React, { useState, useMemo, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  CheckCircle2, XCircle, Edit, FileCheck, Loader2, AlertCircle, Search, Upload,
  ChevronLeft, ChevronRight, AlertTriangle
} from "lucide-react";

const GAME_LABELS = {
  "image-click": "🖼️ 이미지 클릭",
  "card-flip": "🃏 카드 뒤집기",
  "typing": "⌨️ 타이핑",
  "spelling": "🔤 스펠링",
  "fill-blank": "📝 빈칸 채우기",
  "sentence-order": "📖 문장 순서",
  "pattern": "🔄 패턴 변환",
  "timed-quiz": "⏱️ 시간제한 퀴즈",
  "pattern-expansion": "📈 문장 확장",
  "shadowing": "🎤 따라 말하기",
};

const STATUS_COLORS = {
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

const STATUS_LABELS = {
  pending: "검수 대기",
  approved: "승인됨",
  rejected: "제외됨",
};

const PAGE_SIZE = 30;

export default function DraftReviewPanel({ batchId, onRegisterComplete }) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("pending");
  const [gameTypeFilter, setGameTypeFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [registerResult, setRegisterResult] = useState(null);
  const [registering, setRegistering] = useState(false);

  const { data: drafts = [], isLoading, error } = useQuery({
    queryKey: ["ai-drafts", batchId, filter],
    queryFn: async () => {
      const query = { batch_id: batchId };
      if (filter !== "all") query.review_status = filter;
      const { items } = await base44.entities.AIContentDraft.filter(query, {
        sort: "-created_date",
        limit: 2000,
        fields: [
          "id", "game_type", "question", "answer", "hint", "example",
          "example_translation", "pronunciation", "korean_pronunciation",
          "source_page", "tense", "is_supplemented", "review_status",
          "registered", "validation_results", "original_text",
          "step1_ko", "step1_en", "step2_ko", "step2_en",
          "step3_ko", "step3_en", "step4_ko", "step4_en",
          "step5_ko", "step5_en"
        ]
      });
      return items || [];
    },
    enabled: !!batchId,
  });

  const { data: stats } = useQuery({
    queryKey: ["ai-draft-stats-v2", batchId],
    queryFn: async () => {
      const [total, pending, approved, rejected] = await Promise.all([
        base44.entities.AIContentDraft.count({ batch_id: batchId }),
        base44.entities.AIContentDraft.count({ batch_id: batchId, review_status: "pending" }),
        base44.entities.AIContentDraft.count({ batch_id: batchId, review_status: "approved" }),
        base44.entities.AIContentDraft.count({ batch_id: batchId, review_status: "rejected" }),
      ]);
      return { total, pending, approved, rejected, registered: 0 };
    },
    enabled: !!batchId,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.AIContentDraft.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-drafts"] });
      queryClient.invalidateQueries({ queryKey: ["ai-draft-stats-v2"] });
      setEditTarget(null);
    },
  });

  const handleApprove = (draft) => updateMutation.mutate({ id: draft.id, data: { review_status: 'approved' } });
  const handleReject = (draft) => updateMutation.mutate({ id: draft.id, data: { review_status: 'rejected' } });

  const handleEdit = (draft) => {
    setEditTarget(draft);
    setEditForm({
      question: draft.question || '', answer: draft.answer || '',
      hint: draft.hint || '', example: draft.example || '',
      example_translation: draft.example_translation || '',
      pronunciation: draft.pronunciation || '',
      korean_pronunciation: draft.korean_pronunciation || '',
      step1_ko: draft.step1_ko || '', step1_en: draft.step1_en || '',
      step2_ko: draft.step2_ko || '', step2_en: draft.step2_en || '',
      step3_ko: draft.step3_ko || '', step3_en: draft.step3_en || '',
      step4_ko: draft.step4_ko || '', step4_en: draft.step4_en || '',
      step5_ko: draft.step5_ko || '', step5_en: draft.step5_en || '',
    });
  };

  const handleSaveEdit = () => {
    if (!editTarget) return;
    updateMutation.mutate({ id: editTarget.id, data: editForm });
  };

  const handleRegister = async () => {
    setRegistering(true);
    setRegisterResult(null);
    try {
      const res = await base44.functions.invoke("registerApprovedContent", { batch_id: batchId });
      setRegisterResult(res.data);
      queryClient.invalidateQueries({ queryKey: ["ai-drafts"] });
      queryClient.invalidateQueries({ queryKey: ["ai-draft-stats-v2"] });
      onRegisterComplete?.(res.data);
    } catch (e) {
      setRegisterResult({ error: e?.message || String(e) });
    } finally {
      setRegistering(false);
    }
  };

  // 게임 유형별 카운트
  const gameTypeCounts = useMemo(() => {
    const counts = {};
    drafts.forEach(d => {
      const gt = d.game_type || 'unknown';
      counts[gt] = (counts[gt] || 0) + 1;
    });
    return counts;
  }, [drafts]);

  // 게임 유형 + 검색어 필터
  const filtered = useMemo(() => {
    let result = drafts;
    if (gameTypeFilter !== "all") {
      result = result.filter(d => d.game_type === gameTypeFilter);
    }
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(d =>
        (d.question || '').toLowerCase().includes(term) ||
        (d.answer || '').toLowerCase().includes(term)
      );
    }
    return result;
  }, [drafts, gameTypeFilter, searchTerm]);

  // 필터/검색 변경 시 페이지 리셋
  useEffect(() => {
    setCurrentPage(1);
  }, [filter, gameTypeFilter, searchTerm, batchId]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginated = filtered.slice(
    (safeCurrentPage - 1) * PAGE_SIZE,
    safeCurrentPage * PAGE_SIZE
  );

  if (!batchId) {
    return (
      <Card className="p-12 text-center">
        <FileCheck className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
        <p className="text-sm font-semibold text-primary mb-1">검수할 배치를 선택해주세요</p>
        <p className="text-xs text-muted-foreground">문제 생성 탭에서 새로 생성하거나 배치 목록에서 선택해주세요</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <Card className="p-6 bg-red-50 border-red-200">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-red-700 text-sm">데이터 조회 실패</p>
              <p className="text-xs text-red-600 mt-1">{error?.message || String(error)}</p>
              <p className="text-xs text-red-500 mt-2">배치 목록에서 다시 선택해주세요.</p>
            </div>
          </div>
        </Card>
      )}

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <Card className="p-3 text-center"><p className="text-xs text-muted-foreground">전체</p><p className="text-xl font-bold text-primary">{stats.total}</p></Card>
          <Card className="p-3 text-center"><p className="text-xs text-muted-foreground">검수 대기</p><p className="text-xl font-bold text-amber-600">{stats.pending}</p></Card>
          <Card className="p-3 text-center"><p className="text-xs text-muted-foreground">승인됨</p><p className="text-xl font-bold text-green-600">{stats.approved}</p></Card>
          <Card className="p-3 text-center"><p className="text-xs text-muted-foreground">제외됨</p><p className="text-xl font-bold text-red-600">{stats.rejected}</p></Card>
          <Card className="p-3 text-center"><p className="text-xs text-muted-foreground">등록 완료</p><p className="text-xl font-bold text-blue-600">{stats.registered}</p></Card>
        </div>
      )}

      {/* 게임 유형 필터 */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setGameTypeFilter("all")}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
            gameTypeFilter === "all" ? 'bg-primary text-white border-primary' : 'border-border text-muted-foreground hover:border-primary/40'
          }`}
        >
          전체 게임 ({filtered.length})
        </button>
        {Object.entries(GAME_LABELS).map(([gt, label]) => {
          const count = gameTypeCounts[gt] || 0;
          if (count === 0) return null;
          return (
            <button
              key={gt}
              onClick={() => setGameTypeFilter(gt)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                gameTypeFilter === gt ? 'bg-primary text-white border-primary' : 'border-border text-muted-foreground hover:border-primary/40'
              }`}
            >
              {label} ({count})
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-2">
          {['all', 'pending', 'approved', 'rejected'].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
                filter === f ? 'bg-primary text-white border-primary' : 'border-border text-muted-foreground hover:border-primary/40'
              }`}>
              {f === 'all' ? '전체' : STATUS_LABELS[f] || f}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-1 min-w-40 border border-border rounded-xl px-3">
          <Search className="w-4 h-4 text-muted-foreground" />
          <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
            placeholder="문제/정답 검색..."
            className="flex-1 bg-transparent text-sm py-2 outline-none" />
        </div>
        {stats?.approved > 0 && (
          <Button onClick={handleRegister} disabled={registering} className="rounded-xl bg-green-600 hover:bg-green-700 text-white gap-2">
            {registering ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {registering ? "등록 중..." : `승인된 ${stats.approved}문제 등록`}
          </Button>
        )}
      </div>

      {registerResult && (
        <Card className={`p-4 ${registerResult.error ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
          {registerResult.error ? (
            <p className="text-sm text-red-600">등록 실패: {registerResult.error}</p>
          ) : (
            <div className="text-sm">
              <p className="font-bold text-green-700">등록 완료!</p>
              <p className="text-green-600">성공 {registerResult.success ?? 0}개 · 중복 제외 {registerResult.duplicate ?? 0}개 · 오류 {registerResult.error ?? 0}개</p>
            </div>
          )}
        </Card>
      )}

      <Card className="rounded-2xl overflow-hidden">
        <div className="divide-y max-h-[600px] overflow-y-auto">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">
              <Loader2 className="w-6 h-6 mx-auto mb-2 animate-spin" />
              불러오는 중...
            </div>
          ) : error ? (
            <div className="p-8 text-center">
              <AlertCircle className="w-10 h-10 mx-auto mb-3 text-red-400" />
              <p className="text-sm font-semibold text-red-600">데이터를 불러오지 못했습니다</p>
            </div>
          ) : paginated.length === 0 ? (
            <div className="p-12 text-center">
              <FileCheck className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
              <p className="text-sm font-semibold text-primary">검수할 문제가 없습니다</p>
            </div>
          ) : paginated.map((draft, idx) => {
            let validation = null;
            try {
              validation = draft.validation_results ? JSON.parse(draft.validation_results) : null;
            } catch {}
            const issues = Array.isArray(validation?.issues) ? validation.issues : [];
            return (
              <div key={draft.id} className="p-4 hover:bg-muted/30">
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                    {(safeCurrentPage - 1) * PAGE_SIZE + idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
                        {GAME_LABELS[draft.game_type] || draft.game_type}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-600">p.{draft.source_page || '?'}</span>
                      {draft.tense && draft.tense !== 'none' && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-600">{draft.tense}</span>
                      )}
                      {draft.is_supplemented && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-600">보충</span>
                      )}
                      <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[draft.review_status] || ''}`}>
                        {STATUS_LABELS[draft.review_status] || draft.review_status}
                      </span>
                      {draft.registered && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">✓ 등록됨</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-primary">{draft.question || '(데이터 없음)'}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">→ {draft.answer || ''}</span>
                    </div>
                    {draft.hint && <p className="text-xs text-muted-foreground mt-1">힌트: {draft.hint}</p>}
                    {draft.example && (
                      <p className="text-xs text-muted-foreground mt-1">예문: {draft.example}{draft.example_translation && ` — ${draft.example_translation}`}</p>
                    )}
                    {draft.original_text && (
                      <p className="text-xs text-muted-foreground/70 mt-1 italic">원문: {draft.original_text}</p>
                    )}
                    {validation && !validation.valid && issues.length > 0 && (
                      <div className="flex items-center gap-1 mt-1 text-xs text-amber-600">
                        <AlertCircle className="w-3 h-3" /> {issues.join(', ')}
                      </div>
                    )}
                  </div>
                  {!draft.registered && (
                    <div className="flex gap-1 flex-shrink-0">
                      <button onClick={() => handleEdit(draft)} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="수정">
                        <Edit className="w-4 h-4" />
                      </button>
                      {draft.review_status !== 'approved' && (
                        <button onClick={() => handleApprove(draft)} className="p-1.5 rounded-lg text-muted-foreground hover:text-green-600 hover:bg-green-50 transition-colors" title="승인">
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      )}
                      {draft.review_status !== 'rejected' && (
                        <button onClick={() => handleReject(draft)} className="p-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50 transition-colors" title="제외">
                          <XCircle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 페이지네이션 */}
      {filtered.length > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-4 pt-2">
          <p className="text-xs text-muted-foreground">
            {safeCurrentPage * PAGE_SIZE - PAGE_SIZE + 1}-{Math.min(safeCurrentPage * PAGE_SIZE, filtered.length)} / 전체 {filtered.length}개
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-lg"
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            >
              <ChevronLeft className="w-4 h-4" /> 이전
            </Button>
            <span className="text-sm font-semibold text-primary">
              {safeCurrentPage} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="rounded-lg"
              disabled={safeCurrentPage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            >
              다음 <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      <Dialog open={!!editTarget} onOpenChange={() => setEditTarget(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>문제 수정</DialogTitle></DialogHeader>
          {editTarget && (
            <div className="space-y-3">
              <div className="bg-muted rounded-xl p-3 text-sm">
                <span className="font-semibold text-primary">{GAME_LABELS[editTarget.game_type]}</span>
                <span className="text-muted-foreground ml-2">p.{editTarget.source_page}</span>
              </div>
              {editTarget.game_type === 'pattern-expansion' ? (
                <div className="space-y-2">
                  {[1, 2, 3, 4, 5].map(step => (
                    <div key={step} className="grid grid-cols-2 gap-2">
                      <Input value={editForm[`step${step}_ko`] || ''}
                        onChange={e => setEditForm(f => ({ ...f, [`step${step}_ko`]: e.target.value }))}
                        placeholder={`Step ${step} 한국어`} className="rounded-xl" />
                      <Input value={editForm[`step${step}_en`] || ''}
                        onChange={e => setEditForm(f => ({ ...f, [`step${step}_en`]: e.target.value }))}
                        placeholder={`Step ${step} 영어`} className="rounded-xl" />
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">문제</label>
                      <Input value={editForm.question} onChange={e => setEditForm(f => ({ ...f, question: e.target.value }))} className="rounded-xl" />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">정답</label>
                      <Input value={editForm.answer} onChange={e => setEditForm(f => ({ ...f, answer: e.target.value }))} className="rounded-xl" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">힌트</label>
                      <Input value={editForm.hint} onChange={e => setEditForm(f => ({ ...f, hint: e.target.value }))} className="rounded-xl" />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">발음기호</label>
                      <Input value={editForm.pronunciation} onChange={e => setEditForm(f => ({ ...f, pronunciation: e.target.value }))} className="rounded-xl" />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">한글발음</label>
                    <Input value={editForm.korean_pronunciation} onChange={e => setEditForm(f => ({ ...f, korean_pronunciation: e.target.value }))} className="rounded-xl" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">예문</label>
                    <Input value={editForm.example} onChange={e => setEditForm(f => ({ ...f, example: e.target.value }))} className="rounded-xl" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">예문 번역</label>
                    <Input value={editForm.example_translation} onChange={e => setEditForm(f => ({ ...f, example_translation: e.target.value }))} className="rounded-xl" />
                  </div>
                </>
              )}
              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setEditTarget(null)}>취소</Button>
                <Button className="flex-1 rounded-xl bg-primary text-white" onClick={handleSaveEdit} disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? '저장 중...' : '저장'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}