/**
 * callTelemetry.js — 「예약 전화」 설정·발신 기록을 영고 전용 Firebase 에 남기는 계층.
 *
 * 규칙 확인 결과(2026-12-13 REST 실측)
 *  · 이 프로젝트의 Firestore 규칙은 새 최상위 컬렉션(`ai_call_schedules`, `ai_call_logs`)을
 *    403 으로 막고, **기존 `records` 컬렉션은 `__entity` 문자열이 있으면 익명 로그인 사용자도
 *    읽기/쓰기/삭제를 허용**한다. (방탈출 `records/EscapeRoom:{코드}` 와 같은 방식)
 *  · 그래서 별도 컬렉션을 새로 만들지 않고 `records` 안에
 *      `records/AiCallSchedule:{기기ID}`  — 학생의 예약 설정 1건
 *      `records/AiCallLog:{시각}-{난수}`  — 전화 이벤트 1건
 *    으로 저장한다. → 규칙 배포 없이 바로 동작한다.
 *
 * 쿼터·네트워크 오류가 나도 앱은 멈추지 않는다. 모든 기록은 먼저 localStorage 에 남기고,
 * 서버 저장은 실패해도 조용히 넘어간다(관리자 화면은 서버 + 이 브라우저 기록을 함께 보여 준다).
 */
