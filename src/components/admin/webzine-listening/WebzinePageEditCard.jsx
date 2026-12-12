import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { ChevronDown, ListChecks, Plus, Trash2, Volume2 } from "lucide-react";
import { speakText } from "@/lib/webzineListening/speech";

// 일반 교재 듣기 — PAGE 1개 편집 카드 (문장 수정·삭제·미리 듣기)
export default function WebzinePageEditCard({ page, speechLang, onChange, onRemove }) {
  const [open, setOpen] = useState(false);
  const sentences = page.sentences || [];

  const updateSentence = (idx, field, value) =>
    onChange({
      ...page,
      sentences: sentences.map((sentence, i) => (i === idx ? { ...sentence, [field]: value } : sentence)),
    });

  const addSentence = () =>
    onChange({
      ...page,
      sentences: [
        ...sentences,
        { order: sentences.length + 1, english_text: "", korean_meaning: "" },
      ],
    });

  const removeSentence = (idx) =>
    onChange({ ...page, sentences: sentences.filter((_, i) => i !== idx) });

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 flex-wrap p-3">
        <span className="px-2.5 py-1 rounded-lg bg-primary text-white text-xs font-bold">
          PAGE {page.page_number}
        </span>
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
            title="페이지 삭제"
            onClick={onRemove}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="px-3 pb-3 space-y-2">
        <div>
          <label className="block text-xs text-muted-foreground mb-1">페이지 제목</label>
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
          {sentences.map((sentence, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <span className="w-7 h-9 flex items-center justify-center text-xs font-bold text-muted-foreground">
                {idx + 1}
              </span>
              <Input
                value={sentence.english_text || ""}
                onChange={(e) => updateSentence(idx, "english_text", e.target.value)}
                placeholder="음성으로 읽는 문장"
                className="rounded-lg h-9 flex-1"
              />
              <Input
                value={sentence.korean_meaning || ""}
                onChange={(e) => updateSentence(idx, "korean_meaning", e.target.value)}
                placeholder="뜻/번역 (화면 표시 전용)"
                className="rounded-lg h-9 flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9 rounded-lg text-secondary hover:text-secondary/80"
                title="미리 듣기"
                onClick={() => speakText(sentence.english_text, speechLang)}
              >
                <Volume2 className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-red-600 hover:text-red-700"
                title="문장 삭제"
                onClick={() => removeSentence(idx)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}

          <Button type="button" variant="outline" size="sm" className="rounded-lg gap-1.5" onClick={addSentence}>
            <Plus className="w-3.5 h-3.5" /> 문장 추가
          </Button>
        </div>
      )}
    </div>
  );
}