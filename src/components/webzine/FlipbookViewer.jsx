import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, Volume2 } from "lucide-react";
import { speakText, isSpeechSupported } from "@/lib/webzineListening/speech";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/AuthContext";
import { createTextbookTracker, CONTENT_TYPES } from "@/lib/textbookTracking";

const PAPER = "#fffdf6";
const FLIP_MS = 720;
const NARROW_MS = 430;

const KEYFRAMES = `
@keyframes ygFlipOutNext{from{transform:rotateY(0deg);opacity:1}to{transform:rotateY(-78deg);opacity:.12}}
@keyframes ygFlipOutPrev{from{transform:rotateY(0deg);opacity:1}to{transform:rotateY(78deg);opacity:.12}}
`;

/**
 * FlipbookViewer — 내장 웹교재를 실제 책처럼 넘겨 보는 뷰어.
 *
 * · 넓은 화면: 좌우 두 쪽을 펼친 채 종이 한 장이 책등(가운데)을 축으로 돌아가는 페이지 넘김
 * · 좁은 화면: 한 쪽씩 보여 주고 같은 방향으로 넘어가는 전환
 * · 쪽 번호(1 / 8, 2–3 / 8 …), 이전·다음 버튼, ← → 키, 쪽을 눌러 넘기기
 * · 각 문장마다 영어 문장 · 한글 뜻 · 예문 · 🔊 듣기(브라우저 음성)
 *
 * 데이터: webzine.pages = [
 *   { type:'cover', title, level, subtitle, note } |
 *   { type:'lesson', chapter, title, items:[{en, ko, ex, exKo}], tip }
 * ]
 */
