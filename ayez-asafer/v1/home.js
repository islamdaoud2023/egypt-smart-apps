/* Home screen module for عايز اسافر (v1)
   - Compact plane-window hero (<= 175px tall on mobile)
   - Search bar (Arabic, English, city keywords) + clear button + live count
   - 5 entry-type filter chips
   - "كمّل سفرتك" resume card for half-finished checklists
   - Responsive country grid (2 cols phone, 4 cols desktop)
   - Empty search state with ayez-asafer_empty_search.webp compass image
   - Subtle tone switcher (محايد / ليك / ليكي) and big-text "أ+" control */

(function (global) {
  'use strict';

  const U = global.Utils;

  const FILTERS = [
    { id: 'all', label: 'كل البلاد' },
    { id: 'visa_free', label: 'من غير فيزا' },
    { id: 'evisa', label: 'فيزا أونلاين' },
    { id: 'conditional', label: 'حسب فيزتك' },
    { id: 'embassy', label: 'من السفارة' }
  ];

  function matchesFilter(country, filterId) {
    if (!filterId || filterId === 'all') return true;
    const t = country.type || '';
    if (filterId === 'visa_free') return t === 'visa_free';
    if (filterId === 'evisa') return t === 'evisa' || t === 'on_arrival';
    if (filterId === 'conditional') return t === 'conditional';
    if (filterId === 'embassy') return t === 'embassy' || t === 'sponsor';
    return true;
  }

  function buildSearchIndex(country, lookups) {
    const extra = (lookups && lookups.country_search_words && lookups.country_search_words[country.id]) || '';
    const hotelCities = (country.hotels || []).map((h) => `${h.city_ar || ''} ${h.city_en || ''}`).join(' ');
    const entryLabel = (lookups && lookups.entry_types && lookups.entry_types[country.type]) || '';
    const raw = [
      country.id,
      country.name,
      country.city,
      country.airport,
      country.hotel_city,
      hotelCities,
      entryLabel,
      extra
    ].filter(Boolean).join(' ');
    return U.normalizeSearch(raw);
  }

  function matchesQuery(country, query, lookups) {
    const normQ = U.normalizeSearch(query);
    if (!normQ) return true;
    const idx = buildSearchIndex(country, lookups);
    const tokens = normQ.split(' ').filter(Boolean);
    return tokens.every((tok) => {
      if (idx.includes(tok)) return true;
      /* Forgive missing/extra leading ال for Arabic queries */
      if (tok.startsWith('ال') && tok.length > 3 && idx.includes(tok.slice(2))) return true;
      return false;
    });
  }

  function getToneShortLabel() {
    const t = U.getTone();
    if (t === 'm') return 'ليك';
    if (t === 'f') return 'ليكي';
    return 'ليك/ليكي';
  }

  function cycleTone() {
    const current = U.getTone();
    const next = current === 'neutral' ? 'm' : (current === 'm' ? 'f' : 'neutral');
    U.setTone(next);
    return next;
  }

  function renderHome(container, ctx) {
    const { state, appSettings, countries, lookups, onOpenCountry, onToggleBigText, onToneChange } = ctx;
    const features = (appSettings && appSettings.features) || {};
    const showSearch = features.search !== false;
    const showFilters = features.filters !== false;
    const showBigText = features.big_text !== false;
    const showResume = features.resume_trip !== false && features.checklist !== false;
    const notice = appSettings && appSettings.notice;
    const showNotice = Boolean(notice && notice.show && String(notice.text || '').trim());

    const activeCountries = (Array.isArray(countries) ? countries : []).filter((c) => c && c.on !== false);
    const activeFilter = showFilters ? (state.filter || 'all') : 'all';
    const activeQuery = showSearch ? (state.query || '') : '';
    const isFiltered = Boolean(U.normalizeSearch(activeQuery) || activeFilter !== 'all');
    const filtered = activeCountries.filter((c) => matchesFilter(c, activeFilter) && matchesQuery(c, activeQuery, lookups));
    const resume = showResume ? U.getResumeCandidate(activeCountries) : null;

    const logoSrc = U.resolveImg((appSettings && appSettings.logo) || 'img/ayez-asafer_logo.webp');
    const subtitle = U.tone(
      'اختاروا البلد، وهنمشي خطوة بخطوة',
      'اختار البلد، وهنمشي معاك خطوة بخطوة',
      'اختاري البلد، وهنمشي معاكي خطوة بخطوة'
    );
    const currentTone = U.getTone();
    const latestChecked = activeCountries.reduce((acc, c) => (c.checked && c.checked > acc ? c.checked : acc), '');

    const countText = isFiltered
      ? `${U.formatNumber(filtered.length)} من ${U.formatNumber(activeCountries.length)}`
      : U.countLabel(activeCountries.length, 'بلد واحد', 'بلدين', 'بلاد', 'بلد');

    const resumeHtml = resume ? `
      <button type="button" class="resume-card" id="resume-trip-btn">
        <img class="resume-thumb" src="${U.resolveImg(resume.country.card || resume.country.image)}" alt="" loading="eager">
        <div class="resume-body">
          <p class="resume-title">كمّل تجهيز ورق ${U.escapeHtml(resume.country.name)}</p>
          <p class="resume-sub">جهزت ${U.formatNumber(resume.progress.checked)} من ${U.formatNumber(resume.progress.total)}</p>
          <div class="progress-track" aria-hidden="true">
            <div class="progress-fill" style="width:${Math.round((resume.progress.checked / resume.progress.total) * 100)}%"></div>
          </div>
        </div>
        ${U.iconHtml('arrow', 'icon-sm')}
      </button>
    ` : '';

    const gridOrEmptyHtml = filtered.length > 0
      ? `<div class="countries-grid" id="countries-grid">
          ${filtered.map((c, idx) => renderCountryCard(c, lookups, features.checklist !== false, idx < 4)).join('')}
         </div>`
      : `<div class="empty-state" id="empty-search-state">
          <img class="empty-state-img" src="../img/ayez-asafer_empty_search.webp" alt="">
          <p class="empty-state-text">مش لاقيين &quot;${U.escapeHtml(activeQuery.trim() || 'الاختيار ده')}&quot; لسه. جرّب اسم تاني، أو شوف كل البلاد.</p>
          <button type="button" class="btn btn-primary" id="show-all-btn">شوف كل البلاد</button>
         </div>`;

    const viewClass = ctx.animate === false ? 'home-view' : 'home-view view-enter';
    container.innerHTML = `
      <div class="${viewClass}">
        <header class="home-hero">
          <img class="home-hero-img" src="../img/ayez-asafer_hero.webp" alt="" loading="eager">
          <div class="home-hero-scrim" aria-hidden="true"></div>
          <div class="home-hero-inner">
            <div class="home-topbar">
              <div class="home-brand">
                <img class="home-logo" src="${logoSrc}" alt="عايز اسافر">
              </div>
              <div class="home-actions">
                <button type="button" class="btn-hero hero-chip-btn" id="hero-tone-btn" aria-label="طريقة الكلام: ${U.escapeHtml(getToneShortLabel())}">${U.escapeHtml(getToneShortLabel())}</button>
                ${showBigText ? `<button type="button" class="btn-hero hero-chip-btn hero-bigtext-btn" id="big-text-btn" aria-pressed="${state.bigText ? 'true' : 'false'}" aria-label="كبّر الكلام">أ+</button>` : ''}
              </div>
            </div>
            <div class="home-hero-copy">
              <h1 class="home-title">رايح فين؟</h1>
              <p class="home-subtitle">${U.escapeHtml(subtitle)}</p>
            </div>
          </div>
        </header>

        ${showNotice ? `
          <div class="notice-banner" role="note" id="cloud-notice">
            <div class="container notice-banner-inner">
              ${U.iconHtml('info', 'icon-sm')}
              <span>${U.formatRichText(notice.text)}</span>
            </div>
          </div>
        ` : ''}

        <main class="home-main container">
          ${showSearch ? `
            <div class="search-wrap" role="search">
              <span class="search-icon" aria-hidden="true">${U.iconHtml('search')}</span>
              <label for="country-search" class="sr-only">دوّر على بلد</label>
              <input
                type="search"
                id="country-search"
                class="search-input"
                placeholder="دوّر على بلد: دبي، تركيا، Paris..."
                value="${U.escapeHtml(activeQuery)}"
                autocomplete="off"
                enterkeyhint="search"
              >
              <button type="button" id="search-clear-btn" class="search-clear" aria-label="امسح البحث" ${activeQuery ? '' : 'hidden'}>
                ${U.INLINE_SVG.close}
              </button>
            </div>
          ` : ''}

          ${showFilters ? `
            <div class="filters-row" role="group" aria-label="فلتر نوع الفيزا">
              ${FILTERS.map((f) => `
                <button
                  type="button"
                  class="filter-chip"
                  data-filter="${f.id}"
                  aria-pressed="${activeFilter === f.id ? 'true' : 'false'}"
                >${f.label}</button>
              `).join('')}
            </div>
          ` : ''}

          <div class="results-meta">
            <span id="results-count">${U.escapeHtml(countText)}</span>
            ${isFiltered ? `<button type="button" class="btn-link" id="reset-filters-inline" style="background:none;border:0;color:var(--teal);font-weight:600;cursor:pointer;min-height:44px;padding:0 6px;">شوف كل البلاد</button>` : ''}
          </div>

          <div id="resume-slot">${resumeHtml}</div>
          <div id="grid-slot">${gridOrEmptyHtml}</div>
        </main>

        <footer class="app-footer">
          <div class="container footer-inner">
            <div class="footer-text">
              <p>كل المعلومات من المواقع الرسمية للدول وسفاراتها.</p>
              ${latestChecked ? `<p>آخر مراجعة: ${U.escapeHtml(U.formatDateAr(latestChecked))}</p>` : ''}
            </div>
            <div class="tone-control" role="group" aria-label="طريقة الكلام">
              <button type="button" class="tone-option" data-tone="neutral" aria-pressed="${currentTone === 'neutral' ? 'true' : 'false'}">محايد</button>
              <button type="button" class="tone-option" data-tone="m" aria-pressed="${currentTone === 'm' ? 'true' : 'false'}">ليك</button>
              <button type="button" class="tone-option" data-tone="f" aria-pressed="${currentTone === 'f' ? 'true' : 'false'}">ليكي</button>
            </div>
          </div>
        </footer>
      </div>
    `;

    /* Wire events */
    const bigTextBtn = container.querySelector('#big-text-btn');
    if (bigTextBtn) {
      bigTextBtn.addEventListener('click', () => {
        onToggleBigText();
        bigTextBtn.setAttribute('aria-pressed', state.bigText ? 'true' : 'false');
      });
    }

    const heroToneBtn = container.querySelector('#hero-tone-btn');
    if (heroToneBtn) {
      heroToneBtn.addEventListener('click', () => {
        const next = cycleTone();
        onToneChange(next);
      });
    }

    container.querySelectorAll('.tone-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-tone');
        U.setTone(val);
        onToneChange(val);
      });
    });

    function updateGridOnly() {
      const fId = showFilters ? (state.filter || 'all') : 'all';
      const q = showSearch ? (state.query || '') : '';
      const filteredNow = activeCountries.filter((c) => matchesFilter(c, fId) && matchesQuery(c, q, lookups));
      const filteredFlag = Boolean(U.normalizeSearch(q) || fId !== 'all');

      const countEl = container.querySelector('#results-count');
      if (countEl) {
        countEl.textContent = filteredFlag
          ? `${U.formatNumber(filteredNow.length)} من ${U.formatNumber(activeCountries.length)}`
          : U.countLabel(activeCountries.length, 'بلد واحد', 'بلدين', 'بلاد', 'بلد');
      }

      const inlineReset = container.querySelector('#reset-filters-inline');
      const meta = container.querySelector('.results-meta');
      if (filteredFlag && !inlineReset && meta) {
        const b = document.createElement('button');
        b.type = 'button';
        b.id = 'reset-filters-inline';
        b.textContent = 'شوف كل البلاد';
        b.style.cssText = 'background:none;border:0;color:var(--teal);font-weight:600;cursor:pointer;min-height:44px;padding:0 6px;';
        b.addEventListener('click', resetAll);
        meta.appendChild(b);
      } else if (!filteredFlag && inlineReset) {
        inlineReset.remove();
      }

      const gridSlot = container.querySelector('#grid-slot');
      if (!gridSlot) return;
      if (filteredNow.length > 0) {
        gridSlot.innerHTML = `<div class="countries-grid" id="countries-grid">
          ${filteredNow.map((c, idx) => renderCountryCard(c, lookups, features.checklist !== false, idx < 4)).join('')}
        </div>`;
        bindCardClicks(gridSlot);
      } else {
        gridSlot.innerHTML = `<div class="empty-state" id="empty-search-state">
          <img class="empty-state-img" src="../img/ayez-asafer_empty_search.webp" alt="">
          <p class="empty-state-text">مش لاقيين &quot;${U.escapeHtml(q.trim() || 'الاختيار ده')}&quot; لسه. جرّب اسم تاني، أو شوف كل البلاد.</p>
          <button type="button" class="btn btn-primary" id="show-all-btn">شوف كل البلاد</button>
        </div>`;
        const showAllBtn = gridSlot.querySelector('#show-all-btn');
        if (showAllBtn) showAllBtn.addEventListener('click', resetAll);
      }

      const clearBtn = container.querySelector('#search-clear-btn');
      if (clearBtn) clearBtn.hidden = !q;

      container.querySelectorAll('.filter-chip').forEach((chip) => {
        chip.setAttribute('aria-pressed', chip.getAttribute('data-filter') === fId ? 'true' : 'false');
      });
    }

    function resetAll() {
      state.query = '';
      state.filter = 'all';
      const input = container.querySelector('#country-search');
      if (input) input.value = '';
      updateGridOnly();
    }

    function bindCardClicks(root) {
      root.querySelectorAll('.country-card').forEach((card) => {
        card.addEventListener('click', () => {
          const id = card.getAttribute('data-country-id');
          if (id) onOpenCountry(id, null);
        });
      });
    }

    const searchInput = container.querySelector('#country-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.query = e.target.value;
        updateGridOnly();
      });
    }

    const clearBtn = container.querySelector('#search-clear-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        state.query = '';
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        updateGridOnly();
      });
    }

    container.querySelectorAll('.filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.filter = chip.getAttribute('data-filter') || 'all';
        updateGridOnly();
      });
    });

    const resetInline = container.querySelector('#reset-filters-inline');
    if (resetInline) resetInline.addEventListener('click', resetAll);

    const showAllEmpty = container.querySelector('#show-all-btn');
    if (showAllEmpty) showAllEmpty.addEventListener('click', resetAll);

    const resumeBtn = container.querySelector('#resume-trip-btn');
    if (resumeBtn && resume) {
      resumeBtn.addEventListener('click', () => {
        onOpenCountry(resume.country.id, 'docs');
      });
    }

    bindCardClicks(container);
  }

  function renderCountryCard(country, lookups, showProgress, eager) {
    const entryTypes = (lookups && lookups.entry_types) || {};
    const entryLabel = entryTypes[country.type] || 'تفاصيل الدخول';
    const imgSrc = U.resolveImg(country.card || country.image);
    const prog = showProgress ? U.getChecklistProgress(country) : null;
    const progBadge = prog && prog.checked > 0
      ? `<span class="country-card-progress">${U.formatNumber(prog.checked)}/${U.formatNumber(prog.total)}</span>`
      : '';

    return `
      <button type="button" class="country-card" data-country-id="${U.escapeHtml(country.id)}" aria-label="${U.escapeHtml(country.name)} — ${U.escapeHtml(entryLabel)}">
        <img
          class="country-card-img"
          src="${imgSrc}"
          alt="${U.escapeHtml(country.name)}"
          loading="${eager ? 'eager' : 'lazy'}"
          decoding="async"
        >
        <div class="country-card-scrim" aria-hidden="true"></div>
        ${progBadge}
        <div class="country-card-info">
          <h2 class="country-card-name">${U.escapeHtml(country.name)}</h2>
          <p class="country-card-type">${U.escapeHtml(entryLabel)}</p>
        </div>
      </button>
    `;
  }

  global.HomeView = {
    renderHome,
    matchesFilter,
    matchesQuery
  };
})(window);
