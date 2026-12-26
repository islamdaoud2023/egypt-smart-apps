/* البس ايه (albes-eh v1) — Main Application Controller */
(function () {
  'use strict';

  const DB = window.AlbesDB;
  const I18N = window.AlbesI18N;
  const Vision = window.AlbesVision;
  const Matcher = window.AlbesMatcher;
  const Share = window.AlbesShare;

  /* Exact thin-line SVG markup from ../line-icons/*.svg (inherits currentColor) */
  const ICONS = {
    'back': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 6l6 6-6 6"/></svg>',
    'fwd': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6l-6 6 6 6"/></svg>',
    'today': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    'closet': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="3.5" width="15" height="17" rx="1.5"/><path d="M12 3.5v17M10 11v2M14 11v2"/></svg>',
    'plus': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6v12M6 12h12"/></svg>',
    'saved': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10v16l-5-3.6L7 20z"/></svg>',
    'savedF': '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M7 4h10v16l-5-3.6L7 20z"/></svg>',
    'set': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h10M18 8h2M4 16h2M10 16h10"/><circle cx="16" cy="8" r="2"/><circle cx="8" cy="16" r="2"/></svg>',
    'cam': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5h3.2l1.6-2.5h6.4l1.6 2.5H20v10H4z"/><circle cx="12" cy="13.3" r="3.3"/></svg>',
    'pics': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="14" rx="1"/><path d="M3.5 16l5-4.5 4 3.5 3-2.5 5 4"/><circle cx="15.5" cy="9.5" r="1.3"/></svg>',
    'check': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 12.5l4 4L18.5 7.5"/></svg>',
    'find': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>',
    'share': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M6 12v7h12v-7"/></svg>',
    'sun': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.5"/><path d="M12 3.5v1.8M12 18.7v1.8M3.5 12h1.8M18.7 12h1.8"/></svg>',
    'swap': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9h12.5l-3-3M19 15H6.5l3 3"/></svg>',
    'bag': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 8.5h13l-1 11.5h-11z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/></svg>',
    'x': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7l10 10M17 7L7 17"/></svg>'
  };

  function icon(name) {
    return `<span class="ico" aria-hidden="true">${ICONS[name] || ''}</span>`;
  }

  const state = {
    apkMode: false,
    data: {
      settings: null,
      types: null,
      colours: null,
      rules: null,
      places: null,
      cities: null,
      samples: null,
      shopping: null,
      femWords: null,
      wording: null
    },
    engine: null,
    prefs: DB.getPrefs(),
    items: [],
    saved: DB.getSavedOutfits(),
    wears: DB.getWears(),
    plan: DB.getPlan(),
    activeTab: 'today', // 'today' | 'wardrobe' | 'saved'
    selectedPlace: null,
    outfitIndex: 0,
    customOutfit: null, // For saved-outfit view or single-piece swap override
    customOutfitKind: null, // 'saved' | 'planned' | 'swapped'
    newPieceFilterId: null,
    wardrobeFilter: 'all',
    wardrobeSearch: '',
    weather: {
      city: null,
      tempC: null,
      source: 'season', // 'live' | 'cache' | 'loading' | 'season' | 'manual'
      bucket: 'معتدل'
    },
    weatherReqId: 0,
    weatherAbort: null,
    lastSettingsCheck: 0,
    sheetStack: [], // Array of { kind, data }
    suppressPopCount: 0,
    addDraft: null,
    packState: { days: 3, place: 'خروجة' },
    toastTimer: null,
    toastActionFn: null,
    pendingDeleteSaved: null,
    screen: 'splash' // 'splash' | 'welcome' | 'app' | 'offline'
  };

  const els = {};

  function cacheDom() {
    els.splash = document.getElementById('splash');
    els.offlineInit = document.getElementById('offline-init');
    els.btnRetryInit = document.getElementById('btn-retry-init');
    els.welcome = document.getElementById('welcome');
    els.welcomeLogo = document.getElementById('welcome-logo');
    els.app = document.getElementById('app');
    els.btnHeaderBack = document.getElementById('btn-header-back');
    els.headerLogo = document.getElementById('header-logo');
    els.btnOpenSettings = document.getElementById('btn-open-settings');
    els.cloudBanner = document.getElementById('cloud-banner');
    els.viewToday = document.getElementById('view-today');
    els.viewWardrobe = document.getElementById('view-wardrobe');
    els.viewSaved = document.getElementById('view-saved');
    els.bottomNav = document.getElementById('bottom-nav');
    els.btnNavAdd = document.getElementById('btn-nav-add');
    els.navAddLabel = document.getElementById('nav-add-label');
    els.btnNavSaved = document.getElementById('btn-nav-saved');
    els.sheetBackdrop = document.getElementById('sheet-backdrop');
    els.sheetRoot = document.getElementById('sheet-root');
    els.toast = document.getElementById('toast');
    els.toastText = document.getElementById('toast-text');
    els.toastAction = document.getElementById('toast-action');
    els.inputCamera = document.getElementById('input-camera');
    els.inputGallery = document.getElementById('input-gallery');
    els.inputBackup = document.getElementById('input-backup');
  }

  function hydrateStaticIcons() {
    document.querySelectorAll('.ico[data-ico]').forEach((el) => {
      const k = el.getAttribute('data-ico');
      if (ICONS[k]) el.innerHTML = ICONS[k];
    });
  }

  function resolveImg(path) {
    if (!path) return '';
    const s = String(path);
    if (s.startsWith('data:') || s.startsWith('blob:') || s.startsWith('http://') || s.startsWith('https://')) {
      return s;
    }
    const base = s.split('/').pop();
    return `../img/${base}`;
  }

  function featureEnabled(key) {
    const f = state.data.settings && state.data.settings.features;
    if (!f || !Object.prototype.hasOwnProperty.call(f, key)) return true; // missing key = on
    return f[key] !== false;
  }

  function isHijabActive() {
    return state.prefs.gender === 'women' && featureEnabled('hijab') && state.prefs.hijabPref !== false;
  }

  function ownItems() {
    return state.items.filter((it) => !it.sample);
  }

  function hasSampleItems() {
    return state.items.some((it) => !!it.sample);
  }

  function visibleTypes(includeAccessories) {
    const g = state.prefs.gender === 'men' ? 'men' : 'women';
    const list = (state.data.types && Array.isArray(state.data.types.types)) ? state.data.types.types : [];
    return list.filter((ty) => {
      if (g === 'women' && !ty.name_women) return false;
      if (g === 'men' && !ty.name_men) return false;
      if (ty.id === 'hijab' && !isHijabActive()) return false;
      if (includeAccessories === false && ty.accessory) return false;
      return true;
    });
  }

  function typeLabel(typeId, shortMode) {
    const ty = state.engine && state.engine.typeMap.get(typeId);
    if (!ty) return typeId;
    if (shortMode) return ty.short || (state.prefs.gender === 'men' ? ty.name_men : ty.name_women) || typeId;
    return (state.prefs.gender === 'men' ? ty.name_men : ty.name_women) || ty.short || typeId;
  }

  function itemLabel(item) {
    if (!item) return '';
    const isMen = state.prefs.gender === 'men';
    const naturalNames = isMen
      ? {
          top: 'قميص', bottom: 'بنطلون', layer: 'جاكيت', shoes: 'جزمة',
          bag: 'شنطة', watch: 'ساعة', belt: 'حزام', cap: 'كاب', scarf: 'كوفية', glasses: 'نضارة'
        }
      : {
          top: 'بلوزة', bottom: 'جيبة/بنطلون', dress: 'فستان', layer: 'جاكيت', hijab: 'طرحة',
          shoes: 'جزمة', bag: 'شنطة', watch: 'ساعة', necklace: 'سلسلة', belt: 'حزام',
          cap: 'كاب', scarf: 'سكارف', glasses: 'نضارة'
        };
    const tyName = naturalNames[item.type] || typeLabel(item.type, true);
    const col = I18N.colourLabel(item.colour_ar, item.type, state.prefs.gender);
    return `${tyName} ${col}`;
  }

  function itemLongLabel(item) {
    if (!item) return '';
    const tyName = typeLabel(item.type, false);
    const col = I18N.colourLabel(item.colour_ar, item.type, state.prefs.gender);
    return `${tyName} ${col}`;
  }

  function prefersReducedMotion() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (_) {
      return false;
    }
  }

  /* Cloud JSON loader with admin preview override + 4s timeout + cache fallback */
  async function loadCloudJson(filename, timeoutMs = 4000) {
    const override = DB.getAdminOverride(filename);
    if (override !== null) {
      return override;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(`../data/${filename}?t=${Date.now()}`, {
        cache: 'no-store',
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!resp.ok) throw new Error('http_' + resp.status);
      const json = await resp.json();
      DB.setCachedCloud(filename, json);
      return json;
    } catch (_) {
      clearTimeout(timer);
      const cached = DB.getCachedCloud(filename);
      if (cached !== null) return cached;
      return null;
    }
  }

  async function loadAllData() {
    const files = [
      ['settings', 'app-settings.json'],
      ['types', 'clothes-types.json'],
      ['colours', 'colours.json'],
      ['rules', 'outfit-rules.json'],
      ['places', 'places.json'],
      ['cities', 'cities.json'],
      ['samples', 'sample-wardrobes.json'],
      ['shopping', 'shopping-suggestions.json'],
      ['femWords', 'feminine-words.json'],
      ['wording', 'interface-wording.json']
    ];

    const results = await Promise.all(files.map(([, fname]) => loadCloudJson(fname, 4000)));
    let loadedOk = true;
    files.forEach(([key], i) => {
      if (results[i] === null) {
        if (key === 'types' || key === 'colours' || key === 'rules') loadedOk = false;
      } else {
        state.data[key] = results[i];
      }
    });

    if (!loadedOk) return false;

    state.lastSettingsCheck = Date.now();
    state.data.settings = state.data.settings || { version: '15', banner: '', occasions: ['شغل', 'خروجة', 'مناسبة', 'البيت'], features: {}, stores: [] };
    state.data.places = Array.isArray(state.data.places) ? state.data.places : [];
    state.data.cities = Array.isArray(state.data.cities) ? state.data.cities : [{ name: 'القاهرة', lat: 30.04, lon: 31.24 }];

    I18N.loadDictionaries(state.data.wording, state.data.femWords, state.data.colours);
    state.engine = Matcher.createEngine({
      rules: state.data.rules,
      coloursData: state.data.colours,
      typesData: state.data.types,
      placesData: state.data.places
    });

    applyCloudChrome();
    return true;
  }

  function applyCloudChrome() {
    const s = state.data.settings || {};
    if (s.logo) {
      const src = resolveImg(s.logo);
      if (els.welcomeLogo) els.welcomeLogo.src = src;
      if (els.headerLogo) els.headerLogo.src = src;
    }
    if (s.banner && String(s.banner).trim()) {
      els.cloudBanner.textContent = String(s.banner).trim();
      els.cloudBanner.classList.remove('hidden');
    } else {
      els.cloudBanner.classList.add('hidden');
      els.cloudBanner.textContent = '';
    }

    // Apply text size preference (gated by features.bigText)
    const allowBig = featureEnabled('bigText');
    document.documentElement.classList.toggle('text-large', allowBig && state.prefs.textSize === 'large');

    // Toggle Saved tab visibility if switched off via cloud
    if (els.btnNavSaved) {
      els.btnNavSaved.classList.toggle('hidden', !featureEnabled('saved'));
      if (!featureEnabled('saved') && state.activeTab === 'saved') {
        state.activeTab = 'today';
      }
    }
  }

  async function recheckSettings() {
    if (Date.now() - state.lastSettingsCheck < 60000) return;
    state.lastSettingsCheck = Date.now();
    const fresh = await loadCloudJson('app-settings.json', 4000);
    if (!fresh) return;
    state.data.settings = fresh;
    applyCloudChrome();
    if (state.screen === 'app') renderAll();
  }

  /* Toast with optional Undo action (C10, C25) */
  function showToast(msg, actionLabel, actionFn, durationMs = 3400) {
    if (state.toastTimer) clearTimeout(state.toastTimer);
    els.toastText.textContent = msg;
    if (actionLabel && typeof actionFn === 'function') {
      els.toastAction.textContent = actionLabel;
      els.toastAction.classList.remove('hidden');
      state.toastActionFn = actionFn;
    } else {
      els.toastAction.classList.add('hidden');
      state.toastActionFn = null;
    }
    els.toast.classList.remove('hidden');
    state.toastTimer = setTimeout(() => hideToast(), durationMs);
  }

  function hideToast() {
    if (state.toastTimer) clearTimeout(state.toastTimer);
    els.toast.classList.add('hidden');
    state.toastActionFn = null;
  }

  /* Weather engine — Fixes Brief Faults #1 & #3!
   * Independent of features.occasions. Clears old city's temp IMMEDIATELY on city change.
   */
  function effectiveWeatherBucket() {
    const today = I18N.todayIso();
    if (state.prefs.weatherOverride && state.prefs.weatherOverrideDate === today) {
      return state.prefs.weatherOverride;
    }
    if (state.weather.city === state.prefs.city && typeof state.weather.tempC === 'number') {
      return state.engine.weatherBucketFromTemp(state.weather.tempC);
    }
    return state.engine.seasonBucket();
  }

  function refreshWeatherForCity(forceClear) {
    const cityName = state.prefs.city || 'القاهرة';
    const cities = state.data.cities || [];
    const cityObj = cities.find((c) => c.name === cityName) || cities[0];
    const today = I18N.todayIso();

    // Abort previous in-flight request to avoid race condition
    if (state.weatherAbort) {
      try { state.weatherAbort.abort(); } catch (_) {}
      state.weatherAbort = null;
    }

    const reqId = ++state.weatherReqId;

    // Small fault #1 fix: ALWAYS clear old city temperature immediately when city changes!
    if (forceClear || state.weather.city !== cityObj.name) {
      state.weather = {
        city: cityObj.name,
        tempC: null,
        source: 'loading',
        bucket: state.engine.seasonBucket()
      };
    }

    if (state.prefs.weatherOverride && state.prefs.weatherOverrideDate === today) {
      state.weather.bucket = state.prefs.weatherOverride;
    }

    // Check daily per-city cache
    const cache = DB.getWeatherCache();
    const cached = cache[cityObj.name];
    if (cached && cached.date === today && typeof cached.maxC === 'number') {
      state.weather = {
        city: cityObj.name,
        tempC: Math.round(cached.maxC),
        source: 'cache',
        bucket: state.engine.weatherBucketFromTemp(cached.maxC)
      };
      if (state.screen === 'app' && state.activeTab === 'today') renderToday();
      return;
    }

    if (!featureEnabled('realWeather')) {
      state.weather = {
        city: cityObj.name,
        tempC: null,
        source: 'season',
        bucket: state.engine.seasonBucket()
      };
      if (state.screen === 'app' && state.activeTab === 'today') renderToday();
      return;
    }

    // Fetch live Open-Meteo daily max
    const controller = new AbortController();
    state.weatherAbort = controller;
    const timer = setTimeout(() => controller.abort(), 4000);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(cityObj.lat)}&longitude=${encodeURIComponent(cityObj.lon)}&daily=temperature_2m_max&timezone=auto&forecast_days=1`;

    fetch(url, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error('weather_http_' + r.status);
        return r.json();
      })
      .then((json) => {
        clearTimeout(timer);
        if (reqId !== state.weatherReqId) return;
        const arr = json && json.daily && json.daily.temperature_2m_max;
        const val = Array.isArray(arr) ? Number(arr[0]) : NaN;
        if (!Number.isFinite(val)) throw new Error('weather_invalid');
        const rounded = Math.round(val);
        DB.setWeatherCache(cityObj.name, today, rounded);
        state.weather = {
          city: cityObj.name,
          tempC: rounded,
          source: 'live',
          bucket: state.engine.weatherBucketFromTemp(rounded)
        };
        if (state.screen === 'app' && state.activeTab === 'today') renderToday();
        refreshOpenWeatherSheet();
      })
      .catch(() => {
        clearTimeout(timer);
        if (reqId !== state.weatherReqId) return;
        // Strictly null tempC so old city temp is NEVER displayed beside new city name
        state.weather = {
          city: cityObj.name,
          tempC: null,
          source: 'season',
          bucket: state.engine.seasonBucket()
        };
        if (state.screen === 'app' && state.activeTab === 'today') renderToday();
        refreshOpenWeatherSheet();
      });
  }

  /* History & Back navigation (C3, C27) */
  function pushNavState(meta) {
    try {
      history.pushState(Object.assign({ albes: true, ts: Date.now() }, meta), '');
    } catch (_) {}
  }

  function openSheet(kind, data) {
    if (!state.toastActionFn) hideToast();
    state.sheetStack.push({ kind, data: data || {} });
    pushNavState({ layer: 'sheet', kind });
    renderActiveSheet();
  }

  function closeTopSheet(fromPopState) {
    if (!state.sheetStack.length) return;
    state.sheetStack.pop();
    if (!fromPopState) {
      state.suppressPopCount++;
      try {
        history.back();
      } catch (_) {
        state.suppressPopCount = Math.max(0, state.suppressPopCount - 1);
      }
    }
    renderActiveSheet();
  }

  function closeAllSheetsSilently() {
    const count = state.sheetStack.length;
    state.sheetStack = [];
    renderActiveSheet();
    if (count > 0) {
      state.suppressPopCount += count;
      try {
        history.go(-count);
      } catch (_) {
        state.suppressPopCount = Math.max(0, state.suppressPopCount - count);
      }
    }
  }

  function switchTab(tab, skipHistory) {
    if (tab === 'saved' && !featureEnabled('saved')) tab = 'today';
    if (tab === state.activeTab && state.screen === 'app') return;
    state.activeTab = tab;
    if (!skipHistory) {
      pushNavState({ layer: 'tab', tab });
    }
    renderAll();
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }

  function showWelcome(skipHistory) {
    state.screen = 'welcome';
    state.sheetStack = [];
    renderActiveSheet();
    els.app.classList.add('hidden');
    els.offlineInit.classList.add('hidden');
    els.welcome.classList.remove('hidden', 'is-leaving');
    // Ensure nothing is preselected (C2)
    els.welcome.querySelectorAll('.choice-btn').forEach((btn) => btn.classList.remove('is-selected'));
    if (!skipHistory) {
      pushNavState({ layer: 'welcome' });
    }
  }

  function enterApp(gender, skipFade) {
    state.prefs.gender = gender;
    DB.savePrefs(state.prefs);
    I18N.setGender(gender);
    state.selectedPlace = null;
    state.outfitIndex = 0;
    state.customOutfit = null;
    state.activeTab = 'today';
    state.screen = 'app';

    const finalize = () => {
      els.welcome.classList.add('hidden');
      els.welcome.classList.remove('is-leaving');
      els.app.classList.remove('hidden');
      pushNavState({ layer: 'app', tab: 'today' });
      refreshWeatherForCity(false);
      renderAll();
    };

    if (skipFade || prefersReducedMotion()) {
      finalize();
    } else {
      els.welcome.classList.add('is-leaving');
      setTimeout(finalize, 260);
    }
  }

  function handlePopState() {
    if (state.suppressPopCount > 0) {
      state.suppressPopCount--;
      return;
    }
    // 1. Always close open sheet first
    if (state.sheetStack.length > 0) {
      closeTopSheet(true);
      return;
    }
    // 2. If on secondary tab, return to Today
    if (state.screen === 'app' && state.activeTab !== 'today') {
      state.activeTab = 'today';
      renderAll();
      window.scrollTo({ top: 0 });
      return;
    }
    // 3. C3: While own wardrobe is empty (0 own pieces), Back returns to gender choice
    if (state.screen === 'app' && ownItems().length === 0) {
      showWelcome(true);
      return;
    }
  }

  /* Outfit computations */
  function currentOutfits() {
    if (!state.engine) return [];
    const weatherBucket = effectiveWeatherBucket();
    const list = state.engine.generateOutfits(state.items, {
      gender: state.prefs.gender,
      place: state.selectedPlace,
      weatherBucket,
      hijabEnabled: isHijabActive(),
      wornMemoryEnabled: featureEnabled('wornMemory'),
      wears: state.wears,
      filterPieceId: state.newPieceFilterId
    });
    return list;
  }

  function activeOutfitContext() {
    const outfits = currentOutfits();
    const todayIso = I18N.todayIso();
    const plannedToday = state.plan[todayIso];

    if (state.customOutfit) {
      return {
        outfit: state.customOutfit,
        outfits,
        title: state.customOutfitKind === 'saved'
          ? I18N.t('طقمك اللي اخترته', 'طقمك اللي اخترتيه')
          : state.customOutfitKind === 'planned'
            ? I18N.t('ده اللي خططته للنهارده', 'ده اللي خططتيه للنهارده')
            : I18N.t('اختيار مختلف', 'اختيار مختلف'),
        posText: outfits.length ? `${I18N.toArDigits(Math.min(state.outfitIndex + 1, outfits.length))} من ${I18N.toArDigits(outfits.length)}` : ''
      };
    }

    if (!state.selectedPlace && !state.newPieceFilterId && plannedToday && state.outfitIndex === 0 && Array.isArray(plannedToday.pieceIds)) {
      const rebuilt = state.engine.reconstructOutfitFromIds(plannedToday.pieceIds, state.items, {
        gender: state.prefs.gender,
        place: plannedToday.place || null,
        weatherBucket: effectiveWeatherBucket(),
        wears: state.wears,
        wornMemoryEnabled: featureEnabled('wornMemory')
      });
      if (rebuilt) {
        return {
          outfit: rebuilt,
          outfits,
          title: I18N.t('ده اللي خططته للنهارده', 'ده اللي خططتيه للنهارده'),
          posText: outfits.length ? `١ من ${I18N.toArDigits(outfits.length)}` : ''
        };
      }
    }

    if (!outfits.length) {
      return { outfit: null, outfits: [], title: '', posText: '' };
    }

    const idx = ((state.outfitIndex % outfits.length) + outfits.length) % outfits.length;
    state.outfitIndex = idx;
    const outfit = outfits[idx];
    const title = idx === 0
      ? 'أحسن طقم'
      : idx === 1
        ? 'اختيار حلو كمان'
        : 'اختيار مختلف';
    return {
      outfit,
      outfits,
      title,
      posText: `${I18N.toArDigits(idx + 1)} من ${I18N.toArDigits(outfits.length)}`
    };
  }

  function isOutfitSaved(outfit) {
    if (!outfit) return false;
    const key = outfit.key;
    return state.saved.some((s) => s.key === key);
  }

  /* Load sample wardrobe (C6) */
  async function loadSamples() {
    const g = state.prefs.gender === 'men' ? 'men' : 'women';
    const raw = (state.data.samples && Array.isArray(state.data.samples[g])) ? state.data.samples[g] : [];
    if (!raw.length) return;
    // Remove previous samples first so switching genders doesn't mix
    await DB.deleteSampleItems();
    const now = Date.now();
    const sampleItems = raw.map((row, idx) => ({
      id: `sample_${g}_${idx}_${row.type}`,
      type: row.type,
      colour_ar: row.colour_ar,
      hex: row.hex,
      photo: resolveImg(row.photo),
      originalPhoto: '',
      cutout: true,
      sample: true,
      addedAt: now - (raw.length - idx)
    }));
    await DB.bulkPutItems(sampleItems);
    state.items = await DB.getAllItems();
    state.outfitIndex = 0;
    state.customOutfit = null;
    state.newPieceFilterId = null;
    renderAll();
    if (state.sheetStack.length > 0) {
      showToast(I18N.t('دي هدوم تجريبية، جرّب براحتك', 'دي هدوم تجريبية، جرّبي براحتك'));
    }
  }

  /* Rendering */
  function renderHeaderAndNav() {
    const ownCount = ownItems().length;
    const showBack = ownCount === 0;
    els.btnHeaderBack.classList.toggle('hidden', !showBack);

    const addLabel = I18N.t('ضيف قطعة', 'ضيفي قطعة');
    els.navAddLabel.textContent = addLabel;
    els.btnNavAdd.setAttribute('aria-label', addLabel);

    els.bottomNav.querySelectorAll('.nav-btn[data-nav]').forEach((btn) => {
      const active = btn.dataset.nav === state.activeTab;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    els.viewToday.classList.toggle('hidden', state.activeTab !== 'today');
    els.viewWardrobe.classList.toggle('hidden', state.activeTab !== 'wardrobe');
    els.viewSaved.classList.toggle('hidden', state.activeTab !== 'saved');
  }

  function renderAll() {
    if (state.screen !== 'app') return;
    I18N.setGender(state.prefs.gender);
    renderHeaderAndNav();
    if (state.activeTab === 'today') renderToday();
    else if (state.activeTab === 'wardrobe') renderWardrobe();
    else if (state.activeTab === 'saved') renderSaved();
  }

  function weatherBarHtml() {
    if (!featureEnabled('weather')) return '';
    const today = I18N.todayIso();
    const cityName = state.prefs.city || 'القاهرة';
    const isManual = state.prefs.weatherOverride && state.prefs.weatherOverrideDate === today;
    const bucket = effectiveWeatherBucket();

    let labelHtml;
    if (isManual) {
      labelHtml = `<span>الجو: ${I18N.esc(bucket)}</span><span class="small-note">(${I18N.esc(cityName)})</span>`;
    } else if (state.weather.city === cityName && state.weather.source === 'loading') {
      labelHtml = `<span>${I18N.esc(cityName)}</span><span class="small-note">بنعرف الجو...</span>`;
    } else if (state.weather.city === cityName && typeof state.weather.tempC === 'number') {
      labelHtml = `<span>${I18N.esc(cityName)}</span><span class="weather-temp" dir="ltr">${I18N.toArDigits(state.weather.tempC)}°</span><span class="small-note">${I18N.esc(bucket)}</span>`;
    } else {
      // Failed fetch or season fallback: show season estimate, NEVER old city's temp!
      labelHtml = `<span>${I18N.esc(cityName)}</span><span class="small-note">الجو ${I18N.esc(bucket)}</span>`;
    }

    return `
      <button type="button" class="weather-bar" data-action="open-weather" aria-label="تغيير المدينة أو الجو">
        <span class="weather-main">${icon('sun')}${labelHtml}</span>
        <span class="weather-action">تغيير</span>
      </button>
    `;
  }

  function weekStripHtml() {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const iso = I18N.todayIso(i);
      const dObj = I18N.parseIsoLocal(iso);
      const planned = !!(state.plan[iso] && Array.isArray(state.plan[iso].pieceIds) && state.plan[iso].pieceIds.length);
      const lbl = I18N.dayLabel(iso);
      const num = I18N.toArDigits(dObj.getDate());
      days.push(`
        <button type="button" class="day-pill ${i === 0 ? 'is-today' : ''} ${planned ? 'is-planned' : ''}" data-action="open-day" data-iso="${iso}" aria-label="${I18N.esc(lbl)} ${num}${planned ? '، متخطط' : ''}">
          <span class="day-name">${I18N.esc(lbl)}</span>
          <span class="day-num">${num}</span>
          <span class="day-dot" aria-hidden="true"></span>
        </button>
      `);
    }
    return `<div class="week-strip" role="group" aria-label="خطة الأسبوع">${days.join('')}</div>`;
  }

  function placesGridHtml() {
    if (!featureEnabled('occasions')) return '';
    const occasions = (state.data.settings && Array.isArray(state.data.settings.occasions) && state.data.settings.occasions.length)
      ? state.data.settings.occasions
      : (state.data.places || []).map((p) => p.name);
    if (!occasions.length) return '';

    const cards = occasions.map((occ) => {
      const photo = resolveImg(state.engine.placePhoto(occ));
      const active = state.selectedPlace === occ;
      return `
        <button type="button" class="place-card ${active ? 'is-selected' : ''}" data-action="toggle-place" data-place="${I18N.esc(occ)}" aria-pressed="${active ? 'true' : 'false'}">
          <img src="${photo}" alt="" loading="lazy">
          <span>${I18N.esc(occ)}</span>
        </button>
      `;
    }).join('');

    return `
      <div>
        <div class="places-header">
          <h2 class="section-title">${I18N.t('رايح فين؟', 'رايحة فين؟')}</h2>
          ${state.selectedPlace ? `<button type="button" class="btn-link" data-action="clear-place">الكل</button>` : ''}
        </div>
        <div class="places-grid">${cards}</div>
      </div>
    `;
  }

  function progressGuideHtml() {
    const own = ownItems();
    const rulesProg = (state.data.rules && state.data.rules.wardrobe_progress_goals) || {};
    const limit = rulesProg.shown_until_own_pieces ?? 8;
    if (own.length >= limit) return '';

    const gKey = state.prefs.gender === 'men' ? 'men' : 'women';
    const rawGoals = rulesProg[gKey] || { top: 3, bottom: 2, shoes: 1 };
    const entries = Object.entries(rawGoals).filter(([typeId]) => !(typeId === 'hijab' && !isHijabActive()));

    const cells = entries.map(([typeId, target]) => {
      const count = own.filter((it) => it.type === typeId).length;
      const pct = Math.min(100, Math.round((count / target) * 100));
      const done = count >= target;
      return `
        <div class="progress-item">
          <div class="progress-item-top">
            <span>${I18N.esc(typeLabel(typeId, true))}</span>
            <span>${I18N.toArDigits(Math.min(count, target))} من ${I18N.toArDigits(target)}</span>
          </div>
          <div class="progress-track"><div class="progress-fill ${done ? 'is-done' : ''}" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join('');

    return `
      <section class="editorial-section" aria-label="دولابك بيكمل">
        <h2 class="section-title">دولابك بيكمل</h2>
        <div class="progress-list">${cells}</div>
      </section>
    `;
  }

  function shoppingSectionHtml() {
    if (!featureEnabled('shop')) return '';
    const suggestions = state.engine.rankShoppingSuggestions(state.items, state.data.shopping, {
      gender: state.prefs.gender,
      place: state.selectedPlace,
      weatherBucket: effectiveWeatherBucket(),
      hijabEnabled: isHijabActive()
    });
    if (!suggestions.length) return '';

    const rows = suggestions.map((s, idx) => {
      const impactText = s.added > 0
        ? (s.added === 1
          ? 'هتعملك طقم جديد مع هدومك'
          : s.added === 2
            ? 'هتعملك طقمين جداد مع هدومك'
            : s.added <= 10
              ? `هتعملك ${I18N.toArDigits(s.added)} أطقم جديدة مع هدومك`
              : `هتعملك ${I18N.toArDigits(s.added)} طقم جديد مع هدومك`)
        : 'قطعة أساسية تمشي مع حاجات كتير';
      const priceText = I18N.formatPrice(s.price);
      return `
        <button type="button" class="shop-row" data-action="open-shop" data-shop-idx="${idx}">
          <div class="shop-thumb"><img src="${resolveImg(s.photo)}" alt="" loading="lazy"></div>
          <div class="shop-meta">
            <span class="shop-label">${I18N.esc(s.label)}</span>
            <span class="shop-impact">${I18N.esc(impactText)}</span>
            <span class="shop-price">${I18N.esc(priceText)}</span>
          </div>
          ${icon('fwd')}
        </button>
      `;
    }).join('');

    state._lastShopList = suggestions;

    return `
      <section class="editorial-section" aria-label="كمّل دولابك">
        <div class="places-header">
          <h2 class="section-title">${I18N.t('كمّل دولابك', 'كمّلي دولابك')}</h2>
        </div>
        <div class="shop-list">${rows}</div>
      </section>
    `;
  }

  function renderToday() {
    const items = state.items;
    const ownCount = ownItems().length;

    // C5: Completely empty wardrobe state
    if (items.length === 0) {
      els.viewToday.innerHTML = `
        <div class="empty-state">
          <img src="${resolveImg('albes-eh_empty_wardrobe.webp')}" alt="دولاب خشب فاضي بشماعات" class="empty-photo">
          <h1 class="display-title">دولابك لسه فاضي</h1>
          <p class="muted-copy">${I18N.t('صوّر ٣ قطع أو أكتر: حاجة فوق، وحاجة تحت، وجزمة.', 'صوّري ٣ قطع أو أكتر: حاجة فوق، وحاجة تحت، وجزمة.')}</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary btn-block" data-action="add-piece">
              ${icon('cam')}
              <span>${I18N.t('صوّر أول قطعة', 'صوّري أول قطعة')}</span>
            </button>
            ${featureEnabled('demo') ? `
              <button type="button" class="btn btn-secondary btn-block" data-action="load-samples">
                <span>${I18N.t('جرّب بهدوم جاهزة', 'جرّبي بهدوم جاهزة')}</span>
              </button>
            ` : ''}
            <button type="button" class="btn-link" style="margin-inline:auto" data-action="change-gender-welcome">
              <span>${I18N.t('غيّر الاختيار', 'غيّري الاختيار')} (${state.prefs.gender === 'women' ? 'حريمي' : 'رجالي'})</span>
            </button>
          </div>
          ${weatherBarHtml()}
        </div>
      `;
      return;
    }

    const ctx = activeOutfitContext();
    const { outfit, outfits, title, posText } = ctx;

    // New piece filter pill (C20)
    let newPieceBanner = '';
    if (state.newPieceFilterId) {
      const np = state.items.find((x) => x.id === state.newPieceFilterId);
      if (np) {
        newPieceBanner = `
          <div class="filter-pill-row">
            <span>أطقم بـ ${I18N.esc(itemLabel(np))} ${I18N.t('اللي ضفتها', 'اللي ضفتيها')}</span>
            <button type="button" class="filter-pill-clear" data-action="clear-new-filter" aria-label="اعرض كل الأطقم">${icon('x')}</button>
          </div>
        `;
      } else {
        state.newPieceFilterId = null;
      }
    }

    // Main outfit card HTML
    let outfitCardHtml = '';
    if (!outfit) {
      const hasTop = items.some((x) => x.type === 'top');
      const hasBottom = items.some((x) => x.type === 'bottom');
      const needMsg = !hasTop && !hasBottom
        ? (state.prefs.gender === 'women' ? 'حاجة فوق وحاجة تحت، أو فستان' : 'حاجة فوق وحاجة تحت')
        : !hasTop ? typeLabel('top', false) : typeLabel('bottom', false);

      outfitCardHtml = `
        <div class="outfit-card" style="text-align:center">
          <h2 class="outfit-title">محتاجين قطعة كمان</h2>
          <p class="muted-copy">${I18N.t('عشان نعمل طقم، صوّر', 'عشان نعمل طقم، صوّري')} ${I18N.esc(needMsg)}.</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary btn-block" data-action="add-piece">${icon('cam')}<span>${I18N.t('صوّر قطعة', 'صوّري قطعة')}</span></button>
            ${state.newPieceFilterId ? `<button type="button" class="btn btn-secondary btn-block" data-action="clear-new-filter">${I18N.t('اعرض كل الأطقم', 'اعرضي كل الأطقم')}</button>` : ''}
            ${featureEnabled('demo') && !hasSampleItems() ? `<button type="button" class="btn btn-soft btn-block" data-action="load-samples">${I18N.t('جرّب بهدوم جاهزة', 'جرّبي بهدوم جاهزة')}</button>` : ''}
          </div>
        </div>
      `;
    } else {
      const mainCount = outfit.mainPieces.length;
      const gridClass = mainCount === 1 ? 'count-1' : mainCount === 3 ? 'count-3' : '';
      const tilesHtml = outfit.mainPieces.map((p) => `
        <button type="button" class="piece-tile" data-action="open-piece" data-piece-id="${I18N.esc(p.id)}" data-from-outfit="1" aria-label="${I18N.esc(itemLongLabel(p))}">
          <span class="piece-tile-img"><img src="${resolveImg(p.photo)}" alt="${I18N.esc(itemLongLabel(p))}"></span>
          <span class="piece-tile-cap">${I18N.esc(itemLabel(p))}</span>
        </button>
      `).join('');

      const dotSet = new Set();
      const dotsHtml = outfit.allPieces
        .filter((p) => {
          if (!p.hex || dotSet.has(p.hex)) return false;
          dotSet.add(p.hex);
          return true;
        })
        .map((p) => `<span class="colour-dot" style="background:${I18N.esc(p.hex)}" title="${I18N.esc(p.colour_ar)}"></span>`)
        .join('');

      const scorePct = Math.max(18, Math.min(100, Math.round(outfit.score * 100)));
      const saved = isOutfitSaved(outfit);

      const accHtml = (outfit.accessories && outfit.accessories.length) ? `
        <div class="accessories-section">
          <p class="accessories-label">إكسسوارات تكمّل الطقم</p>
          <div class="accessories-row">
            ${outfit.accessories.map((a) => `
              <button type="button" class="acc-item" data-action="open-piece" data-piece-id="${I18N.esc(a.id)}" data-from-outfit="1">
                <span class="acc-thumb"><img src="${resolveImg(a.photo)}" alt="${I18N.esc(itemLongLabel(a))}"></span>
                <span>${I18N.esc(typeLabel(a.type, true))}</span>
              </button>
            `).join('')}
          </div>
        </div>
      ` : '';

      const canCycle = outfits.length > 1;
      outfitCardHtml = `
        <article class="outfit-card" aria-label="طقم النهارده">
          <div class="outfit-head">
            <h2 class="outfit-title">${I18N.esc(title)}</h2>
            ${posText ? `<span class="outfit-pos">${I18N.esc(posText)}</span>` : ''}
          </div>
          <div class="outfit-grid ${gridClass}">${tilesHtml}</div>
          <div class="match-row">
            <span class="verdict-text">${I18N.esc(outfit.verdict)}</span>
            <div class="match-dots" aria-label="ألوان الطقم">${dotsHtml}</div>
          </div>
          <div class="match-bar" aria-hidden="true"><div class="match-bar-fill" style="width:${scorePct}%"></div></div>
          <p class="reason-line">${I18N.esc(outfit.reason)}</p>
          ${accHtml}
          <div class="outfit-actions">
            <button type="button" class="btn btn-primary btn-wear" data-action="wear-outfit">
              ${icon('check')}<span>هلبسه</span>
            </button>
            <button type="button" class="btn btn-secondary" data-action="next-outfit" ${canCycle ? '' : 'disabled'}>
              ${icon('swap')}<span>${I18N.t('غيّره', 'غيّريه')}</span>
            </button>
            ${featureEnabled('saved') ? `
              <button type="button" class="btn btn-secondary" data-action="toggle-save" aria-pressed="${saved ? 'true' : 'false'}">
                ${icon(saved ? 'savedF' : 'saved')}<span>${saved ? 'محفوظ' : I18N.t('احفظ', 'احفظي')}</span>
              </button>
            ` : `
              <button type="button" class="btn btn-secondary" data-action="share-outfit">
                ${icon('share')}<span>${I18N.t('ابعت لصحابك', 'ابعتي لصحابك')}</span>
              </button>
            `}
          </div>
          <div class="outfit-secondary-row">
            ${featureEnabled('saved') ? `
              <button type="button" class="btn-link" data-action="share-outfit">
                ${icon('share')}<span>${I18N.t('ابعت لصحابك', 'ابعتي لصحابك')}</span>
              </button>
            ` : '<span></span>'}
            <button type="button" class="btn-link" data-action="open-day" data-iso="${I18N.todayIso()}">
              <span>${I18N.t('خطط لأسبوعك', 'خططي لأسبوعك')}</span>
            </button>
          </div>
        </article>
      `;
    }

    const sampleBar = hasSampleItems() && ownCount === 0 ? `
      <div class="sample-notice">
        <span>${I18N.t('دي هدوم تجريبية، جرّب براحتك', 'دي هدوم تجريبية، جرّبي براحتك')}</span>
        <button type="button" class="btn-link" data-action="open-settings">${I18N.t('شيلها', 'شيليها')}</button>
      </div>
    ` : '';

    els.viewToday.innerHTML = `
      <div class="today-layout">
        <div class="today-controls">
          <div class="today-greeting-row">
            <h1 class="display-title">${I18N.greeting()}</h1>
            <button type="button" class="btn-link" data-action="open-pack">${icon('bag')}<span>شنطة السفر</span></button>
          </div>
          ${sampleBar}
          ${weekStripHtml()}
          ${placesGridHtml()}
          ${weatherBarHtml()}
        </div>
        <div class="today-outfit-col">
          ${newPieceBanner}
          ${outfitCardHtml}
          ${progressGuideHtml()}
          ${shoppingSectionHtml()}
        </div>
      </div>
    `;
  }

  /* C23: My wardrobe view */
  function filteredWardrobeItems() {
    let list = state.items.slice();
    if (state.wardrobeFilter && state.wardrobeFilter !== 'all') {
      list = list.filter((it) => it.type === state.wardrobeFilter);
    }
    const q = state.wardrobeSearch.trim();
    if (q) {
      const tokenGroups = I18N.expandQueryTokens(q);
      list = list.filter((it) => {
        const hay = I18N.normalizeArabic(
          `${typeLabel(it.type, false)} ${typeLabel(it.type, true)} ${it.colour_ar} ${I18N.colourLabel(it.colour_ar, it.type, state.prefs.gender)}`
        );
        return tokenGroups.every((variants) => variants.some((v) => hay.includes(v)));
      });
    }
    return list;
  }

  function renderWardrobe() {
    const total = state.items.length;
    const types = visibleTypes(true);
    const filterChips = [
      `<button type="button" class="chip ${state.wardrobeFilter === 'all' ? 'is-active' : ''}" data-action="w-filter" data-type="all">الكل (${I18N.toArDigits(total)})</button>`
    ].concat(types.map((ty) => {
      const count = state.items.filter((it) => it.type === ty.id).length;
      if (!count && state.wardrobeFilter !== ty.id) return '';
      return `<button type="button" class="chip ${state.wardrobeFilter === ty.id ? 'is-active' : ''}" data-action="w-filter" data-type="${ty.id}">${I18N.esc(ty.short || typeLabel(ty.id, true))} (${I18N.toArDigits(count)})</button>`;
    })).join('');

    const showSearch = total >= 6 || state.wardrobeSearch.length > 0;
    const example = state.prefs.gender === 'women' ? 'طرحة سودا' : 'قميص أبيض';

    const list = filteredWardrobeItems();
    let bodyHtml;
    if (total === 0) {
      bodyHtml = `
        <div class="empty-state">
          <p class="muted-copy">دولابك لسه فاضي.</p>
          <button type="button" class="btn btn-primary" data-action="add-piece">${icon('cam')}<span>${I18N.t('صوّر أول قطعة', 'صوّري أول قطعة')}</span></button>
        </div>
      `;
    } else if (!list.length) {
      bodyHtml = `
        <div class="empty-state" style="padding:28px 0">
          <p class="muted-copy">${I18N.t('مفيش قطعة بالكلام ده. جرّب لون أو نوع تاني.', 'مفيش قطعة بالكلام ده. جرّبي لون أو نوع تاني.')}</p>
          <button type="button" class="btn btn-secondary" data-action="w-reset-search">اعرض الكل</button>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="wardrobe-grid">
          ${list.map((it) => `
            <button type="button" class="wardrobe-card" data-action="open-piece" data-piece-id="${I18N.esc(it.id)}">
              <div class="wardrobe-thumb">
                ${it.sample ? '<span class="sample-dot" title="قطعة تجريبية"></span>' : ''}
                <img src="${resolveImg(it.photo)}" alt="${I18N.esc(itemLongLabel(it))}" loading="lazy">
              </div>
              <span class="wardrobe-name">${I18N.esc(itemLabel(it))}</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    // Preserve focus & cursor if user is typing in search
    const activeEl = document.activeElement;
    const wasSearching = activeEl && activeEl.id === 'wardrobe-search-input';
    const selStart = wasSearching ? activeEl.selectionStart : null;

    els.viewWardrobe.innerHTML = `
      <div class="view-top-bar">
        <div>
          <h1 class="display-title">دولابي</h1>
          <span class="small-note">${I18N.toArDigits(total)} قطعة</span>
        </div>
        ${total >= 2 ? `<button type="button" class="btn btn-secondary" data-action="open-pack">${icon('bag')}<span>شنطة السفر</span></button>` : ''}
      </div>
      ${showSearch ? `
        <div class="search-wrap">
          ${icon('find')}
          <input type="search" id="wardrobe-search-input" class="search-input" value="${I18N.esc(state.wardrobeSearch)}" placeholder="${I18N.t('دوّر: لون أو نوع، مثلاً', 'دوّري: لون أو نوع، مثلاً')} ${example}" aria-label="${I18N.t('دوّر في دولابك', 'دوّري في دولابك')}">
          ${state.wardrobeSearch ? `<button type="button" class="search-clear" data-action="w-clear-search" aria-label="مسح البحث">${icon('x')}</button>` : ''}
        </div>
      ` : ''}
      <div class="chips-sticky" role="group" aria-label="تصفية حسب النوع">${filterChips}</div>
      ${bodyHtml}
    `;

    const input = document.getElementById('wardrobe-search-input');
    if (input) {
      input.addEventListener('input', (e) => {
        state.wardrobeSearch = e.target.value;
        renderWardrobe();
      });
      if (wasSearching) {
        input.focus();
        if (selStart !== null) input.setSelectionRange(selStart, selStart);
      }
    }
  }

  /* C25: Saved outfits & last 7 days wear history */
  function renderSaved() {
    const byId = new Map(state.items.map((it) => [it.id, it]));
    const savedRows = state.saved.map((entry) => {
      const pieces = (entry.pieceIds || []).map((id) => byId.get(id)).filter(Boolean);
      if (!pieces.length) return '';
      const placeTxt = entry.place ? I18N.placePhrase(entry.place) : 'طقم محفوظ';
      const dateTxt = entry.date ? I18N.relativeDay(entry.date) : '';
      return `
        <div class="saved-row">
          <div class="saved-row-head">
            <div>
              <strong>${I18N.esc(placeTxt)}</strong>
              <span class="small-note"> · ${I18N.esc(dateTxt)}</span>
            </div>
            <span class="small-note">${I18N.plural(pieces.length, 'قطعة', 'قطعتين', 'قطع', 'قطعة')}</span>
          </div>
          <div class="saved-thumbs">
            ${pieces.map((p) => `<div class="saved-thumb"><img src="${resolveImg(p.photo)}" alt="${I18N.esc(itemLabel(p))}"></div>`).join('')}
          </div>
          <div class="saved-actions">
            <button type="button" class="btn btn-primary" style="flex:1" data-action="show-saved" data-saved-id="${I18N.esc(entry.id)}">${I18N.t('اعرض الطقم ده', 'اعرضي الطقم ده')}</button>
            <button type="button" class="btn btn-danger" data-action="delete-saved" data-saved-id="${I18N.esc(entry.id)}" aria-label="${I18N.t('شيل من المحفوظ', 'شيلي من المحفوظ')}">${icon('x')}</button>
          </div>
        </div>
      `;
    }).join('');

    const savedHtml = savedRows
      ? `<div class="saved-list">${savedRows}</div>`
      : `
        <div class="empty-state" style="padding:20px 0">
          <p class="display-title" style="font-size:1.35rem">${I18N.t('لسه ما حفظتش أطقم', 'لسه ما حفظتيش أطقم')}</p>
          <p class="muted-copy">${I18N.t('دوس على علامة الحفظ جنب أي طقم يعجبك، وهتلاقيه هنا.', 'دوسي على علامة الحفظ جنب أي طقم يعجبك، وهتلاقيه هنا.')}</p>
        </div>
      `;

    let historyHtml = '';
    if (featureEnabled('history')) {
      const recentWears = state.wears.filter((w) => w && w.date && I18N.daysBetween(w.date, I18N.todayIso()) <= 7);
      if (recentWears.length) {
        const rows = recentWears.map((w) => {
          const pieces = (w.pieceIds || []).map((id) => byId.get(id)).filter(Boolean);
          if (!pieces.length) return '';
          const dayTxt = I18N.relativeDay(w.date);
          return `
            <div class="saved-row">
              <div class="saved-row-head">
                <strong>${I18N.esc(dayTxt)}</strong>
                ${w.place ? `<span class="small-note">${I18N.esc(I18N.placePhrase(w.place))}</span>` : ''}
              </div>
              <div class="saved-thumbs">
                ${pieces.map((p) => `<div class="saved-thumb"><img src="${resolveImg(p.photo)}" alt="${I18N.esc(itemLabel(p))}"></div>`).join('')}
              </div>
            </div>
          `;
        }).join('');
        if (rows) {
          historyHtml = `
            <section class="editorial-section" style="margin-top:20px">
              <h2 class="section-title">${I18N.t('لبسته الأسبوع ده', 'لبستيه الأسبوع ده')}</h2>
              <div class="saved-list">${rows}</div>
            </section>
          `;
        }
      }
    }

    els.viewSaved.innerHTML = `
      <div class="view-top-bar">
        <h1 class="display-title">المحفوظ</h1>
      </div>
      ${savedHtml}
      ${historyHtml}
    `;
  }

  /* Sheets rendering */
  function renderActiveSheet() {
    const top = state.sheetStack[state.sheetStack.length - 1];
    if (!top) {
      els.sheetBackdrop.classList.add('hidden');
      els.sheetRoot.classList.add('hidden');
      els.sheetRoot.innerHTML = '';
      document.body.style.overflow = '';
      return;
    }

    els.sheetBackdrop.classList.remove('hidden');
    els.sheetRoot.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    if (top.kind === 'add') renderAddSheet();
    else if (top.kind === 'piece') renderPieceSheet(top.data);
    else if (top.kind === 'weather') renderWeatherSheet();
    else if (top.kind === 'day') renderDaySheet(top.data);
    else if (top.kind === 'shop') renderShopSheet(top.data);
    else if (top.kind === 'settings') renderSettingsSheet();
    else if (top.kind === 'pack') renderPackSheet();
  }

  function sheetShell(title, bodyHtml) {
    els.sheetRoot.setAttribute('aria-label', title);
    els.sheetRoot.innerHTML = `
      <div class="sheet-header">
        <h2 class="sheet-title">${I18N.esc(title)}</h2>
        <button type="button" class="sheet-close" data-action="close-sheet" aria-label="قفل">${icon('x')}</button>
      </div>
      <div class="sheet-body">${bodyHtml}</div>
    `;
  }

  /* C7-C10: Add piece sheet */
  function renderAddSheet() {
    const d = state.addDraft;
    if (!d || d.step === 'pick') {
      const errHtml = d && d.error ? `<div class="error-inline">${I18N.esc(d.error)}</div>` : '';
      sheetShell(I18N.t('ضيف قطعة', 'ضيفي قطعة'), `
        <p class="muted-copy">${I18N.t('حط القطعة على سرير أو حيطة لونها سادة، وصوّرها من قريب.', 'حطي القطعة على سرير أو حيطة لونها سادة، وصوّريها من قريب.')}</p>
        ${errHtml}
        <div class="upload-options">
          <button type="button" class="upload-tile" data-action="pick-camera">
            ${icon('cam')}
            <span>${I18N.t('صوّر', 'صوّري')}</span>
          </button>
          <button type="button" class="upload-tile" data-action="pick-gallery">
            ${icon('pics')}
            <span>${I18N.t('اختار من الصور', 'اختاري من الصور')}</span>
          </button>
        </div>
      `);
      return;
    }

    if (d.step === 'loading') {
      sheetShell(I18N.t('ضيف قطعة', 'ضيفي قطعة'), `
        <p class="muted-copy" style="text-align:center;padding:28px 0">بنجهّز الصورة ونقرأ لونها...</p>
      `);
      return;
    }

    if (d.step === 'saved') {
      sheetShell('اتضافت في دولابك', `
        <div class="piece-hero"><img src="${resolveImg(d.savedItem.photo)}" alt="${I18N.esc(itemLongLabel(d.savedItem))}"></div>
        <p style="text-align:center;margin:0;font-weight:700">${I18N.esc(itemLongLabel(d.savedItem))}</p>
        <div class="empty-actions">
          <button type="button" class="btn btn-primary btn-block" data-action="add-another">${I18N.t('تضيف قطعة كمان؟', 'تضيفي قطعة كمان؟')}</button>
          <button type="button" class="btn btn-secondary btn-block" data-action="add-finish">خلاص كده</button>
          <button type="button" class="btn-link" style="margin-inline:auto" data-action="add-undo">${I18N.t('ضفتها بالغلط؟ شيلها', 'ضفتيها بالغلط؟ شيلها')}</button>
        </div>
      `);
      return;
    }

    // Step: configure colour + 1-tap type
    const activeSrc = d.useCutout && d.cutoutDataUrl ? d.cutoutDataUrl : d.originalDataUrl;
    const cutoutMsg = d.busy
      ? 'الصورة بخلفيتها.'
      : d.useCutout
        ? 'شلنا الخلفية عشان القطعة تبان أوضح.'
        : 'الصورة بخلفيتها.';
    const reticleHtml = d.reticle
      ? `<span class="sample-reticle" style="left:${d.reticle.x * 100}%;top:${d.reticle.y * 100}%"></span>`
      : '';

    const colours = (state.data.colours && state.data.colours.colours) || [];
    const swatches = colours.map((c) => `
      <button type="button" class="swatch-btn ${d.colour.name_ar === c.name_ar ? 'is-selected' : ''}" data-action="draft-colour" data-colour="${I18N.esc(c.name_ar)}" aria-label="${I18N.esc(c.name_ar)}" title="${I18N.esc(c.name_ar)}">
        <span class="swatch-circle" style="background:${I18N.esc(c.hex)}"></span>
      </button>
    `).join('');

    const mainTypes = visibleTypes(false);
    const accTypes = visibleTypes(true).filter((t) => t.accessory);

    const mainGrid = mainTypes.map((ty) => {
      const pName = state.prefs.gender === 'men' ? ty.photo_men : ty.photo_women;
      const tName = state.prefs.gender === 'men' ? ty.name_men : ty.name_women;
      return `
        <button type="button" class="type-btn" data-action="save-draft-type" data-type="${ty.id}">
          ${pName ? `<img src="${resolveImg(pName)}" alt="">` : ''}
          <span>${I18N.esc(tName)}</span>
        </button>
      `;
    }).join('');

    const accGrid = accTypes.map((ty) => {
      const tName = state.prefs.gender === 'men' ? ty.name_men : ty.name_women;
      return `
        <button type="button" class="type-btn" data-action="save-draft-type" data-type="${ty.id}">
          <span>${I18N.esc(tName)}</span>
        </button>
      `;
    }).join('');

    sheetShell(I18N.t('ضيف قطعة', 'ضيفي قطعة'), `
      <div class="photo-preview-stage">
        <img id="draft-photo-img" src="${activeSrc}" alt="صورة القطعة">
        ${reticleHtml}
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <span class="small-note">${cutoutMsg}</span>
        ${!d.busy && d.cutoutDataUrl ? `
          <button type="button" class="btn btn-soft" style="min-height:44px" data-action="toggle-cutout">
            ${d.useCutout ? I18N.t('رجّع الخلفية', 'رجّعي الخلفية') : I18N.t('شيل الخلفية', 'شيلي الخلفية')}
          </button>
        ` : ''}
      </div>
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
          <strong>لونها: ${I18N.esc(d.colour.name_ar)}</strong>
          <span class="colour-dot" style="background:${I18N.esc(d.colour.hex)};width:20px;height:20px"></span>
        </div>
        <p class="small-note" style="margin:0 0 8px">${I18N.t('مش ده اللون؟ دوس على القطعة في الصورة، أو اختار اللون:', 'مش ده اللون؟ دوسي على القطعة في الصورة، أو اختاري اللون:')}</p>
        <div class="colour-grid">${swatches}</div>
      </div>
      <div>
        <h3 class="section-title" style="font-size:1.15rem;margin-bottom:8px">دي إيه؟</h3>
        <div class="type-grid">${mainGrid}</div>
        <h3 class="section-title" style="font-size:1.05rem;margin:14px 0 8px">إكسسوارات</h3>
        <div class="type-grid">${accGrid}</div>
      </div>
    `);

    const imgEl = document.getElementById('draft-photo-img');
    if (imgEl) {
      imgEl.addEventListener('click', (e) => {
        const rect = imgEl.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width;
        const ny = (e.clientY - rect.top) / rect.height;
        const canvas = d.useCutout && d.cutoutCanvas ? d.cutoutCanvas : d.origCanvas;
        const res = Vision.sampleColourAt(canvas, nx, ny, (state.data.colours && state.data.colours.colours) || []);
        if (res && res.colour) {
          d.colour = res.colour;
          d.reticle = { x: Math.max(0.03, Math.min(0.97, nx)), y: Math.max(0.03, Math.min(0.97, ny)) };
          renderAddSheet();
        }
      });
    }
  }

  async function handleImagePicked(file) {
    if (!file) return;
    state.addDraft = { step: 'loading' };
    if (!state.sheetStack.length || state.sheetStack[state.sheetStack.length - 1].kind !== 'add') {
      openSheet('add');
    } else {
      renderAddSheet();
    }

    try {
      const coloursList = (state.data.colours && state.data.colours.colours) || [];
      const res = await Vision.processUploadedFile(file, coloursList);
      state.addDraft = {
        step: 'configure',
        origCanvas: res.origCanvas,
        cutoutCanvas: res.cutoutCanvas,
        originalDataUrl: res.originalDataUrl,
        cutoutDataUrl: res.cutoutDataUrl,
        busy: res.busy,
        useCutout: !res.busy && !!res.cutoutDataUrl,
        colour: res.detectedColour,
        reticle: null
      };
      renderAddSheet();
    } catch (_) {
      state.addDraft = {
        step: 'pick',
        error: I18N.t('الصورة دي مش راضية تفتح، جرّب واحدة تانية', 'الصورة دي مش راضية تفتح، جرّبي واحدة تانية')
      };
      renderAddSheet();
    }
  }

  /* C24: Piece Detail sheet */
  function renderPieceSheet(data) {
    const piece = state.items.find((it) => it.id === data.pieceId);
    if (!piece) { closeTopSheet(false); return; }

    // Wear stats
    const matchingWears = state.wears.filter((w) => Array.isArray(w.pieceIds) && w.pieceIds.includes(piece.id));
    const wearCount = matchingWears.length;
    const lastWear = matchingWears[0] ? I18N.relativeDay(matchingWears[0].date) : '';
    const wearLine = wearCount === 0
      ? I18N.t('لسه ما لبستهاش', 'لسه ما لبستيهاش')
      : `${I18N.t('لبستها', 'لبستيها')} ${I18N.plural(wearCount, 'مرة', 'مرتين', 'مرات', 'مرة')} · آخر مرة ${lastWear}`;

    const matches = state.engine.bestMatchesForPiece(piece, state.items, {
      gender: state.prefs.gender,
      hijabEnabled: isHijabActive()
    });

    const matchesHtml = matches.length ? `
      <div>
        <h3 class="section-title" style="font-size:1.15rem;margin-bottom:8px">يلبس مع إيه؟</h3>
        <div class="match-strip">
          ${matches.map((m) => `
            <button type="button" class="match-mini" data-action="open-piece" data-piece-id="${I18N.esc(m.piece.id)}">
              <div class="match-mini-img"><img src="${resolveImg(m.piece.photo)}" alt="${I18N.esc(itemLabel(m.piece))}"></div>
              <span>${I18N.esc(itemLabel(m.piece))}</span>
            </button>
          `).join('')}
        </div>
      </div>
    ` : `<p class="small-note">${I18N.t('ضيف قطع تانية، ونقولك تلبسها مع إيه.', 'ضيفي قطع تانية، ونقولك تلبسيها مع إيه.')}</p>`;

    // Single-piece swap inside current outfit (C16)
    let swapHtml = '';
    if (data.fromOutfit) {
      const ctx = activeOutfitContext();
      if (ctx.outfit) {
        const alts = state.engine.swapPieceInOutfit(ctx.outfit, piece.id, state.items, {
          gender: state.prefs.gender,
          place: state.selectedPlace,
          weatherBucket: effectiveWeatherBucket(),
          wears: state.wears,
          wornMemoryEnabled: featureEnabled('wornMemory')
        });
        if (alts.length) {
          swapHtml = `
            <div>
              <h3 class="section-title" style="font-size:1.12rem;margin-bottom:8px">${I18N.t('بدّلها بحاجة تانية في الطقم', 'بدّليها بحاجة تانية في الطقم')}</h3>
              <div class="match-strip">
                ${alts.slice(0, 3).map((a) => `
                  <button type="button" class="match-mini" data-action="swap-in-outfit" data-old-id="${I18N.esc(piece.id)}" data-new-id="${I18N.esc(a.piece.id)}">
                    <div class="match-mini-img"><img src="${resolveImg(a.piece.photo)}" alt="${I18N.esc(itemLabel(a.piece))}"></div>
                    <span>${I18N.esc(itemLabel(a.piece))}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          `;
        }
      }
    }

    const editMode = !!data.editing;
    let editHtml = '';
    if (editMode) {
      const colours = (state.data.colours && state.data.colours.colours) || [];
      const types = visibleTypes(true);
      editHtml = `
        <div class="editorial-section">
          <strong style="font-size:0.95rem">${I18N.t('غيّر النوع أو اللون بلمسة.', 'غيّري النوع أو اللون بلمسة.')}</strong>
          <div class="type-grid">
            ${types.map((ty) => `
              <button type="button" class="type-btn ${piece.type === ty.id ? 'is-selected' : ''}" data-action="edit-piece-type" data-piece-id="${I18N.esc(piece.id)}" data-type="${ty.id}">
                <span>${I18N.esc(state.prefs.gender === 'men' ? ty.name_men : ty.name_women)}</span>
              </button>
            `).join('')}
          </div>
          <div class="colour-grid">
            ${colours.map((c) => `
              <button type="button" class="swatch-btn ${piece.colour_ar === c.name_ar ? 'is-selected' : ''}" data-action="edit-piece-colour" data-piece-id="${I18N.esc(piece.id)}" data-colour="${I18N.esc(c.name_ar)}" aria-label="${I18N.esc(c.name_ar)}" title="${I18N.esc(c.name_ar)}">
                <span class="swatch-circle" style="background:${I18N.esc(c.hex)}"></span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }

    const confirmDelete = !!data.confirmDelete;
    const deleteHtml = confirmDelete ? `
      <div class="error-inline" style="display:flex;flex-direction:column;gap:10px">
        <span>${I18N.t('متأكد إنك عايز تشيلها؟', 'متأكدة إنك عايزة تشيليها؟')}</span>
        <span class="small-note" style="color:inherit;font-weight:400">القطعة هتتشال من دولابك في التطبيق بس.</span>
        <div style="display:flex;gap:10px">
          <button type="button" class="btn btn-secondary" style="flex:1" data-action="cancel-del-piece">لأ، سيبها</button>
          <button type="button" class="btn btn-danger" style="flex:1" data-action="confirm-del-piece" data-piece-id="${I18N.esc(piece.id)}">أيوه، شيلها</button>
        </div>
      </div>
    ` : `
      <div style="display:flex;gap:10px">
        <button type="button" class="btn btn-soft" style="flex:1" data-action="toggle-edit-piece">${editMode ? 'خلاص' : I18N.t('غيّر النوع أو اللون', 'غيّري النوع أو اللون')}</button>
        <button type="button" class="btn btn-danger" data-action="ask-del-piece">${I18N.t('شيل من الدولاب', 'شيلي من الدولاب')}</button>
      </div>
    `;

    sheetShell(itemLongLabel(piece), `
      <div class="piece-hero"><img src="${resolveImg(piece.photo)}" alt="${I18N.esc(itemLongLabel(piece))}"></div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="colour-dot" style="background:${I18N.esc(piece.hex)};width:18px;height:18px"></span>
          <strong>${I18N.esc(piece.colour_ar)}</strong>
        </div>
        <span class="small-note">${I18N.esc(wearLine)}</span>
      </div>
      ${swapHtml}
      ${matchesHtml}
      ${editHtml}
      ${deleteHtml}
    `);
  }

  /* C13: Weather & City sheet */
  function refreshOpenWeatherSheet() {
    const top = state.sheetStack[state.sheetStack.length - 1];
    if (top && top.kind === 'weather') renderWeatherSheet();
  }

  function renderWeatherSheet() {
    const today = I18N.todayIso();
    const cityName = state.prefs.city || 'القاهرة';
    const isManual = state.prefs.weatherOverride && state.prefs.weatherOverrideDate === today;
    const bucket = effectiveWeatherBucket();

    let statusLine;
    if (isManual) {
      statusLine = `اخترت الجو بإيدك: ${bucket}`;
    } else if (state.weather.city === cityName && state.weather.source === 'loading') {
      statusLine = `بنعرف جو ${cityName}...`;
    } else if (state.weather.city === cityName && typeof state.weather.tempC === 'number') {
      statusLine = I18N.t(
        `في ${cityName} النهارده ${I18N.toArDigits(state.weather.tempC)}°. تقدر تغيّره لو حاسس بحاجة تانية.`,
        `في ${cityName} النهارده ${I18N.toArDigits(state.weather.tempC)}°. تقدري تغيّريه لو حاسة بحاجة تانية.`
      );
    } else {
      statusLine = `ما قدرناش نجيب درجة الحرارة في ${cityName}، فاستخدمنا جو الموسم (${bucket}). ${I18N.t('اختار، ونطلعلك الطقم المناسب.', 'اختاري، ونطلعلك الطقم المناسب.')}`;
    }

    const cities = (state.data.cities || []).map((c) => `
      <button type="button" class="city-btn ${c.name === cityName ? 'is-active' : ''}" data-action="set-city" data-city="${I18N.esc(c.name)}">${I18N.esc(c.name)}</button>
    `).join('');

    sheetShell('الجو النهارده عامل إزاي؟', `
      <p class="note-line" style="margin:0">${I18N.esc(statusLine)}</p>
      <div class="segmented" style="width:100%;display:grid;grid-template-columns:repeat(3,1fr)" role="group" aria-label="تحديد الجو يدوياً">
        ${['حر', 'معتدل', 'برد'].map((b) => `
          <button type="button" class="seg-btn ${bucket === b && isManual ? 'is-active' : ''}" data-action="set-weather-manual" data-bucket="${b}">${b}</button>
        `).join('')}
      </div>
      ${isManual ? `<button type="button" class="btn-link" style="align-self:center" data-action="clear-weather-manual">استخدم جو المدينة تلقائي</button>` : ''}
      <div>
        <h3 class="section-title" style="font-size:1.12rem;margin-bottom:8px">${I18N.t('اختار مدينتك عشان نعرف الجو لوحدنا', 'اختاري مدينتك عشان نعرف الجو لوحدنا')}</h3>
        <div class="city-grid">${cities}</div>
      </div>
    `);
  }

  /* C19: Week Plan Day sheet (Fixes Brief Fault #2!) */
  function renderDaySheet(data) {
    const iso = data.iso || I18N.todayIso();
    const planned = state.plan[iso];
    const lbl = I18N.dayLabel(iso);
    const byId = new Map(state.items.map((it) => [it.id, it]));
    const currentCtx = activeOutfitContext();
    const outfits = currentCtx.outfits || [];

    let plannedHtml = '';
    if (planned && Array.isArray(planned.pieceIds) && planned.pieceIds.length) {
      const pieces = planned.pieceIds.map((id) => byId.get(id)).filter(Boolean);
      plannedHtml = `
        <div style="display:flex;flex-direction:column;gap:10px;padding-bottom:14px;border-bottom:1px solid var(--border)">
          <strong>الطقم المتخطط لـ ${I18N.esc(lbl)}</strong>
          <div class="saved-thumbs">
            ${pieces.map((p) => `<div class="saved-thumb"><img src="${resolveImg(p.photo)}" alt="${I18N.esc(itemLabel(p))}"></div>`).join('')}
          </div>
          <div style="display:flex;gap:10px">
            ${iso === I18N.todayIso() ? `<button type="button" class="btn btn-primary" style="flex:1" data-action="apply-plan-today" data-iso="${iso}">${I18N.t('اعرض الطقم ده', 'اعرضي الطقم ده')}</button>` : ''}
            <button type="button" class="btn btn-danger" style="flex:1" data-action="clear-plan-day" data-iso="${iso}">${I18N.t('غيّر الطقم ده', 'غيّري الطقم ده')}</button>
          </div>
        </div>
      `;
    }

    const pickers = outfits.slice(0, 4).map((o, idx) => `
      <div class="saved-row" style="padding:12px 0">
        <div class="saved-row-head">
          <strong>${I18N.esc(o.verdict)}</strong>
          <span class="small-note">${I18N.esc(o.reason)}</span>
        </div>
        <div class="saved-thumbs">
          ${o.mainPieces.map((p) => `<div class="saved-thumb"><img src="${resolveImg(p.photo)}" alt="${I18N.esc(itemLabel(p))}"></div>`).join('')}
        </div>
        <button type="button" class="btn btn-secondary" data-action="set-plan-day" data-iso="${iso}" data-outfit-idx="${idx}">
          ${I18N.t('اختاره لـ', 'اختاريه لـ')} ${I18N.esc(lbl)}
        </button>
      </div>
    `).join('');

    sheetShell(`${I18N.t('خطط لبس', 'خططي لبس')} ${lbl}`, `
      ${plannedHtml}
      <p class="small-note" style="margin:0">${I18N.t('الخطة بتستخدم جو النهارده، وتقدر تغيّرها أي وقت.', 'الخطة بتستخدم جو النهارده، وتقدري تغيّريها أي وقت.')}</p>
      <div class="saved-list">${pickers || `<p class="muted-copy">محتاجين قطع أكتر عشان نخطط طقم.</p>`}</div>
    `);
  }

  /* C22: Shopping Suggestion Detail sheet */
  function renderShopSheet(data) {
    const s = data.item;
    if (!s) { closeTopSheet(false); return; }
    const stores = (state.data.settings && Array.isArray(state.data.settings.stores) && state.data.settings.stores.length)
      ? state.data.settings.stores
      : (state.data.shopping && Array.isArray(state.data.shopping.stores) ? state.data.shopping.stores : []);

    const links = stores.map((st) => `
      <a class="btn btn-primary btn-block" href="${I18N.esc(st.url + encodeURIComponent(s.search || s.label))}" target="_blank" rel="noopener noreferrer">
        <span>${I18N.esc(st.name)} — ${I18N.esc(s.label)}</span>
      </a>
    `).join('');

    const priceLine = s.price
      ? `${I18N.formatPrice(s.price)}، والأسعار بتتغير كل يوم.`
      : 'السعر بيظهر في المتجر، وبيبان تحت كل قطعة.';

    sheetShell(s.label, `
      <div class="piece-hero"><img src="${resolveImg(s.photo)}" alt="${I18N.esc(s.label)}"></div>
      <p class="note-line" style="margin:0">${I18N.esc(priceLine)}</p>
      <div style="display:flex;flex-direction:column;gap:10px">${links}</div>
      <div>
        <h3 class="section-title" style="font-size:1.15rem;margin-bottom:8px">${I18N.t('إزاي تشتري بأرخص سعر', 'إزاي تشتري بأرخص سعر')}</h3>
        <ol class="steps-list">
          <li>${I18N.t(`دوس على اسم المحل، هيفتحلك صفحة فيها ${s.label} بس.`, `دوسي على اسم المحل، هيفتحلك صفحة فيها ${s.label} بس.`)}</li>
          <li>${I18N.t('دوس على "ترتيب حسب" واختار السعر من الأقل، عشان تشوف الأرخص الأول.', 'دوسي على "ترتيب حسب" واختاري السعر من الأقل، عشان تشوفي الأرخص الأول.')}</li>
          <li>${I18N.t('اختار القطعة والمقاس، ودوس زرار الإضافة للسلة.', 'اختاري القطعة والمقاس، ودوسي زرار الإضافة للسلة.')}</li>
          <li>${I18N.t('لما توصلك، صوّرها هنا عشان تدخل في الأطقم.', 'لما توصلك، صوّريها هنا عشان تدخل في الأطقم.')}</li>
        </ol>
      </div>
      <button type="button" class="btn btn-secondary btn-block" data-action="shop-add-piece">
        ${icon('cam')}<span>${I18N.t('اشتريتها؟ صوّرها', 'اشتريتيها؟ صوّريها')}</span>
      </button>
    `);
  }

  /* C26 + C29: Settings sheet */
  function renderSettingsSheet() {
    const version = (state.data.settings && state.data.settings.version) || '15';
    const samples = hasSampleItems();
    const allowBig = featureEnabled('bigText');
    const allowHijab = state.prefs.gender === 'women' && featureEnabled('hijab');

    sheetShell('الإعدادات', `
      ${allowBig ? `
        <div class="setting-row">
          <strong>حجم الكلام</strong>
          <div class="segmented">
            <button type="button" class="seg-btn ${state.prefs.textSize !== 'large' ? 'is-active' : ''}" data-action="set-text-size" data-size="normal">عادي</button>
            <button type="button" class="seg-btn ${state.prefs.textSize === 'large' ? 'is-active' : ''}" data-action="set-text-size" data-size="large">كبير</button>
          </div>
        </div>
      ` : ''}
      <div class="setting-row">
        <strong>نوع الهدوم</strong>
        <div class="segmented">
          <button type="button" class="seg-btn ${state.prefs.gender === 'women' ? 'is-active' : ''}" data-action="set-gender" data-gender="women">حريمي</button>
          <button type="button" class="seg-btn ${state.prefs.gender === 'men' ? 'is-active' : ''}" data-action="set-gender" data-gender="men">رجالي</button>
        </div>
      </div>
      ${allowHijab ? `
        <div class="setting-row">
          <strong>الطرح في الأطقم</strong>
          <div class="segmented">
            <button type="button" class="seg-btn ${state.prefs.hijabPref !== false ? 'is-active' : ''}" data-action="set-hijab" data-val="on">أيوه</button>
            <button type="button" class="seg-btn ${state.prefs.hijabPref === false ? 'is-active' : ''}" data-action="set-hijab" data-val="off">لأ</button>
          </div>
        </div>
      ` : ''}
      <div class="setting-row">
        <strong>مدينتك (عشان نعرف الجو)</strong>
        <select class="select-input" id="settings-city-select" aria-label="اختيار المدينة">
          ${(state.data.cities || []).map((c) => `<option value="${I18N.esc(c.name)}" ${c.name === state.prefs.city ? 'selected' : ''}>${I18N.esc(c.name)}</option>`).join('')}
        </select>
      </div>
      ${samples ? `
        <div class="setting-row">
          <span>الهدوم التجريبية</span>
          <button type="button" class="btn btn-danger" data-action="remove-samples">${I18N.t('شيل الهدوم التجريبية', 'شيلي الهدوم التجريبية')}</button>
        </div>
      ` : featureEnabled('demo') ? `
        <div class="setting-row">
          <span>الهدوم التجريبية</span>
          <button type="button" class="btn btn-soft" data-action="load-samples">${I18N.t('جرّب بهدوم جاهزة', 'جرّبي بهدوم جاهزة')}</button>
        </div>
      ` : ''}
      <div class="editorial-section">
        <h3 class="section-title" style="font-size:1.15rem">شنطة السفر</h3>
        <button type="button" class="btn btn-secondary btn-block" data-action="open-pack">${icon('bag')}<span>${I18N.t('جهّز شنطة سفرك من دولابك', 'جهّزي شنطة سفرك من دولابك')}</span></button>
      </div>
      <div class="editorial-section">
        <h3 class="section-title" style="font-size:1.15rem">نسخة احتياطية من دولابك</h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <button type="button" class="btn btn-secondary" data-action="export-backup">${I18N.t('احفظ نسخة', 'احفظي نسخة')}</button>
          <button type="button" class="btn btn-soft" data-action="import-backup">${I18N.t('رجّع نسخة', 'رجّعي نسخة')}</button>
        </div>
      </div>
      <p class="small-note" style="text-align:center;margin:4px 0 0">صور هدومك متخزنة على موبايلك بس · نسخة ${I18N.toArDigits(version)}</p>
    `);

    const sel = document.getElementById('settings-city-select');
    if (sel) {
      sel.addEventListener('change', (e) => {
        setCity(e.target.value);
      });
    }
  }

  /* C30: Trip Packing List sheet */
  function renderPackSheet() {
    const p = state.packState;
    const plan = state.engine.buildPackingList(state.items, p.days, p.place, effectiveWeatherBucket(), {
      gender: state.prefs.gender,
      hijabEnabled: isHijabActive()
    });
    const checks = DB.getPackChecks();
    const packKey = `${p.days}_${p.place}`;
    const doneMap = checks[packKey] || {};

    const groupsHtml = plan.groups.map((g) => `
      <div>
        <h3 class="section-title" style="font-size:1.08rem;margin:6px 0">${I18N.esc(g.title)}</h3>
        ${g.items.map((it) => {
          const checked = !!doneMap[it.id];
          return `
            <button type="button" class="pack-item ${checked ? 'is-checked' : ''}" data-action="toggle-pack-item" data-item-id="${I18N.esc(it.id)}" data-pack-key="${I18N.esc(packKey)}">
              <span class="pack-check">${checked ? icon('check') : ''}</span>
              <span class="pack-thumb"><img src="${resolveImg(it.photo)}" alt=""></span>
              <span class="pack-text">${I18N.esc(itemLongLabel(it))}</span>
            </button>
          `;
        }).join('')}
      </div>
    `).join('');

    sheetShell('شنطة السفر من دولابك', `
      <div class="setting-row" style="padding-top:0">
        <strong>عدد الأيام</strong>
        <div style="display:flex;align-items:center;gap:8px">
          <button type="button" class="icon-btn" style="border:1px solid var(--border)" data-action="pack-days" data-delta="-1" aria-label="يوم أقل">−</button>
          <strong style="min-width:56px;text-align:center">${I18N.plural(p.days, 'يوم', 'يومين', 'أيام', 'يوم')}</strong>
          <button type="button" class="icon-btn" style="border:1px solid var(--border)" data-action="pack-days" data-delta="1" aria-label="يوم زيادة">+</button>
        </div>
      </div>
      <div style="display:flex;gap:8px;overflow-x:auto">
        ${['خروجة', 'شغل', 'مناسبة'].map((pl) => `
          <button type="button" class="chip ${p.place === pl ? 'is-active' : ''}" data-action="pack-place" data-place="${pl}">${pl}</button>
        `).join('')}
      </div>
      ${plan.totalCount ? `
        <p class="small-note" style="margin:0">اخترنالك ${I18N.plural(plan.totalCount, 'قطعة', 'قطعتين', 'قطع', 'قطعة')} متناسقة مع بعض.</p>
        ${groupsHtml}
        <button type="button" class="btn btn-primary btn-block" data-action="copy-pack-list">${I18N.t('انسخ القائمة', 'انسخي القائمة')}</button>
      ` : `<p class="muted-copy">${I18N.t('ضيف قطع في دولابك الأول عشان نجهّزلك الشنطة.', 'ضيفي قطع في دولابك الأول عشان نجهّزلك الشنطة.')}</p>`}
    `);
  }

  function setCity(newCity) {
    if (!newCity || newCity === state.prefs.city) return;
    state.prefs.city = newCity;
    // Clear manual override when user explicitly picks a new city so weather refreshes honestly
    state.prefs.weatherOverride = null;
    state.prefs.weatherOverrideDate = null;
    DB.savePrefs(state.prefs);
    refreshWeatherForCity(true);
    if (state.screen === 'app' && state.activeTab === 'today') renderToday();
    refreshOpenWeatherSheet();
  }

  /* Global event delegation */
  function bindEvents() {
    // Welcome choices (C2)
    els.welcome.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-choose-gender]');
      if (!btn) return;
      const g = btn.dataset.chooseGender;
      els.welcome.querySelectorAll('.choice-btn').forEach((b) => b.classList.remove('is-selected'));
      btn.classList.add('is-selected');
      const delay = prefersReducedMotion() ? 0 : 180;
      setTimeout(() => enterApp(g, prefersReducedMotion()), delay);
    });

    // Header buttons
    els.btnHeaderBack.addEventListener('click', () => {
      if (ownItems().length === 0) showWelcome(false);
    });
    els.btnOpenSettings.addEventListener('click', () => openSheet('settings'));
    els.btnRetryInit.addEventListener('click', () => bootstrap());

    // Bottom navigation
    els.bottomNav.addEventListener('click', (e) => {
      const navBtn = e.target.closest('.nav-btn[data-nav]');
      if (navBtn) {
        switchTab(navBtn.dataset.nav);
      }
    });

    // Backdrop & toast actions
    els.sheetBackdrop.addEventListener('click', () => closeTopSheet(false));
    els.toastAction.addEventListener('click', () => {
      const fn = state.toastActionFn;
      hideToast();
      if (typeof fn === 'function') fn();
    });

    // Hidden file inputs
    els.inputCamera.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file) handleImagePicked(file);
    });
    els.inputGallery.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file) handleImagePicked(file);
    });
    els.inputBackup.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const json = JSON.parse(text);
        const count = await DB.restoreBackupObject(json);
        state.items = await DB.getAllItems();
        state.prefs = DB.getPrefs();
        state.saved = DB.getSavedOutfits();
        state.wears = DB.getWears();
        state.plan = DB.getPlan();
        applyCloudChrome();
        I18N.setGender(state.prefs.gender);
        renderAll();
        showToast(`اترجّعت ${I18N.plural(count, 'قطعة', 'قطعتين', 'قطع', 'قطعة')}.`);
        closeTopSheet(false);
      } catch (_) {
        showToast('الملف ده مش نسخة احتياطية صح، جرّب ملف تاني.');
      }
    });

    // Unified click delegation for main + sheets
    document.addEventListener('click', async (e) => {
      const el = e.target.closest('[data-action]');
      if (!el) return;
      const act = el.dataset.action;

      if (act === 'close-sheet') { closeTopSheet(false); return; }
      if (act === 'add-piece') {
        state.addDraft = { step: 'pick' };
        openSheet('add');
        return;
      }
      if (act === 'pick-camera') { els.inputCamera.click(); return; }
      if (act === 'pick-gallery') { els.inputGallery.click(); return; }
      if (act === 'toggle-cutout' && state.addDraft) {
        state.addDraft.useCutout = !state.addDraft.useCutout;
        renderAddSheet();
        return;
      }
      if (act === 'draft-colour' && state.addDraft) {
        const colours = (state.data.colours && state.data.colours.colours) || [];
        const found = colours.find((c) => c.name_ar === el.dataset.colour);
        if (found) {
          state.addDraft.colour = found;
          renderAddSheet();
        }
        return;
      }
      if (act === 'save-draft-type' && state.addDraft) {
        const d = state.addDraft;
        const typeId = el.dataset.type;
        const photo = d.useCutout && d.cutoutDataUrl ? d.cutoutDataUrl : d.originalDataUrl;
        const newItem = {
          id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: typeId,
          colour_ar: d.colour.name_ar,
          hex: d.colour.hex,
          photo,
          originalPhoto: d.useCutout ? d.originalDataUrl : '',
          cutout: !!(d.useCutout && d.cutoutDataUrl),
          sample: false,
          addedAt: Date.now()
        };
        await DB.putItem(newItem);
        state.items = await DB.getAllItems();
        state.newPieceFilterId = newItem.id;
        state.outfitIndex = 0;
        state.customOutfit = null;
        state.addDraft = { step: 'saved', savedItem: newItem };
        renderAddSheet();
        renderHeaderAndNav();
        if (state.activeTab === 'today') renderToday();
        else if (state.activeTab === 'wardrobe') renderWardrobe();
        return;
      }
      if (act === 'add-another') {
        state.addDraft = { step: 'pick' };
        renderAddSheet();
        return;
      }
      if (act === 'add-finish') {
        closeTopSheet(false);
        switchTab('today', true);
        renderAll();
        return;
      }
      if (act === 'add-undo' && state.addDraft && state.addDraft.savedItem) {
        const rmId = state.addDraft.savedItem.id;
        await DB.deleteItem(rmId);
        state.items = await DB.getAllItems();
        if (state.newPieceFilterId === rmId) state.newPieceFilterId = null;
        state.addDraft = { step: 'pick' };
        showToast('اتشالت');
        closeTopSheet(false);
        renderAll();
        return;
      }
      if (act === 'load-samples') { await loadSamples(); return; }
      if (act === 'remove-samples') {
        await DB.deleteSampleItems();
        state.items = await DB.getAllItems();
        state.outfitIndex = 0;
        state.customOutfit = null;
        showToast('اتشالت الهدوم التجريبية');
        renderSettingsSheet();
        renderAll();
        return;
      }
      if (act === 'change-gender-welcome') { showWelcome(false); return; }
      if (act === 'open-settings') { openSheet('settings'); return; }
      if (act === 'open-weather') { openSheet('weather'); return; }
      if (act === 'open-pack') { openSheet('pack'); return; }
      if (act === 'toggle-place') {
        const pl = el.dataset.place;
        state.selectedPlace = state.selectedPlace === pl ? null : pl;
        state.outfitIndex = 0;
        state.customOutfit = null;
        renderToday();
        return;
      }
      if (act === 'clear-place') {
        state.selectedPlace = null;
        state.outfitIndex = 0;
        state.customOutfit = null;
        renderToday();
        return;
      }
      if (act === 'clear-new-filter') {
        state.newPieceFilterId = null;
        state.outfitIndex = 0;
        state.customOutfit = null;
        renderToday();
        return;
      }
      if (act === 'next-outfit') {
        const list = currentOutfits();
        if (list.length > 1) {
          state.customOutfit = null;
          state.outfitIndex = (state.outfitIndex + 1) % list.length;
          renderToday();
        }
        return;
      }
      if (act === 'wear-outfit') {
        const ctx = activeOutfitContext();
        if (!ctx.outfit) return;
        const entry = {
          date: I18N.todayIso(),
          ts: Date.now(),
          pieceIds: ctx.outfit.allPieces.map((p) => p.id),
          place: state.selectedPlace || ctx.outfit.place || null
        };
        state.wears = DB.recordWear(entry);
        state.customOutfit = null;
        showToast(I18N.t('بالهنا! مش هنكرره عليك الأيام الجاية', 'بالهنا! مش هنكرره عليكي الأيام الجاية'));
        renderToday();
        return;
      }
      if (act === 'toggle-save') {
        const ctx = activeOutfitContext();
        if (!ctx.outfit) return;
        const existingIdx = state.saved.findIndex((s) => s.key === ctx.outfit.key);
        if (existingIdx >= 0) {
          state.saved.splice(existingIdx, 1);
          DB.saveSavedOutfits(state.saved);
          showToast('اتشال من المحفوظ');
        } else {
          state.saved.unshift({
            id: `sav_${Date.now()}`,
            key: ctx.outfit.key,
            pieceIds: ctx.outfit.allPieces.map((p) => p.id),
            place: state.selectedPlace || ctx.outfit.place || null,
            date: I18N.todayIso()
          });
          DB.saveSavedOutfits(state.saved);
          showToast('اتحفظ، هتلاقيه في المحفوظ');
        }
        renderToday();
        return;
      }
      if (act === 'share-outfit') {
        const ctx = activeOutfitContext();
        if (!ctx.outfit) return;
        showToast('بنجهّز الصورة...');
        try {
          const res = await Share.shareOutfit(ctx.outfit, {
            resolveImg,
            logoSrc: (state.data.settings && state.data.settings.logo) || 'img/albes-eh_logo.webp'
          });
          if (res.method === 'download') {
            showToast(I18N.t('الصورة اتحفظت في التنزيلات، ابعتها لصحابك', 'الصورة اتحفظت في التنزيلات، ابعتيها لصحابك'));
          } else if (res.method === 'share') {
            hideToast();
          }
        } catch (_) {
          showToast('مش قادرين نعمل الصورة دلوقتي');
        }
        return;
      }
      if (act === 'open-piece') {
        openSheet('piece', { pieceId: el.dataset.pieceId, fromOutfit: el.dataset.fromOutfit === '1' });
        return;
      }
      if (act === 'swap-in-outfit') {
        const ctx = activeOutfitContext();
        if (!ctx.outfit) return;
        const oldId = el.dataset.oldId;
        const newId = el.dataset.newId;
        const newIds = ctx.outfit.allPieces.map((p) => (p.id === oldId ? newId : p.id));
        const rebuilt = state.engine.reconstructOutfitFromIds(newIds, state.items, {
          gender: state.prefs.gender,
          place: state.selectedPlace || ctx.outfit.place || null,
          weatherBucket: effectiveWeatherBucket(),
          wears: state.wears,
          wornMemoryEnabled: featureEnabled('wornMemory')
        });
        if (rebuilt) {
          state.customOutfit = rebuilt;
          state.customOutfitKind = 'swapped';
          const np = state.items.find((x) => x.id === newId);
          closeTopSheet(false);
          renderToday();
          showToast(`اتبدّلت: ${np ? itemLabel(np) : ''}`);
        }
        return;
      }
      if (act === 'toggle-edit-piece') {
        const top = state.sheetStack[state.sheetStack.length - 1];
        if (top && top.kind === 'piece') {
          top.data.editing = !top.data.editing;
          renderPieceSheet(top.data);
        }
        return;
      }
      if (act === 'edit-piece-type') {
        const piece = state.items.find((x) => x.id === el.dataset.pieceId);
        if (!piece) return;
        piece.type = el.dataset.type;
        await DB.putItem(piece);
        state.items = await DB.getAllItems();
        showToast('اتعدّلت');
        renderPieceSheet(state.sheetStack[state.sheetStack.length - 1].data);
        renderAll();
        return;
      }
      if (act === 'edit-piece-colour') {
        const piece = state.items.find((x) => x.id === el.dataset.pieceId);
        const c = ((state.data.colours && state.data.colours.colours) || []).find((x) => x.name_ar === el.dataset.colour);
        if (!piece || !c) return;
        piece.colour_ar = c.name_ar;
        piece.hex = c.hex;
        await DB.putItem(piece);
        state.items = await DB.getAllItems();
        showToast('اتعدّل اللون');
        renderPieceSheet(state.sheetStack[state.sheetStack.length - 1].data);
        renderAll();
        return;
      }
      if (act === 'ask-del-piece') {
        const top = state.sheetStack[state.sheetStack.length - 1];
        if (top && top.kind === 'piece') {
          top.data.confirmDelete = true;
          renderPieceSheet(top.data);
        }
        return;
      }
      if (act === 'cancel-del-piece') {
        const top = state.sheetStack[state.sheetStack.length - 1];
        if (top && top.kind === 'piece') {
          top.data.confirmDelete = false;
          renderPieceSheet(top.data);
        }
        return;
      }
      if (act === 'confirm-del-piece') {
        const pid = el.dataset.pieceId;
        await DB.deleteItem(pid);
        state.items = await DB.getAllItems();
        if (state.newPieceFilterId === pid) state.newPieceFilterId = null;
        state.customOutfit = null;
        showToast('اتشالت');
        closeTopSheet(false);
        renderAll();
        return;
      }
      if (act === 'set-city') {
        setCity(el.dataset.city);
        return;
      }
      if (act === 'set-weather-manual') {
        const bucket = el.dataset.bucket;
        state.prefs.weatherOverride = bucket;
        state.prefs.weatherOverrideDate = I18N.todayIso();
        DB.savePrefs(state.prefs);
        state.outfitIndex = 0;
        state.customOutfit = null;
        showToast(`اتغيّر الطقم على الجو: ${bucket}`);
        closeTopSheet(false);
        renderToday();
        return;
      }
      if (act === 'clear-weather-manual') {
        state.prefs.weatherOverride = null;
        state.prefs.weatherOverrideDate = null;
        DB.savePrefs(state.prefs);
        refreshWeatherForCity(false);
        renderWeatherSheet();
        renderToday();
        return;
      }
      if (act === 'open-day') {
        openSheet('day', { iso: el.dataset.iso });
        return;
      }
      if (act === 'set-plan-day') {
        const iso = el.dataset.iso;
        const idx = Number(el.dataset.outfitIdx) || 0;
        const list = currentOutfits();
        const o = list[idx];
        if (!o) return;
        const hadPlan = !!state.plan[iso];
        state.plan[iso] = {
          key: o.key,
          pieceIds: o.allPieces.map((p) => p.id),
          place: state.selectedPlace || o.place || null
        };
        DB.savePlan(state.plan);
        showToast(hadPlan ? I18N.planReplacedMessage(iso) : I18N.plannedMessage(iso));
        closeTopSheet(false);
        renderToday();
        return;
      }
      if (act === 'clear-plan-day') {
        const iso = el.dataset.iso;
        delete state.plan[iso];
        DB.savePlan(state.plan);
        state.customOutfit = null;
        // Fixes brief small fault #2: natural, typo-free Egyptian Arabic message!
        showToast(I18N.planClearedMessage(iso));
        renderDaySheet({ iso });
        renderToday();
        return;
      }
      if (act === 'apply-plan-today') {
        state.customOutfit = null;
        state.outfitIndex = 0;
        closeTopSheet(false);
        renderToday();
        return;
      }
      if (act === 'open-shop') {
        const idx = Number(el.dataset.shopIdx);
        const s = state._lastShopList && state._lastShopList[idx];
        if (s) openSheet('shop', { item: s });
        return;
      }
      if (act === 'shop-add-piece') {
        state.addDraft = { step: 'pick' };
        openSheet('add');
        return;
      }
      if (act === 'w-filter') {
        state.wardrobeFilter = el.dataset.type || 'all';
        renderWardrobe();
        return;
      }
      if (act === 'w-clear-search' || act === 'w-reset-search') {
        state.wardrobeSearch = '';
        state.wardrobeFilter = 'all';
        renderWardrobe();
        return;
      }
      if (act === 'show-saved') {
        const entry = state.saved.find((x) => x.id === el.dataset.savedId);
        if (!entry) return;
        const rebuilt = state.engine.reconstructOutfitFromIds(entry.pieceIds, state.items, {
          gender: state.prefs.gender,
          place: entry.place || null,
          weatherBucket: effectiveWeatherBucket(),
          wears: state.wears,
          wornMemoryEnabled: featureEnabled('wornMemory')
        });
        if (rebuilt) {
          state.customOutfit = rebuilt;
          state.customOutfitKind = 'saved';
          state.selectedPlace = entry.place || null;
          switchTab('today');
          showToast(I18N.t('ده الطقم، تقدر تلبسه النهارده', 'ده الطقم، تقدري تلبسيه النهارده'));
        }
        return;
      }
      if (act === 'delete-saved') {
        const id = el.dataset.savedId;
        const idx = state.saved.findIndex((x) => x.id === id);
        if (idx < 0) return;
        const removed = state.saved.splice(idx, 1)[0];
        DB.saveSavedOutfits(state.saved);
        renderSaved();
        showToast('اتشال من المحفوظ', I18N.t('رجّعه', 'رجّعيه'), () => {
          state.saved.splice(Math.min(idx, state.saved.length), 0, removed);
          DB.saveSavedOutfits(state.saved);
          if (state.activeTab === 'saved') renderSaved();
        }, 5000);
        return;
      }
      if (act === 'set-text-size') {
        state.prefs.textSize = el.dataset.size === 'large' ? 'large' : 'normal';
        DB.savePrefs(state.prefs);
        applyCloudChrome();
        renderSettingsSheet();
        return;
      }
      if (act === 'set-gender') {
        const g = el.dataset.gender === 'men' ? 'men' : 'women';
        if (g === state.prefs.gender) return;
        const hadSamples = hasSampleItems();
        state.prefs.gender = g;
        DB.savePrefs(state.prefs);
        I18N.setGender(g);
        state.outfitIndex = 0;
        state.customOutfit = null;
        if (hadSamples && ownItems().length === 0) {
          await loadSamples();
        }
        renderSettingsSheet();
        renderAll();
        return;
      }
      if (act === 'set-hijab') {
        state.prefs.hijabPref = el.dataset.val !== 'off';
        DB.savePrefs(state.prefs);
        state.outfitIndex = 0;
        state.customOutfit = null;
        renderSettingsSheet();
        renderAll();
        return;
      }
      if (act === 'export-backup') {
        const payload = DB.buildBackupObject(state.items);
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `albes-eh-backup-${I18N.todayIso()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        showToast('اتحفظت نسخة احتياطية من دولابك.');
        return;
      }
      if (act === 'import-backup') {
        els.inputBackup.click();
        return;
      }
      if (act === 'pack-days') {
        const delta = Number(el.dataset.delta) || 0;
        state.packState.days = Math.max(2, Math.min(14, state.packState.days + delta));
        renderPackSheet();
        return;
      }
      if (act === 'pack-place') {
        state.packState.place = el.dataset.place || 'خروجة';
        renderPackSheet();
        return;
      }
      if (act === 'toggle-pack-item') {
        const checks = DB.getPackChecks();
        const pk = el.dataset.packKey;
        const id = el.dataset.itemId;
        checks[pk] = checks[pk] || {};
        checks[pk][id] = !checks[pk][id];
        DB.savePackChecks(checks);
        renderPackSheet();
        return;
      }
      if (act === 'copy-pack-list') {
        const plan = state.engine.buildPackingList(state.items, state.packState.days, state.packState.place, effectiveWeatherBucket(), {
          gender: state.prefs.gender,
          hijabEnabled: isHijabActive()
        });
        const lines = [`شنطة سفر (${I18N.plural(plan.days, 'يوم', 'يومين', 'أيام', 'يوم')} · ${plan.place}):`];
        for (const g of plan.groups) {
          lines.push(`\n${g.title}:`);
          for (const it of g.items) lines.push(`- ${itemLongLabel(it)}`);
        }
        const text = lines.join('\n');
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
          }
          showToast('اتنسخت قائمة شنطة السفر.');
        } catch (_) {
          showToast(I18N.t('جهّزنا القائمة، تقدر تراجعها هنا.', 'جهّزنا القائمة، تقدري تراجعيها هنا.'));
        }
      }
    });

    // Escape closes top sheet
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.sheetStack.length > 0) {
        closeTopSheet(false);
      }
    });

    // Back navigation listener
    window.addEventListener('popstate', handlePopState);

    // Re-check app-settings.json on visibilitychange (throttled >= 60s)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        recheckSettings();
      }
    });
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {});
  }

  function dismissSplash() {
    if (!els.splash) return;
    if (prefersReducedMotion()) {
      els.splash.classList.add('is-done');
    } else {
      setTimeout(() => {
        els.splash.classList.add('is-done');
      }, 420);
    }
  }

  async function bootstrap() {
    cacheDom();
    hydrateStaticIcons();
    state.apkMode = DB.detectApkMode();
    if (state.apkMode) {
      document.documentElement.dataset.apk = '1';
    }

    const ok = await loadAllData();
    if (!ok) {
      state.screen = 'offline';
      els.splash.classList.add('is-done');
      els.welcome.classList.add('hidden');
      els.app.classList.add('hidden');
      els.offlineInit.classList.remove('hidden');
      return;
    }

    els.offlineInit.classList.add('hidden');
    state.items = await DB.getAllItems();
    state.saved = DB.getSavedOutfits();
    state.wears = DB.getWears();
    state.plan = DB.getPlan();
    registerSW();

    if (state.prefs.gender === 'women' || state.prefs.gender === 'men') {
      I18N.setGender(state.prefs.gender);
      enterApp(state.prefs.gender, true);
    } else {
      showWelcome(true);
      try {
        history.replaceState({ albes: true, layer: 'welcome' }, '');
      } catch (_) {}
    }

    dismissSplash();
  }

  document.addEventListener('DOMContentLoaded', () => {
    cacheDom();
    bindEvents();
    bootstrap();
  });
})();
