/**
 * cloudSync.js — 영고 전용 Firebase(speak-young-go-live) 동기화 계층.
 *
 *  · Firestore 한 컬렉션(`records`)에 모든 엔티티 문서를 `엔티티이름:문서ID` 로 보관한다.
 *  · 앱은 첫 화면을 localStorage 캐시로 즉시 그리고, 서버 스냅숏을 받아 갱신한다.
 *  · 서버가 비어 있으면(첫 실행) 이 브라우저의 시드 데이터를 서버에 올린다.
 *  · 이후 모든 생성·수정·삭제는 서버에 그대로 반영된다. (실서버 저장)
 *  · 로그인은 익명 인증을 기본으로 쓰고, 규칙은 로그인 사용자만 읽기/쓰기를 허용한다.
 */
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  limit as fsLimit,
} from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { firebaseConfig } from './firebaseConfig.js';

const RECORDS = 'records';

let app = null;
let db = null;
let auth = null;
let ready = false;
let mode = 'local'; // 'local' | 'cloud'
let unsubscribe = null;
const listeners = new Set();

const state = {
  mode,
  ready,
  user: null,
  records: 0,
  error: '',
  lastSync: 0,
};

function emit() {
  state.mode = mode;
  state.ready = ready;
  const snapshot = { ...state };
  for (const fn of Array.from(listeners)) {
    try {
      fn(snapshot);
    } catch (e) {
      /* noop */
    }
  }
}

export function subscribeCloud(fn) {
  listeners.add(fn);
  fn({ ...state });
  return () => listeners.delete(fn);
}

export function getCloudState() {
  return { ...state };
}

export function isCloud() {
  return mode === 'cloud';
}

function recordKey(entity, id) {
  return `${entity}:${id}`;
}

function stripUndefined(value) {
  if (Array.isArray(value)) return value.map(stripUndefined);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      out[k] = stripUndefined(v);
    }
    return out;
  }
  return value;
}

/** 서버 → 로컬 스냅숏 (엔티티별 배열) */
function groupRecords(docs) {
  const grouped = {};
  for (const d of docs) {
    const data = d.data?.() || d;
    const entity = data.__entity;
    if (!entity) continue;
    const row = { ...data };
    delete row.__entity;
    delete row.__updated;
    if (!grouped[entity]) grouped[entity] = [];
    grouped[entity].push(row);
  }
  return grouped;
}

/** 로컬 저장소 어댑터 등록 — localDb 가 쓰기 때 여기로 알려준다 */
let adapter = null;
export function setCloudAdapter(next) {
  adapter = next;
}

async function uploadLocalSeed(localRowsByEntity) {
  const docs = [];
  for (const [entity, rows] of Object.entries(localRowsByEntity || {})) {
    for (const row of rows) {
      if (!row?.id) continue;
      docs.push({
        ref: doc(db, RECORDS, recordKey(entity, row.id)),
        data: stripUndefined({ ...row, __entity: entity, __updated: Date.now() }),
      });
    }
  }
  const chunk = 400;
  for (let i = 0; i < docs.length; i += chunk) {
    await Promise.all(docs.slice(i, i + chunk).map((d) => setDoc(d.ref, d.data)));
  }
  return docs.length;
}

/**
 * 클라우드 초기화.
 * @param {object} options { localRowsByEntity, applyRemote, onFirstSync }
 */
export async function initCloud({ localRowsByEntity, applyRemote } = {}) {
  try {
    app = initializeApp(firebaseConfig, 'younggo-live');
    db = getFirestore(app);
    auth = getAuth(app);

    // 익명 로그인 (이미 로그인되어 있으면 그 세션을 그대로 사용)
    if (!auth.currentUser) {
      await signInAnonymously(auth);
    }
    if (typeof auth.authStateReady === 'function') {
      await auth.authStateReady();
    }

    mode = 'cloud';
    state.user = auth.currentUser?.uid || '';
    emit();

    // 첫 스냅숏: 서버가 비어 있으면 로컬(시드) 데이터를 올린다.
    const snap = await getDocs(query(collection(db, RECORDS), fsLimit(5000)));
    if (snap.empty && localRowsByEntity) {
      const uploaded = await uploadLocalSeed(localRowsByEntity);
      state.records = uploaded;
      state.lastSync = Date.now();
      ready = true;
      emit();
      if (typeof applyRemote === 'function') applyRemote(null); // 시드는 이미 로컬과 동일
      return { mode, records: uploaded, seeded: true };
    }

    const grouped = groupRecords(snap.docs);
    state.records = snap.size;
    state.lastSync = Date.now();
    ready = true;
    if (typeof applyRemote === 'function') applyRemote(grouped);
    emit();

    // 이후 변경(다른 기기 포함) 실시간 반영
    unsubscribe = onSnapshot(collection(db, RECORDS), (s) => {
      state.records = s.size;
      state.lastSync = Date.now();
      if (typeof applyRemote === 'function') applyRemote(groupRecords(s.docs));
      emit();
    });

    onAuthStateChanged(auth, (u) => {
      state.user = u?.uid || '';
      emit();
    });

    return { mode, records: snap.size, seeded: false };
  } catch (e) {
    mode = 'local';
    state.error = `${e?.code || ''} ${e?.message || String(e)}`.trim();
    // eslint-disable-next-line no-console
    console.warn('[cloudSync] 로컬 모드로 시작:', state.error);
    ready = true;
    emit();
    return { mode, error: state.error };
  }
}

export function stopCloud() {
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
}

/* ---------------- 쓰기 (실서버 반영) ---------------- */
export async function cloudUpsert(entity, row) {
  if (!isCloud() || !row?.id) return;
  try {
    await setDoc(
      doc(db, RECORDS, recordKey(entity, row.id)),
      stripUndefined({ ...row, __entity: entity, __updated: Date.now() })
    );
  } catch (e) {
    state.error = e?.message || String(e);
    emit();
  }
}

export async function cloudDelete(entity, id) {
  if (!isCloud() || !id) return;
  try {
    await deleteDoc(doc(db, RECORDS, recordKey(entity, id)));
  } catch (e) {
    state.error = e?.message || String(e);
    emit();
  }
}

export { adapter };
