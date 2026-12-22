/**
 * battleRoom.js — 영고 실시간 대결방(방 코드) 저장소 · 16:9 중계화면용
 *
 * 2026-12-17 성헌님 요청([#37941]) — 플레이온(younggo-academy)에서 검증한 수업 대결방·멀티 핸드폰
 * 중계화면을 영고에 그대로 탑재. 이 파일은 그 저장소 계층을 영고 방식으로 옮긴 것이다.
 *
 *  · 방 하나 = Firestore 문서 1건 `records/BattleRoom:{방코드}`.
 *    (영고 전용 Firebase speak-young-go-live 의 `records` 컬렉션 — 방탈출·예약전화와 같은 규칙.
 *     `__entity` 문자열이 있으면 익명 로그인 사용자도 읽기/쓰기/삭제가 허용된다. 2026-12-17 REST 실측.)
 *  · 참가자는 **pid 를 키로 하는 map**(players.p1234 = {…})으로 저장한다.
 *    → 학생 기기는 자기 칸만 merge 로 쓴다. 40명이 동시에 답해도 서로 덮어쓰지 않는다.
 *  · 문제·정답은 방 문서 안에 들어간다(학생 기기는 문제은행을 따로 읽지 않는다 — 읽기 절약).
 *  · 폴링 1.2초 = 읽기 1건. 30명 한 판(6분) ≈ 읽기 9,000건 · 쓰기 350건.
 *  · 3시간 지난 방은 새 방을 만들 때 조용히 정리한다.
 *
 * 중계화면 미니 핸드폰이 학생의 지금 상태를 그대로 비추도록, 답을 낼 때
 * q_index(지금 푼 문제 번호) · last_choice(터치한 보기) · last_correct(정답 여부)를 한 번의 쓰기로 남긴다.
 */
import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, setDoc, where } from 'firebase/firestore';
import { ensureSignedIn } from '@/lib/younggoFirebase.js';

export const BATTLE_RECORDS = 'records';
export const BATTLE_ENTITY = 'BattleRoom';
export const BATTLE_CODE_LENGTH = 6;
export const BATTLE_MAX_PLAYERS = 40;
export const BATTLE_POLL_MS = 1200;
export const BATTLE_SCORE_PER_ANSWER = 100;
const BATTLE_TTL_MS = 3 * 60 * 60 * 1000;

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // O/0, I/1 처럼 헷갈리는 글자 제외
const PID_KEY = 'younggo_battle_pid';

