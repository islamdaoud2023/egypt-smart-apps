/* =====================================================================
   assets/matbakhy.js — مطبخي: أطبخ إيه من اللي في البيت؟
   ===================================================================== */
(function () {
  'use strict';
  const C = window.EgyptCloud;
  const I = window.EgyptIcons;

  const state = {
    store: null,
    source: 'cloud_cdn',
    selectedIds: new Set(C.readJson(C.KEYS.SELECTED_ING, [])),
    favorites: new Set(C.readJson(C.KEYS.FAV_RECIPES, [])),
    view: 'picker', // picker | detail | cook | favorites
    activeRecipeId: null,
    cookStep: 0,
    timerRemaining: 0,
    timerRunning: false,
    timerInterval: null,
    isListening: false
  };

  function persistSelected() {
    C.writeJson(C.KEYS.SELECTED_ING, Array.from(state.selectedIds));
  }

  function persistFavorites() {
    C.writeJson(C.KEYS.FAV_RECIPES, Array.from(state.favorites));
  }

  function stopTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
    state.timerRunning = false;
  }

  function playGentleChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.22);
        gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.22 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.22 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.22);
        osc.stop(ctx.currentTime + i * 0.22 + 0.6);
      });
    } catch (_) {}
  }

  function formatTimer(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  async function init() {
    C.applyApkMode();
    C.renderStudioBar('matbakhy');

    const root = document.getElementById('app-root');
    root.innerHTML = `<div class="card" style="text-align:center;padding:38px 20px;">جاري تجهيز مطبخك...</div>`;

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
        if (state.view === 'picker' || state.view === 'favorites') render();
      } catch (_) {}
    });
  }

  function getIngredients() {
    return (state.store && Array.isArray(state.store.ingredients)) ? state.store.ingredients : [];
  }

  function getRecipes() {
    return ((state.store && Array.isArray(state.store.recipes)) ? state.store.recipes : [])
      .filter((r) => r && r.active !== false);
  }

  function ingName(id) {
    const found = getIngredients().find((x) => x.id === id);
    return found ? found.nameAr : id;
  }

  function scoreRecipes() {
    const hasSelected = state.selectedIds.size > 0;
    return getRecipes().map((r) => {
      const core = Array.isArray(r.coreIngredients) ? r.coreIngredients : [];
      const missing = core.filter((id) => !state.selectedIds.has(id));
      const matched = core.length - missing.length;
      const pct = core.length ? Math.round((matched / core.length) * 100) : 100;
      return { recipe: r, missing, matched, pct, hasSelected };
    }).sort((a, b) => {
      if (a.missing.length !== b.missing.length) return a.missing.length - b.missing.length;
      return (Number(a.recipe.timeMinutes) || 99) - (Number(b.recipe.timeMinutes) || 99);
    });
  }

  function startVoiceIngredients() {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec) {
      C.showToast('ميزة الصوت غير متوفرة في هذا المتصفح — اضغط على الصور بسهولة');
      return;
    }
    try {
      const rec = new Rec();
      rec.lang = 'ar-EG';
      rec.interimResults = false;
      state.isListening = true;
      render();
      C.showToast('قول الحاجات اللي عندك (مثال: بيض وطماطم وبصل)...');

      rec.onresult = (ev) => {
        const transcript = (ev.results && ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript) || '';
        const norm = transcript.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه');
        let added = 0;
        getIngredients().forEach((ing) => {
          const n = ing.nameAr.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه');
          const firstWord = n.split(' ')[0];
          if (norm.includes(n) || (firstWord.length >= 2 && norm.includes(firstWord))) {
            state.selectedIds.add(ing.id);
            added++;
          }
        });
        persistSelected();
        state.isListening = false;
        render();
        C.showToast(added ? `ضفنا لك ${added} مكونات من كلامك` : `سمعت: "${transcript}" — جرّب تضغط على الصور`);
      };
      rec.onerror = () => {
        state.isListening = false;
        render();
        C.showToast('ما سمعناش بوضوح، جرّب تاني أو اضغط على الصور');
      };
      rec.onend = () => {
        if (state.isListening) { state.isListening = false; render(); }
      };
      rec.start();
    } catch (_) {
      state.isListening = false;
      C.showToast('تعذر تشغيل الميكروفون حاليًا');
    }
  }

  function render() {
    const cfg = (state.store && state.store.appConfigs && state.store.appConfigs.matbakhy) || {};
    const f = cfg.features || {};
    const syncInfo = C.renderSyncPillLabel(state.source);
    const root = document.getElementById('app-root');

    if (state.view === 'detail' || state.view === 'cook') {
      const recipe = getRecipes().find((r) => r.id === state.activeRecipeId);
      if (recipe) {
        if (state.view === 'detail') renderDetail(root, recipe, cfg, f, syncInfo);
        else renderCookMode(root, recipe, cfg, f);
        return;
      }
      state.view = 'picker';
    }

    const ingredients = getIngredients();
    const ranked = scoreRecipes();
    const shownList = state.view === 'favorites'
      ? ranked.filter((x) => state.favorites.has(x.recipe.id))
      : ranked;

    root.innerHTML = `
      <header class="app-header">
        <div class="app-identity">
          <div class="app-icon-badge">${I.ui.pot}</div>
          <div>
            <h1>${C.escapeHtml(cfg.titleAr || 'مطبخي')}</h1>
            <div class="app-subtitle-small">${C.escapeHtml(cfg.subtitleAr || 'أطبخ إيه من اللي في البيت؟')}</div>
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
          <img src="${C.BASE_PREFIX}/assets/images/matbakhy-hero.png" alt="مطبخ بيتي دافئ ومكونات طازجة">
          <div class="hero-overlay-copy">
            <h1>عندك إيه في التلاجة النهاردة؟</h1>
            <p>اختار اللي موجود بلمسة واحدة وهنعملك أكلة سهلة خطوة بخطوة.</p>
          </div>
        </div>
        ${f.voiceIngredients !== false ? `
          <div class="hero-body">
            <button type="button" class="btn ${state.isListening ? 'btn-success' : 'btn-primary'} btn-block" id="btn-voice-ing">
              ${I.ui.mic}
              <span>${state.isListening ? 'بسمعك دلوقتي... اتكلم' : 'قول بصوتك الحاجات اللي عندك'}</span>
            </button>
          </div>
        ` : ''}
      </div>

      <div class="chip-row mb-2">
        <button type="button" class="chip ${state.view === 'picker' ? 'active' : ''}" data-view="picker">اختار المكونات</button>
        <button type="button" class="chip ${state.view === 'favorites' ? 'active' : ''}" data-view="favorites">أكلاتي المفضلة (${state.favorites.size})</button>
      </div>

      ${state.view === 'picker' ? `
        <section class="card">
          <div class="section-header" style="margin-bottom:10px;">
            <h2>اضغط على اللي موجود عندك (${state.selectedIds.size})</h2>
            ${state.selectedIds.size ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-clear-ing">مسح الاختيار</button>` : ''}
          </div>
          <div class="ingredient-grid">
            ${ingredients.map((ing) => {
              const sel = state.selectedIds.has(ing.id);
              return `
                <button type="button" class="ingredient-tile ${sel ? 'selected' : ''}" data-ing="${C.escapeHtml(ing.id)}">
                  ${sel ? `<span class="ingredient-check">✓</span>` : ''}
                  ${I.ingredientSvg(ing.id)}
                  <span class="ingredient-tile-label">${C.escapeHtml(ing.nameAr)}</span>
                </button>
              `;
            }).join('')}
          </div>
        </section>
      ` : ''}

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">
            ${state.view === 'favorites'
              ? 'الأكلات اللي حفظتها'
              : (state.selectedIds.size ? 'أكلات تقدر تعملها دلوقتي' : 'كل الأكلات السهلة للمبتدئين')}
          </h2>
          <span class="section-note">${shownList.length} أكلة</span>
        </div>

        ${shownList.length ? `
          <div class="outfit-grid">
            ${shownList.map(({ recipe, missing, hasSelected }) => {
              const badge = !hasSelected
                ? `<span class="match-badge match-perfect">⏱ ${Number(recipe.timeMinutes) || 15} دقيقة</span>`
                : (missing.length === 0
                  ? `<span class="match-badge match-perfect">✓ جاهزة ١٠٠٪ باللي عندك</span>`
                  : `<span class="match-badge match-almost">ناقصك: ${missing.map(ingName).join('، ')}</span>`);
              return `
                <article class="recipe-card">
                  <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                    <div>
                      <h3>${C.escapeHtml(recipe.titleAr)}</h3>
                      <div class="text-sm text-muted">${C.escapeHtml(recipe.servingsAr || '')} • ${Number(recipe.timeMinutes) || 15} دقيقة • ${C.escapeHtml(recipe.difficultyAr || 'سهلة')}</div>
                    </div>
                    ${badge}
                  </div>
                  <p class="text-sm text-muted">${C.escapeHtml(recipe.descriptionAr || '')}</p>
                  <button type="button" class="btn btn-primary btn-sm" data-open-recipe="${C.escapeHtml(recipe.id)}">افتح المقادير وابدأ الطبخ</button>
                </article>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="empty-state">
            <p>لسه ما حفظتش أي أكلة في المفضلة — افتح أي أكلة واضغط "احفظ الأكلة".</p>
            <button type="button" class="btn btn-primary mt-2" data-view="picker">تصفح الأكلات</button>
          </div>
        `}
      </section>

      <section class="section" id="dynamic-modules-mount"></section>

      <footer class="subtle-footer web-only">
        مطبخي • جزء من منصة تطبيقاتي المصرية السحابية — <a href="${C.BASE_PREFIX}/" style="text-decoration:underline;">العودة للمنصة</a>
      </footer>
    `;

    C.renderDynamicModules(document.getElementById('dynamic-modules-mount'), state.store, 'matbakhy');
    bindPickerEvents();
  }

  function renderDetail(root, r, cfg, f, syncInfo) {
    const isFav = state.favorites.has(r.id);
    const amounts = Array.isArray(r.amountsAr) ? r.amountsAr : [];
    const subs = Array.isArray(r.substitutesAr) ? r.substitutesAr : [];
    const core = Array.isArray(r.coreIngredients) ? r.coreIngredients : [];

    root.innerHTML = `
      <div class="back-bar">
        <button type="button" class="btn-back" id="btn-back-picker">← رجوع للأكلات</button>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-toggle-fav">
          ${I.ui.bookmark}
          <span>${isFav ? 'محفوظة ✓' : 'احفظ الأكلة'}</span>
        </button>
      </div>

      <article class="card">
        <h1>${C.escapeHtml(r.titleAr)}</h1>
        <p class="text-muted mt-1">${C.escapeHtml(r.descriptionAr || '')}</p>
        <div class="stat-tiles mt-2" style="margin-bottom:8px;">
          <div class="stat-tile">
            <div class="stat-label">الوقت الكلي</div>
            <div class="stat-value">${Number(r.timeMinutes) || 15} دقيقة</div>
          </div>
          <div class="stat-tile">
            <div class="stat-label">الكمية</div>
            <div class="stat-value" style="font-size:1.05rem;">${C.escapeHtml(r.servingsAr || 'شخصين')}</div>
          </div>
          <div class="stat-tile">
            <div class="stat-label">المستوى</div>
            <div class="stat-value" style="font-size:1.05rem;">${C.escapeHtml(r.difficultyAr || 'سهلة جدًا')}</div>
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-block mt-2" id="btn-start-cook">
          ${I.ui.pot}
          <span>ابدأ الطبخ خطوة بخطوة</span>
        </button>
      </article>

      <section class="card mt-2">
        <h2>المقادير بالكوباية والمعلقة</h2>
        <div class="chip-row mt-1 mb-2">
          ${core.map((id) => `<span class="detected-badge" style="margin-top:0;">${I.ingredientSvg(id).replace('<svg ', '<svg style="width:20px;height:20px;" ')}<span>${C.escapeHtml(ingName(id))}</span></span>`).join('')}
        </div>
        <ul class="dynamic-checklist">
          ${amounts.map((a) => `<li><span style="color:var(--accent);font-weight:800;">•</span><span>${C.escapeHtml(a)}</span></li>`).join('')}
        </ul>
        ${r.pantryBasicsAr ? `<p class="text-sm text-muted mt-2"><strong>أساسيات البيت:</strong> ${C.escapeHtml(r.pantryBasicsAr)}</p>` : ''}
      </section>

      ${f.smartSubstitutes !== false && subs.length ? `
        <section class="card mt-2">
          <h2>بدائل ذكية لو مكون ناقص</h2>
          <div class="mt-2">
            ${subs.map((s) => `<div class="substitute-item"><span>💡</span><span>${C.escapeHtml(s)}</span></div>`).join('')}
          </div>
        </section>
      ` : ''}

      ${f.beginnerTips !== false && r.goldenTipAr ? `
        <div class="announcement-banner mt-2">
          ${I.ui.sparkle}
          <div><strong>سر نجاح الأكلة:</strong> ${C.escapeHtml(r.goldenTipAr)}</div>
        </div>
      ` : ''}
    `;

    document.getElementById('btn-back-picker').addEventListener('click', () => {
      stopTimer();
      C.stopSpeaking();
      state.view = 'picker';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    document.getElementById('btn-toggle-fav').addEventListener('click', () => {
      if (state.favorites.has(r.id)) {
        state.favorites.delete(r.id);
        C.showToast('تمت الإزالة من المفضلة');
      } else {
        state.favorites.add(r.id);
        C.showToast('تم حفظ الأكلة في مفضلتك');
      }
      persistFavorites();
      render();
    });

    document.getElementById('btn-start-cook').addEventListener('click', () => {
      stopTimer();
      state.view = 'cook';
      state.cookStep = 0;
      const secs = (Array.isArray(r.stepTimersSec) && Number(r.stepTimersSec[0])) || 0;
      state.timerRemaining = secs;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function renderCookMode(root, r, cfg, f) {
    const steps = Array.isArray(r.steps) ? r.steps : [];
    const timers = Array.isArray(r.stepTimersSec) ? r.stepTimersSec : [];
    const stepText = steps[state.cookStep] || 'وبالهنا والشفا!';
    const stepDefaultSec = Number(timers[state.cookStep]) || 0;
    const isLast = state.cookStep >= steps.length - 1;
    const pct = steps.length ? Math.round(((state.cookStep + 1) / steps.length) * 100) : 100;

    root.innerHTML = `
      <div class="back-bar">
        <button type="button" class="btn-back" id="btn-exit-cook">← رجوع للمقادير</button>
        <span class="fw-700 text-muted">${C.escapeHtml(r.titleAr)}</span>
      </div>

      <div class="cook-stage-card">
        <div class="cook-step-counter">خطوة ${state.cookStep + 1} من ${steps.length}</div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:var(--accent);"></div></div>

        <p class="cook-step-text">${C.escapeHtml(stepText)}</p>

        ${f.stepTimer !== false && stepDefaultSec > 0 ? `
          <div class="timer-box">
            <div style="display:flex;align-items:center;gap:6px;font-weight:700;color:#1B5A35;">
              ${I.ui.clock}
              <span>مؤقّت الخطوة</span>
            </div>
            <div class="timer-display" id="timer-display">${formatTimer(state.timerRemaining)}</div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
              <button type="button" class="btn ${state.timerRunning ? 'btn-secondary' : 'btn-success'} btn-sm" id="btn-timer-toggle">
                ${state.timerRunning ? 'إيقاف مؤقت' : (state.timerRemaining === 0 ? 'أعد التشغيل' : 'ابدأ المؤقّت')}
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-timer-reset">إعادة ضبط</button>
            </div>
          </div>
        ` : ''}

        ${f.voiceGuide !== false ? `
          <button type="button" class="btn btn-soft btn-block mb-2" id="btn-speak-step">
            ${I.ui.volume}
            <span>اقرأ لي الخطوة بصوت واضح</span>
          </button>
        ` : ''}

        <div class="btn-row">
          <button type="button" class="btn btn-secondary" id="btn-prev-step" ${state.cookStep === 0 ? 'disabled' : ''}>الخطوة السابقة</button>
          <button type="button" class="btn btn-primary" id="btn-next-step">${isLast ? 'خلصنا! بالهنا والشفا ✓' : 'الخطوة التالية ←'}</button>
        </div>
      </div>

      ${f.smartSubstitutes !== false && r.goldenTipAr ? `
        <div class="announcement-banner mt-2">
          ${I.ui.sparkle}
          <div><strong>تذكير لطيف:</strong> ${C.escapeHtml(r.goldenTipAr)}</div>
        </div>
      ` : ''}
    `;

    document.getElementById('btn-exit-cook').addEventListener('click', () => {
      stopTimer();
      C.stopSpeaking();
      state.view = 'detail';
      render();
    });

    const btnSpeak = document.getElementById('btn-speak-step');
    if (btnSpeak) btnSpeak.addEventListener('click', () => C.speakArabic(stepText));

    const btnPrev = document.getElementById('btn-prev-step');
    if (btnPrev) btnPrev.addEventListener('click', () => {
      if (state.cookStep > 0) {
        stopTimer();
        C.stopSpeaking();
        state.cookStep--;
        state.timerRemaining = Number(timers[state.cookStep]) || 0;
        render();
      }
    });

    const btnNext = document.getElementById('btn-next-step');
    if (btnNext) btnNext.addEventListener('click', () => {
      stopTimer();
      C.stopSpeaking();
      if (isLast) {
        C.showToast('تسلم إيدك! بالهنا والشفا');
        playGentleChime();
        state.view = 'detail';
        render();
      } else {
        state.cookStep++;
        state.timerRemaining = Number(timers[state.cookStep]) || 0;
        render();
      }
    });

    const btnTimerToggle = document.getElementById('btn-timer-toggle');
    if (btnTimerToggle) btnTimerToggle.addEventListener('click', () => {
      if (state.timerRunning) {
        stopTimer();
        render();
        return;
      }
      if (state.timerRemaining <= 0) state.timerRemaining = stepDefaultSec;
      state.timerRunning = true;
      state.timerInterval = setInterval(() => {
        state.timerRemaining--;
        const disp = document.getElementById('timer-display');
        if (disp) disp.textContent = formatTimer(Math.max(0, state.timerRemaining));
        if (state.timerRemaining <= 0) {
          stopTimer();
          playGentleChime();
          C.showToast('انتهى الوقت! راجع الأكلة على النار');
          C.speakArabic('انتهى وقت الخطوة');
          render();
        }
      }, 1000);
      render();
    });

    const btnTimerReset = document.getElementById('btn-timer-reset');
    if (btnTimerReset) btnTimerReset.addEventListener('click', () => {
      stopTimer();
      state.timerRemaining = stepDefaultSec;
      render();
    });
  }

  function bindPickerEvents() {
    const btnSync = document.getElementById('btn-sync');
    if (btnSync) btnSync.addEventListener('click', async () => {
      C.showToast('جاري تحديث الوصفات...');
      try {
        const res = await C.loadCloudStore({ preferNetwork: true });
        state.store = res.store;
        state.source = res.source;
        render();
        C.showToast('تم التحديث بنجاح');
      } catch (err) {
        C.showToast(err.message);
      }
    });

    const btnVoice = document.getElementById('btn-voice-ing');
    if (btnVoice) btnVoice.addEventListener('click', startVoiceIngredients);

    document.querySelectorAll('[data-view]').forEach((el) => {
      el.addEventListener('click', () => {
        state.view = el.dataset.view;
        render();
      });
    });

    document.querySelectorAll('[data-ing]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.ing;
        if (state.selectedIds.has(id)) state.selectedIds.delete(id);
        else state.selectedIds.add(id);
        persistSelected();
        render();
      });
    });

    const btnClear = document.getElementById('btn-clear-ing');
    if (btnClear) btnClear.addEventListener('click', () => {
      state.selectedIds.clear();
      persistSelected();
      render();
    });

    document.querySelectorAll('[data-open-recipe]').forEach((el) => {
      el.addEventListener('click', () => {
        state.activeRecipeId = el.dataset.openRecipe;
        state.view = 'detail';
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
