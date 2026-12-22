import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { speakTutor, stopTutorSpeech } from "@/lib/tutorSpeech";
import {
  RULE_CARDS,
  SUBJECTS,
  TENSES,
  VERBS,
  VERB_ORDER,
  YOUNGGO_3D_URL,
  YOUNGGO_3D_VERBS_URL,
  buildRuleExample,
  buildSentence,
  middlesForVerb,
  verbsForMiddle,
} from "@/lib/sentenceGuide";

/**
 * 🧱 영어 문장 만들기 웹진 (#/sentence-guide) — 한국 초·중학생용!
 *  · 색깔 규칙 공식: [누가: I/You/He/She/We] + [동사: eat/eats·go/goes·drink/drinks·study/studies] + [무엇을·어디에]
 *  · 가장 많이 틀리는 실수 자동 색깔 표시: He/She → -s / -es / -ies
 *  · 탭해서 조합: 큰 버튼 3칸 → 완성 문장 + 한국어 뜻 + 🔊 듣기 / 🐢 0.75x 천천히 듣기 (성우 음성 · 실패 시 브라우저 TTS)
 *  · 시제 카드 3장: 어제 ⏪ · 지금 ▶️ · 내일 ⏩ + 듣기
 *  · 영고학원 3D 동사 액션 챌린지(#/verbs) 바로 가기
 *  드래그·타이핑 0 · 48px+ 큰 터치 버튼 · 모바일 390px 가로 넘침 0
 */
