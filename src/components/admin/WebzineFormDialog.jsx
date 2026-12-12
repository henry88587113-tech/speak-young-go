import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Save, Send, Info, BookOpen, AlertTriangle } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { isHeyzineUrl } from "@/lib/heyzineValidator";

// Webzine 엔티티 access_type enum 값을 그대로 사용
const ACCESS_TYPES = [
  { value: "paid", label: "유료 (paid)" },
  { value: "free", label: "무료 전체 공개 (free)" },
  { value: "sample", label: "샘플 (sample)" },
  { value: "assigned", label: "배정 (assigned)" },
];

const INITIAL_FORM = {
  title: "",
  description: "",
  level: "",
  sublevel: "",
  category: "",
  cover_image_url: "",
  keywordsText: "",
  total_pages: 0,
  sample_enabled: false,
  sample_url: "",
  full_url: "",
  access_type: "paid",
  sort_order: 0,
};

// URL 검증 — http/https만 허용, javascript:/data: 등 위험 스킴 차단
const isValidUrl = (url) => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

// 폼 전체 검증 — 임시저장·게시 공통 (title, level은 스키마 required)
const validateForm = (formData) => {
  const errors = {};

  const title = formData.title.trim();
  if (!title) errors.title = "제목을 입력해주세요";
  else if (title.length > 200) errors.title = "제목은 200자 이내로 입력해주세요";

  const level = formData.level.trim();
  if (!level) errors.level = "레벨을 입력해주세요";
  else if (level.length > 50) errors.level = "레벨은 50자 이내로 입력해주세요";

  if (formData.sublevel && formData.sublevel.trim().length > 50)
    errors.sublevel = "세부단계는 50자 이내로 입력해주세요";
  if (formData.category && formData.category.trim().length > 100)
    errors.category = "카테고리는 100자 이내로 입력해주세요";
  if (formData.description && formData.description.trim().length > 2000)
    errors.description = "설명은 2000자 이내로 입력해주세요";

  const tp = Number(formData.total_pages);
  if (!Number.isInteger(tp) || tp < 0)
    errors.total_pages = "0 이상의 정수를 입력해주세요";

  const so = Number(formData.sort_order);
  if (!Number.isInteger(so) || so < 0)
    errors.sort_order = "0 이상의 정수를 입력해주세요";

  if (formData.cover_image_url && formData.cover_image_url.trim()) {
    if (!isValidUrl(formData.cover_image_url.trim()))
      errors.cover_image_url = "http:// 또는 https:// 로 시작하는 URL을 입력해주세요";
  }

  if (formData.sample_enabled) {
    if (!formData.sample_url || !formData.sample_url.trim()) {
      errors.sample_url = "샘플 URL을 입력해주세요";
    } else if (!isValidUrl(formData.sample_url.trim())) {
      errors.sample_url = "http:// 또는 https:// 로 시작하는 URL을 입력해주세요";
    }
  }

  if (!["paid", "free", "sample", "assigned"].includes(formData.access_type)) {
    errors.access_type = "올바른 접근 유형을 선택해주세요";
  }

  // 무료 전체 공개 시 full_url 필수 — Heyzine HTTPS 링크만 허용
  if (formData.access_type === "free") {
    if (!formData.full_url || !formData.full_url.trim()) {
      errors.full_url = "무료 전체 공개 시 교재 전체 링크는 필수입니다";
    } else if (!isHeyzineUrl(formData.full_url.trim())) {
      errors.full_url = "https://heyzine.com/flip-book/{id}.html 형식의 링크만 입력 가능합니다";
    }
  }

  return errors;
};

