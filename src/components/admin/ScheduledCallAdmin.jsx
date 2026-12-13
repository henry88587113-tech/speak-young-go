import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Phone, PhoneCall, PhoneOff, PhoneIncoming, RefreshCw, Users, CheckCircle2, AlertTriangle, ExternalLink } from 'lucide-react';
import {
  buildOverviewRows, fetchCallOverview, readLocalEvents, subscribeCallOverview, STATUS_META,
} from '@/lib/callTelemetry';

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

const BADGE = {
  green: 'bg-green-100 text-green-700 border border-green-200',
  red: 'bg-rose-100 text-rose-600 border border-rose-200',
  amber: 'bg-amber-100 text-amber-700 border border-amber-200',
  blue: 'bg-blue-100 text-blue-600 border border-blue-200',
  gray: 'bg-gray-100 text-gray-600 border border-gray-200',
};

function pad(n) {
  return String(n).padStart(2, '0');
}

function timeText(ms) {
  if (!ms) return '-';
  const d = new Date(Number(ms));
  if (Number.isNaN(d.getTime())) return '-';
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  return sameDay ? hm : `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}

function repeatText(s) {
  if (!s) return '-';
  if (s.repeat === 'daily') return '매일';
  if (s.repeat === 'weekdays') return '월~금';
  if (s.repeat === 'once') return '1회';
  const days = Array.isArray(s.days) ? s.days.map((d) => DAY_NAMES[d] || '').filter(Boolean) : [];
  return days.length ? days.join('·') : '요일 선택';
}

function scheduleText(s) {
  if (!s) return '설정 없음';
  return `${repeatText(s)} ${pad(Number(s.hour) || 0)}:${pad(Number(s.minute) || 0)}`;
}

function scenarioText(id) {
  const map = {
    intro: '자기소개', travel: '여행', cafe: '카페·주문', school: '학교 생활',
    business: '비즈니스', interview: '인터뷰', grammar: '문법 교정', free: '자유 토크',
  };
  return map[id] || id || '-';
}

/**
 * ScheduledCallAdmin — 관리자 화면 「📞 예약 전화 실시간 현황」
 *
 *  · Firestore `records` 의 AiCallSchedule / AiCallLog 문서를 onSnapshot 으로 실시간 구독한다.
 *  · 구독이 막히면(쿼터·권한) 자동으로 20초 폴링 → 그래도 안 되면 이 브라우저 기록을 보여 준다.
 */
export default function ScheduledCallAdmin() {
  const [data, setData] = useState({ schedules: [], logs: [], partial: true });
  const [mode, setMode] = useState('connecting'); // connecting | live | polling
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState(0);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);

  const loadOnce = useCallback(async () => {
    setBusy(true);
    try {
      const res = await fetchCallOverview();
      setData({ ...res, partial: false });
      setUpdated(Date.now());
      if (mode !== 'live') setMode('polling');
    } catch (e) {
      setError(e?.code || e?.message || 'read_failed');
      setData({ schedules: [], logs: readLocalEvents().filter((r) => r.student_name), partial: true });
      setMode('polling');
      setUpdated(Date.now());
    } finally {
      setBusy(false);
    }
  }, [mode]);

  useEffect(() => {
    let alive = true;
    let poll = null;
    let unsub = null;
    let gotData = false;
    setMode('connecting');
    setError('');
    const startPolling = () => {
      if (poll) return;
      poll = setInterval(() => {
        fetchCallOverview()
          .then((res) => {
            if (!alive) return;
            setData({ ...res, partial: false });
            setUpdated(Date.now());
          })
          .catch(() => {});
      }, 20000);
    };

    unsub = subscribeCallOverview(
      (payload) => {
        if (!alive) return;
        gotData = true;
        setData(payload);
        setMode(payload.partial ? 'connecting' : 'live');
        setUpdated(Date.now());
      },
      (err) => {
        if (!alive) return;
        setMode('polling');
        setError(err?.code || err?.message || 'subscribe_failed');
        startPolling();
        // 첫 구독이 실패해도 목록은 보여 준다
        fetchCallOverview()
          .then((res) => { if (alive) { setData({ ...res, partial: false }); setUpdated(Date.now()); } })
          .catch(() => {});
      },
    );

    const fallbackTimer = setTimeout(() => {
      // 5초가 지나도 스냅숏이 없으면 폴링으로 보완
      if (alive && !gotData) startPolling();
    }, 5000);

    return () => {
      alive = false;
      if (unsub) unsub();
      if (poll) clearInterval(poll);
      clearTimeout(fallbackTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const rows = useMemo(() => buildOverviewRows(data.schedules, data.logs), [data]);
  const logs = data.logs || [];

  const stats = useMemo(() => {
    const enabled = (data.schedules || []).filter((s) => s.enabled).length;
    const today = new Date().toDateString();
    const todayLogs = logs.filter((l) => l.at && new Date(Number(l.at)).toDateString() === today);
    return {
      enabled,
      devices: rows.length,
      todayEvents: todayLogs.length,
      completed: todayLogs.filter((l) => l.event === 'completed').length,
      answered: todayLogs.filter((l) => l.event === 'answered').length,
      declined: todayLogs.filter((l) => l.event === 'declined' || l.event === 'missed').length,
    };
  }, [data, logs, rows]);

  const ringing = logs.find((l) => l.event === 'ringing' && Date.now() - Number(l.at) < 60000);

  return (
    <div className="space-y-4" data-testid="admin-sched-panel">
      {/* 머리말 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-black text-primary">
            📞 예약 전화 실시간 현황
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${
                mode === 'live' ? 'bg-green-100 text-green-700' : mode === 'polling' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-600'
              }`}
              data-testid="admin-sched-live"
            >
              <span className={`h-1.5 w-1.5 rounded-full ${mode === 'live' ? 'animate-pulse bg-green-500' : mode === 'polling' ? 'bg-amber-500' : 'animate-pulse bg-blue-500'}`} />
              {mode === 'live' ? 'LIVE' : mode === 'polling' ? 'POLLING' : '연결 중'}
            </span>
            {ringing && (
              <span className="inline-flex animate-bounce items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-black text-white">
                <PhoneIncoming className="h-3 w-3" /> 지금 울리는 전화
              </span>
            )}
          </h2>
          <p className="mt-0.5 text-[11.5px] text-muted-foreground">
            학생이 예약을 저장하거나 전화를 받으면 이 화면에 실시간으로 나타납니다. (영고 Firestore · {timeText(updated)} 갱신)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="#/ai-tutor"
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 text-[11px] font-bold text-primary hover:border-secondary/50"
          >
            <ExternalLink className="h-3.5 w-3.5" /> 학생 화면 열기
          </a>
          <button
            type="button"
            onClick={() => { setVersion((v) => v + 1); loadOnce(); }}
            disabled={busy}
            className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
            data-testid="admin-sched-refresh"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} /> 새로고침
          </button>
        </div>
      </div>

      {error && (
        <p className="flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          실시간 연결 오류({error}). 20초 자동 새로고침으로 계속 확인합니다. 기록은 이 기기 저장소에도 남아 있습니다.
        </p>
      )}
      {/* 요약 카드 */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-border bg-white px-3 py-2.5">
          <p className="flex items-center gap-1 text-[10.5px] font-semibold text-muted-foreground"><Users className="h-3 w-3" /> 예약 켜진 학생</p>
          <p className="mt-0.5 text-xl font-black text-primary">{stats.enabled}</p>
        </div>
        <div className="rounded-xl border border-border bg-white px-3 py-2.5">
          <p className="flex items-center gap-1 text-[10.5px] font-semibold text-muted-foreground"><Phone className="h-3 w-3" /> 연결된 기기</p>
          <p className="mt-0.5 text-xl font-black text-primary">{stats.devices}</p>
        </div>
        <div className="rounded-xl border border-border bg-white px-3 py-2.5">
          <p className="flex items-center gap-1 text-[10.5px] font-semibold text-muted-foreground"><Activity className="h-3 w-3" /> 오늘 이벤트</p>
          <p className="mt-0.5 text-xl font-black text-primary">{stats.todayEvents}</p>
        </div>
        <div className="rounded-xl border border-secondary/30 bg-secondary/[0.06] px-3 py-2.5">
          <p className="flex items-center gap-1 text-[10.5px] font-semibold text-secondary"><CheckCircle2 className="h-3 w-3" /> 통화 수락 / 완료</p>
          <p className="mt-0.5 text-xl font-black text-secondary">{stats.answered} / {stats.completed}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5">
          <p className="flex items-center gap-1 text-[10.5px] font-semibold text-rose-600"><PhoneOff className="h-3 w-3" /> 거절 · 부재중</p>
          <p className="mt-0.5 text-xl font-black text-rose-600">{stats.declined}</p>
        </div>
      </div>

      {/* 학생별 현황 */}
      <div className="overflow-hidden rounded-2xl border border-border bg-white">
        <div className="flex items-center justify-between border-b border-border/70 px-3 py-2">
          <p className="text-[12px] font-black text-primary">학생별 예약 · 최근 전화 상태</p>
          <p className="text-[10px] text-muted-foreground">총 {rows.length}건</p>
        </div>

        {rows.length === 0 ? (
          <div className="px-4 py-10 text-center" data-testid="admin-sched-empty">
            <p className="text-[12.5px] font-semibold text-primary">아직 예약 전화 기록이 없습니다.</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              학생이 <b>#/ai-tutor</b> 에서 예약을 저장하거나 <b>⚡ 10초 뒤 테스트 전화</b>를 받으면
              이 화면에 이름·시간·상태가 바로 나타납니다.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[11.5px]">
              <thead className="bg-muted/50 text-[10.5px] font-bold text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">학생</th>
                  <th className="px-3 py-2">예약</th>
                  <th className="px-3 py-2">주제</th>
                  <th className="px-3 py-2">ON/OFF</th>
                  <th className="px-3 py-2">최근 상태</th>
                  <th className="px-3 py-2">마지막 시각</th>
                  <th className="px-3 py-2">기기</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const s = row.schedule;
                  const last = row.last;
                  const meta = STATUS_META[last?.event] || null;
                  const name = last?.student_name || s?.student_name || '학생';
                  const email = last?.student_email || s?.student_email || '';
                  const isRinging = last?.event === 'ringing' && Date.now() - Number(last.at) < 60000;
                  return (
                    <tr key={row.device_id} className="border-t border-border/60" data-testid="admin-sched-row">
                      <td className="px-3 py-2">
                        <p className="font-bold text-primary">{name}</p>
                        <p className="text-[10px] text-muted-foreground">{email || '-'}</p>
                      </td>
                      <td className="px-3 py-2 font-semibold text-primary/80">{scheduleText(s)}</td>
                      <td className="px-3 py-2 text-primary/70">{scenarioText(s?.scenario || last?.scenario)}</td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex rounded-full px-1.5 py-0.5 text-[9.5px] font-black ${
                          s?.enabled ? 'bg-secondary/15 text-secondary' : 'bg-gray-100 text-gray-500'
                        }`}>
                          {s ? (s.enabled ? 'ON' : 'OFF') : '-'}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {meta ? (
                          <span className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${BADGE[meta.color] || BADGE.gray} ${isRinging ? 'animate-pulse' : ''}`}>
                            {isRinging && <PhoneIncoming className="h-2.5 w-2.5" />}
                            {meta.label}
                            {last?.test ? ' · 테스트' : ''}
                          </span>
                        ) : (
                          <span className={`inline-flex rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${BADGE.gray}`}>대기중</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">{timeText(last?.at)}</td>
                      <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground">{String(row.device_id).slice(0, 10)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 최근 이벤트 로그 */}
      <div className="rounded-2xl border border-border bg-white">
        <div className="flex items-center justify-between border-b border-border/70 px-3 py-2">
          <p className="text-[12px] font-black text-primary">최근 전화 이벤트</p>
          <p className="text-[10px] text-muted-foreground">최신 20건</p>
        </div>
        {logs.length === 0 ? (
          <p className="px-4 py-6 text-center text-[11px] text-muted-foreground">이벤트 기록이 없습니다.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {logs.slice(0, 20).map((l) => {
              const meta = STATUS_META[l.event] || { label: l.event, color: 'gray' };
              const name = l.student_name || '학생';
              return (
                <li key={l.id || `${l.device_id}-${l.at}`} className="flex flex-wrap items-center gap-2 px-3 py-2 text-[11px]">
                  <span className={`inline-flex min-w-[74px] justify-center rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${BADGE[meta.color] || BADGE.gray}`}>
                    {meta.label}
                  </span>
                  <span className="font-bold text-primary">{name}</span>
                  <span className="text-muted-foreground">{scenarioText(l.scenario)}</span>
                  {l.test && <span className="rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-700">테스트</span>}
                  {l.event === 'completed' && l.duration_ms > 0 && (
                    <span className="text-muted-foreground">{Math.round(Number(l.duration_ms) / 1000)}초 통화</span>
                  )}
                  <span className="ml-auto font-mono text-[10px] text-muted-foreground">{timeText(l.at)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* 사용 안내 */}
      <div className="rounded-2xl border border-primary/10 bg-primary/[0.03] px-3 py-2.5">
        <p className="flex items-center gap-1.5 text-[11px] font-black text-primary">
          <PhoneCall className="h-3.5 w-3.5 text-secondary" /> 성헌님 실시간 테스트 방법
        </p>
        <ol className="mt-1 list-inside list-decimal space-y-0.5 text-[10.5px] leading-relaxed text-muted-foreground">
          <li>학생 화면 <b>#/ai-tutor</b> → 📞 예약 전화 카드에서 <b>⚡ 10초 뒤 테스트 전화 받기</b>를 누릅니다.</li>
          <li>10초 뒤 전체 화면 전화 수신 화면이 뜨면 <b>전화 받기</b>를 누릅니다. (다른 탭에 있어도 시스템 알림이 옵니다)</li>
          <li>이 관리자 화면을 열어 두면 <b>전화 울림 → 통화 수락 → 완료</b>가 실시간으로 바뀝니다.</li>
        </ol>
        <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
          ※ 무료 구조상 브라우저·설치한 앱이 열려 있을 때만 울립니다. 앱을 완전히 종료해도 울리려면 Web Push 서버가 필요합니다.
        </p>
      </div>
    </div>
  );
}
