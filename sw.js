// Service worker Bali Fast Laundry: file view di-cache per versi; index.html selalu coba jaringan dulu.
const C = 'dc-static-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin && u.searchParams.has('v')) {            // view per versi: cache dulu
    e.respondWith(caches.open(C).then(c => c.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }))));
  } else if (u.origin === location.origin) {                                // index.html, config.js: jaringan dulu, cache sebagai cadangan
    const nav = r.mode === 'navigate';
    const fb = () => caches.match(r, { ignoreSearch: true }).then(hit => hit || (nav ? caches.match('./', { ignoreSearch: true }) : undefined));
    e.respondWith(fetch(r).then(res => {
      if (res.ok) { const c1 = res.clone(), c2 = nav ? res.clone() : null; caches.open(C).then(c => { c.put(r, c1); if (c2) c.put('./', c2); }); return res; }
      return fb().then(hit => hit || res);                                  // 5xx/4xx dari CDN: pakai cache, jangan simpan error
    }).catch(() => fb().then(hit => hit || Response.error())));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {        // font: pakai cache sambil menyegarkan
    e.respondWith(caches.open(C).then(c => c.match(r).then(hit => { const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => hit); return hit || net; })));
  }
});

// Notifikasi ke HP (dikirim Edge Function "push"), muncul walau aplikasi ditutup
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Bali Fast Laundry', {
    body: d.body || '', icon: 'icon-192.png', badge: 'badge.png', tag: d.nid ? 'n' + d.nid : 'tes', renotify: true, vibrate: [200, 100, 200, 100, 300], data: { tab: d.tab || '' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const tab = (e.notification.data && e.notification.data.tab) || '', to = new URL('./?buka=' + encodeURIComponent(tab), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (c) { c.postMessage({ dcOpen: tab }); return c.focus(); }
    return self.clients.openWindow(to);
  }));
});
