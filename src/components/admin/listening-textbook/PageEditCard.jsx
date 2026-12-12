import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { ChevronDown, Plus, Trash2, ListChecks } from "lucide-react";

// 저장된 교재의 PAGE 1개 편집 카드 — 제목/설명/문장(영어·한국어) 편집
export default function PageEditCard({ page, onChange, onRemove }) {
  const [open, setOpen] = useState(false);
  const sentences = page.sentences || [];

  const updateSentence = (sIdx, field, value) =>
    onChange({
      ...page,
      sentences: sentences.map((s, i) => (i === sIdx ? { ...s, [field]: value } : s)),
    });

  const addSentence = () => {
    const nextOrder = sentences.length
      ? Math.max(...sentences.map((s) => Number(s.order) || 0)) + 1
      : 1;
    onChange({ ...page, sentences: [...sentences, { order: nextOrder, english_text: "", korean_meaning: "" }] });
  };

  const removeSentence = (sIdx) =>
    onChange({ ...page, sentences: sentences.filter((_, i) => i !== sIdx) });

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 flex-wrap p-3">
        <span className="px-2.5 py-1 rounded-lg bg-primary text-white text-xs font-bold">
          {page.page_number}페이지
        </span>
        {page.pattern_id && (
          <span className="text-xs font-semibold text-muted-foreground">{page.pattern_id}</span>
        )}
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <ListChecks className="w-3.5 h-3.5" /> {sentences.length}문장
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-lg gap-1"
            onClick={() => setOpen((v) => !v)}
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
            {open ? "접기" : "문장 편집"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-red-600 hover:text-red-700"
            onClick={onRemove}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="px-3 pb-3 space-y-2">
        <div>
          <label className="block text-xs text-muted-foreground mb-1">페이지 제목 (패턴명)</label>
          <Input
            value={page.title || ""}
            onChange={(e) => onChange({ ...page, title: e.target.value })}
            className="rounded-lg h-9"
          />
        </div>
        <div>
          <label className="block text-xs text-muted-foreground mb-1">페이지 설명 (선택)</label>
          <Textarea
            value={page.description || ""}
            onChange={(e) => onChange({ ...page, description: e.target.value })}
            rows={2}
            className="rounded-lg"
          />
        </div>
      </div>

      {open && (
        <div className="border-t border-border p-3 space-y-2">
          {sentences.map((sentence, sIdx) => (
            <div key={sIdx} className="flex items-start gap-2">
              <span className="w-7 h-9 flex items-center justify-center text-xs font-bold text-muted-foreground">
                {sentence.order}
              </span>
              <Input
                value={sentence.english_text || ""}
                onChange={(e) => updateSentence(sIdx, "english_text", e.target.value)}
                placeholder="영어문장 (TTS로 읽음)"
                className="rounded-lg h-9 flex-1"
              />
              <Input
                value={sentence.korean_meaning || ""}
                onChange={(e) => updateSentence(sIdx, "korean_meaning", e.target.value)}
                placeholder="뜻 (한국어뜻/영어뜻 · 화면 표시 전용)"
                className="rounded-lg h-9 flex-1"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-red-600 hover:text-red-700"
                onClick={() => removeSentence(sIdx)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-lg gap-1.5"
            onClick={addSentence}
          >
            <Plus className="w-3.5 h-3.5" /> 문장 추가
          </Button>
        </div>
      )}
    </div>
  );
}