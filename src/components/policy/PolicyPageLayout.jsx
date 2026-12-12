import React from "react";
import { AlertCircle } from "lucide-react";

// 정책 문서 공통 레이아웃 — 검토 전 초안임을 항상 표시합니다.
export default function PolicyPageLayout({ title, versionLabel, sections }) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <h1 className="text-2xl sm:text-3xl font-black text-primary mb-3">{title}</h1>
      <p className="text-sm text-muted-foreground mb-6">
        시행일: 미정 (법률 검토 후 확정) · 문서 버전: {versionLabel}
      </p>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 mb-8">
        <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-amber-900 leading-relaxed">
          <p className="font-bold mb-1">검토 전 초안입니다</p>
          <p>
            아래 내용은 페이지 구조만 갖춘 초안이며, 확정되지 않은 사항은 임의로 정하지 않았습니다.
            운영 정보 확정과 법률 검토 후 공개됩니다.
          </p>
        </div>
      </div>

      <div className="space-y-7">
        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="text-base font-black text-primary mb-2">{s.title}</h2>
            <p className="text-sm text-foreground/80 leading-relaxed">{s.body}</p>
            {s.pending?.length ? (
              <ul className="mt-2 space-y-1">
                {s.pending.map((p) => (
                  <li key={p} className="text-sm text-muted-foreground">
                    • {p}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
    </div>
  );
}