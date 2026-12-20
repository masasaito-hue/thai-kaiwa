// 一度開いたら、電波がなくても動くようにする。中身が変わるとVERが変わり、次に開いたとき新しくなる
const VER = 'thai-kaiwa-0bbdf78c5c', FONTS = 'thai-kaiwa-fonts', CORE = ["./","data.js","note.js","app.js","share.js","style.css","manifest.webmanifest","index.html","icon-192.png","apple-touch-icon.png"];
self.addEventListener('install', e => e.waitUntil(caches.open(VER).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('thai-kaiwa-') && n !== VER && n !== FONTS).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') return e.respondWith(caches.open(FONTS).then(async c => await c.match(u.href) || fetch(r).then(x => { if (x.ok) c.put(u.href, x.clone()); return x; })));
  if (u.origin !== location.origin) return;
  e.respondWith(caches.open(VER).then(async c => await c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true }) || fetch(r)));
});
