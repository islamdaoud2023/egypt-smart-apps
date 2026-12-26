/* App bootstrapper & history router for عايز اسافر (v1)
   - Cloud data loading with offline first-visit retry screen
   - history.pushState / popstate routing so Android WebView Back button works seamlessly
   - APK mode (?apk=1 remembered in sessionStorage)
   - Re-checks app-settings.json on visibilitychange (throttled >= 60s)
   - Registers Service Worker at ../sw.js with scope ../ */

(function () {
  'use strict';

  const U = window.Utils;
  const appEl = document.getElementById('app');

  const state = {
    view: 'home',
    countryId: null,
    initialSection: null,
    query: '',
    filter: 'all',
    bigText: Boolean(U.getStorageJson('big_text', false)),
    homeScrollY: 0,
    pushedDepth: 0
  };

  let data = {
    appSettings: null,
    countries: [],
    egyptPapers: { items: [] },
    lookups: {}
  };

  let lastSettingsCheck = 0;

  /* APK mode detection */
  (function initApkMode() {
    try {
      const params = new URLSearchParams(location.search);
      if (params.get('apk') === '1') {
        sessionStorage.setItem('ayez-asafer:apk', '1');
      }
      if (sessionStorage.getItem('ayez-asafer:apk') === '1') {
        document.documentElement.classList.add('apk-mode');
      }
    } catch (_) {}
  })();

  /* Apply persisted big-text mode */
  if (state.bigText) {
    document.documentElement.classList.add('big-text');
  }

  /* Register service worker */
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {});
    });
  }

  function applyThemeFromSettings(settings) {
    if (!settings || !settings.theme) return;
    const t = settings.theme;
    const root = document.documentElement;
    if (t.navy) root.style.setProperty('--brand-navy', t.navy);
    if (t.teal) root.style.setProperty('--brand-teal', t.teal);
    if (t.sand) root.style.setProperty('--brand-sand', t.sand);
    if (t.gold) root.style.setProperty('--brand-gold', t.gold);
  }

  function parseHash() {
    const h = (location.hash || '').replace(/^#/, '');
    if (h.startsWith('country=')) {
      const parts = h.slice(8).split(':');
      return { view: 'country', id: decodeURIComponent(parts[0]), section: parts[1] || null };
    }
    return { view: 'home', id: null, section: null };
  }

  function toggleBigText() {
    state.bigText = !state.bigText;
    document.documentElement.classList.toggle('big-text', state.bigText);
    U.setStorageJson('big_text', state.bigText);
  }

  function renderCurrentView(opts) {
    const animate = !(opts && opts.animate === false);
    if (state.view === 'country' && state.countryId) {
      const country = data.countries.find((c) => c.id === state.countryId && c.on !== false);
      if (country) {
        document.title = `${country.name} — عايز اسافر`;
        window.CountryView.renderCountry(appEl, {
          country,
          appSettings: data.appSettings,
          egyptPapers: data.egyptPapers,
          lookups: data.lookups,
          initialSection: state.initialSection,
          onBack: goBackFromCountry
        });
        if (!state.initialSection) window.scrollTo(0, 0);
        return;
      }
      /* Fallback if country ID disabled/missing */
      state.view = 'home';
      state.countryId = null;
      state.initialSection = null;
    }

    window.CountryView.cleanupCountryObservers();
    document.title = (data.appSettings && data.appSettings.app_name) || 'عايز اسافر';
    window.HomeView.renderHome(appEl, {
      state,
      appSettings: data.appSettings,
      countries: data.countries,
      lookups: data.lookups,
      animate,
      onOpenCountry: openCountry,
      onToggleBigText: toggleBigText,
      onToneChange: () => renderCurrentView({ animate: false })
    });
    requestAnimationFrame(() => window.scrollTo(0, state.homeScrollY || 0));
  }

  function openCountry(countryId, section) {
    state.homeScrollY = window.scrollY || 0;
    state.view = 'country';
    state.countryId = countryId;
    state.initialSection = section || null;
    state.pushedDepth++;
    const hash = '#country=' + encodeURIComponent(countryId) + (section ? ':' + encodeURIComponent(section) : '');
    try {
      history.pushState({ view: 'country', id: countryId, section: section || null }, '', location.pathname + location.search + hash);
    } catch (_) {}
    renderCurrentView();
  }

  function goBackFromCountry() {
    if (state.pushedDepth > 0) {
      history.back();
    } else {
      state.view = 'home';
      state.countryId = null;
      state.initialSection = null;
      try {
        history.replaceState({ view: 'home' }, '', location.pathname + location.search);
      } catch (_) {}
      renderCurrentView();
    }
  }

  window.addEventListener('popstate', (event) => {
    const st = event.state;
    if (st && st.view === 'country' && st.id) {
      state.view = 'country';
      state.countryId = st.id;
      state.initialSection = st.section || null;
    } else {
      const fromHash = parseHash();
      if (fromHash.view === 'country' && fromHash.id) {
        state.view = 'country';
        state.countryId = fromHash.id;
        state.initialSection = fromHash.section;
      } else {
        state.view = 'home';
        state.countryId = null;
        state.initialSection = null;
        if (state.pushedDepth > 0) state.pushedDepth--;
      }
    }
    renderCurrentView();
  });

  function renderOfflineScreen() {
    appEl.innerHTML = `
      <div class="offline-screen" id="offline-screen" role="alert">
        <img class="offline-img" src="../img/ayez-asafer_empty_search.webp" alt="" onerror="this.style.display='none'">
        <h1 class="offline-title">مفيش نت دلوقتي</h1>
        <p class="offline-desc">مفيش نت دلوقتي. اتأكد إن النت شغال وجرّب تاني.</p>
        <button type="button" class="btn btn-primary" id="offline-retry-btn">جرّب تاني</button>
      </div>
    `;
    const retry = document.getElementById('offline-retry-btn');
    if (retry) {
      retry.addEventListener('click', () => {
        retry.disabled = true;
        retry.textContent = 'ثانية واحدة...';
        boot();
      });
    }
  }

  async function boot() {
    try {
      const [settingsRes, countriesRes, papersRes, lookupsRes] = await Promise.all([
        U.cloudLoadJson('app-settings.json', 4000),
        U.cloudLoadJson('countries.json', 4000),
        U.cloudLoadJson('egypt-papers.json', 4000),
        U.cloudLoadJson('lookups.json', 4000)
      ]);
      lastSettingsCheck = Date.now();

      data.appSettings = settingsRes.data || {};
      const cRaw = countriesRes.data;
      data.countries = Array.isArray(cRaw) ? cRaw : (Array.isArray(cRaw && cRaw.countries) ? cRaw.countries : []);
      data.egyptPapers = papersRes.data || { items: [] };
      data.lookups = lookupsRes.data || {};

      applyThemeFromSettings(data.appSettings);

      const initial = parseHash();
      if (initial.view === 'country' && initial.id) {
        state.view = 'country';
        state.countryId = initial.id;
        state.initialSection = initial.section;
        try {
          history.replaceState({ view: 'country', id: initial.id, section: initial.section }, '', location.href);
        } catch (_) {}
      } else {
        try {
          history.replaceState({ view: 'home' }, '', location.pathname + location.search);
        } catch (_) {}
      }

      renderCurrentView();
    } catch (_) {
      renderOfflineScreen();
    }
  }

  /* Re-check cloud settings on tab/app return, throttled >= 60s */
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastSettingsCheck < 60000) return;
    lastSettingsCheck = Date.now();
    U.cloudLoadJson('app-settings.json', 4000)
      .then((res) => {
        if (!res || !res.data) return;
        const prev = JSON.stringify(data.appSettings);
        const next = JSON.stringify(res.data);
        if (prev !== next) {
          data.appSettings = res.data;
          applyThemeFromSettings(data.appSettings);
          renderCurrentView();
        }
      })
      .catch(() => {});
  });

  boot();
})();
