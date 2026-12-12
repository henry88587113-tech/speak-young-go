import React from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { BookOpen } from "lucide-react";

// 공식 듣기교재 기본 정보 입력 필드
export default function TextbookBasicFields({ form, errors, onChange, coverPreview, onCoverError }) {
  return (
    <div className="space-y-4">
      <div>
        <Label className="mb-1.5 block">교재명 *</Label>
        <Input
          value={form.title}
          onChange={(e) => onChange("title", e.target.value)}
          placeholder="예: 듣고 따라 말하기 1편"
          className={`rounded-xl ${errors.title ? "border-destructive" : ""}`}
        />
        {errors.title && <p className="text-xs text-destructive mt-1">{errors.title}</p>}
      </div>

      <div>
        <Label className="mb-1.5 block">영문 제목 (선택)</Label>
        <Input
          value={form.english_title}
          onChange={(e) => onChange("english_title", e.target.value)}
          placeholder="예: Listen and Repeat 1"
          className="rounded-xl"
        />
      </div>

      <div>
        <Label className="mb-1.5 block">설명</Label>
        <Textarea
          value={form.description}
          onChange={(e) => onChange("description", e.target.value)}
          placeholder="교재 설명"
          rows={2}
          className="rounded-xl"
        />
      </div>

      <div>
        <Label className="mb-1.5 block">Webzine URL</Label>
        <Input
          value={form.webzine_url}
          onChange={(e) => onChange("webzine_url", e.target.value)}
          placeholder="https://heyzine.com/flip-book/..."
          className={`rounded-xl ${errors.webzine_url ? "border-destructive" : ""}`}
        />
        {errors.webzine_url ? (
          <p className="text-xs text-destructive mt-1">{errors.webzine_url}</p>
        ) : (
          <p className="text-xs text-muted-foreground mt-1">
            학생에게 표시할 웹교재 주소입니다. Heyzine 링크는 페이지 안에서 바로 열립니다.
          </p>
        )}
      </div>

      <div>
        <Label className="mb-1.5 block">대표 썸네일 URL (선택)</Label>
        <Input
          value={form.thumbnail_url}
          onChange={(e) => onChange("thumbnail_url", e.target.value)}
          placeholder="https://..."
          className={`rounded-xl ${errors.thumbnail_url ? "border-destructive" : ""}`}
        />
        {errors.thumbnail_url && <p className="text-xs text-destructive mt-1">{errors.thumbnail_url}</p>}
        <div className="mt-2 w-24 h-32 rounded-xl overflow-hidden border border-border bg-muted flex items-center justify-center">
          {coverPreview ? (
            <img
              src={coverPreview}
              alt="썸네일 미리보기"
              className="w-full h-full object-contain"
              onError={onCoverError}
            />
          ) : (
            <BookOpen className="w-7 h-7 text-muted-foreground/30" />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label className="mb-1.5 block">정렬 순서</Label>
          <Input
            type="number"
            min={0}
            value={form.sort_order}
            onChange={(e) => onChange("sort_order", parseInt(e.target.value) || 0)}
            className={`rounded-xl ${errors.sort_order ? "border-destructive" : ""}`}
          />
          {errors.sort_order ? (
            <p className="text-xs text-destructive mt-1">{errors.sort_order}</p>
          ) : (
            <p className="text-xs text-muted-foreground mt-1">숫자가 작을수록 먼저 표시됩니다</p>
          )}
        </div>

        <div className="flex items-center justify-between rounded-xl border border-border p-3">
          <div>
            <Label>공개</Label>
            <p className="text-xs text-muted-foreground mt-0.5">
              {form.is_public ? "학생에게 공개됩니다" : "비공개 (관리자만 확인)"}
            </p>
          </div>
          <Switch checked={form.is_public} onCheckedChange={(v) => onChange("is_public", v)} />
        </div>
      </div>
    </div>
  );
}