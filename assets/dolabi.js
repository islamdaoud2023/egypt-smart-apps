/* =====================================================================
   assets/dolabi.js — دولابي: تنسيق الملابس بالصور ببساطة
   ===================================================================== */
(function () {
  'use strict';
  const C = window.EgyptCloud;
  const I = window.EgyptIcons;

  const COLORS = [
    { id: 'white', nameAr: 'أبيض', hex: '#F7F5F0' },
    { id: 'black', nameAr: 'أسود', hex: '#232326' },
    { id: 'navy', nameAr: 'كحلي', hex: '#1F334D' },
    { id: 'beige', nameAr: 'بيج', hex: '#DEC9AA' },
    { id: 'gray', nameAr: 'رمادي', hex: '#8E9299' },
    { id: 'olive', nameAr: 'زيتي', hex: '#59664C' },
    { id: 'camel', nameAr: 'جملي', hex: '#B57B4C' },
    { id: 'sky', nameAr: 'سماوي', hex: '#7DA8C9' },
    { id: 'burgundy', nameAr: 'نبيتي', hex: '#6E2633' },
    { id: 'brown', nameAr: 'بني', hex: '#664633' },
    { id: 'dusty_pink', nameAr: 'وردي هادي', hex: '#CFA2A6' },
    { id: 'mustard', nameAr: 'مستردة', hex: '#C6952B' }
  ];

  const GARMENTS = [
    { id: 'top', nameAr: 'قميص / تيشيرت' },
    { id: 'pants', nameAr: 'بنطلون' },
    { id: 'jacket', nameAr: 'جاكيت / بلوفر' },
    { id: 'shoes', nameAr: 'حذاء' }
  ];

  const OCCASIONS = [
    { id: 'all', nameAr: 'كل الأوقات' },
    { id: 'work', nameAr: 'للشغل' },
    { id: 'outing', nameAr: 'للخروج والمناسبات' }
  ];

  const SAMPLE_ITEMS = [
    { id: 'sample_navy_shirt', labelAr: 'قميص كحلي', type: 'top', colorId: 'navy' },
    { id: 'sample_beige_pants', labelAr: 'بنطلون بيج', type: 'pants', colorId: 'beige' },
    { id: 'sample_olive_jacket', labelAr: 'جاكيت زيتي', type: 'jacket', colorId: 'olive' },
    { id: 'sample_camel_shoes', labelAr: 'حذاء جملي', type: 'shoes', colorId: 'camel' }
  ];

  // Hand-crafted Egyptian styling harmony palette per base color
  const HARMONY = {
    white: ['navy', 'beige', 'olive', 'black', 'camel', 'sky'],
    black: ['white', 'gray', 'beige', 'camel', 'burgundy', 'olive'],
    navy: ['beige', 'white', 'gray', 'camel', 'sky', 'dusty_pink'],
    beige: ['navy', 'white', 'olive', 'brown', 'camel', 'burgundy'],
    gray: ['black', 'white', 'navy', 'burgundy', 'sky', 'dusty_pink'],
    olive: ['beige', 'white', 'black', 'camel', 'brown', 'mustard'],
    camel: ['white', 'navy', 'black', 'beige', 'brown', 'olive'],
    sky: ['navy', 'beige', 'white', 'gray', 'camel', 'brown'],
    burgundy: ['beige', 'black', 'gray', 'white', 'navy', 'camel'],
    brown: ['beige', 'white', 'sky', 'olive', 'camel', 'mustard'],
    dusty_pink: ['white', 'gray', 'navy', 'beige', 'black', 'camel'],
    mustard: ['navy', 'black', 'white', 'olive', 'brown', 'beige']
  };

  function colorById(id) {
    return COLORS.find((c) => c.id === id) || COLORS[2];
  }

  function garmentLabel(id) {
    const g = GARMENTS.find((x) => x.id === id);
    return g ? g.nameAr : 'قطعة';
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h *= 60;
    }
    return { h, s, l };
  }

  function classifyColor(r, g, b) {
    const { h, s, l } = rgbToHsl(r, g, b);
    if (l >= 0.84 && s < 0.22) return 'white';
    if (l <= 0.19) return 'black';
    if (s <= 0.15) return l > 0.58 ? 'beige' : 'gray';
    if (h >= 200 && h <= 248) return l < 0.34 ? 'navy' : 'sky';
    if (h >= 62 && h <= 145) return 'olive';
    if (h >= 34 && h <= 58) return s > 0.42 && l > 0.38 ? 'mustard' : (l > 0.64 ? 'beige' : 'camel');
    if (h >= 15 && h < 34) return l > 0.68 ? 'beige' : (l > 0.42 ? 'camel' : 'brown');
    if (h >= 325 || h < 15) {
      if (l > 0.62) return 'dusty_pink';
      return 'burgundy';
    }
    return l > 0.65 ? 'beige' : 'navy';
  }

  async function processPhotoFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('الصورة غير صالحة'));
        img.onload = () => {
          const maxSide = 340;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const w = Math.max(40, Math.round(img.width * scale));
          const h = Math.max(40, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          // Sample center 42% region to ignore background walls
          const sx = Math.floor(w * 0.29);
          const sy = Math.floor(h * 0.29);
          const sw = Math.max(12, Math.floor(w * 0.42));
          const sh = Math.max(12, Math.floor(h * 0.42));
          const data = ctx.getImageData(sx, sy, sw, sh).data;
          let rSum = 0, gSum = 0, bSum = 0, count = 0;
          for (let i = 0; i < data.length; i += 16) {
            rSum += data[i];
            gSum += data[i + 1];
            bSum += data[i + 2];
            count++;
          }
          const avgR = Math.round(rSum / Math.max(1, count));
          const avgG = Math.round(gSum / Math.max(1, count));
          const avgB = Math.round(bSum / Math.max(1, count));
          const detectedColorId = classifyColor(avgR, avgG, avgB);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
          resolve({ dataUrl, colorId: detectedColorId, avgRgb: `rgb(${avgR},${avgG},${avgB})` });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function buildOutfits(baseType, baseColorId, occasionId) {
    const base = colorById(baseColorId);
    const pool = (HARMONY[baseColorId] || ['white', 'beige', 'navy', 'camel']).map(colorById);
    const c1 = pool[0];
    const c2 = pool[1];
    const c3 = pool[2];
    const c4 = pool[3];
    const c5 = pool[4] || colorById('brown');

    const occTitles = {
      all: ['طقم هادي ومريح لكل يوم', 'طقم شيك وبسيط للخروج', 'طقم عصري بألوان متناسقة'],
      work: ['طقم مرتب ومناسب للشغل', 'إطلالة رسمية هادية', 'طقم أنيق للاجتماعات والمكتب'],
      outing: ['طقم أنيق للخروج بالليل', 'طقم مريح ومميز للمناسبات', 'إطلالة راقية وبسيطة']
    };

    const titles = occTitles[occasionId] || occTitles.all;

    function makePieces(topCol, pantsCol, shoesCol) {
      if (baseType === 'top') return [
        { role: 'top', label: `${garmentLabel('top')} ${base.nameAr} (قطعتك)`, hex: base.hex },
        { role: 'pants', label: `بنطلون ${pantsCol.nameAr}`, hex: pantsCol.hex },
        { role: 'shoes', label: `حذاء ${shoesCol.nameAr}`, hex: shoesCol.hex }
      ];
      if (baseType === 'pants') return [
        { role: 'top', label: `قميص ${topCol.nameAr}`, hex: topCol.hex },
        { role: 'pants', label: `بنطلون ${base.nameAr} (قطعتك)`, hex: base.hex },
        { role: 'shoes', label: `حذاء ${shoesCol.nameAr}`, hex: shoesCol.hex }
      ];
      if (baseType === 'jacket') return [
        { role: 'jacket', label: `جاكيت ${base.nameAr} (قطعتك)`, hex: base.hex },
        { role: 'top', label: `تيشيرت / قميص ${topCol.nameAr}`, hex: topCol.hex },
        { role: 'pants', label: `بنطلون ${pantsCol.nameAr}`, hex: pantsCol.hex }
      ];
      return [
        { role: 'top', label: `قميص ${topCol.nameAr}`, hex: topCol.hex },
        { role: 'pants', label: `بنطلون ${pantsCol.nameAr}`, hex: pantsCol.hex },
        { role: 'shoes', label: `حذاء ${base.nameAr} (قطعتك)`, hex: base.hex }
      ];
    }

    const workPick1 = occasionId === 'work' ? colorById('white') : c1;
    const shoe1 = baseColorId === 'black' ? colorById('black') : (baseColorId === 'navy' ? colorById('camel') : c3);

    return [
      {
        title: titles[0],
        pieces: makePieces(workPick1, c1, shoe1),
        reason: `اللون ${base.nameAr} مع ${c1.nameAr} بيدي توازن هادي ومريح للعين ومناسب لأغلب الخروجات اليومية في مصر.`
      },
      {
        title: titles[1],
        pieces: makePieces(c2, c3, c4),
        reason: `تنسيق كلاسيكي بسيط بيجمع بين ${c2.nameAr} و${c3.nameAr} عشان يبرز جمال قطعتك ${base.nameAr} من غير تكلف.`
      },
      {
        title: titles[2],
        pieces: makePieces(c4, c2, c5),
        reason: `اختيار دافي ومميز بدرجة ${c4.nameAr} مع لمسة ${c5.nameAr} لو حابب تجدد في طلتك بأناقة.`
      }
    ];
  }

  function computeShoppingScore(baseType, baseColorId, wardrobe) {
    if (!wardrobe.length) {
      return {
        matched: [],
        headline: 'صوّر أو احفظ قطعتين في دولابك عشان نقولك القطعة الجديدة هتليق على كام حاجة عندك.'
      };
    }
    const compat = new Set(HARMONY[baseColorId] || []);
    compat.add(baseColorId);
    const matched = wardrobe.filter((item) => item.type !== baseType && compat.has(item.colorId));
    if (matched.length === 0) {
      return {
        matched: [],
        headline: `القطعة ${colorById(baseColorId).nameAr} لونها جديد على دولابك — هتحتاج بنطلون أو قميص محايد (أبيض أو بيج).`
      };
    }
    return {
      matched,
      headline: `اختيار موفق! القطعة دي هتليق مع ${matched.length} قطعة محفوظة في دولابك فورًا.`
    };
  }

  const state = {
    store: null,
    source: 'cloud_cdn',
    garmentType: 'top',
    colorId: 'navy',
    occasion: 'all',
    photoDataUrl: null,
    photoAutoDetected: false,
    wardrobe: [],
    tab: 'match' // match | wardrobe
  };

  async function init() {
    C.applyApkMode();
    C.renderStudioBar('dolabi');

    const root = document.getElementById('app-root');
    root.innerHTML = `<div class="card" style="text-align:center;padding:38px 20px;">جاري تجهيز دولابك...</div>`;

    try {
      const res = await C.loadCloudStore();
      state.store = res.store;
      state.source = res.source;
      state.wardrobe = await C.getWardrobeItems();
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

  function render() {
    const cfg = (state.store && state.store.appConfigs && state.store.appConfigs.dolabi) || {};
    const f = cfg.features || {};
    const syncInfo = C.renderSyncPillLabel(state.source);
    const activeColor = colorById(state.colorId);
    const outfits = buildOutfits(state.garmentType, state.colorId, state.occasion);
    const shopInfo = computeShoppingScore(state.garmentType, state.colorId, state.wardrobe);

    const root = document.getElementById('app-root');
    root.innerHTML = `
      <header class="app-header">
        <div class="app-identity">
          <div class="app-icon-badge">${I.ui.hanger}</div>
          <div>
            <h1>${C.escapeHtml(cfg.titleAr || 'دولابي')}</h1>
            <div class="app-subtitle-small">${C.escapeHtml(cfg.subtitleAr || 'تنسيق الملابس بالصور ببساطة')}</div>
          </div>
        </div>
        <button type="button" class="sync-status" id="btn-sync" title="تحديث من السحابة">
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
          <img src="${C.BASE_PREFIX}/assets/images/dolabi-hero.png" alt="ملابس متناسقة بألوان هادئة">
          <div class="hero-overlay-copy">
            <h1>أشيك طقم من غير حيرة</h1>
            <p>صوّر القطعة وشوف ٣ أطقم جاهزة ومناسبة لذوقك والجو.</p>
          </div>
        </div>
        <div class="hero-body">
          <div class="btn-row">
            <button type="button" class="btn btn-primary" id="btn-camera">
              ${I.ui.camera}
              <span>صوّر قطعة لبس</span>
            </button>
            <button type="button" class="btn btn-secondary" id="btn-gallery">
              ${I.ui.image}
              <span>اختر من الصور</span>
            </button>
          </div>
          <input type="file" accept="image/*" capture="environment" id="input-camera" class="hidden">
          <input type="file" accept="image/*" id="input-gallery" class="hidden">
          ${f.weatherTip !== false && cfg.weatherTipAr ? `
            <p class="text-sm text-muted mt-2" style="background:var(--accent-soft);padding:10px 14px;border-radius:14px;">
              <strong>نصيحة الجو:</strong> ${C.escapeHtml(cfg.weatherTipAr)}
            </p>
          ` : ''}
        </div>
      </div>

      <div class="chip-row mb-2">
        <button type="button" class="chip ${state.tab === 'match' ? 'active' : ''}" data-tab="match">تنسيق فوري</button>
        <button type="button" class="chip ${state.tab === 'wardrobe' ? 'active' : ''}" data-tab="wardrobe">دولابي المحفوظ (${state.wardrobe.length})</button>
      </div>

      ${state.tab === 'match' ? `
        <section class="card">
          <div class="photo-preview-wrap">
            ${state.photoDataUrl
              ? `<img src="${state.photoDataUrl}" alt="القطعة المختارة" class="photo-preview-img">`
              : `<div class="photo-preview-img" style="display:grid;place-items:center;padding:12px;">${I.garmentSvg(state.garmentType, activeColor.hex)}</div>`
            }
            <div style="flex:1;min-width:190px;">
              <h3>القطعة اللي بننسق عليها دلوقتي</h3>
              <div class="detected-badge">
                <span class="color-swatch-dot" style="background:${activeColor.hex};"></span>
                <span>${garmentLabel(state.garmentType)} — ${activeColor.nameAr}</span>
              </div>
              <p class="text-sm text-muted mt-1">
                ${state.photoAutoDetected ? 'اتعرّفنا على اللون تلقائيًا من صورتك، وتقدر تعدّله بلمسة لو حابب.' : 'تقدر تصوّر أي قطعة أو تعدّل نوعها ولونها من تحت في ثواني.'}
              </p>
            </div>
          </div>

          <div class="mt-3">
            <div class="field-label">نوع القطعة</div>
            <div class="chip-row">
              ${GARMENTS.map((g) => `
                <button type="button" class="chip ${state.garmentType === g.id ? 'active' : ''}" data-garment="${g.id}">${g.nameAr}</button>
              `).join('')}
            </div>
          </div>

          <div class="mt-2">
            <div class="field-label">لون القطعة (اضغط لتغيير اللون)</div>
            <div class="chip-scroll">
              ${COLORS.map((c) => `
                <button type="button" class="chip ${state.colorId === c.id ? 'active' : ''}" data-color="${c.id}">
                  <span class="color-swatch-dot" style="background:${c.hex};"></span>
                  <span>${c.nameAr}</span>
                </button>
              `).join('')}
            </div>
          </div>

          ${f.occasionFilter !== false ? `
            <div class="mt-2">
              <div class="field-label">المناسبة</div>
              <div class="chip-row">
                ${OCCASIONS.map((o) => `
                  <button type="button" class="chip ${state.occasion === o.id ? 'active' : ''}" data-occasion="${o.id}">${o.nameAr}</button>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <div class="mt-3 btn-row">
            <button type="button" class="btn btn-soft btn-sm" id="btn-save-item">
              ${I.ui.bookmark}
              <span>احفظ القطعة في دولابي</span>
            </button>
            ${f.voiceGuide !== false ? `
              <button type="button" class="btn btn-secondary btn-sm" id="btn-speak-best">
                ${I.ui.volume}
                <span>اسمع أنسب نصيحة</span>
              </button>
            ` : ''}
          </div>
        </section>

        ${f.samplePresets !== false ? `
          <section class="section">
            <div class="section-header">
              <h2 class="section-title">أو جرّب سريعًا بقطع جاهزة</h2>
            </div>
            <div class="sample-grid">
              ${SAMPLE_ITEMS.map((s) => `
                <button type="button" class="sample-btn" data-sample="${s.id}">
                  <span class="color-swatch-dot" style="background:${colorById(s.colorId).hex};width:24px;height:24px;"></span>
                  <span>${s.labelAr}</span>
                </button>
              `).join('')}
            </div>
          </section>
        ` : ''}

        ${f.shoppingHelper !== false ? `
          <section class="section card">
            <h3>بتشتري القطعة دي؟ شوف هتليق على دولابك</h3>
            <p class="text-sm text-muted mt-1">${C.escapeHtml(shopInfo.headline)}</p>
            ${shopInfo.matched.length ? `
              <div class="chip-row mt-2">
                ${shopInfo.matched.slice(0, 5).map((m) => `
                  <span class="detected-badge" style="margin-top:0;">
                    <span class="color-swatch-dot" style="background:${colorById(m.colorId).hex};"></span>
                    <span>${C.escapeHtml(m.labelAr)}</span>
                  </span>
                `).join('')}
              </div>
            ` : ''}
          </section>
        ` : ''}

        <section class="section">
          <div class="section-header">
            <h2 class="section-title">البس دول مع بعض (٣ اقتراحات جاهزة)</h2>
          </div>
          <div class="outfit-grid">
            ${outfits.map((o, idx) => `
              <article class="outfit-card">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
                  <h3>${idx + 1}. ${C.escapeHtml(o.title)}</h3>
                  ${f.voiceGuide !== false ? `
                    <button type="button" class="btn btn-secondary btn-sm" data-speak-outfit="${idx}" aria-label="قراءة الاقتراح صوتيًا">${I.ui.volume}</button>
                  ` : ''}
                </div>
                <div class="outfit-visual-row">
                  ${o.pieces.map((p) => `
                    <div class="garment-piece">
                      ${I.garmentSvg(p.role, p.hex)}
                      <span class="garment-piece-label">${C.escapeHtml(p.label)}</span>
                    </div>
                  `).join('')}
                </div>
                <p class="text-sm text-muted">${C.escapeHtml(o.reason)}</p>
              </article>
            `).join('')}
          </div>
        </section>
      ` : `
        <section class="section">
          <div class="section-header">
            <h2 class="section-title">القطع المحفوظة على موبايلك</h2>
            <span class="section-note">تُحفظ بأمان على جهازك بدون حساب</span>
          </div>
          ${state.wardrobe.length ? `
            <div class="wardrobe-grid">
              ${state.wardrobe.map((item) => `
                <div class="wardrobe-item-card">
                  ${item.photoDataUrl
                    ? `<img src="${item.photoDataUrl}" alt="${C.escapeHtml(item.labelAr)}">`
                    : `<div class="wardrobe-svg-box">${I.garmentSvg(item.type, colorById(item.colorId).hex)}</div>`
                  }
                  <div class="wardrobe-item-meta">
                    <strong>${C.escapeHtml(item.labelAr)}</strong>
                    <div style="display:flex;gap:6px;margin-top:4px;">
                      <button type="button" class="btn btn-soft btn-sm" style="flex:1;min-height:38px;padding:4px 8px;" data-use-item="${item.id}">نسّق عليه</button>
                      <button type="button" class="btn btn-danger btn-sm" style="min-height:38px;padding:4px 10px;" data-del-item="${item.id}" aria-label="حذف">${I.ui.trash}</button>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div class="empty-state">
              <p>دولابك لسه فاضي — صوّر أول قطعة لبس واضغط "احفظ القطعة في دولابي".</p>
              <button type="button" class="btn btn-primary mt-2" data-tab="match">صوّر أول قطعة</button>
            </div>
          `}
        </section>
      `}

      <section class="section" id="dynamic-modules-mount"></section>

      <footer class="subtle-footer web-only">
        دولابي • جزء من منصة تطبيقاتي المصرية السحابية — <a href="${C.BASE_PREFIX}/" style="text-decoration:underline;">العودة للمنصة</a>
      </footer>
    `;

    C.renderDynamicModules(document.getElementById('dynamic-modules-mount'), state.store, 'dolabi');
    bindEvents(outfits);
  }

  function bindEvents(outfits) {
    const btnSync = document.getElementById('btn-sync');
    if (btnSync) btnSync.addEventListener('click', async () => {
      C.showToast('جاري تحديث البيانات...');
      try {
        const res = await C.loadCloudStore({ preferNetwork: true });
        state.store = res.store;
        state.source = res.source;
        render();
        C.showToast('تم تحديث التطبيق بنجاح');
      } catch (err) {
        C.showToast(err.message);
      }
    });

    const inputCam = document.getElementById('input-camera');
    const inputGal = document.getElementById('input-gallery');
    const btnCam = document.getElementById('btn-camera');
    const btnGal = document.getElementById('btn-gallery');

    if (btnCam && inputCam) btnCam.addEventListener('click', () => inputCam.click());
    if (btnGal && inputGal) btnGal.addEventListener('click', () => inputGal.click());

    async function handleFile(ev) {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      try {
        C.showToast('جاري تحليل لون القطعة...');
        const result = await processPhotoFile(file);
        state.photoDataUrl = result.dataUrl;
        state.colorId = result.colorId;
        state.photoAutoDetected = true;
        state.tab = 'match';
        render();
        C.showToast(`اتعرفنا على اللون: ${colorById(result.colorId).nameAr}`);
      } catch (err) {
        C.showToast(err.message);
      } finally {
        ev.target.value = '';
      }
    }

    if (inputCam) inputCam.addEventListener('change', handleFile);
    if (inputGal) inputGal.addEventListener('change', handleFile);

    document.querySelectorAll('[data-tab]').forEach((el) => {
      el.addEventListener('click', () => {
        state.tab = el.dataset.tab;
        render();
      });
    });

    document.querySelectorAll('[data-garment]').forEach((el) => {
      el.addEventListener('click', () => {
        state.garmentType = el.dataset.garment;
        render();
      });
    });

    document.querySelectorAll('[data-color]').forEach((el) => {
      el.addEventListener('click', () => {
        state.colorId = el.dataset.color;
        state.photoAutoDetected = false;
        render();
      });
    });

    document.querySelectorAll('[data-occasion]').forEach((el) => {
      el.addEventListener('click', () => {
        state.occasion = el.dataset.occasion;
        render();
      });
    });

    document.querySelectorAll('[data-sample]').forEach((el) => {
      el.addEventListener('click', () => {
        const s = SAMPLE_ITEMS.find((x) => x.id === el.dataset.sample);
        if (!s) return;
        state.garmentType = s.type;
        state.colorId = s.colorId;
        state.photoDataUrl = null;
        state.photoAutoDetected = false;
        render();
        C.showToast(`تم اختيار: ${s.labelAr}`);
      });
    });

    const btnSave = document.getElementById('btn-save-item');
    if (btnSave) btnSave.addEventListener('click', async () => {
      const col = colorById(state.colorId);
      const item = {
        id: 'item_' + Date.now(),
        type: state.garmentType,
        colorId: state.colorId,
        labelAr: `${garmentLabel(state.garmentType)} ${col.nameAr}`,
        photoDataUrl: state.photoDataUrl || null,
        createdAt: Date.now()
      };
      try {
        await C.saveWardrobeItem(item);
        state.wardrobe = await C.getWardrobeItems();
        C.showToast('تم حفظ القطعة في دولابك بنجاح');
        render();
      } catch (err) {
        C.showToast('تعذر الحفظ على الجهاز');
      }
    });

    const btnSpeakBest = document.getElementById('btn-speak-best');
    if (btnSpeakBest) btnSpeakBest.addEventListener('click', () => {
      const o = outfits[0];
      if (!o) return;
      const msg = `${o.title}. ${o.pieces.map((p) => p.label).join('، مع ')}. ${o.reason}`;
      C.speakArabic(msg);
    });

    document.querySelectorAll('[data-speak-outfit]').forEach((el) => {
      el.addEventListener('click', () => {
        const o = outfits[Number(el.dataset.speakOutfit)];
        if (!o) return;
        C.speakArabic(`${o.title}. ${o.pieces.map((p) => p.label).join('، مع ')}. ${o.reason}`);
      });
    });

    document.querySelectorAll('[data-use-item]').forEach((el) => {
      el.addEventListener('click', () => {
        const item = state.wardrobe.find((x) => x.id === el.dataset.useItem);
        if (!item) return;
        state.garmentType = item.type;
        state.colorId = item.colorId;
        state.photoDataUrl = item.photoDataUrl || null;
        state.photoAutoDetected = false;
        state.tab = 'match';
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    document.querySelectorAll('[data-del-item]').forEach((el) => {
      el.addEventListener('click', async () => {
        await C.deleteWardrobeItem(el.dataset.delItem);
        state.wardrobe = await C.getWardrobeItems();
        C.showToast('تم حذف القطعة من دولابك');
        render();
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
