import React from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Info, Wand2 } from "lucide-react";
import { PAGE_TEXT_SAMPLE } from "@/lib/webzineListening/pageTextParser";

// 일반 교재 듣기 — 페이지별 직접 입력 ([PAGE n] 자동 분리)
export default function PageTextInputPanel({ text, onChange }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        <h3 className="font-bold text-primary">페이지별 직접 입력</h3>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(PAGE_TEXT_SAMPLE)}
            className="text-xs font-semibold text-primary hover:underline"
          >
            형식 복사
          </button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl gap-1.5"
            onClick={() => onChange(PAGE_TEXT_SAMPLE)}
          >
            <Wand2 className="w-3.5 h-3.5" /> 예시 채우기
          </Button>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-start gap-2 mb-3">
        <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
        <p className="text-xs text-blue-700 leading-relaxed">
          <strong>[PAGE 1]</strong> 로 시작하는 줄이 페이지 구분입니다. 숫자는 교재 실제 페이지 번호로
          그대로 저장되니 교재와 같은 번호를 쓰세요. 표시 뒤에 제목을 쓸 수 있고, 한 줄이 한 문장입니다.{" "}
          <strong>문장 = 뜻</strong> 형태로 쓰면 뜻도 함께 저장됩니다.
        </p>
      </div>

      <Textarea
        value={text}
        onChange={(e) => onChange(e.target.value)}
        rows={10}
        className="rounded-xl font-mono text-sm"
        placeholder={"[PAGE 1] 페이지 제목\n1. Hello, how are you? = 안녕하세요, 잘 지내세요?"}
      />
    </div>
  );
}