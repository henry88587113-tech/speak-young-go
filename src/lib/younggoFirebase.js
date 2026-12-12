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
      if (!auth.currentUser) {
        try {
          await signInAnonymously(auth);
        } catch (e) {
          /* 로그인 실패 시 읽기만 가능 */
        }
      }
      return { app, db, auth, uid: auth.currentUser?.uid || '' };
    })();
  }
  return readyPromise;
}
