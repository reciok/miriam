// ============================================
// GymFlow — Service Worker
// ============================================

const CACHE_NAME = 'gymflow-v1';
const STATIC_ASSETS = [
  './',
  './index.html',
  './css/main.css',
  './js/db.js',
  './js/utils.js',
  './js/ui.js',
  './js/app.js',
  './js/views/dashboard.js',
  './js/views/routines.js',
  './js/views/train.js',
  './js/views/history.js',
  './js/views/progress.js',
  './js/seed-miriam.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

const CDN_CACHE = 'gymflow-cdn-v1';

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME && k !== CDN_CACHE)
          .map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);

  // CDN resources (Chart.js, fonts) — cache then network
  if (url.hostname !== location.hostname) {
    e.respondWith(
      caches.open(CDN_CACHE).then(cache =>
        cache.match(e.request).then(cached => {
          if (cached) return cached;
          return fetch(e.request).then(resp => {
            cache.put(e.request, resp.clone());
            return resp;
          }).catch(() => cached);
        })
      )
    );
    return;
  }

  // Local assets — cache first, fallback to network
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(resp => {
        if (resp.ok) {
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, resp.clone()));
        }
        return resp;
      }).catch(() => {
        if (e.request.destination === 'document') {
          return caches.match('./index.html');
        }
      });
    })
  );
});
