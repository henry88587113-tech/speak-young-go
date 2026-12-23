/**
 * localDb.js — Base44 엔티티 저장소의 로컬 구현 (GitHub Pages 정적 배포용)
 *
 * Base44 SDK의 Entity API 표면(list / filter / get / create / bulkCreate / update /
 * delete / deleteMany / count)을 같은 시그니처로 제공한다.
 *
 *   list(sort?, limit?)            예) list('-created_date', 500)
 *   filter(query, sort?, limit?)   예) filter({ user_id, played_at: { $gte } })
 *   filter(query, { sort, limit, fields })
 *   get(id)                        없으면 throw (Base44 404와 같은 동작)
 *
 * 데이터는 브라우저 localStorage 에 저장되어 새로고침 후에도 유지된다.
 * 서버가 없으므로 모든 사용자는 이 브라우저의 데이터 한 벌을 함께 쓴다.
 */
import { buildSeed } from './seedData.js';
import { cloudUpsert, cloudDelete } from './cloudSync.js';

const SEED_VERSION = 5;
export const DB_STORAGE_KEY = `younggo_local_db_v${SEED_VERSION}`;

export const ENTITY_NAMES = [
  'User',
  'AIContentDraft',
  'AIContentDraftBackup',
  'Attendance',
  'BuddyStudentLink',
  'BugReport',
  'Diary',
  'EscapeRecord',
  'GameAnswer',
  'GameContent',
  'GameReview',
  'GameRoom',
  'GameScore',
  'GameSession',
  'Homework',
  'HomeworkCompletion',
  'InstructorFeedback',
  'InstructorProfile',
  'LearningResult',
  'LevelAssessment',
  'LevelAssessmentAnswer',
  'ListenRepeatLearningSession',
  'ListenRepeatProgress',
  'ListeningTextbook',
  'Media',
  'MediaComment',
  'MediaLike',
  'News',
  'Notice',
  'Notification',
  'NotificationBatch',
  'NotificationRead',
  'ParentChildLink',
  'ParentStudentLink',
  'PromoVideo',
  'QuestionIssueReport',
  'ScheduledNotification',
  'ServiceActivity',
  'StudyRecord',
  'SupportInquiry',
  'UserProfile',
  'Webzine',
  'WebzineGrant',
  'WebzineLike',
  'WebzineListening',
  'WebzineListeningProgress',
  'WebzineListeningSession',
  'WebzineProgress',
  'WebzineView',
];

let cache = null;
let saveTimer = null;
const listeners = new Set();
// 서버에서 마지막으로 받은 스냅숏(엔티티별) — 시드 판번호 비교에 쓴다
let lastServerGroups = null;

export function setServerSnapshot(grouped) {
  lastServerGroups = grouped || null;
}

export function getServerRows(entity) {
  const rows = lastServerGroups?.[entity];
  return Array.isArray(rows) ? rows : [];
}


function nowIso() {
  return new Date().toISOString();
}

export { nowIso };

export function genId(prefix = '') {
  let out = '';
  const hex = '0123456789abcdef';
  for (let i = 0; i < 24; i += 1) out += hex[Math.floor(Math.random() * 16)];
  return prefix ? `${prefix}_${out}` : out;
}

function emptyDb() {
  const db = {};
  for (const name of ENTITY_NAMES) db[name] = [];
  return db;
}

function normalizeDb(raw) {
  const db = emptyDb();
  if (!raw || typeof raw !== 'object') return db;
  for (const name of ENTITY_NAMES) db[name] = Array.isArray(raw[name]) ? raw[name] : [];
  return db;
}

export function getDb() {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      cache = normalizeDb(JSON.parse(raw));
      return cache;
    }
  } catch (e) {
    /* 저장소를 읽지 못하면 새 시드로 시작한다 */
  }
  cache = normalizeDb(buildSeed());
  persistNow();
  return cache;
}

function persistNow() {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(cache));
  } catch (e) {
    /* 용량 초과 등은 동작에 치명적이지 않으므로 무시 */
  }
}

function schedulePersist() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    persistNow();
  }, 100);
}

export function resetDb() {
  cache = normalizeDb(buildSeed());
  persistNow();
  emit();
  return cache;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of Array.from(listeners)) {
    try {
      fn();
    } catch (e) {
      /* noop */
    }
  }
}

/* ---------------- 정렬 ---------------- */

function parseSort(sort) {
  if (!sort) return null;
  if (typeof sort === 'object' && sort.field) {
    return { field: sort.field, dir: sort.dir === 'desc' || sort.dir === -1 ? -1 : 1 };
  }
  const str = String(sort).trim();
  if (!str) return null;
  if (str.startsWith('-')) return { field: str.slice(1), dir: -1 };
  return { field: str.replace(/^\+/, ''), dir: 1 };
}

function valueOf(row, field) {
  if (!field) return undefined;
  if (field.includes('.')) {
    return field.split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), row);
  }
  return row[field];
}

