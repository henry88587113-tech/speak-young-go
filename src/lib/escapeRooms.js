/**
 * escapeRooms.js — 영어 미로 방탈출 1:1·다인원 방 저장소
 *
 * 영고 전용 Firebase(speak-young-go-live)의 Firestore 한 곳만 씁니다. (다른 프로젝트 금지 — 성헌님 규칙)
 *
 * 💰 요금 폭탄 방지 설계
 *  · 방 하나 = 문서 1개 `records/EscapeRoom:{방코드}`. 참가자 명단·진행도가 이 문서 안 players 배열에 들어간다.
 *    → 30명이 들어와도 순위표 전체를 읽기 1건으로 받는다.
 *  · 실시간 소켓 대신 1.2~3.5초 폴링(1회 = 읽기 1건). 매초 쓰지 않는다.
 *  · 쓰기는 입장·시작·진행 스냅숏·탈출·나가기 때만. 트랜잭션으로 동시 쓰기 충돌을 막는다.
 *
 * 참고: 이 프로젝트의 Firestore 규칙은 `records` 컬렉션 문서에 `__entity` 문자열이 있을 때만 쓰기를
 * 허용한다(2026-12-13 실측). 그래서 모든 방 문서에 `__entity: 'EscapeRoom'` 을 넣는다.
 */
import { getApps, initializeApp } from 'firebase/app';
import {
  doc, getDoc, getFirestore, setDoc, deleteDoc, runTransaction,
} from 'firebase/firestore';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { firebaseConfig } from '@/api/firebaseConfig.js';

const APP_NAME = 'younggo-live';
const COLLECTION = 'records';
const ENTITY = 'EscapeRoom';
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // O/0, I/1 처럼 헷갈리는 글자 제외
const PID_KEY = 'younggo_escape_pid';
const ROOM_TTL_MS = 3 * 60 * 60 * 1000; // 3시간 지난 방은 새로 열 때 정리

export const ESCAPE_MAX_PLAYERS = 30;
export const ESCAPE_START_DELAY_MS = 4200; // 3·2·1 + GO

let readyPromise = null;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * cloudSync(main.jsx)가 부팅 때 만드는 'younggo-live' 앱을 그대로 쓴다.
 * 혹시 아직 없으면 잠깐 기다린 뒤 만들고, 익명 로그인까지 마친다.
 */
async function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      let app = getApps().find((a) => a.name === APP_NAME);
      if (!app) {
        for (let i = 0; i < 90 && !app; i += 1) {
          await sleep(100);
          app = getApps().find((a) => a.name === APP_NAME);
        }
      }
      if (!app) app = initializeApp(firebaseConfig, APP_NAME);
      const db = getFirestore(app);
      const auth = getAuth(app);
      if (!auth.currentUser) {
        try {
          await signInAnonymously(auth);
        } catch (e) {
          /* 로그인 실패 시 읽기만 가능 */
        }
      }
      return { db, auth, uid: auth.currentUser?.uid || '' };
    })();
  }
  return readyPromise;
}

export async function isRealtimeAvailable() {
  try {
    const { db } = await ensureReady();
    return !!db;
  } catch (e) {
    return false;
  }
}

