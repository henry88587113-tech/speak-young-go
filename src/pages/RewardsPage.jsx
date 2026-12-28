import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import {
  readUnifiedRewards,
  syncSiteRewards,
  mergeUnifiedRewards,
  unifiedSiteLabel,
} from "@/lib/unifiedRewards";
import {
  REWARDS_RULES,
  MILESTONES,
  LEAGUE_TIERS,
  SHOP_SLOTS,
  loadRewards,
  subscribeRewards,
  recordAttendance,
  buyShopItem,
  equipShopItem,
  isRewardsTutorialDone,
  markRewardsTutorialDone,
  getWeeklyXp,
  getTierProgress,
  getWeeklyGoal,
  getChallengeProgress,
  getWeekStamps,
  isStampedToday,
  getMilestones,
  getShopView,
  getEquippedItem,
  weekDayKeys,
  kstDayKey,
} from "@/lib/rewards";

/**
 * 🏆 학습 보상 (#/rewards) — 2026-12-28 신규 (영고 speak-young-go)
 *
 *  ① 🔥 연속 출석 불꽃(스트릭) & 이번 주 달력 스탬프 + 3·7·14·30일 배지
 *  ② ⭐ 비환전 학습 별(★) & 꾸미기 상점(칭호·배지·테두리·테마) + 프로필 카드 미리보기
 *  ③ ⚡ 주간 학습 리그(브론즈~마스터 5티어 · 이번 주 XP · 개인 목표 게이지)
 *       · 비로그인: 이 기기 기록 기준 / 로그인: 서버 LearningResult(이번 주 · 내 계정) 실제 기록과 합산(최댓값 — 중복 계산 없음)
 *       · 다른 사람 순위는 지어내지 않는다 — 내 기록 + 티어 기준선만 정직하게 표시
 *  ④ 🎓 30일 완주 목표 안내판 — 수료증·장학 심사 / 기부 캠페인은 "준비 중·예정" 안내만(현금·결제 없음)
 *
 *  모든 별·불꽃·XP 는 비환전·비양도·앱 꾸미기 전용(현금·기프티콘·상품권 교환·랜덤 뽑기 없음).
 *  저장: 이 브라우저 localStorage(`syg.rewards.v1`) · 유료 API 0원.
 */

const WEEKDAY_KEYS = [
  "rw.weekdayMon",
  "rw.weekdayTue",
  "rw.weekdayWed",
  "rw.weekdayThu",
  "rw.weekdayFri",
  "rw.weekdaySat",
  "rw.weekdaySun",
];

const TAB_KEYS = {
  title: "rw.tabTitle",
  badge: "rw.tabBadge",
  frame: "rw.tabFrame",
  theme: "rw.tabTheme",
};