import { collection, doc, getDocs, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { ensureSignedIn } from '@/lib/younggoFirebase.js';
import { currentUser } from '@/api/localSession.js';

export const RECORDS = 'records';
export const SCHEDULE_ENTITY = 'AiCallSchedule';
export const LOG_ENTITY = 'AiCallLog';

const DEVICE_KEY = 'younggo_call_device_id';
const LOCAL_LOG_KEY = 'younggo_call_events_v1';
const LOCAL_LOG_LIMIT = 60;

/* ────────────────────────────── 기기 · 학생 정보 ────────────────────────────── */

export function getDeviceId() {
  try {
    const saved = localStorage.getItem(DEVICE_KEY);
    if (saved) return saved;
    const id = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch (e) {
    return 'd-anonymous';
  }
}

/** 지금 이 브라우저에서 학습 중인 학생(데모 세션 포함) */
export function getIdentity() {
  let u = null;
  try {
    u = currentUser();
  } catch (e) {
    u = null;
  }
  const role = u?.demo_role || u?.profile?.primary_role || (u?.role === 'admin' ? 'admin' : 'learner');
  return {
    student_name: String(u?.full_name || u?.name || u?.profile?.display_name || '게스트'),
    student_email: String(u?.email || ''),
    student_user_id: String(u?.id || ''),
    student_role: String(role || 'learner'),
  };
}

export function timezoneName() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch (e) {
    return '';
  }
}

/* ────────────────────────────── 로컬 기록(항상) ────────────────────────────── */

export function readLocalEvents() {
  try {
    const raw = localStorage.getItem(LOCAL_LOG_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function appendLocalEvent(event) {
  try {
    const list = readLocalEvents();
    list.push(event);
    const trimmed = list.slice(-LOCAL_LOG_LIMIT);
    localStorage.setItem(LOCAL_LOG_KEY, JSON.stringify(trimmed));
  } catch (e) {
    /* noop */
  }
}

/* ────────────────────────────── 서버 저장 ────────────────────────────── */

async function signedInDb() {
  const base = await ensureSignedIn();
  if (!base?.db || !base.uid) {
    const err = new Error(base?.signInError || 'auth_required');
    err.code = base?.signInError || 'auth_required';
    throw err;
  }
  return base.db;
}

/** 학생 예약 설정 1건 저장 (기기당 1문서, 덮어쓰기) */
export async function pushScheduleToCloud(schedule) {
  const data = {
    __entity: SCHEDULE_ENTITY,
    __updated: Date.now(),
    device_id: getDeviceId(),
    ...getIdentity(),
    enabled: !!schedule.enabled,
    hour: Number(schedule.hour) || 0,
    minute: Number(schedule.minute) || 0,
    repeat: String(schedule.repeat || 'daily'),
    days: Array.isArray(schedule.days) ? schedule.days.map(Number) : [],
    scenario: String(schedule.scenario || 'intro'),
    timezone: timezoneName(),
    updated_at: Date.now(),
  };
  try {
    const db = await signedInDb();
    await setDoc(doc(db, RECORDS, `${SCHEDULE_ENTITY}:${data.device_id}`), data);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'write_failed' };
  }
}

/**
 * 전화 이벤트 1건 기록.
 * @param {'scheduled'|'test_requested'|'ringing'|'answered'|'declined'|'missed'|'completed'} event
 * @param {object} [opts] { scenario, test, detail, durationMs }
 */
export async function logCallEvent(event, opts = {}) {
  const at = Date.now();
  const deviceId = getDeviceId();
  const row = {
    id: `${LOG_ENTITY}:${at}-${Math.random().toString(36).slice(2, 7)}`,
    __entity: LOG_ENTITY,
    __updated: at,
    device_id: deviceId,
    ...getIdentity(),
    event: String(event),
    scenario: String(opts.scenario || 'intro'),
    test: !!opts.test,
    detail: String(opts.detail || ''),
    duration_ms: Number(opts.durationMs) || 0,
    minutes: Number(opts.minutes) || 0,
    source: String(opts.source || ''),
    at,
    at_iso: new Date(at).toISOString(),
    timezone: timezoneName(),
  };
  appendLocalEvent(row);
  try {
    const db = await signedInDb();
    await setDoc(doc(db, RECORDS, row.id), row);
    return { ok: true, id: row.id };
  } catch (e) {
    return { ok: false, id: row.id, error: e?.code || e?.message || 'write_failed' };
  }
}

/* ────────────────────────────── 관리자 조회 ────────────────────────────── */

function rowsOf(snap) {
  return (snap?.docs || []).map((d) => ({ id: d.id, ...(d.data() || {}) }));
}

function byNewest(a, b) {
  return (Number(b.at) || Number(b.updated_at) || 0) - (Number(a.at) || Number(a.updated_at) || 0);
}

/** 한 번 읽기 (새로고침 버튼·실시간 실패 시 폴백) */
export async function fetchCallOverview() {
  const db = await signedInDb();
  const [scheduleSnap, logSnap] = await Promise.all([
    getDocs(query(collection(db, RECORDS), where('__entity', '==', SCHEDULE_ENTITY))),
    getDocs(query(collection(db, RECORDS), where('__entity', '==', LOG_ENTITY))),
  ]);
  return {
    schedules: rowsOf(scheduleSnap).sort(byNewest),
    logs: rowsOf(logSnap).sort(byNewest),
  };
}

/**
 * 관리자 실시간 구독 — 예약·이벤트가 바뀌면 즉시 콜백한다.
 * @returns {() => void} 구독 해제
 */
export function subscribeCallOverview(onData, onError) {
  let closed = false;
  let unsubs = [];
  let schedules = [];
  let logs = [];
  let firstReady = { s: false, l: false };

  const emit = () => {
    if (closed) return;
    onData?.({
      schedules: schedules.slice().sort(byNewest),
      logs: logs.slice().sort(byNewest),
      partial: !(firstReady.s && firstReady.l),
    });
  };

  (async () => {
    const db = await signedInDb();
    if (closed) return;
    const qs = query(collection(db, RECORDS), where('__entity', '==', SCHEDULE_ENTITY));
    const ql = query(collection(db, RECORDS), where('__entity', '==', LOG_ENTITY));
    unsubs.push(onSnapshot(qs, (snap) => {
      schedules = rowsOf(snap);
      firstReady.s = true;
      emit();
    }, (err) => onError?.(err)));
    unsubs.push(onSnapshot(ql, (snap) => {
      logs = rowsOf(snap);
      firstReady.l = true;
      emit();
    }, (err) => onError?.(err)));
  })().catch((err) => {
    if (!closed) onError?.(err);
  });

  return () => {
    closed = true;
    unsubs.forEach((u) => {
      try { u(); } catch (e) { /* noop */ }
    });
    unsubs = [];
  };
}

/* ────────────────────────────── 화면용 요약 ────────────────────────────── */

export const STATUS_META = {
  scheduled: { label: '대기중(예약됨)', color: 'blue' },
  test_requested: { label: '테스트 예약', color: 'amber' },
  ringing: { label: '전화 울림', color: 'amber' },
  answered: { label: '통화 수락', color: 'green' },
  declined: { label: '거절', color: 'red' },
  missed: { label: '부재중', color: 'red' },
  completed: { label: '통화 완료', color: 'green' },
};

/** 기기별로 예약 + 최근 이벤트를 합쳐 관리자 표 행을 만든다 */
export function buildOverviewRows(schedules, logs) {
  const map = new Map();
  (schedules || []).forEach((s) => {
    const key = s.device_id || s.id;
    map.set(key, { device_id: key, schedule: s, events: [], last: null });
  });
  (logs || []).forEach((l) => {
    const key = l.device_id || 'unknown';
    if (!map.has(key)) map.set(key, { device_id: key, schedule: null, events: [], last: null });
    const row = map.get(key);
    row.events.push(l);
  });
  const rows = Array.from(map.values());
  rows.forEach((r) => {
    r.events.sort(byNewest);
    r.last = r.events[0] || null;
  });
  rows.sort((a, b) => {
    const at = Number(a.last?.at) || Number(a.schedule?.updated_at) || 0;
    const bt = Number(b.last?.at) || Number(b.schedule?.updated_at) || 0;
    return bt - at;
  });
  return rows;
}
