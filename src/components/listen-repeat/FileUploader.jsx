import React, { useRef, useState } from "react";
import { Upload, FileText, Image as ImageIcon, Loader2 } from "lucide-react";

// 파일 업로드 영역 — 브라우저 메모리에서만 처리, 서버 저장 없음
export default function FileUploader({ onFiles, processing }) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [pending, setPending] = useState([]);

  const accept = (fileList) => {
    const arr = Array.from(fileList).slice(0, 2);
    setPending(arr);
    onFiles(arr);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (processing) return;
    if (e.dataTransfer.files?.length) accept(e.dataTransfer.files);
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!processing) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => !processing && inputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
          dragOver
            ? "border-secondary bg-secondary/5"
            : "border-border hover:border-primary/40 hover:bg-muted/30"
        } ${processing ? "opacity-60 pointer-events-none" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
          multiple
          max="2"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) accept(e.target.files);
            e.target.value = "";
          }}
        />
        <div className="w-14 h-14 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center mb-3">
          {processing ? (
            <Loader2 className="w-7 h-7 text-primary animate-spin" />
          ) : (
            <Upload className="w-7 h-7 text-primary" />
          )}
        </div>
        <p className="font-bold text-foreground mb-1">
          {processing ? "문장을 읽는 중..." : "학습 자료를 선택하세요"}
        </p>
        <p className="text-sm text-muted-foreground">
          JPG·JPEG·PNG·PDF 최대 2개 파일
          <br />
          (PDF는 파일당 최대 2페이지)
        </p>
      </div>

      {pending.length > 0 && !processing && (
        <div className="flex flex-wrap gap-2 mt-3">
          {pending.map((f, i) => (
            <div
              key={i}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-muted text-sm font-medium"
            >
              {f.type.startsWith("image/") ? (
                <ImageIcon className="w-4 h-4 text-primary" />
              ) : (
                <FileText className="w-4 h-4 text-primary" />
              )}
              <span className="max-w-[160px] truncate">{f.name}</span>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground mt-3 text-center">
        선택한 파일은 서버에 저장되지 않고 현재 기기의 브라우저에서만 처리됩니다.
      </p>
    </div>
  );
}