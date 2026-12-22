import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import {
  YOUNGGO_3D_URL,
  YOUNGGO_3D_VERBS_URL,
  YOUNGGO_3D_SCRAMBLE_URL,
  computeStudySummary,
  readLocalWrongCount,
  readThreeDProgress,
} from "@/lib/younggoStudy";

const COACH_STYLE = {
  game: { box: "border-amber-300 bg-amber-50 text-amber-900", btn: "bg-amber-500 hover:bg-amber-600" },
  wrong: { box: "border-rose-300 bg-rose-50 text-rose-900", btn: "bg-rose-500 hover:bg-rose-600" },
  world: { box: "border-indigo-300 bg-indigo-50 text-indigo-900", btn: "bg-indigo-500 hover:bg-indigo-600" },
  complete: { box: "border-emerald-300 bg-emerald-50 text-emerald-900", btn: "" },
};

const COACH_MSG_KEY = {
  game: "sc.coachGame",
  wrong: "sc.coachWrong",
  world: "sc.coachWorld",
  complete: "sc.coachComplete",
};

/**
 * 📚 내 공부 이력 — 영고 × 영고학원 3D 통합 공부 카드
 *  · 왼쪽: 영고 공부(게임 판수 · 평균 점수 · 정확도 · 연속 학습 + 🧱 문장 만들기 웹진 1클릭)
 *  · 오른쪽: 영고학원 3D(동사 액션 챌린지 60동사·10팩·시제 표현 · 문장 나열 · 3D 방탈출) + 바로 가기 버튼
 *  · 아래: 부족한 항목 다정한 코칭 배너 + 바로 가기 버튼
 *  · 외부 비용 0 (서버 호출 없음 · 이 기기 기록 + 넘겨받은 게임 결과 props)
 */
