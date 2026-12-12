import React from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

// 일반 교재 듣기 — 페이지/문장 미리보기 및 오류 표시 (저장하지 않음)
export default function ListeningPreview({ pages, errors, sourceLabel }) {
  const sentenceCount = pages.reduce((sum, page) => sum + (page.sentences?.length || 0), 0);
  const hasErrors = errors.length > 0;

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-2 flex-wrap mb-3">
        <h3 className="font-bold text-primary">등록 내용 미리보기</h3>
        {sourceLabel && (
          <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-semibold">
            {sourceLabel}
          </span>
        )}
        <span className="ml-auto text-sm font-black text-primary">
          {pages.length}페이지 · {sentenceCount}문장
        </span>
      </div>

      {hasErrors && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 mb-3">
          <p className="flex items-center gap-2 text-sm font-bold text-destructive mb-1.5">
            <AlertCircle className="w-4 h-4" /> 확인이 필요합니다 ({errors.length}건)
          </p>
          <ul className="space-y-1 max-h-40 overflow-y-auto">
            {errors.map((err, i) => (
              <li key={i} className="text-xs text-destructive">
                {err.row > 0 ? `${err.row}행: ` : ""}
                {err.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!hasErrors && pages.length === 0 && (
        <p className="text-sm text-muted-foreground">
          아직 등록된 페이지가 없습니다. 직접 입력하거나 CSV를 올려주세요.
        </p>
      )}

      {!hasErrors && pages.length > 0 && (
        <>
          <p className="flex items-center gap-2 text-sm font-bold text-secondary mb-2">
            <CheckCircle2 className="w-4 h-4" /> 저장 준비 완료
          </p>
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {pages.map((page) => (
              <div
                key={page.page_number}
                className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 border border-border px-3 py-2"
              >
                <span className="text-sm font-semibold text-foreground truncate">
                  PAGE {page.page_number} · {page.title}
                </span>
                <span className="text-xs font-bold text-muted-foreground whitespace-nowrap">
                  {page.sentences?.length || 0}문장
                </span>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            입력한 PAGE 번호가 그대로 저장되어 학생 화면에 표시됩니다. 문장이 없는 페이지는 저장에서
            제외되며, 남은 페이지 번호는 바뀌지 않습니다.
          </p>
        </>
      )}
    </div>
  );
}