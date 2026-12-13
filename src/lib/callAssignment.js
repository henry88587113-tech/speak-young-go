/**
 * callAssignment.js — 관리자 「AI 전화 배정」·오늘 AI 사용량·통화 리플레이 저장 계층.
 *
 * 저장 위치(영고 전용 Firebase `records`, 익명 로그인으로 읽기·쓰기·삭제 가능 — callTelemetry 실측)
 *   records/AiCallAssignment:{학생키}   관리자가 배정한 회원 1명 (주기·제한 시간·주제·학생이 고른 시간)
 *   records/AiUsageDaily:{YYYY-MM-DD}   그날 Gemini 대화 턴 수(무료 한도 500회 기준)
 *   records/AiCallStat:{학생키}:{YYYY-MM}  학생별 이번 달 통화 횟수·통화 분·대화 턴
 *   records/AiCallReplay:{로그ID}       통화 대본·교정 리포트 (1MB 문서 제한 안전장치 포함)
 *
 * 원칙
 *  · 서버 저장이 실패해도 화면은 멈추지 않는다. 배정 정보는 localStorage 에도 함께 남긴다.
 *  · 모든 문서는 작게 유지한다(대본은 120턴·문장 400자 제한, 700KB 넘으면 자동 축약).
 */
import {
  collection, deleteDoc, doc, getDoc, getDocs, increment, onSnapshot, query, setDoc, where,
} from 'firebase/firestore';
import { ensureSignedIn } from '@/lib/younggoFirebase.js';
import { currentUser } from '@/api/localSession.js';
import { getDeviceId, timezoneName } from '@/lib/callTelemetry.js';

export const RECORDS = 'records';
export const ASSIGN_ENTITY = 'AiCallAssignment';
export const USAGE_ENTITY = 'AiUsageDaily';
export const STAT_ENTITY = 'AiCallStat';
export const REPLAY_ENTITY = 'AiCallReplay';
export const DEVICE_ENTITY = 'AiCallDevice';

/** Gemini 무료 한도(하루) — 화면 게이지 기준 */
export const DAILY_FREE_LIMIT = 500;
/** 기본 통화 제한 시간(분) */
export const DEFAULT_CALL_MINUTES = 5;

export const PERIOD_OPTIONS = [
  { id: 'daily', label: '매일', short: '매일', days: [0, 1, 2, 3, 4, 5, 6] },
  { id: 'mwf', label: '주 3회 (월·수·금)', short: '월·수·금', days: [1, 3, 5] },
  { id: 'tts', label: '주 3회 (화·목·토)', short: '화·목·토', days: [2, 4, 6] },
];
export const PERIOD_IDS = PERIOD_OPTIONS.map((p) => p.id);
export const MINUTE_OPTIONS = [3, 5, 10, 15];

const ASSIGN_LOCAL_KEY = 'younggo_call_assignment_v1';

export function periodById(id) {
  return PERIOD_OPTIONS.find((p) => p.id === id) || PERIOD_OPTIONS[0];
}

export function daysForPeriod(id) {
  return periodById(id).days.slice();
}

export function periodText(id) {
  const p = periodById(id);
  return p.id === 'daily' ? p.label : p.label;
}

/* ─────────────────────── 이 브라우저의 학생 키 ─────────────────────── */

/** 지금 이 브라우저가 '누구'인지 — 배정을 찾을 때 쓰는 후보 키들 */
export function myIdentity() {
  let u = null;
  try {
    u = currentUser();
  } catch (e) {
    u = null;
  }
  const role = u?.demo_role || u?.profile?.primary_role || (u?.role === 'admin' ? 'admin' : 'learner');
  return {
    user_id: String(u?.id || ''),
    email: String(u?.email || '').toLowerCase(),
    name: String(u?.full_name || u?.name || u?.profile?.display_name || '게스트'),
    role: String(role || 'learner'),
    device_id: getDeviceId(),
  };
}

