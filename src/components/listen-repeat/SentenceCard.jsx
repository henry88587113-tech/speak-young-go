import React, { useState } from "react";
import { Play, Pencil, Trash2, Check, X } from "lucide-react";

// 단일 영어 문장 카드 — 듣기/수정/삭제. 현재 재생 중이면 강조.
export default function SentenceCard({
  index,
  sentence,
  isActive,
  onListen,
  onEdit,
  onDelete,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(sentence);

  const save = () => {
    const trimmed = draft.trim();
    if (!trimmed) return; // 빈 문장 저장 금지
    onEdit(trimmed);
    setEditing(false);
  };

  const cancel = () => {
    setDraft(sentence);
    setEditing(false);
  };

  return (
    <div
      className={`rounded-2xl border p-4 transition-all ${
        isActive
          ? "border-secondary bg-secondary/10 shadow-md scale-[1.01]"
          : "border-border bg-card hover:border-primary/30"
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold ${
            isActive ? "bg-secondary text-white" : "bg-primary/10 text-primary"
          }`}
        >
          {index + 1}
        </span>

        {editing ? (
          <div className="flex-1 min-w-0">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={2}
              autoFocus
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <div className="flex gap-2 mt-2">
              <button
                onClick={save}
                disabled={!draft.trim()}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-40"
              >
                <Check className="w-3.5 h-3.5" /> 저장
              </button>
              <button
                onClick={cancel}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-muted text-foreground text-xs font-bold"
              >
                <X className="w-3.5 h-3.5" /> 취소
              </button>
            </div>
          </div>
        ) : (
          <p className="flex-1 text-foreground font-medium leading-relaxed break-words">
            {sentence}
          </p>
        )}

        {!editing && (
          <div className="flex flex-col sm:flex-row gap-1.5 flex-shrink-0">
            <button
              onClick={() => onListen(sentence)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-secondary/10 text-secondary text-xs font-bold hover:bg-secondary/20 transition-colors"
            >
              <Play className="w-3.5 h-3.5" /> 듣기
            </button>
            <button
              onClick={() => setEditing(true)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-muted text-foreground text-xs font-bold hover:bg-muted/70 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" /> 수정
            </button>
            <button
              onClick={onDelete}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-destructive/10 text-destructive text-xs font-bold hover:bg-destructive/20 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> 삭제
            </button>
          </div>
        )}
      </div>
    </div>
  );
}