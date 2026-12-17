import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PhoneCall, Bell, BellRing, Clock, CalendarDays, Zap, CheckCircle2, AlertTriangle, Settings2,
  Lock, ShieldCheck, AlarmClock,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { useI18n } from '@/lib/i18n';
import { TUTOR_SCENARIOS, getScenario } from '@/lib/aiTutor';
import {
  CHANGE_EVENT, loadSchedule, saveSchedule, nextOccurrence, dueNow,
  notificationPermission, askNotificationPermission, primeRingtone, requestTestCall,
} from '@/lib/scheduledCall';
import { logCallEvent, pushScheduleToCloud } from '@/lib/callTelemetry';
import {
  assignmentToSchedule, minutesToLabel, periodText, saveStudentTime,
} from '@/lib/callAssignment';
import { cn } from '@/lib/utils';

function pad(n) {
  return String(n).padStart(2, '0');
}

export default function ScheduledCallCard({
  assignment = null,
  adminMode = false,
  assignLoading = false,
  callMinutes = 5,
}) {
  const { t } = useI18n();
  const [schedule, setSchedule] = useState(() => loadSchedule());
  const [draft, setDraft] = useState(() => loadSchedule());
  const [open, setOpen] = useState(false);
  const [perm, setPerm] = useState(() => notificationPermission());
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const assigned = !!assignment?.enabled;
  /* 기존에 켜 둔 예약은 끌 수 있어야 한다(잠금은 '새 예약'에만 적용) */
  const legacyOn = !adminMode && !assigned && schedule.enabled;
  const locked = !adminMode && !assigned && !legacyOn;
  const assignedMinutes = assignment?.minutes || callMinutes;

  /* 배정받은 시간이 바뀌면 초안도 맞춘다 */
  useEffect(() => {
    if (!assigned) return;
    setDraft((d) => ({
      ...d,
      hour: assignment.hour === null ? d.hour : assignment.hour,
      minute: assignment.minute === null ? d.minute : assignment.minute,
      scenario: assignment.scenario || d.scenario,
    }));
  }, [assigned, assignment?.hour, assignment?.minute, assignment?.scenario]);

  /* 예약이 울린 뒤(1회 소진) 상태를 새로 읽는다 */
  useEffect(() => {
    const reload = () => {
      const fresh = loadSchedule();
      setSchedule(fresh);
      setDraft(fresh);
    };
    window.addEventListener(CHANGE_EVENT, reload);
    window.addEventListener('storage', reload);
    setPerm(notificationPermission());
    return () => {
      window.removeEventListener(CHANGE_EVENT, reload);
      window.removeEventListener('storage', reload);
    };
  }, []);

  /* 다음 전화 표시는 30초마다 새로 계산한다 */
  useEffect(() => {
    const iv = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(iv);
  }, []);

  const dayNames = useMemo(() => t('sched.daysShort').split(','), [t]);

  const repeatLabel = useCallback((s) => {
    if (s.repeat === 'daily') return t('sched.everyday');
    if (s.repeat === 'weekdays') return t('sched.weekdays');
    if (s.repeat === 'once') return t('sched.once');
    const picked = (s.days || []).map((d) => dayNames[d] || '').filter(Boolean);
    return picked.length ? picked.join('·') : t('sched.weekdays');
  }, [t, dayNames]);

  const timeText = (s) => `${pad(s.hour)}:${pad(s.minute)}`;

  const nextText = useCallback((s) => {
    if (!s.enabled) return t('sched.nextNone');
    const at = nextOccurrence(s, nowMs);
    if (!at) return t('sched.nextNone');
    const now = new Date(nowMs);
    const sameDay = at.toDateString() === now.toDateString();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toDateString() === at.toDateString();
    const dayLabel = sameDay
      ? t('sched.today')
      : tomorrow
        ? t('sched.tomorrow')
        : `${at.getMonth() + 1}/${at.getDate()}`;
    const weekday = dayNames[at.getDay()] || '';
    return t('sched.next', { when: `${dayLabel}${tomorrow || (!sameDay && weekday) ? `(${weekday})` : ''} ${pad(at.getHours())}:${pad(at.getMinutes())}` });
  }, [t, nowMs, dayNames]);

  const persist = useCallback(async (next, { silent = false } = {}) => {
    const saved = saveSchedule(next);
    setSchedule(saved);
    setDraft(saved);
    setMsg(silent ? '' : t('sched.saved'));
    // 서버(관리자 현황)에도 남긴다 — 실패해도 이 기기 저장은 유지된다
    pushScheduleToCloud(saved).then((res) => {
      if (!res.ok && !silent) setMsg(t('sched.savedLocalOnly'));
    });
    logCallEvent('scheduled', {
      scenario: saved.scenario,
      detail: saved.enabled ? `enabled ${repeatLabel(saved)} ${timeText(saved)}` : 'disabled',
    });
    return saved;
  }, [t, repeatLabel]);

  /* 관리자가 배정한 학생 — 자기 편한 시간(시:분)만 골라 저장한다 */
  const saveAssignedTime = useCallback(async () => {
    setSaving(true);
    const p = await askNotificationPermission();
    setPerm(p);
    const hour = Number(draft.hour) || 0;
    const minute = Number(draft.minute) || 0;
    const res = await saveStudentTime(assignment, hour, minute);
    const next = assignmentToSchedule({ ...assignment, hour, minute }, loadSchedule());
    const saved = saveSchedule(next);
    setSchedule(saved);
    setDraft(saved);
    pushScheduleToCloud(saved).catch(() => {});
    logCallEvent('scheduled', {
      scenario: saved.scenario,
      detail: `assigned ${periodText(assignment?.period)} ${pad(hour)}:${pad(minute)} · ${assignedMinutes}min`,
    });
    setMsg(res.ok
      ? `통화 시간을 ${pad(hour)}:${pad(minute)} 로 저장했어요. (${periodText(assignment?.period)} · ${minutesToLabel(assignedMinutes)} 통화)`
      : `이 기기에는 ${pad(hour)}:${pad(minute)} 로 저장했어요. (서버 연결은 잠시 뒤 다시 시도합니다)`);
    setSaving(false);
    setOpen(false);
  }, [assignedMinutes, assignment, draft.hour, draft.minute]);

  const handleToggle = useCallback(async (on) => {
    if (assigned) {
      setMsg('관리자 배정 시간은 선생님이 정해요. 시간만 바꿀 수 있어요.');
      return;
    }
    if (on && !adminMode) {
      setMsg('관리자 승인 후 이용 가능합니다.');
      return;
    }
    primeRingtone();
    const p = on ? await askNotificationPermission() : perm;
    setPerm(p);
    const next = { ...schedule, enabled: !!on };
    await persist(next, { silent: !on });
    if (on) setMsg(t('sched.saved'));
  }, [adminMode, assigned, schedule, persist, perm, t]);

  const openDialog = () => {
    setDraft(schedule);
    setPerm(notificationPermission());
    setOpen(true);
  };

  const saveDraft = useCallback(async () => {
    if (assigned) {
      await saveAssignedTime();
      return;
    }
    setSaving(true);
    const p = draft.enabled ? await askNotificationPermission() : perm;
    setPerm(p);
    await persist(draft);
    setSaving(false);
    setOpen(false);
  }, [assigned, draft, persist, perm, saveAssignedTime]);

  const testNow = useCallback(async ({ saveFirst = false } = {}) => {
    primeRingtone(); // 이 클릭(제스처) 안에서 오디오 잠금 해제 — 벨소리가 나게
    if (saveFirst) await persist(draft, { silent: true });
    const scenario = (saveFirst ? draft.scenario : schedule.scenario) || 'intro';
    requestTestCall(10000, { scenario });
    logCallEvent('test_requested', { scenario, test: true, detail: '10s test call' });
    setMsg(t('sched.testSoon'));
  }, [draft, schedule.scenario, persist, t]);

  const permState = perm;
  const isOn = schedule.enabled;
  const dueSoon = isOn && dueNow(schedule, nowMs);

  const permRow = (
    <div className="rounded-xl border border-border bg-muted/40 px-3 py-2" data-testid="sched-notif-row">
      <p className="flex items-center gap-1.5 text-[11px] font-bold text-primary">
        {permState === 'granted' ? <BellRing className="h-3.5 w-3.5 text-secondary" /> : <Bell className="h-3.5 w-3.5 text-muted-foreground" />}
        {t('sched.notif')}
        <span className={cn(
          'ml-1 rounded-full px-1.5 py-0.5 text-[9.5px] font-black',
          permState === 'granted' ? 'bg-secondary/15 text-secondary' : 'bg-amber-100 text-amber-700',
        )}>
          {permState === 'granted' ? 'ON' : permState === 'denied' ? 'BLOCK' : permState === 'unsupported' ? 'N/A' : 'OFF'}
        </span>
      </p>
      <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
        {permState === 'granted'
          ? t('sched.notifGranted')
          : permState === 'denied'
            ? t('sched.notifDenied')
            : permState === 'unsupported'
              ? t('sched.notifUnsupported')
              : t('sched.notifDefault')}
      </p>
      {(permState === 'default') && (
        <button
          type="button"
          onClick={async () => { primeRingtone(); setPerm(await askNotificationPermission()); }}
          className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 text-[10.5px] font-bold text-white"
          data-testid="sched-notif-ask"
        >
          <Bell className="h-3 w-3" /> {t('sched.notifAsk')}
        </button>
      )}
    </div>
  );

  return (
    <div
      className="rounded-2xl border border-secondary/30 bg-gradient-to-br from-secondary/[0.09] via-white to-white p-3"
      data-testid="sched-card"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[12px] font-black text-primary">
            <span className="text-[13px]">📞</span> {t('sched.title')}
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[9.5px] font-black ring-1 ring-inset',
                isOn ? 'bg-secondary/15 text-secondary ring-secondary/30' : 'bg-muted text-muted-foreground ring-border',
              )}
              data-testid="sched-status-badge"
            >
              {isOn ? t('sched.on') : t('sched.off')}
            </span>
          </p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
            {assigned
              ? `선생님이 정한 주기로 Ava가 전화해요. 시간은 내가 골라요.`
              : isOn
                ? t('sched.summary', {
                  repeat: repeatLabel(schedule),
                  time: timeText(schedule),
                  scenario: getScenario(schedule.scenario).emoji + ' ' + t(`tutor.sc.${schedule.scenario}.title`),
                })
                : t('sched.cardOff')}
          </p>
          {legacyOn && (
            <p className="mt-1 flex items-start gap-1 rounded-lg bg-amber-50 px-2 py-1.5 text-[10.5px] font-semibold leading-relaxed text-amber-800" data-testid="sched-legacy-on">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              기존 예약이 켜져 있어요. 새 예약은 관리자 배정 후 이용할 수 있어요.
            </p>
          )}
          {assigned && (
            <p className="mt-1 flex flex-wrap items-center gap-1 text-[10.5px] font-bold text-secondary" data-testid="sched-assigned">
              <ShieldCheck className="h-3 w-3" /> 관리자 배정 · {periodText(assignment.period)} · {minutesToLabel(assignedMinutes)} 통화
              <span className="rounded-full bg-secondary/10 px-1.5 py-0.5 text-[9.5px]">
                내 시간 {assignment.hour !== null ? `${pad(assignment.hour)}:${pad(assignment.minute || 0)}` : '미선택'}
              </span>
            </p>
          )}
          {locked && assignLoading && (
            <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-muted-foreground" data-testid="sched-assign-loading">
              <Clock className="h-3 w-3 animate-pulse" /> 관리자 배정 확인 중…
            </p>
          )}
          {locked && !assignLoading && (
            <p className="mt-1 flex items-start gap-1 rounded-lg bg-amber-50 px-2 py-1.5 text-[10.5px] font-semibold leading-relaxed text-amber-800" data-testid="sched-locked">
              <Lock className="mt-0.5 h-3 w-3 shrink-0" />
              관리자 승인 후 이용 가능합니다. 선생님이 AI 전화를 배정하면 이 카드가 열립니다.
            </p>
          )}
          {assigned && (
            <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-primary/60" data-testid="sched-next">
              <Clock className="h-3 w-3" /> {nextText(schedule)}
            </p>
          )}
          {!assigned && isOn && (
            <p className={cn('mt-1 flex items-center gap-1 text-[10px] font-semibold', dueSoon ? 'text-secondary' : 'text-primary/60')} data-testid="sched-next">
              <Clock className="h-3 w-3" /> {nextText(schedule)}
            </p>
          )}
          {permState === 'granted' ? (
            <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-secondary" data-testid="sched-perm">
              <BellRing className="h-3 w-3" /> {t('sched.notifGranted')}
            </p>
          ) : permState === 'unsupported' ? null : (
            <button
              type="button"
              onClick={async () => { primeRingtone(); setPerm(await askNotificationPermission()); }}
              className="mt-1 flex items-center gap-1 text-[10px] font-bold text-amber-700 underline decoration-amber-300 underline-offset-2"
              data-testid="sched-perm-ask"
            >
              <Bell className="h-3 w-3" /> {permState === 'denied' ? t('sched.notifDenied') : t('sched.notifAsk')}
            </button>
          )}
        </div>
        {assigned ? (
          <span
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary/15 px-2 py-1 text-[9.5px] font-black text-secondary"
            data-testid="sched-assigned-badge"
          >
            <ShieldCheck className="h-3 w-3" /> 배정됨
          </span>
        ) : locked ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-1 text-[9.5px] font-black text-muted-foreground">
            <Lock className="h-3 w-3" /> 잠김
          </span>
        ) : (
          <Switch
            checked={isOn}
            onCheckedChange={handleToggle}
            aria-label={t('sched.enable')}
            data-testid="sched-toggle"
          />
        )}
      </div>

      <div className="mt-2.5 grid gap-1.5">
        {assigned && (
          <button
            type="button"
            onClick={openDialog}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-secondary to-emerald-500 px-3 py-2.5 text-[12px] font-black text-white shadow-sm transition hover:brightness-105 active:scale-[0.99]"
            data-testid="sched-assigned-time"
          >
            <AlarmClock className="h-4 w-4" />
            ⏰ 내 통화 시간 선택 ({assignment.hour !== null ? `${pad(assignment.hour)}:${pad(assignment.minute || 0)}` : '시간 미선택'})
          </button>
        )}
        <button
          type="button"
          onClick={() => { if (!locked) testNow(); }}
          disabled={locked}
          aria-disabled={locked}
          title={locked ? '관리자 승인 후 이용할 수 있어요' : undefined}
          className={cn(
            'flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-[12px] font-black shadow-sm transition',
            locked
              ? 'cursor-not-allowed border border-slate-300 bg-slate-200 text-slate-700 shadow-none'
              : 'bg-gradient-to-r from-amber-400 to-orange-500 text-amber-950 hover:brightness-105 active:scale-[0.99]',
          )}
          data-testid="sched-test"
          data-locked={locked ? 'true' : 'false'}
        >
          {locked ? <Lock className="h-4 w-4" /> : <Zap className="h-4 w-4" />} {t('sched.test')}
        </button>
        {adminMode && (
          <button
            type="button"
            onClick={openDialog}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-secondary/40 bg-white px-3 py-2 text-[11.5px] font-bold text-secondary transition hover:bg-secondary/5"
            data-testid="sched-open"
          >
            <Settings2 className="h-3.5 w-3.5" /> {t('sched.open')}
          </button>
        )}
      </div>

      {msg && (
        <p className="mt-1.5 flex items-start gap-1 rounded-lg bg-primary/5 px-2 py-1.5 text-[10.5px] leading-relaxed text-primary/80" data-testid="sched-msg">
          <PhoneCall className="mt-0.5 h-3 w-3 shrink-0 text-secondary" /> {msg}
        </p>
      )}

      {/* 설정 창 */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md" data-testid="sched-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">{t('sched.dialogTitle')}</DialogTitle>
            <DialogDescription className="text-[12px] leading-relaxed">{t('sched.dialogDesc')}</DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {assigned && (
              <p className="flex items-start gap-1.5 rounded-xl border border-secondary/30 bg-secondary/[0.07] px-3 py-2 text-[11px] font-semibold leading-relaxed text-primary">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" />
                선생님 배정: {periodText(assignment.period)} · {minutesToLabel(assignedMinutes)} 통화 · {getScenario(assignment.scenario || 'intro').emoji}{' '}
                {t(`tutor.sc.${assignment.scenario || 'intro'}.title`)}
                <br />시간만 내가 정할 수 있어요.
              </p>
            )}
            <label className="flex items-center justify-between gap-2 rounded-xl border border-border bg-white px-3 py-2.5">
              <span className="text-[12px] font-bold text-primary">{t('sched.enable')}</span>
              {assigned ? (
                <span className="rounded-full bg-secondary/15 px-2 py-0.5 text-[10px] font-black text-secondary">배정됨 · 항상 켜짐</span>
              ) : (
                <Switch
                  checked={!!draft.enabled}
                  onCheckedChange={(v) => { primeRingtone(); setDraft((d) => ({ ...d, enabled: !!v })); }}
                  aria-label={t('sched.enable')}
                  data-testid="sched-dialog-enable"
                />
              )}
            </label>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-primary" htmlFor="sched-time">{t('sched.time')}</label>
                <div className="mt-1 flex items-center gap-1.5 rounded-lg border border-border bg-white px-2">
                  <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                  <input
                    id="sched-time"
                    type="time"
                    step="60"
                    value={`${pad(draft.hour)}:${pad(draft.minute)}`}
                    onChange={(e) => {
                      const v = e.target.value || '';
                      const [h, m] = v.split(':').map((n) => parseInt(n, 10));
                      setDraft((d) => ({
                        ...d,
                        hour: Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : d.hour,
                        minute: Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : d.minute,
                      }));
                    }}
                    className="h-9 w-full border-0 bg-transparent text-[13px] font-semibold text-primary outline-none"
                    data-testid="sched-time"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold text-primary" htmlFor="sched-repeat">{t('sched.repeat')}</label>
                <div className="mt-1 flex items-center gap-1.5 rounded-lg border border-border bg-white px-2">
                  <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                  <select
                    id="sched-repeat"
                    value={assigned ? 'custom' : draft.repeat}
                    disabled={assigned}
                    onChange={(e) => setDraft((d) => ({ ...d, repeat: e.target.value }))}
                    className="h-9 w-full border-0 bg-transparent text-[12.5px] font-semibold text-primary outline-none disabled:text-primary/60"
                    data-testid="sched-repeat"
                  >
                    {assigned && <option value="custom">{periodText(assignment.period)}</option>}
                    {!assigned && <option value="daily">{t('sched.everyday')}</option>}
                    {!assigned && <option value="weekdays">{t('sched.weekdays')}</option>}
                    {!assigned && <option value="custom">{t('sched.custom')}</option>}
                    {!assigned && <option value="once">{t('sched.once')}</option>}
                  </select>
                </div>
              </div>
            </div>

            {!assigned && draft.repeat === 'custom' && (
              <div>
                <p className="text-[11px] font-bold text-primary">{t('sched.days')}</p>
                <div className="mt-1 flex flex-wrap gap-1" data-testid="sched-days">
                  {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                    const on = (draft.days || []).includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDraft((s) => ({
                          ...s,
                          days: on ? s.days.filter((x) => x !== d) : Array.from(new Set([...s.days, d])).sort((a, b) => a - b),
                        }))}
                        className={cn(
                          'h-8 w-8 rounded-full text-[11.5px] font-bold transition-colors',
                          on ? 'bg-secondary text-white' : 'bg-muted text-primary/60 hover:bg-secondary/10',
                        )}
                        data-testid={`sched-day-${d}`}
                      >
                        {dayNames[d]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold text-primary" htmlFor="sched-scenario">{t('sched.scenario')}</label>
              <select
                id="sched-scenario"
                value={draft.scenario}
                disabled={assigned}
                onChange={(e) => setDraft((d) => ({ ...d, scenario: e.target.value }))}
                className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-2 text-[12.5px] font-semibold text-primary outline-none disabled:text-primary/60"
                data-testid="sched-scenario"
              >
                {TUTOR_SCENARIOS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.emoji} {t(`tutor.sc.${s.id}.title`)}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[10px] text-muted-foreground">{t('sched.topicTested')}</p>
            </div>

            {permRow}

            <div className="rounded-xl bg-primary/[0.04] px-3 py-2">
              <p className="flex items-center gap-1 text-[11px] font-bold text-primary">
                <Clock className="h-3.5 w-3.5 text-secondary" /> {nextText(draft)}
              </p>
              <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">{t('sched.limit')}</p>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={saveDraft}
                disabled={saving}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-secondary px-3 py-2.5 text-[12px] font-black text-white disabled:opacity-50"
                data-testid="sched-save"
              >
                {saving ? <PhoneCall className="h-4 w-4 animate-pulse" /> : <CheckCircle2 className="h-4 w-4" />} {t('sched.save')}
              </button>
              <button
                type="button"
                onClick={() => testNow({ saveFirst: !assigned })}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2.5 text-[11.5px] font-black text-amber-950"
                data-testid="sched-dialog-test"
              >
                <Zap className="h-4 w-4" /> {t('sched.test')}
              </button>
            </div>

            {msg && (
              <p className="flex items-start gap-1 text-[10.5px] leading-relaxed text-primary/70">
                {msg === t('sched.savedLocalOnly')
                  ? <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
                  : <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-secondary" />}
                {msg}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
