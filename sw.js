/* 영고 English Go — 오프라인에서도 앱이 열리도록 하는 서비스 워커.
   모든 HTML/JS/CSS는 항상 네트워크 우선으로 최신 배포본을 받고, 오프라인일 때만 캐시를 사용한다. */
const CACHE = 'younggo-v26';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL).catch(() => undefined))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate' || url.pathname.endsWith('.js') || url.pathname.endsWith('.css') || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(
      (cached) =>
        cached ||
        fetch(req).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
    )
  );
});

/* ── 예약 전화 알림 클릭 → 영고 창을 열거나 포커스하고 #/ai-tutor?incoming_call=1 로 이동 ── */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  let target;
  try {
    target = new URL(data.url || './#/ai-tutor?incoming_call=1', self.registration.scope).toString();
  } catch (e) {
    target = new URL('./#/ai-tutor?incoming_call=1', self.registration.scope).toString();
  }

  event.waitUntil((async () => {
    let windows = [];
    try {
      windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    } catch (e) {
      windows = [];
    }
    for (const client of windows) {
      if (!client.url.startsWith(self.registration.scope)) continue;
      try { await client.focus(); } catch (e) { /* 이미 포커스됨 */ }
      if ('navigate' in client) {
        try { await client.navigate(target); } catch (e) { /* navigate 미지원 */ }
      }
      return;
    }
    try { await self.clients.openWindow(target); } catch (e) { /* noop */ }
  })());
});
