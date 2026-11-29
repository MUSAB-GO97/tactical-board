// يخلي الموقع يشتغل بدون إنترنت: يجلب أحدث نسخة من الشبكة، وإذا ماكو نت يفتح المحفوظة
const CACHE = 'tactical-board-v1';
const FILES = ['./', 'index.html', 'style.css?v=3', 'app.js?v=5'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // حذف نسخ هذا الموقع القديمة فقط (قد تشاركه مواقع أخرى على نفس النطاق)
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('tactical-board-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = async () => await cache.match(req) || await cache.match(req, { ignoreSearch: true }) ||
      (req.mode === 'navigate' ? cache.match('index.html') : undefined);
    const network = fetch(req.url, { cache: 'no-cache' }).then(async res => {
      if (res.ok) await cache.put(req, res.clone());
      return res;
    });
    // شبكة ضعيفة: بعد 4 ثوانٍ نفتح النسخة المحفوظة
    const slow = new Promise(r => setTimeout(r, 4000)).then(saved);
    try { return await Promise.race([network, slow.then(r => r || network)]); }
    catch { return await saved() || Response.error(); }
  })());
});
