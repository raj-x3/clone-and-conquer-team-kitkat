const CACHE_NAME = 'folio-room-shell-v3';
const BOOKS_CACHE = 'folio-room-books-v1';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
];

// All bundled book texts — cache for offline reading
const BOOK_URLS = [
  '/books/pride-and-prejudice.txt',
  '/books/persuasion.txt',
  '/books/frankenstein.txt',
  '/books/a-tale-of-two-cities.txt',
  '/books/alices-adventures-in-wonderland.txt',
  '/books/dracula.txt',
  '/books/treasure-island.txt',
  '/books/the-moonstone.txt',
  '/books/the-secret-garden.txt',
  '/books/the-time-machine.txt',
  '/books/the-wonderful-wizard-of-oz.txt',
  '/books/hound-of-the-baskervilles.txt',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then((cache) =>
        cache.addAll(PRECACHE_URLS).catch(() => undefined)
      ),
      // Cache books in a separate cache (they're large)
      caches.open(BOOKS_CACHE).then((cache) =>
        Promise.all(
          BOOK_URLS.map((url) =>
            fetch(url)
              .then((r) => {
                if (r.ok) return cache.put(url, r);
              })
              .catch(() => undefined)
          )
        )
      ),
    ])
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== BOOKS_CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/')) return;
  if (url.origin !== self.location.origin && !url.hostname.includes('fonts.')) return;

  // Book txt files: cache-first (offline reading)
  if (url.pathname.startsWith('/books/') && url.pathname.endsWith('.txt')) {
    event.respondWith(
      caches.open(BOOKS_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((response) => {
            if (response && response.status === 200) {
              cache.put(request, response.clone());
            }
            return response;
          });
        })
      )
    );
    return;
  }

  const isCodeOrNavigation =
    request.mode === 'navigate' ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/') ||
    request.destination === 'script' ||
    request.destination === 'document';

  // Network-first for HTML and JS/TSX modules
  if (isCodeOrNavigation) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then(
              (cached) =>
                cached ||
                (request.mode === 'navigate'
                  ? caches.match('/index.html')
                  : undefined)
            )
        )
    );
    return;
  }

  // Static images, fonts, icons: stale-while-revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return networkRes;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
