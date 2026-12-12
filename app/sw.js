// Shepherd's Desk — 인터넷이 끊겨도 열리게 (늘 새 파일 먼저, 안 되면 저장해 둔 파일)
const CACHE = 'sd-app-v1';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // Supabase 요청은 건드리지 않음
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), key = url.origin + url.pathname;
    try {
      const res = await fetch(req);
      if (res.ok && !/version\.js$/.test(url.pathname)) cache.put(key, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(key) || (url.pathname.endsWith('/') ? await cache.match(key + 'index.html') : null);
      if (hit) return hit;
      throw err;
    }
  })());
});