export default function YoungGoUnifiedStudyCard({ results = [], profile = null, loading = false }) {
  const { t } = useI18n();
  const [threeD, setThreeD] = useState(() => readThreeDProgress());
  const [wrongCount, setWrongCount] = useState(() => readLocalWrongCount());

  const refresh = useCallback(() => {
    setThreeD(readThreeDProgress());
    setWrongCount(readLocalWrongCount());
  }, []);

  useEffect(() => {
    refresh();
    const onStorage = () => refresh();
    const onFocus = () => refresh();
    const onPageShow = (ev) => { if (ev && ev.persisted) refresh(); };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("yg-wrong-notebook-changed", refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("yg-wrong-notebook-changed", refresh);
    };
  }, [refresh]);

  const summary = useMemo(
    () => computeStudySummary({ results, profile, wrongRemaining: wrongCount, threeD }),
    [results, profile, wrongCount, threeD]
  );

  const loaded = !loading;
  const { younggo, world, coachKind, coachValue, caughtUp } = summary;

  if (loading && !results.length) {
    return (
      <section
        data-testid="unified-study-card"
        data-loaded="0"
        className="overflow-hidden rounded-3xl border-2 border-sky-300 bg-gradient-to-br from-sky-50 via-white to-amber-50 p-5 shadow-md md:p-7"
      >
        <div className="h-5 w-48 animate-pulse rounded bg-sky-100" />
        <div className="mt-2 h-3 w-72 max-w-full animate-pulse rounded bg-slate-100" />
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
          <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
        </div>
        <p className="mt-3 text-xs font-semibold text-slate-500">{t("sc.loading")}</p>
      </section>
    );
  }

  const coachStyle = COACH_STYLE[coachKind] || COACH_STYLE.complete;
  const coachVars = coachKind === "wrong" ? { n: coachValue } : undefined;
  const verbPct = world.verbsTotal > 0 ? Math.round((world.verbsDone / world.verbsTotal) * 100) : 0;

  return (
    <section
      data-testid="unified-study-card"
      data-loaded={loaded ? "1" : "0"}
      data-coach={coachKind}
      data-caught-up={caughtUp ? "1" : "0"}
      className="overflow-hidden rounded-3xl border-2 border-sky-300 bg-gradient-to-br from-sky-50 via-white to-amber-50 p-4 shadow-md md:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-black tracking-tight text-slate-900 md:text-xl">📚 {t("sc.title")}</h2>
            <span className="inline-flex max-w-full items-center rounded-full bg-sky-500 px-2.5 py-0.5 text-[11px] font-black text-white">
              {t("sc.badge")}
            </span>
          </div>
          <p className="mt-1 break-keep text-sm font-semibold text-slate-600">{t("sc.subtitle")}</p>
        </div>
        <span
          data-testid="unified-coach-status"
          className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-black ${
            caughtUp ? "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300" : "bg-amber-100 text-amber-800 ring-1 ring-amber-300"
          }`}
        >
          {caughtUp ? t("sc.statusDone") : t("sc.statusTodo")}
        </span>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {/* ── 영고 English Go (일반 사이트 공부) ── */}
        <div data-testid="unified-younggo" className="min-w-0 rounded-2xl border-2 border-amber-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-xl" aria-hidden="true">🎓</span>
            <div className="min-w-0">
              <h3 className="break-keep text-sm font-black text-slate-900 md:text-base">{t("sc.younggoTitle")}</h3>
              <p className="break-keep text-[11px] font-bold text-slate-500">{t("sc.younggoSub")}</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="min-w-0 rounded-xl border border-amber-100 bg-amber-50/70 px-2.5 py-2">
              <p className="break-keep text-[10.5px] font-bold leading-tight text-amber-800/80">{t("sc.statGames")}</p>
              <p data-testid="unified-younggo-games" className="mt-0.5 text-base font-black text-slate-900">
                {t("sc.statGamesValue", { n: younggo.games })}
              </p>
            </div>
            <div className="min-w-0 rounded-xl border border-emerald-100 bg-emerald-50/70 px-2.5 py-2">
              <p className="break-keep text-[10.5px] font-bold leading-tight text-emerald-800/80">{t("sc.statAvg")}</p>
              <p data-testid="unified-younggo-avg" className="mt-0.5 text-base font-black text-slate-900">
                {t("sc.statAvgValue", { n: younggo.avgScore })}
              </p>
            </div>
            <div className="min-w-0 rounded-xl border border-sky-100 bg-sky-50/70 px-2.5 py-2">
              <p className="break-keep text-[10.5px] font-bold leading-tight text-sky-800/80">{t("sc.statAccuracy")}</p>
              <p data-testid="unified-younggo-accuracy" className="mt-0.5 text-base font-black text-slate-900">
                {t("sc.statAccuracyValue", { n: younggo.accuracy })}
              </p>
            </div>
            <div className="min-w-0 rounded-xl border border-rose-100 bg-rose-50/70 px-2.5 py-2">
              <p className="break-keep text-[10.5px] font-bold leading-tight text-rose-800/80">{t("sc.statStreak")}</p>
              <p data-testid="unified-younggo-streak" className="mt-0.5 text-base font-black text-slate-900">
                {t("sc.statStreakValue", { n: younggo.streakDays })}
              </p>
            </div>
          </div>
          {younggo.games === 0 && (
            <p className="mt-2 break-keep rounded-xl border border-dashed border-amber-300 bg-amber-50/60 px-2.5 py-2 text-[11px] font-black text-amber-900">
              {t("sc.emptyGame")}
            </p>
          )}
          <Link
            to="/sentence-guide"
            data-testid="unified-sentence-guide-link"
            className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl border-2 border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-black text-amber-900 shadow-sm transition hover:bg-amber-100"
          >
            {t("sc.sentenceCta")}
          </Link>
        </div>

        {/* ── 영고학원 3D (3D 동사·방탈출) ── */}
        <div data-testid="unified-world" className="min-w-0 rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-xl" aria-hidden="true">🏫</span>
            <div className="min-w-0">
              <h3 className="break-keep text-sm font-black text-slate-900 md:text-base">{t("sc.worldTitle")}</h3>
              <p className="break-keep text-[11px] font-bold text-slate-500">{t("sc.worldSub")}</p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="min-w-0 rounded-xl border border-indigo-100 bg-indigo-50/70 px-2.5 py-2">
              <p className="break-keep text-[10.5px] font-bold leading-tight text-indigo-800/80">{t("sc.verbsLabel")}</p>
              <p data-testid="unified-world-verbs" className="mt-0.5 text-base font-black text-slate-900">
                {t("sc.verbsValue", { done: world.verbsDone, total: world.verbsTotal })}
              </p>
            </div>
            <div className="min-w-0 rounded-xl border border-fuchsia-100 bg-fuchsia-50/70 px-2.5 py-2">
              <p className="break-keep text-[10.5px] font-bold leading-tight text-fuchsia-800/80">{t("sc.packsLabel")}</p>
              <p data-testid="unified-world-packs" className="mt-0.5 text-base font-black text-slate-900">
                {t("sc.packsValue", { done: world.packsCompleted, total: world.packsTotal })}
              </p>
            </div>
          </div>

          {/* 동사 진행 막대 */}
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-indigo-100" aria-hidden="true">
            <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 transition-all" style={{ width: `${verbPct}%` }} />
          </div>

          {/* 시제별 표현(현재·과거·미래) 진행 — tenseVerbs 실제 저장값 */}
          <div data-testid="unified-world-tenses" className="mt-2 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-sky-100 bg-sky-50/60 px-2.5 py-1.5">
            <p className="break-keep text-[11px] font-black text-slate-800">⏳ {t("sc.tensesLabel")}</p>
            <p data-testid="unified-world-tenses-value" className="break-keep text-[11.5px] font-black text-slate-900">
              {t("sc.tensesValue", {
                done: world.expressionsDone,
                total: world.expressionsTotal,
                present: world.tensePresent,
                past: world.tensePast,
                future: world.tenseFuture,
              })}
            </p>
          </div>

          {/* 🧩 영어 문장 나열 (yg3d_scramble_progress_v1) — 완료 레벨 · 다시 볼 문장 */}
          <div data-testid="unified-world-scramble" className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <p className="break-keep text-[11px] font-black text-slate-800">🧩 {t("sc.scrambleLabel")}</p>
              <p data-testid="unified-world-scramble-value" className="break-keep text-[11.5px] font-black text-slate-900">
                {t("sc.scrambleValue", { done: world.scrambleLevelsDone, total: world.scrambleLevelsTotal, n: world.scrambleReview })}
              </p>
            </div>
            <a
              href={YOUNGGO_3D_SCRAMBLE_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="unified-world-scramble-cta"
              data-href={YOUNGGO_3D_SCRAMBLE_URL}
              className="mt-1.5 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-emerald-500 px-3 py-2 text-center text-xs font-black text-white shadow-sm transition hover:bg-emerald-600"
            >
              {t("sc.scrambleCta")}
            </a>
          </div>

          <div data-testid="unified-world-escape" className="mt-2 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-indigo-100 bg-indigo-50/50 px-2.5 py-2">
            <p className="break-keep text-[11px] font-black text-slate-800">🔑 {t("sc.escapeLabel")}</p>
            <p className="text-[11.5px] font-black text-slate-900">
              {t("sc.escapePlays", { n: world.escapePlays })} · {t("sc.escapeCompleted", { n: world.escapeCompleted })} · {t("sc.bestScore", { n: world.escapeBest })}
            </p>
          </div>
          <div data-testid="unified-world-say" className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-indigo-100 bg-white px-2.5 py-1.5">
            <p className="break-keep text-[11px] font-black text-slate-800">🗣️ {t("sc.sayLabel")}</p>
            <p className="text-[11.5px] font-black text-slate-900">{t("sc.sayValue", { n: world.say })}</p>
          </div>

          {!world.has && (
            <p className="mt-2 break-keep rounded-xl border border-dashed border-indigo-300 bg-indigo-50/60 px-2.5 py-2 text-[11px] font-black text-indigo-900">
              {t("sc.empty3d")}
            </p>
          )}

          <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <a
              href={YOUNGGO_3D_VERBS_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="unified-world-verbs-cta"
              data-href={YOUNGGO_3D_VERBS_URL}
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-indigo-500 px-3 py-2 text-center text-xs font-black text-white shadow-sm transition hover:bg-indigo-600"
            >
              {t("sc.verbsCta")}
            </a>
            <a
              href={YOUNGGO_3D_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="unified-world-cta"
              data-href={YOUNGGO_3D_URL}
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl border-2 border-indigo-300 bg-white px-3 py-2 text-center text-xs font-black text-indigo-800 shadow-sm transition hover:bg-indigo-50"
            >
              {t("sc.worldCta")}
            </a>
          </div>
        </div>
      </div>

      {/* ── 부족 코칭 배너 ── */}
      <div
        data-testid="unified-coach-banner"
        data-kind={coachKind}
        className={`mt-4 rounded-2xl border-2 px-4 py-3.5 ${coachStyle.box}`}
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <p data-testid="unified-coach-text" className="break-keep text-sm font-black leading-snug md:text-base">
            {t(COACH_MSG_KEY[coachKind] || COACH_MSG_KEY.complete, coachVars)}
          </p>
          {coachKind === "game" && (
            <Link
              to="/games"
              data-testid="unified-coach-cta"
              className={`inline-flex min-h-[48px] w-full shrink-0 items-center justify-center rounded-xl px-4 py-3 text-xs font-black text-white shadow-md transition sm:w-auto ${coachStyle.btn}`}
            >
              {t("sc.ctaGame")}
            </Link>
          )}
          {coachKind === "wrong" && (
            <Link
              to="/wrong-notebook"
              data-testid="unified-coach-cta"
              className={`inline-flex min-h-[48px] w-full shrink-0 items-center justify-center rounded-xl px-4 py-3 text-xs font-black text-white shadow-md transition sm:w-auto ${coachStyle.btn}`}
            >
              {t("sc.ctaWrong")}
            </Link>
          )}
          {coachKind === "world" && (
            <a
              href={YOUNGGO_3D_VERBS_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="unified-coach-cta"
              className={`inline-flex min-h-[48px] w-full shrink-0 items-center justify-center rounded-xl px-4 py-3 text-xs font-black text-white shadow-md transition sm:w-auto ${coachStyle.btn}`}
            >
              {t("sc.ctaWorld")}
            </a>
          )}
        </div>
      </div>

      <p className="mt-2.5 break-keep text-[11px] font-bold text-slate-500">🎯 {t("sc.goalLine")}</p>
      <p data-testid="unified-device-note" className="mt-1.5 break-keep text-[11px] font-semibold text-slate-500">{t("sc.deviceNote")}</p>
    </section>
  );
}
