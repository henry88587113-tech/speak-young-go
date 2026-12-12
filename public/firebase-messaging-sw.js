importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyBe2EqKoHdQqvkhr-FIlkAGhRL0DbDiLVU",
  authDomain: "englishgo-team-battle.firebaseapp.com",
  projectId: "englishgo-team-battle",
  storageBucket: "englishgo-team-battle.firebasestorage.app",
  messagingSenderId: "155298901904",
  appId: "1:155298901904:web:254df8a0a6590bbf624d15"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const { title, body, icon } = payload.notification;
  self.registration.showNotification(title, {
    body,
    icon: icon || '/logo192.png',
  });
});
