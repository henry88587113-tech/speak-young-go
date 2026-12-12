import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Save, Info } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import SetEditorSection from "./SetEditorSection";
import PageEditCard from "./PageEditCard";

// 저장된 공식 교재의 PAGE/단계 관리 — CSV 저장 후에도 페이지 문장·제목·SET을 편집
export default function PageSetManagerDialog({ open, onClose, onSaved, textbook }) {
  const { toast } = useToast();
  const [pages, setPages] = useState([]);
  const [sets, setSets] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !textbook) return;
    setPages([...(textbook.pages || [])].sort((a, b) => a.page_number - b.page_number));
    setSets([...(textbook.sets || [])].sort((a, b) => a.set_number - b.set_number));
  }, [open, textbook]);

  const sentenceCount = pages.reduce((sum, page) => sum + (page.sentences?.length || 0), 0);

  const save = async () => {
    if (saving || !textbook) return;
    setSaving(true);
    try {
      const normalized = pages.map((page, index) => ({
        ...page,
        page_number: index + 1,
        sentences: (page.sentences || [])
          .filter((s) => (s.english_text || "").trim())
          .map((s, sIdx) => ({ ...s, order: sIdx + 1 })),
      }));
      await base44.entities.ListeningTextbook.update(textbook.id, {
        pages: normalized,
        sets,
        page_count: normalized.length,
        sentence_count: normalized.reduce((sum, p) => sum + p.sentences.length, 0),
      });
      toast({
        title: "저장 완료",
        description: `${normalized.length}페이지 · ${normalized.reduce((sum, p) => sum + p.sentences.length, 0)}문장이 반영되었습니다.`,
      });
      if (onSaved) onSaved();
      onClose();
    } catch (e) {
      const status = e?.status || e?.response?.status;
      toast({
        variant: "destructive",
        title: "저장 실패",
        description: status ? `[${status}] 잠시 후 다시 시도해주세요.` : "잠시 후 다시 시도해주세요.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-3xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>단계 · 페이지 관리 — {textbook?.title}</DialogTitle>
        </DialogHeader>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-start gap-2">
          <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
          <p className="text-xs text-blue-700">
            페이지 제목·설명·문장을 수정하고 빠른 세트 학습 구간을 지정할 수 있습니다. 저장을 누르면 학생 화면에 바로 반영됩니다.
          </p>
        </div>

        <SetEditorSection sets={sets} pageCount={pages.length} onChange={setSets} />

        <div>
          <p className="text-sm font-bold text-primary mb-2">
            페이지 {pages.length}개 · 문장 {sentenceCount}개
          </p>
          <div className="space-y-2.5">
            {pages.map((page, idx) => (
              <PageEditCard
                key={idx}
                page={page}
                onChange={(next) => setPages((prev) => prev.map((p, i) => (i === idx ? next : p)))}
                onRemove={() => setPages((prev) => prev.filter((_, i) => i !== idx))}
              />
            ))}
            {pages.length === 0 && (
              <p className="text-sm text-muted-foreground">저장된 페이지가 없습니다. CSV를 먼저 올려주세요.</p>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={saving}>
            취소
          </Button>
          <Button className="rounded-xl gap-2" onClick={save} disabled={saving}>
            {saving ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> 저장 중...</>
            ) : (
              <><Save className="w-4 h-4" /> 전체 저장</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}