/** 내 배정을 찾을 후보 키 (기기 → 이메일 → 계정 순으로 우선) */
export function myKeys() {
  const id = myIdentity();
  const keys = [];
  if (id.device_id) keys.push(`device:${id.device_id}`);
  if (id.email) keys.push(`email:${id.email}`);
  if (id.user_id) keys.push(`user:${id.user_id}`);
  return keys;
}

export function isAdminIdentity(identity = myIdentity()) {
  return identity.role === 'admin' || identity.email === 'henry7113@gmail.com';
}

/** 통계·리플레이에 쓸 '사람' 키 — 계정 > 이메일 > 기기 순 (여러 기기가 한 학생으로 묶인다) */
export function myStatKey() {
  const id = myIdentity();
  if (id.user_id) return `user:${id.user_id}`;
  if (id.email) return `email:${id.email}`;
  return `device:${id.device_id}`;
}

export function keyForProfile(p) {
  const id = p?.user_id || p?.id || '';
  return `user:${id}`;
}

export function keyForDevice(deviceId) {
  return `device:${deviceId}`;
}

/** Firestore 문서 ID 로 쓸 수 있게 정리(':' '.' '-' 는 허용, '/' 는 금지) */
export function safeId(key) {
  return String(key || 'unknown').replace(/[^A-Za-z0-9_.:-]/g, '_').slice(0, 180);
}

/* ─────────────────────── 배정 정보 정규화 ─────────────────────── */

export function normalizeAssignment(raw, docId = '') {
  if (!raw) return null;
  const minutes = Number(raw.minutes);
  const hour = Number(raw.student_hour);
  const minute = Number(raw.student_minute);
  return {
    docId,
    student_key: String(raw.student_key || ''),
    student_name: String(raw.student_name || '학생'),
    student_email: String(raw.student_email || ''),
    device_id: String(raw.device_id || ''),
    enabled: raw.enabled !== false,
    period: PERIOD_IDS.includes(raw.period) ? raw.period : 'daily',
    minutes: MINUTE_OPTIONS.includes(minutes) ? minutes : DEFAULT_CALL_MINUTES,
    scenario: String(raw.scenario || 'intro'),
    hour: Number.isFinite(hour) && hour >= 0 && hour <= 23 ? hour : null,
    minute: Number.isFinite(minute) && minute >= 0 && minute <= 59 ? minute : null,
    student_time_at: Number(raw.student_time_at) || 0,
    assigned_at: Number(raw.assigned_at) || 0,
    assigned_by: String(raw.assigned_by || ''),
  };
}

/** 배정 정보를 이 기기의 예약 형식(scheduledCall)으로 바꾼다
 *  · 학생이 아직 시간을 고르지 않았으면 예약은 켜지 않고, 시간을 고른 뒤에만 울린다. */
export function assignmentToSchedule(assignment, base) {
  if (!assignment || !assignment.enabled) return null;
  const hasTime = assignment.hour !== null && assignment.hour !== undefined;
  return {
    ...(base || {}),
    enabled: !!hasTime,
    hour: hasTime ? assignment.hour : (base?.hour ?? 20),
    minute: hasTime ? (assignment.minute ?? 0) : (base?.minute ?? 0),
    repeat: 'custom',
    days: daysForPeriod(assignment.period),
    scenario: assignment.scenario || 'intro',
  };
}

/* ─────────────────────── 로컬 저장(폴백) ─────────────────────── */

