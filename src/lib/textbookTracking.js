/**
 * textbookTracking.js — 교재 공부 이력(읽은 쪽 · 완료율 · 공부 시간) 자동 기록
 *
 * 대상: 웹교재실 플립북(내장 교재), Heyzine 전체 교재, 듣기교재 학습 화면, 교재 듣기 플레이어
 *
 * 저장 위치
 *   · StudyRecord 엔티티 — 한 학생 × 한 교재당 1건(누적). localDb 를 거쳐
 *     영고 전용 Firestore(speak-young-go-live) records 컬렉션에 기록된다.
 *   · localStorage 미러(`younggo_study_mirror`) — 서버에 못 올렸을 때(오프라인·규칙 거절)
 *     이 브라우저에서라도 기록이 남도록 같은 내용을 남긴다. 읽을 때 서버 기록과 합친다.
 *
 * 시간 계산
 *   · 화면이 열려 있는 동안의 실제 경과 시간만 센다(pause·탭 숨김 제외).
 *   · 20초마다, 쪽을 넘길 때, 화면을 닫을 때 저장한다.
 */
import { base44 } from '@/api/base44Client';

export const STUDY_ENTITY = 'StudyRecord';
const MIRROR_KEY = 'younggo_study_mirror';
const CHECKPOINT_MS = 20000;

export const CONTENT_TYPES = {
  webzine: 'webzine',
  listening: 'listening_textbook',
  webzineListening: 'webzine_listening',
};

export function studyRecordKey(contentType, contentId) {
  return `${contentType}:${contentId}`;
}

/* ---------------- localStorage 미러 ---------------- */

