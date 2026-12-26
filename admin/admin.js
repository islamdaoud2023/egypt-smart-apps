/* لوحة إدارة التطبيقات الثلاثة: البس ايه · عايز اسافر · ناكل ايه بكرا */
(function () {
  'use strict';

  const REPO = 'islamdaoud2023/egypt-smart-apps';
  const BRANCH = 'gh-pages';
  const TOKEN_KEY = 'egypt_apps_gh_pat';

  const APPS = {
    'albes-eh': {
      name: 'البس ايه',
      accent: '#3B1E3A',
      settingsFile: 'app-settings.json',
      extraFile: null,
      features: {
        occasions: 'المناسبات (شغل / خروجة / مناسبة / البيت)',
        weather: 'شريط الجو',
        realWeather: 'درجة الحرارة الفعلية من الإنترنت',
        saved: 'المحفوظات',
        wornMemory: 'ذاكرة لبس آخر ٣ أيام',
        demo: 'زر التجربة بهدوم جاهزة',
        hijab: 'الطرحة (للحريمي)',
        bigText: 'خيار تكبير الكلام',
        shop: 'اقتراحات كمّلي دولابك',
        history: 'سجل لبس آخر ٧ أيام'
      }
    },
    'ayez-asafer': {
      name: 'عايز اسافر',
      accent: '#0F2233',
      settingsFile: 'app-settings.json',
      extraFile: 'countries.json',
      features: {
        search: 'شريط البحث',
        filters: 'فلاتر نوع الفيزا',
        checklist: 'قايمة الورق التفاعلية',
        tickets: 'قسم الطيران والأسعار',
        share: 'مشاركة واتساب',
        big_text: 'زرار تكبير الكلام',
        resume_trip: 'بطاقة كمّل سفرتك'
      }
    },
    'nakol-eh-bokra': {
      name: 'ناكل ايه بكرا',
      accent: '#B5552E',
      settingsFile: 'app-settings.json',
      extraFile: 'recipes.json',
      features: {
        favorites: 'المفضلة',
        readAloud: 'القراءة الصوتية للخطوات',
        timers: 'المؤقتات داخل الخطوات',
        almost: 'أكلات ناقصها حاجة أو اتنين',
        keepAwake: 'منع قفل الشاشة أثناء الطبخ',
        mealFilter: 'فلتر نوع الوجبة',
        surprise: 'زر اختارلي',
        photos: 'عرض صور الأكلات'
      }
    }
  };

  let activeApp = 'albes-eh';
  const cache = {};
  let toastTimer = null;

  const panelRoot = document.getElementById('panel-root');
  const toastEl = document.getElementById('status-toast');
  const tokenInput = document.getElementById('gh-token');
  const saveTokenBtn = document.getElementById('save-token-btn');
  const clearTokenBtn = document.getElementById('clear-token-btn');
  const connStatus = document.getElementById('connection-status');

  function toArabicDigits(val) {
    return String(val).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  }

  function showToast(msg, kind = 'info') {
    toastEl.textContent = msg;
    toastEl.className = 'toast' + (kind === 'ok' ? ' ok' : kind === 'error' ? ' error' : '');
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3800);
  }

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }

  function refreshTokenUI() {
    const has = Boolean(getToken());
    connStatus.textContent = has
      ? 'جاهز للنشر المباشر لكل المستخدمين + المعاينة المحلية'
      : 'وضع المعاينة على هذا الجهاز';
    clearTokenBtn.hidden = !has;
  }

  saveTokenBtn.addEventListener('click', () => {
    const val = tokenInput.value.trim();
    if (!val) { showToast('اكتب مفتاح النشر الأول.', 'error'); return; }
    try { localStorage.setItem(TOKEN_KEY, val); } catch (e) {}
    tokenInput.value = '';
    refreshTokenUI();
    showToast('اتحفظ المفتاح في متصفحك بس.', 'ok');
  });

  clearTokenBtn.addEventListener('click', () => {
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
    refreshTokenUI();
    showToast('اتمسح المفتاح من المتصفح.', 'info');
  });

  function overrideKey(slug, file) {
    return `${slug}:admin_override:${file}`;
  }

  function getOverride(slug, file) {
    try {
      const raw = localStorage.getItem(overrideKey(slug, file));
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function setOverride(slug, file, data) {
    try { localStorage.setItem(overrideKey(slug, file), JSON.stringify(data)); } catch (e) {}
  }

  function clearOverride(slug, file) {
    try { localStorage.removeItem(overrideKey(slug, file)); } catch (e) {}
  }

  function repoPath(slug, file) {
    return file === 'versions.json' ? `${slug}/versions.json` : `${slug}/data/${file}`;
  }

  async function fetchJson(slug, file) {
    const ov = getOverride(slug, file);
    if (ov) return { data: ov, isOverride: true };
    const url = `../${repoPath(slug, file)}?t=${Date.now()}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`تعذر تحميل ${file}`);
    return { data: await res.json(), isOverride: false };
  }

  async function loadApp(slug) {
    if (!cache[slug]) {
      const meta = APPS[slug];
      const [ver, set, extra] = await Promise.all([
        fetchJson(slug, 'versions.json'),
        fetchJson(slug, meta.settingsFile),
        meta.extraFile ? fetchJson(slug, meta.extraFile) : Promise.resolve(null)
      ]);
      cache[slug] = { versions: ver, settings: set, extra };
    }
    return cache[slug];
  }

  function base64EncodeUtf8(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  async function publishToCloud(slug, file, dataObj) {
    const token = getToken();
    if (!token) {
      showToast('أضف مفتاح النشر فوق عشان تنشر لكل المستخدمين، أو استخدم زر المعاينة.', 'error');
      return;
    }
    const path = repoPath(slug, file);
    const apiUrl = `https://api.github.com/repos/${REPO}/contents/${path}`;
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    };
    const metaRes = await fetch(`${apiUrl}?ref=${BRANCH}`, { headers });
    let sha = undefined;
    if (metaRes.ok) {
      const metaJson = await metaRes.json();
      sha = metaJson.sha;
    } else if (metaRes.status !== 404) {
      throw new Error(`فشل قراءة الملف من السحابة (${metaRes.status})`);
    }
    const content = base64EncodeUtf8(JSON.stringify(dataObj, null, 1) + '\n');
    const body = {
      message: `Cloud update: ${path}`,
      content,
      branch: BRANCH
    };
    if (sha) body.sha = sha;
    const putRes = await fetch(apiUrl, { method: 'PUT', headers, body: JSON.stringify(body) });
    if (!putRes.ok) {
      const errTxt = await putRes.text().catch(() => '');
      throw new Error(`فشل النشر (${putRes.status}) ${errTxt.slice(0, 80)}`);
    }
    clearOverride(slug, file);
    showToast(`اتنشر ${file} بنجاح! هيوصل للمستخدمين خلال دقيقة.`, 'ok');
  }

  function downloadJson(slug, file, dataObj) {
    const blob = new Blob([JSON.stringify(dataObj, null, 1) + '\n'], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${slug}-${file}`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 200);
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'text') node.textContent = v;
      else if (k === 'class') node.className = v;
      else if (k === 'on') Object.entries(v).forEach(([ev, fn]) => node.addEventListener(ev, fn));
      else if (v !== null && v !== undefined && v !== false) node.setAttribute(k, v === true ? '' : String(v));
    });
    children.forEach(c => {
      if (typeof c === 'string') node.appendChild(document.createTextNode(c));
      else if (c) node.appendChild(c);
    });
    return node;
  }

  function actionBar(slug, file, getObj, afterChange) {
    return el('div', { class: 'btn-bar' }, [
      el('button', {
        class: 'btn btn-secondary',
        type: 'button',
        text: 'حفظ ومعاينة على هذا الجهاز',
        on: {
          click: () => {
            const obj = getObj();
            setOverride(slug, file, obj);
            afterChange(true);
            showToast(`اتحفظت معاينة ${file}. افتح التطبيق عشان تشوفها.`, 'ok');
          }
        }
      }),
      el('button', {
        class: 'btn btn-ok',
        type: 'button',
        text: 'نشر لكل المستخدمين',
        on: {
          click: async () => {
            try {
              await publishToCloud(slug, file, getObj());
              afterChange(false);
            } catch (err) {
              showToast(err.message || 'حصل خطأ أثناء النشر.', 'error');
            }
          }
        }
      }),
      el('button', {
        class: 'btn btn-secondary',
        type: 'button',
        text: 'تنزيل ملف JSON',
        on: { click: () => downloadJson(slug, file, getObj()) }
      }),
      el('button', {
        class: 'btn btn-secondary',
        type: 'button',
        text: 'إلغاء المعاينة المحلية',
        on: {
          click: async () => {
            clearOverride(slug, file);
            delete cache[slug];
            await render();
            showToast('رجعت للنسخة المنشورة الأصلية.', 'info');
          }
        }
      })
    ]);
  }

  function renderVersionsSection(slug, bundle) {
    const vData = bundle.versions.data;
    const input = el('input', { type: 'text', dir: 'ltr', value: vData.current || 'v1', 'aria-label': 'الإصدار النشط' });
    const list = (vData.versions || []).map(v => `${v.id} (${v.date || ''})`).join(' · ');
    const badge = bundle.versions.isOverride ? el('span', { class: 'badge-override', text: 'معاينة محلية' }) : null;
    return el('div', { class: 'section' }, [
      el('div', { class: 'section-head' }, [
        el('h2', { text: 'الإصدار النشط (للتبديل أو الرجوع الفوري)' }),
        badge
      ]),
      el('div', { class: 'field-grid' }, [
        el('div', { class: 'field' }, [
          el('label', { text: 'اسم مجلد الإصدار الحالي' }),
          input
        ]),
        el('div', { class: 'field' }, [
          el('label', { text: 'الإصدارات المسجلة' }),
          el('div', { class: 'hint', text: list || 'v1' })
        ])
      ]),
      actionBar(slug, 'versions.json', () => {
        vData.current = input.value.trim() || 'v1';
        return vData;
      }, isOv => { bundle.versions.isOverride = isOv; })
    ]);
  }

  function renderSettingsSection(slug, bundle) {
    const meta = APPS[slug];
    const s = bundle.settings.data;
    if (!s.features) s.features = {};

    const switchNodes = Object.entries(meta.features).map(([key, label]) => {
      const checked = s.features[key] !== false;
      const cb = el('input', { type: 'checkbox', checked });
      cb.checked = checked;
      cb.addEventListener('change', () => { s.features[key] = cb.checked; });
      return el('label', { class: 'switch-row' }, [
        el('span', { text: label }),
        cb
      ]);
    });

    const extras = [];
    if (slug === 'albes-eh') {
      const bannerInput = el('textarea', { placeholder: 'سيبه فاضي لو مفيش تنبيه' });
      bannerInput.value = s.banner || '';
      bannerInput.addEventListener('input', () => { s.banner = bannerInput.value; });

      const occInput = el('input', { type: 'text', value: (s.occasions || []).join('، ') });
      occInput.addEventListener('input', () => {
        s.occasions = occInput.value.split(/[،,]/).map(x => x.trim()).filter(Boolean);
      });

      const storesInput = el('textarea', { dir: 'ltr', placeholder: 'Store Name | https://...' });
      storesInput.value = (s.stores || []).map(st => `${st.name} | ${st.url}`).join('\n');
      storesInput.addEventListener('input', () => {
        s.stores = storesInput.value.split('\n')
          .map(line => line.split('|').map(p => p.trim()))
          .filter(parts => parts.length === 2 && parts[0] && parts[1])
          .map(([name, url]) => ({ name, url }));
      });

      extras.push(
        el('div', { class: 'field' }, [el('label', { text: 'رسالة التنبيه فوق الشاشة' }), bannerInput]),
        el('div', { class: 'field' }, [el('label', { text: 'المناسبات (مفصولة بفاصلة)' }), occInput]),
        el('div', { class: 'field' }, [el('label', { text: 'متاجر اقتراحات الشراء (كل سطر: الاسم | رابط البحث)' }), storesInput])
      );
    } else {
      if (!s.notice) s.notice = { show: false, text: '' };
      const showCb = el('input', { type: 'checkbox' });
      showCb.checked = Boolean(s.notice.show);
      showCb.addEventListener('change', () => { s.notice.show = showCb.checked; });
      const noticeText = el('textarea', { placeholder: 'اكتب نص التنبيه اللي هيظهر للمستخدمين' });
      noticeText.value = s.notice.text || '';
      noticeText.addEventListener('input', () => { s.notice.text = noticeText.value; });
      extras.push(
        el('label', { class: 'switch-row' }, [el('span', { text: 'إظهار شريط التنبيه للمستخدمين' }), showCb]),
        el('div', { class: 'field' }, [el('label', { text: 'نص التنبيه' }), noticeText])
      );
    }

    const openLink = el('a', { class: 'btn btn-secondary', href: `../${slug}/`, target: '_blank', text: `افتح ${meta.name} للمعاينة` });
    const badge = bundle.settings.isOverride ? el('span', { class: 'badge-override', text: 'معاينة محلية' }) : null;

    return el('div', { class: 'section' }, [
      el('div', { class: 'section-head' }, [
        el('h2', { text: `مفاتيح مميزات ${meta.name}` }),
        el('div', { class: 'item-inline' }, [badge, openLink])
      ]),
      el('div', { class: 'switches' }, switchNodes),
      ...extras,
      actionBar(slug, meta.settingsFile, () => {
        if (typeof s.config_version === 'number') s.config_version += 1;
        else if (typeof s.configVersion === 'number') s.configVersion += 1;
        else s.version = String((parseInt(s.version || '1', 10) || 1) + 1);
        return s;
      }, isOv => { bundle.settings.isOverride = isOv; })
    ]);
  }

  function renderTravelExtra(bundle) {
    const cData = bundle.extra.data;
    const listWrap = el('div', { class: 'list-grid' });
    (cData.countries || []).forEach(country => {
      const onCb = el('input', { type: 'checkbox' });
      onCb.checked = country.on !== false;
      onCb.addEventListener('change', () => { country.on = onCb.checked; });

      const costInput = el('input', { type: 'text', value: (country.glance && country.glance.cost) || '', placeholder: 'تكلفة الفيزا' });
      costInput.addEventListener('input', () => {
        if (!country.glance) country.glance = {};
        country.glance.cost = costInput.value;
      });
      const timeInput = el('input', { type: 'text', value: (country.glance && country.glance.time) || '', placeholder: 'مدة الإجراءات' });
      timeInput.addEventListener('input', () => {
        if (!country.glance) country.glance = {};
        country.glance.time = timeInput.value;
      });

      listWrap.appendChild(el('div', { class: 'item-row' }, [
        el('div', { class: 'item-top' }, [
          el('strong', { text: `${country.name} (${country.id.toUpperCase()})` }),
          el('label', { class: 'switch-row', style: 'min-height:44px;padding:4px 10px;' }, [
            el('span', { text: 'ظاهرة' }),
            onCb
          ])
        ]),
        el('div', { class: 'field-grid' }, [
          el('div', { class: 'field' }, [el('label', { text: 'ملخص التكلفة' }), costInput]),
          el('div', { class: 'field' }, [el('label', { text: 'ملخص المدة' }), timeInput])
        ])
      ]));
    });

    const badge = bundle.extra.isOverride ? el('span', { class: 'badge-override', text: 'معاينة محلية' }) : null;
    return el('div', { class: 'section' }, [
      el('div', { class: 'section-head' }, [
        el('h2', { text: `الدول (${toArabicDigits((cData.countries || []).length)})` }),
        badge
      ]),
      el('p', { class: 'hint', text: 'تقدر تخفي أي دولة مؤقتًا من غير ما تحذفها، أو تحدّث ملخص التكلفة والمدة.' }),
      listWrap,
      actionBar('ayez-asafer', 'countries.json', () => {
        cData.updated = new Date().toISOString().slice(0, 10);
        return cData;
      }, isOv => { bundle.extra.isOverride = isOv; })
    ]);
  }

  function renderFoodExtra(bundle) {
    const rData = bundle.extra.data;
    const dateInput = el('input', { type: 'text', value: rData.pricesDate || '' });
    dateInput.addEventListener('input', () => { rData.pricesDate = dateInput.value; });
    const noteInput = el('textarea');
    noteInput.value = rData.fastNote || '';
    noteInput.addEventListener('input', () => { rData.fastNote = noteInput.value; });

    const searchInput = el('input', { type: 'text', placeholder: 'ابحث عن أكلة لتعديل تكلفتها أو وقتها...' });
    const listWrap = el('div', { class: 'list-grid' });

    function drawDishes(q) {
      listWrap.innerHTML = '';
      const term = (q || '').trim();
      const rows = (rData.recipes || [])
        .filter(r => !term || (r.name || '').includes(term) || (r.id || '').includes(term))
        .slice(0, 15);
      rows.forEach(r => {
        const nameIn = el('input', { type: 'text', value: r.name || '' });
        nameIn.addEventListener('input', () => { r.name = nameIn.value; });
        const costIn = el('input', { type: 'number', min: '0', value: r.cost ?? '' });
        costIn.addEventListener('input', () => { r.cost = costIn.value === '' ? null : Number(costIn.value); });
        const timeIn = el('input', { type: 'number', min: '1', value: r.time ?? '' });
        timeIn.addEventListener('input', () => { r.time = Number(timeIn.value) || r.time; });
        const fastCb = el('input', { type: 'checkbox' });
        fastCb.checked = Boolean(r.fast);
        fastCb.addEventListener('change', () => { r.fast = fastCb.checked; });

        listWrap.appendChild(el('div', { class: 'item-row' }, [
          el('div', { class: 'field-grid' }, [
            el('div', { class: 'field' }, [el('label', { text: 'اسم الأكلة' }), nameIn]),
            el('div', { class: 'field' }, [el('label', { text: 'التكلفة (جنيه)' }), costIn]),
            el('div', { class: 'field' }, [el('label', { text: 'الوقت (دقيقة)' }), timeIn]),
            el('label', { class: 'switch-row' }, [el('span', { text: 'سريعة ورخيصة' }), fastCb])
          ])
        ]));
      });
      if (!rows.length) listWrap.appendChild(el('p', { class: 'hint', text: 'مفيش أكلات مطابقة للبحث.' }));
    }

    searchInput.addEventListener('input', () => drawDishes(searchInput.value));
    drawDishes('');

    const badge = bundle.extra.isOverride ? el('span', { class: 'badge-override', text: 'معاينة محلية' }) : null;
    return el('div', { class: 'section' }, [
      el('div', { class: 'section-head' }, [
        el('h2', { text: `الأكلات والأسعار (${toArabicDigits((rData.recipes || []).length)})` }),
        badge
      ]),
      el('div', { class: 'field-grid' }, [
        el('div', { class: 'field' }, [el('label', { text: 'شهر الأسعار' }), dateInput]),
        el('div', { class: 'field' }, [el('label', { text: 'ملاحظة الأكلات السريعة والرخيصة' }), noteInput])
      ]),
      el('div', { class: 'field' }, [
        el('label', { text: 'بحث سريع لتعديل أكلة (أول ١٥ نتيجة)' }),
        searchInput
      ]),
      listWrap,
      actionBar('nakol-eh-bokra', 'recipes.json', () => {
        rData.version = (Number(rData.version) || 1) + 1;
        rData.updated = new Date().toISOString().slice(0, 10);
        return rData;
      }, isOv => { bundle.extra.isOverride = isOv; })
    ]);
  }

  async function render() {
    panelRoot.innerHTML = '<p class="loading">جاري تحميل إعدادات التطبيق...</p>';
    try {
      const bundle = await loadApp(activeApp);
      panelRoot.innerHTML = '';
      panelRoot.appendChild(renderSettingsSection(activeApp, bundle));
      panelRoot.appendChild(renderVersionsSection(activeApp, bundle));
      if (activeApp === 'ayez-asafer' && bundle.extra) panelRoot.appendChild(renderTravelExtra(bundle));
      if (activeApp === 'nakol-eh-bokra' && bundle.extra) panelRoot.appendChild(renderFoodExtra(bundle));
    } catch (err) {
      panelRoot.innerHTML = '';
      panelRoot.appendChild(el('div', { class: 'section' }, [
        el('p', { text: `تعذر تحميل البيانات: ${err.message}` })
      ]));
    }
  }

  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      activeApp = btn.dataset.app;
      document.querySelectorAll('.tab').forEach(b => {
        const on = b === btn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      render();
    });
  });

  refreshTokenUI();
  render();
})();