function readLocalMap() {
  try {
    const raw = localStorage.getItem(ASSIGN_LOCAL_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
}

function writeLocalMap(map) {
  try {
    localStorage.setItem(ASSIGN_LOCAL_KEY, JSON.stringify(map));
  } catch (e) {
    /* noop */
  }
}

function saveLocalAssignment(assignment) {
  if (!assignment) return;
  const map = readLocalMap();
  map[safeId(assignment.student_key)] = { ...assignment, saved_at: Date.now() };
  writeLocalMap(map);
}

function readLocalAssignment(keys) {
  if (!keys?.length) return null;
  const map = readLocalMap();
  for (const key of keys) {
    const row = map[safeId(key)];
    if (row && row.enabled) return normalizeAssignment(row, `local:${safeId(key)}`);
  }
  return null;
}

/* ─────────────────────── 서버 연결 ─────────────────────── */

async function signedInDb() {
  const base = await ensureSignedIn();
  if (!base?.db || !base.uid) {
    const err = new Error(base?.signInError || 'auth_required');
    err.code = base?.signInError || 'auth_required';
    throw err;
  }
  return base.db;
}

function docToAssignment(d) {
  return normalizeAssignment({ ...(d.data() || {}), id: d.id }, d.id);
}

/** 내 배정 1건 읽기 — 기기/이메일/계정 키 중 먼저 찾은 것. 실패하면 로컬 값 */
export async function fetchMyAssignment() {
  const keys = myKeys();
  try {
    const db = await signedInDb();
    for (const key of keys) {
      const snap = await getDoc(doc(db, RECORDS, `${ASSIGN_ENTITY}:${safeId(key)}`));
      if (snap.exists()) {
        const found = docToAssignment(snap);
        if (found?.enabled) {
          saveLocalAssignment(found);
          return found;
        }
      }
    }
    return readLocalAssignment(keys);
  } catch (e) {
    return readLocalAssignment(keys);
  }
}

/** 내 배정 실시간 구독 — 관리자가 배정/변경하면 학생 화면이 바로 따라간다 */
export function subscribeMyAssignment(onData) {
  let closed = false;
  let unsub = null;
  const keys = myKeys();
  (async () => {
    try {
      const db = await signedInDb();
      if (closed) return;
      const q = query(collection(db, RECORDS), where('__entity', '==', ASSIGN_ENTITY));
      unsub = onSnapshot(q, (snap) => {
        const all = (snap?.docs || []).map(docToAssignment).filter(Boolean);
        const mine = keys
          .map((key) => all.find((a) => a.student_key === key && a.enabled))
          .find(Boolean) || null;
        if (mine) saveLocalAssignment(mine);
        onData?.(mine);
      }, () => {
        onData?.(readLocalAssignment(keys));
      });
    } catch (e) {
      onData?.(readLocalAssignment(keys));
    }
  })();
  return () => {
    closed = true;
    try { unsub?.(); } catch (e) { /* noop */ }
  };
}

/** 관리자: 배정 전체 읽기 */
export async function fetchAssignments() {
  try {
    const db = await signedInDb();
    const snap = await getDocs(query(collection(db, RECORDS), where('__entity', '==', ASSIGN_ENTITY)));
    return (snap?.docs || []).map(docToAssignment).filter(Boolean);
  } catch (e) {
    return Object.values(readLocalMap())
      .filter((r) => r && r.student_key)
      .map((r) => normalizeAssignment(r, `local:${safeId(r.student_key)}`));
  }
}

/** 관리자: 배정 실시간 구독 */
export function subscribeAssignments(onData, onError) {
  let closed = false;
  let unsub = null;
  (async () => {
    try {
      const db = await signedInDb();
      if (closed) return;
      const q = query(collection(db, RECORDS), where('__entity', '==', ASSIGN_ENTITY));
      unsub = onSnapshot(q, (snap) => {
        onData?.((snap?.docs || []).map(docToAssignment).filter(Boolean));
      }, (err) => onError?.(err));
    } catch (e) {
      onError?.(e);
    }
  })();
  return () => {
    closed = true;
    try { unsub?.(); } catch (e) { /* noop */ }
  };
}

/**
 * 관리자: 회원 1명 배정 저장
 * @param {object} row { student_key, student_name, student_email, enabled, period, minutes, scenario, device_id }
 */
export async function saveAssignment(row) {
  const data = {
    __entity: ASSIGN_ENTITY,
    __updated: Date.now(),
    student_key: String(row.student_key || ''),
    student_name: String(row.student_name || '학생'),
    student_email: String(row.student_email || ''),
    device_id: String(row.device_id || ''),
    enabled: row.enabled !== false,
    period: PERIOD_IDS.includes(row.period) ? row.period : 'daily',
    minutes: MINUTE_OPTIONS.includes(Number(row.minutes)) ? Number(row.minutes) : DEFAULT_CALL_MINUTES,
    scenario: String(row.scenario || 'intro'),
    assigned_at: Number(row.assigned_at) || Date.now(),
    assigned_by: String(row.assigned_by || 'admin'),
    timezone: timezoneName(),
  };
  const docId = `${ASSIGN_ENTITY}:${safeId(data.student_key)}`;
  const saved = normalizeAssignment({ ...data }, docId);
  saveLocalAssignment(saved);
  try {
    const db = await signedInDb();
    await setDoc(doc(db, RECORDS, docId), data, { merge: true });
    return { ok: true, assignment: saved };
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'write_failed', assignment: saved };
  }
}

/** 관리자: 배정 해제 */
export async function removeAssignment(row) {
  const docId = row?.docId && !String(row.docId).startsWith('local:')
    ? row.docId
    : `${ASSIGN_ENTITY}:${safeId(row?.student_key)}`;
  const map = readLocalMap();
  delete map[safeId(row?.student_key)];
  writeLocalMap(map);
  try {
    const db = await signedInDb();
    await deleteDoc(doc(db, RECORDS, docId));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'delete_failed' };
  }
}

