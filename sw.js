// バッティング採点アプリ Service Worker
// アプリ本体・AIライブラリ・AIモデルをキャッシュして、圏外のグラウンドでも動くようにする
const CACHE = 'batting-app-v3';
const SHELL = [
  './',
  './index.html',
  './scorer.html',
  './evaluator.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = e.request.url;
  // アプリ本体 + TF.js(CDN) + MoveNetモデル をキャッシュ優先で返す
  const cacheable =
    u.startsWith(self.location.origin) ||
    u.includes('cdn.jsdelivr.net') ||
    u.includes('tfhub.dev') ||
    u.includes('kaggle') ||
    u.includes('storage.googleapis.com');
  if (!cacheable) return;
  // アプリ本体(HTML)は「まずネットで最新を取り、圏外ならキャッシュ」= 更新がすぐ届く
  if (e.request.mode === 'navigate' || e.request.destination === 'document') {
    e.respondWith(
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(e.request))
    );
    return;
  }
  // AIライブラリ・モデル・画像などは「キャッシュ優先」= 圏外でも高速起動
  e.respondWith(
    caches.match(e.request).then(hit =>
      hit ||
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      })
    )
  );
});
