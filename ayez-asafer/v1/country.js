/* Country detail view for عايز اسافر (v1)
   Covers T7-T23, T25 (Honest Trip Budget Calculator), and fixes all brief faults:
   - ALL visa cards ALWAYS display entries (عدد مرات الدخول), even in groups like Turkey.
   - ALL section tabs & flight booking buttons are >= 44px tall.
   - ALL detail sections start CLOSED (aria-expanded="false") so page is short & calm.
   - Internal step links (app:tickets, app:hotel, app:visa, app:egypt) open & scroll smoothly.
   - Null/unconfirmed data strictly shows "لسه بنتأكد منها" without guessing or throwing. */

(function (global) {
  'use strict';

  const U = global.Utils;

  const APP_LINK_MAP = {
    'app:tickets': 'flights',
    'app:flights': 'flights',
    'app:hotel': 'hotels',
    'app:hotels': 'hotels',
    'app:visa': 'visa',
    'app:visas': 'visa',
    'app:docs': 'docs',
    'app:egypt': 'egypt',
    'app:steps': 'steps'
  };

  let activeObserver = null;

  function cleanupCountryObservers() {
    if (activeObserver) {
      activeObserver.disconnect();
      activeObserver = null;
    }
  }

  function mapDestinationCodes(toStr, lookups) {
    const map = (lookups && lookups.destination_airports) || {};
    if (!toStr) return '';
    return String(toStr)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((code) => map[code] || code)
      .join(' أو ');
  }

  function getDepartureOptions(country, appSettings, lookups) {
    const airlines = Array.isArray(country.airlines) ? country.airlines : [];
    const present = new Set();
    airlines.forEach((a) => {
      (Array.isArray(a.from) ? a.from : []).forEach((code) => {
        if (code) present.add(String(code).toUpperCase());
      });
    });

    const configured = Array.isArray(appSettings && appSettings.departures) && appSettings.departures.length > 0
      ? appSettings.departures
      : Object.entries((lookups && lookups.egypt_airports) || {}).map(([code, name]) => ({ code, name }));

    return configured.filter((d) => d && d.code && present.has(String(d.code).toUpperCase()));
  }

  function buildWhatsAppSummary(country, lookups, docsProgress) {
    const entryLabel = (lookups && lookups.entry_types && lookups.entry_types[country.type]) || '';
    const cheapFlight = U.getCheapestFlight(country, lookups);
    const cheapHotel = U.getCheapestHotel(country, lookups);
    const visaLine = (country.glance && country.glance.visa) || entryLabel || 'لسه بنتأكد منها';
    const costLine = (country.glance && country.glance.cost) || 'لسه بنتأكد منها';
    const lines = [
      `السفر لـ ${country.name}`,
      `الفيزا: ${visaLine} (${U.localizeProseDigits(costLine)})`,
      cheapFlight
        ? `أرخص طيران لقيناه: من ${U.formatNumber(cheapFlight.egp)} جنيه (${cheapFlight.label})`
        : 'أرخص طيران: لسه بنتأكد منها',
      cheapHotel
        ? `الفندق من: ${U.formatNumber(cheapHotel.egp)} جنيه في الليلة`
        : 'الفنادق: لسه بنتأكد منها'
    ];
    if (docsProgress && docsProgress.total > 0) {
      lines.push(`الورق: جهزت ${U.formatNumber(docsProgress.checked)} من ${U.formatNumber(docsProgress.total)}`);
    }
    if (country.checked) {
      lines.push(`آخر مراجعة: ${U.formatDateAr(country.checked)}`);
    }
    lines.push('من تطبيق عايز اسافر');
    return 'https://wa.me/?text=' + encodeURIComponent(lines.join('\n'));
  }

  function buildGoogleFlightsUrl(country, selectedAirport) {
    const origin = (selectedAirport && selectedAirport !== 'all') ? selectedAirport : 'CAI';
    const dest = country.airport || '';
    const q = `Flights to ${dest} from ${origin} round trip`;
    return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}&hl=ar&curr=EGP`;
  }

  function buildHotelFallbackLinks(cityEn, cityAr) {
    const q = encodeURIComponent(cityEn || cityAr || '');
    const slug = encodeURIComponent(String(cityEn || '').trim().replace(/\s+/g, '-'));
    return [
      { label: `فنادق ${cityAr} على Booking`, url: `https://www.booking.com/searchresults.html?ss=${q}` },
      { label: `شقق في ${cityAr} على Airbnb`, url: `https://www.airbnb.com/s/${slug}/homes` },
      { label: `قارن في Google Hotels`, url: `https://www.google.com/travel/hotels/${q}?hl=ar&curr=EGP` }
    ];
  }

  function renderCountry(container, ctx) {
    cleanupCountryObservers();
    const { country, appSettings, egyptPapers, lookups, initialSection, onBack } = ctx;
    const features = (appSettings && appSettings.features) || {};
    const showTickets = features.tickets !== false;
    const showChecklist = features.checklist !== false;
    const showShare = features.share !== false;

    const paths = Array.isArray(country.paths) ? country.paths : [];
    const visas = Array.isArray(country.visas) ? country.visas : [];
    const airlines = Array.isArray(country.airlines) ? country.airlines : [];
    const hotels = Array.isArray(country.hotels) ? country.hotels : [];
    const docs = Array.isArray(country.docs) ? country.docs : [];
    const approvals = Array.isArray(country.approvals) ? country.approvals : [];
    const notes = Array.isArray(country.notes) ? country.notes : [];
    const sources = Array.isArray(country.sources) ? country.sources : [];

    const filteredEgyptPapers = (Array.isArray(egyptPapers && egyptPapers.items) ? egyptPapers.items : [])
      .filter((p) => {
        const applies = Array.isArray(p.applies) ? p.applies : [];
        return applies.includes('all') || applies.includes(country.id);
      });

    /* Per-country local state */
    const savedCase = Number(U.getStorageJson('case:' + country.id, 0));
    const localState = {
      caseIdx: (paths.length > 0 && savedCase >= 0 && savedCase < paths.length) ? savedCase : 0,
      showAllAirlines: false,
      airport: 'all',
      hotelCityIdx: 0,
      nights: 5,
      calcTier: 'budget',
      includeFlight: true,
      customFlight: null
    };

    const departureOptions = getDepartureOptions(country, appSettings, lookups);
    const savedAirport = U.getStorageJson('airport', 'all');
    if (savedAirport && savedAirport !== 'all' && departureOptions.some((d) => d.code === savedAirport)) {
      localState.airport = savedAirport;
    }

    const cheapestFlight = U.getCheapestFlight(country, lookups);
    const cheapestHotel = U.getCheapestHotel(country, lookups);
    const docsProg = U.getChecklistProgress(country);
    const entryLabel = (lookups && lookups.entry_types && lookups.entry_types[country.type]) || '';
    const visaHint = U.extractVisaFeeHint(country);

    /* Determine primary hotel city index */
    if (country.hotel_city && hotels.length > 1) {
      const idx = hotels.findIndex((h) => String(h.city_en || '').toLowerCase() === String(country.hotel_city).toLowerCase());
      if (idx >= 0) localState.hotelCityIdx = idx;
    }

    const tabs = [
      { id: 'summary', label: 'الملخص' },
      { id: 'steps', label: 'الخطوات' },
      { id: 'visa', label: 'الفيزا' },
      ...(showTickets ? [{ id: 'flights', label: 'الطيارة' }] : []),
      { id: 'hotels', label: 'الفندق' },
      ...(showChecklist ? [{ id: 'docs', label: 'الورق' }] : []),
      { id: 'egypt', label: 'من مصر' }
    ];

    const heroSrc = U.resolveImg(country.image || country.card);
    const waUrl = buildWhatsAppSummary(country, lookups, docsProg);

    const stepCount = paths[localState.caseIdx] && Array.isArray(paths[localState.caseIdx].steps)
      ? paths[localState.caseIdx].steps.length
      : 0;

    const flightsMeta = (() => {
      if (airlines.length === 0) return 'لسه بنتأكد منها';
      const cnt = U.countLabel(airlines.length, 'شركة واحدة', 'شركتين', 'شركات', 'شركة');
      return cheapestFlight ? `${cnt} · من ${U.formatNumber(cheaphestNum(cheapestFlight.egp))} جنيه` : cnt;
    })();

    const visaMeta = (() => {
      const cnt = U.countLabel(visas.length, 'نوع واحد', 'نوعين', 'أنواع', 'نوع');
      const cost = country.glance && country.glance.cost ? U.localizeProseDigits(country.glance.cost) : '';
      return cost ? `${cnt} · ${cost}` : cnt;
    })();

    const docsMetaText = () => {
      const p = U.getChecklistProgress(country);
      const base = p.total > 0
        ? (p.isComplete ? 'الورق كله جاهز' : (p.checked > 0 ? `جهزت ${U.formatNumber(p.checked)} من ${U.formatNumber(p.total)}` : U.countLabel(p.total, 'ورقة واحدة', 'ورقتين', 'ورقات', 'ورقة')))
        : 'مفيش ورق زيادة';
      return approvals.length > 0 ? `${base} · وموافقات مطلوبة` : base;
    };

    const hotelMeta = cheapestHotel
      ? `من ${U.formatNumber(cheapestHotel.egp)} جنيه في الليلة`
      : 'لسه بنتأكد منها';

    container.innerHTML = `
      <div class="country-view view-enter">
        <header class="country-hero">
          <img class="country-hero-img" src="${heroSrc}" alt="${U.escapeHtml(country.name)}" loading="eager">
          <div class="country-hero-scrim" aria-hidden="true"></div>
          <div class="country-hero-inner">
            <div class="country-topbar">
              <button type="button" class="btn btn-hero" id="back-home-btn" aria-label="رجوع لكل البلاد">
                ${U.iconHtml('back', 'icon-sm')}
                <span>رجوع</span>
              </button>
              ${showShare ? `
                <a href="${U.escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-hero" id="hero-share-btn" aria-label="ابعت على واتساب">
                  ${U.INLINE_SVG.share}
                  <span>شارك</span>
                </a>
              ` : ''}
            </div>
            <div class="country-hero-bottom">
              <h1 class="country-title">${U.escapeHtml(country.name)}</h1>
              <p class="country-subtitle">
                ${country.city ? `<span>${U.escapeHtml(country.city)}</span><span class="country-subtitle-sep" aria-hidden="true">•</span>` : ''}
                <span>${U.escapeHtml(entryLabel)}</span>
              </p>
            </div>
          </div>
        </header>

        <nav class="section-tabs" aria-label="أقسام الصفحة">
          <div class="section-tabs-inner" id="section-tabs-inner">
            ${tabs.map((t, i) => `
              <button type="button" class="section-tab" data-tab="${t.id}" aria-current="${i === 0 ? 'true' : 'false'}">${t.label}</button>
            `).join('')}
          </div>
        </nav>

        <main class="country-main">
          <!-- T8: Summary -->
          <section class="summary-section scroll-section" id="sec-summary" data-section="summary">
            ${country.headline ? `<p class="summary-headline">${U.formatRichText(country.headline)}</p>` : ''}

            <div class="glance-grid">
              <div class="glance-tile">
                <span class="glance-label">${U.iconHtml('passport', 'icon-sm')} الفيزا والتكلفة</span>
                <span class="glance-value">${U.formatRichText((country.glance && country.glance.visa) || entryLabel || 'لسه بنتأكد منها')}</span>
                <span class="glance-sub">${U.formatRichText((country.glance && country.glance.cost) || 'لسه بنتأكد منها')}</span>
              </div>

              <div class="glance-tile">
                <span class="glance-label">${U.iconHtml('clock', 'icon-sm')} بتطلع في</span>
                <span class="glance-value">${U.formatRichText((country.glance && country.glance.time) || 'لسه بنتأكد منها')}</span>
              </div>

              <div class="glance-tile">
                <span class="glance-label">${U.iconHtml('plane', 'icon-sm')} أرخص طيران</span>
                <span class="glance-value">${cheapestFlight ? `من ${U.formatNumber(cheapestFlight.egp)} ج.م` : 'لسه بنتأكد منها'}</span>
                <span class="glance-sub">${cheapestFlight ? `${cheapestFlight.label}${cheapestFlight.approx ? ' · تقريبي' : ''}` : 'السعر على موقع الشركة'}</span>
              </div>

              <div class="glance-tile">
                <span class="glance-label">${U.iconHtml('bed', 'icon-sm')} الفندق من</span>
                <span class="glance-value">${cheapestHotel ? `من ${U.formatNumber(cheapestHotel.egp)} ج.م` : 'لسه بنتأكد منها'}</span>
                <span class="glance-sub">${cheapestHotel ? 'في الليلة (تقريبي)' : 'اسأل مواقع الحجز'}</span>
              </div>
            </div>

            <button type="button" class="btn btn-primary btn-block" id="start-here-btn">
              <span>ابدأ من هنا: اعمل إيه بالترتيب</span>
              ${U.iconHtml('arrow', 'icon-sm')}
            </button>

            <p class="review-line">
              آخر مراجعة: ${U.escapeHtml(U.formatDateAr(country.checked))} · من المواقع الرسمية، بس القوانين بتتغير. اتأكد قبل ما تدفع.
            </p>
          </section>

          <!-- T9: ALL detail sections start CLOSED (aria-expanded="false") -->
          <div class="accordion-list">

            <!-- Steps (T10, T11) -->
            <section class="acc-card scroll-section" id="sec-steps" data-section="steps">
              <button type="button" class="acc-trigger" aria-expanded="false" aria-controls="panel-steps" data-acc-btn="steps">
                <span class="acc-icon-wrap">${U.iconHtml('list')}</span>
                <span class="acc-head-text">
                  <span class="acc-title">الخطوات</span>
                  <span class="acc-meta" id="meta-steps">${paths.length > 1 ? `${U.countLabel(paths.length, 'حالة واحدة', 'حالتين', 'حالات', 'حالة')} · ` : ''}${U.countLabel(stepCount, 'خطوة واحدة', 'خطوتين', 'خطوات', 'خطوة')}</span>
                </span>
                ${U.iconHtml('down', 'acc-chevron')}
              </button>
              <div class="acc-panel" id="panel-steps" hidden></div>
            </section>

            <!-- Visas (T12, T13) -->
            <section class="acc-card scroll-section" id="sec-visa" data-section="visa">
              <button type="button" class="acc-trigger" aria-expanded="false" aria-controls="panel-visa" data-acc-btn="visa">
                <span class="acc-icon-wrap">${U.iconHtml('passport')}</span>
                <span class="acc-head-text">
                  <span class="acc-title">الفيزا وأسعارها</span>
                  <span class="acc-meta">${U.escapeHtml(visaMeta)}</span>
                </span>
                ${U.iconHtml('down', 'acc-chevron')}
              </button>
              <div class="acc-panel" id="panel-visa" hidden></div>
            </section>

            <!-- Flights (T14, T15) -->
            ${showTickets ? `
              <section class="acc-card scroll-section" id="sec-flights" data-section="flights">
                <button type="button" class="acc-trigger" aria-expanded="false" aria-controls="panel-flights" data-acc-btn="flights">
                  <span class="acc-icon-wrap">${U.iconHtml('plane')}</span>
                  <span class="acc-head-text">
                    <span class="acc-title">تذاكر الطيارة</span>
                    <span class="acc-meta">${U.escapeHtml(flightsMeta)}</span>
                  </span>
                  ${U.iconHtml('down', 'acc-chevron')}
                </button>
                <div class="acc-panel" id="panel-flights" hidden></div>
              </section>
            ` : ''}

            <!-- Hotels (T16) + Budget Calculator (T25) -->
            <section class="acc-card scroll-section" id="sec-hotels" data-section="hotels">
              <button type="button" class="acc-trigger" aria-expanded="false" aria-controls="panel-hotels" data-acc-btn="hotels">
                <span class="acc-icon-wrap">${U.iconHtml('bed')}</span>
                <span class="acc-head-text">
                  <span class="acc-title">الفندق وحساب الميزانية</span>
                  <span class="acc-meta">${U.escapeHtml(hotelMeta)}</span>
                </span>
                ${U.iconHtml('down', 'acc-chevron')}
              </button>
              <div class="acc-panel" id="panel-hotels" hidden></div>
            </section>

            <!-- Required Papers (T17) + Approvals (T19) -->
            ${showChecklist ? `
              <section class="acc-card scroll-section" id="sec-docs" data-section="docs">
                <button type="button" class="acc-trigger" aria-expanded="false" aria-controls="panel-docs" data-acc-btn="docs">
                  <span class="acc-icon-wrap">${U.iconHtml('doc')}</span>
                  <span class="acc-head-text">
                    <span class="acc-title">الورق المطلوب</span>
                    <span class="acc-meta" id="meta-docs">${U.escapeHtml(docsMetaText())}</span>
                  </span>
                  ${U.iconHtml('down', 'acc-chevron')}
                </button>
                <div class="acc-panel" id="panel-docs" hidden></div>
              </section>
            ` : ''}

            <!-- Egyptian papers (T18) -->
            <section class="acc-card scroll-section" id="sec-egypt" data-section="egypt">
              <button type="button" class="acc-trigger" aria-expanded="false" aria-controls="panel-egypt" data-acc-btn="egypt">
                <span class="acc-icon-wrap">${U.iconHtml('flag')}</span>
                <span class="acc-head-text">
                  <span class="acc-title">ورق بتطلعه من مصر</span>
                  <span class="acc-meta">${U.escapeHtml(U.countLabel(filteredEgyptPapers.length, 'حاجة واحدة', 'حاجتين', 'حاجات', 'حاجة'))}</span>
                </span>
                ${U.iconHtml('down', 'acc-chevron')}
              </button>
              <div class="acc-panel" id="panel-egypt" hidden></div>
            </section>

            <!-- Good to know notes (T20) -->
            ${notes.length > 0 ? `
              <section class="acc-card scroll-section" id="sec-notes" data-section="notes">
                <button type="button" class="acc-trigger" aria-expanded="false" aria-controls="panel-notes" data-acc-btn="notes">
                  <span class="acc-icon-wrap">${U.iconHtml('info')}</span>
                  <span class="acc-head-text">
                    <span class="acc-title">مهم تعرفه</span>
                    <span class="acc-meta">${U.escapeHtml(U.countLabel(notes.length, 'نصيحة واحدة', 'نصيحتين', 'نصايح', 'نصيحة'))}</span>
                  </span>
                  ${U.iconHtml('down', 'acc-chevron')}
                </button>
                <div class="acc-panel" id="panel-notes" hidden>
                  <ul class="notes-list">
                    ${notes.map((n) => `<li>${U.formatRichText(n)}</li>`).join('')}
                  </ul>
                </div>
              </section>
            ` : ''}
          </div>

          <!-- T21 & T22: Sources & WhatsApp share footer -->
          <div class="country-footer">
            ${sources.length > 0 ? `
              <div class="sources-box">
                <details class="sub-disclosure" style="border-top:0;margin-top:0;">
                  <summary>
                    <span>المصادر الرسمية (${U.formatNumber(sources.length)})</span>
                    ${U.iconHtml('down', 'acc-chevron icon-sm')}
                  </summary>
                  <ul class="sources-list">
                    ${sources.map((s) => {
                      const url = U.safeUrl(s.url);
                      return url
                        ? `<li><a class="source-link" href="${U.escapeHtml(url)}" target="_blank" rel="noopener noreferrer"><span>${U.formatRichText(s.title || s.url)}</span>${U.INLINE_SVG.external}</a></li>`
                        : `<li><span class="source-link">${U.formatRichText(s.title || '')}</span></li>`;
                    }).join('')}
                  </ul>
                </details>
              </div>
            ` : ''}

            ${showShare ? `
              <a href="${U.escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-teal btn-block" id="footer-share-btn">
                ${U.INLINE_SVG.share}
                <span>ابعت المعلومات دي على واتساب</span>
              </a>
            ` : ''}

            <button type="button" class="btn btn-outline btn-block" id="footer-back-btn">
              ${U.iconHtml('back', 'icon-sm')}
              <span>رجوع لكل البلاد</span>
            </button>
          </div>
        </main>
      </div>
    `;

    /* Panel renderers */
    function renderStepsPanel() {
      const panel = container.querySelector('#panel-steps');
      if (!panel) return;
      if (paths.length === 0) {
        panel.innerHTML = `<p class="unconfirmed-text">لسه بنتأكد منها. اسأل الموقع الرسمي.</p>`;
        return;
      }
      const chosen = paths[localState.caseIdx] || paths[0];
      const steps = Array.isArray(chosen.steps) ? chosen.steps : [];
      const places = (lookups && lookups.step_places) || { online: 'أونلاين', in_person: 'بنفسك', at_airport: 'في المطار' };

      const caseHtml = paths.length > 1 ? `
        <div class="case-selector">
          <p class="field-label">${U.tone('إنتو أنهي حالة فيهم؟', 'إنت أنهي واحد فيهم؟', 'إنتي أنهي واحدة فيهم؟')}</p>
          <div class="case-buttons" role="group" aria-label="اختار حالتك">
            ${paths.map((p, i) => `
              <button type="button" class="case-btn" data-case-idx="${i}" aria-pressed="${localState.caseIdx === i ? 'true' : 'false'}">
                ${U.formatRichText(p.title || `اختيار ${i + 1}`)}
              </button>
            `).join('')}
          </div>
        </div>
      ` : '';

      const stepsHtml = steps.length > 0 ? `
        <ol class="steps-list">
          ${steps.map((s, idx) => {
            const whereLabel = places[s.where] || s.where || '';
            const rawUrl = s.link && s.link.url ? U.safeUrl(s.link.url) : '';
            const isInternal = rawUrl.startsWith('app:');
            const linkBtn = rawUrl ? (isInternal
              ? `<button type="button" class="btn btn-outline" data-app-link="${U.escapeHtml(rawUrl)}">
                   <span>${U.formatRichText(s.link.label_ar || 'افتح')}</span>
                   ${U.iconHtml('arrow', 'icon-sm')}
                 </button>`
              : `<a class="btn btn-outline" href="${U.escapeHtml(rawUrl)}" target="_blank" rel="noopener noreferrer">
                   <span>${U.formatRichText(s.link.label_ar || 'افتح')}</span>
                   ${U.INLINE_SVG.external}
                 </a>`) : '';

            return `
              <li class="step-item">
                <span class="step-num" aria-hidden="true">${U.formatNumber(idx + 1)}</span>
                <div class="step-body">
                  <div class="step-head">
                    <h3 class="step-title">${U.formatRichText(s.title || '')}</h3>
                    ${whereLabel ? `<span class="where-tag">${U.escapeHtml(whereLabel)}</span>` : ''}
                  </div>
                  ${s.detail ? `<p class="step-detail">${U.formatRichText(s.detail)}</p>` : ''}
                  ${linkBtn}
                </div>
              </li>
            `;
          }).join('')}
        </ol>
      ` : `<p class="unconfirmed-text">لسه بنتأكد منها.</p>`;

      panel.innerHTML = caseHtml + stepsHtml;

      panel.querySelectorAll('.case-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-case-idx'));
          if (Number.isFinite(idx)) {
            localState.caseIdx = idx;
            U.setStorageJson('case:' + country.id, idx);
            const metaSteps = container.querySelector('#meta-steps');
            const newCount = (paths[idx] && Array.isArray(paths[idx].steps)) ? paths[idx].steps.length : 0;
            if (metaSteps) {
              metaSteps.textContent = `${U.countLabel(paths.length, 'حالة واحدة', 'حالتين', 'حالات', 'حالة')} · ${U.countLabel(newCount, 'خطوة واحدة', 'خطوتين', 'خطوات', 'خطوة')}`;
            }
            renderStepsPanel();
          }
        });
      });

      bindInternalAppLinks(panel);
    }

    function renderVisaPanel() {
      const panel = container.querySelector('#panel-visa');
      if (!panel) return;
      if (visas.length === 0) {
        panel.innerHTML = `<p class="unconfirmed-text">لسه بنتأكد منها. اسأل الموقع الرسمي.</p>`;
        return;
      }
      panel.innerHTML = `<div class="visa-list">
        ${visas.map((v, vIdx) => {
          const entriesVal = v.entries ? U.formatRichText(v.entries) : '<span class="unconfirmed-text">لسه بنتأكد منها</span>';
          const stayVal = v.stay ? U.formatRichText(v.stay) : '<span class="unconfirmed-text">لسه بنتأكد منها</span>';
          const feeVal = v.fee ? U.formatRichText(v.fee) : '<span class="unconfirmed-text">لسه بنتأكد منها. اسأل الموقع الرسمي.</span>';
          const procVal = v.processing ? U.formatRichText(v.processing) : '<span class="unconfirmed-text">لسه بنتأكد منها</span>';
          const whoVal = v.who ? U.formatRichText(v.who) : '<span class="unconfirmed-text">لسه بنتأكد منها</span>';

          const applyUrl = v.apply && v.apply.url ? U.safeUrl(v.apply.url) : '';
          const applyBtn = applyUrl
            ? `<a class="btn btn-primary" href="${U.escapeHtml(applyUrl)}" target="_blank" rel="noopener noreferrer">
                 <span>${U.formatRichText(v.apply.label_ar || 'قدّم من هنا')}</span>
                 ${U.INLINE_SVG.external}
               </a>`
            : '';

          const wt = Array.isArray(v.walkthrough) ? v.walkthrough : [];
          const wtHtml = wt.length > 0 ? `
            <details class="sub-disclosure" ${visas.length === 1 ? 'open' : ''}>
              <summary>
                <span>هتعمل إيه بعد ما تفتح اللينك (${U.formatNumber(wt.length)} خطوات)</span>
                ${U.iconHtml('down', 'acc-chevron icon-sm')}
              </summary>
              <ol class="walkthrough-list">
                ${wt.map((w) => `<li>${U.formatRichText(w)}</li>`).join('')}
              </ol>
            </details>
          ` : '';

          const moreArr = Array.isArray(v.more) ? v.more : [];
          const moreHtml = moreArr.length > 0 ? `
            <div class="visa-more-list">
              ${moreArr.map((m) => {
                if (typeof m === 'string') {
                  return `<div class="visa-more-item"><p style="margin:0;font-size:0.9rem;color:var(--ink-soft)">${U.formatRichText(m)}</p></div>`;
                }
                const mUrl = m && m.url ? U.safeUrl(m.url) : '';
                const mWt = m && Array.isArray(m.walkthrough) ? m.walkthrough : [];
                return `
                  <div class="visa-more-item">
                    ${mUrl ? `<a class="btn btn-outline" href="${U.escapeHtml(mUrl)}" target="_blank" rel="noopener noreferrer">
                      <span>${U.formatRichText(m.label_ar || 'لينك إضافي')}</span>
                      ${U.INLINE_SVG.external}
                    </a>` : (m && m.label_ar ? `<p style="margin:0;font-weight:600">${U.formatRichText(m.label_ar)}</p>` : '')}
                    ${mWt.length > 0 ? `
                      <details class="sub-disclosure">
                        <summary>
                          <span>هتعمل إيه في الصفحة دي (${U.formatNumber(mWt.length)})</span>
                          ${U.iconHtml('down', 'acc-chevron icon-sm')}
                        </summary>
                        <ol class="walkthrough-list">
                          ${mWt.map((line) => `<li>${U.formatRichText(line)}</li>`).join('')}
                        </ol>
                      </details>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          ` : '';

          return `
            <article class="visa-item" data-visa-idx="${vIdx}">
              <h3 class="visa-name">${U.formatRichText(v.name || 'تأشيرة')}</h3>
              <dl class="visa-facts">
                <div class="visa-fact visa-fact-full">
                  <dt>مين يقدر</dt>
                  <dd>${whoVal}</dd>
                </div>
                <div class="visa-fact${String(v.stay || '').length > 28 ? ' visa-fact-full' : ''}">
                  <dt>تقعد قد إيه</dt>
                  <dd>${stayVal}</dd>
                </div>
                <div class="visa-fact${String(v.stay || '').length > 28 ? ' visa-fact-full' : ''}">
                  <dt>عدد مرات الدخول</dt>
                  <dd data-visa-entries>${entriesVal}</dd>
                </div>
                <div class="visa-fact visa-fact-full">
                  <dt>الرسوم</dt>
                  <dd>${feeVal}</dd>
                </div>
                <div class="visa-fact visa-fact-full">
                  <dt>بتطلع في</dt>
                  <dd>${procVal}</dd>
                </div>
              </dl>
              ${applyBtn ? `<div class="visa-actions">${applyBtn}</div>` : ''}
              ${wtHtml}
              ${moreHtml}
            </article>
          `;
        }).join('')}
      </div>`;
    }

    function renderFlightsPanel() {
      const panel = container.querySelector('#panel-flights');
      if (!panel) return;
      if (airlines.length === 0) {
        panel.innerHTML = `<p class="unconfirmed-text">لسه بنتأكد منها.</p>`;
        return;
      }

      const matching = airlines
        .filter((a) => {
          if (localState.airport === 'all') return true;
          const fromList = Array.isArray(a.from) ? a.from.map((x) => String(x).toUpperCase()) : [];
          return fromList.includes(localState.airport);
        })
        .map((a) => ({ airline: a, pricing: U.getAirlinePricing(a, lookups) }))
        .sort((x, y) => x.pricing.sortKey - y.pricing.sortKey);

      const minSortKey = matching.length > 0 ? matching[0].pricing.sortKey : Infinity;
      const visibleCount = localState.showAllAirlines ? matching.length : Math.min(3, matching.length);
      const visibleRows = matching.slice(0, visibleCount);
      const remaining = matching.length - visibleCount;
      const egyptAirports = (lookups && lookups.egypt_airports) || {};
      const ratesNote = (lookups && lookups.exchange_rates_to_egp && lookups.exchange_rates_to_egp.note) || '';
      const hasConverted = visibleRows.some((r) => r.pricing.isConverted);
      const gfUrl = buildGoogleFlightsUrl(country, localState.airport);

      const airportSelectorHtml = departureOptions.length > 0 ? `
        <div class="airport-row">
          <p class="field-label">مسافر منين؟</p>
          <div class="chip-group" role="group" aria-label="اختار مطار السفر">
            <button type="button" class="select-chip" data-airport="all" aria-pressed="${localState.airport === 'all' ? 'true' : 'false'}">كل المطارات</button>
            ${departureOptions.map((d) => `
              <button type="button" class="select-chip" data-airport="${U.escapeHtml(d.code)}" aria-pressed="${localState.airport === d.code ? 'true' : 'false'}">
                ${U.escapeHtml(d.name)} <bdi dir="ltr">(${U.escapeHtml(d.code)})</bdi>
              </button>
            `).join('')}
          </div>
        </div>
      ` : '';

      const rowsHtml = visibleRows.length > 0 ? visibleRows.map(({ airline: a, pricing }, idx) => {
        const isCheapest = Number.isFinite(minSortKey) && pricing.sortKey === minSortKey && idx === 0;
        const fromNames = (Array.isArray(a.from) ? a.from : [])
          .map((code) => egyptAirports[code] || code)
          .join(' أو ');
        const toNames = mapDestinationCodes(a.to, lookups);
        const stopText = a.nonstop === true
          ? '<span class="tag tag-direct">مباشر</span>'
          : (a.nonstop === false
            ? `<span class="tag">بترانزيت${a.via_ar ? ` (${U.escapeHtml(a.via_ar)})` : ''}</span>`
            : '');
        const lowCostTag = a.kind === 'low_cost' ? '<span class="tag">اقتصادي</span>' : '';
        const cheapestTag = isCheapest ? '<span class="tag tag-cheapest">الأرخص</span>' : '';
        const bookUrl = U.safeUrl(a.url);

        const priceBox = pricing.hasAnyPrice ? `
          <div class="flight-prices">
            <div class="flight-price-cell">
              <span class="flight-price-label">ذهاب بس</span>
              <span class="flight-price-val">${pricing.oneway.hasPrice ? U.formatRichText(pricing.oneway.text) : 'مش متاح'}</span>
            </div>
            <div class="flight-price-cell">
              <span class="flight-price-label">ذهاب وعودة</span>
              <span class="flight-price-val">${pricing.returnTrip.hasPrice ? U.formatRichText(pricing.returnTrip.text) : 'مش متاح'}</span>
            </div>
          </div>
        ` : `
          <div class="flight-prices">
            <span class="flight-price-empty">السعر بيظهر على موقع الشركة</span>
          </div>
        `;

        return `
          <article class="flight-row">
            <div class="flight-head">
              <h3 class="flight-airline">
                ${U.escapeHtml(a.name_ar || a.name_en || 'شركة طيران')}
                ${a.name_en ? `<span class="flight-airline-en"><bdi dir="ltr">${U.escapeHtml(a.name_en)}</bdi></span>` : ''}
              </h3>
              <div class="flight-tags">${cheapestTag}${lowCostTag}${stopText}</div>
            </div>
            <p class="flight-route">
              ${fromNames ? `من ${U.escapeHtml(fromNames)}` : ''}${toNames ? ` إلى ${U.escapeHtml(toNames)}` : ''}
            </p>
            ${priceBox}
            ${a.note_ar ? `<p class="flight-note">${U.formatRichText(a.note_ar)}</p>` : ''}
            ${bookUrl ? `
              <a class="btn btn-outline flight-book-btn" href="${U.escapeHtml(bookUrl)}" target="_blank" rel="noopener noreferrer">
                <span>احجز من موقع الشركة</span>
                ${U.INLINE_SVG.external}
              </a>
            ` : ''}
          </article>
        `;
      }).join('') : `<p class="unconfirmed-text">مفيش رحلات متسجلة من المطار ده لسه.</p>`;

      panel.innerHTML = `
        ${airportSelectorHtml}
        <div class="flights-list">${rowsHtml}</div>
        <div class="flights-footer-actions">
          ${remaining > 0 ? `
            <button type="button" class="btn btn-outline btn-block" id="show-more-airlines-btn">
              شوف باقي الشركات (${U.formatNumber(remaining)})
            </button>
          ` : (localState.showAllAirlines && matching.length > 3 ? `
            <button type="button" class="btn btn-outline btn-block" id="show-fewer-airlines-btn">
              اعرض أرخص ٣ شركات بس
            </button>
          ` : '')}
          <a class="btn btn-teal btn-block" id="google-flights-btn" href="${U.escapeHtml(gfUrl)}" target="_blank" rel="noopener noreferrer">
            <span>قارن كل الأسعار في <bdi dir="ltr">Google Flights</bdi></span>
            ${U.INLINE_SVG.external}
          </a>
        </div>
        <p class="review-line">
          أسعار تقريبية اتراجعت يوم ${U.escapeHtml(U.formatDateAr(country.checked))}. السعر الحقيقي بيظهر لما تختار ميعادك.
          ${hasConverted && ratesNote ? `<br>بعض الأسعار محولة من عملة تانية بأسعار صرف تقريبية (ديسمبر ٢٠٢٦).` : ''}
        </p>
      `;

      panel.querySelectorAll('[data-airport]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const code = btn.getAttribute('data-airport') || 'all';
          localState.airport = code;
          localState.showAllAirlines = false;
          U.setStorageJson('airport', code);
          renderFlightsPanel();
        });
      });

      const moreBtn = panel.querySelector('#show-more-airlines-btn');
      if (moreBtn) {
        moreBtn.addEventListener('click', () => {
          localState.showAllAirlines = true;
          renderFlightsPanel();
        });
      }
      const fewerBtn = panel.querySelector('#show-fewer-airlines-btn');
      if (fewerBtn) {
        fewerBtn.addEventListener('click', () => {
          localState.showAllAirlines = false;
          renderFlightsPanel();
        });
      }
    }

    function renderHotelsPanel() {
      const panel = container.querySelector('#panel-hotels');
      if (!panel) return;
      const customLinks = Array.isArray(country.hotel_links) ? country.hotel_links : [];
      const activeHotel = hotels[localState.hotelCityIdx] || hotels[0] || null;
      const cityAr = (activeHotel && activeHotel.city_ar) || country.city || '';
      const cityEn = (activeHotel && activeHotel.city_en) || country.hotel_city || '';

      const noteHtml = country.hotel_note
        ? `<div class="hotel-note-box">${U.formatRichText(country.hotel_note)}</div>`
        : '';

      const citySwitchHtml = hotels.length > 1 ? `
        <div class="airport-row">
          <p class="field-label">اختار المدينة</p>
          <div class="chip-group" role="group" aria-label="اختار المدينة">
            ${hotels.map((h, i) => `
              <button type="button" class="select-chip" data-hotel-city="${i}" aria-pressed="${localState.hotelCityIdx === i ? 'true' : 'false'}">
                ${U.escapeHtml(h.city_ar || h.city_en || `مدينة ${i + 1}`)}
              </button>
            `).join('')}
          </div>
        </div>
      ` : '';

      const bInfo = activeHotel ? U.getHotelTierEgp(activeHotel.budget, activeHotel.currency, lookups) : null;
      const mInfo = activeHotel ? U.getHotelTierEgp(activeHotel.mid, activeHotel.currency, lookups) : null;
      const uInfo = activeHotel ? U.getHotelTierEgp(activeHotel.upscale, activeHotel.currency, lookups) : null;

      const tiersHtml = activeHotel ? `
        <p class="field-label" style="margin-bottom:6px">متوسط سعر الليلة في ${U.escapeHtml(cityAr)} (أوضة لفردين):</p>
        <div class="hotel-tiers">
          <div class="hotel-tier">
            <span class="hotel-tier-label">اقتصادي</span>
            <span class="hotel-tier-price">${bInfo ? U.escapeHtml(bInfo.text) : 'لسه بنتأكد منها'}</span>
            ${bInfo && bInfo.origText ? `<span class="hotel-tier-orig">${U.escapeHtml(bInfo.origText)}</span>` : ''}
          </div>
          <div class="hotel-tier">
            <span class="hotel-tier-label">متوسط</span>
            <span class="hotel-tier-price">${mInfo ? U.escapeHtml(mInfo.text) : 'لسه بنتأكد منها'}</span>
            ${mInfo && mInfo.origText ? `<span class="hotel-tier-orig">${U.escapeHtml(mInfo.origText)}</span>` : ''}
          </div>
          <div class="hotel-tier">
            <span class="hotel-tier-label">فاخر</span>
            <span class="hotel-tier-price">${uInfo ? U.escapeHtml(uInfo.text) : 'لسه بنتأكد منها'}</span>
            ${uInfo && uInfo.origText ? `<span class="hotel-tier-orig">${U.escapeHtml(uInfo.origText)}</span>` : ''}
          </div>
        </div>
        <p class="review-line">المصدر: <bdi dir="ltr">${U.escapeHtml(activeHotel.source || 'موقع حجز')}</bdi>، اتراجع يوم ${U.escapeHtml(U.formatDateAr(activeHotel.checked || country.checked))}.</p>
      ` : `<p class="unconfirmed-text">لسه بنتأكد منها.</p>`;

      /* Russia uses country.hotel_links (ZenHotels & Trip.com) instead of Booking/Airbnb */
      const linksList = customLinks.length > 0
        ? customLinks.map((l) => ({ label: l.label_ar || l.url, url: U.safeUrl(l.url) })).filter((l) => l.url)
        : buildHotelFallbackLinks(cityEn, cityAr);

      const linksHtml = `
        <div class="hotel-links-row">
          ${linksList.map((l) => `
            <a class="btn btn-outline" href="${U.escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer">
              <span>${U.formatRichText(l.label)}</span>
              ${U.INLINE_SVG.external}
            </a>
          `).join('')}
        </div>
        ${customLinks.length === 0 ? `<p class="review-line">اختار حجز فيه إلغاء مجاني، أغلب السفارات بتطلب حجز فندق.</p>` : ''}
      `;

      /* T25: Honest Trip Budget Calculator */
      const tierMap = { budget: bInfo, mid: mInfo, upscale: uInfo };
      const chosenTierInfo = tierMap[localState.calcTier] || null;
      const defaultFlightEgp = cheapestFlight
        ? (cheapestFlight.tripType === 'return' ? cheapestFlight.egp : cheapestFlight.egp * 2)
        : null;
      const flightVal = localState.customFlight != null ? localState.customFlight : defaultFlightEgp;
      const hotelTotal = chosenTierInfo && chosenTierInfo.avgEgp != null
        ? chosenTierInfo.avgEgp * localState.nights
        : null;
      const flightLineEgp = localState.includeFlight && Number.isFinite(flightVal) && flightVal > 0 ? Math.round(flightVal) : null;
      const knownSubtotal = (hotelTotal || 0) + (flightLineEgp || 0);
      const isFlightDoubled = cheapestFlight && cheapestFlight.tripType === 'oneway' && localState.customFlight == null;

      const calcHtml = `
        <div class="calc-section" id="budget-calc">
          <h3 class="calc-title">احسب ميزانية تقريبية للرحلة</h3>
          <p class="calc-sub">اختار عدد الليالي ومستوى الفندق علشان تاخد فكرة مبدئية بالجنيه.</p>

          <div class="calc-controls">
            <div>
              <p class="field-label">عدد الليالي</p>
              <div class="nights-stepper">
                <button type="button" class="stepper-btn" id="nights-minus" aria-label="قلّل ليلة">−</button>
                <span class="nights-value" id="nights-display">${U.countLabel(localState.nights, 'ليلة واحدة', 'ليلتين', 'ليالي', 'ليلة')}</span>
                <button type="button" class="stepper-btn" id="nights-plus" aria-label="زوّد ليلة">+</button>
              </div>
            </div>

            <div>
              <p class="field-label">مستوى الفندق</p>
              <div class="chip-group" role="group" aria-label="مستوى الفندق">
                <button type="button" class="select-chip" data-calc-tier="budget" aria-pressed="${localState.calcTier === 'budget' ? 'true' : 'false'}">اقتصادي</button>
                <button type="button" class="select-chip" data-calc-tier="mid" aria-pressed="${localState.calcTier === 'mid' ? 'true' : 'false'}">متوسط</button>
                <button type="button" class="select-chip" data-calc-tier="upscale" aria-pressed="${localState.calcTier === 'upscale' ? 'true' : 'false'}">فاخر</button>
              </div>
            </div>

            <div>
              <p class="field-label">الطيارة (ذهاب وعودة للفرد)</p>
              <div class="calc-flight-row">
                <button type="button" class="select-chip" id="toggle-calc-flight" aria-pressed="${localState.includeFlight ? 'true' : 'false'}">
                  ${localState.includeFlight ? 'شامل الطيارة' : 'من غير الطيارة'}
                </button>
                ${localState.includeFlight ? `
                  <label for="calc-flight-input" class="sr-only">سعر التذكرة بالجنيه</label>
                  <input
                    type="number"
                    id="calc-flight-input"
                    class="calc-input"
                    inputmode="numeric"
                    min="0"
                    step="100"
                    placeholder="سعر التذكرة (ج.م)"
                    value="${flightVal != null ? Math.round(flightVal) : ''}"
                  >
                ` : ''}
              </div>
            </div>
          </div>

          <div class="calc-result" id="calc-result">
            <div class="calc-line">
              <span>الفندق (${U.countLabel(localState.nights, 'ليلة واحدة', 'ليلتين', 'ليالي', 'ليلة')} · ${U.escapeHtml(cityAr)})</span>
              <strong>${hotelTotal != null ? `حوالي ${U.formatNumber(hotelTotal)} ج.م` : 'لسه بنتأكد منها'}</strong>
            </div>
            ${localState.includeFlight ? `
              <div class="calc-line">
                <span>الطيارة${isFlightDoubled ? ' (تقدير ذهاب بس × ٢)' : ''}</span>
                <strong>${flightLineEgp != null ? `حوالي ${U.formatNumber(flightLineEgp)} ج.م` : 'لسه بنتأكد منها'}</strong>
              </div>
            ` : ''}
            <div class="calc-line">
              <span>الفيزا</span>
              <strong>${U.escapeHtml(visaHint.label)}</strong>
            </div>
            <div class="calc-line calc-total">
              <span>إجمالي تقريبي (فندق${localState.includeFlight && flightLineEgp != null ? ' + طيارة' : ''})</span>
              <span id="calc-total-val">${knownSubtotal > 0 ? `حوالي ${U.formatNumber(knownSubtotal)} ج.م` : 'لسه بنتأكد منها'}</span>
            </div>
          </div>
          <p class="calc-disclaimer">
            حساب تقريبي بأسعار متوسطة للمقارنة بس — مش شامل الأكل والمواصلات والتأمين ولا رسوم الفيزا (إلا لو محددة فوق). لو مفيش سعر مؤكد لجزء، بنسيبه فاضي ومش بنخمّن.
          </p>
        </div>
      `;

      panel.innerHTML = noteHtml + citySwitchHtml + tiersHtml + linksHtml + calcHtml;

      panel.querySelectorAll('[data-hotel-city]').forEach((btn) => {
        btn.addEventListener('click', () => {
          localState.hotelCityIdx = Number(btn.getAttribute('data-hotel-city')) || 0;
          renderHotelsPanel();
        });
      });

      const minus = panel.querySelector('#nights-minus');
      const plus = panel.querySelector('#nights-plus');
      if (minus) minus.addEventListener('click', () => { if (localState.nights > 1) { localState.nights--; renderHotelsPanel(); } });
      if (plus) plus.addEventListener('click', () => { if (localState.nights < 30) { localState.nights++; renderHotelsPanel(); } });

      panel.querySelectorAll('[data-calc-tier]').forEach((btn) => {
        btn.addEventListener('click', () => {
          localState.calcTier = btn.getAttribute('data-calc-tier') || 'budget';
          renderHotelsPanel();
        });
      });

      const toggleFlight = panel.querySelector('#toggle-calc-flight');
      if (toggleFlight) {
        toggleFlight.addEventListener('click', () => {
          localState.includeFlight = !localState.includeFlight;
          renderHotelsPanel();
        });
      }

      const flightInput = panel.querySelector('#calc-flight-input');
      if (flightInput) {
        flightInput.addEventListener('input', (e) => {
          const val = Number(e.target.value);
          localState.customFlight = (e.target.value !== '' && Number.isFinite(val) && val >= 0) ? val : null;
          /* Update total live without stealing input focus */
          const resTotal = panel.querySelector('#calc-total-val');
          const nextFlight = localState.includeFlight && Number.isFinite(localState.customFlight) && localState.customFlight > 0
            ? Math.round(localState.customFlight)
            : (localState.customFlight === 0 ? 0 : (defaultFlightEgp || 0));
          const sum = (hotelTotal || 0) + (localState.includeFlight ? nextFlight : 0);
          if (resTotal) resTotal.textContent = sum > 0 ? `حوالي ${U.formatNumber(sum)} ج.م` : 'لسه بنتأكد منها';
        });
      }
    }

    function renderDocsPanel() {
      const panel = container.querySelector('#panel-docs');
      if (!panel) return;
      const prog = U.getChecklistProgress(country);

      const docsHtml = docs.length > 0 ? `
        <div class="checklist-progress">
          <div class="checklist-progress-row">
            <span id="docs-progress-text">${prog.isComplete ? 'الورق كله جاهز' : `جهزت ${U.formatNumber(prog.checked)} من ${U.formatNumber(prog.total)}`}</span>
            <span id="docs-progress-pct">${U.formatNumber(Math.round((prog.checked / prog.total) * 100))}٪</span>
          </div>
          <div class="progress-track" aria-hidden="true">
            <div class="progress-fill" id="docs-progress-fill" style="width:${Math.round((prog.checked / prog.total) * 100)}%"></div>
          </div>
        </div>
        <p class="review-line" style="margin-top:0;margin-bottom:10px">علّم على كل ورقة تجهزها، والتطبيق هيفتكر علاماتك.</p>
        <div class="checklist-list">
          ${docs.map((d, idx) => {
            const key = U.docKey(d, idx);
            const isChecked = prog.keys.has(key) || prog.keys.has(String(idx));
            const linkUrl = d.link && d.link.url ? U.safeUrl(d.link.url) : '';
            return `
              <div class="checklist-item">
                <label class="check-label">
                  <input type="checkbox" class="check-input" data-doc-key="${U.escapeHtml(key)}" ${isChecked ? 'checked' : ''}>
                  <span class="check-box" aria-hidden="true">${U.iconHtml('check', 'icon-sm')}</span>
                  <span class="check-text">
                    <span class="check-name">${U.formatRichText(d.name || '')}</span>
                    ${d.how ? `<span class="check-how">${U.formatRichText(d.how)}</span>` : ''}
                  </span>
                </label>
                ${linkUrl ? `
                  <div class="doc-action-row">
                    <a class="btn btn-outline" href="${U.escapeHtml(linkUrl)}" target="_blank" rel="noopener noreferrer">
                      <span>${U.formatRichText(d.link.label_ar || 'افتح')}</span>
                      ${U.INLINE_SVG.external}
                    </a>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      ` : `<p class="unconfirmed-text">لسه بنتأكد منها.</p>`;

      const passportHtml = country.passport ? `
        <div class="passport-note">
          <strong>صلاحية الجواز:</strong> ${U.formatRichText(country.passport)}
        </div>
      ` : '';

      const approvalsHtml = approvals.length > 0 ? `
        <div class="approvals-block" id="approvals-block">
          <h3 class="approvals-title">موافقات لازم تاخدها</h3>
          ${approvals.map((ap) => {
            const apUrl = ap.link && ap.link.url ? U.safeUrl(ap.link.url) : '';
            return `
              <div class="approval-item">
                <h4 class="approval-name">${U.formatRichText(ap.name || '')}</h4>
                ${ap.who ? `<p class="approval-meta"><strong>لمين:</strong> ${U.formatRichText(ap.who)}</p>` : ''}
                ${ap.how ? `<p class="approval-meta">${U.formatRichText(ap.how)}</p>` : ''}
                ${apUrl ? `<a class="btn btn-outline" href="${U.escapeHtml(apUrl)}" target="_blank" rel="noopener noreferrer">
                  <span>${U.formatRichText(ap.link.label_ar || 'افتح')}</span>
                  ${U.INLINE_SVG.external}
                </a>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      ` : '';

      panel.innerHTML = docsHtml + passportHtml + approvalsHtml;

      panel.querySelectorAll('.check-input').forEach((cb) => {
        cb.addEventListener('change', () => {
          const allChecked = [];
          panel.querySelectorAll('.check-input:checked').forEach((el) => {
            allChecked.push(el.getAttribute('data-doc-key'));
          });
          U.setDocsState(country.id, allChecked);
          if (allChecked.length > 0) {
            U.setStorageJson('last_trip', { id: country.id, name: country.name, updated: Date.now() });
          }
          const updated = U.getChecklistProgress(country);
          const textEl = panel.querySelector('#docs-progress-text');
          const pctEl = panel.querySelector('#docs-progress-pct');
          const fillEl = panel.querySelector('#docs-progress-fill');
          const pct = updated.total > 0 ? Math.round((updated.checked / updated.total) * 100) : 0;
          if (textEl) textEl.textContent = updated.isComplete ? 'الورق كله جاهز' : `جهزت ${U.formatNumber(updated.checked)} من ${U.formatNumber(updated.total)}`;
          if (pctEl) pctEl.textContent = `${U.formatNumber(pct)}٪`;
          if (fillEl) fillEl.style.width = `${pct}%`;
          const metaDocs = container.querySelector('#meta-docs');
          if (metaDocs) metaDocs.textContent = docsMetaText();
          /* Update WhatsApp links with fresh doc progress */
          const freshWa = buildWhatsAppSummary(country, lookups, updated);
          const hs = container.querySelector('#hero-share-btn');
          const fs = container.querySelector('#footer-share-btn');
          if (hs) hs.href = freshWa;
          if (fs) fs.href = freshWa;
        });
      });
    }

    function renderEgyptPanel() {
      const panel = container.querySelector('#panel-egypt');
      if (!panel) return;
      if (filteredEgyptPapers.length === 0) {
        panel.innerHTML = `<p class="unconfirmed-text">لسه بنتأكد منها.</p>`;
        return;
      }
      panel.innerHTML = filteredEgyptPapers.map((paper) => {
        const isUnconfirmed = paper.confirmed === false;
        const howSteps = Array.isArray(paper.how) ? paper.how : (paper.how ? [paper.how] : []);
        const pUrl = paper.link && paper.link.url ? U.safeUrl(paper.link.url) : '';
        const feeText = paper.fee
          ? U.formatRichText(paper.fee)
          : '<span class="unconfirmed-text">لسه بنتأكد منها</span>';

        return `
          <details class="egypt-paper-item">
            <summary>
              <span class="egypt-paper-head">
                <span class="egypt-paper-name">
                  ${U.formatRichText(paper.name || '')}
                  ${isUnconfirmed ? ' <span class="unconfirmed-text">لسه بنتأكد</span>' : ''}
                </span>
                ${paper.who ? `<span class="egypt-paper-who">${U.formatRichText(paper.who)}</span>` : ''}
              </span>
              ${U.iconHtml('down', 'acc-chevron icon-sm')}
            </summary>
            <div class="egypt-paper-body">
              ${howSteps.length > 0 ? `<ul>${howSteps.map((h) => `<li>${U.formatRichText(h)}</li>`).join('')}</ul>` : ''}
              <p class="approval-meta"><strong>الرسوم:</strong> ${feeText}</p>
              ${pUrl ? `<a class="btn btn-outline" href="${U.escapeHtml(pUrl)}" target="_blank" rel="noopener noreferrer">
                <span>${U.formatRichText(paper.link.label_ar || 'افتح')}</span>
                ${U.INLINE_SVG.external}
              </a>` : ''}
            </div>
          </details>
        `;
      }).join('');
    }

    const panelBuilders = {
      steps: renderStepsPanel,
      visa: renderVisaPanel,
      flights: renderFlightsPanel,
      hotels: renderHotelsPanel,
      docs: renderDocsPanel,
      egypt: renderEgyptPanel
    };

    const renderedPanels = new Set();

    function ensurePanelRendered(secId) {
      if (!renderedPanels.has(secId) && panelBuilders[secId]) {
        panelBuilders[secId]();
        renderedPanels.add(secId);
      }
    }

    function setSectionOpen(secId, open) {
      const btn = container.querySelector(`[data-acc-btn="${secId}"]`);
      const panel = container.querySelector(`#panel-${secId}`);
      if (!btn || !panel) return;
      if (open) ensurePanelRendered(secId);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.hidden = !open;
    }

    function setActiveTab(secId) {
      const tabsWrap = container.querySelector('#section-tabs-inner');
      container.querySelectorAll('.section-tab').forEach((tab) => {
        const isCurrent = tab.getAttribute('data-tab') === secId;
        tab.setAttribute('aria-current', isCurrent ? 'true' : 'false');
        if (isCurrent && tabsWrap) {
          tab.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
        }
      });
    }

    function openAndScrollTo(secId) {
      if (secId === 'summary') {
        const el = container.querySelector('#sec-summary');
        setActiveTab('summary');
        if (el) el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
        return;
      }
      setSectionOpen(secId, true);
      setActiveTab(secId);
      const sec = container.querySelector(`#sec-${secId}`);
      if (sec) {
        requestAnimationFrame(() => {
          sec.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
        });
      }
    }

    function bindInternalAppLinks(root) {
      root.querySelectorAll('[data-app-link]').forEach((el) => {
        el.addEventListener('click', () => {
          const target = APP_LINK_MAP[el.getAttribute('data-app-link')];
          if (target) {
            /* If target section is hidden by feature switch, show gentle toast */
            if (!container.querySelector(`#sec-${target}`)) {
              U.showToast('القسم ده مش متاح دلوقتي.');
              return;
            }
            openAndScrollTo(target);
          }
        });
      });
    }

    /* Wire accordion triggers */
    container.querySelectorAll('[data-acc-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const secId = btn.getAttribute('data-acc-btn');
        const isOpen = btn.getAttribute('aria-expanded') === 'true';
        setSectionOpen(secId, !isOpen);
        if (!isOpen) setActiveTab(secId);
      });
    });

    /* Wire sticky tabs */
    container.querySelectorAll('.section-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        openAndScrollTo(tab.getAttribute('data-tab'));
      });
    });

    const startHereBtn = container.querySelector('#start-here-btn');
    if (startHereBtn) {
      startHereBtn.addEventListener('click', () => openAndScrollTo('steps'));
    }

    const backBtn = container.querySelector('#back-home-btn');
    if (backBtn) backBtn.addEventListener('click', onBack);
    const footerBackBtn = container.querySelector('#footer-back-btn');
    if (footerBackBtn) footerBackBtn.addEventListener('click', onBack);

    /* IntersectionObserver to highlight active section tab on scroll */
    if ('IntersectionObserver' in window) {
      activeObserver = new IntersectionObserver((entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const id = visible[0].target.getAttribute('data-section');
          if (id && tabs.some((t) => t.id === id)) {
            setActiveTab(id);
          }
        }
      }, { rootMargin: '-64px 0px -65% 0px', threshold: 0.01 });

      container.querySelectorAll('[data-section]').forEach((sec) => {
        if (tabs.some((t) => t.id === sec.getAttribute('data-section'))) {
          activeObserver.observe(sec);
        }
      });
    }

    /* Open initial requested section (e.g. from "كمّل سفرتك" resume card -> docs) */
    if (initialSection && container.querySelector(`#sec-${initialSection}`)) {
      openAndScrollTo(initialSection);
    }
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function cheaphestNum(val) {
    return Number(val) || 0;
  }

  global.CountryView = {
    renderCountry,
    cleanupCountryObservers
  };
})(window);
