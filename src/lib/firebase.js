import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import { getMessaging, getToken, onMessage, isSupported } from "firebase/messaging";
import { base44 } from "@/api/base44Client";

const firebaseConfig = {
  apiKey: "AIzaSyBe2EqKoHdQqvkhr-FIlkAGhRL0DbDiLVU",
  authDomain: "englishgo-team-battle.firebaseapp.com",
  databaseURL: "https://englishgo-team-battle-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "englishgo-team-battle",
  storageBucket: "englishgo-team-battle.firebasestorage.app",
  messagingSenderId: "155298901904",
  appId: "1:155298901904:web:254df8a0a6590bbf624d15",
  measurementId: "G-DVJV73B48D"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);

/**
 * 푸시(FCM)는 '지원하는 브라우저'에서만 초기화한다.
 *
 * 예전에는 모듈이 로드되는 순간 `getMessaging(app)` 을 그냥 불렀는데,
 * 카카오톡·인스타그램 등 인앱 브라우저나 헤드리스(봇·미리보기)에서는
 * "Messaging: This browser doesn't support the API's required to use the Firebase SDK.
 *  (messaging/unsupported-browser)" 예외가 나 앱 전체가 멈추고,
 * 그 예외가 관제탑 오류 수집(runtime_errors)에 빨간불로 쌓였다.
 *
 * 그래서 초기화를 미루고, isSupported() 가 false 인 환경에서는 예외 없이
 * null 을 돌려주기만 한다(푸시만 조용히 꺼지고 나머지 기능은 그대로 동작).
 */
let messagingPromise = null;

export function getMessagingSafe() {
  if (!messagingPromise) {
    messagingPromise = (async () => {
      try {
        if (typeof window === "undefined") return null;
        if (typeof navigator === "undefined") return null;
        if (!("serviceWorker" in navigator)) return null;
        if (typeof Notification === "undefined") return null;
        if (typeof isSupported !== "function") return null;
        const supported = await isSupported();
        if (!supported) return null;
        return getMessaging(app);
      } catch {
        // 미지원 브라우저 · 사생활 보호 모드 · 권한 차단 — 푸시만 건너뛴다.
        return null;
      }
    })();
  }
  return messagingPromise;
}

// 푸시 알림 권한 요청 및 토큰 발급, UserProfile 에 저장
export const requestNotificationPermission = async (userId) => {
  try {
    if (typeof Notification === "undefined" || !Notification.requestPermission) return null;
    const permission = await Notification.requestPermission();
    console.log("알림 권한 상태:", permission);

    if (permission === "granted") {
      const messaging = await getMessagingSafe();
      if (!messaging) {
        console.log("이 브라우저는 푸시 알림을 지원하지 않아 건너뜁니다.");
        return null;
      }
      const token = await getToken(messaging, {
        vapidKey: "BJKzN4k0anwJABnHbP5RgPJRq7LllZ1ncjmSx0g0_hW9Cu81mmyMPKsoCHhMWABhrSUlfEPoz7aNtReGBIQZyeU"
      });
      console.log("FCM Token:", token);

      // UserProfile 에 토큰 저장
      if (userId) {
        try {
          const profiles = await base44.entities.UserProfile.filter({ user_id: userId });
          if (profiles.length > 0) {
            await base44.entities.UserProfile.update(profiles[0].id, { fcm_token: token });
            console.log("FCM 토큰 저장 완료 (업데이트)");
          } else {
            await base44.entities.UserProfile.create({ user_id: userId, fcm_token: token });
            console.log("FCM 토큰 저장 완료 (새 프로필)");
          }
        } catch (saveError) {
          console.error("UserProfile 저장 오류:", saveError);
        }
      }

      return token;
    } else if (permission === "denied") {
      console.warn("사용자가 알림 권한을 거부했습니다");
    }
  } catch(e) {
    console.error("FCM 토큰 발급 오류:", e);
  }
  return null;
};

// 포그라운드 알림 수신
export const onForegroundMessage = async (callback) => {
  try {
    const messaging = await getMessagingSafe();
    if (!messaging) return () => {};
    return onMessage(messaging, callback);
  } catch {
    return () => {};
  }
};

export default app;
