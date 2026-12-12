import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import { getMessaging, getToken, onMessage } from "firebase/messaging";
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
export const messaging = getMessaging(app);

// 푸시 알림 권한 요청 및 토큰 발급, UserProfile 에 저장
export const requestNotificationPermission = async (userId) => {
  try {
    const permission = await Notification.requestPermission();
    console.log("알림 권한 상태:", permission);
    
    if (permission === "granted") {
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
export const onForegroundMessage = (callback) => {
  onMessage(messaging, callback);
};

export default app;