export default function FlipbookViewer({ webzine, open, onOpenChange }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const pages = Array.isArray(webzine?.pages) ? webzine.pages : [];
  const total = pages.length;
  const trackerRef = useRef(null);

  const [isNarrow, setIsNarrow] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches
  );
  const [spread, setSpread] = useState(0);
  const [flip, setFlip] = useState(null);
  const [audioMsg, setAudioMsg] = useState("");
  const timersRef = useRef([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(max-width: 767px)");
    const onChange = () => setIsNarrow(mql.matches);
    mql.addEventListener("change", onChange);
    onChange();
    return () => mql.removeEventListener("change", onChange);
  }, []);

  // 펼침 구성 — 넓은 화면: [빈 속표지 | 표지], [2|3], [4|5] …, 좁은 화면: 한 쪽씩
  const spreads = useMemo(() => {
    if (!total) return [];
    if (isNarrow) return pages.map((_, i) => [i]);
    const out = [[null, 0]];
    for (let i = 1; i < total; i += 2) out.push(i + 1 < total ? [i, i + 1] : [i]);
    return out;
  }, [pages, total, isNarrow]);

  const lastIndex = Math.max(0, spreads.length - 1);

  // 열 때마다 표지부터
  useEffect(() => {
    if (!open || !webzine?.id) return;
    clearTimers();
    setSpread(0);
    setFlip(null);
    setAudioMsg("");
  }, [open, webzine?.id, clearTimers]);

  // 교재 공부 이력 — 플립북을 연 동안 읽은 쪽과 시간을 기록한다.
  useEffect(() => {
    if (!open || !user?.id || !webzine?.id || !total) return;
    trackerRef.current = createTextbookTracker({
      userId: user.id,
      userName: user.full_name || user.display_name || "",
      contentType: CONTENT_TYPES.webzine,
      contentId: webzine.id,
      title: webzine.title,
      level: webzine.level || "",
      totalPages: total,
    });
    trackerRef.current.openPage(1);
    const onVis = () => {
      if (document.hidden) trackerRef.current?.pause();
      else trackerRef.current?.resume();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      trackerRef.current?.finish();
      trackerRef.current = null;
    };
  }, [open, user?.id, webzine?.id, webzine?.title, webzine?.level, total]);

  // 펼친 쪽을 읽은 것으로 남긴다. 마지막 쪽에 닿으면 완독 표시.
  useEffect(() => {
    if (!open || !trackerRef.current) return;
    const shown = spreads[spread] || [];
    shown.forEach((i) => {
      if (i !== null && i !== undefined) trackerRef.current?.openPage(i + 1);
    });
    if (total > 0 && spread === spreads.length - 1) trackerRef.current?.complete();
  }, [open, spread, spreads, total]);

  const go = useCallback(
    (dir) => {
      if (flip) return;
      const to = dir === "next" ? spread + 1 : spread - 1;
      if (to < 0 || to > lastIndex) return;
      if (isNarrow) {
        setFlip({ from: spread, to, dir, angle: 0, animate: false });
        timersRef.current.push(
          window.setTimeout(() => {
            setSpread(to);
            setFlip(null);
          }, NARROW_MS)
        );
        return;
      }
      // 넓은 화면: 넘기는 종이를 각도 0°(또는 -180°)에 놓은 뒤 다음 프레임에 돌린다
      setFlip({ from: spread, to, dir, angle: dir === "next" ? 0 : -180, animate: false });
      const raf1 = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setFlip((f) => (f ? { ...f, angle: f.dir === "next" ? -180 : 0, animate: true } : f));
        });
      });
      timersRef.current.push(window.setTimeout(() => window.cancelAnimationFrame(raf1), FLIP_MS + 200));
      timersRef.current.push(
        window.setTimeout(() => {
          setSpread(to);
          setFlip(null);
        }, FLIP_MS)
      );
    },
    [flip, spread, lastIndex, isNarrow]
  );

  // 키보드 ← →
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go("next");
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go("prev");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  const play = useCallback(
    (text) => {
      if (!isSpeechSupported()) {
        setAudioMsg(t("flip.toastAudio"));
        window.setTimeout(() => setAudioMsg(""), 2600);
        return;
      }
      speakText(text, "en-US", 0.9);
    },
    [t]
  );

  if (!webzine || !total) return null;

  // 현재(넘기기 전) 펼침과 넘길 곳
  const shownSpread = spreads[flip ? flip.from : spread] || [];
  const targetSpread = flip ? spreads[flip.to] || [] : [];
  // 넓은 화면은 '넘기기 전'을 깔고 종이를 그 위에서 돌린다. 좁은 화면은 '넘길 곳'을 깔고 이전 쪽이 빠져나간다.
  const baseSpread = isNarrow && flip ? targetSpread : shownSpread;

  const leafFront = flip ? (flip.dir === "next" ? shownSpread[1] : shownSpread[0]) : undefined;
  const leafBack = flip ? (flip.dir === "next" ? targetSpread[0] : targetSpread[1]) : undefined;

  const pageLabel = (() => {
    const nums = shownSpread.filter((i) => i !== null && i !== undefined).map((i) => i + 1);
    if (nums.length > 1) return `${nums[0]}–${nums[nums.length - 1]} / ${total}`;
    return `${nums[0] ?? 1} / ${total}`;
  })();

  const atStart = spread === 0 && !flip;
  const atEnd = spread === lastIndex && !flip;

  const renderPage = (index, side) =>
    index === undefined || index === null ? (
      <BlankPaper side={side} />
    ) : (
      <BookPage page={pages[index]} number={index + 1} total={total} side={side} onListen={play} t={t} />
    );

  // 첫 펼침의 왼쪽은 책의 속표지(이용 안내) — 빈 종이 대신 안내를 둔다
  const renderSlot = (index, side) =>
    index === null ? (
      <InsideCoverPlate cover={pages[0]} total={total} t={t} />
    ) : (
      renderPage(index, side)
    );

  const bookClass =
    "relative mx-auto w-full max-w-[1000px] h-[60vh] min-h-[380px] max-h-[640px] rounded-xl overflow-hidden shadow-[0_18px_40px_-18px_rgba(60,45,20,.55)]";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[1180px] w-[97vw] p-0 gap-0 overflow-hidden max-h-[94vh] rounded-3xl">
        <style>{KEYFRAMES}</style>
        <DialogHeader className="px-4 py-3 border-b border-border shrink-0">
          <DialogTitle className="text-primary text-sm sm:text-base pr-8 flex items-center gap-2">
            <span className="truncate">{webzine.title}</span>
            {webzine.level && (
              <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                {webzine.level}
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="bg-gradient-to-b from-[#efe7d4] to-[#e2d7bf] px-2 sm:px-6 py-3 sm:py-5 select-none">
          {/* ── 좁은 화면: 한 쪽씩 ── */}
          {isNarrow ? (
            <div className={bookClass} style={{ backgroundColor: PAPER, perspective: "1600px" }}>
              <div className="h-full w-full">{renderPage(baseSpread[0], "right")}</div>
              {flip && (
                <div
                  className="absolute inset-0 z-10 overflow-hidden"
                  style={{
                    backgroundColor: PAPER,
                    transformOrigin: flip.dir === "next" ? "left center" : "right center",
                    animation: `${flip.dir === "next" ? "ygFlipOutNext" : "ygFlipOutPrev"} ${NARROW_MS}ms ease-in forwards`,
                  }}
                >
                  {renderPage(shownSpread[0], "right")}
                </div>
              )}
            </div>
          ) : (
            /* ── 넓은 화면: 두 쪽 펼침 + 종이 넘김 ── */
            <div className={bookClass} style={{ backgroundColor: PAPER, perspective: "2200px" }}>
              <div className="relative flex h-full w-full">
                <div className="relative h-full w-1/2" onClick={() => go("prev")}>
                  {renderSlot(baseSpread[0], "left")}
                </div>
                <div className="relative h-full w-1/2" onClick={() => go("next")}>
                  {renderPage(baseSpread[1], "right")}
                </div>
                <div
                  className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-6"
                  style={{
                    background:
                      "linear-gradient(90deg, rgba(90,70,30,.13) 0%, rgba(255,255,255,.5) 45%, rgba(90,70,30,.15) 100%)",
                  }}
                />
              </div>

              {flip && (
                <div
                  className="pointer-events-none absolute top-0 h-full w-1/2"
                  style={{ left: flip.dir === "next" ? "50%" : 0 }}
                >
                  <div
                    className="absolute inset-0"
                    style={{
                      transformStyle: "preserve-3d",
                      transformOrigin: flip.dir === "next" ? "left center" : "right center",
                      transform: `rotateY(${flip.angle}deg)`,
                      transition: flip.animate ? `transform ${FLIP_MS}ms cubic-bezier(.3,.06,.3,1)` : "none",
                      willChange: "transform",
                    }}
                  >
                    <div className="absolute inset-0 overflow-hidden" style={{ backfaceVisibility: "hidden" }}>
                      {renderPage(leafFront, flip.dir === "next" ? "right" : "left")}
                    </div>
                    <div
                      className="absolute inset-0 overflow-hidden"
                      style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
                    >
                      {renderPage(leafBack, flip.dir === "next" ? "left" : "right")}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 조작부 */}
          <div className="mx-auto mt-3 flex w-full max-w-[1000px] items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => go("prev")}
              disabled={atStart || !!flip}
              aria-label={t("flip.prev")}
              className="inline-flex items-center gap-1 rounded-xl bg-white/85 px-3 py-2 text-xs font-bold text-primary shadow-sm disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{t("flip.prev")}</span>
            </button>

            <div className="flex flex-col items-center gap-0.5">
              <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-black text-primary tabular-nums shadow-sm">
                {pageLabel}
              </span>
              <span className="text-[10px] text-amber-900/60">{audioMsg || t("flip.keyHint")}</span>
            </div>

            <button
              type="button"
              onClick={() => go("next")}
              disabled={atEnd || !!flip}
              aria-label={t("flip.next")}
              className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-35"
            >
              <span className="hidden sm:inline">{t("flip.next")}</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────────────────── 한 쪽(종이) ───────────────────────── */

function BlankPaper({ side }) {  return (
    <div
      className="h-full w-full"
      style={{
        background:
          side === "right"
            ? "linear-gradient(to right, rgba(120,95,45,.10), rgba(120,95,45,0) 18%), #f6efdd"
            : "linear-gradient(to left, rgba(120,95,45,.10), rgba(120,95,45,0) 18%), #f6efdd",
      }}
    />
  );
}

function BookPage({ page, number, total, side, onListen, t }) {
  const spineShadow =
    side === "right"
      ? "linear-gradient(to right, rgba(120,95,45,.16), rgba(120,95,45,0) 14%)"
      : "linear-gradient(to left, rgba(120,95,45,.16), rgba(120,95,45,0) 14%)";

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden" style={{ backgroundColor: PAPER }}>
      <div className="pointer-events-none absolute inset-0" style={{ background: spineShadow }} />
      <div className="relative flex h-full w-full flex-col overflow-hidden px-3 py-3 sm:px-5 sm:py-4">
        {page?.type === "cover" ? (
          <CoverPage page={page} t={t} />
        ) : (
          <LessonPage page={page} onListen={onListen} t={t} />
        )}
        <div className="mt-1 flex shrink-0 items-center justify-center text-[10px] font-bold tabular-nums text-amber-800/50">
          {number} / {total}
        </div>
      </div>
    </div>
  );
}

function InsideCoverPlate({ cover, total, t }) {
  return (
    <div className="flex h-full w-full flex-col justify-center px-2 text-left" style={{ backgroundColor: "#faf4e6" }}>
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700/70">YoungGo Click</p>
      <p className="mt-1 text-[13px] font-black leading-snug text-primary sm:text-base">{t("flip.plateTitle")}</p>
      <ol className="mt-2 space-y-1.5">
        {[1, 2, 3].map((n) => (
          <li key={n} className="flex items-start gap-1.5 text-[11px] leading-snug text-foreground/75 sm:text-[12px]">
            <span className="mt-[1px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[9px] font-black text-primary">
              {n}
            </span>
            <span>{t(`flip.howTo${n}`)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-[10px] font-semibold text-muted-foreground">
        {cover?.title ? `${cover.title} · ` : ""}
        {t("flip.pagesLabel", { n: total })}
      </p>
    </div>
  );
}

function CoverPage({ page, t }) {
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <span className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700/70">
        {t("flip.coverBadge")}
      </span>
      <div className="w-full border-y-2 border-primary/25 py-4">
        <h2 className="text-lg font-black leading-tight text-primary sm:text-2xl">{page.title}</h2>
        {page.level && (
          <p className="mt-1.5 text-[11px] font-bold uppercase tracking-widest text-secondary">{page.level}</p>
        )}
        {page.subtitle && (
          <p className="mx-auto mt-3 max-w-[22rem] text-[12px] font-semibold leading-relaxed text-foreground/75 sm:text-[13px]">
            {page.subtitle}
          </p>
        )}
      </div>
      {page.note && (
        <p className="mx-auto mt-3 max-w-[20rem] text-[11px] leading-relaxed text-muted-foreground">{page.note}</p>
      )}
      <p className="mt-3 text-[11px] font-semibold text-secondary">{t("flip.startHint")}</p>
    </div>
  );
}

function LessonPage({ page, onListen, t }) {
  if (!page) return <div className="h-full" />;
  const items = Array.isArray(page.items) ? page.items : [];
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0">
        {page.chapter && (
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-amber-700/70">{page.chapter}</p>
        )}
        <h3 className="text-[13px] font-black leading-snug text-primary sm:text-lg">{page.title}</h3>
      </div>

      <div className="mt-1.5 min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5 sm:space-y-2.5">
        {items.map((it, i) => (
          <div
            key={i}
            className="rounded-xl border border-amber-300/50 bg-white/80 px-2 py-1.5 shadow-[0_1px_2px_rgba(120,95,45,.06)] sm:px-3 sm:py-2.5"
          >
            <div className="flex items-start gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onListen(it.en);
                }}
                aria-label={t("flip.listenAria", { text: it.en })}
                className="mt-[1px] flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary/15 text-secondary hover:bg-secondary/25"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
              <p className="text-[12px] font-bold leading-snug text-primary sm:text-sm">{it.en}</p>
            </div>
            <p className="ml-[30px] text-[11px] leading-snug text-foreground/80 sm:text-[13px]">{it.ko}</p>
            {it.ex && (
              <div className="ml-[30px] mt-1 flex items-start gap-1 text-[10.5px] leading-snug text-muted-foreground sm:text-[12px]">
                <span className="mt-[1px] shrink-0 rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-800 sm:text-[10px]">
                  {t("flip.example")}
                </span>
                <span className="min-w-0">
                  {it.ex}
                  {it.exKo ? <span className="block text-[10px] text-muted-foreground/80 sm:text-[11.5px]">{it.exKo}</span> : null}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onListen(it.ex);
                  }}
                  aria-label={t("flip.listenAria", { text: it.ex })}
                  className="mt-[1px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-secondary/70 hover:bg-secondary/15 hover:text-secondary"
                >
                  <Volume2 className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {page.tip && (
        <p className="mt-1.5 shrink-0 border-l-2 border-secondary/40 pl-2 text-[10px] leading-snug text-muted-foreground sm:text-[11.5px]">
          {page.tip}
        </p>
      )}
    </div>
  );
}
