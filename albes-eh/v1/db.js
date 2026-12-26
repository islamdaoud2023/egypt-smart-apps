/* IndexedDB + safe localStorage layer for البس ايه (albes-eh v1)
 * Photos are stored ONLY in IndexedDB (never localStorage).
 */
(function (global) {
  'use strict';

  const DB_NAME = 'albes_eh_db';
  const DB_VERSION = 1;
  const STORE_ITEMS = 'items';

  const KEYS = {
    PREFS: 'albes_eh_prefs',
    SAVED: 'albes_eh_saved',
    WEARS: 'albes_eh_wears',
    PLAN: 'albes_eh_plan',
    WEATHER: 'albes_eh_weather',
    PACK_CHECKS: 'albes_eh_pack_checks',
    CLOUD_PREFIX: 'albes_eh_cloud_',
    OVERRIDE_PREFIX: 'albes-eh:admin_override:',
    APK_FLAG: 'albes_eh_apk'
  };

  let dbPromise = null;
  let memoryItems = null; // Fallback ONLY if IndexedDB is completely unavailable

  function lsGet(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (raw === null || raw === undefined) return fallback;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function lsGetRaw(key) {
    try {
      return global.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function lsSet(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function lsRemove(key) {
    try {
      global.localStorage.removeItem(key);
      return true;
    } catch (_) {
      return false;
    }
  }

  function detectApkMode() {
    try {
      const params = new URLSearchParams(global.location.search);
      if (params.get('apk') === '1') {
        global.sessionStorage.setItem(KEYS.APK_FLAG, '1');
        return true;
      }
      return global.sessionStorage.getItem(KEYS.APK_FLAG) === '1';
    } catch (_) {
      try {
        return new URLSearchParams(global.location.search).get('apk') === '1';
      } catch (__) {
        return false;
      }
    }
  }

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      if (!global.indexedDB) {
        memoryItems = memoryItems || [];
        resolve(null);
        return;
      }
      try {
        const req = global.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_ITEMS)) {
            const store = db.createObjectStore(STORE_ITEMS, { keyPath: 'id' });
            store.createIndex('type', 'type', { unique: false });
            store.createIndex('sample', 'sample', { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          memoryItems = memoryItems || [];
          resolve(null);
        };
      } catch (_) {
        memoryItems = memoryItems || [];
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function getAllItems() {
    const db = await open();
    if (!db) return (memoryItems || []).slice();
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_ITEMS, 'readonly');
        const store = tx.objectStore(STORE_ITEMS);
        const req = store.getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      } catch (_) {
        resolve([]);
      }
    });
  }

  async function putItem(item) {
    const db = await open();
    if (!db) {
      memoryItems = memoryItems || [];
      const idx = memoryItems.findIndex((x) => x.id === item.id);
      if (idx >= 0) memoryItems[idx] = item;
      else memoryItems.push(item);
      return item;
    }
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_ITEMS, 'readwrite');
        tx.objectStore(STORE_ITEMS).put(item);
        tx.oncomplete = () => resolve(item);
        tx.onerror = () => reject(tx.error || new Error('db_put_failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  async function bulkPutItems(items) {
    const db = await open();
    if (!db) {
      memoryItems = memoryItems || [];
      for (const item of items) {
        const idx = memoryItems.findIndex((x) => x.id === item.id);
        if (idx >= 0) memoryItems[idx] = item;
        else memoryItems.push(item);
      }
      return true;
    }
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_ITEMS, 'readwrite');
        const store = tx.objectStore(STORE_ITEMS);
        for (const item of items) store.put(item);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error || new Error('db_bulk_failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  async function deleteItem(id) {
    const db = await open();
    if (!db) {
      memoryItems = (memoryItems || []).filter((x) => x.id !== id);
      return true;
    }
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_ITEMS, 'readwrite');
        tx.objectStore(STORE_ITEMS).delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error || new Error('db_del_failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  async function deleteSampleItems() {
    const all = await getAllItems();
    const samples = all.filter((x) => x && x.sample);
    if (!samples.length) return 0;
    const db = await open();
    if (!db) {
      memoryItems = all.filter((x) => !x || !x.sample);
      return samples.length;
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_ITEMS, 'readwrite');
        const store = tx.objectStore(STORE_ITEMS);
        for (const s of samples) store.delete(s.id);
        tx.oncomplete = () => resolve(samples.length);
        tx.onerror = () => resolve(0);
      } catch (_) {
        resolve(0);
      }
    });
  }

  async function clearAllItems() {
    const db = await open();
    if (!db) {
      memoryItems = [];
      return true;
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_ITEMS, 'readwrite');
        tx.objectStore(STORE_ITEMS).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }

  function getPrefs() {
    const defaults = {
      gender: null, // 'women' | 'men' | null
      hijabPref: true,
      textSize: 'normal', // 'normal' | 'large'
      city: 'القاهرة',
      weatherOverride: null, // 'حر' | 'معتدل' | 'برد' | null
      weatherOverrideDate: null
    };
    const saved = lsGet(KEYS.PREFS, {});
    return Object.assign({}, defaults, saved && typeof saved === 'object' ? saved : {});
  }

  function savePrefs(prefs) {
    return lsSet(KEYS.PREFS, prefs);
  }

  function getSavedOutfits() {
    const list = lsGet(KEYS.SAVED, []);
    return Array.isArray(list) ? list : [];
  }

  function saveSavedOutfits(list) {
    return lsSet(KEYS.SAVED, Array.isArray(list) ? list : []);
  }

  function getWears() {
    const list = lsGet(KEYS.WEARS, []);
    return Array.isArray(list) ? list.slice(0, 30) : [];
  }

  function recordWear(entry) {
    const list = getWears();
    list.unshift(entry);
    const trimmed = list.slice(0, 30);
    lsSet(KEYS.WEARS, trimmed);
    return trimmed;
  }

  function getPlan() {
    const obj = lsGet(KEYS.PLAN, {});
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
  }

  function savePlan(plan) {
    return lsSet(KEYS.PLAN, plan && typeof plan === 'object' ? plan : {});
  }

  function getWeatherCache() {
    const obj = lsGet(KEYS.WEATHER, {});
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
  }

  function setWeatherCache(city, dateIso, maxC) {
    const cache = getWeatherCache();
    cache[city] = { date: dateIso, maxC: maxC };
    return lsSet(KEYS.WEATHER, cache);
  }

  function getCachedCloud(filename) {
    return lsGet(KEYS.CLOUD_PREFIX + filename, null);
  }

  function setCachedCloud(filename, data) {
    return lsSet(KEYS.CLOUD_PREFIX + filename, data);
  }

  function getAdminOverride(filename) {
    const raw = lsGetRaw(KEYS.OVERRIDE_PREFIX + filename);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function getPackChecks() {
    const obj = lsGet(KEYS.PACK_CHECKS, {});
    return obj && typeof obj === 'object' ? obj : {};
  }

  function savePackChecks(obj) {
    return lsSet(KEYS.PACK_CHECKS, obj || {});
  }

  function buildBackupObject(items) {
    return {
      app: 'albes-eh',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      prefs: getPrefs(),
      items: items || [],
      savedOutfits: getSavedOutfits(),
      wearHistory: getWears(),
      weekPlan: getPlan()
    };
  }

  async function restoreBackupObject(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('invalid_backup');
    }
    if (data.app && data.app !== 'albes-eh') {
      throw new Error('wrong_app');
    }
    if (!Array.isArray(data.items)) {
      throw new Error('missing_items');
    }
    const cleanItems = data.items
      .filter((it) => it && typeof it.id === 'string' && typeof it.type === 'string' && typeof it.colour_ar === 'string')
      .map((it) => ({
        id: it.id,
        type: it.type,
        colour_ar: it.colour_ar,
        hex: typeof it.hex === 'string' ? it.hex : '#8b8b8b',
        photo: typeof it.photo === 'string' ? it.photo : '',
        originalPhoto: typeof it.originalPhoto === 'string' ? it.originalPhoto : '',
        cutout: !!it.cutout,
        sample: !!it.sample,
        addedAt: typeof it.addedAt === 'number' ? it.addedAt : Date.now()
      }));

    await clearAllItems();
    if (cleanItems.length) {
      await bulkPutItems(cleanItems);
    }
    if (data.prefs && typeof data.prefs === 'object') {
      const merged = Object.assign({}, getPrefs(), data.prefs);
      savePrefs(merged);
    }
    if (Array.isArray(data.savedOutfits)) {
      saveSavedOutfits(data.savedOutfits);
    }
    if (Array.isArray(data.wearHistory)) {
      lsSet(KEYS.WEARS, data.wearHistory.slice(0, 30));
    }
    if (data.weekPlan && typeof data.weekPlan === 'object') {
      savePlan(data.weekPlan);
    }
    return cleanItems.length;
  }

  global.AlbesDB = {
    open,
    getAllItems,
    putItem,
    bulkPutItems,
    deleteItem,
    deleteSampleItems,
    clearAllItems,
    getPrefs,
    savePrefs,
    getSavedOutfits,
    saveSavedOutfits,
    getWears,
    recordWear,
    getPlan,
    savePlan,
    getWeatherCache,
    setWeatherCache,
    getCachedCloud,
    setCachedCloud,
    getAdminOverride,
    getPackChecks,
    savePackChecks,
    detectApkMode,
    buildBackupObject,
    restoreBackupObject,
    lsRemove,
    KEYS
  };
})(window);
