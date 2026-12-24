/**
 * escapeRooms.js — 영어 미로 방탈출 1:1·다인원 방 저장소
 *
 * 영고 전용 Firebase(speak-young-go-live)의 Firestore 한 곳만 씁니다. (다른 프로젝트 금지 — 성헌님 규칙)
 *
 * 💰 요금 폭탄 방지 · 충돌 없는 설계
 *  · 방 하나 = 문서 1개 `records/EscapeRoom:{방코드}`.
 *  · 참가자는 **pid 를 키로 하는 map**(players.p1234 = {...})으로 저장한다.
 *    → 각 참가자는 자기 칸만 `setDoc(..., {merge:true})` 로 갱신한다.
 *      (배열을 통째로 다시 쓰지 않아 서로 덮어쓰지 않고, 버전 충돌 재시도도 생기지 않는다)
 *  · 진행도 쓰기는 읽기 없이 쓰기 1건. 폴링은 1.1~2.6초에 읽기 1건.
 *  · 방 문서에는 `__entity: 'EscapeRoom'` 이 들어간다 — 이 프로젝트 Firestore 규칙이
 *    records 문서에 그 문자열이 있을 때만 쓰기를 허용하기 때문이다(2026-12-13 실측).
 */
import { doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { ensureSignedIn } from '@/lib/younggoFirebase.js';
import { reportUserBlock } from '@/lib/errorReporter';

const COLLECTION = 'records';
const ENTITY = 'EscapeRoom';
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // O/0, I/1 처럼 헷갈리는 글자 제외
const PID_KEY = 'younggo_escape_pid';
const TAB_PID_KEY = 'younggo_escape_tab_pid';
const ROOM_TTL_MS = 3 * 60 * 60 * 1000; // 3시간 지난 방은 새로 열 때 정리

export const ESCAPE_MAX_PLAYERS = 30;
export const ESCAPE_START_DELAY_MS = 3000; // 3·2·1 — 3초 뒤 출발(예전 4.2초·15초 방도 3초로 맞춘다)

export async function isRealtimeAvailable() {
  try {
    const { db, uid } = await ensureSignedIn();
  if (!uid) throw Object.assign(new Error('auth_required'), { code: 'auth_required' });
    return !!db;
  } catch (e) {
    return false;
  }
}

function makePid() {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** 초대 링크에 &newPlayer=1 을 붙였는가 — 같은 기기에서 두 번째 참가자로 시험할 때만 쓴다 */
function wantsNewPlayer() {
  try {
    return /[?&]newPlayer=1(&|$)/.test(`${window.location.search || ''}&${window.location.hash || ''}`);
  } catch (e) {
    return false;
  }
}

export function getEscapePid() {
  // 참가자 id 는 이 브라우저(기기)의 사람이다 → localStorage.
  // 예전에 sessionStorage 를 쓰면 새로고침·새 탭마다 다른 참가자가 되어
  // 유령 참가자가 쌓이고 방장 권한이 사라졌다(2026-12-14 배틀링고와 같은 증상).
  // 같은 기기에서 1:1 을 시험하려면 링크에 &newPlayer=1 을 붙인다(그 탭만 새 참가자).
  try {
    if (wantsNewPlayer()) {
      const tabPid = sessionStorage.getItem(TAB_PID_KEY);
      if (tabPid) return tabPid;
      const pid = makePid();
      sessionStorage.setItem(TAB_PID_KEY, pid);
      return pid;
    }
    const saved = localStorage.getItem(PID_KEY)
      || sessionStorage.getItem(PID_KEY); // 예전 버전이 남긴 id 는 이어받는다
    if (saved) {
      localStorage.setItem(PID_KEY, saved);
      return saved;
    }
    const pid = makePid();
    localStorage.setItem(PID_KEY, pid);
    return pid;
  } catch (e) {
    return makePid();
  }
}

/* ── 내 진행도 로컬 백업 — 게임 중 새로고침해도 서버 값이 늦으면 이 값으로 내 자리·문·점수를 되살린다 ──
 *  🔑 키는 반드시 '방코드 + 참가자 id' 두 개다. (2026-12-15 뮤즈 검수 지적)
 *     예전에는 방코드만 써서, 같은 기기·같은 브라우저에서 두 번째 참가자(또는 다른 학생)로 들어가면
 *     앞사람의 위치·열린 문·오답 기록이 그대로 되살아나 내 진행도가 섞였다. */
const PROGRESS_PREFIX = 'younggo_escape_progress_v2:';

function progressKey(code, pid) {
  const clean = normalizeEscapeCode(code);
  if (!clean || !pid) return '';
  return `${PROGRESS_PREFIX}${clean}:${String(pid)}`;
}

/** 이번 판 오답지(맞힌 문제·틀린 문제) 기록을 저장용으로 다듬는다 — 새로고침 뒤에도 복습 개수가 유지되게 */
function cleanEscapeLog(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(-200).map((it) => ({
    id: String(it?.id ?? ''),
    type: String(it?.type || '').slice(0, 24),
    prompt: String(it?.prompt || '').slice(0, 600),
    passage: String(it?.passage || '').slice(0, 1200),
    myAnswer: String(it?.myAnswer ?? '').slice(0, 200),
    answer: String(it?.answer || '').slice(0, 200),
    why: String(it?.why || '').slice(0, 1200),
    choices: Array.isArray(it?.choices) ? it.choices.slice(0, 4).map((c) => String(c).slice(0, 200)) : [],
    ok: !!it?.ok,
    at: Number(it?.at) || 0,
  }));
}

export function saveEscapeProgress(code, pid, data) {
  const key = progressKey(code, pid);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify({
      pid: String(pid),
      name: String(data?.name || '').slice(0, 16),
      px: Number(data.px) || 0,
      py: Number(data.py) || 0,
      open: Array.isArray(data.open) ? data.open : [],
      doors: Number(data.doors) || 0,
      correct: Number(data.correct) || 0,
      wrong: Number(data.wrong) || 0,
      escaped_ms: Number(data.escaped_ms) > 0 ? Number(data.escaped_ms) : null,
      log: cleanEscapeLog(data?.log),
      at: Date.now(),
    }));
  } catch (e) { /* 저장소를 못 써도 게임은 그대로 된다 */ }
}