function readMirror() {
  try {
    const raw = localStorage.getItem(MIRROR_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
}

function writeMirror(map) {
  try {
    localStorage.setItem(MIRROR_KEY, JSON.stringify(map));
  } catch (e) {
    /* 용량 초과 등은 기록을 막지 않는다 */
  }
}

function mirrorUpsert(record) {
  if (!record?.user_id || !record?.record_key) return;
  const map = readMirror();
  const key = `${record.user_id}|${record.record_key}`;
  const prev = map[key] || {};
  map[key] = {
    ...prev,
    ...record,
    pages_read: record.pages_read || prev.pages_read || [],
    studied_seconds: Math.max(Number(record.studied_seconds) || 0, Number(prev.studied_seconds) || 0),
  };
  writeMirror(map);
}

/* ---------------- 저장 ---------------- */

function uniqueSorted(list) {
  return Array.from(new Set((list || []).map(Number).filter((n) => Number.isFinite(n) && n > 0))).sort(
    (a, b) => a - b
  );
}

/**
 * 교재 공부 기록을 누적 저장한다.
 * @param {object} p
 * @param {string} p.userId
 * @param {string} p.userName
 * @param {string} p.contentType   'webzine' | 'listening_textbook' | 'webzine_listening'
 * @param {string} p.contentId
 * @param {string} p.title
 * @param {string} [p.level]
 * @param {number} [p.totalPages]
 * @param {number[]} [p.pages]      이번에 읽은 쪽 번호
 * @param {number} [p.lastPage]
 * @param {number} [p.secondsDelta] 이번에 늘어난 공부 시간(초)
 * @param {boolean} [p.completed]
 * @param {boolean} [p.countSession] 새 학습 세션으로 셀지
 */
export async function saveStudyProgress({
  userId,
  userName = '',
  contentType,
  contentId,
  title = '',
  level = '',
  totalPages = 0,
  pages = [],
  lastPage = 0,
  secondsDelta = 0,
  completed = false,
  countSession = false,
} = {}) {
  if (!userId || !contentType || !contentId) return null;
  const key = studyRecordKey(contentType, contentId);
  const now = new Date().toISOString();

  let existing = null;
  try {
    const rows = await base44.entities[STUDY_ENTITY].filter({ user_id: userId, record_key: key });
    existing = rows[0] || null;
  } catch (e) {
    existing = null;
  }

  const pagesRead = uniqueSorted([...(existing?.pages_read || []), ...pages]);
  const total = Number(totalPages) || Number(existing?.total_pages) || 0;
  const progress = total > 0 ? Math.min(100, Math.round((pagesRead.length / total) * 100)) : Number(existing?.progress_percent) || 0;
  const done = completed || (total > 0 && pagesRead.length >= total);

  const payload = {
    user_id: userId,
    user_name: userName || existing?.user_name || '',
    record_key: key,
    content_type: contentType,
    content_id: contentId,
    title: title || existing?.title || '',
    level: level || existing?.level || '',
    total_pages: total,
    pages_read: pagesRead,
    last_page: Number(lastPage) || Number(existing?.last_page) || pagesRead[pagesRead.length - 1] || 0,
    progress_percent: done ? 100 : progress,
    completed: !!(done || existing?.completed),
    studied_seconds: (Number(existing?.studied_seconds) || 0) + Math.max(0, Math.round(secondsDelta)),
    session_count: (Number(existing?.session_count) || 0) + (countSession ? 1 : 0),
    first_studied_at: existing?.first_studied_at || now,
    last_studied_at: now,
  };

  let saved = null;
  try {
    saved = existing
      ? await base44.entities[STUDY_ENTITY].update(existing.id, payload)
      : await base44.entities[STUDY_ENTITY].create({ ...payload, created_date: now });
  } catch (e) {
    saved = { ...payload, id: `local_${key}` };
  }
  mirrorUpsert({ ...payload, id: saved?.id || `local_${key}` });
  return saved;
}

/* ---------------- 읽기 ---------------- */

export async function loadStudyRecords({ userId } = {}) {
  let serverRows = [];
  try {
    serverRows = userId
      ? await base44.entities[STUDY_ENTITY].filter({ user_id: userId }, '-last_studied_at', 500)
      : await base44.entities[STUDY_ENTITY].list('-last_studied_at', 1000);
  } catch (e) {
    serverRows = [];
  }

  // 미러와 합친다(서버에 아직 못 올라간 기록)
  const merged = new Map();
  for (const row of serverRows) {
    if (!row?.record_key) continue;
    merged.set(`${row.user_id}|${row.record_key}`, row);
  }
  const mirror = readMirror();
  for (const [key, row] of Object.entries(mirror)) {
    if (userId && row.user_id !== userId) continue;
    const prev = merged.get(key);
    if (!prev) {
      merged.set(key, row);
      continue;
    }
    merged.set(key, {
      ...prev,
      pages_read: uniqueSorted([...(prev.pages_read || []), ...(row.pages_read || [])]),
      studied_seconds: Math.max(Number(prev.studied_seconds) || 0, Number(row.studied_seconds) || 0),
      progress_percent: Math.max(Number(prev.progress_percent) || 0, Number(row.progress_percent) || 0),
      last_page: Math.max(Number(prev.last_page) || 0, Number(row.last_page) || 0),
      completed: !!(prev.completed || row.completed),
      last_studied_at: String(prev.last_studied_at || '') > String(row.last_studied_at || '') ? prev.last_studied_at : row.last_studied_at,
    });
  }
  return Array.from(merged.values());
}

/** 학생별·교재별 요약 */
export function summarizeStudyRecords(records = [], { learners = [] } = {}) {
  const nameOf = new Map(
    learners.filter((l) => l?.user_id).map((l) => [l.user_id, l.display_name || l.full_name || l.user_id])
  );

  const byStudent = new Map();
  const byBook = new Map();
  let totalSeconds = 0;
  let totalPages = 0;
  let completedBooks = 0;

  for (const row of records) {
    const seconds = Number(row.studied_seconds) || 0;
    const pages = Array.isArray(row.pages_read) ? row.pages_read.length : 0;
    totalSeconds += seconds;
    totalPages += pages;
    if (row.completed) completedBooks += 1;

    if (!byStudent.has(row.user_id)) {
      byStudent.set(row.user_id, {
        userId: row.user_id,
        name: nameOf.get(row.user_id) || row.user_name || row.user_id,
        books: [],
        seconds: 0,
        pages: 0,
        completed: 0,
        last: '',
      });
    }
    const s = byStudent.get(row.user_id);
    s.books.push(row);
    s.seconds += seconds;
    s.pages += pages;
    if (row.completed) s.completed += 1;
    if (!s.last || String(row.last_studied_at) > s.last) s.last = row.last_studied_at || '';

    const bookKey = row.record_key || studyRecordKey(row.content_type, row.content_id);
    if (!byBook.has(bookKey)) {
      byBook.set(bookKey, {
        key: bookKey,
        title: row.title || row.content_id,
        contentType: row.content_type,
        totalPages: Number(row.total_pages) || 0,
        readers: new Set(),
        seconds: 0,
        pagesRead: 0,
        completed: 0,
        last: '',
      });
    }
    const b = byBook.get(bookKey);
    b.readers.add(row.user_id);
    b.seconds += seconds;
    b.pagesRead = Math.max(b.pagesRead, pages);
    b.totalPages = Math.max(b.totalPages, Number(row.total_pages) || 0);
    if (row.completed) b.completed += 1;
    if (!b.last || String(row.last_studied_at) > b.last) b.last = row.last_studied_at || '';
  }

  return {
    totalSeconds,
    totalPages,
    completedBooks,
    students: Array.from(byStudent.values()).sort((a, b) => b.seconds - a.seconds),
    books: Array.from(byBook.values()).sort((a, b) => b.readers.size - a.readers.size),
    studentCount: byStudent.size,
    bookCount: byBook.size,
  };
}

/* ---------------- 실시간 추적기 ---------------- */

/**
 * 교재 화면이 열려 있는 동안의 읽기 기록을 모아 저장한다.
 *
 *   const tracker = createTextbookTracker({ userId, contentType:'webzine', contentId, title, totalPages });
 *   tracker.page(3);       // 쪽을 읽음
 *   tracker.pause();       // 잠시 멈춤(탭 숨김 등)
 *   tracker.resume();
 *   tracker.finish();      // 화면 닫을 때 — 남은 시간 저장
 */
export function createTextbookTracker(config = {}) {
  const { userId, userName = '', contentType, contentId, title = '', level = '', totalPages = 0 } = config;
  const pages = new Set();
  let total = Number(totalPages) || 0;
  let segmentStart = Date.now();
  let accumulatedMs = 0;
  let running = true;
  let sentSeconds = 0;
  let sentPages = 0;
  let sessionCounted = false;
  let timer = null;
  let finished = false;

  const elapsedMs = () => accumulatedMs + (running ? Date.now() - segmentStart : 0);

  const flush = async ({ force = false, completed = false } = {}) => {
    if (finished && !force) return null;
    if (!userId || !contentId) return null;
    const seconds = Math.round(elapsedMs() / 1000);
    const delta = seconds - sentSeconds;
    const pageList = Array.from(pages);
    const newPages = pageList.length - sentPages;
    if (delta < 1 && newPages <= 0 && !completed) return null;

    const countSession = !sessionCounted;
    sentSeconds = seconds;
    sentPages = pageList.length;
    sessionCounted = true;
    return saveStudyProgress({
      userId,
      userName,
      contentType,
      contentId,
      title,
      level,
      totalPages: total,
      pages: pageList,
      lastPage: pageList[pageList.length - 1] || 0,
      secondsDelta: Math.max(0, delta),
      completed,
      countSession,
    });
  };

  const ensureTimer = () => {
    if (timer) return;
    timer = setInterval(() => {
      flush();
    }, CHECKPOINT_MS);
  };

  return {
    openPage(pageNumber) {
      const n = Number(pageNumber);
      if (Number.isFinite(n) && n > 0) pages.add(n);
      ensureTimer();
      flush();
    },
    setTotalPages(n) {
      const value = Number(n);
      if (Number.isFinite(value) && value > 0) total = value;
    },
    pageCount() {
      return pages.size;
    },
    pause() {
      if (!running) return;
      running = false;
      accumulatedMs += Date.now() - segmentStart;
      segmentStart = 0;
      flush();
    },
    resume() {
      if (running || finished) return;
      running = true;
      segmentStart = Date.now();
    },
    complete() {
      return flush({ force: true, completed: true });
    },
    finish() {
      if (finished) return Promise.resolve(null);
      if (running) {
        running = false;
        accumulatedMs += Date.now() - segmentStart;
        segmentStart = 0;
      }
      finished = true;
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      return flush({ force: true });
    },
  };
}
