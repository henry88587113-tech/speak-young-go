import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

// 학습 유형 카드 — 등록된 실제 교재의 표지/제목만 표시 (가상 데이터 없음)
// 표지가 없으면 기존 기본 placeholder(아이콘 배경)를 사용합니다.
export default function TextbookTypeCard({
  to,
  typeLabel,
  title,
  description,
  coverSrc,
  meta = [],
  buttonLabel,
  icon: Icon,
  onCoverError,
}) {
  return (
    <div className="h-full flex flex-col rounded-2xl border border-border bg-white shadow-sm hover:shadow-lg transition-shadow overflow-hidden">
      {/* 카드 전체 클릭 = 버튼과 동일한 경로 */}
      <Link to={to} className="block" aria-label={`${title} — ${buttonLabel}`}>
        <div className="relative h-52 sm:h-60 bg-gradient-to-br from-sky-100 via-sky-50 to-emerald-50 flex items-center justify-center p-4">
          {coverSrc ? (
            <img
              src={coverSrc}
              alt={`${title} 표지`}
              className="max-h-full max-w-full object-contain drop-shadow"
              loading="lazy"
              onError={onCoverError}
            />
          ) : (
            <Icon className="w-16 h-16 text-primary/20" />
          )}
          <span className="absolute top-3 left-3 text-xs font-bold text-white bg-primary/85 px-2.5 py-1 rounded-full">
            {typeLabel}
          </span>
        </div>
      </Link>

      <div className="p-4 sm:p-5 flex-1 flex flex-col gap-2">
        <Link to={to} className="block">
          <h3 className="text-base sm:text-lg font-black text-primary leading-snug line-clamp-2 min-h-[3.25rem]">
            {title}
          </h3>
        </Link>

        <div className="flex flex-wrap gap-1.5 min-h-[1.5rem]">
          {meta.map((item) => (
            <span
              key={item}
              className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-semibold"
            >
              {item}
            </span>
          ))}
        </div>

        <p className="text-sm text-muted-foreground line-clamp-2">{description}</p>

        <Link
          to={to}
          className="mt-4 inline-flex items-center justify-center gap-2 w-full min-h-[48px] px-5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-colors"
        >
          {buttonLabel} <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}