export function loadEscapeProgress(code, pid) {
  const key = progressKey(code, pid);
  if (!key) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    // 다른 참가자 id 로 저장된 값이면 절대 쓰지 않는다(같은 기기에서 사람이 바뀐 경우).
    if (saved && saved.pid && String(saved.pid) !== String(pid)) return null;
    return saved;
  } catch (e) {
    return null;
  }
}

/** 이 방에서 내 진행도만 지운다 — 다른 참가자 키는 건드리지 않는다 */
export function clearEscapeProgress(code, pid) {
  const key = progressKey(code, pid);
  if (!key) return;
  try { localStorage.removeItem(key); } catch (e) { /* noop */ }
}

/* ── 혼자 테스트(방 없이) 한 판 저장 — 새로고침해도 코스·자리·열린 문·점수가 그대로 돌아온다.
 *  뮤즈 재검수 2회차 FAIL: 솔로 1/3(75점) 진행 중 F5 하면 설정 화면으로 돌아가고 초등→중등으로 초기화됐다.
 *  방 코드가 없으니 '혼자 관' 하나만 남긴다. */
const SOLO_KEY = 'younggo_escape_solo_v1';
const SOLO_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export function saveSoloEscape(data) {
  try {
    localStorage.setItem(SOLO_KEY, JSON.stringify({
      course: String(data?.course || ''),
      seed: Number(data?.seed) || 0,
      start_ms: Number(data?.start_ms) || Date.now(),
      px: Number(data?.px) || 0,
      py: Number(data?.py) || 0,
      open: Array.isArray(data?.open) ? data.open : [],
      doors: Number(data?.doors) || 0,
      correct: Number(data?.correct) || 0,
      wrong: Number(data?.wrong) || 0,
      escaped_ms: Number(data?.escaped_ms) > 0 ? Number(data.escaped_ms) : null,
      // 같은 문제를 그대로 되살리기 위해 문제 묶음도 함께 둔다(문제은행 최근 이력으로 문항이 바뀌는 것 방지).
      deck: Array.isArray(data?.deck) ? data.deck : [],
      // 뮤즈 FAIL(2026-12-22): 저장된 결과를 다시 열면 정답 5·오답 1인데 복습은 0개/0개로 나옴
      //  → 오답지(log)를 저장하지 않아 새로고침 뒤 비어 있었다. 이제 함께 저장한다.
      log: cleanEscapeLog(data?.log),
      at: Date.now(),
    }));
  } catch (e) { /* 저장소를 못 써도 게임은 그대로 된다 */ }
}

