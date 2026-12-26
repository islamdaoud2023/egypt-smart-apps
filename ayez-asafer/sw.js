/* Service Worker for عايز اسافر (v1)
   Scope: ../ (ayez-asafer/)
   - Network-first (3.5s timeout) for HTML, JS, CSS, JSON (strips ?t= cache-buster for cache key).
   - Cache-first for images, SVGs, and Google Fonts.
   - Pre-caches launcher, v1 shell, data JSONs, line icons, and key images. */

const CACHE_NAME = 'ayez-asafer-v1-20261226-r3';
const NETWORK_TIMEOUT_MS = 3500;

const PRECACHE_URLS = [
  './',
  './index.html',
  './versions.json',
  './manifest.json',
  './v1/',
  './v1/index.html',
  './v1/styles.css',
  './v1/utils.js',
  './v1/home.js',
  './v1/country.js',
  './v1/app.js',
  './data/app-settings.json',
  './data/countries.json',
  './data/egypt-papers.json',
  './data/lookups.json',
  './data/interface-wording.json',
  './img/ayez-asafer_hero.webp',
  './img/ayez-asafer_logo.webp',
  './img/ayez-asafer_empty_search.webp',
  './img/ayez-asafer_country_saudi-arabia_card.webp',
  './img/ayez-asafer_country_uae_card.webp',
  './img/ayez-asafer_country_qatar_card.webp',
  './img/ayez-asafer_country_kuwait_card.webp',
  './img/ayez-asafer_country_jordan_card.webp',
  './img/ayez-asafer_country_oman_card.webp',
  './img/ayez-asafer_country_turkey_card.webp',
  './img/ayez-asafer_country_georgia_card.webp',
  './img/ayez-asafer_country_malaysia_card.webp',
  './img/ayez-asafer_country_france_card.webp',
  './img/ayez-asafer_country_italy_card.webp',
  './img/ayez-asafer_country_germany_card.webp',
  './img/ayez-asafer_country_uk_card.webp',
  './img/ayez-asafer_country_usa_card.webp',
  './img/ayez-asafer_country_russia_card.webp',
  './img/ayez-asafer_country_china_card.webp',
  './icons/favicon-64.png',
  './icons/apple-touch-icon.png',
  './line-icons/arrow.svg',
  './line-icons/back.svg',
  './line-icons/bed.svg',
  './line-icons/check.svg',
  './line-icons/clock.svg',
  './line-icons/doc.svg',
  './line-icons/down.svg',
  './line-icons/flag.svg',
  './line-icons/info.svg',
  './line-icons/list.svg',
  './line-icons/passport.svg',
  './line-icons/plane.svg',
  './line-icons/search.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_URLS.map(async (url) => {
          try {
            const req = new Request(url, { cache: 'reload' });
            const res = await fetch(req);
            if (res && res.ok) {
              await cache.put(url, res);
            }
          } catch (_) {
            /* Individual precache failure should not block SW install */
          }
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('ayez-asafer-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

function normalizedCacheKey(request) {
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    /* Strip cache-busting query params like ?t=... and ?apk=1 for cache lookups */
    url.search = '';
    url.hash = '';
  }
  return url.toString();
}

function isStaticMedia(url) {
  const p = url.pathname.toLowerCase();
  if (p.endsWith('.webp') || p.endsWith('.png') || p.endsWith('.jpg') || p.endsWith('.jpeg') || p.endsWith('.svg') || p.endsWith('.woff2')) {
    return true;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    return true;
  }
  return false;
}

function fetchWithTimeout(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('sw-timeout'));
      }
    }, timeoutMs);

    fetch(request).then(
      (res) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(res);
        }
      },
      (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(err);
        }
      }
    );
  });
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const key = normalizedCacheKey(request);
  const cached = await cache.match(key);
  if (cached) return cached;
  try {
    const res = await fetch(request);
    if (res && (res.ok || res.type === 'opaque')) {
      cache.put(key, res.clone()).catch(() => {});
    }
    return res;
  } catch (err) {
    const u = new URL(request.url);
    if (u.hostname === 'fonts.googleapis.com') {
      return new Response('', { status: 200, headers: { 'Content-Type': 'text/css' } });
    }
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const key = normalizedCacheKey(request);
  try {
    const res = await fetchWithTimeout(request, NETWORK_TIMEOUT_MS);
    if (res && res.ok) {
      cache.put(key, res.clone()).catch(() => {});
    }
    return res;
  } catch (_) {
    const cached = await cache.match(key, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const url = new URL(request.url);
      if (url.pathname.includes('/v1')) {
        const v1 = await cache.match('./v1/index.html', { ignoreSearch: true });
        if (v1) return v1;
      }
      const launcher = await cache.match('./index.html', { ignoreSearch: true });
      if (launcher) return launcher;
    }
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isGoogleFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!sameOrigin && !isGoogleFont) return;

  if (isStaticMedia(url)) {
    event.respondWith(cacheFirst(req));
    return;
  }

  /* HTML, JS, CSS, JSON */
  event.respondWith(networkFirst(req));
});
