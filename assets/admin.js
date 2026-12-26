/* =====================================================================
   assets/admin.js — لوحة التحكم السحابية الموحدة
   تعديل المميزات والأقسام والدول والوصفات ونشرها مباشرة لكل موبايلات الأندرويد
   ===================================================================== */
(function () {
  'use strict';
  const C = window.EgyptCloud;
  const I = window.EgyptIcons;

  const FEATURE_LABELS = {
    dolabi: {
      weatherTip: 'نصيحة الجو في مصر',
      occasionFilter: 'اختيار المناسبة (شغل / خروج)',
      shoppingHelper: 'مساعد الشراء (هل تليق على دولابك؟)',
      voiceGuide: 'القراءة الصوتية للنصائح',
      samplePresets: 'أزرار التجربة السريعة'
    },
    safarty: {
      visaFilter: 'تصفية حسب نوع التأشيرة',
      budgetCalculator: 'حاسبة الميزانية بالجنيه المصري',
      documentChecklist: 'قائمة الأوراق التفاعلية',
      voiceGuide: 'القراءة الصوتية لتفاصيل السفر',
      searchBox: 'مربع البحث عن الدول'
    },
    matbakhy: {
      stepTimer: 'مؤقّت الخطوات داخل الوصفة',
      smartSubstitutes: 'البدائل الذكية للمكونات',
      voiceIngredients: 'اختيار المكونات بالصوت',
      voiceGuide: 'القراءة الصوتية للخطوات',
      beginnerTips: 'أسرار ونصائح نجاح الأكلة'
    }
  };

  const APP_NAMES = {
    dolabi: 'دولابي (الملابس)',
    safarty: 'سفرتي (السفر)',
    matbakhy: 'مطبخي (الأكل)'
  };

  const VISA_CATS = [
    { id: 'visa_free', label: 'بدون تأشيرة' },
    { id: 'visa_on_arrival', label: 'تأشيرة عند الوصول' },
    { id: 'e_visa', label: 'تأشيرة إلكترونية' },
    { id: 'embassy_visa', label: 'تأشيرة من السفارة' }
  ];

  const state = {
    store: null,
    source: 'cloud_cdn',
    tab: 'features', // features | modules | countries | recipes | publish
    editingModuleId: null,
    editingCountryId: null,
    editingRecipeId: null,
    dirty: false,
    publishing: false
  };

  async function init() {
    C.applyApkMode();
    C.renderStudioBar('admin');
    const root = document.getElementById('app-root');
    root.innerHTML = `<div class="card" style="text-align:center;padding:38px 20px;">جاري تحميل لوحة التحكم...</div>`;
    try {
      const res = await C.loadCloudStore();
      state.store = JSON.parse(JSON.stringify(res.store));
      state.source = res.source;
      render();
    } catch (err) {
      root.innerHTML = `<div class="card empty-state"><h3>${C.escapeHtml(err.message)}</h3><button class="btn btn-primary mt-2" id="retry-load">إعادة المحاولة</button></div>`;
      document.getElementById('retry-load').addEventListener('click', init);
    }
  }

  function markDirty() {
    state.dirty = true;
    const badge = document.getElementById('dirty-pill');
    if (badge) badge.textContent = 'تعديلات غير منشورة';
  }

  function render() {
    const root = document.getElementById('app-root');
    const hasPreview = C.hasPreviewOverride();

    root.innerHTML = `
      <header class="app-header">
        <div class="app-identity">
          <div class="app-icon-badge" style="background:var(--accent);">⚙</div>
          <div>
            <h1>لوحة التحكم السحابية</h1>
            <div class="app-subtitle-small">عدّل المميزات والأقسام والدول والوصفات وانشرها لكل الهواتف بدون تحديث التطبيق</div>
          </div>
        </div>
        <span class="sync-status" id="dirty-pill">
          <span class="sync-dot ${state.dirty || hasPreview ? 'offline' : ''}"></span>
          <span>${state.dirty ? 'تعديلات غير منشورة' : (hasPreview ? 'معاينة محلية مفعّلة' : 'متصل بالنسخة المنشورة')}</span>
        </span>
      </header>

      <div class="card mb-2" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div>
          <strong>تحكم كامل في التطبيقات الثلاثة</strong>
          <div class="text-sm text-muted">جرّب التعديلات فورًا على جهازك أو انشرها سحابيًا لكل المستخدمين.</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-save-preview">حفظ ومعاينة فورية</button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-goto-publish">نشر لكل الهواتف ↑</button>
        </div>
      </div>

      <nav class="admin-tabs" aria-label="أقسام لوحة التحكم">
        <button type="button" class="chip ${state.tab === 'features' ? 'active' : ''}" data-tab="features">المميزات والإعلانات</button>
        <button type="button" class="chip ${state.tab === 'modules' ? 'active' : ''}" data-tab="modules">أقسام إضافية (${(state.store.dynamicModules || []).length})</button>
        <button type="button" class="chip ${state.tab === 'countries' ? 'active' : ''}" data-tab="countries">دول السفر (${(state.store.travelCountries || []).length})</button>
        <button type="button" class="chip ${state.tab === 'recipes' ? 'active' : ''}" data-tab="recipes">الوصفات (${(state.store.recipes || []).length})</button>
        <button type="button" class="chip ${state.tab === 'publish' ? 'active' : ''}" data-tab="publish">النشر السحابي</button>
      </nav>

      <div id="admin-panel-body"></div>
    `;

    const body = document.getElementById('admin-panel-body');
    if (state.tab === 'features') renderFeaturesTab(body);
    else if (state.tab === 'modules') renderModulesTab(body);
    else if (state.tab === 'countries') renderCountriesTab(body);
    else if (state.tab === 'recipes') renderRecipesTab(body);
    else renderPublishTab(body);

    document.querySelectorAll('[data-tab]').forEach((el) => {
      el.addEventListener('click', () => {
        state.tab = el.dataset.tab;
        render();
      });
    });

    document.getElementById('btn-save-preview').addEventListener('click', () => {
      C.savePreviewOverride(state.store);
      state.dirty = false;
      C.showToast('تم حفظ المعاينة — افتح أي تطبيق لرؤية التغيير فورًا');
      render();
    });

    document.getElementById('btn-goto-publish').addEventListener('click', () => {
      state.tab = 'publish';
      render();
    });
  }

  function renderFeaturesTab(container) {
    const appIds = ['dolabi', 'safarty', 'matbakhy'];
    container.innerHTML = appIds.map((id) => {
      const cfg = state.store.appConfigs[id] || {};
      const features = cfg.features || {};
      const labels = FEATURE_LABELS[id];
      return `
        <section class="card mb-2">
          <div class="section-header">
            <h2>${APP_NAMES[id]}</h2>
            <a href="${C.BASE_PREFIX}/${id}/" target="_blank" class="btn btn-soft btn-sm">افتح التطبيق ↗</a>
          </div>
          <div class="form-grid">
            <div class="form-grid-2">
              <div>
                <label class="field-label">اسم التطبيق</label>
                <input class="input-field" data-cfg="${id}" data-field="titleAr" value="${C.escapeHtml(cfg.titleAr || '')}">
              </div>
              <div>
                <label class="field-label">الوصف القصير</label>
                <input class="input-field" data-cfg="${id}" data-field="subtitleAr" value="${C.escapeHtml(cfg.subtitleAr || '')}">
              </div>
            </div>

            <div class="toggle-row">
              <div>
                <strong>إظهار شريط التنبيه العلوي</strong>
                <div class="text-sm text-muted">رسالة أو إعلان يظهر للمستخدمين أول ما يفتحوا التطبيق</div>
              </div>
              <label class="switch">
                <input type="checkbox" data-cfg-bool="${id}" data-field="announcementActive" ${cfg.announcementActive ? 'checked' : ''}>
                <span class="slider"></span>
              </label>
            </div>
            <div>
              <label class="field-label">نص شريط التنبيه</label>
              <input class="input-field" data-cfg="${id}" data-field="announcementAr" value="${C.escapeHtml(cfg.announcementAr || '')}">
            </div>

            ${id === 'dolabi' ? `
              <div>
                <label class="field-label">نصيحة الجو اليومية (دولابي)</label>
                <input class="input-field" data-cfg="dolabi" data-field="weatherTipAr" value="${C.escapeHtml(cfg.weatherTipAr || '')}">
              </div>
            ` : ''}

            <div class="mt-1">
              <div class="field-label">تشغيل وإيقاف المميزات داخل التطبيق</div>
              <div class="form-grid">
                ${Object.keys(labels).map((fk) => `
                  <div class="toggle-row">
                    <span>${labels[fk]}</span>
                    <label class="switch">
                      <input type="checkbox" data-feat-app="${id}" data-feat-key="${fk}" ${features[fk] !== false ? 'checked' : ''}>
                      <span class="slider"></span>
                    </label>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </section>
      `;
    }).join('');

    container.querySelectorAll('[data-cfg]').forEach((el) => {
      el.addEventListener('input', () => {
        state.store.appConfigs[el.dataset.cfg][el.dataset.field] = el.value;
        markDirty();
      });
    });

    container.querySelectorAll('[data-cfg-bool]').forEach((el) => {
      el.addEventListener('change', () => {
        state.store.appConfigs[el.dataset.cfgBool][el.dataset.field] = el.checked;
        markDirty();
      });
    });

    container.querySelectorAll('[data-feat-app]').forEach((el) => {
      el.addEventListener('change', () => {
        const app = el.dataset.featApp;
        state.store.appConfigs[app].features = state.store.appConfigs[app].features || {};
        state.store.appConfigs[app].features[el.dataset.featKey] = el.checked;
        markDirty();
      });
    });
  }

  function renderModulesTab(container) {
    const mods = state.store.dynamicModules || [];
    const editing = state.editingModuleId ? mods.find((m) => m.id === state.editingModuleId) : null;

    container.innerHTML = `
      <section class="card mb-2">
        <div class="section-header">
          <h2>أقسام ومميزات سحابية ديناميكية</h2>
          <button type="button" class="btn btn-primary btn-sm" id="btn-new-mod">+ إضافة قسم جديد</button>
        </div>
        <p class="text-sm text-muted mb-2">أضف أو أخفِ أو عدّل أي قسم أو قائمة نصائح في أي تطبيق فورًا من غير ما المستخدم يحمّل أي تحديث.</p>

        ${editing ? `
          <div class="card mb-2" style="background:var(--surface-soft);">
            <h3>تعديل القسم: ${C.escapeHtml(editing.titleAr)}</h3>
            <div class="form-grid mt-2">
              <div class="form-grid-2">
                <div>
                  <label class="field-label">التطبيق</label>
                  <select class="input-field" id="mod-app">
                    <option value="dolabi" ${editing.appId === 'dolabi' ? 'selected' : ''}>دولابي</option>
                    <option value="safarty" ${editing.appId === 'safarty' ? 'selected' : ''}>سفرتي</option>
                    <option value="matbakhy" ${editing.appId === 'matbakhy' ? 'selected' : ''}>مطبخي</option>
                  </select>
                </div>
                <div>
                  <label class="field-label">شكل القسم</label>
                  <select class="input-field" id="mod-type">
                    <option value="tip_banner" ${editing.type === 'tip_banner' ? 'selected' : ''}>بطاقة نصيحة</option>
                    <option value="checklist_card" ${editing.type === 'checklist_card' ? 'selected' : ''}>قائمة نقاط ✓</option>
                    <option value="highlight_grid" ${editing.type === 'highlight_grid' ? 'selected' : ''}>مربعات سريعة</option>
                  </select>
                </div>
              </div>
              <div class="form-grid-2">
                <div>
                  <label class="field-label">عنوان القسم</label>
                  <input class="input-field" id="mod-title" value="${C.escapeHtml(editing.titleAr || '')}">
                </div>
                <div>
                  <label class="field-label">أيقونة (إيموجي)</label>
                  <input class="input-field" id="mod-icon" value="${C.escapeHtml(editing.icon || '✨')}">
                </div>
              </div>
              <div>
                <label class="field-label">وصف مختصر</label>
                <textarea class="input-field" id="mod-body">${C.escapeHtml(editing.bodyAr || '')}</textarea>
              </div>
              <div>
                <label class="field-label">العناصر (كل عنصر في سطر — لقوائم النقاط أو المربعات)</label>
                <textarea class="input-field" id="mod-items">${C.escapeHtml((editing.items || []).join('\n'))}</textarea>
              </div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary btn-sm" id="btn-save-mod">حفظ القسم</button>
                <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-mod">إلغاء</button>
              </div>
            </div>
          </div>
        ` : ''}

        ${mods.map((m) => `
          <div class="admin-list-item">
            <div>
              <strong>${C.escapeHtml(m.icon || '✨')} ${C.escapeHtml(m.titleAr)}</strong>
              <div class="text-sm text-muted">${APP_NAMES[m.appId] || m.appId} • ${m.active === false ? 'مخفي حاليًا' : 'ظاهر للمستخدمين'}</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <label class="switch">
                <input type="checkbox" data-mod-toggle="${m.id}" ${m.active !== false ? 'checked' : ''}>
                <span class="slider"></span>
              </label>
              <button type="button" class="btn btn-soft btn-sm" data-mod-edit="${m.id}">تعديل</button>
              <button type="button" class="btn btn-danger btn-sm" data-mod-del="${m.id}">${I.ui.trash}</button>
            </div>
          </div>
        `).join('')}
      </section>
    `;

    document.getElementById('btn-new-mod').addEventListener('click', () => {
      const id = 'mod_' + Date.now();
      state.store.dynamicModules.push({
        id, appId: 'dolabi', active: true, sortOrder: mods.length + 1,
        type: 'tip_banner', icon: '✨', titleAr: 'ميزة جديدة', bodyAr: 'اكتب وصف الميزة أو النصيحة هنا.', items: []
      });
      state.editingModuleId = id;
      markDirty();
      render();
    });

    if (editing) {
      document.getElementById('btn-cancel-mod').addEventListener('click', () => { state.editingModuleId = null; render(); });
      document.getElementById('btn-save-mod').addEventListener('click', () => {
        editing.appId = document.getElementById('mod-app').value;
        editing.type = document.getElementById('mod-type').value;
        editing.titleAr = document.getElementById('mod-title').value.trim();
        editing.icon = document.getElementById('mod-icon').value.trim() || '✨';
        editing.bodyAr = document.getElementById('mod-body').value.trim();
        editing.items = document.getElementById('mod-items').value.split('\n').map((x) => x.trim()).filter(Boolean);
        state.editingModuleId = null;
        markDirty();
        C.showToast('تم حفظ القسم');
        render();
      });
    }

    container.querySelectorAll('[data-mod-toggle]').forEach((el) => {
      el.addEventListener('change', () => {
        const m = mods.find((x) => x.id === el.dataset.modToggle);
        if (m) { m.active = el.checked; markDirty(); render(); }
      });
    });

    container.querySelectorAll('[data-mod-edit]').forEach((el) => {
      el.addEventListener('click', () => { state.editingModuleId = el.dataset.modEdit; render(); });
    });

    container.querySelectorAll('[data-mod-del]').forEach((el) => {
      el.addEventListener('click', () => {
        state.store.dynamicModules = mods.filter((x) => x.id !== el.dataset.modDel);
        markDirty();
        render();
      });
    });
  }

  function renderCountriesTab(container) {
    const list = state.store.travelCountries || [];
    const editing = state.editingCountryId ? list.find((c) => c.id === state.editingCountryId) : null;

    container.innerHTML = `
      <section class="card mb-2">
        <div class="section-header">
          <h2>إدارة دول السفر والأسعار (سفرتي)</h2>
          <button type="button" class="btn btn-primary btn-sm" id="btn-new-country">+ إضافة دولة</button>
        </div>

        ${editing ? `
          <div class="card mb-2" style="background:var(--surface-soft);">
            <h3>تعديل: ${C.escapeHtml(editing.nameAr)}</h3>
            <div class="form-grid mt-2">
              <div class="form-grid-2">
                <div><label class="field-label">اسم الدولة</label><input class="input-field" id="c-name" value="${C.escapeHtml(editing.nameAr || '')}"></div>
                <div><label class="field-label">العلم (إيموجي)</label><input class="input-field" id="c-flag" value="${C.escapeHtml(editing.flagEmoji || '🌍')}"></div>
              </div>
              <div class="form-grid-2">
                <div><label class="field-label">أشهر المدن</label><input class="input-field" id="c-city" value="${C.escapeHtml(editing.cityHighlightAr || '')}"></div>
                <div>
                  <label class="field-label">نوع التأشيرة</label>
                  <select class="input-field" id="c-cat">
                    ${VISA_CATS.map((v) => `<option value="${v.id}" ${editing.visaCategory === v.id ? 'selected' : ''}>${v.label}</option>`).join('')}
                  </select>
                </div>
              </div>
              <div class="form-grid-2">
                <div><label class="field-label">رسوم التأشيرة (جنيه)</label><input type="number" class="input-field" id="c-visa" value="${Number(editing.visaCostEgp) || 0}"></div>
                <div><label class="field-label">متوسط تذكرة الطيران (جنيه)</label><input type="number" class="input-field" id="c-flight" value="${Number(editing.flightAvgEgp) || 0}"></div>
                <div><label class="field-label">المصروف اليومي (جنيه)</label><input type="number" class="input-field" id="c-daily" value="${Number(editing.dailyBudgetEgp) || 0}"></div>
                <div><label class="field-label">مدة الطيران من القاهرة</label><input class="input-field" id="c-hours" value="${C.escapeHtml(editing.flightHoursAr || '')}"></div>
              </div>
              <div><label class="field-label">ملخص بسيط</label><textarea class="input-field" id="c-sum">${C.escapeHtml(editing.summaryAr || '')}</textarea></div>
              <div><label class="field-label">الأوراق المطلوبة (كل ورقة في سطر)</label><textarea class="input-field" id="c-docs">${C.escapeHtml((editing.requiredDocs || []).join('\n'))}</textarea></div>
              <div><label class="field-label">خطوات التقديم (كل خطوة في سطر)</label><textarea class="input-field" id="c-steps">${C.escapeHtml((editing.simpleSteps || []).join('\n'))}</textarea></div>
              <div><label class="field-label">الرابط الرسمي للتقديم</label><input class="input-field" id="c-url" value="${C.escapeHtml(editing.officialUrl || '')}"></div>
              <div style="display:flex;gap:10px;">
                <button type="button" class="btn btn-primary btn-sm" id="btn-save-c">حفظ الدولة</button>
                <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-c">إلغاء</button>
              </div>
            </div>
          </div>
        ` : ''}

        ${list.map((c) => `
          <div class="admin-list-item">
            <div>
              <strong>${C.escapeHtml(c.flagEmoji || '🌍')} ${C.escapeHtml(c.nameAr)}</strong>
              <div class="text-sm text-muted">${C.escapeHtml(c.visaBadgeAr)} • طيران ${C.formatEgp(c.flightAvgEgp)} • تأشيرة ${C.formatEgp(c.visaCostEgp)}</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <label class="switch">
                <input type="checkbox" data-c-toggle="${c.id}" ${c.active !== false ? 'checked' : ''}>
                <span class="slider"></span>
              </label>
              <button type="button" class="btn btn-soft btn-sm" data-c-edit="${c.id}">تعديل</button>
              <button type="button" class="btn btn-danger btn-sm" data-c-del="${c.id}">${I.ui.trash}</button>
            </div>
          </div>
        `).join('')}
      </section>
    `;

    document.getElementById('btn-new-country').addEventListener('click', () => {
      const id = 'country_' + Date.now();
      state.store.travelCountries.push({
        id, nameAr: 'دولة جديدة', cityHighlightAr: 'العاصمة', flagEmoji: '🌍',
        visaCategory: 'e_visa', visaBadgeAr: 'تأشيرة إلكترونية',
        summaryAr: 'اكتب وصف بسيط عن شروط السفر لهذه الدولة.',
        visaCostEgp: 0, flightAvgEgp: 20000, dailyBudgetEgp: 3000,
        processingDaysAr: '٣ أيام', flightHoursAr: '٤ ساعات',
        requiredDocs: ['جواز سفر صالح ٦ شهور', 'تذكرة ذهاب وعودة', 'حجز فندقي مؤكد'],
        simpleSteps: ['جهّز أوراقك', 'قدّم أونلاين', 'اطبع الموافقة'],
        importantTipAr: '', officialUrl: '', active: true, sortOrder: list.length + 1
      });
      state.editingCountryId = id;
      markDirty();
      render();
    });

    if (editing) {
      document.getElementById('btn-cancel-c').addEventListener('click', () => { state.editingCountryId = null; render(); });
      document.getElementById('btn-save-c').addEventListener('click', () => {
        const cat = document.getElementById('c-cat').value;
        const catObj = VISA_CATS.find((v) => v.id === cat);
        editing.nameAr = document.getElementById('c-name').value.trim();
        editing.flagEmoji = document.getElementById('c-flag').value.trim() || '🌍';
        editing.cityHighlightAr = document.getElementById('c-city').value.trim();
        editing.visaCategory = cat;
        editing.visaBadgeAr = catObj ? catObj.label : editing.visaBadgeAr;
        editing.visaCostEgp = Number(document.getElementById('c-visa').value) || 0;
        editing.flightAvgEgp = Number(document.getElementById('c-flight').value) || 0;
        editing.dailyBudgetEgp = Number(document.getElementById('c-daily').value) || 0;
        editing.flightHoursAr = document.getElementById('c-hours').value.trim();
        editing.summaryAr = document.getElementById('c-sum').value.trim();
        editing.requiredDocs = document.getElementById('c-docs').value.split('\n').map((x) => x.trim()).filter(Boolean);
        editing.simpleSteps = document.getElementById('c-steps').value.split('\n').map((x) => x.trim()).filter(Boolean);
        editing.officialUrl = document.getElementById('c-url').value.trim();
        state.editingCountryId = null;
        markDirty();
        C.showToast('تم تحديث بيانات الدولة');
        render();
      });
    }

    container.querySelectorAll('[data-c-toggle]').forEach((el) => {
      el.addEventListener('change', () => {
        const c = list.find((x) => x.id === el.dataset.cToggle);
        if (c) { c.active = el.checked; markDirty(); render(); }
      });
    });

    container.querySelectorAll('[data-c-edit]').forEach((el) => {
      el.addEventListener('click', () => { state.editingCountryId = el.dataset.cEdit; render(); });
    });

    container.querySelectorAll('[data-c-del]').forEach((el) => {
      el.addEventListener('click', () => {
        state.store.travelCountries = list.filter((x) => x.id !== el.dataset.cDel);
        markDirty();
        render();
      });
    });
  }

  function renderRecipesTab(container) {
    const list = state.store.recipes || [];
    const ings = state.store.ingredients || [];
    const editing = state.editingRecipeId ? list.find((r) => r.id === state.editingRecipeId) : null;

    container.innerHTML = `
      <section class="card mb-2">
        <div class="section-header">
          <h2>إدارة وصفات مطبخي</h2>
          <button type="button" class="btn btn-primary btn-sm" id="btn-new-recipe">+ إضافة وصفة</button>
        </div>

        ${editing ? `
          <div class="card mb-2" style="background:var(--surface-soft);">
            <h3>تعديل الوصفة: ${C.escapeHtml(editing.titleAr)}</h3>
            <div class="form-grid mt-2">
              <div class="form-grid-2">
                <div><label class="field-label">اسم الأكلة</label><input class="input-field" id="r-title" value="${C.escapeHtml(editing.titleAr || '')}"></div>
                <div><label class="field-label">الوقت (بالدقائق)</label><input type="number" class="input-field" id="r-time" value="${Number(editing.timeMinutes) || 15}"></div>
              </div>
              <div><label class="field-label">وصف بسيط</label><input class="input-field" id="r-desc" value="${C.escapeHtml(editing.descriptionAr || '')}"></div>
              <div>
                <label class="field-label">المكونات الأساسية</label>
                <div class="chip-row">
                  ${ings.map((ig) => {
                    const sel = (editing.coreIngredients || []).includes(ig.id);
                    return `<button type="button" class="chip ${sel ? 'active' : ''}" data-r-ing="${ig.id}">${ig.nameAr}</button>`;
                  }).join('')}
                </div>
              </div>
              <div><label class="field-label">المقادير بالكوباية والمعلقة (كل مقدار في سطر)</label><textarea class="input-field" id="r-amounts">${C.escapeHtml((editing.amountsAr || []).join('\n'))}</textarea></div>
              <div><label class="field-label">خطوات الطبخ (كل خطوة في سطر)</label><textarea class="input-field" id="r-steps">${C.escapeHtml((editing.steps || []).join('\n'))}</textarea></div>
              <div><label class="field-label">النصيحة الذهبية</label><input class="input-field" id="r-tip" value="${C.escapeHtml(editing.goldenTipAr || '')}"></div>
              <div style="display:flex;gap:10px;">
                <button type="button" class="btn btn-primary btn-sm" id="btn-save-r">حفظ الوصفة</button>
                <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-r">إلغاء</button>
              </div>
            </div>
          </div>
        ` : ''}

        ${list.map((r) => `
          <div class="admin-list-item">
            <div>
              <strong>${C.escapeHtml(r.titleAr)}</strong>
              <div class="text-sm text-muted">${Number(r.timeMinutes) || 15} دقيقة • ${(r.steps || []).length} خطوات</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <label class="switch">
                <input type="checkbox" data-r-toggle="${r.id}" ${r.active !== false ? 'checked' : ''}>
                <span class="slider"></span>
              </label>
              <button type="button" class="btn btn-soft btn-sm" data-r-edit="${r.id}">تعديل</button>
              <button type="button" class="btn btn-danger btn-sm" data-r-del="${r.id}">${I.ui.trash}</button>
            </div>
          </div>
        `).join('')}
      </section>
    `;

    document.getElementById('btn-new-recipe').addEventListener('click', () => {
      const id = 'recipe_' + Date.now();
      state.store.recipes.push({
        id, titleAr: 'وصفة سهلة جديدة', descriptionAr: 'أكلة بيتي سريعة ومناسبة للمبتدئين.',
        timeMinutes: 15, servingsAr: 'تكفي شخصين', difficultyAr: 'سهلة جدًا',
        coreIngredients: ['eggs', 'tomato'], optionalIngredients: [],
        pantryBasicsAr: 'زيت، ملح، فلفل أسود',
        amountsAr: ['بيضتين', 'حبة طماطم'],
        steps: ['جهّز المكونات', 'سخّن الطاسة واطبخ على نار هادية'],
        stepTimersSec: [0, 240],
        substitutesAr: [], goldenTipAr: '', active: true
      });
      state.editingRecipeId = id;
      markDirty();
      render();
    });

    if (editing) {
      container.querySelectorAll('[data-r-ing]').forEach((el) => {
        el.addEventListener('click', () => {
          const id = el.dataset.rIng;
          const set = new Set(editing.coreIngredients || []);
          if (set.has(id)) set.delete(id);
          else set.add(id);
          editing.coreIngredients = Array.from(set);
          render();
        });
      });

      document.getElementById('btn-cancel-r').addEventListener('click', () => { state.editingRecipeId = null; render(); });
      document.getElementById('btn-save-r').addEventListener('click', () => {
        editing.titleAr = document.getElementById('r-title').value.trim();
        editing.timeMinutes = Number(document.getElementById('r-time').value) || 15;
        editing.descriptionAr = document.getElementById('r-desc').value.trim();
        editing.amountsAr = document.getElementById('r-amounts').value.split('\n').map((x) => x.trim()).filter(Boolean);
        const newSteps = document.getElementById('r-steps').value.split('\n').map((x) => x.trim()).filter(Boolean);
        editing.steps = newSteps;
        editing.stepTimersSec = newSteps.map((_, idx) => (editing.stepTimersSec && Number(editing.stepTimersSec[idx])) || 0);
        editing.goldenTipAr = document.getElementById('r-tip').value.trim();
        state.editingRecipeId = null;
        markDirty();
        C.showToast('تم حفظ الوصفة');
        render();
      });
    }

    container.querySelectorAll('[data-r-toggle]').forEach((el) => {
      el.addEventListener('change', () => {
        const r = list.find((x) => x.id === el.dataset.rToggle);
        if (r) { r.active = el.checked; markDirty(); render(); }
      });
    });

    container.querySelectorAll('[data-r-edit]').forEach((el) => {
      el.addEventListener('click', () => { state.editingRecipeId = el.dataset.rEdit; render(); });
    });

    container.querySelectorAll('[data-r-del]').forEach((el) => {
      el.addEventListener('click', () => {
        state.store.recipes = list.filter((x) => x.id !== el.dataset.rDel);
        markDirty();
        render();
      });
    });
  }

  function renderPublishTab(container) {
    const savedPat = C.getSavedToken();
    const hasPreview = C.hasPreviewOverride();

    container.innerHTML = `
      <section class="card mb-2">
        <h2>١. معاينة سريعة على جهازك (بدون مفتاح)</h2>
        <p class="text-sm text-muted mt-1">احفظ تعديلاتك في المتصفح ده بس عشان تشوف شكلها في دولابي وسفرتي ومطبخي قبل النشر للناس.</p>
        <div class="btn-row mt-2">
          <button type="button" class="btn btn-primary" id="pub-preview-save">حفظ ومعاينة فورية</button>
          ${hasPreview ? `<button type="button" class="btn btn-secondary" id="pub-preview-clear">العودة للنسخة المنشورة</button>` : ''}
        </div>
      </section>

      <section class="card mb-2">
        <h2>٢. النشر السحابي المباشر لكل موبايلات الأندرويد</h2>
        <p class="text-sm text-muted mt-1">أي تعديل تنشره هنا بيظهر تلقائيًا في تطبيقات المستخدمين خلال ثوانٍ — من غير ما يثبتوا أي نسخة APK جديدة.</p>

        <div class="form-grid mt-2">
          <div>
            <label class="field-label">مفتاح النشر الخاص بك (يُحفظ داخل متصفحك فقط ولا يُرسل لأي طرف آخر)</label>
            <input type="password" class="input-field" id="gh-pat-input" placeholder="github_pat_..." value="${C.escapeHtml(savedPat)}">
          </div>
          <div>
            <label class="field-label">وصف التحديث (اختياري)</label>
            <input class="input-field" id="gh-commit-msg" placeholder="مثال: تحديث أسعار السفر وإضافة وصفة جديدة">
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn-success" id="btn-publish-gh" ${state.publishing ? 'disabled' : ''}>
              ${state.publishing ? 'جاري النشر لكل الهواتف...' : 'انشر التعديلات الآن لكل المستخدمين'}
            </button>
            <button type="button" class="btn btn-secondary" id="btn-save-pat">حفظ المفتاح على جهازي</button>
          </div>
        </div>

        <details class="mt-3" style="background:var(--surface-soft);padding:14px;border-radius:14px;border:1px solid var(--border);">
          <summary style="cursor:pointer;font-weight:700;">إزاي أعمل مفتاح النشر مرة واحدة في دقيقة؟</summary>
          <ol style="padding-inline-start:20px;margin:10px 0 0;font-size:0.88rem;line-height:1.8;">
            <li>افتح حسابك على GitHub → <strong>Settings → Developer settings → Personal access tokens → Fine-grained tokens</strong>.</li>
            <li>اضغط <strong>Generate new token</strong> واختر المستودع <strong>egypt-smart-apps</strong> فقط.</li>
            <li>من <strong>Repository permissions</strong> فعّل <strong>Contents: Read and write</strong>، وانسخ المفتاح هنا مرة واحدة بس.</li>
          </ol>
        </details>
      </section>

      <section class="card">
        <h2>٣. نسخة احتياطية (تحميل / استرجاع)</h2>
        <div class="btn-row mt-2">
          <button type="button" class="btn btn-secondary" id="btn-dl-json">${I.ui.download}<span>تحميل ملف cloud-store.json</span></button>
          <label class="btn btn-secondary" style="cursor:pointer;">
            <span>استرجاع من ملف JSON</span>
            <input type="file" accept="application/json" id="input-import-json" class="hidden">
          </label>
        </div>
      </section>
    `;

    document.getElementById('pub-preview-save').addEventListener('click', () => {
      C.savePreviewOverride(state.store);
      state.dirty = false;
      C.showToast('تم تفعيل المعاينة الفورية');
      render();
    });

    const clearBtn = document.getElementById('pub-preview-clear');
    if (clearBtn) clearBtn.addEventListener('click', async () => {
      C.clearPreviewOverride();
      const res = await C.loadCloudStore();
      state.store = JSON.parse(JSON.stringify(res.store));
      state.dirty = false;
      C.showToast('تم الرجوع للنسخة المنشورة');
      render();
    });

    document.getElementById('btn-save-pat').addEventListener('click', () => {
      const val = document.getElementById('gh-pat-input').value.trim();
      C.saveToken(val);
      C.showToast(val ? 'تم حفظ المفتاح داخل متصفحك بأمان' : 'تم مسح المفتاح');
    });

    document.getElementById('btn-publish-gh').addEventListener('click', async () => {
      const token = document.getElementById('gh-pat-input').value.trim();
      const msg = document.getElementById('gh-commit-msg').value.trim();
      C.saveToken(token);
      state.publishing = true;
      render();
      try {
        const published = await C.publishToGitHub(state.store, token, msg || 'Update apps via Cloud Admin Studio');
        state.store = JSON.parse(JSON.stringify(published));
        state.dirty = false;
        C.showToast('تم النشر بنجاح! التعديل وصل لكل موبايلات الأندرويد');
      } catch (err) {
        C.showToast(err.message);
      } finally {
        state.publishing = false;
        render();
      }
    });

    document.getElementById('btn-dl-json').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state.store, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cloud-store.json';
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('input-import-json').addEventListener('change', (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed.appConfigs) throw new Error('الملف غير صالح');
          state.store = parsed;
          markDirty();
          C.showToast('تم استرجاع النسخة — اضغط معاينة أو نشر');
          render();
        } catch (err) {
          C.showToast('الملف غير صحيح');
        }
      };
      reader.readAsText(file);
      ev.target.value = '';
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
