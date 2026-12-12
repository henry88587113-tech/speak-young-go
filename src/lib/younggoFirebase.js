/**
 * younggoFirebase.js — 영고 전용 Firebase(speak-young-go-live)의 공용 연결.
 *
 * main.jsx 의 cloudSync 가 부팅 때 'younggo-live' 라는 이름으로 앱을 만들고 익명 로그인을 한다.
 * 그 앱을 그대로 재사용해서, 방탈출 방·AI 튜터 설정 같은 기능이 같은 연결을 쓴다.
 * (다른 Firebase 프로젝트는 쓰지 않는다 — 성헌님 규칙)
 */
import { getApps, initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { firebaseConfig } from '@/api/firebaseConfig.js';

export const APP_NAME = 'younggo-live';

let readyPromise = null;
let lastSignInAttempt = 0;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function ensureYounggoApp() {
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
      return { app, db, auth, uid: auth.currentUser?.uid || '', signInError: '' };
    })();
  }
  return readyPromise;
}

/**
 * 익명 로그인 보장 — 실패(예: TOO_MANY_ATTEMPTS_TRY_LATER)하면 60초 간격으로만 다시 시도한다.
 * @returns {{db:any, auth:any, uid:string, signInError:string}}
 */
export async function ensureSignedIn() {
  const base = await ensureYounggoApp();
  const auth = base.auth;
  if (auth.currentUser) return { ...base, uid: auth.currentUser.uid, signInError: '' };
  if (Date.now() - lastSignInAttempt < 60000) {
    return { ...base, uid: '', signInError: 'recent_attempt' };
  }
  lastSignInAttempt = Date.now();
  try {
    await signInAnonymously(auth);
    return { ...base, uid: auth.currentUser?.uid || '', signInError: '' };
  } catch (e) {
    return { ...base, uid: '', signInError: e?.code || e?.message || 'sign_in_failed' };
  }
}
