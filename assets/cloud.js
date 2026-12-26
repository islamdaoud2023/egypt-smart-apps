/* =====================================================================
   assets/cloud.js — Cloud Sync Engine, Live GitHub Publisher, & Local DB
   ===================================================================== */
(function (global) {
  'use strict';

  const REPO_OWNER = 'islamdaoud2023';
  const REPO_NAME = 'egypt-smart-apps';
  const REPO_BRANCH = 'gh-pages';
  const STORE_PATH = 'data/cloud-store.json';

  const KEYS = {
    CACHE: 'egypt_apps_cloud_cache_v1',
    PREVIEW: 'egypt_apps_admin_preview_v1',
    PAT: 'egypt_apps_gh_pat_v1',
    CHECKLISTS: 'safarty_checklists_v1',
    FAV_RECIPES: 'matbakhy_favorites_v1',
    SELECTED_ING: 'matbakhy_selected_ing_v1',
    SAVED_OUTFITS: 'dolabi_saved_outfits_v1'
  };

  const syncChannel = typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('egypt_cloud_sync')
    : null;

  function detectBasePrefix() {
    const p = global.location.pathname;
    const marker = `/${REPO_NAME}`;
    const idx = p.indexOf(marker);
    if (idx !== -1) return marker;
    return '';
  }

  const BASE_PREFIX = detectBasePrefix();

  function isApkMode() {
    const params = new URLSearchParams(global.location.search);
    return params.get('apk') === '1' || global.EGYPT_APK_MODE === true;
  }

  function applyApkMode() {
    if (isApkMode()) {
      document.body.classList.add('apk-mode');
    }
  }

  function readJson(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  async function fetchWithTimeout(url, options, ms = 6500) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function loadCloudStore({ preferNetwork = true } = {}) {
    // 1. Admin preview override (if active on this browser)
    const preview = readJson(KEYS.PREVIEW, null);
    if (preview && preview.appConfigs) {
      return { store: preview, source: 'preview', syncedAt: preview.updatedAt || new Date().toISOString() };
    }

    const cached = readJson(KEYS.CACHE, null);

    if (preferNetwork) {
      // 2. GitHub Contents API raw (reflects admin publishes in ~1–2 seconds!)
      const apiUrl = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${STORE_PATH}?ref=${REPO_BRANCH}&_t=${Date.now()}`;
      try {
        const res = await fetchWithTimeout(apiUrl, {
          cache: 'no-store',
          headers: { Accept: 'application/vnd.github.raw+json' }
        }, 5500);
        if (res.ok) {
          const data = await res.json();
          if (data && data.appConfigs) {
            writeJson(KEYS.CACHE, data);
            return { store: data, source: 'cloud_live', syncedAt: data.updatedAt || new Date().toISOString() };
          }
        }
      } catch (_) {
        // Fallback below
      }

      // 3. GitHub Pages / local static CDN fallback
      const cdnUrl = `${BASE_PREFIX}/${STORE_PATH}?_t=${Date.now()}`;
      try {
        const res = await fetchWithTimeout(cdnUrl, { cache: 'no-store' }, 5500);
        if (res.ok) {
          const data = await res.json();
          if (data && data.appConfigs) {
            writeJson(KEYS.CACHE, data);
            return { store: data, source: 'cloud_cdn', syncedAt: data.updatedAt || new Date().toISOString() };
          }
        }
      } catch (_) {
        // Offline cache fallback below
      }
    }

    if (cached && cached.appConfigs) {
      return { store: cached, source: 'offline_cache', syncedAt: cached.updatedAt || '' };
    }

    // Final minimal fallback to avoid crash
    throw new Error('تعذر تحميل البيانات حاليًا. اتأكد من اتصال الإنترنت وجرب تاني.');
  }

  function hasPreviewOverride() {
    return Boolean(readJson(KEYS.PREVIEW, null));
  }

  function savePreviewOverride(store) {
    store.updatedAt = new Date().toISOString();
    writeJson(KEYS.PREVIEW, store);
    if (syncChannel) syncChannel.postMessage({ type: 'store_updated', source: 'preview' });
  }

  function clearPreviewOverride() {
    try { global.localStorage.removeItem(KEYS.PREVIEW); } catch (_) {}
    if (syncChannel) syncChannel.postMessage({ type: 'store_updated', source: 'clear_preview' });
  }

  function getSavedToken() {
    try { return global.localStorage.getItem(KEYS.PAT) || ''; } catch (_) { return ''; }
  }

  function saveToken(token) {
    try {
      if (token) global.localStorage.setItem(KEYS.PAT, token.trim());
      else global.localStorage.removeItem(KEYS.PAT);
    } catch (_) {}
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  async function publishToGitHub(store, token, commitMessage) {
    const cleanToken = (token || getSavedToken()).trim();
    if (!cleanToken) {
      throw new Error('اكتب مفتاح النشر (GitHub Token) الأول عشان ننشر التعديل لكل الموبايلات.');
    }

    const updated = {
      ...store,
      updatedAt: new Date().toISOString()
    };

    const apiBase = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${STORE_PATH}`;
    const headers = {
      Authorization: `Bearer ${cleanToken}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json'
    };

    // Fetch current SHA
    const getRes = await fetch(`${apiBase}?ref=${REPO_BRANCH}&_t=${Date.now()}`, { headers, cache: 'no-store' });
    if (!getRes.ok) {
      if (getRes.status === 401 || getRes.status === 403) {
        throw new Error('مفتاح النشر غير صالح أو ملوش صلاحية تعديل الملفات (Contents: Read & Write).');
      }
      throw new Error('تعذر قراءة الملف السحابي الحالي من GitHub.');
    }
    const meta = await getRes.json();
    const contentJson = JSON.stringify(updated, null, 2) + '\n';

    const putRes = await fetch(apiBase, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: commitMessage || 'Update cloud-store.json from Cloud Admin Studio',
        content: utf8ToBase64(contentJson),
        sha: meta.sha,
        branch: REPO_BRANCH
      })
    });

    if (!putRes.ok) {
      const errData = await putRes.json().catch(() => ({}));
      throw new Error(errData.message || 'فشل النشر السحابي. اتأكد من صلاحية المفتاح وجرب تاني.');
    }

    writeJson(KEYS.CACHE, updated);
    clearPreviewOverride();
    if (syncChannel) syncChannel.postMessage({ type: 'store_updated', source: 'cloud_live' });
    return updated;
  }

  // ---------------- IndexedDB for Dolabi Private Wardrobe ----------------
  const IDB_NAME = 'dolabi_wardrobe_db';
  const IDB_STORE = 'items';

  function openWardrobeDb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error('المتصفح لا يدعم حفظ الصور محليًا'));
        return;
      }
      const req = global.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function getWardrobeItems() {
    try {
      const db = await openWardrobeDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.getAll();
        req.onsuccess = () => {
          const items = (req.result || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          resolve(items);
        };
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return [];
    }
  }

  async function saveWardrobeItem(item) {
    const db = await openWardrobeDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(item);
      tx.oncomplete = () => resolve(item);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function deleteWardrobeItem(id) {
    const db = await openWardrobeDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  // ---------------- Shared UI Utilities ----------------
  function escapeHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatEgp(num) {
    const n = Math.round(Number(num) || 0);
    return n.toLocaleString('en-US') + ' جنيه';
  }

  let toastTimer = null;
  function showToast(msg) {
    let el = document.getElementById('app-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'app-toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function speakArabic(text) {
    if (!('speechSynthesis' in global)) {
      showToast('جهازك لا يدعم القراءة الصوتية حاليًا');
      return false;
    }
    try {
      global.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ar-EG';
      utter.rate = 0.94;
      const voices = global.speechSynthesis.getVoices() || [];
      const arVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ar-eg'))
        || voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ar'));
      if (arVoice) utter.voice = arVoice;
      global.speechSynthesis.speak(utter);
      showToast('جاري القراءة الصوتية...');
      return true;
    } catch (_) {
      showToast('تعذر تشغيل الصوت دلوقتي');
      return false;
    }
  }

  function stopSpeaking() {
    if ('speechSynthesis' in global) {
      try { global.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function renderStudioBar(activeKey) {
    const holder = document.getElementById('studio-bar-mount');
    if (!holder || isApkMode()) return;
    const links = [
      { key: 'hub', href: `${BASE_PREFIX}/`, label: 'المنصة' },
      { key: 'dolabi', href: `${BASE_PREFIX}/dolabi/`, label: 'دولابي' },
      { key: 'safarty', href: `${BASE_PREFIX}/safarty/`, label: 'سفرتي' },
      { key: 'matbakhy', href: `${BASE_PREFIX}/matbakhy/`, label: 'مطبخي' },
      { key: 'admin', href: `${BASE_PREFIX}/admin/`, label: 'لوحة التحكم' }
    ];
    holder.innerHTML = `
      <header class="studio-bar">
        <div class="studio-bar-inner">
          <a href="${BASE_PREFIX}/" class="studio-brand">
            <span class="studio-brand-mark">م</span>
            <span>تطبيقاتي المصرية</span>
          </a>
          <nav class="studio-nav" aria-label="التنقل بين التطبيقات">
            ${links.map((l) => `
              <a href="${l.href}" class="studio-link ${l.key === activeKey ? 'active' : ''}">${l.label}</a>
            `).join('')}
          </nav>
        </div>
      </header>
    `;
  }

  function renderDynamicModules(container, store, appId) {
    if (!container || !store || !Array.isArray(store.dynamicModules)) return;
    const mods = store.dynamicModules
      .filter((m) => m && m.appId === appId && m.active !== false)
      .sort((a, b) => (Number(a.sortOrder) || 99) - (Number(b.sortOrder) || 99));

    if (!mods.length) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML = mods.map((m) => {
      const title = escapeHtml(m.titleAr || '');
      const body = escapeHtml(m.bodyAr || '');
      const icon = escapeHtml(m.icon || '✨');
      const items = Array.isArray(m.items) ? m.items.filter(Boolean) : [];

      if (m.type === 'checklist_card') {
        return `
          <div class="card">
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
              <span style="font-size:1.3rem;">${icon}</span>
              <h3>${title}</h3>
            </div>
            ${body ? `<p class="text-muted text-sm">${body}</p>` : ''}
            <ul class="dynamic-checklist">
              ${items.map((it) => `<li><span style="color:var(--success);font-weight:800;">✓</span><span>${escapeHtml(it)}</span></li>`).join('')}
            </ul>
          </div>
        `;
      }

      if (m.type === 'highlight_grid') {
        return `
          <div class="card">
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
              <span style="font-size:1.3rem;">${icon}</span>
              <h3>${title}</h3>
            </div>
            ${body ? `<p class="text-muted text-sm">${body}</p>` : ''}
            <div class="dynamic-highlight-grid">
              ${items.map((it) => `<div class="dynamic-highlight-item">${escapeHtml(it)}</div>`).join('')}
            </div>
          </div>
        `;
      }

      return `
        <div class="dynamic-module-banner">
          <div class="dynamic-module-icon">${icon}</div>
          <div>
            <h3>${title}</h3>
            ${body ? `<p class="text-muted text-sm mt-1">${body}</p>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  function renderSyncPillLabel(source) {
    if (source === 'preview') return { text: 'معاينة تعديلاتك', offline: false };
    if (source === 'cloud_live' || source === 'cloud_cdn') return { text: 'محدّث تلقائيًا', offline: false };
    return { text: 'وضع بدون إنترنت', offline: true };
  }

  function onCloudUpdate(callback) {
    if (syncChannel) {
      syncChannel.addEventListener('message', (ev) => {
        if (ev.data && ev.data.type === 'store_updated') callback();
      });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') callback();
    });
  }

  global.EgyptCloud = {
    REPO_OWNER,
    REPO_NAME,
    REPO_BRANCH,
    STORE_PATH,
    BASE_PREFIX,
    KEYS,
    isApkMode,
    applyApkMode,
    readJson,
    writeJson,
    loadCloudStore,
    hasPreviewOverride,
    savePreviewOverride,
    clearPreviewOverride,
    getSavedToken,
    saveToken,
    publishToGitHub,
    getWardrobeItems,
    saveWardrobeItem,
    deleteWardrobeItem,
    escapeHtml,
    formatEgp,
    showToast,
    speakArabic,
    stopSpeaking,
    renderStudioBar,
    renderDynamicModules,
    renderSyncPillLabel,
    onCloudUpdate
  };
})(window);