// Webzine 스키마 필드와 정확히 일치하는 입력 폼
// create 모드(editData=null)와 edit 모드(editData=webzine) 지원
// 임시저장(is_published=false)과 게시(is_published=true) 두 동작 제공
export default function WebzineFormDialog({ open, onClose, onSaved, editData }) {
  const { toast } = useToast();
  const [formData, setFormData] = useState({ ...INITIAL_FORM });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false); // false | "draft" | "publish"
  const [coverPreviewError, setCoverPreviewError] = useState(false);

  const isEditMode = !!editData;

  // 다이얼로그 열릴 때 editData 유무에 따라 폼 초기화 (create vs edit)
  useEffect(() => {
    if (!open) return;
    setCoverPreviewError(false);
    if (editData) {
      setFormData({
        title: editData.title || "",
        description: editData.description || "",
        level: editData.level || "",
        sublevel: editData.sublevel || "",
        category: editData.category || "",
        cover_image_url: editData.cover_image_url || "",
        keywordsText: Array.isArray(editData.keywords) ? editData.keywords.join(", ") : "",
        total_pages: editData.total_pages || 0,
        sample_enabled: editData.sample_enabled || false,
        sample_url: editData.sample_url || "",
        full_url: editData.full_url || "",
        access_type: editData.access_type || "paid",
        sort_order: editData.sort_order || 0,
      });
    } else {
      setFormData({ ...INITIAL_FORM });
    }
    setErrors({});
  }, [open, editData]);

  const update = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: undefined }));
    if (field === "cover_image_url") setCoverPreviewError(false);
  };

  const handleSave = async (publish) => {
    if (saving) return; // 중복 클릭 방지

    // 휴지통 교재 방어 — editData.is_deleted===true이면 수정·임시저장·게시 모두 거부
    // 복구한 뒤에만 편집 가능 (클라이언트 추가 보호, 서버 무결성 보장 아님)
    if (isEditMode && editData?.is_deleted === true) {
      toast({
        variant: "destructive",
        title: "휴지통에 있는 교재입니다",
        description: "먼저 휴지통에서 복구한 후 수정하거나 게시해 주세요.",
      });
      return;
    }

    const validationErrors = validateForm(formData);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      toast({
        variant: "destructive",
        title: "입력값을 확인해주세요",
        description: "필수 항목과 형식을 점검해주세요.",
      });
      return;
    }

    setSaving(publish ? "publish" : "draft");

    try {
      // keywords — 쉼표 분할, trim, 빈값 제거, 중복 제거
      const keywords = formData.keywordsText
        .split(",")
        .map(k => k.trim())
        .filter(Boolean);
      const uniqueKeywords = [...new Set(keywords)];

      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim() || undefined,
        level: formData.level.trim(),
        sublevel: formData.sublevel.trim() || undefined,
        category: formData.category.trim() || undefined,
        cover_image_url: formData.cover_image_url.trim() || undefined,
        keywords: uniqueKeywords,
        total_pages: Number(formData.total_pages) || 0,
        is_published: publish, // 임시저장=false, 게시=true
        sample_enabled: formData.sample_enabled,
        sample_url: formData.sample_enabled ? formData.sample_url.trim() : "",
        full_url: formData.full_url?.trim() || undefined,
        access_type: formData.access_type,
        sort_order: Number(formData.sort_order) || 0,
      };

      if (isEditMode) {
        // 수정 — 기존 ID 유지, update 호출
        await base44.entities.Webzine.update(editData.id, payload);
      } else {
        // 신규 등록 — create 호출
        await base44.entities.Webzine.create(payload);
      }

      toast({
        title: publish ? "게시 완료" : "임시저장 완료",
        description: publish
          ? "교재가 게시되었습니다. 학생이 웹교재실에서 볼 수 있습니다."
          : "교재가 임시저장되었습니다. 게시 전까지 학생에게 노출되지 않습니다.",
      });

      if (onSaved) onSaved();
      onClose();
      setFormData({ ...INITIAL_FORM });
      setErrors({});
    } catch (e) {
      // 폼 데이터 유지, 다이얼로그 닫지 않음
      // 실제 HTTP 상태 코드와 안전한 오류 메시지 표시 (토큰·내부 정보 노출 금지)
      const status = e?.status || e?.response?.status;
      let detail = "잠시 후 다시 시도해주세요.";
      if (status === 403) detail = "관리자 권한이 필요합니다. 계정 권한을 확인해주세요.";
      else if (status === 401) detail = "로그인이 만료되었습니다. 다시 로그인해주세요.";
      else if (status === 400) detail = "입력값을 확인해주세요.";
      else if (status >= 500) detail = "서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
      toast({
        variant: "destructive",
        title: "저장 실패",
        description: status ? `[${status}] ${detail}` : detail,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    if (saving) return; // 저장 중 닫기 방지
    onClose();
  };

  const showCoverPreview = formData.cover_image_url && isValidUrl(formData.cover_image_url.trim()) && !coverPreviewError;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditMode ? "교재 수정" : "새 교재 등록"}</DialogTitle>
        </DialogHeader>

        {/* 두 가지 저장 방식 안내 */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-start gap-2">
          <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
          <div className="text-xs text-blue-700 space-y-1">
            <p><strong>임시저장</strong>: 관리자만 볼 수 있는 초안을 저장합니다. (학생에게 노출 안 됨)</p>
            <p><strong>게시하기</strong>: 모든 필수값을 검증한 후 학생에게 공개합니다.</p>
          </div>
        </div>

        <div className="space-y-4">
          {/* title — required */}
          <div>
            <Label className="mb-1.5 block">교재 제목 *</Label>
            <Input
              value={formData.title}
              onChange={e => update("title", e.target.value)}
              placeholder="교재 제목"
              className={`rounded-xl ${errors.title ? "border-destructive" : ""}`}
            />
            {errors.title && <p className="text-xs text-destructive mt-1">{errors.title}</p>}
          </div>

          {/* description */}
          <div>
            <Label className="mb-1.5 block">설명</Label>
            <Textarea
              value={formData.description}
              onChange={e => update("description", e.target.value)}
              placeholder="교재 설명"
              rows={3}
              className={`rounded-xl ${errors.description ? "border-destructive" : ""}`}
            />
            {errors.description && <p className="text-xs text-destructive mt-1">{errors.description}</p>}
          </div>

          {/* level — required, 자유 문자열 (enum 없음) */}
          <div>
            <Label className="mb-1.5 block">CEFR 레벨 *</Label>
            <Input
              value={formData.level}
              onChange={e => update("level", e.target.value)}
              placeholder="예: A1, A2, B1, B2"
              className={`rounded-xl ${errors.level ? "border-destructive" : ""}`}
            />
            {errors.level && <p className="text-xs text-destructive mt-1">{errors.level}</p>}
          </div>

          {/* sublevel */}
          <div>
            <Label className="mb-1.5 block">세부 단계</Label>
            <Input
              value={formData.sublevel}
              onChange={e => update("sublevel", e.target.value)}
              placeholder="예: A1-1, A1-2"
              className={`rounded-xl ${errors.sublevel ? "border-destructive" : ""}`}
            />
            {errors.sublevel && <p className="text-xs text-destructive mt-1">{errors.sublevel}</p>}
          </div>

          {/* category */}
          <div>
            <Label className="mb-1.5 block">카테고리</Label>
            <Input
              value={formData.category}
              onChange={e => update("category", e.target.value)}
              placeholder="예: 기초, 심화, 시험대비"
              className={`rounded-xl ${errors.category ? "border-destructive" : ""}`}
            />
            {errors.category && <p className="text-xs text-destructive mt-1">{errors.category}</p>}
          </div>

          {/* cover_image_url + 미리보기 */}
          <div>
            <Label className="mb-1.5 block">표지 이미지 URL</Label>
            <Input
              value={formData.cover_image_url}
              onChange={e => update("cover_image_url", e.target.value)}
              placeholder="https://..."
              className={`rounded-xl ${errors.cover_image_url ? "border-destructive" : ""}`}
            />
            {errors.cover_image_url && <p className="text-xs text-destructive mt-1">{errors.cover_image_url}</p>}
            {/* 표지 미리보기 — 유효 URL 시 이미지, 그 외 placeholder */}
            {showCoverPreview ? (
              <div className="mt-2 w-28 h-36 rounded-xl overflow-hidden border border-border bg-muted flex items-center justify-center">
                <img
                  src={formData.cover_image_url.trim()}
                  alt="표지 미리보기"
                  className="w-full h-full object-contain"
                  onError={() => setCoverPreviewError(true)}
                />
              </div>
            ) : (
              <div className="mt-2 w-28 h-36 rounded-xl border border-dashed border-border bg-muted/50 flex items-center justify-center">
                <BookOpen className="w-8 h-8 text-muted-foreground/30" />
              </div>
            )}
          </div>

          {/* keywords — 배열 필드, 쉼표 구분 입력 */}
          <div>
            <Label className="mb-1.5 block">키워드 (쉼표로 구분)</Label>
            <Input
              value={formData.keywordsText}
              onChange={e => update("keywordsText", e.target.value)}
              placeholder="예: 기초, 영어, 초급"
              className="rounded-xl"
            />
          </div>

          {/* total_pages */}
          <div>
            <Label className="mb-1.5 block">총 페이지 수</Label>
            <Input
              type="number"
              value={formData.total_pages}
              onChange={e => update("total_pages", parseInt(e.target.value) || 0)}
              min={0}
              className={`rounded-xl ${errors.total_pages ? "border-destructive" : ""}`}
            />
            {errors.total_pages && <p className="text-xs text-destructive mt-1">{errors.total_pages}</p>}
          </div>

          {/* sample_enabled + sample_url */}
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-border p-3">
              <div>
                <Label>공개 샘플 사용</Label>
                <p className="text-xs text-muted-foreground mt-0.5">공개 가능한 샘플 자료만 등록하세요</p>
              </div>
              <Switch
                checked={formData.sample_enabled}
                onCheckedChange={v => update("sample_enabled", v)}
              />
            </div>
            {formData.sample_enabled && (
              <div>
                <Label className="mb-1.5 block">공개 샘플 URL (Heyzine 등)</Label>
                <Input
                  value={formData.sample_url}
                  onChange={e => update("sample_url", e.target.value)}
                  placeholder="https://..."
                  className={`rounded-xl ${errors.sample_url ? "border-destructive" : ""}`}
                />
                {errors.sample_url ? (
                  <p className="text-xs text-destructive mt-1">{errors.sample_url}</p>
                ) : (
                  <p className="text-xs text-muted-foreground mt-1">
                    공개 샘플 링크만 입력 가능합니다. 유료 원본 URL은 입력하지 마세요.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* access_type — enum */}
          <div>
            <Label className="mb-1.5 block">접근 유형</Label>
            <Select value={formData.access_type} onValueChange={v => update("access_type", v)}>
              <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ACCESS_TYPES.map(t => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.access_type && <p className="text-xs text-destructive mt-1">{errors.access_type}</p>}
          </div>

          {/* full_url — 무료 전체 공개 시에만 표시 */}
          {formData.access_type === "free" && (
            <div className="space-y-3">
              <div>
                <Label className="mb-1.5 block">교재 전체 링크 (Heyzine) *</Label>
                <Input
                  value={formData.full_url}
                  onChange={e => update("full_url", e.target.value)}
                  placeholder="https://heyzine.com/flip-book/..."
                  className={`rounded-xl ${errors.full_url ? "border-destructive" : ""}`}
                />
                {errors.full_url ? (
                  <p className="text-xs text-destructive mt-1">{errors.full_url}</p>
                ) : (
                  <p className="text-xs text-muted-foreground mt-1">
                    https://heyzine.com/flip-book/{"{id}"}.html 형식의 링크만 입력 가능합니다.
                  </p>
                )}
              </div>
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                <div className="text-xs text-amber-800 space-y-1">
                  <p className="font-semibold">무료 공개 URL 노출 주의</p>
                  <p>이 URL은 게시 후 모든 학생에게 노출됩니다. 향후 유료 전환 시에도 링크를 알고 있는 사용자가 직접 접근할 수 있습니다.</p>
                  <p>유료 전환 전에는 Heyzine에서 새 링크로 교체하거나 기존 링크를 비공개 처리하는 것이 안전합니다.</p>
                </div>
              </div>
            </div>
          )}

          {/* sort_order */}
          <div>
            <Label className="mb-1.5 block">정렬 순서</Label>
            <Input
              type="number"
              value={formData.sort_order}
              onChange={e => update("sort_order", parseInt(e.target.value) || 0)}
              min={0}
              className={`rounded-xl ${errors.sort_order ? "border-destructive" : ""}`}
            />
            {errors.sort_order && <p className="text-xs text-destructive mt-1">{errors.sort_order}</p>}
            <p className="text-xs text-muted-foreground mt-1">숫자가 작을수록 먼저 표시됩니다</p>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={handleClose}
            disabled={!!saving}
          >
            취소
          </Button>
          <Button
            variant="secondary"
            className="rounded-xl gap-2"
            onClick={() => handleSave(false)}
            disabled={!!saving || (isEditMode && editData?.is_deleted === true)}
          >
            {saving === "draft" ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> 임시저장 중...</>
            ) : (
              <><Save className="w-4 h-4" /> 임시저장</>
            )}
          </Button>
          <Button
            className="rounded-xl gap-2"
            onClick={() => handleSave(true)}
            disabled={!!saving || (isEditMode && editData?.is_deleted === true)}
          >
            {saving === "publish" ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> 게시 중...</>
            ) : (
              <><Send className="w-4 h-4" /> 게시하기</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}