function sortRows(rows, sort) {
  const s = parseSort(sort);
  if (!s) return rows;
  const sorted = rows.slice();
  sorted.sort((a, b) => {
    const av = valueOf(a, s.field);
    const bv = valueOf(b, s.field);
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * s.dir;
    const as = String(av);
    const bs = String(bv);
    if (as < bs) return -1 * s.dir;
    if (as > bs) return 1 * s.dir;
    return 0;
  });
  return sorted;
}

/* ---------------- 질의 ---------------- */

function compareValue(actual, op, expected) {
  switch (op) {
    case '$eq':
      return Array.isArray(actual) ? actual.includes(expected) : actual === expected;
    case '$ne':
      return Array.isArray(actual) ? !actual.includes(expected) : actual !== expected;
    case '$gt':
      return actual > expected;
    case '$gte':
      return actual >= expected;
    case '$lt':
      return actual < expected;
    case '$lte':
      return actual <= expected;
    case '$in':
      return Array.isArray(expected) ? expected.includes(actual) : false;
    case '$nin':
      return Array.isArray(expected) ? !expected.includes(actual) : true;
    case '$exists':
      return expected ? actual !== undefined && actual !== null : actual === undefined || actual === null;
    case '$regex':
      try {
        return new RegExp(expected).test(String(actual ?? ''));
      } catch (e) {
        return false;
      }
    case '$contains':
      if (Array.isArray(actual)) return actual.includes(expected);
      return String(actual ?? '').includes(String(expected));
    default:
      return true;
  }
}

function matches(row, query) {
  if (!query || typeof query !== 'object') return true;
  for (const key of Object.keys(query)) {
    if (key === '$or' && Array.isArray(query.$or)) {
      if (!query.$or.some((q) => matches(row, q))) return false;
      continue;
    }
    if (key === '$and' && Array.isArray(query.$and)) {
      if (!query.$and.every((q) => matches(row, q))) continue;
      continue;
    }
    const expected = query[key];
    const actual = valueOf(row, key);
    if (expected && typeof expected === 'object' && !Array.isArray(expected) && !(expected instanceof Date)) {
      for (const op of Object.keys(expected)) {
        if (!op.startsWith('$')) continue;
        if (!compareValue(actual, op, expected[op])) return false;
      }
    } else if (Array.isArray(expected)) {
      if (!Array.isArray(actual) || !actual.some((v) => expected.includes(v))) return false;
    } else if (actual === undefined || actual === null) {
      // Base44 는 없는 필드를 조건으로 걸면 결과가 없다.
      if (expected !== null && expected !== undefined) return false;
    } else if (String(actual) !== String(expected) && actual !== expected) {
      return false;
    }
  }
  return true;
}

function shape(row, fields) {
  if (!Array.isArray(fields) || fields.length === 0) return row;
  const out = { id: row.id };
  for (const f of fields) out[f] = row[f];
  return out;
}

function readOptions(sortOrOpts, limitArg) {
  if (sortOrOpts && typeof sortOrOpts === 'object' && !Array.isArray(sortOrOpts)) {
    return {
      paged: true,
      sort: sortOrOpts.sort,
      limit: sortOrOpts.limit,
      fields: sortOrOpts.fields,
      distinct: sortOrOpts.distinct,
      cursor: sortOrOpts.cursor,
    };
  }
  return { paged: false, sort: sortOrOpts, limit: limitArg, fields: null };
}

/**
 * Base44 SDK 는 옵션 객체로 호출하면 { items, next_cursor, has_more } 를 돌려준다.
 * (distinct 옵션이면 items 가 중복 없는 값 목록)
 */
function packResult(rows, opts) {
  if (!opts.paged) return rows;
  let out = rows;
  if (opts.distinct) {
    const seen = new Set();
    out = [];
    for (const r of rows) {
      const v = valueOf(r, opts.distinct);
      if (v === undefined || v === null || seen.has(v)) continue;
      seen.add(v);
      out.push(v);
    }
  }
  const offset = Number(opts.cursor) || 0;
  const limit = typeof opts.limit === 'number' && opts.limit > 0 ? opts.limit : 500;
  const page = out.slice(offset, offset + limit);
  const hasMore = out.length > offset + limit;
  if (opts.distinct) {
    return { items: page, next_cursor: hasMore ? String(offset + limit) : null, has_more: hasMore };
  }
  return {
    items: page.map((r) => shape(r, opts.fields)),
    next_cursor: hasMore ? String(offset + limit) : null,
    has_more: hasMore,
  };
}

/* ---------------- Entity API ---------------- */

function cleanWrite(data) {
  const out = { ...(data || {}) };
  delete out.id;
  delete out.created_date;
  delete out.updated_date;
  delete out.created_by;
  delete out.updated_by;
  delete out.__proto__;
  return out;
}