/** 학생: 자기 통화 시간(시:분) 저장 */
export async function saveStudentTime(assignment, hour, minute) {
  const keys = myKeys();
  const key = assignment?.student_key && keys.includes(assignment.student_key)
    ? assignment.student_key
    : (keys[0] || 'device:unknown');
  const h = Math.min(23, Math.max(0, Number(hour) || 0));
  const m = Math.min(59, Math.max(0, Number(minute) || 0));
  const patch = {
    __entity: ASSIGN_ENTITY,
    __updated: Date.now(),
    student_key: key,
    student_name: assignment?.student_name || myIdentity().name,
    student_email: assignment?.student_email || myIdentity().email,
    device_id: assignment?.device_id || myIdentity().device_id,
    enabled: assignment?.enabled !== false,
    period: assignment?.period || 'daily',
    minutes: assignment?.minutes || DEFAULT_CALL_MINUTES,
    scenario: assignment?.scenario || 'intro',
    student_hour: h,
    student_minute: m,
    student_time_at: Date.now(),
    student_time_iso: new Date().toISOString(),
  };
  const docId = `${ASSIGN_ENTITY}:${safeId(key)}`;
  saveLocalAssignment(normalizeAssignment({ ...patch }, docId));
  try {
    const db = await signedInDb();
    await setDoc(doc(db, RECORDS, docId), patch, { merge: true });
    return { ok: true, hour: h, minute: m, docId };
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'write_failed', hour: h, minute: m, docId };
  }
}

/* ─────────────────────── 기기 등록(관리자 배정 목록) ─────────────────────── */

const DEVICE_REG_KEY = 'younggo_call_device_reg_v1';

/**
 * 이 기기를 관리자 배정 목록에 올린다 — 학생이 #/ai-tutor 를 열기만 해도
 * 관리자 화면 「회원 AI 전화 배정」에 '기기' 줄로 나타나 바로 배정할 수 있다.
 * 10분에 한 번만 서버에 쓴다(불필요한 쓰기 방지).
 */
export async function registerDevice(force = false) {
  const id = myIdentity();
  const stamp = `${id.device_id}|${id.user_id}|${id.name}`;
  try {
    const raw = localStorage.getItem(DEVICE_REG_KEY);
    const prev = raw ? JSON.parse(raw) : null;
    if (!force && prev && prev.stamp === stamp && Date.now() - Number(prev.at || 0) < 600000) {
      return { ok: true, skipped: true };
    }
  } catch (e) {
    /* noop */
  }
  const row = {
    __entity: DEVICE_ENTITY,
    __updated: Date.now(),
    device_id: id.device_id,
    student_name: id.name,
    student_email: id.email,
    student_user_id: id.user_id,
    role: id.role,
    timezone: timezoneName(),
    at: Date.now(),
  };
  try {
    const db = await signedInDb();
    await setDoc(doc(db, RECORDS, `${DEVICE_ENTITY}:${safeId(id.device_id)}`), row, { merge: true });
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'write_failed' };
  }
  try {
    localStorage.setItem(DEVICE_REG_KEY, JSON.stringify({ stamp, at: Date.now() }));
  } catch (e) {
    /* noop */
  }
  return { ok: true };
}