function makePid() {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** 이 브라우저(기기)의 참가자 id — 학생 이름은 매번 다시 넣을 수 있다 */
export function getBattlePid() {
  try {
    const saved = localStorage.getItem(PID_KEY);
    if (saved) return saved;
    const pid = makePid();
    localStorage.setItem(PID_KEY, pid);
    return pid;
  } catch (e) {
    return makePid();
  }
}

export function makeBattleCode() {
  let out = '';
  for (let i = 0; i < BATTLE_CODE_LENGTH; i += 1) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

export function normalizeBattleCode(input) {
  return String(input || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, BATTLE_CODE_LENGTH);
}

function roomRef(db, code) {
  return doc(db, BATTLE_RECORDS, `${BATTLE_ENTITY}:${code}`);
}

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizePlayer(raw, pid) {
  const src = raw || {};
  const lastCorrect = src.last_correct === true ? true : src.last_correct === false ? false : null;
  return {
    pid: String(src.pid || pid || ''),
    name: String(src.name || '학생').slice(0, 16),
    score: Math.max(0, num(src.score)),
    correct: Math.max(0, num(src.correct)),
    wrong: Math.max(0, num(src.wrong)),
    index: Math.max(0, num(src.index)),
    q_index: num(src.q_index, -1),
    last_choice: typeof src.last_choice === 'string' ? src.last_choice : '',
    last_correct: lastCorrect,
    finished_ms: num(src.finished_ms),
    joined_ms: num(src.joined_ms),
    left: !!src.left,
  };
}

/**
 * 방 상태를 하나의 표준값(waiting · playing · finished)으로 맞춘다.
 *  · 저장된 값의 대소문자/공백/하이픈이나 옛·다른 이름(lobby, in_progress, ended …)이 와도
 *    화면이 '이미 시작한 방'으로 잘못 막지 않게 한다.
 *  · 뮤즈 FAIL(2026-12-22): 대기 중인 방인데 학생 링크가 '이미 시작'으로 막히고
 *    중계화면이 '문제 1/5 진행 중'으로 보이던 문제의 예방 — 상태가 비어 있거나 모르는 값이면
 *    실제 시작 기록(started_ms/ended_ms)으로 판단하고, 기록도 없으면 '대기(waiting)'로 본다.
 */
export function normalizeBattleStatus(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const s = String(src.status ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (s === 'playing' || s === 'in_progress' || s === 'started' || s === 'live' || s === 'ongoing' || s === 'running' || s === 'active') return 'playing';
  if (s === 'finished' || s === 'ended' || s === 'closed' || s === 'done' || s === 'complete' || s === 'completed') return 'finished';
  if (s === 'waiting' || s === 'lobby' || s === 'ready' || s === 'created' || s === 'open' || s === 'idle') return 'waiting';
  if (num(src.ended_ms) > 0) return 'finished';
  if (num(src.started_ms) > 0) return 'playing';
  return 'waiting';
}

/** 대기 중인 방에 학생이 새로 들어갈 수 있는가 — 실제로 진행 중이거나 끝난 방만 막는다 */
export function isBattleRoomJoinable(room) {
  const status = normalizeBattleStatus(room);
  return status === 'waiting';
}

function normalizeRoom(raw) {
  if (!raw) return null;
  const playersMap = raw.players && typeof raw.players === 'object' && !Array.isArray(raw.players) ? raw.players : {};
  const players = Object.entries(playersMap).map(([pid, p]) => normalizePlayer(p, pid));
  return {
    ...raw,
    status: normalizeBattleStatus(raw),
    code: String(raw.code || '').toUpperCase(),
    questions: Array.isArray(raw.questions) ? raw.questions : [],
    players,
    question_count: num(raw.question_count, Array.isArray(raw.questions) ? raw.questions.length : 0),
    score_per_answer: num(raw.score_per_answer, BATTLE_SCORE_PER_ANSWER),
    created_ms: num(raw.created_ms),
    started_ms: num(raw.started_ms),
    ended_ms: num(raw.ended_ms),
  };
}

/** 이 사이트의 공개 주소 기준 링크 — GitHub Pages 하위 경로(/speak-young-go/)에서도 맞는다 */
function siteBase() {
  try {
    return `${window.location.origin}${window.location.pathname}`;
  } catch (e) {
    return '';
  }
}

export function battleJoinUrl(code) {
  return `${siteBase()}#/battle/j/${normalizeBattleCode(code)}`;
}

export function battleStageUrl(code) {
  return `${siteBase()}#/battle/s/${normalizeBattleCode(code)}`;
}

export async function isBattleRealtimeAvailable() {
  try {
    const { db, uid } = await ensureSignedIn();
    if (!uid) return false;
    return !!db;
  } catch (e) {
    return false;
  }
}

async function readRaw(db, code) {
  const snap = await getDoc(roomRef(db, code));
  return snap.exists() ? { ...snap.data(), __id: snap.id } : null;
}

/** 오래된 방 정리 — 새 방을 만들 때 3시간 지난 방을 최대 5건 지운다(읽기 1회) */
async function purgeStale(db) {
  try {
    const snap = await getDocs(query(collection(db, BATTLE_RECORDS), where('__entity', '==', BATTLE_ENTITY), limit(25)));
    let removed = 0;
    for (const d of snap.docs) {
      const created = num((d.data() || {}).created_ms);
      if (created && Date.now() - created > BATTLE_TTL_MS && removed < 5) {
        await deleteDoc(d.ref).catch(() => undefined);
        removed += 1;
      }
    }
    return removed;
  } catch (e) {
    return 0;
  }
}

/**
 * 방 만들기 — 선생님(원장·강사)이 영고 문제은행에서 고른 문제로 방을 연다.
 * @param {object} opts
 * @param {string} opts.level       난이도 id (elem·mid·high)
 * @param {string} opts.levelLabel  화면에 보일 난이도 이름 (예: 초등)
 * @param {string} opts.unitTitle   방 제목 (예: 초등 필수 단어 20선)
 * @param {Array}  opts.questions   문제 배열 { id, q, options[4], answer, why }
 * @param {string} opts.hostName    방장(선생님) 이름
 */
export async function createBattleRoom({ level, levelLabel, unitTitle, questions, hostName } = {}) {
  const list = Array.isArray(questions) ? questions : [];
  if (list.length < 3) throw new Error('문제가 3개 이상 있어야 방을 열 수 있습니다.');
  const { db, uid } = await ensureSignedIn();
  if (!uid) throw Object.assign(new Error('auth_required'), { code: 'auth_required' });

  purgeStale(db);

  const pid = getBattlePid();
  const now = Date.now();
  const payload = {
    __entity: BATTLE_ENTITY,
    level: String(level || 'elem'),
    level_label: String(levelLabel || ''),
    unit_title: String(unitTitle || '영고 실시간 대결'),
    question_count: list.length,
    questions: list,
    status: 'waiting',
    host_pid: pid,
    host_name: String(hostName || '선생님').slice(0, 16),
    score_per_answer: BATTLE_SCORE_PER_ANSWER,
    created_ms: now,
    __updated: now,
    started_ms: 0,
    ended_ms: 0,
    players: {},
  };

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = makeBattleCode();
    const exists = await readRaw(db, code).catch(() => null);
    if (exists && num(exists.created_ms) && Date.now() - num(exists.created_ms) < BATTLE_TTL_MS) continue;
    if (exists) await deleteDoc(roomRef(db, code)).catch(() => undefined);
    await setDoc(roomRef(db, code), { ...payload, code, created_ms: Date.now() });
    return normalizeRoom({ ...payload, code });
  }
  throw new Error('방 코드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
}

export async function getBattleRoom(code) {
  const clean = normalizeBattleCode(code);
  if (!clean) return null;
  const { db, uid } = await ensureSignedIn();
  if (!uid) throw Object.assign(new Error('auth_required'), { code: 'auth_required' });
  return normalizeRoom(await readRaw(db, clean));
}

/**
 * 학생 입장 — 이름만 넣고 들어온다.
 *  · 같은 기기(pid)로 다시 들어오면 중복 추가하지 않고 그 자리를 되살린다(새로고침 대비).
 *  · 이미 시작한 방에는 새 학생을 받지 않는다(수업 중 낯선 입장 방지).
 */
export async function joinBattleRoom(code, { name } = {}) {
  const clean = normalizeBattleCode(code);
  const { db, uid } = await ensureSignedIn();
  if (!uid) return { error: 'auth_required' };
  const pid = getBattlePid();
  const playerName = String(name || '').trim().slice(0, 16) || '학생';
  const raw = await readRaw(db, clean);
  if (!raw) return { error: 'not_found' };
  const room = normalizeRoom(raw);
  const mine = room.players.find((p) => p.pid === pid);
  if (mine) {
    await setDoc(roomRef(db, clean), {
      __entity: BATTLE_ENTITY,
      __updated: Date.now(),
      players: { [pid]: { ...mine, name: playerName, left: false } },
    }, { merge: true });
    return { room: normalizeRoom(await readRaw(db, clean)), rejoined: true };
  }
  if (room.status === 'playing' || room.status === 'finished') return { error: 'already_started' };
  if (room.players.filter((p) => !p.left).length >= BATTLE_MAX_PLAYERS) return { error: 'full' };
  const entry = {
    pid,
    name: playerName,
    score: 0,
    correct: 0,
    wrong: 0,
    index: 0,
    q_index: -1,
    last_choice: '',
    last_correct: null,
    finished_ms: 0,
    joined_ms: Date.now(),
    left: false,
  };
  await setDoc(roomRef(db, clean), {
    __entity: BATTLE_ENTITY,
    __updated: Date.now(),
    players: { [pid]: entry },
  }, { merge: true });
  return { room: normalizeRoom(await readRaw(db, clean)), rejoined: false };
}

export async function startBattle(code) {
  const clean = normalizeBattleCode(code);
  const { db, uid } = await ensureSignedIn();
  if (!uid) return { error: 'auth_required' };
  const raw = await readRaw(db, clean);
  if (!raw) return { error: 'not_found' };
  const room = normalizeRoom(raw);
  // 뮤즈 FAIL(2026-12-22): 학생 0명인데 시작되면 학생 링크는 '이미 시작'으로 막히고
  // 중계화면은 '문제 1/5 진행 중 · 참가자 0'으로 보인다 → 학생이 0명이면 시작하지 않는다.
  if (room.status === 'waiting' && room.players.filter((p) => !p.left).length === 0) {
    return { error: 'no_players', room };
  }
  await setDoc(roomRef(db, clean), {
    __entity: BATTLE_ENTITY,
    __updated: Date.now(),
    status: 'playing',
    started_ms: Date.now(),
  }, { merge: true });
  return { ok: true };
}

/**
 * 문제 하나 제출 — 맞았는지·지금 몇 번째인지·점수를 한 번의 쓰기로 남긴다.
 *  index 는 "다음에 풀 문제 번호"다(진행도 바 = index / question_count).
 */
export async function submitBattleAnswer(code, pid, { qIndex, correct, score, choice = '', lastCorrect = null } = {}) {
  const clean = normalizeBattleCode(code);
  const { db, uid } = await ensureSignedIn();
  if (!uid) return false;
  const picked = String(choice || '').slice(0, 160);
  const q = Math.max(0, num(qIndex));
  try {
    await setDoc(roomRef(db, clean), {
      __entity: BATTLE_ENTITY,
      __updated: Date.now(),
      players: {
        [pid]: {
          index: q + 1,
          correct: Math.max(0, num(correct)),
          score: Math.max(0, num(score)),
          q_index: q,
          last_choice: picked,
          last_correct: picked ? lastCorrect === true : null,
          last_ms: Date.now(),
        },
      },
    }, { merge: true });
    return true;
  } catch (e) {
    return false;
  }
}

/** 완주 — 끝낸 시각을 남긴다(동점이면 먼저 끝낸 사람이 위) */
export async function finishBattlePlayer(code, pid) {
  const clean = normalizeBattleCode(code);
  const { db, uid } = await ensureSignedIn();
  if (!uid) return false;
  try {
    await setDoc(roomRef(db, clean), {
      __entity: BATTLE_ENTITY,
      __updated: Date.now(),
      players: { [pid]: { finished_ms: Date.now() } },
    }, { merge: true });
    return true;
  } catch (e) {
    return false;
  }
}

/** 방장이 [게임 끝내기] — 우승 화면(CHAMPION)으로 넘긴다 */
export async function endBattle(code) {
  const clean = normalizeBattleCode(code);
  const { db, uid } = await ensureSignedIn();
  if (!uid) return { error: 'auth_required' };
  await setDoc(roomRef(db, clean), {
    __entity: BATTLE_ENTITY,
    __updated: Date.now(),
    status: 'finished',
    ended_ms: Date.now(),
  }, { merge: true });
  return { ok: true };
}

/** 방 닫기 — 문서를 지운다(중계화면·학생 화면은 '방을 찾을 수 없습니다'로 바뀐다) */
export async function closeBattle(code) {
  const clean = normalizeBattleCode(code);
  const { db, uid } = await ensureSignedIn();
  if (!uid) return false;
  try {
    await deleteDoc(roomRef(db, clean));
    return true;
  } catch (e) {
    return false;
  }
}

/* ─────────────────────────── 순위 계산 (순수 함수) ─────────────────────────── */

/** 점수 높은 순 → 먼저 끝낸 순 → 먼저 들어온 순 */
export function rankBattlePlayers(players) {
  return [...(players || [])]
    .filter((p) => !p.left)
    .sort(
      (a, b) =>
        (Number(b.score) || 0) - (Number(a.score) || 0)
        || (Number(a.finished_ms) || Number.MAX_SAFE_INTEGER) - (Number(b.finished_ms) || Number.MAX_SAFE_INTEGER)
        || (Number(a.joined_ms) || 0) - (Number(b.joined_ms) || 0),
    )
    .map((p, i) => ({ ...p, rank: i + 1 }));
}

/** 지금 흐르는 문제 번호(가장 멀리 간 학생 기준) — 0-based */
export function battleCurrentIndex(room) {
  const players = (room?.players || []).filter((p) => !p.left);
  const active = players.filter((p) => !p.finished_ms);
  const pool = active.length ? active : players;
  const maxIndex = pool.reduce((m, p) => Math.max(m, Number(p.index) || 0), 0);
  return Math.min(Math.max(0, maxIndex), Math.max(0, (room?.questions || []).length - 1));
}

/** 모두 완주했는가 — 방장 화면이 자동으로 [게임 끝내기]를 부를 수 있게 */
export function allBattlePlayersFinished(room) {
  const players = (room?.players || []).filter((p) => !p.left);
  if (!players.length) return false;
  return players.every((p) => !!p.finished_ms);
}