export function createEntityApi(name, getActor) {
  const collection = () => {
    const db = getDb();
    if (!db[name]) db[name] = [];
    return db[name];
  };

  const actorId = () => {
    const actor = typeof getActor === 'function' ? getActor() : getActor;
    return actor?.id || 'anonymous';
  };

  return {
    async list(sortOrOpts, limitArg) {
      const opts = readOptions(sortOrOpts, limitArg);
      let rows = sortRows(collection(), opts.sort);
      if (typeof opts.limit === 'number' && opts.limit > 0) rows = rows.slice(0, opts.limit);
      if (opts.paged) return packResult(rows, opts);
      return rows.map((r) => shape(r, opts.fields));
    },

    async filter(query, sortOrOpts, limitArg) {
      const opts = readOptions(sortOrOpts, limitArg);
      let rows = collection().filter((r) => matches(r, query));
      rows = sortRows(rows, opts.sort);
      if (!opts.paged && typeof opts.limit === 'number' && opts.limit > 0) {
        rows = rows.slice(0, opts.limit);
      }
      if (opts.paged) return packResult(rows, opts);
      return rows.map((r) => shape(r, opts.fields));
    },

    async count(query) {
      if (!query || !Object.keys(query).length) return collection().length;
      return collection().filter((r) => matches(r, query)).length;
    },

    async get(id) {
      const row = collection().find((r) => r.id === id);
      if (!row) {
        const err = new Error(`${name} not found`);
        err.status = 404;
        throw err;
      }
      return { ...row };
    },

    async create(data) {
      const ts = nowIso();
      const row = {
        ...cleanWrite(data),
        id: genId(name.toLowerCase()),
        created_date: ts,
        updated_date: ts,
        created_by: actorId(),
      };
      collection().push(row);
      schedulePersist();
      cloudUpsert(name, row);
      return { ...row };
    },

    async bulkCreate(items) {
      const ts = nowIso();
      const rows = (Array.isArray(items) ? items : []).map((data) => ({
        ...cleanWrite(data),
        id: genId(name.toLowerCase()),
        created_date: ts,
        updated_date: ts,
        created_by: actorId(),
      }));
      collection().push(...rows);
      schedulePersist();
      for (const r of rows) cloudUpsert(name, r);
      return rows.map((r) => ({ ...r }));
    },

    async update(id, patch) {
      const rows = collection();
      const idx = rows.findIndex((r) => r.id === id);
      if (idx < 0) {
        const err = new Error(`${name} not found`);
        err.status = 404;
        throw err;
      }
      rows[idx] = {
        ...rows[idx],
        ...cleanWrite(patch),
        id,
        updated_date: nowIso(),
      };
      schedulePersist();
      cloudUpsert(name, rows[idx]);
      return { ...rows[idx] };
    },

    async delete(id) {
      const rows = collection();
      const idx = rows.findIndex((r) => r.id === id);
      if (idx >= 0) {
        const [removed] = rows.splice(idx, 1);
        cloudDelete(name, id);
        if (!removed) return { success: true };
      }
      schedulePersist();
      return { success: true };
    },

    async deleteMany(query) {
      const rows = collection();
      const keep = rows.filter((r) => !matches(r, query));
      const removed = rows.length - keep.length;
      rows.length = 0;
      rows.push(...keep);
      schedulePersist();
      return { deleted: removed };
    },
  };
}

export function createEntityProxy(getActor) {
  const cache = {};
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== 'string') return undefined;
        if (!cache[prop]) cache[prop] = createEntityApi(prop, getActor);
        return cache[prop];
      },
      has(_target, prop) {
        return typeof prop === 'string';
      },
    }
  );
}

/** 서버 스냅숏을 로컬 캐시에 반영 (서버가 우선) */
export function applyRemote(groupedRows) {
  if (!groupedRows) return;
  const db = getDb();
  let touched = 0;
  for (const [entity, rows] of Object.entries(groupedRows)) {
    if (!ENTITY_NAMES.includes(entity) && !db[entity]) continue;
    if (!Array.isArray(rows)) continue;
    if (entity === 'Webzine') {
      // 교재는 콘텐츠 판번호(seed_rev)가 더 높은 쪽을 남긴다.
      // (새 시드를 서버에 올린 직후 도착한 옛 스냅숏이 책 페이지를 지우지 않도록)
      const local = new Map((db.Webzine || []).map((r) => [r.id, r]));
      const serverIds = new Set(rows.map((r) => r.id));
      const merged = rows.map((r) => {
        const l = local.get(r.id);
        if (l && Number(l.seed_rev || 0) > Number(r.seed_rev || 0)) return l;
        return r;
      });
      // 아직 서버에 올라가지 않은 새 시드(구버전 이식 웹진 13권 등)는 첫 화면부터 보이도록
      // 잠시 유지한다. (뒤이어 syncWebzineSeed 가 Firestore 로 올린다)
      const pendingSeedIds = new Set((buildSeed().Webzine || []).map((r) => r.id));
      for (const id of pendingSeedIds) {
        if (serverIds.has(id)) continue;
        const l = local.get(id);
        if (l && Number(l.seed_rev || 0) > 0) merged.push(l);
      }
      db.Webzine = merged;
      touched += db.Webzine.length;
      continue;
    }
    db[entity] = rows;
    touched += rows.length;
  }
  if (touched > 0) persistNow();
}

/** 현재 로컬 캐시 전체 (최초 시드 업로드용) */
export function dumpAll() {
  return getDb();
}

export function dbStats() {
  const db = getDb();
  const out = {};
  for (const name of ENTITY_NAMES) out[name] = (db[name] || []).length;
  return out;
}
