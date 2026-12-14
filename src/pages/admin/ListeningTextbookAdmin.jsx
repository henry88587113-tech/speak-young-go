import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import {
  AlertCircle, Loader2, Headphones, Plus, Pencil, Trash2, RotateCcw, ExternalLink, Globe, EyeOff, Layers,
} from "lucide-react";
import TextbookEditorDialog from "@/components/admin/listening-textbook/TextbookEditorDialog";
import PageSetManagerDialog from "@/components/admin/listening-textbook/PageSetManagerDialog";
import {
  loadAllListeningTextbooks, resolveTextbookCover, countPages, countSentences,
} from "@/lib/listeningTextbook/textbookLoader";

// 관리자 전용 — 공식 듣고 따라 말하기 교재 관리
// 기본 정보 등록/수정 + CSV 페이지 관리
export default function ListeningTextbookAdmin() {
  const { user } = useOutletContext();
  const { toast } = useToast();
  const [textbooks, setTextbooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [manageTarget, setManageTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const isAdmin = user?.role === "admin" || user?.primary_role === "admin";

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      setTextbooks(await loadAllListeningTextbooks());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) load();
    else setLoading(false);
  }, [isAdmin]);

  const openNew = () => {
    setEditTarget(null);
    setShowForm(true);
  };

  const openEdit = (textbook) => {
    setEditTarget(textbook);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditTarget(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || actionLoading) return;
    setActionLoading(true);
    try {
      await base44.entities.ListeningTextbook.delete(deleteTarget.id);
      toast({ title: "삭제 완료", description: "듣기교재가 삭제되었습니다." });
      setDeleteTarget(null);
      load();
    } catch {
      toast({ variant: "destructive", title: "삭제 실패", description: "잠시 후 다시 시도해주세요." });
    } finally {
      setActionLoading(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <AlertCircle className="w-16 h-16 mx-auto text-destructive mb-4" />
        <h2 className="text-2xl font-black text-primary mb-2">접근 권한 없음</h2>
        <p className="text-muted-foreground">최고관리자 전용 페이지입니다.</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-[#0d2240] flex items-center justify-center text-white shadow-lg">
            <Headphones className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-primary">듣고 따라 말하기 교재</h1>
            <p className="text-muted-foreground text-sm">공식 교재 등록 · CSV 페이지 관리</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" className="rounded-xl gap-2" onClick={load} disabled={loading}>
            <RotateCcw className="w-4 h-4" /> 새로고침
          </Button>
          <Button className="rounded-xl gap-2" onClick={openNew}>
            <Plus className="w-4 h-4" /> 새 듣기교재 등록
          </Button>
        </div>
      </div>

      {/* 목록 */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="w-8 h-8 animate-spin mb-3" />
          <p>교재를 불러오는 중...</p>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mb-4" />
          <p className="text-lg font-semibold text-primary mb-2">교재를 불러오지 못했어요</p>
          <Button onClick={load} variant="outline" className="rounded-xl mt-2">
            <RotateCcw className="w-4 h-4 mr-2" /> 다시 시도
          </Button>
        </div>
      ) : textbooks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Headphones className="w-16 h-16 text-muted-foreground/40 mb-4" />
          <p className="text-lg font-semibold text-primary mb-2">등록된 듣기교재가 없습니다</p>
          <p className="text-sm text-muted-foreground">새 듣기교재 등록 버튼으로 교재를 만들고 CSV를 올려주세요.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {textbooks.map((textbook) => (
            <TextbookAdminRow
              key={textbook.id}
              textbook={textbook}
              onEdit={openEdit}
              onDelete={setDeleteTarget}
              onManage={setManageTarget}
              actionLoading={actionLoading}
            />
          ))}
        </div>
      )}

      {/* 등록·수정 다이얼로그 */}
      <TextbookEditorDialog
        open={showForm}
        onClose={closeForm}
        onSaved={load}
        editData={editTarget}
      />

      {/* 단계·페이지 관리 다이얼로그 */}
      <PageSetManagerDialog
        open={!!manageTarget}
        onClose={() => setManageTarget(null)}
        onSaved={load}
        textbook={manageTarget}
      />

      {/* 삭제 확인 */}
      <Dialog open={!!deleteTarget} onOpenChange={(v) => { if (!v && !actionLoading) setDeleteTarget(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>듣기교재 삭제</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">{deleteTarget?.title}</strong> 교재를 삭제하시겠습니까?
            <br />저장된 페이지와 문장이 모두 함께 삭제되며 되돌릴 수 없습니다.
          </p>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setDeleteTarget(null)} disabled={actionLoading}>
              취소
            </Button>
            <Button variant="destructive" className="rounded-xl" onClick={confirmDelete} disabled={actionLoading}>
              {actionLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> 삭제 중...</> : "삭제"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TextbookAdminRow({ textbook, onEdit, onDelete, onManage, actionLoading }) {
  const [imgError, setImgError] = useState(false);
  const cover = imgError ? null : resolveTextbookCover(textbook);

  return (
    <Card className="rounded-2xl p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start gap-4">
        <div className="w-16 h-20 rounded-xl overflow-hidden bg-muted flex-shrink-0">
          {cover ? (
            <img
              src={cover}
              alt={textbook.title}
              className="w-full h-full object-contain p-0.5"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Headphones className="w-6 h-6 text-muted-foreground/40" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h3 className="font-bold text-primary">{textbook.title || "제목 없음"}</h3>
            {textbook.is_public ? (
              <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 border border-green-200 font-semibold">공개</span>
            ) : (
              <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200 font-semibold">비공개</span>
            )}
          </div>
          {textbook.english_title && (
            <p className="text-xs text-muted-foreground mb-1">{textbook.english_title}</p>
          )}
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span>페이지: <strong className="text-foreground">{countPages(textbook)}</strong></span>
            <span>문장: <strong className="text-foreground">{countSentences(textbook)}</strong></span>
            <span>정렬: <strong className="text-foreground">{textbook.sort_order ?? 0}</strong></span>
            {textbook.source_csv_name && <span>CSV: <strong className="text-foreground">{textbook.source_csv_name}</strong></span>}
          </div>
          {textbook.webzine_url && (
            <a
              href={textbook.webzine_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-secondary hover:underline mt-1.5"
            >
              <ExternalLink className="w-3 h-3" /> Webzine 교재
            </a>
          )}
        </div>

        <div className="flex-shrink-0 flex flex-col gap-2 items-end">
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl gap-1.5"
            onClick={() => onEdit(textbook)}
            disabled={actionLoading}
          >
            <Pencil className="w-3.5 h-3.5" /> 수정 · CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl gap-1.5"
            onClick={() => onManage(textbook)}
            disabled={actionLoading}
          >
            <Layers className="w-3.5 h-3.5" /> 단계/페이지 관리
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl gap-1.5 text-red-600 hover:text-red-700 border-red-200 hover:border-red-300"
            onClick={() => onDelete(textbook)}
            disabled={actionLoading}
          >
            <Trash2 className="w-3.5 h-3.5" /> 삭제
          </Button>
        </div>
      </div>
    </Card>
  );
}