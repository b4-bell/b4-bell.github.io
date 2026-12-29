// الشبكة أولًا دائمًا، والنسخة المحفوظة عند انقطاع الإنترنت فقط. ملفات التنزيل لا تُحفظ هنا.
const CACHE = 'b4bell-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), base = new URL(registration.scope).pathname, path = u.pathname.slice(base.length);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /^(files|parts)\//.test(path)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(u.origin + u.pathname, copy))); }
    return r;
  }).catch(() => caches.match(u.origin + u.pathname).then(r => r || Response.error())));
});
