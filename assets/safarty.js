/* =====================================================================
   assets/safarty.js — سفرتي: دليل السفر من مصر ببساطة
   ===================================================================== */
(function () {
  'use strict';
  const C = window.EgyptCloud;
  const I = window.EgyptIcons;

  const FILTERS = [
    { id: 'all', nameAr: 'الكل' },
    { id: 'visa_free', nameAr: 'بدون تأشيرة' },
    { id: 'visa_on_arrival', nameAr: 'عند الوصول' },
    { id: 'e_visa', nameAr: 'تأشيرة إلكترونية' },
    { id: 'embassy_visa', nameAr: 'من السفارة' }
  ];

  const state = {
    store: null,
    source: 'cloud_cdn',
    filter: 'all',
    search: '',
    selectedCountryId: null,
    travelers: 1,
    days: 5,
    checklists: C.readJson(C.KEYS.CHECKLISTS, {})
  };

  async function init() {
    C.applyApkMode();
    C.renderStudioBar('safarty');

    const root = document.getElementById('app-root');
    root.innerHTML = `<div class="card" style="text-align:center;padding:38px 20px;">جاري تحميل دليل الدول...</div>`;

    try {
      const res = await C.loadCloudStore();
      state.store = res.store;
      state.source = res.source;
      render();
    } catch (err) {
      root.innerHTML = `<div class="card empty-state"><h3>${C.escapeHtml(err.message)}</h3><button class="btn btn-primary mt-2" id="retry-load">إعادة المحاولة</button></div>`;
      document.getElementById('retry-load').addEventListener('click', init);
    }

    C.onCloudUpdate(async () => {
      try {
        const res = await C.loadCloudStore();
        state.store = res.store;
        state.source = res.source;
        render();
      } catch (_) {}
    });
  }

  function getCountries() {
    const arr = (state.store && Array.isArray(state.store.travelCountries)) ? state.store.travelCountries : [];
    return arr
      .filter((c) => c && c.active !== false)
      .sort((a, b) => (Number(a.sortOrder) || 99) - (Number(b.sortOrder) || 99));
  }

  function getCheckedSet(countryId) {
    return new Set(Array.isArray(state.checklists[countryId]) ? state.checklists[countryId] : []);
  }

  function toggleCheck(countryId, docIdx) {
    const s = getCheckedSet(countryId);
    if (s.has(docIdx)) s.delete(docIdx);
    else s.add(docIdx);
    state.checklists[countryId] = Array.from(s);
    C.writeJson(C.KEYS.CHECKLISTS, state.checklists);
  }

  function render() {
    const cfg = (state.store && state.store.appConfigs && state.store.appConfigs.safarty) || {};
    const f = cfg.features || {};
    const syncInfo = C.renderSyncPillLabel(state.source);
    const countries = getCountries();
    const selected = state.selectedCountryId ? countries.find((c) => c.id === state.selectedCountryId) : null;

    const root = document.getElementById('app-root');
    if (selected) {
      renderDetail(root, selected, cfg, f, syncInfo);
      return;
    }

    const q = state.search.trim().toLowerCase();
    const filtered = countries.filter((c) => {
      if (state.filter !== 'all' && c.visaCategory !== state.filter) return false;
      if (q) {
        const text = `${c.nameAr || ''} ${c.cityHighlightAr || ''} ${c.visaBadgeAr || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });

    root.innerHTML = `
      <header class="app-header">
        <div class="app-identity">
          <div class="app-icon-badge">${I.ui.plane}</div>
          <div>
            <h1>${C.escapeHtml(cfg.titleAr || 'سفرتي')}</h1>
            <div class="app-subtitle-small">${C.escapeHtml(cfg.subtitleAr || 'دليل السفر من مصر بكل بساطة')}</div>
          </div>
        </div>
        <button type="button" class="sync-status" id="btn-sync">
          <span class="sync-dot ${syncInfo.offline ? 'offline' : ''}"></span>
          <span>${syncInfo.text}</span>
        </button>
      </header>

      ${cfg.announcementActive && cfg.announcementAr ? `
        <div class="announcement-banner" role="note">
          ${I.ui.info}
          <div>${C.escapeHtml(cfg.announcementAr)}</div>
        </div>
      ` : ''}

      <div class="hero-card">
        <div class="hero-media">
          <img src="${C.BASE_PREFIX}/assets/images/safarty-hero.png" alt="سفر هادئ من مصر إلى البحر المتوسط">
          <div class="hero-overlay-copy">
            <h1>هتسافر فين المرة الجاية؟</h1>
            <p>اختار الدولة وشوف كل الأوراق، الفيزا، والتكلفة المتوقعة بالجنيه المصري.</p>
          </div>
        </div>
        <div class="hero-body">
          ${f.searchBox !== false ? `
            <div class="search-input-wrap">
              <input type="search" id="search-country" class="input-field" placeholder="ابحث باسم الدولة (مثال: ماليزيا، دبي، تركيا)..." value="${C.escapeHtml(state.search)}">
            </div>
          ` : ''}
          ${f.visaFilter !== false ? `
            <div class="chip-scroll">
              ${FILTERS.map((fl) => `
                <button type="button" class="chip ${state.filter === fl.id ? 'active' : ''}" data-filter="${fl.id}">${fl.nameAr}</button>
              `).join('')}
            </div>
          ` : ''}
        </div>
      </div>

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">الدول المتاحة من مصر (${filtered.length})</h2>
          <span class="section-note">اضغط على أي دولة لعرض التفاصيل</span>
        </div>

        ${filtered.length ? `
          <div class="country-grid">
            ${filtered.map((c) => {
              const checkedCount = getCheckedSet(c.id).size;
              const totalDocs = Array.isArray(c.requiredDocs) ? c.requiredDocs.length : 0;
              return `
                <button type="button" class="country-card" data-country="${C.escapeHtml(c.id)}">
                  <div class="country-head">
                    <div class="country-name-wrap">
                      <span class="country-flag">${C.escapeHtml(c.flagEmoji || '🌍')}</span>
                      <div>
                        <h3>${C.escapeHtml(c.nameAr)}</h3>
                        <div class="text-sm text-muted">${C.escapeHtml(c.cityHighlightAr || '')}</div>
                      </div>
                    </div>
                    <span class="visa-badge visa-${C.escapeHtml(c.visaCategory)}">${C.escapeHtml(c.visaBadgeAr)}</span>
                  </div>
                  <p class="text-sm text-muted">${C.escapeHtml(c.summaryAr || '')}</p>
                  <div class="country-quick-stats">
                    <span>طيران تقريبي: <strong>${C.formatEgp(c.flightAvgEgp)}</strong></span>
                    <span>${checkedCount > 0 ? `جاهز ${checkedCount}/${totalDocs} أوراق` : C.escapeHtml(c.flightHoursAr || '')}</span>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="empty-state">
            <p>مفيش دولة مطابقة للبحث ده دلوقتي.</p>
            <button type="button" class="btn btn-secondary mt-2" id="btn-reset-filter">عرض كل الدول</button>
          </div>
        `}
      </section>

      <section class="section" id="dynamic-modules-mount"></section>

      <footer class="subtle-footer web-only">
        سفرتي • جزء من منصة تطبيقاتي المصرية السحابية — <a href="${C.BASE_PREFIX}/" style="text-decoration:underline;">العودة للمنصة</a>
      </footer>
    `;

    C.renderDynamicModules(document.getElementById('dynamic-modules-mount'), state.store, 'safarty');
    bindListEvents();
  }

  function renderDetail(root, c, cfg, f, syncInfo) {
    const docs = Array.isArray(c.requiredDocs) ? c.requiredDocs : [];
    const steps = Array.isArray(c.simpleSteps) ? c.simpleSteps : [];
    const checked = getCheckedSet(c.id);
    const pct = docs.length ? Math.round((checked.size / docs.length) * 100) : 0;

    const visaTotal = (Number(c.visaCostEgp) || 0) * state.travelers;
    const flightTotal = (Number(c.flightAvgEgp) || 0) * state.travelers;
    const stayTotal = (Number(c.dailyBudgetEgp) || 0) * state.days * state.travelers;
    const grandTotal = visaTotal + flightTotal + stayTotal;

    root.innerHTML = `
      <div class="back-bar">
        <button type="button" class="btn-back" id="btn-back-list">← رجوع للدول</button>
        <button type="button" class="sync-status" id="btn-sync">
          <span class="sync-dot ${syncInfo.offline ? 'offline' : ''}"></span>
          <span>${syncInfo.text}</span>
        </button>
      </div>

      <article class="card">
        <div class="country-head" style="flex-wrap:wrap;">
          <div class="country-name-wrap">
            <span class="country-flag" style="font-size:2.8rem;">${C.escapeHtml(c.flagEmoji || '🌍')}</span>
            <div>
              <h1>${C.escapeHtml(c.nameAr)}</h1>
              <div class="text-sm text-muted">${C.escapeHtml(c.cityHighlightAr || '')} • ${C.escapeHtml(c.flightHoursAr || '')} من القاهرة</div>
            </div>
          </div>
          <span class="visa-badge visa-${C.escapeHtml(c.visaCategory)}" style="font-size:0.88rem;padding:8px 16px;">${C.escapeHtml(c.visaBadgeAr)}</span>
        </div>
        <p class="mt-2">${C.escapeHtml(c.summaryAr || '')}</p>

        ${f.voiceGuide !== false ? `
          <button type="button" class="btn btn-soft btn-sm mt-2" id="btn-speak-country">
            ${I.ui.volume}
            <span>اسمع ملخص السفر لـ ${C.escapeHtml(c.nameAr)}</span>
          </button>
        ` : ''}
      </article>

      <div class="stat-tiles mt-2">
        <div class="stat-tile">
          <div class="stat-label">رسوم التأشيرة للفرد</div>
          <div class="stat-value">${(Number(c.visaCostEgp) || 0) === 0 ? 'مجانية' : C.formatEgp(c.visaCostEgp)}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-label">متوسط تذكرة الطيران</div>
          <div class="stat-value">${C.formatEgp(c.flightAvgEgp)}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-label">مدة إصدار التأشيرة</div>
          <div class="stat-value" style="font-size:1.05rem;">${C.escapeHtml(c.processingDaysAr || '—')}</div>
        </div>
      </div>

      ${f.documentChecklist !== false ? `
        <section class="card mt-2">
          <div class="section-header" style="margin-bottom:4px;">
            <h2>الأوراق المطلوبة (علّم على اللي جهّزته)</h2>
            <span class="fw-700" style="color:var(--success);">${checked.size} من ${docs.length}</span>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
          <div>
            ${docs.map((d, idx) => `
              <button type="button" class="checklist-item ${checked.has(idx) ? 'checked' : ''}" data-doc="${idx}">
                <span class="check-box">${checked.has(idx) ? '✓' : ''}</span>
                <span>${C.escapeHtml(d)}</span>
              </button>
            `).join('')}
          </div>
        </section>
      ` : ''}

      <section class="card mt-2">
        <h2>إزاي تبدأ في ٣ خطوات بسيطة</h2>
        <ul class="dynamic-checklist">
          ${steps.map((s, idx) => `
            <li style="padding:8px 0;border-bottom:${idx < steps.length - 1 ? '1px solid var(--border)' : 'none'};">
              <span style="width:28px;height:28px;border-radius:50%;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;font-weight:700;flex-shrink:0;">${idx + 1}</span>
              <span>${C.escapeHtml(s)}</span>
            </li>
          `).join('')}
        </ul>
      </section>

      ${f.budgetCalculator !== false ? `
        <section class="card mt-2">
          <h2>حاسبة الميزانية التقريبية لرحلتك</h2>
          <p class="text-sm text-muted mt-1">شاملة التأشيرة + تذاكر الطيران + المصروف اليومي التقريبي.</p>
          <div class="stepper-row mt-2">
            <strong>عدد المسافرين</strong>
            <div class="stepper-controls">
              <button type="button" class="stepper-btn" id="btn-trav-minus" aria-label="تقليل المسافرين">-</button>
              <strong style="min-width:34px;text-align:center;">${state.travelers}</strong>
              <button type="button" class="stepper-btn" id="btn-trav-plus" aria-label="زيادة المسافرين">+</button>
            </div>
          </div>
          <div class="stepper-row">
            <strong>عدد الأيام</strong>
            <div class="stepper-controls">
              <button type="button" class="stepper-btn" id="btn-days-minus" aria-label="تقليل الأيام">-</button>
              <strong style="min-width:34px;text-align:center;">${state.days}</strong>
              <button type="button" class="stepper-btn" id="btn-days-plus" aria-label="زيادة الأيام">+</button>
            </div>
          </div>
          <div class="budget-total-box">
            <div>
              <div class="fw-700">الإجمالي التقريبي للرحلة</div>
              <div class="text-sm text-muted">طيران ${C.formatEgp(flightTotal)} + تأشيرة ${C.formatEgp(visaTotal)} + إقامة/مصروف ${C.formatEgp(stayTotal)}</div>
            </div>
            <div class="budget-total-num">${C.formatEgp(grandTotal)}</div>
          </div>
        </section>
      ` : ''}

      ${c.importantTipAr ? `
        <div class="announcement-banner mt-2">
          ${I.ui.sparkle}
          <div><strong>نصيحة ذهبية:</strong> ${C.escapeHtml(c.importantTipAr)}</div>
        </div>
      ` : ''}

      ${c.officialUrl ? `
        <a href="${C.escapeHtml(c.officialUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-block mt-2">
          ${I.ui.external}
          <span>افتح الموقع الرسمي للتقديم أو المعلومات</span>
        </a>
      ` : ''}
    `;

    document.getElementById('btn-back-list').addEventListener('click', () => {
      C.stopSpeaking();
      state.selectedCountryId = null;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    bindSyncBtn();

    const btnSpeak = document.getElementById('btn-speak-country');
    if (btnSpeak) btnSpeak.addEventListener('click', () => {
      const msg = `${c.nameAr}. نوع التأشيرة: ${c.visaBadgeAr}. ${c.summaryAr}. الأوراق المطلوبة: ${docs.join('، ')}. ${c.importantTipAr || ''}`;
      C.speakArabic(msg);
    });

    document.querySelectorAll('[data-doc]').forEach((el) => {
      el.addEventListener('click', () => {
        toggleCheck(c.id, Number(el.dataset.doc));
        render();
      });
    });

    const tMin = document.getElementById('btn-trav-minus');
    const tPlus = document.getElementById('btn-trav-plus');
    const dMin = document.getElementById('btn-days-minus');
    const dPlus = document.getElementById('btn-days-plus');
    if (tMin) tMin.addEventListener('click', () => { if (state.travelers > 1) { state.travelers--; render(); } });
    if (tPlus) tPlus.addEventListener('click', () => { if (state.travelers < 12) { state.travelers++; render(); } });
    if (dMin) dMin.addEventListener('click', () => { if (state.days > 1) { state.days--; render(); } });
    if (dPlus) dPlus.addEventListener('click', () => { if (state.days < 30) { state.days++; render(); } });
  }

  function bindSyncBtn() {
    const btnSync = document.getElementById('btn-sync');
    if (!btnSync) return;
    btnSync.addEventListener('click', async () => {
      C.showToast('جاري تحديث الأسعار والمتطلبات...');
      try {
        const res = await C.loadCloudStore({ preferNetwork: true });
        state.store = res.store;
        state.source = res.source;
        render();
        C.showToast('تم تحديث البيانات بنجاح');
      } catch (err) {
        C.showToast(err.message);
      }
    });
  }

  function bindListEvents() {
    bindSyncBtn();

    const search = document.getElementById('search-country');
    if (search) search.addEventListener('input', (e) => {
      state.search = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const ref = document.getElementById('search-country');
      if (ref) { ref.focus(); ref.setSelectionRange(pos, pos); }
    });

    document.querySelectorAll('[data-filter]').forEach((el) => {
      el.addEventListener('click', () => {
        state.filter = el.dataset.filter;
        render();
      });
    });

    document.querySelectorAll('[data-country]').forEach((el) => {
      el.addEventListener('click', () => {
        state.selectedCountryId = el.dataset.country;
        state.travelers = 1;
        state.days = 5;
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    const resetBtn = document.getElementById('btn-reset-filter');
    if (resetBtn) resetBtn.addEventListener('click', () => {
      state.filter = 'all';
      state.search = '';
      render();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
