import React from "react";
import { Eye, EyeOff, Volume2 } from "lucide-react";

// 일반 교재 듣기 — 음성 공개/비공개 + 교재별 음성 언어 선택
export const SPEECH_LANGS = [
  { id: "en-US", label: "영어 (English)" },
  { id: "ko-KR", label: "한국어 (Korean)" },
];

export default function ListeningSettingsPanel({ isPublic, setIsPublic, speechLang, setSpeechLang }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <div>
        <p className="text-sm font-bold text-primary mb-1">음성 공개 설정</p>
        <p className="text-xs text-muted-foreground mb-2">
          비공개로 두면 관리자만 확인할 수 있고 학생 화면에는 표시되지 않습니다.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setIsPublic(true)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
              isPublic ? "bg-secondary text-white border-secondary" : "border-border text-muted-foreground hover:border-secondary/40"
            }`}
          >
            <Eye className="w-4 h-4" /> 공개
          </button>
          <button
            type="button"
            onClick={() => setIsPublic(false)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
              !isPublic ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/40"
            }`}
          >
            <EyeOff className="w-4 h-4" /> 비공개
          </button>
        </div>
      </div>

      <div>
        <p className="flex items-center gap-1.5 text-sm font-bold text-primary mb-1">
          <Volume2 className="w-4 h-4" /> 음성 언어
        </p>
        <p className="text-xs text-muted-foreground mb-2">
          이 교재의 문장을 읽어 줄 음성 언어입니다. 한국어 교재는 한국어를 선택하세요.
        </p>
        <div className="flex gap-2 flex-wrap">
          {SPEECH_LANGS.map((lang) => (
            <button
              key={lang.id}
              type="button"
              onClick={() => setSpeechLang(lang.id)}
              className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
                speechLang === lang.id
                  ? "bg-primary text-white border-primary"
                  : "border-border text-muted-foreground hover:border-primary/40"
              }`}
            >
              {lang.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}