/** 관리자: 학생 기기 목록 실시간 구독 */
export function subscribeDevices(onData, onError) {
  let closed = false;
  let unsub = null;
  (async () => {
    try {
      const db = await signedInDb();
      if (closed) return;
      const q = query(collection(db, RECORDS), where('__entity', '==', DEVICE_ENTITY));
      unsub = onSnapshot(q, (snap) => {
        onData?.((snap?.docs || []).map((d) => ({ id: d.id, ...(d.data() || {}) })));
      }, (err) => onError?.(err));
    } catch (e) {
      onError?.(e);
    }
  })();
  return () => {
    closed = true;
    try { unsub?.(); } catch (e) { /* noop */ }
  };
}

/* ─────────────────────── 오늘 AI 사용량 · 학생별 월 통계 ─────────────────────── */

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function dayKeyOf(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function monthKeyOf(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

/**
 * Gemini 대화 1턴 사용량 +1 (실패해도 대화는 계속된다 — 호출부에서 await 하지 않는다)
 * @param {{turns?:number, minutes?:number}} opts
 */
export async function bumpAiUsage({ turns = 0, minutes = 0 } = {}) {
  if (!turns && !minutes) return { ok: false };
  const now = new Date();
  const data = { __entity: USAGE_ENTITY, __updated: Date.now(), date: dayKeyOf(now), timezone: timezoneName() };
  if (turns) data.turns = increment(turns);
  if (minutes) data.minutes = increment(minutes);
  try {
    const db = await signedInDb();
    await setDoc(doc(db, RECORDS, `${USAGE_ENTITY}:${dayKeyOf(now)}`), data, { merge: true });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'write_failed' };
  }
}

/** 학생별 이번 달 통화 횟수·통화 분 누적 */
export async function bumpCallStat({ studentKey, studentName, calls = 0, minutes = 0, turns = 0 } = {}) {
  if (!calls && !minutes && !turns) return { ok: false };
  const key = studentKey || myKeys()[0] || 'device:unknown';
  const month = monthKeyOf();
  const data = { __entity: STAT_ENTITY, __updated: Date.now(), month, student_key: key };
  if (studentName) data.student_name = String(studentName);
  if (calls) data.calls = increment(calls);
  if (minutes) data.minutes = increment(minutes);
  if (turns) data.turns = increment(turns);
  try {
    const db = await signedInDb();
    await setDoc(doc(db, RECORDS, `${STAT_ENTITY}:${safeId(key)}:${month}`), data, { merge: true });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'write_failed' };
  }
}

/** 관리자: 오늘 사용량 실시간 구독 */
export function subscribeUsageToday(onData, onError) {
  let closed = false;
  let unsub = null;
  (async () => {
    try {
      const db = await signedInDb();
      if (closed) return;
      unsub = onSnapshot(
        doc(db, RECORDS, `${USAGE_ENTITY}:${dayKeyOf()}`),
        (snap) => onData?.({ date: dayKeyOf(), ...(snap?.data?.() || {}) }),
        (err) => onError?.(err),
      );
    } catch (e) {
      onError?.(e);
    }
  })();
  return () => {
    closed = true;
    try { unsub?.(); } catch (e) { /* noop */ }
  };
}

/** 관리자: 이번 달 학생별 통계 실시간 구독 */
export function subscribeMonthlyStats(onData, onError) {
  let closed = false;
  let unsub = null;
  (async () => {
    try {
      const db = await signedInDb();
      if (closed) return;
      const q = query(collection(db, RECORDS), where('__entity', '==', STAT_ENTITY));
      unsub = onSnapshot(q, (snap) => {
        const month = monthKeyOf();
        const rows = (snap?.docs || [])
          .map((d) => ({ id: d.id, ...(d.data() || {}) }))
          .filter((r) => r.month === month);
        onData?.(rows);
      }, (err) => onError?.(err));
    } catch (e) {
      onError?.(e);
    }
  })();
  return () => {
    closed = true;
    try { unsub?.(); } catch (e) { /* noop */ }
  };
}