export default function RewardsPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [rewards, setRewards] = useState(() => loadRewards());
  const [tab, setTab] = useState("title");
  const [showTutorial, setShowTutorial] = useState(() => !isRewardsTutorialDone());
  const [toast, setToast] = useState("");
  const [serverInfo, setServerInfo] = useState({ status: "guest", sessions: 0, xp: 0 });
  // 📊 통합 보상 합계 (영고 · 말문클릭 · 읽기클릭 …) — unified_rewards/{emailKey} (₩0 · 실패해도 기기 기록으로 동작)
  const [cloudRewards, setCloudRewards] = useState(null);

  // 다른 화면(게임 완료·복습)에서도 같은 저장소를 갱신 → 이벤트로 즉시 반영
  useEffect(() => subscribeRewards((next) => setRewards(next)), []);

  // 로그인 상태면 내 보상 칸을 올리고, 다른 앱이 모은 합계를 읽어 온다 (읽기클릭 이력이 합계에 포함됨)
  // · 데모·시드 계정(@younggo.kr)은 클라우드 기록을 쓰지 않는다 (읽기만)
  useEffect(() => {
    let alive = true;
    const email = String(user?.email || "").trim().toLowerCase();
    if (!email) {
      setCloudRewards(null);
      return undefined;
    }
    const isDemo = /@younggo\.kr$/i.test(email);
    (async () => {
      if (!isDemo) { try { await syncSiteRewards("younggo", email, rewards); } catch (e) { /* 무시 */ } }
      const res = await readUnifiedRewards(email);
      if (alive) setCloudRewards(res && res.ok ? res : null);
    })();
    return () => { alive = false; };
  }, [user?.email, rewards]);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(""), 3600);
    return () => clearTimeout(id);
  }, [toast]);

  // ③ 로그인했다면 서버(Firestore records → LearningResult)의 이번 주 실제 기록도 확인한다 — 실패해도 이 기기 기록으로 동작
  useEffect(() => {
    let alive = true;
    if (!user?.id) {
      setServerInfo({ status: "guest", sessions: 0, xp: 0 });
      return undefined;
    }
    setServerInfo((prev) => ({ ...prev, status: "loading" }));
    Promise.resolve(base44.entities.LearningResult.list("-played_at", 1000))
      .then((rows) => {
        if (!alive) return;
        const list = Array.isArray(rows) ? rows : [];
        const thisWeek = new Set(weekDayKeys());
        const weekRows = list.filter((r) => {
          if (!r || r.user_id !== user.id) return false;
          const ms = Date.parse(r.played_at || r.completed_date || r.created_date || "");
          if (!Number.isFinite(ms)) return false;
          return thisWeek.has(kstDayKey(ms));
        });
        setServerInfo({ status: "ok", sessions: weekRows.length, xp: weekRows.length * REWARDS_RULES.gameXp });
      })
      .catch(() => {
        if (alive) setServerInfo({ status: "fail", sessions: 0, xp: 0 });
      });
    return () => {
      alive = false;
    };
  }, [user?.id]);

  const stampedToday = useMemo(() => isStampedToday(rewards), [rewards]);
  const weekStamps = useMemo(() => getWeekStamps(rewards), [rewards]);
  const milestoneList = useMemo(() => getMilestones(rewards), [rewards]);
  const shopView = useMemo(() => getShopView(rewards), [rewards]);
  const equipped = useMemo(
    () => ({
      title: getEquippedItem(rewards, "title"),
      badge: getEquippedItem(rewards, "badge"),
      frame: getEquippedItem(rewards, "frame"),
      theme: getEquippedItem(rewards, "theme"),
    }),
    [rewards]
  );

  const localWeeklyXp = useMemo(() => getWeeklyXp(rewards), [rewards]);
  const serverXp = serverInfo.status === "ok" ? serverInfo.xp : 0;
  const serverMerged = serverXp > localWeeklyXp;
  // 📊 다른 앱(읽기클릭·말문클릭 …)이 unified_rewards 에 쓴 기록을 합산 (없으면 이 기기 기록 그대로)
  const unified = useMemo(
    () => mergeUnifiedRewards("younggo", rewards, cloudRewards?.sites || {}),
    [rewards, cloudRewards]
  );
  const weeklyXp = Math.max(localWeeklyXp, serverXp) + (unified.hasOther ? unified.otherWeeklyXp : 0);
  const streakShown = unified.hasOther ? Math.max(rewards.streak, unified.streakAll) : rewards.streak;
  const starsShown = unified.hasOther ? unified.totalStars : rewards.stars;
  const tierProg = getTierProgress(weeklyXp);
  const weeklyGoal = getWeeklyGoal(weeklyXp);
  const challenge = getChallengeProgress(rewards);

  const theme = equipped.theme?.theme || { accent: "#2563eb", soft: "#dbeafe", card: "#eff6ff", ink: "#1e3a8a" };
  const frame = equipped.frame?.frame || { border: "2px solid #e2e8f0", glow: "none" };

  const onStamp = useCallback(() => {
    const res = recordAttendance();
    if (res.ok && res.event) {
      const ev = res.event;
      let msg = t("rw.toastStamp", { streak: ev.streak, xp: ev.xp, stars: ev.stars });
      if (ev.milestones && ev.milestones.length) {
        const m = MILESTONES.find((x) => x.id === ev.milestones[0]);
        if (m) msg += ` · ${t("rw.toastMilestone", { name: t(m.nameKey), stars: ev.bonusStars })}`;
      }
      setToast(msg);
    }
    if (res.state) setRewards(res.state);
  }, [t]);

  const onBuy = useCallback((id) => {
    const res = buyShopItem(id);
    if (res.state) setRewards(res.state);
    if (res.ok) setToast(t("rw.buyDone"));
    else if (res.reason === "stars") setToast(t("rw.notEnough", { n: res.need }));
  }, [t]);

  const onEquip = useCallback((id) => {
    const res = equipShopItem(id);
    if (res.state) setRewards(res.state);
    if (res.ok) setToast(t("rw.equipDone"));
  }, [t]);

  const closeTutorial = useCallback(() => {
    markRewardsTutorialDone();
    setShowTutorial(false);
  }, []);

  const previewTitle = equipped.title ? t(equipped.title.nameKey) : "";

  return (
    <div
      className="min-h-screen overflow-x-hidden bg-slate-50"
      data-testid="rewards-page"
      style={{ "--rw-accent": theme.accent, "--rw-soft": theme.soft }}
    >
      <main className="mx-auto w-full max-w-3xl px-4 py-6 md:py-10">
        {/* ── 머리말 ── */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-2xl font-black tracking-tight text-slate-900">
              <span aria-hidden="true">🏆</span>
              <span>{t("rw.title")}</span>
            </h1>
            <p className="mt-1 break-keep text-sm font-medium text-slate-600">{t("rw.subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowTutorial(true)}
            data-testid="rewards-tutorial-reopen"
            className="shrink-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
          >
            ❓ {t("rw.tutorialReopen")}
          </button>
        </div>

        <div className="mt-2 inline-flex flex-wrap items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
          <span aria-hidden="true">🔒</span>
          <span data-testid="rewards-legal-chip">{t("rw.legalChip")}</span>
        </div>

        {/* ── 3초 요약 (불꽃 · 별 · 이번 주 XP) — 로그인하면 다른 앱(읽기클릭·말문클릭) 합계 포함 ── */}
        <div className="mt-4 grid grid-cols-3 gap-2" data-testid="rewards-stats">
          <div className="rounded-2xl border border-orange-200 bg-orange-50 px-2 py-3 text-center">
            <p className="text-[11px] font-bold text-orange-700">{t("rw.statStreak")}</p>
            <p data-testid="rewards-stat-streak" className="mt-0.5 text-base font-black text-orange-800 sm:text-lg">
              {t("rw.statStreakValue", { n: streakShown })}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-2 py-3 text-center">
            <p className="text-[11px] font-bold text-amber-700">{t("rw.statStars")}</p>
            <p data-testid="rewards-stat-stars" className="mt-0.5 text-base font-black text-amber-800 sm:text-lg">
              {t("rw.statStarsValue", { n: starsShown })}
            </p>
          </div>
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50 px-2 py-3 text-center">
            <p className="text-[11px] font-bold text-indigo-700">{t("rw.statWeeklyXp")}</p>
            <p data-testid="rewards-stat-xp" className="mt-0.5 text-base font-black text-indigo-800 sm:text-lg">
              {t("rw.statXpValue", { n: weeklyXp })}
            </p>
          </div>
        </div>

        {/* ── 📊 통합 학습 합계 (읽기클릭 · 말문클릭 · 영고 … 한 아이디로 합산) ── */}
        <section
          data-testid="rewards-unified-card"
          className="mt-4 rounded-3xl border border-indigo-200 bg-indigo-50/60 p-5 shadow-sm"
        >
          <h2 className="text-base font-black text-indigo-900">{t("rw.unifiedTitle")}</h2>
          {unified.hasOther ? (
            <>
              <p data-testid="rewards-unified-total" className="mt-1 text-sm font-black text-indigo-800">
                {t("rw.unifiedLine", { streak: streakShown, stars: starsShown, xp: rewards.xp + unified.otherXp })}
              </p>
              <ul className="mt-2 space-y-1.5" data-testid="rewards-unified-rows">
                {unified.rows.map((r) => (
                  <li
                    key={r.site}
                    data-testid={`rewards-unified-row-${r.site}`}
                    className="flex flex-wrap items-center justify-between gap-1 rounded-xl bg-white/80 px-3 py-2 text-xs font-bold text-indigo-900 ring-1 ring-indigo-100"
                  >
                    <span className="font-black">{unifiedSiteLabel(r.site)}</span>
                    <span>{t("rw.unifiedRow", { stars: r.stars, xp: r.xp, streak: r.streak, week: r.weeklyXp })}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] font-semibold leading-relaxed text-indigo-700/80">{t("rw.unifiedNote")}</p>
            </>
          ) : (
            <p data-testid="rewards-unified-hint" className="mt-1 break-keep text-xs font-semibold leading-relaxed text-indigo-800">
              {t("rw.unifiedHint")}
            </p>
          )}
        </section>

        {/* ── 처음 진입 3단계 안내 ── */}
        {showTutorial ? (
          <section
            data-testid="rewards-tutorial"
            className="mt-4 rounded-3xl border-2 border-amber-300 bg-amber-50 p-5 shadow-sm"
          >
            <h2 className="text-lg font-black text-amber-900">{t("rw.tutorialTitle")}</h2>
            <ol className="mt-3 space-y-2.5">
              {[
                { n: 1, emoji: "🔥", key: "rw.tutorialStep1" },
                { n: 2, emoji: "★", key: "rw.tutorialStep2" },
                { n: 3, emoji: "⚡", key: "rw.tutorialStep3" },
              ].map((s) => (
                <li key={s.n} className="flex items-center gap-3 rounded-2xl bg-white/80 px-3 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400 text-sm font-black text-amber-950">
                    {s.n}
                  </span>
                  <span className="text-xl" aria-hidden="true">{s.emoji}</span>
                  <span className="text-sm font-bold text-amber-950">{t(s.key)}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs font-semibold text-amber-800">🔒 {t("rw.tutorialNote")}</p>
            <button
              type="button"
              onClick={closeTutorial}
              data-testid="rewards-tutorial-confirm"
              className="mt-4 w-full rounded-2xl bg-amber-500 px-4 py-3.5 text-base font-black text-white shadow-md transition hover:bg-amber-600 active:scale-[0.99]"
            >
              {t("rw.tutorialConfirm")}
            </button>
          </section>
        ) : null}

        {/* ── ① 🔥 오늘의 불꽃 (연속 출석 · 달력 스탬프 · 배지) ── */}
        <section
          data-testid="rewards-streak-card"
          className="mt-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-black text-slate-900">{t("rw.streakTitle")}</h2>
            <span
              data-testid="rewards-streak-count"
              className="rounded-full bg-orange-100 px-3 py-1 text-sm font-black text-orange-700"
            >
              {t("rw.statStreakValue", { n: rewards.streak })}
            </span>
          </div>
          <p className="mt-1 break-keep text-sm text-slate-600">{t("rw.streakDesc")}</p>

          <div className="mt-4">
            {stampedToday ? (
              <div
                data-testid="rewards-stamped"
                className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 text-center"
              >
                <p className="text-lg font-black text-emerald-700">{t("rw.stampDone")}</p>
                <p data-testid="rewards-stamp-hint" className="mt-1 text-sm font-bold text-emerald-700">
                  {t("rw.stampHint", { n: rewards.streak })}
                </p>
                <p className="mt-0.5 text-xs font-medium text-emerald-600">{t("rw.stampDoneSub")}</p>
              </div>
            ) : (
              <button
                type="button"
                onClick={onStamp}
                data-testid="rewards-stamp-btn"
                className="w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-4 text-white shadow-lg shadow-orange-200 transition hover:brightness-105 active:scale-[0.99]"
              >
                <span className="block text-lg font-black">🔥 {t("rw.stampBtn")}</span>
                <span className="mt-0.5 block text-sm font-bold text-amber-50">
                  {t("rw.stampBtnSub", { xp: REWARDS_RULES.attendanceXp, stars: REWARDS_RULES.attendanceStars })}
                </span>
              </button>
            )}
          </div>

          <p className="mt-4 text-xs font-bold text-slate-500">{t("rw.weekTitle")}</p>
          <ol className="mt-2 grid grid-cols-7 gap-1.5" data-testid="rewards-week-stamps">
            {weekStamps.map((d, i) => (
              <li key={d.key} className="flex flex-col items-center gap-1">
                <span className="text-[11px] font-bold text-slate-400">{t(WEEKDAY_KEYS[i])}</span>
                <span
                  data-testid={`rewards-day-${i}`}
                  data-stamped={d.stamped ? "1" : "0"}
                  data-today={d.isToday ? "1" : "0"}
                  className={
                    "flex h-10 w-full items-center justify-center rounded-xl border text-lg " +
                    (d.stamped
                      ? "border-orange-300 bg-orange-50"
                      : d.isToday
                        ? "border-dashed border-blue-400 bg-blue-50 text-blue-400"
                        : "border-slate-200 bg-slate-50 text-slate-300")
                  }
                >
                  {d.stamped ? "🔥" : d.isToday ? "⭐" : "·"}
                </span>
              </li>
            ))}
          </ol>

          <p className="mt-4 text-xs font-bold text-slate-500">{t("rw.milestoneTitle")}</p>
          <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="rewards-milestones">
            {milestoneList.map((m) => (
              <li
                key={m.id}
                data-testid={`rewards-milestone-${m.id}`}
                data-earned={m.earned ? "1" : "0"}
                className={
                  "rounded-2xl border px-2 py-3 text-center " +
                  (m.earned
                    ? "border-amber-300 bg-amber-50"
                    : "border-slate-200 bg-slate-50 opacity-70")
                }
              >
                <div className="text-2xl" aria-hidden="true">{m.earned ? m.emoji : "🔒"}</div>
                <div className={"mt-1 text-xs font-extrabold " + (m.earned ? "text-amber-800" : "text-slate-500")}>
                  {t(m.nameKey)}
                </div>
                <div className={"mt-0.5 text-[11px] font-bold " + (m.earned ? "text-emerald-600" : "text-slate-400")}>
                  {m.earned ? t("rw.milestoneEarned") : t("rw.milestoneLocked")}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* ── ② ⭐ 학습 별 & 꾸미기 상점 ── */}
        <section
          data-testid="rewards-shop-card"
          className="mt-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-black text-slate-900">{t("rw.shopTitle")}</h2>
            <span
              data-testid="rewards-stars-count"
              className="rounded-full bg-amber-100 px-3 py-1 text-sm font-black text-amber-800"
            >
              {t("rw.shopBalance")}: ★ {rewards.stars}
            </span>
          </div>
          <p className="mt-1 break-keep text-sm text-slate-600">{t("rw.shopDesc")}</p>

          {/* 프로필 카드 미리보기 — 적용한 테두리 · 배지 · 칭호 · 테마 색이 바로 보인다 */}
          <div className="mt-4">
            <p className="text-xs font-bold text-slate-500">{t("rw.previewTitle")}</p>
            <div
              className="mt-2 rounded-[22px] p-1"
              style={frame.gradient ? { background: frame.gradient } : undefined}
            >
              <div
                data-testid="rewards-preview"
                data-title={rewards.equipped.title}
                data-badge={rewards.equipped.badge}
                data-frame={rewards.equipped.frame}
                data-theme={rewards.equipped.theme}
                className="flex items-center gap-3 rounded-[18px] px-4 py-4"
                style={{
                  background: theme.card,
                  border: frame.gradient ? "none" : frame.border,
                  boxShadow: frame.glow && frame.glow !== "none" ? frame.glow : "none",
                }}
              >
                <span
                  className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-2xl"
                  style={{ background: theme.soft, border: `2px solid ${theme.accent}` }}
                  aria-hidden="true"
                >
                  {equipped.badge ? equipped.badge.emoji : "🌱"}
                  <span
                    className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full text-xs text-white"
                    style={{ background: theme.accent }}
                  >
                    ★
                  </span>
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-black text-slate-800">
                    {t("rw.previewName")} · <span className="font-bold text-slate-500">{t("rw.previewLevel")}</span>
                  </p>
                  <p
                    data-testid="rewards-preview-title"
                    className="mt-1 inline-flex max-w-full items-center gap-1 truncate rounded-full px-2.5 py-1 text-xs font-black"
                    style={{ background: theme.soft, color: theme.ink }}
                  >
                    {equipped.title ? `${equipped.title.emoji} ${previewTitle}` : ""}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 슬롯 탭 */}
          <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label={t("rw.shopTitle")}>
            {SHOP_SLOTS.map((slot) => (
              <button
                key={slot}
                type="button"
                role="tab"
                aria-selected={tab === slot}
                data-testid={`rewards-tab-${slot}`}
                onClick={() => setTab(slot)}
                className={
                  "rounded-xl px-3 py-2 text-sm font-extrabold transition " +
                  (tab === slot
                    ? "text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50")
                }
                style={tab === slot ? { background: theme.accent } : undefined}
              >
                {t(TAB_KEYS[slot])}
              </button>
            ))}
          </div>

          <ul className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="rewards-shop-items">
            {shopView.bySlot[tab].map((item) => (
              <li
                key={item.id}
                data-testid={`rewards-item-${item.id}`}
                data-owned={item.owned ? "1" : "0"}
                data-equipped={item.equipped ? "1" : "0"}
                className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/60 p-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-xl ring-1 ring-slate-200" aria-hidden="true">
                    {item.emoji}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-slate-800">{t(item.nameKey)}</p>
                    <p className="text-xs font-bold text-amber-600">
                      {item.cost === 0 ? t("rw.freeLabel") : `★ ${item.cost}`}
                    </p>
                  </div>
                </div>
                {item.owned ? (
                  item.equipped ? (
                    <span
                      data-testid={`rewards-equipped-${item.id}`}
                      className="shrink-0 rounded-xl bg-emerald-50 px-2.5 py-2 text-[11px] font-black text-emerald-700 ring-1 ring-emerald-200"
                    >
                      {t("rw.ownedEquipped")}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onEquip(item.id)}
                      data-testid={`rewards-equip-${item.id}`}
                      className="shrink-0 rounded-xl bg-slate-800 px-3 py-2 text-xs font-extrabold text-white transition hover:bg-slate-700"
                    >
                      {t("rw.applyBtn")}
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    disabled={!item.affordable}
                    onClick={() => onBuy(item.id)}
                    data-testid={`rewards-buy-${item.id}`}
                    className={
                      "shrink-0 rounded-xl px-3 py-2 text-xs font-extrabold transition " +
                      (item.affordable
                        ? "bg-amber-400 text-amber-950 hover:bg-amber-300"
                        : "cursor-not-allowed bg-slate-200 text-slate-500")
                    }
                  >
                    {item.affordable
                      ? `★ ${item.cost} · ${t("rw.buyBtn")}`
                      : t("rw.needMore", { n: item.need })}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* ── ③ ⚡ 주간 학습 리그 (브론즈~마스터 5티어) ── */}
        <section
          data-testid="rewards-league-card"
          className="mt-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="text-lg font-black text-slate-900">{t("rw.leagueTitle")}</h2>
          <p className="mt-1 break-keep text-sm text-slate-600">{t("rw.leagueDesc")}</p>

          <div
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3"
            style={{ background: tierProg.tier.soft }}
          >
            <div className="flex items-center gap-2">
              <span className="text-3xl" aria-hidden="true">{tierProg.tier.emoji}</span>
              <div>
                <p className="text-[11px] font-bold text-slate-500">{t("rw.statWeeklyXp")}</p>
                <p data-testid="rewards-tier" className="text-xl font-black" style={{ color: tierProg.tier.color }}>
                  {t(tierProg.tier.nameKey)}
                </p>
              </div>
            </div>
            <p data-testid="rewards-weekly-xp" className="text-lg font-black text-slate-800">
              {t("rw.leagueThisWeek", { n: weeklyXp })}
            </p>
          </div>

          {/* 다음 티어까지 진행 막대 */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-bold text-slate-600">
              <span>
                {tierProg.next
                  ? t("rw.leagueNext", { name: t(tierProg.next.nameKey), n: tierProg.xpNeed })
                  : t("rw.leagueMax")}
              </span>
              <span>{tierProg.percent}%</span>
            </div>
            <div className="mt-1.5 h-3.5 w-full overflow-hidden rounded-full bg-slate-100" data-testid="rewards-tier-bar">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${tierProg.percent}%`, background: tierProg.tier.color }}
              />
            </div>
          </div>

          {/* 이번 주 개인 목표 게이지 */}
          <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between text-xs font-extrabold text-slate-700">
              <span>{t("rw.leagueGoalLabel", { goal: weeklyGoal.goal })}</span>
              <span data-testid="rewards-goal-count">{weeklyGoal.xp} / {weeklyGoal.goal} XP</span>
            </div>
            <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-200" data-testid="rewards-goal-bar">
              <div
                className={"h-full rounded-full transition-all " + (weeklyGoal.done ? "bg-emerald-500" : "bg-indigo-500")}
                style={{ width: `${weeklyGoal.percent}%` }}
              />
            </div>
            {weeklyGoal.done ? (
              <p className="mt-1.5 text-xs font-black text-emerald-600">{t("rw.leagueGoalDone")}</p>
            ) : null}
          </div>

          {/* 티어 기준선 (다른 사람 순위를 지어내지 않는다) */}
          <p className="mt-4 text-xs font-bold text-slate-500">{t("rw.leagueLadderTitle")}</p>
          <ul className="mt-2 space-y-1.5" data-testid="rewards-tier-ladder">
            {LEAGUE_TIERS.map((tr) => {
              const isNow = tr.id === tierProg.tier.id;
              return (
                <li
                  key={tr.id}
                  data-testid={`rewards-tier-${tr.id}`}
                  data-current={isNow ? "1" : "0"}
                  className={
                    "flex items-center justify-between rounded-xl border px-3 py-2 text-sm " +
                    (isNow ? "border-slate-400 bg-white shadow-sm" : "border-slate-100 bg-slate-50/60")
                  }
                >
                  <span className="flex items-center gap-2 font-extrabold text-slate-800">
                    <span aria-hidden="true">{tr.emoji}</span>
                    <span>{t(tr.nameKey)}</span>
                    {isNow ? (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-black text-white"
                        style={{ background: tr.color }}
                      >
                        {t("rw.leagueNow")}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-xs font-bold text-slate-500">{t("rw.leagueFrom", { n: tr.minXp })}</span>
                </li>
              );
            })}
          </ul>

          <p
            data-testid="rewards-league-source"
            className="mt-3 break-keep rounded-xl bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-600"
          >
            {serverInfo.status === "ok"
              ? serverMerged
                ? `🖥️ ${t("rw.leagueSourceMerged", { local: localWeeklyXp, total: weeklyXp })} · ${t("rw.leagueSourceServer", { n: serverInfo.sessions, xp: serverInfo.xp })}`
                : `🖥️ ${t("rw.leagueSourceLocal")} · ${t("rw.leagueSourceServer", { n: serverInfo.sessions, xp: serverInfo.xp })}`
              : serverInfo.status === "fail"
                ? `⚠️ ${t("rw.leagueSourceServerFail")}`
                : serverInfo.status === "loading"
                  ? `🖥️ ${t("rw.leagueSourceLocal")}`
                  : `📱 ${t("rw.leagueSourceLocal")} · ${t("rw.leagueSourceLoginHint")}`}
          </p>
        </section>

        {/* ── ④ 🎓 30일 완주 목표 안내판 (2단계 예정 — 정직 안내) ── */}
        <section
          data-testid="rewards-challenge-card"
          className="mt-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="text-lg font-black text-slate-900">{t("rw.challengeTitle")}</h2>
          <p className="mt-1 break-keep text-sm text-slate-600">
            {challenge.done
              ? t("rw.challengeDoneDesc")
              : t("rw.challengeDesc", { n: challenge.days, total: challenge.total })}
          </p>

          <div className="mt-3 flex items-center justify-between text-sm font-black text-slate-800">
            <span data-testid="rewards-challenge-count">{challenge.days} / {challenge.total}</span>
            <span>{challenge.percent}%</span>
          </div>
          <div className="mt-1.5 h-3.5 w-full overflow-hidden rounded-full bg-slate-100" data-testid="rewards-challenge-bar">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all"
              style={{ width: `${challenge.percent}%` }}
            />
          </div>
          <div className="mt-2 grid grid-cols-10 gap-1" aria-hidden="true">
            {Array.from({ length: challenge.total }, (_, i) => (
              <span
                key={i}
                className={
                  "h-2.5 rounded-full " + (i < challenge.days ? "bg-emerald-500" : "bg-slate-200")
                }
              />
            ))}
          </div>
          {challenge.done ? (
            <p className="mt-2 text-sm font-black text-emerald-600">{t("rw.challengeDoneTitle")}</p>
          ) : null}

          <p className="mt-4 text-xs font-bold text-slate-500">{t("rw.challengeWhatTitle")}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2" data-testid="rewards-challenge-plans">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-extrabold text-slate-800">
                  <span aria-hidden="true">🎓</span>
                  <span>{t("rw.planScholarshipTitle")}</span>
                </p>
                <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
                  {t("rw.badgeSoon")}
                </span>
              </div>
              <p className="mt-1 break-keep text-xs text-slate-600">{t("rw.planScholarshipDesc")}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-extrabold text-slate-800">
                  <span aria-hidden="true">💝</span>
                  <span>{t("rw.planDonationTitle")}</span>
                </p>
                <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-black text-sky-800">
                  {t("rw.badgePlanned")}
                </span>
              </div>
              <p className="mt-1 break-keep text-xs text-slate-600">{t("rw.planDonationDesc")}</p>
            </div>
          </div>
          <p
            data-testid="rewards-challenge-honest"
            className="mt-3 break-keep rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200"
          >
            ℹ️ {t("rw.challengeHonest")}
          </p>
        </section>

        {/* ── 법적 안전 안내 (비환전 · 비양도) ── */}
        <p
          data-testid="rewards-legal-note"
          className="mt-4 break-keep rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[11px] font-semibold leading-relaxed text-slate-500"
        >
          🔒 {t("rw.legalNote")}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 pb-4 text-sm font-bold">
          <Link to="/games" className="rounded-xl bg-blue-600 px-4 py-2.5 text-white hover:bg-blue-500">
            🎮 {t("nav.gameLearning")}
          </Link>
          <Link to="/" className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-700 hover:bg-slate-50">
            ← {t("login.backHome")}
          </Link>
        </div>
      </main>

      {toast ? (
        <div
          role="status"
          data-testid="rewards-toast"
          className="fixed inset-x-0 bottom-6 z-[70] mx-auto w-fit max-w-[92vw] rounded-2xl bg-slate-900/95 px-4 py-3 text-center text-sm font-extrabold text-white shadow-2xl"
        >
          {toast}
        </div>
      ) : null}

    </div>
  );
}
