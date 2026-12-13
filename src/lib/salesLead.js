/**
 * salesLead.js — 영고 개인레슨 상담 신청을 '통합 영업센터'로 보내는 연결.
 *
 * 구조 (brief 지정)
 *  1순위  : playon-academy Firestore 의 sales_leads  (통합 영업센터가 읽는 곳)
 *  2순위(백업): speak-young-go-live Firestore 의 sales_leads (영고 자체 보관)
 *  둘 다 실패하면 이 브라우저에 임시 보관(localStorage)해 두고, 연결되면 다시 보낸다.
 *
 *  · 영업사원 링크(…/#/study?ref=kim01)로 들어오면 사원 코드를 localStorage 에 남긴다.
 *    게임·교재를 구경하고 돌아와 신청해도 그 사원 실적으로 접수된다.
 *  · playon-academy 쓰기는 '로그인한 사용자만' 허용되므로 익명 로그인을 한 번 만든다.
 *    (플레이온 앱이 공개 방문자에게 쓰는 방식과 같다)
 */
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getFirestore, collection, addDoc, getDocs, query, where } from 'firebase/firestore';
import { ensureSignedIn } from '@/lib/younggoFirebase';

export const SALES_REF_KEY = 'younggo_sales_ref';
export const HQ_CODE = 'HQ';

const PLAYON_APP_NAME = 'playon-sales-center';
const PLAYON_QUEUE_KEY = 'younggo_sales_queue_v1';

// playon-academy 웹 설정 (공개 식별자 — 보안은 Firestore 규칙이 담당)
const playonConfig = {
  apiKey: 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ',
  authDomain: 'playon-academy.firebaseapp.com',
  projectId: 'playon-academy',
  storageBucket: 'playon-academy.firebasestorage.app',
  messagingSenderId: '380699138761',
  appId: '1:380699138761:web:09850d04335521b1648b18',
};

/* ── 사원 코드(ref) ───────────────────────── */

/** 해시 라우터의 ?ref= / 일반 ?ref= 둘 다 읽는다. */
export function readRefFromUrl() {
  try {
    const direct = new URLSearchParams(window.location.search).get('ref');
    if (direct) return direct;
    const hash = window.location.hash || '';
    const qi = hash.indexOf('?');
    if (qi >= 0) {
      const v = new URLSearchParams(hash.slice(qi + 1)).get('ref');
      if (v) return v;
    }
  } catch (e) {
    /* URL 파싱 실패 */
  }
  return '';
}

export function normalizeRef(raw) {
  const code = String(raw || '').trim().toLowerCase();
  if (!code) return '';
  return /^[a-z0-9_-]{1,32}$/.test(code) ? code : '';
}

/** URL 로 들어온 코드를 저장(있으면 덮어쓰기). 저장된 코드를 돌려준다. */
export function captureSalesRef() {
  const fromUrl = normalizeRef(readRefFromUrl());
  if (fromUrl) {
    try {
      localStorage.setItem(SALES_REF_KEY, fromUrl);
    } catch (e) {
      /* 저장 실패 → 이번 화면에서만 사용 */
    }
    return fromUrl;
  }
  return getStoredSalesRef();
}

export function getStoredSalesRef() {
  try {
    return localStorage.getItem(SALES_REF_KEY) || '';
  } catch (e) {
    return '';
  }
}

/* ── playon-academy 연결 ──────────────────── */

let playonReady = null;

function playonDb() {
  if (!playonReady) {
    playonReady = (async () => {
      const app = getApps().find((a) => a.name === PLAYON_APP_NAME)
        || initializeApp(playonConfig, PLAYON_APP_NAME);
      const db = getFirestore(app);
      const auth = getAuth(app);
      if (!auth.currentUser) {
        try {
          await signInAnonymously(auth);
        } catch (e) {
          // 이미 세션이 있거나 일시적 오류 — 쓰기 시도에서 다시 판단한다.
          console.warn('[sales] 익명 로그인 실패', e?.code || e?.message);
        }
      }
      return db;
    })();
  }
  return playonReady;
}

/** 사원 코드 → 사원 이름(있으면). sales_reps 는 공개 읽기. */
export async function findRepName(code) {
  const ref = normalizeRef(code);
  if (!ref) return '';
  try {
    const db = await playonDb();
    const snap = await getDocs(query(collection(db, 'sales_reps'), where('code', '==', ref)));
    const first = snap.docs[0];
    return first ? String(first.data().name || '') : '';
  } catch (e) {
    return '';
  }
}

/* ── 대기열(오프라인 대비) ────────────────── */

function readQueue() {
  try {
    const raw = localStorage.getItem(PLAYON_QUEUE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function writeQueue(list) {
  try {
    localStorage.setItem(PLAYON_QUEUE_KEY, JSON.stringify(list.slice(-20)));
  } catch (e) {
    /* 저장 실패는 무시 */
  }
}

async function pushToPlayon(data) {
  const db = await playonDb();
  const res = await addDoc(collection(db, 'sales_leads'), data);
  return res.id;
}

async function pushToYounggoBackup(data) {
  const { db } = await ensureSignedIn();
  if (!db) throw new Error('younggo_db_unavailable');
  const res = await addDoc(collection(db, 'sales_leads'), data);
  return res.id;
}

/**
 * 신청 1건 저장.
 * @returns {{ok:boolean, id?:string, backupId?:string, queued?:boolean, error?:string}}
 */
export async function submitSalesLead({ name, phone, preferredCallTime, program, memo }) {
  const refCode = captureSalesRef();
  const repName = refCode ? await findRepName(refCode) : '';
  const now = new Date().toISOString();

  const data = {
    type: 'personal_lesson',
    refCode: refCode || '',
    repName,
    name: String(name || '').trim().slice(0, 80),
    phone: String(phone || '').trim().slice(0, 40),
    preferredCallTime: String(preferredCallTime || '').trim().slice(0, 80),
    program: String(program || '').trim().slice(0, 80),
    memo: String(memo || '').trim().slice(0, 1200),
    status: 'new',
    adminNote: '',
    source: 'speak-young-go-study',
    createdAt: now,
    updatedAt: now,
  };

  let id = '';
  let backupId = '';
  let error = '';

  try {
    id = await pushToPlayon(data);
  } catch (e) {
    error = e?.code || e?.message || 'playon_write_failed';
    console.warn('[sales] 통합 영업센터 저장 실패 — 백업으로 진행', error);
  }

  try {
    backupId = await pushToYounggoBackup({ ...data, playonId: id || '' });
  } catch (e) {
    console.warn('[sales] 영고 백업 저장 실패', e?.code || e?.message);
  }

  if (!id && !backupId) {
    writeQueue([...readQueue(), data]);
    return { ok: false, queued: true, error };
  }

  // 이전에 쌓인 대기열이 있으면 조용히 다시 보낸다.
  if (id) flushQueue();

  return { ok: true, id, backupId };
}

/** 대기열에 남은 신청을 연결되는 대로 다시 보낸다. */
export async function flushQueue() {
  const list = readQueue();
  if (!list.length) return;
  const rest = [];
  for (const item of list) {
    try {
      await pushToPlayon(item);
    } catch (e) {
      rest.push(item);
    }
  }
  writeQueue(rest);
}

export { submitSalesLead as default };
