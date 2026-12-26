'use strict';

const CACHE_VERSION = 'nakol-eh-bokra-v1-20261226';
const ASSET_CACHE = 'nakol-eh-bokra-v1-assets-20261226';

const PRECACHE_URLS = [
  './',
  './index.html',
  './versions.json',
  './manifest.json',
  './v1/',
  './v1/index.html',
  './v1/styles.css',
  './v1/utils.js',
  './v1/matcher.js',
  './v1/timers.js',
  './v1/cook.js',
  './v1/app.js',
  './data/app-settings.json',
  './data/ingredients.json',
  './data/recipes.json',
  './data/lookups.json',
  './data/interface-wording.json',
  './img/nakol-eh-bokra_logo.webp',
  './img/nakol-eh-bokra_hero.webp',
  './img/nakol-eh-bokra_empty_fridge.webp',
  './icons/favicon-64.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './line-icons/arrow.svg',
  './line-icons/back.svg',
  './line-icons/basket.svg',
  './line-icons/bell.svg',
  './line-icons/check.svg',
  './line-icons/check2.svg',
  './line-icons/clock.svg',
  './line-icons/coin.svg',
  './line-icons/copy.svg',
  './line-icons/dice.svg',
  './line-icons/heart.svg',
  './line-icons/heartOn.svg',
  './line-icons/help.svg',
  './line-icons/info.svg',
  './line-icons/level.svg',
  './line-icons/list.svg',
  './line-icons/people.svg',
  './line-icons/play.svg',
  './line-icons/search.svg',
  './line-icons/share.svg',
  './line-icons/sound.svg',
  './line-icons/tip.svg',
  './line-icons/warn.svg',
  './line-icons/x.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => {
      return Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          fetch(new Request(url, { cache: 'reload' }))
            .then((res) => {
              if (res && res.ok) return cache.put(new URL(url, self.registration.scope).href, res);
            })
            .catch(() => {})
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('nakol-eh-bokra-') && k !== CACHE_VERSION && k !== ASSET_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isFontRequest(url) {
  return (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  );
}

function isStaticImageOrFont(request, url) {
  if (isFontRequest(url)) return true;
  const p = url.pathname.toLowerCase();
  return (
    p.endsWith('.webp') ||
    p.endsWith('.png') ||
    p.endsWith('.jpg') ||
    p.endsWith('.jpeg') ||
    p.endsWith('.svg') ||
    p.endsWith('.woff2') ||
    p.endsWith('.woff')
  );
}

function normalizedKey(url) {
  return url.origin + url.pathname;
}

function fetchWithTimeout(request, ms) {
  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
      reject(new Error('timeout'));
    }, ms);
    fetch(request, { signal: controller.signal })
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function cacheFirst(request, cacheName, keyUrl) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(keyUrl || request);
  if (cached) return cached;
  const coreCache = await caches.open(CACHE_VERSION);
  const coreCached = await coreCache.match(keyUrl || request);
  if (coreCached) return coreCached;

  const res = await fetch(request);
  if (res && (res.ok || res.type === 'opaque')) {
    cache.put(keyUrl || request, res.clone()).catch(() => {});
  }
  return res;
}

async function networkFirst(request, cacheKeyUrl, timeoutMs, fallbackUrl) {
  const cache = await caches.open(CACHE_VERSION);
  try {
    const res = await fetchWithTimeout(request, timeoutMs);
    if (res && res.ok) {
      cache.put(cacheKeyUrl, res.clone()).catch(() => {});
      return res;
    }
    throw new Error('bad-status');
  } catch (err) {
    const cached = await cache.match(cacheKeyUrl);
    if (cached) return cached;
    if (fallbackUrl) {
      const fb = await cache.match(fallbackUrl);
      if (fb) return fb;
    }
    throw err;
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;

  if (!sameOrigin && !isFontRequest(url)) return;

  // Cache-first for images, SVGs, and fonts
  if (isStaticImageOrFont(req, url)) {
    if (isFontRequest(url)) {
      event.respondWith(
        caches.open(ASSET_CACHE).then(async (cache) => {
          const cached = await cache.match(req);
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          });
        })
      );
      return;
    }
    const key = normalizedKey(url);
    event.respondWith(
      cacheFirst(req, ASSET_CACHE, key).catch(() => new Response('', { status: 504 }))
    );
    return;
  }

  // Only handle same-origin HTML/JS/CSS/JSON network-first
  if (!sameOrigin) return;

  const cleanKey = normalizedKey(url);
  const scopeBase = self.registration.scope;

  if (req.mode === 'navigate') {
    const fallback = url.pathname.endsWith('/v1/') || url.pathname.endsWith('/v1/index.html')
      ? new URL('./v1/index.html', scopeBase).href
      : new URL('./index.html', scopeBase).href;
    event.respondWith(networkFirst(req, cleanKey, 3500, fallback));
    return;
  }

  const p = url.pathname.toLowerCase();
  if (p.endsWith('.json') || p.endsWith('.js') || p.endsWith('.css') || p.endsWith('.html')) {
    event.respondWith(
      networkFirst(req, cleanKey, 3500).catch(() =>
        new Response('{"offline":true}', {
          status: 503,
          headers: { 'Content-Type': 'application/json; charset=utf-8' }
        })
      )
    );
  }
});
