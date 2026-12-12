import React, { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Upload, FileText, Loader2, CheckCircle2, AlertCircle, RotateCcw } from "lucide-react";
import { parseTextbookCsv } from "@/lib/listeningTextbook/csvTextbook";

// CSV 업로드 + 미리보기 (저장하지 않음)
// 컬럼: 패턴번호, 패턴명, 문장번호, 영어문장, 한국어뜻 또는 영어뜻(선택)
export default function CsvImportSection({ onParsed, mapPages }) {
  const inputRef = useRef(null);
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState(null);
  const [reading, setReading] = useState(false);

  const handleFile = async (file) => {
    if (!file) return;
    setReading(true);
    try {
      const text = await file.text();
      const parsed = parseTextbookCsv(text);
      // mapPages: 페이지 번호 처리 규칙 (일반 교재 = 저장된 번호 유지 / 공식 교재 = 기존 순서)
      const next = { ...parsed, pages: mapPages ? mapPages(parsed.pages) : parsed.pages };
      setResult(next);
      onParsed({ ...next, fileName: file.name });
    } finally {
      setReading(false);
    }
  };

  const reset = () => {
    setFileName("");
    setResult(null);
    onParsed(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <Card className="p-5 rounded-2xl">
      <h3 className="font-bold text-primary mb-1">CSV 업로드</h3>
      <p className="text-xs text-muted-foreground mb-4">
        컬럼: 패턴번호 · 패턴명 · 문장번호 · 영어문장 · 한국어뜻 또는 영어뜻(선택). 업로드 즉시 저장되지 않고 미리보기만 표시됩니다.
      </p>

      <div className="flex items-center gap-3 flex-wrap">
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              setFileName(file.name);
              handleFile(file);
            }
          }}
        />
        <Button
          variant="outline"
          className="rounded-xl gap-2"
          disabled={reading}
          onClick={() => inputRef.current?.click()}
        >
          {reading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          CSV 파일 선택
        </Button>
        {fileName && (
          <span className="text-sm text-muted-foreground flex items-center gap-1.5">
            <FileText className="w-4 h-4" />
            {fileName}
          </span>
        )}
        {result && (
          <Button variant="ghost" size="sm" className="rounded-xl gap-1.5" onClick={reset}>
            <RotateCcw className="w-3.5 h-3.5" /> 초기화
          </Button>
        )}
      </div>

      {/* 검증 오류 — 있으면 저장 불가, 어느 행인지 표시 */}
      {result && result.errors.length > 0 && (
        <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-destructive mb-2">
            <AlertCircle className="w-4 h-4" /> CSV에 문제가 있어 저장할 수 없습니다 ({result.errors.length}건)
          </p>
          <ul className="space-y-1 max-h-48 overflow-y-auto">
            {result.errors.map((err, i) => (
              <li key={i} className="text-xs text-destructive">
                {err.row > 0 ? `${err.row}행: ` : ""}
                {err.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 미리보기 — CSV 분석 완료 */}
      {result && result.errors.length === 0 && result.pages.length > 0 && (
        <div className="mt-4 rounded-xl border border-secondary/30 bg-secondary/5 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-secondary mb-3">
            <CheckCircle2 className="w-4 h-4" /> CSV 분석 완료
          </p>
          <div className="space-y-1.5 max-h-72 overflow-y-auto">
            {result.pages.map((page) => (
              <div
                key={page.page_number}
                className="flex items-center justify-between gap-3 rounded-lg bg-card border border-border px-3 py-2"
              >
                <span className="text-sm font-semibold text-foreground truncate">
                  PAGE {page.page_number} · {page.title}
                </span>
                <span className="text-xs font-bold text-muted-foreground whitespace-nowrap">
                  {page.sentences.length}문장
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-secondary/20 text-sm font-bold text-primary">
            총: {result.stats.pageCount}페이지 · {result.stats.sentenceCount}문장
          </div>
        </div>
      )}

      {result && result.errors.length === 0 && result.pages.length === 0 && (
        <p className="mt-4 text-sm text-muted-foreground">저장할 문장이 없습니다.</p>
      )}
    </Card>
  );
}