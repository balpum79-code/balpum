const C = 'ipji-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-mask-192.png', './apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const page = e.request.mode === 'navigate' || /\/$|\.html$/.test(u.pathname);
  if (page) {
    // 화면(HTML)은 서버의 최신본을 먼저. 3초 안에 안 오거나 오프라인일 때만 저장본.
    e.respondWith(caches.open(C).then(c => {
      const saved = () => c.match(e.request, { ignoreSearch: true }).then(h => h || c.match('./index.html'));
      const net = fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
      const slow = new Promise(res => setTimeout(res, 3000)).then(saved).then(h => h || net);
      return Promise.race([net, slow]).catch(saved).then(r => r || Response.error());
    }));
    return;
  }
  // 아이콘 등은 저장본을 바로 쓰고 뒤에서 새로 받아 둠
  e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => {
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  })));
});
