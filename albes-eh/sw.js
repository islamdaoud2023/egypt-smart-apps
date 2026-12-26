/* Service Worker for البس ايه (albes-eh v1)
 * Scope: ../ (the albes-eh/ folder, covering launcher + v1 + data + assets)
 * Strategies:
 *   - Network-first (3.5s timeout) for HTML, JS, CSS, JSON
 *   - Cache-first for WebP, PNG, SVG, and Google Fonts
 *   - Skip live weather API (handled by app's daily city cache + season fallback)
 */
const CACHE_NAME = 'albes-eh-v1-20261226';

const PRECACHE_PATHS = [
  './',
  './index.html',
  './versions.json',
  './manifest.json',
  './icons/favicon-64.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './v1/',
  './v1/index.html',
  './v1/styles.css',
  './v1/db.js',
  './v1/i18n.js',
  './v1/vision.js',
  './v1/matcher.js',
  './v1/share.js',
  './v1/app.js',
  './data/app-settings.json',
  './data/clothes-types.json',
  './data/colours.json',
  './data/outfit-rules.json',
  './data/places.json',
  './data/cities.json',
  './data/sample-wardrobes.json',
  './data/shopping-suggestions.json',
  './data/feminine-words.json',
  './data/interface-wording.json',
  './img/albes-eh_logo.webp',
  './img/albes-eh_hero_women.webp',
  './img/albes-eh_hero.webp',
  './img/albes-eh_empty_wardrobe.webp',
  './img/albes-eh_occasion_work.webp',
  './img/albes-eh_occasion_out.webp',
  './img/albes-eh_occasion_event.webp',
  './img/albes-eh_occasion_home.webp',
  './line-icons/accessory-bag.svg',
  './line-icons/accessory-belt.svg',
  './line-icons/accessory-cap.svg',
  './line-icons/accessory-glasses.svg',
  './line-icons/accessory-necklace.svg',
  './line-icons/accessory-scarf.svg',
  './line-icons/accessory-watch.svg',
  './line-icons/back.svg',
  './line-icons/bag.svg',
  './line-icons/cam.svg',
  './line-icons/check.svg',
  './line-icons/closet.svg',
  './line-icons/find.svg',
  './line-icons/fwd.svg',
  './line-icons/pics.svg',
  './line-icons/plus.svg',
  './line-icons/saved.svg',
  './line-icons/savedF.svg',
  './line-icons/set.svg',
  './line-icons/share.svg',
  './line-icons/sun.svg',
  './line-icons/swap.svg',
  './line-icons/today.svg',
  './line-icons/x.svg'
];

function canonicalKey(requestUrl) {
  const u = new URL(requestUrl);
  // Strip cache-busting timestamp on data/versions JSON so offline hits match
  if (u.pathname.endsWith('.json') && u.searchParams.has('t')) {
    u.searchParams.delete('t');
  }
  // Strip ?apk=1 or tracking query params for HTML shell lookups
  if (u.pathname.endsWith('/') || u.pathname.endsWith('.html')) {
    u.search = '';
  }
  return u.toString();
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const scope = self.registration.scope;
      await Promise.allSettled(
        PRECACHE_PATHS.map(async (rel) => {
          const absUrl = new URL(rel, scope).toString();
          try {
            const resp = await fetch(absUrl, { cache: 'no-cache' });
            if (resp && resp.ok) {
              await cache.put(canonicalKey(absUrl), resp.clone());
            }
          } catch (_) {
            // Individual miss should not fail SW install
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
          .filter((k) => k.startsWith('albes-eh-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

async function networkFirst(request, timeoutMs = 3500) {
  const cache = await caches.open(CACHE_NAME);
  const key = canonicalKey(request.url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(request, { signal: controller.signal });
    clearTimeout(timer);
    if (response && response.ok) {
      await cache.put(key, response.clone());
    }
    return response;
  } catch (_) {
    clearTimeout(timer);
    const cached = await cache.match(key);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const scope = self.registration.scope;
      return (
        (await cache.match(canonicalKey(new URL('./v1/index.html', scope).toString()))) ||
        (await cache.match(canonicalKey(new URL('./index.html', scope).toString()))) ||
        new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><body style="font-family:sans-serif;text-align:center;padding:48px;background:#F7F3EE;color:#1E1B1E"><h1>مفيش نت دلوقتي</h1><p>افتح التطبيق لما النت يرجع عشان نحمّل البيانات.</p><button onclick="location.reload()" style="padding:12px 24px;min-height:44px;background:#3B1E3A;color:#fff;border:0;border-radius:10px">جرّب تاني</button></body></html>', {
          status: 503,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        })
      );
    }
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const key = request.url;
  const cached = await cache.match(key);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && (response.ok || response.type === 'opaque')) {
      await cache.put(key, response.clone());
    }
    return response;
  } catch (_) {
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Skip weather API — handled by daily city cache + season fallback in app.js
  if (url.hostname === 'api.open-meteo.com') return;

  // Google Fonts: cache-first
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(req));
    return;
  }

  // Only handle same-origin requests within app scope
  if (url.origin !== self.location.origin) return;

  const path = url.pathname.toLowerCase();

  // Static media: cache-first
  if (
    path.endsWith('.webp') ||
    path.endsWith('.png') ||
    path.endsWith('.jpg') ||
    path.endsWith('.jpeg') ||
    path.endsWith('.svg') ||
    path.endsWith('.woff2') ||
    path.endsWith('.woff')
  ) {
    event.respondWith(cacheFirst(req));
    return;
  }

  // App shell & cloud data: network-first (3.5s timeout)
  if (
    req.mode === 'navigate' ||
    path.endsWith('/') ||
    path.endsWith('.html') ||
    path.endsWith('.js') ||
    path.endsWith('.css') ||
    path.endsWith('.json')
  ) {
    event.respondWith(networkFirst(req, 3500));
  }
});