export default function SentenceGuidePage() {
  const { t } = useI18n();

  /* ── 탭해서 문장 만들기 ── */
  const [subjectId, setSubjectId] = useState("he");
  const [verbId, setVerbId] = useState("eat");
  const [middleId, setMiddleId] = useState("apple");

  const sentence = useMemo(
    () => buildSentence({ subjectId, verbId, middleId, tense: "present" }),
    [subjectId, verbId, middleId]
  );

  /* ── 규칙 카드 3장: 주어 선택 (기본 I → 눌러서 He/She 비교) ── */
  const [ruleSubjects, setRuleSubjects] = useState({ s: "he", es: "she", ies: "he" });
  const pickRuleSubject = (ruleId, id) => setRuleSubjects((prev) => ({ ...prev, [ruleId]: id }));

  /* ── 영어 TTS (성우 음성 우선 · 브라우저 음성 자동 폴백) ── */
  const speakRef = useRef(null);
  const [playingId, setPlayingId] = useState("");

  const stopSpeaking = useCallback(() => {
    try { speakRef.current?.cancel?.(); } catch (e) { /* noop */ }
    speakRef.current = null;
    try { stopTutorSpeech(); } catch (e) { /* noop */ }
    setPlayingId("");
  }, []);

  const speakEn = useCallback(
    (text, { slow = false, id = "sentence" } = {}) => {
      const value = String(text || "").trim();
      if (!value) return;
      try { speakRef.current?.cancel?.(); } catch (e) { /* noop */ }
      try { stopTutorSpeech(); } catch (e) { /* noop */ }
      setPlayingId(id);
      // 0.75x 느리게: 성우 음성은 rate=-25% · 브라우저 음성은 0.75
      speakRef.current = speakTutor({
        text: value,
        lang: "en-US",
        rate: slow ? 0.75 : 0.95,
        apiRate: slow ? "-25%" : "-6%",
        onEnd: () => setPlayingId((cur) => (cur === id ? "" : cur)),
      });
    },
    []
  );

  useEffect(() => () => stopSpeaking(), [stopSpeaking]);

  const pickSubject = (id) => {
    setSubjectId(id);
    const next = buildSentence({ subjectId: id, verbId, middleId, tense: "present" });
    speakEn(next.en, { id: "sentence" });
  };

  const pickVerb = (id) => {
    const allowed = middlesForVerb(id);
    const nextMiddle = allowed.some((m) => m.id === middleId) ? middleId : (allowed[0]?.id || middleId);
    setVerbId(id);
    setMiddleId(nextMiddle);
    const next = buildSentence({ subjectId, verbId: id, middleId: nextMiddle, tense: "present" });
    speakEn(next.en, { id: "sentence" });
  };

  const pickMiddle = (id) => {
    const allowedVerbs = verbsForMiddle(id);
    const nextVerb = allowedVerbs.includes(verbId) ? verbId : (allowedVerbs[0] || verbId);
    setMiddleId(id);
    setVerbId(nextVerb);
    const next = buildSentence({ subjectId, verbId: nextVerb, middleId: id, tense: "present" });
    speakEn(next.en, { id: "sentence" });
  };

  const middleOptions = middlesForVerb(sentence.verbId);
  const verbOptions = VERB_ORDER;

  const slotButtonClass = (active, tone) => {
    const base =
      "flex min-h-[56px] w-full items-center justify-center gap-1.5 rounded-2xl border-2 px-3 py-2 text-center font-black shadow-sm transition active:scale-[0.97]";
    if (active) {
      if (tone === "violet") return `${base} border-violet-500 bg-violet-500 text-white shadow-md`;
      if (tone === "amber") return `${base} border-amber-500 bg-amber-400 text-amber-950 shadow-md`;
      if (tone === "emerald") return `${base} border-emerald-500 bg-emerald-400 text-emerald-950 shadow-md`;
      return `${base} border-orange-500 bg-orange-400 text-orange-950 shadow-md`;
    }
    if (tone === "violet") return `${base} border-violet-200 bg-white text-violet-900 hover:bg-violet-50`;
    if (tone === "amber") return `${base} border-amber-200 bg-white text-amber-900 hover:bg-amber-50`;
    if (tone === "emerald") return `${base} border-emerald-200 bg-white text-emerald-900 hover:bg-emerald-50`;
    return `${base} border-orange-200 bg-white text-orange-900 hover:bg-orange-50`;
  };

  const ruleTone = {
    sky: {
      card: "border-sky-300 bg-gradient-to-b from-sky-50 to-white",
      title: "text-sky-900",
      desc: "text-sky-800/90",
      chipOn: "border-sky-500 bg-sky-500 text-white",
      chipOff: "border-sky-200 bg-white text-sky-900",
      highlight: "text-sky-700",
      badge: "bg-sky-100 text-sky-800",
    },
    amber: {
      card: "border-amber-300 bg-gradient-to-b from-amber-50 to-white",
      title: "text-amber-900",
      desc: "text-amber-800/90",
      chipOn: "border-amber-500 bg-amber-400 text-amber-950",
      chipOff: "border-amber-200 bg-white text-amber-900",
      highlight: "text-amber-700",
      badge: "bg-amber-100 text-amber-800",
    },
    violet: {
      card: "border-violet-300 bg-gradient-to-b from-violet-50 to-white",
      title: "text-violet-900",
      desc: "text-violet-800/90",
      chipOn: "border-violet-500 bg-violet-500 text-white",
      chipOff: "border-violet-200 bg-white text-violet-900",
      highlight: "text-violet-700",
      badge: "bg-violet-100 text-violet-800",
    },
  };

  const ruleDescKey = { s: "sg.ruleSDesc", es: "sg.ruleEsDesc", ies: "sg.ruleIesDesc" };

  const result = sentence;

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 md:py-10" data-testid="sentence-guide-page">
        {/* ── 히어로 ── */}
        <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-amber-400 p-5 text-white shadow-lg md:p-8">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-[11.5px] font-black">
            {t("sg.badge")}
          </span>
          <h1 className="mt-2 break-keep text-2xl font-black tracking-tight md:text-4xl">
            🧱 {t("sg.title")}
          </h1>
          <p className="mt-2 max-w-2xl break-keep text-sm font-semibold leading-relaxed text-white/95 md:text-base">
            {t("sg.subtitle")}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={YOUNGGO_3D_VERBS_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="sentence-world-cta"
              data-href={YOUNGGO_3D_VERBS_URL}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-black text-fuchsia-700 shadow-md transition hover:-translate-y-0.5 hover:bg-fuchsia-50"
            >
              {t("sg.worldCta")}
            </a>
          </div>
        </section>

        {/* ── 1) 색깔 규칙 공식: [누가] + [동사] + [무엇을·어디에] ── */}
        <section className="mt-6 rounded-3xl border-2 border-violet-200 bg-white p-4 shadow-sm md:p-6" data-testid="sentence-guide-rule">
          <h2 className="text-lg font-black text-slate-900 md:text-xl">{t("sg.ruleTitle")}</h2>
          <p className="mt-1 break-keep text-sm font-semibold text-slate-600">{t("sg.ruleSub")}</p>

          <div className="mt-4 flex flex-col items-stretch gap-2 sm:flex-row sm:items-stretch" data-testid="sentence-guide-formula">
            <div className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-2xl border-2 border-violet-300 bg-violet-50 px-3 py-3 text-center">
              <span className="text-[11px] font-black uppercase tracking-wide text-violet-700">{t("sg.ruleWho")}</span>
              <span dir="ltr" className="mt-0.5 break-keep text-xl font-black text-slate-900">I · You · He · She · We</span>
            </div>
            <span className="flex items-center justify-center text-2xl font-black text-violet-400" aria-hidden="true">+</span>
            <div className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-2xl border-2 border-orange-300 bg-orange-50 px-3 py-3 text-center">
              <span className="text-[11px] font-black uppercase tracking-wide text-orange-700">{t("sg.ruleVerb")}</span>
              <span dir="ltr" className="mt-0.5 break-keep text-xl font-black text-slate-900">eat / eats</span>
              <span className="text-[10.5px] font-bold text-slate-500">go / goes · study / studies</span>
            </div>
            <span className="flex items-center justify-center text-2xl font-black text-violet-400" aria-hidden="true">+</span>
            <div className="flex min-w-0 flex-[1.25] flex-col items-center justify-center rounded-2xl border-2 border-amber-300 bg-amber-50 px-3 py-3 text-center">
              <span className="text-[11px] font-black uppercase tracking-wide text-amber-700">{t("sg.ruleWhat")}</span>
              <span dir="ltr" className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5">
                <span className="rounded-lg bg-amber-300/70 px-1.5 text-base font-black text-amber-950 md:text-xl">an apple</span>
                <span className="rounded-lg bg-amber-300/70 px-1.5 text-base font-black text-amber-950 md:text-xl">rice</span>
                <span className="rounded-lg bg-emerald-200/80 px-1.5 text-base font-black text-emerald-950 md:text-xl">to school</span>
                <span className="rounded-lg bg-amber-300/70 px-1.5 text-base font-black text-amber-950 md:text-xl">English</span>
              </span>
            </div>
          </div>

          {/* 색깔 안내 3칸 */}
          <div className="mt-4 grid gap-2 md:grid-cols-3">
            <div className="min-w-0 rounded-2xl border-2 border-violet-200 bg-violet-50/60 px-3 py-2.5">
              <p className="break-keep text-xs font-black text-violet-800">{t("sg.whoTitle")}</p>
              <p className="mt-1 break-keep text-[11.5px] font-bold text-violet-700/90">{t("sg.whoDesc")}</p>
            </div>
            <div className="min-w-0 rounded-2xl border-2 border-orange-200 bg-orange-50/60 px-3 py-2.5">
              <p className="break-keep text-[11.5px] font-bold text-orange-800/90">
                <span dir="ltr">eat · eats</span> · <span dir="ltr">drink · drinks</span> · <span dir="ltr">go · goes</span> · <span dir="ltr">study · studies</span>
              </p>
            </div>
            <div className="min-w-0 rounded-2xl border-2 border-amber-200 bg-amber-50/60 px-3 py-2.5">
              <p className="break-keep text-xs font-black text-amber-800">
                {t("sg.colorObject")} · <span className="text-emerald-700">{t("sg.colorPlace")}</span>
              </p>
              <p className="mt-1 break-keep text-[11.5px] font-bold text-amber-700/90">
                <span dir="ltr">an apple · rice · English</span> / <span dir="ltr">to school · home</span>
              </p>
            </div>
          </div>

          {/* ── 가장 많이 틀리는 규칙 3장: He/She → -s / -es / -ies 자동 변화 ── */}
          <div className="mt-5 rounded-2xl border-2 border-fuchsia-200 bg-fuchsia-50/40 p-3 md:p-4">
            <h3 className="break-keep text-base font-black text-slate-900 md:text-lg">⚡ {t("sg.ruleCardTitle")}</h3>
            <p className="mt-1 break-keep text-xs font-semibold text-slate-600">{t("sg.ruleCardSub")}</p>
            <div className="mt-3 grid gap-3 lg:grid-cols-3">
              {RULE_CARDS.map((rc) => {
                const tone = ruleTone[rc.tone] || ruleTone.sky;
                const chosen = ruleSubjects[rc.id] || "he";
                const ex = buildRuleExample(rc.verbId, chosen);
                const verb = VERBS[rc.verbId];
                const thirdSub = buildRuleExample(rc.verbId, rc.id === "es" ? "she" : "he");
                const baseSub = buildRuleExample(rc.verbId, "i");
                return (
                  <div
                    key={rc.id}
                    data-testid={`sg-rule-${rc.id}`}
                    className={`min-w-0 rounded-2xl border-2 p-3 shadow-sm ${tone.card}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className={`text-sm font-black ${tone.title}`}>He / She → {rc.ruleLabel}</h4>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-black ${tone.badge}`}>{rc.ruleLabel}</span>
                    </div>
                    <p className={`mt-1 break-keep text-[12px] font-bold ${tone.desc}`}>{t(ruleDescKey[rc.id])}</p>

                    {/* 주어 선택 버튼 — 큰 버튼 */}
                    <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                      {["i", "he", "she", "we"].map((sid) => {
                        const s = SUBJECTS.find((x) => x.id === sid);
                        const on = chosen === sid;
                        return (
                          <button
                            key={sid}
                            type="button"
                            data-testid={`sg-rule-${rc.id}-pick-${sid}`}
                            aria-pressed={on}
                            onClick={() => pickRuleSubject(rc.id, sid)}
                            className={`inline-flex min-h-[48px] items-center justify-center rounded-xl border-2 text-sm font-black shadow-sm transition active:scale-[0.97] ${
                              on ? tone.chipOn : tone.chipOff
                            }`}
                          >
                            {s.en}
                          </button>
                        );
                      })}
                    </div>

                    {/* 결과 — 예: I eat → He eats (바뀐 끝을 색깔로) */}
                    <div className="mt-2.5 rounded-2xl border-2 border-white bg-white px-3 py-3 text-center shadow-sm">
                      <p data-testid={`sg-rule-${rc.id}-result`} dir="ltr" className="break-keep text-2xl font-black tracking-tight text-slate-900">
                        {ex.subject.en} <span className={ex.changed ? tone.highlight : "text-slate-900"}>{ex.form}</span>
                      </p>
                      <p className="mt-1 text-[11px] font-bold text-slate-500">
                        <span dir="ltr">{baseSub.text}</span> → <span dir="ltr">{thirdSub.text}</span>
                      </p>
                    </div>
                    <p className="mt-2 text-center text-[11px] font-bold text-slate-500">👆 {t("sg.tapToSwitch")}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── 2) 탭해서 문장 만들기: [누가] + [동사] + [무엇을·어디에] ── */}
        <section className="mt-6 rounded-3xl border-2 border-amber-200 bg-white p-4 shadow-sm md:p-6" data-testid="sentence-guide-practice">
          <h2 className="text-lg font-black text-slate-900 md:text-xl">{t("sg.practiceTitle")}</h2>
          <p className="mt-1 break-keep text-sm font-semibold text-slate-600">{t("sg.practiceSub")}</p>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {/* [누가] */}
            <div className="min-w-0 rounded-2xl border-2 border-violet-200 bg-violet-50/60 p-3">
              <h3 className="text-center text-sm font-black text-violet-800">👤 {t("sg.slotWho")}</h3>
              <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-1">
                {SUBJECTS.map((s) => {
                  const active = subjectId === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      data-testid={`pick-subject-${s.id}`}
                      aria-pressed={active}
                      onClick={() => pickSubject(s.id)}
                      className={slotButtonClass(active, "violet")}
                    >
                      <span className="text-xl" aria-hidden="true">{s.emoji}</span>
                      <span className="flex min-w-0 flex-col items-center leading-tight">
                        <span dir="ltr" className="text-lg font-black">{s.en}</span>
                        <span className={`text-[10.5px] font-bold ${active ? "text-white/85" : "text-violet-500"}`}>{s.ko}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* [동사] */}
            <div className="min-w-0 rounded-2xl border-2 border-orange-200 bg-orange-50/60 p-3">
              <h3 className="text-center text-sm font-black text-orange-800">🏃 {t("sg.slotVerb")}</h3>
              <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-1">
                {verbOptions.map((vid) => {
                  const v = VERBS[vid];
                  const active = sentence.verbId === vid;
                  const form = active ? sentence.verbForm : (SUBJECTS.find((x) => x.id === subjectId)?.third ? v.third : v.base);
                  return (
                    <button
                      key={vid}
                      type="button"
                      data-testid={`pick-verb-${vid}`}
                      data-active-form={form}
                      aria-pressed={active}
                      onClick={() => pickVerb(vid)}
                      className={slotButtonClass(active, "orange")}
                    >
                      <span className="text-xl" aria-hidden="true">{v.emoji}</span>
                      <span className="flex min-w-0 flex-col items-center leading-tight">
                        <span dir="ltr" className="text-lg font-black">{form}</span>
                        <span className={`text-[10.5px] font-bold ${active ? "text-orange-950/70" : "text-orange-600"}`}>{v.ko.base}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* [무엇을 · 어디에] */}
            <div className="min-w-0 rounded-2xl border-2 border-amber-200 bg-amber-50/60 p-3">
              <h3 className="text-center text-sm font-black text-amber-800">🎯 {t("sg.slotWhat")}</h3>
              <p className="mt-1 text-center text-[10.5px] font-black tracking-wide text-amber-700/90">
                <span className="rounded bg-amber-200 px-1">an apple · rice</span>{" "}
                <span className="rounded bg-emerald-200 px-1">to school</span>
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-1">
                {middleOptions.map((m) => {
                  const active = sentence.middleId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      data-testid={`pick-middle-${m.id}`}
                      data-tone={m.tone}
                      aria-pressed={active}
                      onClick={() => pickMiddle(m.id)}
                      className={slotButtonClass(active, m.tone)}
                    >
                      <span className="text-xl" aria-hidden="true">{m.emoji}</span>
                      <span className="flex min-w-0 flex-col items-center leading-tight">
                        <span dir="ltr" className="text-base font-black md:text-lg">{m.en}</span>
                        <span className={`text-[10.5px] font-bold ${active ? "text-slate-900/70" : "text-slate-500"}`}>{m.ko}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 완성 문장 결과 카드 */}
          <div
            data-testid="sentence-result-card"
            className="mt-4 rounded-3xl border-2 border-fuchsia-300 bg-gradient-to-br from-fuchsia-50 via-white to-amber-50 p-4 text-center shadow-md md:p-6"
          >
            <p className="text-[11px] font-black uppercase tracking-wide text-fuchsia-600">{t("sg.resultLabel")}</p>
            <p
              data-testid="sentence-result"
              dir="ltr"
              className="mt-1 break-keep text-2xl font-black tracking-tight text-slate-900 md:text-4xl"
            >
              {result.en}
            </p>
            {result.changes ? (
              <p
                data-testid="sentence-rule-badge"
                data-change="1"
                data-from={result.changes.from}
                data-to={result.changes.to}
                className="mt-2 inline-flex items-center justify-center gap-1 rounded-full bg-fuchsia-100 px-3 py-1 text-xs font-black text-fuchsia-800"
              >
                ✨ {t("sg.ruleChanged", { from: result.changes.from, to: result.changes.to, rule: result.changes.ruleLabel })}
              </p>
            ) : (
              <p
                data-testid="sentence-rule-badge"
                data-change="0"
                className="mt-2 inline-flex items-center justify-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600"
              >
                I · You · We → {result.verb.base} (✓)
              </p>
            )}
            <p data-testid="sentence-meaning" className="mt-2 break-keep text-sm font-black text-slate-700 md:text-base">
              {t("sg.meaningLabel")}: {result.ko}
            </p>

            <div className="mt-4 flex flex-col items-stretch justify-center gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                data-testid="sentence-listen"
                onClick={() => speakEn(result.en, { slow: false, id: "sentence" })}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-fuchsia-600 px-5 py-3 text-sm font-black text-white shadow-md transition hover:bg-fuchsia-700 active:scale-[0.98]"
              >
                {playingId === "sentence" ? t("sg.playing") : t("sg.listen")}
              </button>
              <button
                type="button"
                data-testid="sentence-listen-slow"
                onClick={() => speakEn(result.en, { slow: true, id: "sentence-slow" })}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-2 border-fuchsia-400 bg-white px-5 py-3 text-sm font-black text-fuchsia-700 shadow-sm transition hover:bg-fuchsia-50 active:scale-[0.98]"
              >
                {playingId === "sentence-slow" ? t("sg.playing") : t("sg.listenSlow")}
              </button>
              <button
                type="button"
                data-testid="sentence-stop"
                onClick={stopSpeaking}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-600 shadow-sm transition hover:bg-slate-50 active:scale-[0.98]"
              >
                {t("sg.stop")}
              </button>
            </div>
          </div>
        </section>

        {/* ── 3) 시제 카드 — 어제 ⏪ · 지금 ▶️ · 내일 ⏩ ── */}
        <section className="mt-6 rounded-3xl border-2 border-sky-200 bg-white p-4 shadow-sm md:p-6" data-testid="sentence-guide-tense">
          <h2 className="text-lg font-black text-slate-900 md:text-xl">{t("sg.tenseTitle")}</h2>
          <p className="mt-1 break-keep text-sm font-semibold text-slate-600">{t("sg.tenseSub")}</p>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {TENSES.map((tn) => {
              const card = buildSentence({ subjectId, verbId: sentence.verbId, middleId: sentence.middleId, tense: tn.id });
              const tone =
                tn.id === "past"
                  ? "border-amber-300 bg-amber-50/80"
                  : tn.id === "future"
                    ? "border-emerald-300 bg-emerald-50/80"
                    : "border-sky-300 bg-sky-50/80";
              const btnTone =
                tn.id === "past"
                  ? "bg-amber-500 hover:bg-amber-600"
                  : tn.id === "future"
                    ? "bg-emerald-500 hover:bg-emerald-600"
                    : "bg-sky-500 hover:bg-sky-600";
              const isPlaying = playingId === `tense-${tn.id}`;
              return (
                <div
                  key={tn.id}
                  data-testid={`tense-card-${tn.id}`}
                  className={`flex min-w-0 flex-col rounded-2xl border-2 p-4 shadow-sm ${tone}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[12px] font-black text-slate-800 shadow-sm">
                      <span aria-hidden="true">{tn.emoji}</span> {t(tn.labelKey)}
                    </span>
                    <span className="break-keep text-[10.5px] font-bold text-slate-500">{t(tn.noteKey)}</span>
                  </div>
                  <p
                    data-testid={`tense-text-${tn.id}`}
                    dir="ltr"
                    className="mt-3 break-keep text-center text-xl font-black leading-snug text-slate-900"
                  >
                    {card.en}
                  </p>
                  <p data-testid={`tense-ko-${tn.id}`} className="mt-1.5 break-keep text-center text-[12.5px] font-black text-slate-700">
                    {card.ko}
                  </p>
                  <button
                    type="button"
                    data-testid={`tense-listen-${tn.id}`}
                    onClick={() => speakEn(card.en, { slow: false, id: `tense-${tn.id}` })}
                    className={`mt-3 inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black text-white shadow-sm transition ${btnTone}`}
                  >
                    {isPlaying ? t("sg.playing") : t("sg.listen")}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── 4) 실전 연결 — 영고학원 3D 동사 액션 챌린지 ── */}
        <section
          data-testid="sentence-guide-world"
          className="mt-6 overflow-hidden rounded-3xl border-2 border-indigo-300 bg-gradient-to-br from-indigo-50 via-white to-fuchsia-50 p-5 text-center shadow-md md:p-8"
        >
          <h2 className="text-lg font-black text-slate-900 md:text-2xl">🏫 {t("sg.worldTitle")}</h2>
          <p className="mt-1 break-keep text-sm font-semibold text-slate-600">{t("sg.worldDesc")}</p>
          <a
            href={YOUNGGO_3D_VERBS_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("sg.worldAria")}
            data-testid="sentence-world-cta-bottom"
            data-href={YOUNGGO_3D_VERBS_URL}
            className="mt-4 inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-5 py-3 text-sm font-black text-white shadow-lg transition hover:-translate-y-0.5 hover:brightness-105 sm:w-auto sm:text-base"
          >
            {t("sg.worldCta")}
          </a>
          <p className="mt-2 break-keep text-[11.5px] font-bold text-slate-500">{t("sg.worldNote")}</p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Link
              to="/my-report"
              data-testid="sentence-to-my-report"
              className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border-2 border-slate-200 bg-white px-4 py-2 text-xs font-black text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              {t("sg.toMyLearning")}
            </Link>
            <a
              href={YOUNGGO_3D_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="sentence-to-3d-home"
              className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border-2 border-slate-200 bg-white px-4 py-2 text-xs font-black text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              {t("sg.to3DHome")}
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
