import React from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";

/**
 * SentenceGuideBanner — 홈 1클릭 진입 배너: 🧱 영어 문장 만들기 웹진 (#/sentence-guide)
 *  · [누가] + [동사] + [무엇을·어디에] 3칸 탭 조합 · He/She → -s / -es / -ies 자동 변화.
 *  · 문구는 sg.* i18n 키(7개 언어)를 쓴다. 영어 예문은 예문 영역(data-ko-example 아님 · dir="ltr")에만.
 */
export default function SentenceGuideBanner() {
  const { t } = useI18n();

  return (
    <section className="relative overflow-hidden bg-white py-6 md:py-10" data-testid="home-sentence-guide-banner">
      <div className="mx-auto max-w-6xl px-4">
        <div className="grid overflow-hidden rounded-3xl border-2 border-fuchsia-200 bg-gradient-to-br from-violet-50 via-fuchsia-50/70 to-amber-50 shadow-lg shadow-fuchsia-900/5 md:grid-cols-[1.05fr_0.95fr]">
          <div className="flex flex-col justify-center p-5 sm:p-7 md:p-9">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-fuchsia-500 px-3 py-1 text-[11.5px] font-extrabold text-white shadow-sm">
              {t("sg.homeBadge")}
            </span>
            <h2 className="mt-2.5 break-keep text-xl font-extrabold text-slate-900 md:text-3xl">
              {t("sg.homeTitle")}
            </h2>
            <p className="mt-2 break-keep text-sm leading-relaxed text-slate-600 md:text-[15px]">
              {t("sg.homeSubtitle")}
            </p>
            <div className="mt-4">
              <Link
                to="/sentence-guide"
                data-testid="home-sentence-guide-link"
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-3 text-sm font-black text-white shadow-lg shadow-fuchsia-500/25 transition hover:-translate-y-0.5 hover:brightness-105 sm:w-auto"
              >
                {t("sg.homeCta")}
              </Link>
            </div>
          </div>

          {/* 오른쪽: 3칸 색깔 공식 미리보기 */}
          <div className="flex items-center justify-center p-4 sm:p-6">
            <div className="grid w-full max-w-sm grid-cols-1 gap-2">
              <div className="flex items-center gap-2 rounded-2xl border-2 border-violet-200 bg-white px-3 py-2.5 shadow-sm">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-base" aria-hidden="true">👤</span>
                <span className="text-[11px] font-black uppercase tracking-wide text-violet-600">{t("sg.ruleWho")}</span>
                <span dir="ltr" className="ml-auto text-lg font-black text-slate-900">I / He / She</span>
              </div>
              <div className="flex items-center gap-2 rounded-2xl border-2 border-orange-200 bg-white px-3 py-2.5 shadow-sm">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-base" aria-hidden="true">🏃</span>
                <span className="text-[11px] font-black uppercase tracking-wide text-orange-600">{t("sg.ruleVerb")}</span>
                <span className="ml-auto flex items-center gap-1 text-base font-black">
                  <span dir="ltr" className="rounded-lg bg-sky-200 px-1.5 text-slate-900">eat</span>
                  <span className="text-slate-400">→</span>
                  <span dir="ltr" className="rounded-lg bg-fuchsia-200 px-1.5 text-fuchsia-950">eats</span>
                </span>
              </div>
              <div className="flex items-center gap-2 rounded-2xl border-2 border-amber-200 bg-white px-3 py-2.5 shadow-sm">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-base" aria-hidden="true">🎯</span>
                <span className="text-[11px] font-black uppercase tracking-wide text-amber-600">{t("sg.ruleWhat")}</span>
                <span className="ml-auto flex items-center gap-1">
                  <span dir="ltr" className="rounded-lg bg-amber-200 px-1.5 text-base font-black text-amber-950">an apple</span>
                  <span dir="ltr" className="rounded-lg bg-emerald-200 px-1.5 text-base font-black text-emerald-950">to school</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
