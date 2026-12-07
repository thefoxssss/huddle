// Minimal service worker so Huddle can be installed as an app. Always uses the live network.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response('<!doctype html><meta name=viewport content="width=device-width"><body style="background:#0d0f14;color:#e8eaf0;font:16px system-ui;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><div><h2>You\'re offline</h2><p>Huddle will reconnect when you\'re back online.</p><button onclick="location.reload()" style="padding:10px 16px;border-radius:10px;border:0;background:#3ddc97;font-weight:700">Retry</button></div>', { headers: { 'Content-Type': 'text/html' } })));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) => (cs[0] ? cs[0].focus() : self.clients.openWindow('/app'))));
});
