import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Save, Info } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import TextbookBasicFields from "./TextbookBasicFields";
import CsvImportSection from "./CsvImportSection";
import SetEditorSection from "./SetEditorSection";
import { resolveTextbookCover } from "@/lib/listeningTextbook/textbookLoader";

const INITIAL = {
  title: "",
  english_title: "",
  description: "",
  webzine_url: "",
  thumbnail_url: "",
  sort_order: 0,
  is_public: true,
  sets: [],
};

const isHttpUrl = (url) => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

// 공식 듣기교재 등록/수정 다이얼로그
// 기본 정보 + CSV 페이지 미리보기 → [전체 저장] 한 번에 저장
export default function TextbookEditorDialog({ open, onClose, onSaved, editData }) {
  const { toast } = useToast();
  const [form, setForm] = useState({ ...INITIAL });
  const [errors, setErrors] = useState({});
  const [csv, setCsv] = useState(null);
  const [saving, setSaving] = useState(false);
  const [coverError, setCoverError] = useState(false);

  const isEdit = !!editData;

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setCsv(null);
    setCoverError(false);
    if (editData) {
      setForm({
        title: editData.title || "",
        english_title: editData.english_title || "",
        description: editData.description || "",
        webzine_url: editData.webzine_url || "",
        thumbnail_url: editData.thumbnail_url || "",
        sort_order: editData.sort_order ?? 0,
        is_public: editData.is_public !== false,
        sets: editData.sets || [],
      });
    } else {
      setForm({ ...INITIAL });
    }
  }, [open, editData]);

  const change = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (field === "thumbnail_url") setCoverError(false);
  };

  const validate = () => {
    const next = {};
    if (!form.title.trim()) next.title = "교재명을 입력해주세요";
    if (form.webzine_url.trim() && !isHttpUrl(form.webzine_url.trim()))
      next.webzine_url = "http:// 또는 https:// 로 시작하는 URL을 입력해주세요";
    if (form.thumbnail_url.trim() && !isHttpUrl(form.thumbnail_url.trim()))
      next.thumbnail_url = "http:// 또는 https:// 로 시작하는 URL을 입력해주세요";
    const sortOrder = Number(form.sort_order);
    if (!Number.isInteger(sortOrder) || sortOrder < 0) next.sort_order = "0 이상의 정수를 입력해주세요";
    setErrors(next);
    return next;
  };

  const pages = csv ? csv.pages : editData?.pages || [];
  const csvBlocked = !!(csv && csv.errors.length > 0);
  const sentenceCount = pages.reduce((sum, page) => sum + (page.sentences?.length || 0), 0);

  const handleSave = async () => {
    if (saving || csvBlocked) return;
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      toast({ variant: "destructive", title: "입력값을 확인해주세요" });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        english_title: form.english_title.trim(),
        description: form.description.trim(),
        webzine_url: form.webzine_url.trim(),
        thumbnail_url: form.thumbnail_url.trim(),
        sort_order: Number(form.sort_order) || 0,
        is_public: form.is_public,
        pages,
        sets: form.sets || [],
        page_count: pages.length,
        sentence_count: sentenceCount,
        source_csv_name: csv?.fileName || editData?.source_csv_name || "",
      };
      if (isEdit) await base44.entities.ListeningTextbook.update(editData.id, payload);
      else await base44.entities.ListeningTextbook.create(payload);
      toast({
        title: "전체 저장 완료",
        description: `${payload.page_count}페이지 · ${payload.sentence_count}문장이 저장되었습니다.`,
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

  const previewCover = coverError
    ? null
    : resolveTextbookCover({ webzine_url: form.webzine_url.trim(), thumbnail_url: form.thumbnail_url.trim() });

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-2xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "듣기교재 수정" : "새 듣기교재 등록"}</DialogTitle>
        </DialogHeader>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-start gap-2">
          <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
          <p className="text-xs text-blue-700">
            CSV를 올리면 페이지 미리보기가 만들어집니다. 내용을 확인한 뒤 <strong>전체 저장</strong>을 누르면 교재 정보와 문장이 함께 저장됩니다.
          </p>
        </div>

        <TextbookBasicFields
          form={form}
          errors={errors}
          onChange={change}
          coverPreview={previewCover}
          onCoverError={() => setCoverError(true)}
        />

        <CsvImportSection onParsed={setCsv} />

        <SetEditorSection
          sets={form.sets}
          pageCount={pages.length}
          onChange={(next) => change("sets", next)}
        />

        {isEdit && editData?.pages?.length > 0 && (
          <p className="text-xs text-muted-foreground">
            현재 저장된 페이지 {editData.pages.length}개 · 문장 {sentenceCount}개. 새 CSV를 올리면 저장된 페이지를 새 내용으로 교체합니다.
          </p>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={saving}>
            취소
          </Button>
          <Button className="rounded-xl gap-2" onClick={handleSave} disabled={saving || csvBlocked}>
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