export function getEscapePid() {
  try {
    const saved = localStorage.getItem(PID_KEY);
    if (saved) return saved;
    const pid = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(PID_KEY, pid);
    return pid;
  } catch (e) {
    return `p${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function makeEscapeCode() {
  let out = '';
  for (let i = 0; i < 6; i += 1) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return out;
}

export function normalizeEscapeCode(input) {
  return String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function roomRef(db, code) {
  return doc(db, COLLECTION, `${ENTITY}:${code}`);
}

function normalizePlayer(p = {}) {
  return {
    pid: String(p.pid || ''),
    name: String(p.name || '학생').slice(0, 16),
    doors: Number(p.doors) || 0,
    correct: Number(p.correct) || 0,
    wrong: Number(p.wrong) || 0,
    score: Number(p.score) || 0,
    px: Number.isFinite(Number(p.px)) ? Number(p.px) : 0,
    py: Number.isFinite(Number(p.py)) ? Number(p.py) : 0,
    escaped_ms: Number(p.escaped_ms) > 0 ? Number(p.escaped_ms) : null,
    open: Array.isArray(p.open) ? p.open.slice(0, 20) : [],
    left: !!p.left,
    joined_ms: Number(p.joined_ms) || 0,
  };
}

function normalizeRoom(raw) {
  if (!raw) return null;
  const players = Array.isArray(raw.players) ? raw.players.map(normalizePlayer) : [];
  return {
    code: String(raw.code || ''),
    level: String(raw.level || '중등'),
    mode: String(raw.mode || 'group'),
    capacity: Number(raw.capacity) || 2,
    seed: Number(raw.seed) || 0,
    door_total: Number(raw.door_total) || 0,
    status: String(raw.status || 'lobby'), // lobby | playing | closed
    host_pid: String(raw.host_pid || ''),
    host_plays: raw.host_plays !== false,
    watch_pid: String(raw.watch_pid || ''),
    created_ms: Number(raw.created_ms) || 0,
    start_ms: Number(raw.start_ms) || 0,
    start_delay_ms: Number(raw.start_delay_ms) || ESCAPE_START_DELAY_MS,
    players,
  };
}

async function readRoom(db, code) {
  const snap = await getDoc(roomRef(db, code));
  if (!snap.exists()) return null;
  return normalizeRoom(snap.data());
}

/** 오래된 방 정리 — 새 방을 만들 때 자기 문서만 확인하고, 만료된 같은 코드는 지운다 */
async function removeIfStale(db, code) {
  const room = await readRoom(db, code);
  if (room && room.created_ms && Date.now() - room.created_ms > ROOM_TTL_MS) {
    await deleteDoc(roomRef(db, code)).catch(() => undefined);
    return true;
  }
  return false;
}

/**
 * 방 만들기 (혼자 연습은 방을 만들지 않는다 — 이 기기에서만)
 * @returns {Promise<object>} 만들어진 방
 */
export async function createEscapeRoom({ level, capacity, mode, name, seed, doorTotal, hostPlays = true }) {
  const { db } = await ensureReady();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = makeEscapeCode();
    if (await removeIfStale(db, code)) continue;
    const snap = await getDoc(roomRef(db, code));
    if (snap.exists()) continue;
    const pid = getEscapePid();
    const room = {
      __entity: ENTITY,
      __updated: Date.now(),
      code,
      level,
      mode,
      capacity: Math.max(2, Math.min(ESCAPE_MAX_PLAYERS, Number(capacity) || 2)),
      seed,
      door_total: doorTotal,
      status: 'lobby',
      host_pid: pid,
      host_plays: !!hostPlays,
      watch_pid: '',
      created_ms: Date.now(),
      start_ms: 0,
      start_delay_ms: ESCAPE_START_DELAY_MS,
      players: [normalizePlayer({ pid, name, joined_ms: Date.now() })],
    };
    await setDoc(roomRef(db, code), room);
    return normalizeRoom(room);
  }
  throw new Error('방 코드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
}

export async function getEscapeRoom(code) {
  const { db } = await ensureReady();
  return readRoom(db, normalizeEscapeCode(code));
}

/**
 * 방 입장 — 이미 시작한 방은 입장 불가, 정원이 차면 full.
 * @returns {{room?:object, error?:string}}
 */
export async function joinEscapeRoom(code, name) {
  const { db } = await ensureReady();
  const normalized = normalizeEscapeCode(code);
  const pid = getEscapePid();
  let result = null;
  await runTransaction(db, async (tx) => {
    const ref = roomRef(db, normalized);
    const snap = await tx.get(ref);
    if (!snap.exists()) { result = { error: 'not_found' }; return; }
    const room = normalizeRoom(snap.data());
    if (room.status === 'playing' || room.status === 'closed') { result = { error: 'already_started' }; return; }
    const active = room.players.filter((p) => !p.left);
    if (!active.some((p) => p.pid === pid) && active.length >= room.capacity) { result = { error: 'full' }; return; }
    const players = room.players.filter((p) => p.pid !== pid);
    players.push(normalizePlayer({ pid, name, joined_ms: Date.now() }));
    const next = { ...snap.data(), players, __updated: Date.now() };
    tx.set(ref, next, { merge: false });
    result = { room: normalizeRoom(next) };
  });
  return result || { error: 'failed' };
}

/** 방장이 시작 — 모두 같은 start_ms 를 기준으로 3·2·1 뒤 출발한다 */
export async function startEscapeRoom(code) {
  const { db } = await ensureReady();
  const normalized = normalizeEscapeCode(code);
  const pid = getEscapePid();
  let result = null;
  await runTransaction(db, async (tx) => {
    const ref = roomRef(db, normalized);
    const snap = await tx.get(ref);
    if (!snap.exists()) { result = { error: 'not_found' }; return; }
    const room = normalizeRoom(snap.data());
    if (room.host_pid !== pid) { result = { error: 'not_host' }; return; }
    if (room.status === 'playing') { result = { room }; return; }
    const next = { ...snap.data(), status: 'playing', start_ms: Date.now(), __updated: Date.now() };
    tx.set(ref, next, { merge: false });
    result = { room: normalizeRoom(next) };
  });
  return result || { error: 'failed' };
}

/** 내 진행도만 갱신 (다른 참가자 기록은 건드리지 않는다) */
export async function updateEscapeProgress(code, pid, patch) {
  const { db } = await ensureReady();
  const normalized = normalizeEscapeCode(code);
  await runTransaction(db, async (tx) => {
    const ref = roomRef(db, normalized);
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const room = normalizeRoom(snap.data());
    const players = room.players.map((p) => (p.pid === pid ? normalizePlayer({ ...p, ...patch }) : p));
    tx.set(ref, { ...snap.data(), players, __updated: Date.now() }, { merge: false });
  });
}

/** 탈출 완료 기록 */
export async function finishEscapePlayer(code, pid, patch) {
  return updateEscapeProgress(code, pid, patch);
}

/** 중계 대상 지정 (방장 전용) */
export async function setEscapeWatch(code, pid) {
  const { db } = await ensureReady();
  const normalized = normalizeEscapeCode(code);
  await setDoc(roomRef(db, normalized), { watch_pid: pid, __entity: ENTITY, __updated: Date.now() }, { merge: true });
}

/** 나가기 — 방장이 나가면 방을 닫고(문서 삭제), 참가자는 left 표시 */
export async function leaveEscapeRoom(code, pid) {
  const { db } = await ensureReady();
  const normalized = normalizeEscapeCode(code);
  try {
    await runTransaction(db, async (tx) => {
      const ref = roomRef(db, normalized);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = normalizeRoom(snap.data());
      if (room.host_pid === pid) {
        tx.delete(ref);
        return;
      }
      const players = room.players.map((p) => (p.pid === pid ? { ...p, left: true } : p));
      tx.set(ref, { ...snap.data(), players, __updated: Date.now() }, { merge: false });
    });
  } catch (e) {
    /* 이미 지워진 방이면 그대로 둔다 */
  }
}

/** 방 닫기 (방장) */
export async function closeEscapeRoom(code) {
  const { db } = await ensureReady();
  await deleteDoc(roomRef(db, normalizeEscapeCode(code))).catch(() => undefined);
}

/** 순위 — 탈출 완료(빠른 순) → 문 많이 연 순 → 먼저 입장한 순 */
export function sortEscapePlayers(players) {
  return [...(players || [])].sort((a, b) => {
    const aDone = Number.isFinite(a.escaped_ms) && a.escaped_ms > 0;
    const bDone = Number.isFinite(b.escaped_ms) && b.escaped_ms > 0;
    if (aDone && bDone) return a.escaped_ms - b.escaped_ms;
    if (aDone) return -1;
    if (bDone) return 1;
    if ((b.doors || 0) !== (a.doors || 0)) return (b.doors || 0) - (a.doors || 0);
    return (a.joined_ms || 0) - (b.joined_ms || 0);
  });
}