/* ─────────────────────── 통화 리플레이(대본) ─────────────────────── */

const REPLAY_MAX_TURNS = 140;
const REPLAY_MAX_CHARS = 1400;
const REPLAY_MAX_BYTES = 700 * 1024;

function clip(text, max = REPLAY_MAX_CHARS) {
  const value = String(text || '');
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

/**
 * 통화 대본 저장 — Firestore 1MB 문서 제한을 넘지 않게 자동 축약한다.
 * @param {object} payload { logId, deviceId, studentName, studentEmail, scenario, startedAt, endedAt, minutes }
 * @param {Array} turns [{ at, role: 'tutor'|'student'|'tip', en, ko, note, correction }]
 */
export async function saveCallReplay(payload, turns) {
  const list = (Array.isArray(turns) ? turns : [])
    .filter((t) => t && (t.en || t.note || t.ko))
    .slice(0, REPLAY_MAX_TURNS)
    .map((t) => ({
      at: Math.max(0, Math.round(Number(t.at) || 0)),
      role: t.role === 'student' ? 'student' : t.role === 'tip' ? 'tip' : 'tutor',
      en: clip(t.en),
      ko: clip(t.ko, 400),
      note: clip(t.note, 400),
    }));

  const logId = payload?.logId || `r${Date.now()}`;
  const base = {
    __entity: REPLAY_ENTITY,
    __updated: Date.now(),
    log_id: String(logId),
    device_id: String(payload?.deviceId || ''),
    student_name: String(payload?.studentName || ''),
    student_email: String(payload?.student_email || payload?.studentEmail || ''),
    student_key: String(payload?.studentKey || ''),
    scenario: String(payload?.scenario || 'intro'),
    started_at: Number(payload?.startedAt) || 0,
    ended_at: Number(payload?.endedAt) || Date.now(),
    minutes: Number(payload?.minutes) || 0,
    turns,
    trimmed: false,
    timezone: timezoneName(),
  };
  base.turn_count = list.length;

  let body = { ...base, turns: list };
  if (JSON.stringify(body).length > REPLAY_MAX_BYTES) {
    body = { ...base, turns: list.slice(-60), trimmed: true };
  }
  if (JSON.stringify(body).length > REPLAY_MAX_BYTES) {
    body = {
      ...base,
      turns: list.slice(-30).map((t) => ({ ...t, en: clip(t.en, 300), ko: clip(t.ko, 160), note: clip(t.note, 160) })),
      trimmed: true,
    };
  }

  const docId = `${REPLAY_ENTITY}:${safeId(logId)}`;
  try {
    const db = await signedInDb();
    await setDoc(doc(db, RECORDS, docId), body);
    return { ok: true, docId, bytes: JSON.stringify(body).length };
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'write_failed', docId, bytes: JSON.stringify(body).length };
  }
}

export async function fetchCallReplay(logId) {
  if (!logId) return null;
  try {
    const db = await signedInDb();
    const snap = await getDoc(doc(db, RECORDS, `${REPLAY_ENTITY}:${safeId(logId)}`));
    if (!snap.exists()) return null;
    const data = snap.data() || {};
    return {
      ...data,
      id: snap.id,
      turns: Array.isArray(data.turns) ? data.turns : [],
    };
  } catch (e) {
    return null;
  }
}

/* ─────────────────────── 표시용 도우미 ─────────────────────── */

export function minutesToLabel(minutes) {
  return `${Number(minutes) || DEFAULT_CALL_MINUTES}분`;
}

export function hourMinuteText(hour, minute) {
  if (!Number.isFinite(Number(hour)) || hour === null || hour === undefined) return '시간 미선택';
  return `${pad2(Number(hour))}:${pad2(Number(minute) || 0)}`;
}

export function usagePercent(turns, limit = DAILY_FREE_LIMIT) {
  if (!limit) return 0;
  return Math.min(999, Math.round((Number(turns || 0) / limit) * 100));
}
