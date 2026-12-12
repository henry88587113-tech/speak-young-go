import React, { useState } from "react";
import { ChevronDown, RefreshCw, Eye } from "lucide-react";

// 원문 OCR 결과 — 기본 숨김, 클릭 시에만 표시. RAW가 TTS로 가는 경로 없음.
export default function RawOcrPanel({ rawOcr, onRemake }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(rawOcr);

  React.useEffect(() => {
    setDraft(rawOcr);
  }, [rawOcr]);

  if (!rawOcr) return null;

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center justify-between w-full px-4 py-3 text-sm font-bold text-muted-foreground hover:bg-muted/30 transition-colors"
      >
        <span className="flex items-center gap-2">
          <Eye className="w-4 h-4" /> 원문 OCR 결과 보기
        </span>
        <ChevronDown
          className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-3">
          <p className="text-xs text-muted-foreground">
            자동 인식 결과가 잘못된 경우에만 확인하세요.
          </p>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={8}
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-mono resize-y focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <button
            onClick={() => onRemake(draft)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-colors"
          >
            <RefreshCw className="w-4 h-4" /> 문장 다시 만들기
          </button>
        </div>
      )}
    </div>
  );
}