export function loadSoloEscape() {
  try {
    const saved = JSON.parse(localStorage.getItem(SOLO_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return null;
    if (!saved.course || !Number(saved.seed)) return null;
    if (Number(saved.at) && Date.now() - Number(saved.at) > SOLO_MAX_AGE_MS) {
      localStorage.removeItem(SOLO_KEY);
      return null;
    }
    return saved;
  } catch (e) {
    return null;
  }
}

export function clearSoloEscape() {
  try { localStorage.removeItem(SOLO_KEY); } catch (e) { /* noop */ }
}

/** 방에 남은 사람이 하나도 없을 때만 방 문서를 지운다 (빈 방 정리) */
async function dropIfEmpty(db, normalized, room) {
  const active = (room.players || []).filter((p) => !p.left);
  if (active.length) return false;
  await deleteDoc(roomRef(db, normalized)).catch(() => undefined);
  return true;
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

/** 저장형(players map 또는 예전 배열) → 화면용 배열 */
function playersToArray(rawPlayers) {
  if (Array.isArray(rawPlayers)) return rawPlayers.map(normalizePlayer);
  if (rawPlayers && typeof rawPlayers === 'object') {
    return Object.entries(rawPlayers).map(([pid, p]) => normalizePlayer({ ...(p || {}), pid: p?.pid || pid }));
  }
  return [];
}

function normalizeRoom(raw) {
  if (!raw) return null;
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
    start_delay_ms: Math.min(ESCAPE_START_DELAY_MS, Number(raw.start_delay_ms) || ESCAPE_START_DELAY_MS),
    players: playersToArray(raw.players),
  };
}

async function readRaw(db, code) {
  const snap = await getDoc(roomRef(db, code));
  return snap.exists() ? snap.data() : null;
}

/** 오래된 방 정리 — 새 방을 만들 때 만료된 같은 코드는 지운다 */
async function removeIfStale(db, code) {
  const raw = await readRaw(db, code);
  if (raw && Number(raw.created_ms) && Date.now() - Number(raw.created_ms) > ROOM_TTL_MS) {
    await deleteDoc(roomRef(db, code)).catch(() => undefined);
    return true;
  }
  return !!raw;
}

/** 방 만들기 (혼자 연습은 방을 만들지 않는다 — 이 기기에서만) */
export async function createEscapeRoom({ level, capacity, mode, name, seed, doorTotal, hostPlays = true }) {
  const { db, uid } = await ensureSignedIn();
  if (!uid) {
    reportUserBlock({ site: 'younggo', action: 'room_create', code: 'auth-required', message: '방 만들기 — 로그인 필요' });
    throw Object.assign(new Error('auth_required'), { code: 'auth_required' });
  }
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = makeEscapeCode();
    if (await removeIfStale(db, code)) continue;
    const pid = getEscapePid();
    const player = normalizePlayer({ pid, name, joined_ms: Date.now() });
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
      players: { [pid]: player },
    };
    try {
      await setDoc(roomRef(db, code), room);
    } catch (e) {
      reportUserBlock({ site: 'younggo', action: 'room_create', code: e?.code || 'room-create-failed', message: e?.message || '방을 만들지 못했어요.' });
      throw e;
    }
    return normalizeRoom(room);
  }
  throw new Error('방 코드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
}

export async function getEscapeRoom(code) {
  const { db, uid } = await ensureSignedIn();
  if (!uid) throw Object.assign(new Error('auth_required'), { code: 'auth_required' });
  return normalizeRoom(await readRaw(db, normalizeEscapeCode(code)));
}

/**
 * 방 입장 — 이미 시작한 방은 입장 불가, 정원이 차면 full.
 * 내 칸만 merge 로 쓰기 때문에 다른 참가자의 기록을 건드리지 않는다.
 * (정원 확인과 쓰기 사이에 아주 짧은 틈이 있어, 동시에 누르면 정원을 1명 넘길 수 있다.
 *  30명 교실 게임에서 문제가 되지 않도록 소프트 정원으로 둔다.)
 */
export async function joinEscapeRoom(code, name) {
  const { db, uid } = await ensureSignedIn();
  if (!uid) throw Object.assign(new Error('auth_required'), { code: 'auth_required' });
  const normalized = normalizeEscapeCode(code);
  const pid = getEscapePid();
  const raw = await readRaw(db, normalized);
  if (!raw) {
    reportUserBlock({ site: 'younggo', action: 'room_join', code: 'not-found', message: '코드에 맞는 방을 찾지 못함' });
    return { error: 'not_found' };
  }
  const room = normalizeRoom(raw);
  if (room.status === 'closed') return { error: 'already_started' };
  const active = room.players.filter((p) => !p.left);
  const already = active.some((p) => p.pid === pid);
  const mine = room.players.find((p) => p.pid === pid);

  // 게임 중 새로고침 — 내가 이미 참가자이거나 방장이면 재입장을 허용하고 진행도를 그대로 이어 간다.
  if (room.status === 'playing') {
    if (!already && room.host_pid !== pid) return { error: 'already_started' };
    if (mine && mine.left) {
      try {
        await setDoc(roomRef(db, normalized), {
          __entity: ENTITY, __updated: Date.now(), players: { [pid]: { ...mine, left: false } },
        }, { merge: true });
      } catch (e) { /* 되살리기 실패해도 진행도는 화면이 들고 있다 */ }
    }
    return { room, rejoined: true };
  }

  if (!already && active.length >= room.capacity) {
    reportUserBlock({ site: 'younggo', action: 'room_join', code: 'room-full', message: '방 정원 마감' });
    return { error: 'full' };
  }

  const player = normalizePlayer({ pid, name, joined_ms: Date.now() });
  try {
    await setDoc(roomRef(db, normalized), {
      __entity: ENTITY,
      __updated: Date.now(),
      players: { [pid]: player },
    }, { merge: true });
  } catch (e) {
    reportUserBlock({ site: 'younggo', action: 'room_join', code: e?.code || 'join-failed', message: e?.message || '방 입장 저장 실패' });
    return { error: 'failed' };
  }

  const fresh = await getEscapeRoom(normalized);
  return fresh ? { room: fresh } : { error: 'not_found' };
}

/** 방장이 시작 — 모두 같은 start_ms 를 기준으로 3·2·1 뒤 출발한다 */
export async function startEscapeRoom(code) {
  const { db, uid } = await ensureSignedIn();
  if (!uid) throw Object.assign(new Error('auth_required'), { code: 'auth_required' });
  const normalized = normalizeEscapeCode(code);
  const pid = getEscapePid();
  const room = await getEscapeRoom(normalized);
  if (!room) return { error: 'not_found' };
  if (room.host_pid !== pid) return { error: 'not_host' };
  if (room.status === 'playing') return { room };
  // 혼자서는 시작하지 않는다(뮤즈 검수 FAIL: 1/2인 방에서 'Start now (1)'로 혼자 시작).
  // 혼자 연습은 방을 만들지 않는 "혼자 미로"로 한다.
  const activePlayers = (room.players || []).filter((player) => !player.left);
  if (activePlayers.length < 2) return { error: 'not_enough' };
  const start_ms = Date.now();
  try {
    await setDoc(roomRef(db, normalized), {
      __entity: ENTITY,
      __updated: Date.now(),
      status: 'playing',
      start_ms,
    }, { merge: true });
  } catch (e) {
    reportUserBlock({ site: 'younggo', action: 'game_start', code: e?.code || 'start-failed', message: e?.message || '방탈출 시작 저장 실패' });
    throw e;
  }
  return { room: { ...room, status: 'playing', start_ms } };
}

/** 내 진행도만 갱신 (내 칸만 merge — 다른 참가자 기록은 그대로) */
export async function updateEscapeProgress(code, pid, patch) {
  const { db, uid } = await ensureSignedIn();
  if (!uid) throw Object.assign(new Error('auth_required'), { code: 'auth_required' });
  const normalized = normalizeEscapeCode(code);
  const data = {};
  if (patch?.doors !== undefined) data.doors = Number(patch.doors) || 0;
  if (patch?.correct !== undefined) data.correct = Number(patch.correct) || 0;
  if (patch?.wrong !== undefined) data.wrong = Number(patch.wrong) || 0;
  if (patch?.score !== undefined) data.score = Number(patch.score) || 0;
  if (patch?.px !== undefined) data.px = Number(patch.px) || 0;
  if (patch?.py !== undefined) data.py = Number(patch.py) || 0;
  if (patch?.open !== undefined) data.open = Array.isArray(patch.open) ? patch.open.slice(0, 20) : [];
  if (patch?.escaped_ms !== undefined) data.escaped_ms = Number(patch.escaped_ms) || null;
  if (patch?.left !== undefined) data.left = !!patch.left;
  if (!Object.keys(data).length) return;
  try {
    await setDoc(roomRef(db, normalized), {
      __entity: ENTITY,
      __updated: Date.now(),
      players: { [pid]: data },
    }, { merge: true });
  } catch (e) {
    reportUserBlock({ site: 'younggo', action: 'score_save', code: e?.code || 'progress-save-failed', message: e?.message || '방탈출 진행·점수 저장 실패' });
    throw e;
  }
}

/** 탈출 완료 기록 */
export async function finishEscapePlayer(code, pid, patch) {
  return updateEscapeProgress(code, pid, patch);
}

/** 중계 대상 지정 (방장 전용) */
export async function setEscapeWatch(code, pid) {
  const { db, uid } = await ensureSignedIn();
  if (!uid) throw Object.assign(new Error('auth_required'), { code: 'auth_required' });
  await setDoc(roomRef(db, normalizeEscapeCode(code)), {
    watch_pid: pid, __entity: ENTITY, __updated: Date.now(),
  }, { merge: true });
}

/**
 * 나가기 — 방장이 나가도 남은 참가자가 있으면 방은 계속 살아 있고 방장 자리를 넘긴다.
 * (2026-12-15 뮤즈 검수 지적: 예전에는 방장이 나가면 방이 통째로 사라져 남은 학생들이 끊겼다)
 *  · 나까지 포함해 남은 사람이 없으면 방 문서를 지운다.
 */
export async function leaveEscapeRoom(code, pid) {
  const { db, uid } = await ensureSignedIn();
  if (!uid) throw Object.assign(new Error('auth_required'), { code: 'auth_required' });
  const normalized = normalizeEscapeCode(code);
  try {
    const room = await getEscapeRoom(normalized);
    if (!room) return;
    const others = (room.players || [])
      .filter((p) => !p.left && p.pid !== pid)
      .sort((a, b) => (a.joined_ms || 0) - (b.joined_ms || 0));
    const patch = {
      __entity: ENTITY,
      __updated: Date.now(),
      players: { [pid]: { left: true } },
    };
    if (room.host_pid === pid) {
      // 방장 위임 — 가장 먼저 들어온 남은 참가자에게. (남은 사람이 없으면 아래에서 방을 지운다)
      patch.host_pid = others[0]?.pid || '';
    }
    await setDoc(roomRef(db, normalized), patch, { merge: true });
    await dropIfEmpty(db, normalized, { ...room, players: (room.players || []).map((p) => (p.pid === pid ? { ...p, left: true } : p)) });
  } catch (e) {
    /* 이미 지워진 방이면 그대로 둔다 */
  }
}

/** 방 닫기 (방장) */
export async function closeEscapeRoom(code) {
  const { db, uid } = await ensureSignedIn();
  if (!uid) throw Object.assign(new Error('auth_required'), { code: 'auth_required' });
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
