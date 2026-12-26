'use strict';

window.NEB = window.NEB || {};

(function (NEB) {
  const SELECTED_KEY = 'nakol-eh-bokra:selected';
  const FAVS_KEY = 'nakol-eh-bokra:favorites';
  const DOUBLED_KEY = 'nakol-eh-bokra:doubled';
  const BIG_TEXT_KEY = 'nakol-eh-bokra:big_text';

  const u = NEB.utils;
  const matcher = NEB.matcher;

  const state = {
    settings: null,
    ingredientGroups: [],
    allIngredients: [],
    ingMap: {},
    recipes: [],
    recipeMap: {},
    lookups: { levels: {}, meals: {}, main_item_titles: {} },
    shop: null,
    pricesDate: '',
    fastNote: '',
    recipesVersion: null,
    lastCloudCheckAt: 0,

    selectedIds: new Set(),
    favorites: new Set(),
    doubledIds: new Set(),
    bigText: false,
    apkMode: false,

    view: 'home',
    params: {},
    historyDepth: 0,
    activeModal: null,
    modalConfirmCbs: null,
    suppressNextPop: false,

    homeQuery: '',
    activeGroupIdx: 0,

    resultsMealFilter: 'all',
    resultsBudgetFilter: null,

    allQuery: '',
    allMealFilter: 'all',
    allBudgetFilter: null,

    activeDishTab: 'ingredients'
  };

  let appEl = null;
  let modalRoot = null;
  let toastRoot = null;
  let toastTimer = null;
  let groupObserver = null;
  let dishTabObserver = null;

  function loadPersisted() {
    state.selectedIds = new Set(u.getJSON(SELECTED_KEY, []));
    state.favorites = new Set(u.getJSON(FAVS_KEY, []));
    state.doubledIds = new Set(u.getJSON(DOUBLED_KEY, []));
    state.bigText = !!u.getJSON(BIG_TEXT_KEY, false);
    state.apkMode = u.isApkMode();
    applyBigText();
  }

  function applyBigText() {
    document.documentElement.classList.toggle('big-text', state.bigText);
  }

  function saveSelected() {
    u.setJSON(SELECTED_KEY, Array.from(state.selectedIds));
  }

  function saveFavs() {
    u.setJSON(FAVS_KEY, Array.from(state.favorites));
  }

  function saveDoubled() {
    u.setJSON(DOUBLED_KEY, Array.from(state.doubledIds));
  }

  function showToast(msg, duration = 2600) {
    if (!toastRoot) return;
    if (toastTimer) clearTimeout(toastTimer);
    toastRoot.innerHTML = `<div class="toast" role="status">${u.escapeHtml(msg)}</div>`;
    toastTimer = setTimeout(() => {
      if (toastRoot) toastRoot.innerHTML = '';
    }, duration);
  }

  function toggleFav(recipeId) {
    if (!u.featureOn(state.settings, 'favorites')) return;
    if (state.favorites.has(recipeId)) {
      state.favorites.delete(recipeId);
      showToast('اتشالت من المفضلة');
    } else {
      state.favorites.add(recipeId);
      showToast('اتحفظت في المفضلة');
    }
    saveFavs();
  }

  function toggleIngredient(id) {
    const ing = state.ingMap[id];
    if (!ing) return;
    if (state.selectedIds.has(id)) {
      state.selectedIds.delete(id);
    } else {
      state.selectedIds.add(id);
    }
    saveSelected();
  }

  function indexData(bundle) {
    const settingsRes = bundle['app-settings.json'];
    const ingsRes = bundle['ingredients.json'];
    const recipesRes = bundle['recipes.json'];
    const lookupsRes = bundle['lookups.json'];

    if (!ingsRes.data || !recipesRes.data || !Array.isArray(recipesRes.data.recipes)) {
      return false;
    }

    state.settings = settingsRes.data || { features: {}, notice: { show: false, text: '' } };
    state.ingredientGroups = ingsRes.data;
    state.allIngredients = [];
    state.ingMap = {};
    state.ingredientGroups.forEach((g) => {
      (g.items || []).forEach((it) => {
        state.allIngredients.push(it);
        state.ingMap[it.id] = it;
      });
    });

    // Clean stale selected IDs if removed from cloud data
    state.selectedIds.forEach((id) => {
      if (!state.ingMap[id]) state.selectedIds.delete(id);
    });

    state.recipes = recipesRes.data.recipes;
    state.recipeMap = {};
    state.recipes.forEach((r) => {
      state.recipeMap[r.id] = r;
    });
    state.shop = recipesRes.data.shop || { name: 'كارفور مصر', search: 'https://www.carrefouregypt.com/mafegy/ar/search?keyword={q}', query: {} };
    state.pricesDate = recipesRes.data.pricesDate || '';
    state.fastNote = recipesRes.data.fastNote || '';
    state.recipesVersion = recipesRes.data.version;
    state.lookups = lookupsRes.data || state.lookups;
    state.lastCloudCheckAt = Date.now();
    return true;
  }

  async function recheckCloudUpdates() {
    if (document.hidden) return;
    if (Date.now() - state.lastCloudCheckAt < 60000) return;
    state.lastCloudCheckAt = Date.now();

    try {
      const [settingsRes, recipesRes] = await Promise.all([
        u.loadJsonFile('app-settings.json'),
        u.loadJsonFile('recipes.json')
      ]);
      let changed = false;
      if (settingsRes.data) {
        const prev = JSON.stringify(state.settings);
        const next = JSON.stringify(settingsRes.data);
        if (prev !== next) {
          state.settings = settingsRes.data;
          changed = true;
        }
      }
      if (recipesRes.data && Array.isArray(recipesRes.data.recipes)) {
        const newVer = recipesRes.data.version;
        const versionChanged = newVer !== undefined && newVer !== state.recipesVersion;
        if (versionChanged) {
          state.recipes = recipesRes.data.recipes;
          state.recipeMap = {};
          state.recipes.forEach((r) => {
            state.recipeMap[r.id] = r;
          });
          state.shop = recipesRes.data.shop || state.shop;
          state.pricesDate = recipesRes.data.pricesDate || state.pricesDate;
          state.fastNote = recipesRes.data.fastNote || state.fastNote;
          state.recipesVersion = newVer;
          changed = true;
          showToast('فيه أكلات أو تعديلات جديدة', 3600);
        }
      }
      if (changed && state.view !== 'cook') {
        render();
      }
    } catch (e) {}
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {});
  }

  // ===== Navigation & History =====

  function pushModalState(modalId) {
    state.activeModal = modalId;
    state.historyDepth++;
    history.pushState({ view: state.view, params: state.params, modal: modalId }, '');
  }

  function closeModalDOM() {
    state.activeModal = null;
    state.modalConfirmCbs = null;
    if (modalRoot) modalRoot.innerHTML = '';
  }

  function closeModalWithHistory() {
    if (!state.activeModal) return;
    closeModalDOM();
    if (history.state && history.state.modal) {
      state.suppressNextPop = true;
      history.back();
    }
  }

  function navigate(view, params = {}, replace = false) {
    closeModalDOM();
    if (view !== 'cook' && NEB.cook.getSession()) {
      NEB.cook.exitSession();
    }
    state.view = view;
    state.params = params;
    const entry = { view, params, modal: null };
    if (replace) {
      history.replaceState(entry, '');
    } else {
      state.historyDepth++;
      history.pushState(entry, '');
    }
    render();
    window.scrollTo(0, 0);
  }

  function goBack() {
    if (state.activeModal) {
      closeModalWithHistory();
      return;
    }
    if (state.view === 'cook') {
      const s = NEB.cook.getSession();
      if (s && s.phase !== 'done' && NEB.timers.hasActiveTimer(s.recipe.id)) {
        NEB.cook.confirmLeave(() => {
          NEB.cook.exitSession();
          performBackNavigation();
        });
        return;
      }
      NEB.cook.exitSession();
    }
    performBackNavigation();
  }

  function performBackNavigation() {
    if (state.historyDepth > 0) {
      state.historyDepth--;
      history.back();
    } else {
      navigate('home', {}, true);
    }
  }

  function handlePopState(ev) {
    if (state.suppressNextPop) {
      state.suppressNextPop = false;
      return;
    }

    const next = (ev && ev.state) || { view: 'home', params: {}, modal: null };

    // Close open modal on hardware Back
    if (state.activeModal && !next.modal) {
      const onCancel = state.modalConfirmCbs && state.modalConfirmCbs.onCancel;
      closeModalDOM();
      if (typeof onCancel === 'function') onCancel();
      return;
    }

    // Intercept leaving Cook Mode if a timer is running for this dish
    if (state.view === 'cook' && next.view !== 'cook') {
      const s = NEB.cook.getSession();
      if (s && s.phase !== 'done' && NEB.timers.hasActiveTimer(s.recipe.id)) {
        // Re-push current cook state immediately so staying keeps Back guarded
        history.pushState({ view: 'cook', params: state.params, modal: null }, '');
        NEB.cook.confirmLeave(() => {
          NEB.cook.exitSession();
          state.view = next.view || 'home';
          state.params = next.params || {};
          render();
          window.scrollTo(0, 0);
        });
        return;
      }
      NEB.cook.exitSession();
    }

    state.view = next.view || 'home';
    state.params = next.params || {};
    state.activeModal = next.modal || null;
    if (!state.activeModal) closeModalDOM();
    if (state.view === 'cook' && next.params && next.params.recipeId && !NEB.cook.getSession()) {
      const r = state.recipeMap[next.params.recipeId];
      if (r) {
        NEB.cook.start(r, {
          doubled: state.doubledIds.has(r.id),
          phase: next.params.phase || 'prep',
          stepIndex: next.params.stepIndex || 0
        });
      } else {
        state.view = 'home';
      }
    }
    render();
  }

  // ===== Modals & Sheets =====

  function openConfirm({ title, message, confirmText, cancelText, onConfirm, onCancel }) {
    if (!modalRoot) return;
    state.modalConfirmCbs = { onConfirm, onCancel };
    pushModalState('confirm');
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop="1">
        <div class="modal-sheet" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
          <div class="modal-head">
            <h2 class="modal-title" id="confirm-title">${u.escapeHtml(title)}</h2>
            <button type="button" class="modal-close" data-modal-action="cancel" aria-label="اقفل">${u.icon('x')}</button>
          </div>
          <p class="modal-body-text">${u.escapeHtml(message)}</p>
          <div class="modal-actions">
            <button type="button" class="btn btn-outline btn-grow" data-modal-action="cancel">${u.escapeHtml(cancelText || 'إلغاء')}</button>
            <button type="button" class="btn btn-primary btn-grow" data-modal-action="confirm">${u.escapeHtml(confirmText || 'تمام')}</button>
          </div>
        </div>
      </div>
    `;
  }

  function openFixesSheet(recipe) {
    if (!modalRoot) return;
    pushModalState('fixes');
    const fixes = recipe.fixes || [];
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop="1">
        <div class="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="fixes-title">
          <div class="modal-head">
            <h2 class="modal-title" id="fixes-title">لو حصلت مشكلة</h2>
            <button type="button" class="modal-close" data-modal-action="close" aria-label="اقفل">${u.icon('x')}</button>
          </div>
          <div class="fixes-list">
            ${fixes.length
              ? fixes.map((f) => `
                <div class="fix-item">
                  <p class="fix-q">${u.escapeHtml(f.q)}</p>
                  <p class="fix-a">${u.escapeHtml(f.a)}</p>
                </div>`).join('')
              : '<p class="modal-body-text">مفيش ملاحظات مسجلة للأكلة دي.</p>'}
          </div>
          <div style="margin-top:16px">
            <button type="button" class="btn btn-primary btn-block" data-modal-action="close">تمام</button>
          </div>
        </div>
      </div>
    `;
  }

  function openTimerAlert(timer) {
    if (!modalRoot) return;
    pushModalState('timer-alert');
    state.modalConfirmCbs = {
      onConfirm: () => NEB.timers.dismissFinished(timer.id),
      onCancel: () => NEB.timers.dismissFinished(timer.id)
    };
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop="1">
        <div class="modal-sheet" role="alertdialog" aria-modal="true" aria-labelledby="talert-title">
          <div class="modal-head">
            <h2 class="modal-title" id="talert-title">${u.icon('bell')} الوقت خلص</h2>
            <button type="button" class="modal-close" data-modal-action="confirm" aria-label="اقفل">${u.icon('x')}</button>
          </div>
          <p class="modal-body-text">
            <strong>${u.escapeHtml(timer.recipeName)}</strong><br>
            ${u.escapeHtml(timer.label)} — كمّل الخطوة وبعدين اضغط تمام.
          </p>
          <button type="button" class="btn btn-primary btn-block" data-modal-action="confirm">تمام</button>
        </div>
      </div>
    `;
  }

  function openPrefsSheet() {
    if (!modalRoot) return;
    pushModalState('prefs');
    const curTone = u.getTone();
    const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    const showInstall = !state.apkMode && !standalone;

    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop="1">
        <div class="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="prefs-title">
          <div class="modal-head">
            <h2 class="modal-title" id="prefs-title">تفضيلات العرض</h2>
            <button type="button" class="modal-close" data-modal-action="close" aria-label="اقفل">${u.icon('x')}</button>
          </div>

          <div class="pref-group">
            <span class="pref-label">أسلوب الكلام</span>
            <div class="segmented" role="group" aria-label="أسلوب الكلام">
              <button type="button" class="seg-btn${curTone === 'neutral' ? ' is-active' : ''}" data-pref-tone="neutral" aria-pressed="${curTone === 'neutral'}">محايد</button>
              <button type="button" class="seg-btn${curTone === 'female' ? ' is-active' : ''}" data-pref-tone="female" aria-pressed="${curTone === 'female'}">للسيدات</button>
              <button type="button" class="seg-btn${curTone === 'male' ? ' is-active' : ''}" data-pref-tone="male" aria-pressed="${curTone === 'male'}">للرجال</button>
            </div>
          </div>

          <div class="pref-group">
            <span class="pref-label">حجم الخط</span>
            <div class="segmented two" role="group" aria-label="حجم الخط">
              <button type="button" class="seg-btn${!state.bigText ? ' is-active' : ''}" data-pref-text="normal" aria-pressed="${!state.bigText}">عادي</button>
              <button type="button" class="seg-btn${state.bigText ? ' is-active' : ''}" data-pref-text="big" aria-pressed="${state.bigText}">كبير</button>
            </div>
          </div>

          <p class="muted-note">
            الملح والزيت والسكر والفلفل الأسود والكمون والمية محسوبين موجودين في البيت.
            الأسعار تقريبية (${u.escapeHtml(state.pricesDate || 'ديسمبر ٢٠٢٦')}).
          </p>

          ${showInstall ? `
            <div class="install-hint">
              لفتح أسرع بدون إنترنت، ممكن إضافة التطبيق للشاشة الرئيسية من قائمة المتصفح.
            </div>` : ''}
        </div>
      </div>
    `;
  }

  function handleModalClick(ev) {
    const backdrop = ev.target.closest('[data-modal-backdrop]');
    const btn = ev.target.closest('[data-modal-action]');
    const toneBtn = ev.target.closest('[data-pref-tone]');
    const textBtn = ev.target.closest('[data-pref-text]');

    if (toneBtn) {
      u.setTone(toneBtn.getAttribute('data-pref-tone'));
      modalRoot.querySelectorAll('[data-pref-tone]').forEach((b) => {
        const on = b === toneBtn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on);
      });
      render();
      return;
    }

    if (textBtn) {
      state.bigText = textBtn.getAttribute('data-pref-text') === 'big';
      u.setJSON(BIG_TEXT_KEY, state.bigText);
      applyBigText();
      modalRoot.querySelectorAll('[data-pref-text]').forEach((b) => {
        const on = b === textBtn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on);
      });
      syncHomeBarHeight();
      return;
    }

    if (btn) {
      const action = btn.getAttribute('data-modal-action');
      const cbs = state.modalConfirmCbs;
      closeModalWithHistory();
      if (action === 'confirm' && cbs && typeof cbs.onConfirm === 'function') {
        cbs.onConfirm();
      } else if (action === 'cancel' && cbs && typeof cbs.onCancel === 'function') {
        cbs.onCancel();
      }
      return;
    }

    if (backdrop && ev.target === backdrop) {
      const cbs = state.modalConfirmCbs;
      closeModalWithHistory();
      if (cbs && typeof cbs.onCancel === 'function') {
        cbs.onCancel();
      }
    }
  }

  // ===== Shared Rendering Helpers =====

  function renderDishCard(recipe, opts = {}) {
    const showPhotos = u.featureOn(state.settings, 'photos');
    const showFav = u.featureOn(state.settings, 'favorites');
    const fav = state.favorites.has(recipe.id);
    const ev = opts.evaluation || null;

    let statusHtml = '';
    if (ev) {
      if (ev.status === 'ready') {
        const swapBits = ev.usedSwaps.map((sw) => `${sw.withName} بدل ${sw.origName}`).join('، ');
        statusHtml = `
          <div class="dish-status is-ready">
            عندك كل حاجة${swapBits ? `<span class="swap-note">بديل متاح: ${u.escapeHtml(swapBits)}</span>` : ''}
          </div>`;
      } else if (ev.status === 'almost') {
        statusHtml = `
          <div class="dish-status is-almost">
            ناقصك: ${u.escapeHtml(ev.missingNames.join('، '))}
          </div>`;
      }
    } else if (opts.showServesLine) {
      statusHtml = '';
    }

    const levelLabel = (state.lookups.levels && state.lookups.levels[String(recipe.level)]) || '';

    return `
      <article class="dish-card${showPhotos ? '' : ' no-photo'}">
        ${showFav ? `
          <button type="button" class="dish-heart-btn" data-action="toggle-fav" data-id="${u.escapeHtml(recipe.id)}" aria-label="${fav ? 'شيل من المفضلة' : 'احفظ في المفضلة'}" aria-pressed="${fav}">
            ${u.icon(fav ? 'heartOn' : 'heart')}
          </button>` : ''}
        <button type="button" class="dish-card-open" data-action="open-dish" data-id="${u.escapeHtml(recipe.id)}">
          ${showPhotos ? `
            <div class="dish-photo-wrap">
              <img class="dish-photo" src="../img/nakol-eh-bokra_dish_${u.escapeHtml(recipe.id)}.webp" alt="${u.escapeHtml(recipe.name)}" loading="lazy" onerror="this.style.display='none'">
            </div>` : ''}
          <div class="dish-body">
            <h3 class="dish-name">${u.escapeHtml(recipe.name)}</h3>
            ${recipe.about ? `<p class="dish-about">${u.escapeHtml(recipe.about)}</p>` : ''}
            <div class="dish-meta-row">
              <span class="meta-item">${u.icon('clock')} ${u.escapeHtml(u.formatDuration(recipe.time))}</span>
              <span class="meta-item">${u.icon('people')} ${u.escapeHtml(u.formatServes(recipe.serves, false))}</span>
              <span class="meta-item">${u.icon('coin')} ${u.escapeHtml(u.formatPrice(recipe.cost))}</span>
              ${levelLabel ? `<span class="meta-item">${u.icon('level')} ${u.escapeHtml(levelLabel)}</span>` : ''}
            </div>
            ${statusHtml}
          </div>
        </button>
      </article>
    `;
  }

  function renderFilterChips(mealVal, budgetVal, scope) {
    const showMeals = u.featureOn(state.settings, 'mealFilter');
    const meals = state.lookups.meals || {};
    const mealItems = [
      { id: 'all', label: 'كله' },
      { id: 'breakfast', label: meals.breakfast || 'فطار' },
      { id: 'lunch', label: meals.lunch || 'غدا' },
      { id: 'dinner', label: meals.dinner || 'عشا' },
      { id: 'side', label: meals.side || 'أطباق جانبية' },
      { id: 'dessert', label: meals.dessert || 'حلو' },
      { id: 'under30', label: 'أقل من ٣٠ دقيقة' }
    ];
    const budgetItems = [
      { id: 'all', label: 'أي تكلفة' },
      { id: '30', label: 'لحد ٣٠ جنيه' },
      { id: '60', label: 'لحد ٦٠ جنيه' },
      { id: '100', label: 'لحد ١٠٠ جنيه' }
    ];

    return `
      <div class="filters-block">
        ${showMeals ? `
          <div class="filter-row" role="group" aria-label="نوع الأكلة والوقت">
            ${mealItems.map((m) => `
              <button type="button" class="filter-chip${mealVal === m.id ? ' is-active' : ''}" data-filter-scope="${scope}" data-filter-kind="meal" data-filter-val="${m.id}" aria-pressed="${mealVal === m.id}">
                ${u.escapeHtml(m.label)}
              </button>`).join('')}
          </div>` : ''}
        <div class="filter-row" role="group" aria-label="التكلفة التقريبية">
          ${budgetItems.map((b) => {
            const active = (budgetVal === null && b.id === 'all') || String(budgetVal) === b.id;
            return `
              <button type="button" class="filter-chip is-budget${active ? ' is-active' : ''}" data-filter-scope="${scope}" data-filter-kind="budget" data-filter-val="${b.id}" aria-pressed="${active}">
                ${u.escapeHtml(b.label)}
              </button>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderNoticeBanner() {
    const notice = state.settings && state.settings.notice;
    if (!notice || !notice.show || !notice.text) return '';
    return `
      <div class="notice-banner" role="note">
        ${u.icon('info')}
        <span>${u.escapeHtml(notice.text)}</span>
      </div>
    `;
  }

  function renderResumeCard() {
    const info = NEB.cook.getResumeInfo();
    if (!info) return '';
    const r = state.recipeMap[info.recipeId];
    if (!r) return '';
    const showPhotos = u.featureOn(state.settings, 'photos');
    const stepText = info.phase === 'prep'
      ? 'في التجهيز'
      : `الخطوة ${u.toArabicDigits((info.stepIndex || 0) + 1)} من ${u.toArabicDigits(r.steps.length)}`;
    return `
      <div class="resume-card">
        <button type="button" class="resume-open" data-action="resume-cook">
          ${showPhotos ? `<img class="resume-thumb" src="../img/nakol-eh-bokra_dish_${u.escapeHtml(r.id)}.webp" alt="" onerror="this.style.display='none'">` : ''}
          <span class="resume-meta">
            <span class="resume-kicker">كمّل من مكان ما وقفت</span>
            <span class="resume-name">${u.escapeHtml(r.name)}</span>
            <span class="resume-step">${u.escapeHtml(stepText)}</span>
          </span>
        </button>
        <button type="button" class="resume-dismiss" data-action="dismiss-resume" aria-label="اقفل">
          ${u.icon('x')}
        </button>
      </div>
    `;
  }

  function getFastRecipes() {
    return state.recipes
      .filter((r) => !!r.fast)
      .slice()
      .sort((a, b) => (a.time - b.time) || (a.cost - b.cost));
  }

  function syncHomeBarHeight() {
    const bar = document.querySelector('.home-bottom-bar');
    if (bar && state.view === 'home') {
      document.documentElement.style.setProperty('--home-bar-h', `${bar.offsetHeight}px`);
    } else {
      document.documentElement.style.setProperty('--home-bar-h', '0px');
    }
  }

  function cleanupObservers() {
    if (groupObserver) {
      groupObserver.disconnect();
      groupObserver = null;
    }
    if (dishTabObserver) {
      dishTabObserver.disconnect();
      dishTabObserver = null;
    }
  }

  // ===== Home View =====

  function renderHomeSearchInner(query) {
    const matchedIngs = state.allIngredients.filter((ing) =>
      u.matchesQuery(query, u.buildIngredientSearchBlob(ing))
    );
    const matchedDishes = state.recipes.filter((r) =>
      u.matchesQuery(query, u.buildRecipeSearchBlob(r, state.lookups, state.ingMap))
    );

    if (!matchedIngs.length && !matchedDishes.length) {
      return `
        <div class="empty-state">
          <img class="empty-photo" src="../img/nakol-eh-bokra_empty_fridge.webp" alt="">
          <h2 class="empty-title">مفيش حاجة بالاسم ده</h2>
          <p class="empty-desc">${u.escapeHtml(u.phrase('noMatchSearch'))}</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary btn-grow" data-action="clear-home-search">امسح البحث</button>
            <button type="button" class="btn btn-outline btn-grow" data-action="go-all">كل الـ${u.toArabicDigits(state.recipes.length)} أكلة</button>
          </div>
        </div>
      `;
    }

    const ingsHtml = matchedIngs.length
      ? `
        <section>
          <h2 class="search-sec-title">مكونات (${u.toArabicDigits(matchedIngs.length)})</h2>
          <div class="ing-grid">
            ${matchedIngs.map((ing) => renderIngCard(ing)).join('')}
          </div>
        </section>`
      : '';

    const dishesHtml = matchedDishes.length
      ? `
        <section>
          <h2 class="search-sec-title">أكلات (${u.toArabicDigits(matchedDishes.length)})</h2>
          <div class="dish-grid">
            ${matchedDishes.slice(0, 24).map((r) =>
              renderDishCard(r, {
                evaluation: state.selectedIds.size > 0
                  ? matcher.evaluateRecipe(r, state.selectedIds, state.ingMap)
                  : null
              })
            ).join('')}
          </div>
          ${matchedDishes.length > 24 ? `
            <div style="margin-top:12px">
              <button type="button" class="btn btn-outline btn-block" data-action="open-search-in-all">
                شوف كل الـ${u.toArabicDigits(matchedDishes.length)} أكلة
              </button>
            </div>` : ''}
        </section>`
      : '';

    return `<div class="search-panel">${ingsHtml}${dishesHtml}</div>`;
  }

  function renderIngCard(ing) {
    const selected = state.selectedIds.has(ing.id);
    return `
      <button type="button" class="ing-card${selected ? ' is-selected' : ''}" data-action="toggle-ing" data-id="${u.escapeHtml(ing.id)}" aria-pressed="${selected}">
        ${selected ? `<span class="ing-check" aria-hidden="true">${u.icon('check')}</span>` : ''}
        <span class="ing-well">
          <img class="ing-photo" src="../img/${u.escapeHtml(ing.photo)}" alt="${u.escapeHtml(ing.name)}" loading="lazy" onerror="this.style.opacity='0.2'">
        </span>
        <span class="ing-name">${u.escapeHtml(ing.name)}</span>
      </button>
    `;
  }

  function renderHomeBottomBar() {
    const count = state.selectedIds.size;
    if (count === 0) {
      return `
        <div class="home-bottom-bar" role="region" aria-label="ملخص الاختيار">
          <div class="bar-cta-row">
            <div class="bar-summary">${u.escapeHtml(u.phrase('chooseHint'))}</div>
            <button type="button" class="btn btn-outline bar-show-btn" data-action="go-all">كل الأكلات</button>
          </div>
        </div>
      `;
    }

    const showAlmost = u.featureOn(state.settings, 'almost');
    const counts = matcher.countMatches(state.recipes, state.selectedIds, state.ingMap, showAlmost);
    const chosenItems = Array.from(state.selectedIds)
      .map((id) => state.ingMap[id])
      .filter(Boolean);

    let summaryHtml = '';
    if (counts.ready > 0 || (showAlmost && counts.almost > 0)) {
      summaryHtml = `<strong class="sum-ready">${u.escapeHtml(u.formatReadyCount(counts.ready))}</strong>`;
      if (showAlmost && counts.almost > 0) {
        summaryHtml += `<span class="sum-almost">${u.toArabicDigits(counts.almost)} ناقصها حاجة بسيطة</span>`;
      }
    } else {
      summaryHtml = 'زود حاجات كمان عشان نلاقي أكلات';
    }

    return `
      <div class="home-bottom-bar" role="region" aria-label="اللي اخترته">
        <div class="chosen-chips-row">
          ${chosenItems.map((it) => `
            <span class="chosen-chip">
              <span>${u.escapeHtml(it.name)}</span>
              <button type="button" class="chip-remove" data-action="remove-ing" data-id="${u.escapeHtml(it.id)}" aria-label="شيل ${u.escapeHtml(it.name)}">
                ${u.icon('x')}
              </button>
            </span>`).join('')}
        </div>
        <div class="bar-cta-row">
          <div class="bar-summary">${summaryHtml}</div>
          <button type="button" class="bar-clear-btn" data-action="clear-selected">امسح</button>
          <button type="button" class="btn btn-primary bar-show-btn" data-action="go-results">وريني الأكلات</button>
        </div>
      </div>
    `;
  }

  function renderHome() {
    document.body.classList.add('has-home-bar');
    const fastList = getFastRecipes();
    const minCost = fastList.length ? Math.min(...fastList.map((r) => r.cost)) : 10;
    const maxCost = fastList.length ? Math.max(...fastList.map((r) => r.cost)) : 30;
    const showFav = u.featureOn(state.settings, 'favorites');
    const favCount = state.favorites.size;
    const hasQuery = !!state.homeQuery.trim();

    appEl.innerHTML = `
      <div class="view view-home view-animate">
        <header class="hero-header">
          <img class="hero-bg" src="../img/nakol-eh-bokra_hero.webp" alt="">
          <div class="hero-scrim" aria-hidden="true"></div>
          <div class="hero-top">
            <div class="hero-brand">
              <span class="hero-logo-wrap">
                <img src="../img/nakol-eh-bokra_logo.webp" alt="ناكل ايه بكرا" width="40" height="40">
              </span>
              <span class="hero-app-name">ناكل ايه بكرا</span>
            </div>
            <button type="button" class="hero-prefs-btn" data-action="open-prefs" aria-label="تفضيلات العرض والخط">
              <span>أ+</span>
            </button>
          </div>
          <div class="hero-copy">
            <h1 class="hero-title">إيه اللي عندك في المطبخ؟</h1>
            <p class="hero-sub">${u.escapeHtml(u.phrase('homeSubtitle'))}</p>
            <p class="hero-staples">الملح والزيت والسكر والبهارات محسوبين موجودين.</p>
          </div>
        </header>

        <div class="home-body">
          ${renderNoticeBanner()}
          ${renderResumeCard()}

          <button type="button" class="fast-cta" data-action="go-fast">
            <span class="fast-cta-icon">${u.icon('clock')}</span>
            <span class="fast-cta-text">
              <span class="fast-cta-title">أكلات سريعة ورخيصة</span>
              <span class="fast-cta-sub">${u.toArabicDigits(fastList.length)} أكلة في ١٠ دقايق أو أقل (${u.toArabicDigits(minCost)}–${u.toArabicDigits(maxCost)} جنيه)</span>
            </span>
            ${u.icon('arrow')}
          </button>

          <div class="quick-links${showFav ? '' : ' single-col'}">
            <button type="button" class="quick-link-btn" data-action="go-all">
              ${u.icon('list')}
              <span>كل الأكلات (${u.toArabicDigits(state.recipes.length)})</span>
            </button>
            ${showFav ? `
              <button type="button" class="quick-link-btn" data-action="go-favs">
                ${u.icon('heart')}
                <span>المفضلة</span>
                ${favCount > 0 ? `<span class="count-pill">${u.toArabicDigits(favCount)}</span>` : ''}
              </button>` : ''}
          </div>

          <div class="search-wrap">
            <span class="search-ico">${u.icon('search')}</span>
            <input id="home-search" type="search" class="search-input" value="${u.escapeHtml(state.homeQuery)}" placeholder="دور على حاجة عندك أو على أكلة" autocomplete="off" aria-label="دور على حاجة عندك أو على أكلة">
            <button type="button" class="search-clear" data-action="clear-home-search" aria-label="امسح البحث" style="${hasQuery ? '' : 'display:none'}">
              ${u.icon('x')}
            </button>
          </div>
        </div>

        <div id="home-search-results" class="home-body" style="${hasQuery ? '' : 'display:none'}">
          ${hasQuery ? renderHomeSearchInner(state.homeQuery) : ''}
        </div>

        <div id="home-browse-section" style="${hasQuery ? 'display:none' : ''}">
          <nav class="group-tabs-bar" aria-label="مجموعات المكونات">
            ${state.ingredientGroups.map((g, idx) => {
              const gCount = (g.items || []).filter((it) => state.selectedIds.has(it.id)).length;
              return `
                <button type="button" class="tab-btn${idx === state.activeGroupIdx ? ' is-active' : ''}" data-action="jump-group" data-idx="${idx}">
                  <span>${u.escapeHtml(g.group)}</span>
                  ${gCount > 0 ? `<span class="tab-badge">${u.toArabicDigits(gCount)}</span>` : ''}
                </button>`;
            }).join('')}
          </nav>

          <main class="ing-groups-wrap">
            ${state.ingredientGroups.map((g, idx) => {
              const gCount = (g.items || []).filter((it) => state.selectedIds.has(it.id)).length;
              return `
                <section id="ing-group-${idx}" class="ing-group" data-group-idx="${idx}">
                  <div class="ing-group-header">
                    <h2 class="ing-group-title">${u.escapeHtml(g.group)}</h2>
                    ${gCount > 0 ? `<span class="ing-group-count">اخترت ${u.toArabicDigits(gCount)}</span>` : ''}
                  </div>
                  <div class="ing-grid">
                    ${(g.items || []).map((ing) => renderIngCard(ing)).join('')}
                  </div>
                </section>`;
            }).join('')}
          </main>
        </div>

        <div id="home-bottom-bar-slot">
          ${renderHomeBottomBar()}
        </div>
      </div>
    `;

    syncHomeBarHeight();
    setupHomeGroupObserver();
    bindHomeSearch();
  }

  function updateHomeSelectionUI() {
    if (state.view !== 'home') return;
    // Toggle card classes in place (fast & preserves scroll!)
    appEl.querySelectorAll('[data-action="toggle-ing"]').forEach((btn) => {
      const id = btn.getAttribute('data-id');
      const sel = state.selectedIds.has(id);
      btn.classList.toggle('is-selected', sel);
      btn.setAttribute('aria-pressed', sel);
      const existingCheck = btn.querySelector('.ing-check');
      if (sel && !existingCheck) {
        const span = document.createElement('span');
        span.className = 'ing-check';
        span.setAttribute('aria-hidden', 'true');
        span.innerHTML = u.icon('check');
        btn.prepend(span);
      } else if (!sel && existingCheck) {
        existingCheck.remove();
      }
    });

    // Update sticky group tab counts
    state.ingredientGroups.forEach((g, idx) => {
      const gCount = (g.items || []).filter((it) => state.selectedIds.has(it.id)).length;
      const tab = appEl.querySelector(`[data-action="jump-group"][data-idx="${idx}"]`);
      if (tab) {
        let badge = tab.querySelector('.tab-badge');
        if (gCount > 0) {
          if (!badge) {
            badge = document.createElement('span');
            badge.className = 'tab-badge';
            tab.appendChild(badge);
          }
          badge.textContent = u.toArabicDigits(gCount);
        } else if (badge) {
          badge.remove();
        }
      }
      const secHeader = appEl.querySelector(`#ing-group-${idx} .ing-group-header`);
      if (secHeader) {
        let lbl = secHeader.querySelector('.ing-group-count');
        if (gCount > 0) {
          if (!lbl) {
            lbl = document.createElement('span');
            lbl.className = 'ing-group-count';
            secHeader.appendChild(lbl);
          }
          lbl.textContent = `اخترت ${u.toArabicDigits(gCount)}`;
        } else if (lbl) {
          lbl.remove();
        }
      }
    });

    // Update bottom bar
    const slot = document.getElementById('home-bottom-bar-slot');
    if (slot) slot.innerHTML = renderHomeBottomBar();
    syncHomeBarHeight();
  }

  function setupHomeGroupObserver() {
    cleanupObservers();
    if (!('IntersectionObserver' in window)) return;
    const sections = appEl.querySelectorAll('.ing-group');
    if (!sections.length) return;
    groupObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length) {
          const idx = Number(visible[0].target.getAttribute('data-group-idx'));
          if (idx !== state.activeGroupIdx) {
            state.activeGroupIdx = idx;
            appEl.querySelectorAll('.group-tabs-bar .tab-btn').forEach((tb, i) => {
              tb.classList.toggle('is-active', i === idx);
            });
          }
        }
      },
      { rootMargin: '-68px 0px -65% 0px', threshold: 0 }
    );
    sections.forEach((s) => groupObserver.observe(s));
  }

  function bindHomeSearch() {
    const input = document.getElementById('home-search');
    if (!input) return;
    input.addEventListener('input', () => {
      state.homeQuery = input.value;
      const hasQ = !!state.homeQuery.trim();
      const resWrap = document.getElementById('home-search-results');
      const browseWrap = document.getElementById('home-browse-section');
      const clearBtn = appEl.querySelector('[data-action="clear-home-search"]');
      if (clearBtn) clearBtn.style.display = hasQ ? '' : 'none';
      if (resWrap && browseWrap) {
        resWrap.style.display = hasQ ? '' : 'none';
        browseWrap.style.display = hasQ ? 'none' : '';
        if (hasQ) resWrap.innerHTML = renderHomeSearchInner(state.homeQuery);
      }
    });
  }

  // ===== Results View (F6, F7, F8, F9, F10, F29) =====

  function renderResults() {
    document.body.classList.remove('has-home-bar');
    syncHomeBarHeight();
    const showAlmost = u.featureOn(state.settings, 'almost');
    const showSurprise = u.featureOn(state.settings, 'surprise');

    const res = matcher.buildResults(state.recipes, state.selectedIds, state.lookups, state.ingMap, {
      mealFilter: state.resultsMealFilter,
      budgetFilter: state.resultsBudgetFilter,
      showAlmost
    });

    const hasAny = res.totalReady > 0 || res.totalAlmost > 0;
    const sections = [];

    res.mainGroups.forEach((grp) => {
      sections.push(`
        <section>
          <h2 class="result-group-title">أكلات ${u.escapeHtml(grp.title)}</h2>
          ${grp.ready.length ? `
            <p class="result-subhead">جاهزة دلوقتي (${u.toArabicDigits(grp.ready.length)})</p>
            <div class="dish-grid">
              ${grp.ready.map((ev) => renderDishCard(ev.recipe, { evaluation: ev })).join('')}
            </div>` : ''}
          ${grp.almost.length ? `
            <p class="result-subhead">ناقصها حاجة أو اتنين بس (${u.toArabicDigits(grp.almost.length)})</p>
            <div class="dish-grid">
              ${grp.almost.map((ev) => renderDishCard(ev.recipe, { evaluation: ev })).join('')}
            </div>` : ''}
        </section>
      `);
    });

    if (res.otherReady.length) {
      sections.push(`
        <section>
          <h2 class="result-group-title">${res.mainGroups.length ? 'وكمان جاهزة بالحاجات اللي عندك' : 'جاهزة بالحاجات اللي عندك'}</h2>
          <div class="dish-grid">
            ${res.otherReady.map((ev) => renderDishCard(ev.recipe, { evaluation: ev })).join('')}
          </div>
        </section>
      `);
    }

    if (res.otherAlmost.length) {
      sections.push(`
        <section>
          <h2 class="result-group-title">ناقصها حاجة أو اتنين بس</h2>
          <p class="result-group-sub">دول ناقصهم حاجة أو اتنين بس، مكتوبين تحت كل أكلة</p>
          <div class="dish-grid">
            ${res.otherAlmost.map((ev) => renderDishCard(ev.recipe, { evaluation: ev })).join('')}
          </div>
        </section>
      `);
    }

    const countSummaryHtml = hasAny
      ? `<span>${u.escapeHtml(u.formatReadyCount(res.totalReady))}</span>${showAlmost && res.totalAlmost > 0 ? `<span class="count-pill-sep" aria-hidden="true"></span><span>${u.toArabicDigits(res.totalAlmost)} ناقصها حاجة بسيطة</span>` : ''}`
      : 'مفيش أكلات مطابقة دلوقتي';

    appEl.innerHTML = `
      <div class="view view-animate">
        <header class="sub-header">
          <button type="button" class="icon-btn back-btn" data-action="back" aria-label="رجوع">
            ${u.icon('back')}
            <span>رجوع</span>
          </button>
          <h1 class="sub-title">${u.escapeHtml(u.phrase('resultsTitle'))}</h1>
          ${showSurprise && hasAny ? `
            <button type="button" class="surprise-btn" data-action="surprise">
              ${u.icon('dice')}
              <span>اختارلي</span>
            </button>` : '<div class="header-spacer"></div>'}
        </header>

        ${renderNoticeBanner() ? `<div class="home-body">${renderNoticeBanner()}</div>` : ''}
        ${renderFilterChips(state.resultsMealFilter, state.resultsBudgetFilter, 'results')}
        <div class="result-count-line">${countSummaryHtml}</div>

        ${hasAny ? `
          <main class="results-sections">${sections.join('')}</main>
        ` : `
          <div class="empty-state">
            <img class="empty-photo" src="../img/nakol-eh-bokra_empty_fridge.webp" alt="">
            <h2 class="empty-title">لسه مفيش أكلات بالاختيار ده</h2>
            <p class="empty-desc">${u.escapeHtml(
              state.resultsMealFilter !== 'all' || state.resultsBudgetFilter !== null
                ? u.phrase('tryOther')
                : u.phrase('addMoreHint')
            )}</p>
            <div class="empty-actions">
              ${(state.resultsMealFilter !== 'all' || state.resultsBudgetFilter !== null) ? `
                <button type="button" class="btn btn-primary btn-grow" data-action="reset-results-filters">امسح الفلاتر</button>` : ''}
              <button type="button" class="btn btn-outline btn-grow" data-action="back">${u.escapeHtml(u.phrase('goBackChoose'))}</button>
              <button type="button" class="btn btn-soft btn-grow" data-action="go-all">كل الأكلات</button>
            </div>
          </div>
        `}
      </div>
    `;
  }

  // ===== Fast & Cheap View (F5 — actual recipe.serves per dish!) =====

  function renderFast() {
    document.body.classList.remove('has-home-bar');
    syncHomeBarHeight();
    const fastDishes = getFastRecipes();

    appEl.innerHTML = `
      <div class="view view-animate">
        <header class="sub-header">
          <button type="button" class="icon-btn back-btn" data-action="back" aria-label="رجوع">
            ${u.icon('back')}
            <span>رجوع</span>
          </button>
          <h1 class="sub-title">سريعة ورخيصة</h1>
          <div class="header-spacer"></div>
        </header>

        <div class="page-intro">
          <p class="page-lead">جاهزة في ١٠ دقايق أو أقل، من حاجات موجودة في أغلب البيوت. الأسرع الأول.</p>
          <p class="muted-note">الأسعار تقريبية، من متوسط أسعار ${u.escapeHtml(state.pricesDate || 'ديسمبر ٢٠٢٦')}، والعيش بسعر الدعم. عدد الأفراد مكتوب على كل أكلة.</p>
        </div>

        <main class="results-sections">
          <div class="dish-grid">
            ${fastDishes.map((r) => renderDishCard(r, { showServesLine: true })).join('')}
          </div>
        </main>
      </div>
    `;
  }

  // ===== All Dishes View (F11 — friendly empty state fix!) =====

  function getFilteredAllDishes() {
    return state.recipes.filter((r) => {
      if (!matcher.passesFilters(r, state.allMealFilter, state.allBudgetFilter)) return false;
      if (state.allQuery.trim() && !u.matchesQuery(state.allQuery, u.buildRecipeSearchBlob(r, state.lookups, state.ingMap))) {
        return false;
      }
      return true;
    });
  }

  function renderAllDishesBody() {
    const list = getFilteredAllDishes();
    const countLine = `${u.formatDishCount(list.length)} من ${u.toArabicDigits(state.recipes.length)}`;
    const body = list.length
      ? `<div class="dish-grid">${list.map((r) => renderDishCard(r)).join('')}</div>`
      : `
        <div class="empty-state">
          <img class="empty-photo" src="../img/nakol-eh-bokra_empty_fridge.webp" alt="">
          <h2 class="empty-title">مفيش أكلة بالاختيار ده لسه</h2>
          <p class="empty-desc">${u.escapeHtml(u.phrase('tryOther'))}</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary btn-block" data-action="reset-all-filters">امسح البحث والفلاتر</button>
          </div>
        </div>
      `;
    return { countLine, body };
  }

  function renderAll() {
    document.body.classList.remove('has-home-bar');
    syncHomeBarHeight();
    const { countLine, body } = renderAllDishesBody();
    const hasQ = !!state.allQuery.trim();

    appEl.innerHTML = `
      <div class="view view-animate">
        <header class="sub-header">
          <button type="button" class="icon-btn back-btn" data-action="back" aria-label="رجوع">
            ${u.icon('back')}
            <span>رجوع</span>
          </button>
          <h1 class="sub-title">كل الأكلات (${u.toArabicDigits(state.recipes.length)})</h1>
          <div class="header-spacer"></div>
        </header>

        <div class="page-intro">
          <p class="page-lead">${u.escapeHtml(u.phrase('pickOne'))}</p>
        </div>

        <div class="home-body" style="padding-top:4px">
          <div class="search-wrap">
            <span class="search-ico">${u.icon('search')}</span>
            <input id="all-search" type="search" class="search-input" value="${u.escapeHtml(state.allQuery)}" placeholder="دور على أكلة أو على حاجة فيها، مثلًا: رز" autocomplete="off" aria-label="دور على أكلة">
            <button type="button" class="search-clear" data-action="clear-all-search" aria-label="امسح البحث" style="${hasQ ? '' : 'display:none'}">
              ${u.icon('x')}
            </button>
          </div>
        </div>

        ${renderFilterChips(state.allMealFilter, state.allBudgetFilter, 'all')}
        <div id="all-count-line" class="result-count-line">${u.escapeHtml(countLine)}</div>

        <main id="all-results-wrap" class="results-sections">
          ${body}
        </main>
      </div>
    `;

    const input = document.getElementById('all-search');
    if (input) {
      input.addEventListener('input', () => {
        state.allQuery = input.value;
        const clearBtn = appEl.querySelector('[data-action="clear-all-search"]');
        if (clearBtn) clearBtn.style.display = state.allQuery.trim() ? '' : 'none';
        const updated = renderAllDishesBody();
        const cl = document.getElementById('all-count-line');
        const rw = document.getElementById('all-results-wrap');
        if (cl) cl.textContent = updated.countLine;
        if (rw) rw.innerHTML = updated.body;
      });
    }
  }

  // ===== Favourites View (F12) =====

  function renderFavorites() {
    document.body.classList.remove('has-home-bar');
    syncHomeBarHeight();
    const favDishes = Array.from(state.favorites)
      .map((id) => state.recipeMap[id])
      .filter(Boolean);

    appEl.innerHTML = `
      <div class="view view-animate">
        <header class="sub-header">
          <button type="button" class="icon-btn back-btn" data-action="back" aria-label="رجوع">
            ${u.icon('back')}
            <span>رجوع</span>
          </button>
          <h1 class="sub-title">أكلاتك المفضلة</h1>
          <div class="header-spacer"></div>
        </header>

        ${favDishes.length ? `
          <div class="page-intro">
            <p class="page-lead">الأكلات اللي حفظتها (${u.toArabicDigits(favDishes.length)})</p>
          </div>
          <main class="results-sections">
            <div class="dish-grid">
              ${favDishes.map((r) => renderDishCard(r)).join('')}
            </div>
          </main>
        ` : `
          <div class="empty-state">
            <img class="empty-photo" src="../img/nakol-eh-bokra_empty_fridge.webp" alt="">
            <h2 class="empty-title">لسه مفيش أكلات محفوظة</h2>
            <p class="empty-desc">${u.escapeHtml(u.phrase('favHint'))}</p>
            <div class="empty-actions">
              <button type="button" class="btn btn-primary btn-grow" data-action="go-home">ارجع للمطبخ</button>
              <button type="button" class="btn btn-outline btn-grow" data-action="go-all">كل الأكلات</button>
            </div>
          </div>
        `}
      </div>
    `;
  }

  // ===== Dish Detail View (F13–F17, F22, F23) =====

  function buildShopListData(recipe, ev) {
    const requiredMissing = ev.missing.map((id) => ({
      id,
      name: (state.ingMap[id] && state.ingMap[id].name) || id,
      query: (state.shop.query && state.shop.query[id]) || (state.ingMap[id] && state.ingMap[id].name) || id
    }));
    const optionalMissing = ev.missingExtra.map((id) => ({
      id,
      name: (state.ingMap[id] && state.ingMap[id].name) || id,
      query: (state.shop.query && state.shop.query[id]) || (state.ingMap[id] && state.ingMap[id].name) || id
    }));
    return { requiredMissing, optionalMissing };
  }

  function renderDishDetail(recipeId) {
    document.body.classList.remove('has-home-bar');
    syncHomeBarHeight();
    const r = state.recipeMap[recipeId];
    if (!r) {
      navigate('home', {}, true);
      return;
    }

    const showPhotos = u.featureOn(state.settings, 'photos');
    const showFav = u.featureOn(state.settings, 'favorites');
    const fav = state.favorites.has(r.id);
    const doubled = state.doubledIds.has(r.id);
    const timeVal = doubled && r.time2 ? r.time2 : r.time;
    const servesVal = doubled ? r.serves * 2 : r.serves;
    const costVal = doubled ? r.cost * 2 : r.cost;
    const levelLabel = (state.lookups.levels && state.lookups.levels[String(r.level)]) || '—';

    const ev = matcher.evaluateRecipe(r, state.selectedIds, state.ingMap);
    const { requiredMissing, optionalMissing } = buildShopListData(r, ev);
    const shopUrl = (q) => (state.shop.search || 'https://www.carrefouregypt.com/mafegy/ar/search?keyword={q}')
      .replace('{q}', encodeURIComponent(q));

    const shoppingNames = requiredMissing.map((x) => x.name).join('، ');
    const shoppingText = `محتاجين نشتري عشان ${r.name}: ${shoppingNames}`;
    const ingShareLines = (r.ingredients || []).map((row) => `• ${doubled && row.text2 ? row.text2 : row.text}`).join('\n');
    const stepShareLines = (r.steps || []).map((st, i) => `${u.toArabicDigits(i + 1)}. ${st.t}`).join('\n');
    const recipeShareText = `${r.name} (${u.formatServes(servesVal, true)})\n\nالمقادير:\n${ingShareLines}\n\nالطريقة:\n${stepShareLines}\n\nمن تطبيق ناكل ايه بكرا`;

    const tabs = [
      { id: 'ingredients', label: 'المقادير' },
      { id: 'steps', label: 'الطريقة' },
      { id: 'missing', label: 'ناقصك' },
      { id: 'tip', label: 'نصيحة' },
      { id: 'fixes', label: 'لو حصلت مشكلة' }
    ];

    appEl.innerHTML = `
      <div class="view view-animate">
        ${showPhotos ? `
          <div class="detail-hero">
            <img src="../img/nakol-eh-bokra_dish_${u.escapeHtml(r.id)}.webp" alt="${u.escapeHtml(r.name)}" onerror="this.parentElement.style.display='none'">
            <div class="detail-hero-scrim" aria-hidden="true"></div>
            <div class="detail-top-bar">
              <button type="button" class="hero-circle-btn" data-action="back" aria-label="رجوع">
                ${u.icon('back')}
                <span>رجوع</span>
              </button>
              ${showFav ? `
                <button type="button" class="hero-circle-btn round-only" data-action="toggle-fav" data-id="${u.escapeHtml(r.id)}" aria-label="${fav ? 'شيل من المفضلة' : 'احفظ في المفضلة'}" aria-pressed="${fav}">
                  ${u.icon(fav ? 'heartOn' : 'heart')}
                </button>` : ''}
            </div>
          </div>` : `
          <header class="sub-header">
            <button type="button" class="icon-btn back-btn" data-action="back" aria-label="رجوع">
              ${u.icon('back')}
              <span>رجوع</span>
            </button>
            <h1 class="sub-title">${u.escapeHtml(r.name)}</h1>
            ${showFav ? `
              <button type="button" class="dish-heart-btn on-surface" data-action="toggle-fav" data-id="${u.escapeHtml(r.id)}" aria-label="${fav ? 'شيل من المفضلة' : 'احفظ في المفضلة'}" aria-pressed="${fav}">
                ${u.icon(fav ? 'heartOn' : 'heart')}
              </button>` : '<div class="header-spacer"></div>'}
          </header>`}

        <div class="detail-head">
          <h1 class="detail-title">${u.escapeHtml(r.name)}</h1>
          ${r.about ? `<p class="detail-about">${u.escapeHtml(r.about)}</p>` : ''}
        </div>

        <div class="stats-strip" role="region" aria-label="ملخص الأكلة">
          <div class="stat-cell">
            <span class="stat-label">${u.icon('clock')} الوقت</span>
            <span class="stat-val" id="detail-time-val">${u.escapeHtml(u.formatDuration(timeVal))}</span>
          </div>
          <div class="stat-cell">
            <span class="stat-label">${u.icon('level')} الصعوبة</span>
            <span class="stat-val">${u.escapeHtml(levelLabel)}</span>
          </div>
          <div class="stat-cell">
            <span class="stat-label">${u.icon('people')} أفراد</span>
            <span class="stat-val" id="detail-serves-val">${u.escapeHtml(u.formatServes(servesVal, false))}</span>
          </div>
          <div class="stat-cell">
            <span class="stat-label">${u.icon('coin')} التكلفة تقريبًا</span>
            <span class="stat-val" id="detail-cost-val">${u.escapeHtml(u.formatPrice(costVal))}</span>
          </div>
        </div>

        <p class="detail-prices-note">الملح والزيت والسكر والفلفل الأسود والكمون محسوبين موجودين. الأسعار تقريبية، ${u.escapeHtml(state.pricesDate || 'ديسمبر ٢٠٢٦')}.</p>

        <div class="detail-primary-actions">
          <button type="button" class="btn btn-primary btn-block" data-action="start-cook" data-id="${u.escapeHtml(r.id)}">
            ${u.icon('play')}
            <span>يلا نطبخ خطوة بخطوة</span>
          </button>

          <div class="double-row">
            <span class="double-label">${u.escapeHtml(u.phrase('servesQuestion'))}</span>
            <button type="button" class="double-toggle${doubled ? ' is-on' : ''}" data-action="toggle-double" data-id="${u.escapeHtml(r.id)}" aria-pressed="${doubled}">
              ${doubled ? u.icon('check2') : ''}
              <span>${doubled ? 'الكمية مضاعفة' : 'ضاعف الكمية'}</span>
            </button>
          </div>
        </div>

        <nav class="dish-tabs-bar" aria-label="أقسام الوصفة">
          ${tabs.map((t) => `
            <button type="button" class="dish-tab-btn${state.activeDishTab === t.id ? ' is-active' : ''}" data-action="jump-dish-tab" data-tab="${t.id}">
              ${u.escapeHtml(t.label)}
            </button>`).join('')}
        </nav>

        <section id="sec-ingredients" class="detail-section" data-dish-tab="ingredients">
          <h2 class="detail-sec-title">${u.icon('basket')} المقادير (${u.escapeHtml(u.formatServes(servesVal, true))})</h2>
          ${(r.prep && r.prep.length) ? `
            <p class="sub-label">قبلها بوقت</p>
            <ul class="plain-list">
              ${r.prep.map((p) => `<li>${u.escapeHtml(p)}</li>`).join('')}
            </ul>` : ''}
          ${(r.tools && r.tools.length) ? `
            <p class="sub-label">الأدوات</p>
            <ul class="plain-list">
              ${r.tools.map((t) => `<li>${u.escapeHtml(t)}</li>`).join('')}
            </ul>` : ''}
          <p class="sub-label">المكونات</p>
          <div class="ing-status-list">
            ${(r.ingredients || []).map((row) => {
              const st = matcher.getIngredientRowStatus(row, r, state.selectedIds, state.ingMap);
              const txt = doubled && row.text2 ? row.text2 : row.text;
              const badgeCls = `is-${st.kind}`;
              const swapNote = st.swap && st.swap.text
                ? `<span class="ing-row-swap">${u.escapeHtml(st.swap.text)}</span>`
                : '';
              return `
                <div class="ing-status-row">
                  <div class="ing-row-main">
                    <span class="ing-row-text">${u.escapeHtml(txt)}</span>
                    ${swapNote}
                  </div>
                  <span class="status-badge ${badgeCls}">${u.escapeHtml(st.label)}</span>
                </div>`;
            }).join('')}
          </div>
        </section>

        <section id="sec-steps" class="detail-section" data-dish-tab="steps">
          <h2 class="detail-sec-title">${u.icon('list')} الطريقة خطوة بخطوة</h2>
          <ol class="steps-list">
            ${(r.steps || []).map((st, idx) => {
              let timeBadge = '';
              if (st.opts && st.opts.length) {
                const parts = st.opts.map((m, oi) => {
                  const lbl = (st.optLabels && st.optLabels[oi]) || '';
                  return `${lbl ? lbl + ' ' : ''}${u.formatDuration(m)}`;
                });
                timeBadge = `<span class="step-time-note">${u.icon('clock')} ${u.escapeHtml(parts.join(' أو '))}</span>`;
              } else if (st.min) {
                timeBadge = `<span class="step-time-note">${u.icon('clock')} ${u.escapeHtml(u.formatDuration(st.min))}</span>`;
              }
              return `
                <li class="step-item">
                  <span class="step-num">${u.toArabicDigits(idx + 1)}</span>
                  <div class="step-content">
                    <p class="step-text">${u.escapeHtml(st.t)}</p>
                    ${timeBadge}
                  </div>
                </li>`;
            }).join('')}
          </ol>
          <div style="margin-top:18px">
            <button type="button" class="btn btn-primary btn-block" data-action="start-cook" data-id="${u.escapeHtml(r.id)}">
              ${u.icon('play')}
              <span>اطبخ معايا خطوة بخطوة، بعداد وقت</span>
            </button>
          </div>
        </section>

        <section id="sec-missing" class="detail-section" data-dish-tab="missing">
          <h2 class="detail-sec-title">${u.icon('basket')} ناقصك تشتري</h2>
          ${requiredMissing.length ? `
            <p class="muted-note" style="margin:0 0 8px">كل زرار بيفتح ${u.escapeHtml(state.shop.name || 'كارفور مصر')} على الحاجة دي: اختار المنتج واضغط + عشان يدخل السلة.</p>
            <div class="shop-list">
              ${requiredMissing.map((item) => `
                <div class="shop-row">
                  <span class="shop-name">${u.escapeHtml(item.name)}</span>
                  <a class="shop-link-btn" href="${u.escapeHtml(shopUrl(item.query))}" target="_blank" rel="noopener noreferrer">
                    <span>اشتري من كارفور</span>
                    ${u.icon('arrow')}
                  </a>
                </div>`).join('')}
            </div>
            <div class="shop-actions">
              <a class="btn btn-olive btn-block" href="${u.escapeHtml(u.buildWhatsAppUrl(shoppingText))}" target="_blank" rel="noopener noreferrer">
                ${u.icon('share')}
                <span>ابعت القايمة واتساب</span>
              </a>
              <button type="button" class="btn btn-outline btn-block" data-action="copy-shop" data-text="${u.escapeHtml(shoppingText)}">
                ${u.icon('copy')}
                <span>انسخ القايمة</span>
              </button>
            </div>
          ` : `
            <div class="have-all-note">
              ${u.icon('check2')}
              <span>عندك كل الحاجات الأساسية للأكلة دي</span>
            </div>
          `}

          ${optionalMissing.length ? `
            <p class="sub-label" style="margin-top:16px">حاجات إضافية (لو موجودة)</p>
            <div class="shop-list">
              ${optionalMissing.map((item) => `
                <div class="shop-row">
                  <span class="shop-name">${u.escapeHtml(item.name)}</span>
                  <a class="shop-link-btn" href="${u.escapeHtml(shopUrl(item.query))}" target="_blank" rel="noopener noreferrer">
                    <span>اشتري من كارفور</span>
                    ${u.icon('arrow')}
                  </a>
                </div>`).join('')}
            </div>` : ''}
        </section>

        <section id="sec-tip" class="detail-section" data-dish-tab="tip">
          <h2 class="detail-sec-title">${u.icon('tip')} نصيحة</h2>
          ${r.tip ? `
            <div class="tip-callout">
              ${u.icon('tip')}
              <p>${u.escapeHtml(r.tip)}</p>
            </div>` : ''}
          ${r.safety ? `
            <div class="safety-callout">
              ${u.icon('warn')}
              <div>
                <span class="safety-title">خلي بالك</span>
                <p>${u.escapeHtml(r.safety)}</p>
              </div>
            </div>` : ''}
        </section>

        <section id="sec-fixes" class="detail-section" data-dish-tab="fixes">
          <h2 class="detail-sec-title">${u.icon('help')} لو حصلت مشكلة</h2>
          <div class="fixes-list">
            ${(r.fixes || []).map((f) => `
              <div class="fix-item">
                <p class="fix-q">${u.escapeHtml(f.q)}</p>
                <p class="fix-a">${u.escapeHtml(f.a)}</p>
              </div>`).join('')}
          </div>
        </section>

        <div class="detail-footer-share">
          <a class="btn btn-outline btn-block" href="${u.escapeHtml(u.buildWhatsAppUrl(recipeShareText))}" target="_blank" rel="noopener noreferrer">
            ${u.icon('share')}
            <span>ابعت الوصفة لحد على واتساب</span>
          </a>
        </div>
      </div>
    `;

    setupDishTabObserver();
  }

  function setupDishTabObserver() {
    cleanupObservers();
    if (!('IntersectionObserver' in window)) return;
    const sections = appEl.querySelectorAll('[data-dish-tab]');
    if (!sections.length) return;
    dishTabObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length) {
          const tab = visible[0].target.getAttribute('data-dish-tab');
          if (tab !== state.activeDishTab) {
            state.activeDishTab = tab;
            appEl.querySelectorAll('.dish-tab-btn').forEach((btn) => {
              btn.classList.toggle('is-active', btn.getAttribute('data-tab') === tab);
            });
          }
        }
      },
      { rootMargin: '-56px 0px -70% 0px', threshold: 0 }
    );
    sections.forEach((s) => dishTabObserver.observe(s));
  }

  // ===== Cook View Wrapper =====

  function renderCook() {
    document.body.classList.remove('has-home-bar');
    syncHomeBarHeight();
    if (!NEB.cook.getSession()) {
      const r = state.params && state.params.recipeId && state.recipeMap[state.params.recipeId];
      if (!r) {
        navigate('home', {}, true);
        return;
      }
      NEB.cook.start(r, {
        doubled: state.doubledIds.has(r.id),
        phase: state.params.phase || 'prep',
        stepIndex: state.params.stepIndex || 0
      });
    }
    NEB.cook.render(appEl, { settings: state.settings, ingMap: state.ingMap });
  }

  // ===== Master Render =====

  function render() {
    cleanupObservers();
    document.body.classList.toggle('has-cook-footer', state.view === 'cook');
    if (state.view === 'home') renderHome();
    else if (state.view === 'results') renderResults();
    else if (state.view === 'fast') renderFast();
    else if (state.view === 'all') renderAll();
    else if (state.view === 'favorites') renderFavorites();
    else if (state.view === 'dish') renderDishDetail(state.params.recipeId);
    else if (state.view === 'cook') renderCook();
    else renderHome();
  }

  // ===== Offline First-Visit Screen =====

  function renderOfflineError() {
    appEl.innerHTML = `
      <div class="offline-screen">
        <img class="offline-photo" src="../img/nakol-eh-bokra_empty_fridge.webp" alt="">
        <h1 class="offline-title">محتاجين إنترنت أول مرة</h1>
        <p class="empty-desc">اتأكد إن النت شغال وجرب تاني.</p>
        <button type="button" class="btn btn-primary" data-action="retry-boot">جرب تاني</button>
      </div>
    `;
  }

  // ===== Event Delegation =====

  function handleAppClick(ev) {
    if (state.view === 'cook' && NEB.cook.handleAction(ev, render)) {
      return;
    }

    const filterBtn = ev.target.closest('[data-filter-scope]');
    if (filterBtn) {
      const scope = filterBtn.getAttribute('data-filter-scope');
      const kind = filterBtn.getAttribute('data-filter-kind');
      const val = filterBtn.getAttribute('data-filter-val');
      if (scope === 'results') {
        if (kind === 'meal') state.resultsMealFilter = val;
        else state.resultsBudgetFilter = val === 'all' ? null : Number(val);
        renderResults();
      } else if (scope === 'all') {
        if (kind === 'meal') state.allMealFilter = val;
        else state.allBudgetFilter = val === 'all' ? null : Number(val);
        renderAll();
      }
      return;
    }

    const btn = ev.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    const id = btn.getAttribute('data-id');

    switch (action) {
      case 'retry-boot':
        boot();
        break;
      case 'back':
        goBack();
        break;
      case 'go-home':
        navigate('home');
        break;
      case 'go-results':
        navigate('results');
        break;
      case 'go-fast':
        navigate('fast');
        break;
      case 'go-all':
        navigate('all');
        break;
      case 'go-favs':
        navigate('favorites');
        break;
      case 'open-prefs':
        openPrefsSheet();
        break;
      case 'toggle-ing':
        toggleIngredient(id);
        if (state.homeQuery.trim()) {
          const rw = document.getElementById('home-search-results');
          if (rw) rw.innerHTML = renderHomeSearchInner(state.homeQuery);
          const slot = document.getElementById('home-bottom-bar-slot');
          if (slot) slot.innerHTML = renderHomeBottomBar();
          syncHomeBarHeight();
        } else {
          updateHomeSelectionUI();
        }
        break;
      case 'remove-ing':
        state.selectedIds.delete(id);
        saveSelected();
        if (state.homeQuery.trim()) {
          const rw = document.getElementById('home-search-results');
          if (rw) rw.innerHTML = renderHomeSearchInner(state.homeQuery);
          const slot = document.getElementById('home-bottom-bar-slot');
          if (slot) slot.innerHTML = renderHomeBottomBar();
          syncHomeBarHeight();
        } else {
          updateHomeSelectionUI();
        }
        break;
      case 'clear-selected':
        state.selectedIds.clear();
        saveSelected();
        showToast('اتمسح اختيارك', 1600);
        updateHomeSelectionUI();
        break;
      case 'clear-home-search':
        state.homeQuery = '';
        renderHome();
        break;
      case 'open-search-in-all':
        state.allQuery = state.homeQuery;
        state.allMealFilter = 'all';
        state.allBudgetFilter = null;
        navigate('all');
        break;
      case 'jump-group': {
        const idx = Number(btn.getAttribute('data-idx'));
        state.activeGroupIdx = idx;
        appEl.querySelectorAll('.group-tabs-bar .tab-btn').forEach((tb, i) => {
          tb.classList.toggle('is-active', i === idx);
        });
        const target = document.getElementById(`ing-group-${idx}`);
        if (target) {
          target.scrollIntoView({ behavior: u.hasReducedMotion() ? 'auto' : 'smooth', block: 'start' });
        }
        break;
      }
      case 'jump-dish-tab': {
        const tab = btn.getAttribute('data-tab');
        state.activeDishTab = tab;
        appEl.querySelectorAll('.dish-tab-btn').forEach((tb) => {
          tb.classList.toggle('is-active', tb.getAttribute('data-tab') === tab);
        });
        const sec = document.getElementById(`sec-${tab}`);
        if (sec) {
          sec.scrollIntoView({ behavior: u.hasReducedMotion() ? 'auto' : 'smooth', block: 'start' });
        }
        break;
      }
      case 'open-dish':
        state.activeDishTab = 'ingredients';
        navigate('dish', { recipeId: id });
        break;
      case 'toggle-fav':
        toggleFav(id);
        if (state.view === 'favorites') {
          renderFavorites();
        } else {
          const on = state.favorites.has(id);
          btn.setAttribute('aria-pressed', on);
          btn.setAttribute('aria-label', on ? 'شيل من المفضلة' : 'احفظ في المفضلة');
          btn.innerHTML = u.icon(on ? 'heartOn' : 'heart');
        }
        break;
      case 'toggle-double':
        if (state.doubledIds.has(id)) state.doubledIds.delete(id);
        else state.doubledIds.add(id);
        saveDoubled();
        renderDishDetail(id);
        break;
      case 'start-cook': {
        const r = state.recipeMap[id];
        if (!r) break;
        NEB.cook.start(r, { doubled: state.doubledIds.has(r.id), phase: 'prep', stepIndex: 0 });
        navigate('cook', { recipeId: r.id, phase: 'prep', stepIndex: 0 });
        break;
      }
      case 'resume-cook': {
        const info = NEB.cook.getResumeInfo();
        const r = info && state.recipeMap[info.recipeId];
        if (!r) {
          NEB.cook.clearResume();
          renderHome();
          break;
        }
        NEB.cook.start(r, {
          doubled: !!info.doubled,
          phase: info.phase || 'step',
          stepIndex: info.stepIndex || 0
        });
        navigate('cook', { recipeId: r.id, phase: info.phase || 'step', stepIndex: info.stepIndex || 0 });
        break;
      }
      case 'dismiss-resume':
        NEB.cook.clearResume();
        renderHome();
        break;
      case 'surprise': {
        const showAlmost = u.featureOn(state.settings, 'almost');
        const res = matcher.buildResults(state.recipes, state.selectedIds, state.lookups, state.ingMap, {
          mealFilter: state.resultsMealFilter,
          budgetFilter: state.resultsBudgetFilter,
          showAlmost
        });
        const readyPool = res.allShown.filter((x) => x.status === 'ready');
        const pool = readyPool.length ? readyPool : res.allShown;
        if (pool.length) {
          const pick = pool[Math.floor(Math.random() * pool.length)];
          state.activeDishTab = 'ingredients';
          navigate('dish', { recipeId: pick.recipe.id });
        }
        break;
      }
      case 'reset-results-filters':
        state.resultsMealFilter = 'all';
        state.resultsBudgetFilter = null;
        renderResults();
        break;
      case 'clear-all-search':
        state.allQuery = '';
        renderAll();
        break;
      case 'reset-all-filters':
        state.allQuery = '';
        state.allMealFilter = 'all';
        state.allBudgetFilter = null;
        renderAll();
        break;
      case 'copy-shop': {
        const txt = btn.getAttribute('data-text') || '';
        u.copyText(txt).then((ok) => {
          showToast(ok ? 'اتنسخت القايمة' : 'مقدرناش ننسخ، استعمل زرار الواتساب');
        });
        break;
      }
      default:
        break;
    }
  }

  // ===== Boot =====

  async function boot() {
    appEl = document.getElementById('app');
    modalRoot = document.getElementById('modal-root');
    toastRoot = document.getElementById('toast-root');

    loadPersisted();

    const bundle = await u.loadAllData();
    const ok = indexData(bundle);
    if (!ok) {
      renderOfflineError();
      return;
    }

    NEB.timers.init({
      onOpenStep: (recipeId, stepIndex) => {
        const r = state.recipeMap[recipeId];
        if (!r) return;
        NEB.cook.start(r, {
          doubled: state.doubledIds.has(r.id),
          phase: 'step',
          stepIndex: Math.max(0, Math.min(stepIndex, r.steps.length - 1))
        });
        navigate('cook', { recipeId: r.id, phase: 'step', stepIndex });
      },
      onTick: () => {
        NEB.cook.updateInlineTimer();
      },
      onAlert: (timer) => {
        openTimerAlert(timer);
      }
    });

    NEB.cook.init({
      openConfirm,
      openFixesSheet,
      showToast,
      isFav: (id) => state.favorites.has(id),
      toggleFav,
      rerender: () => render(),
      onLeaveCook: () => performBackNavigation(),
      onFinishHome: () => navigate('home'),
      onCancelLeave: () => {}
    });

    if (!window._nebBound) {
      window._nebBound = true;
      appEl.addEventListener('click', handleAppClick);
      modalRoot.addEventListener('click', handleModalClick);
      window.addEventListener('popstate', handlePopState);
      window.addEventListener('resize', syncHomeBarHeight);
      document.addEventListener('visibilitychange', recheckCloudUpdates);
    }

    history.replaceState({ view: 'home', params: {}, modal: null }, '');
    render();
    registerServiceWorker();
  }

  NEB.app = {
    boot,
    getState: () => state
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.NEB);
