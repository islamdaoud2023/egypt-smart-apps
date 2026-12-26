'use strict';

window.NEB = window.NEB || {};

(function (NEB) {
  const RESUME_KEY = 'nakol-eh-bokra:resume';
  const RESUME_TTL_MS = 6 * 3600 * 1000;

  let session = null; // { recipe, doubled, phase: 'prep'|'step'|'done', stepIndex, checkedTools: Set, checkedIngs: Set }
  let wakeLock = null;
  let wakeWanted = false;
  let arabicVoice = null;
  let voicesChecked = false;
  let callbacks = {};
  let speaking = false;

  function detectArabicVoice() {
    if (!('speechSynthesis' in window)) {
      arabicVoice = null;
      return;
    }
    try {
      const voices = window.speechSynthesis.getVoices() || [];
      arabicVoice =
        voices.find((v) => /^ar(-|_|$)/i.test(v.lang)) ||
        voices.find((v) => /arabic/i.test(v.name || '')) ||
        null;
      voicesChecked = true;
    } catch (e) {
      arabicVoice = null;
    }
  }

  function initVoices(onUpdate) {
    if (!('speechSynthesis' in window)) return;
    detectArabicVoice();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        const had = !!arabicVoice;
        detectArabicVoice();
        if (had !== !!arabicVoice && typeof onUpdate === 'function') {
          onUpdate();
        }
      });
    }
  }

  function stopSpeaking() {
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch (e) {}
    speaking = false;
  }

  function speakText(text) {
    if (!arabicVoice || !('speechSynthesis' in window)) return;
    try {
      stopSpeaking();
      const utt = new SpeechSynthesisUtterance(text);
      utt.voice = arabicVoice;
      utt.lang = arabicVoice.lang || 'ar-EG';
      utt.rate = 0.94;
      utt.onend = () => {
        speaking = false;
        syncSpeakBtn();
      };
      utt.onerror = () => {
        speaking = false;
        syncSpeakBtn();
      };
      speaking = true;
      syncSpeakBtn();
      window.speechSynthesis.speak(utt);
    } catch (e) {
      speaking = false;
    }
  }

  function syncSpeakBtn() {
    const btn = document.querySelector('[data-cook-action="speak"]');
    if (!btn) return;
    btn.classList.toggle('is-active', speaking);
    const label = btn.querySelector('.cook-util-label');
    if (label) label.textContent = speaking ? 'وقف الصوت' : 'اسمع الخطوة';
  }

  async function requestWakeLock() {
    if (!('wakeLock' in navigator)) return false;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => {
        if (!wakeWanted) syncWakeBtn();
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  async function releaseWakeLock() {
    try {
      if (wakeLock) {
        await wakeLock.release();
        wakeLock = null;
      }
    } catch (e) {
      wakeLock = null;
    }
  }

  function syncWakeBtn() {
    const btn = document.querySelector('[data-cook-action="wake"]');
    if (!btn) return;
    btn.classList.toggle('is-active', wakeWanted);
    btn.setAttribute('aria-pressed', wakeWanted ? 'true' : 'false');
    const label = btn.querySelector('.cook-util-label');
    if (label) label.textContent = wakeWanted ? 'الشاشة صاحية' : 'خلي الشاشة منورة';
  }

  function handleVisibilityWake() {
    if (!document.hidden && wakeWanted && session && session.phase === 'step') {
      requestWakeLock();
    }
  }

  function saveResume() {
    if (!session || session.phase === 'done') return;
    NEB.utils.setJSON(RESUME_KEY, {
      recipeId: session.recipe.id,
      recipeName: session.recipe.name,
      stepIndex: session.stepIndex,
      phase: session.phase,
      totalSteps: session.recipe.steps.length,
      doubled: !!session.doubled,
      timestampMs: Date.now()
    });
  }

  function getResumeInfo() {
    const data = NEB.utils.getJSON(RESUME_KEY, null);
    if (!data || !data.recipeId || !data.timestampMs) return null;
    if (Date.now() - data.timestampMs > RESUME_TTL_MS) {
      clearResume();
      return null;
    }
    return data;
  }

  function clearResume() {
    try {
      localStorage.removeItem(RESUME_KEY);
    } catch (e) {}
  }

  function start(recipe, opts = {}) {
    stopSpeaking();
    const startPhase = opts.phase || 'prep';
    const startStep = Math.max(0, Math.min(opts.stepIndex || 0, recipe.steps.length - 1));
    session = {
      recipe,
      doubled: !!opts.doubled,
      phase: startPhase,
      stepIndex: startStep,
      checkedTools: new Set(),
      checkedIngs: new Set(),
      showAllIngs: false
    };
    if (startPhase !== 'done') saveResume();
    return session;
  }

  function exitSession() {
    stopSpeaking();
    wakeWanted = false;
    releaseWakeLock();
    session = null;
  }

  function getRelevantIngredients(recipe, stepText, ingMap, doubled) {
    const normStep = NEB.utils.normalizeArabic(stepText);
    const matches = [];
    const ings = recipe.ingredients || [];
    for (let i = 0; i < ings.length; i++) {
      const row = ings[i];
      const text = doubled && row.text2 ? row.text2 : row.text;
      let hit = false;
      if (row.id && ingMap[row.id]) {
        const ing = ingMap[row.id];
        const terms = [ing.name];
        if (ing.other_search_words) {
          ing.other_search_words.split(' ').forEach((w) => {
            if (w && /[\u0600-\u06FF]/.test(w)) terms.push(w);
          });
        }
        // Check significant words in ingredient name too (e.g. "لحمة", "فلفل")
        ing.name.split(' ').forEach((w) => {
          if (w.length >= 3) terms.push(w);
        });
        hit = terms.some((term) => {
          const nt = NEB.utils.normalizeArabic(term);
          return nt.length >= 2 && normStep.includes(nt);
        });
      } else {
        // Common staples mentioned without id
        const stapleKeywords = ['ملح', 'زيت', 'سكر', 'فلفل', 'كمون', 'ميه', 'مية', 'بهارات'];
        const normRow = NEB.utils.normalizeArabic(row.text);
        hit = stapleKeywords.some((kw) => {
          const nkw = NEB.utils.normalizeArabic(kw);
          return normRow.includes(nkw) && normStep.includes(nkw);
        });
      }
      if (hit) matches.push(text);
    }
    return matches;
  }

  function stepMentionsSafety(stepText) {
    const n = NEB.utils.normalizeArabic(stepText);
    return (
      n.includes('اغسل ايديك') ||
      n.includes('لون وردي') ||
      n.includes('نيه') ||
      n.includes('نيئه') ||
      n.includes('صابون')
    );
  }

  function render(container, ctx) {
    if (!session) return;
    const u = NEB.utils;
    const r = session.recipe;
    const settings = ctx.settings;
    const ingMap = ctx.ingMap;
    const showPhotos = u.featureOn(settings, 'photos');
    const showTimers = u.featureOn(settings, 'timers');
    const showReadAloud = u.featureOn(settings, 'readAloud') && !!arabicVoice;
    const showWake = u.featureOn(settings, 'keepAwake') && ('wakeLock' in navigator);
    const showFav = u.featureOn(settings, 'favorites');

    if (session.phase === 'prep') {
      const servesNum = session.doubled ? r.serves * 2 : r.serves;
      const prepHtml = (r.prep && r.prep.length)
        ? `
          <div class="cook-section">
            <h2 class="cook-sec-title">${u.icon('clock')} قبلها بوقت</h2>
            <ul class="plain-list">
              ${r.prep.map((p) => `<li>${u.escapeHtml(p)}</li>`).join('')}
            </ul>
          </div>`
        : '';

      const toolsHtml = (r.tools && r.tools.length)
        ? `
          <div class="cook-section">
            <h2 class="cook-sec-title">${u.icon('list')} الأدوات</h2>
            <div class="check-list">
              ${r.tools.map((tool, i) => {
                const checked = session.checkedTools.has(i);
                return `
                  <button type="button" class="check-row${checked ? ' is-checked' : ''}" data-cook-action="toggle-tool" data-idx="${i}" aria-pressed="${checked}">
                    <span class="check-box">${checked ? u.icon('check') : ''}</span>
                    <span class="check-label">${u.escapeHtml(tool)}</span>
                  </button>`;
              }).join('')}
            </div>
          </div>`
        : '';

      const ingHtml = `
        <div class="cook-section">
          <h2 class="cook-sec-title">${u.icon('basket')} ${u.escapeHtml(u.phrase('prepCheck', { n: u.formatServes(servesNum, true) }))}</h2>
          <div class="check-list">
            ${(r.ingredients || []).map((row, i) => {
              const checked = session.checkedIngs.has(i);
              const txt = session.doubled && row.text2 ? row.text2 : row.text;
              return `
                <button type="button" class="check-row${checked ? ' is-checked' : ''}" data-cook-action="toggle-ing" data-idx="${i}" aria-pressed="${checked}">
                  <span class="check-box">${checked ? u.icon('check') : ''}</span>
                  <span class="check-label">${u.escapeHtml(txt)}</span>
                </button>`;
            }).join('')}
          </div>
        </div>`;

      container.innerHTML = `
        <div class="view cook-view">
          <header class="sub-header">
            <button type="button" class="icon-btn back-btn" data-cook-action="leave" aria-label="رجوع">
              ${u.icon('back')}
              <span>رجوع</span>
            </button>
            <h1 class="sub-title">${u.escapeHtml(r.name)}</h1>
            <div class="header-spacer"></div>
          </header>

          <main class="cook-main">
            <div class="cook-prep-intro">
              <p class="cook-kicker">${u.escapeHtml(u.phrase('prepTitle'))}</p>
              <p class="muted-note">
                ${session.doubled ? 'الكمية مضاعفة · ' : ''}${u.escapeHtml(u.formatDuration(session.doubled && r.time2 ? r.time2 : r.time))} · ${u.escapeHtml(u.formatServes(servesNum, true))}
              </p>
            </div>
            ${prepHtml}
            ${toolsHtml}
            ${ingHtml}
          </main>

          <div class="cook-footer">
            <button type="button" class="btn btn-primary btn-block" data-cook-action="start-steps">
              ${u.escapeHtml(u.phrase('allDone'))}
            </button>
          </div>
        </div>
      `;
      return;
    }

    if (session.phase === 'step') {
      const steps = r.steps || [];
      const idx = session.stepIndex;
      const step = steps[idx];
      const total = steps.length;
      const pct = Math.round(((idx + 1) / total) * 100);
      const relevant = getRelevantIngredients(r, step.t, ingMap, session.doubled);
      const isLast = idx === total - 1;
      const stepTimers = NEB.timers.getTimersForStep(r.id, idx);
      const runningHere = stepTimers.find((t) => !t.fired);

      let timerHtml = '';
      if (showTimers) {
        if (step.opts && step.opts.length) {
          timerHtml = `
            <div class="cook-timers">
              <p class="cook-mini-title">${u.icon('clock')} عداد الوقت للخطوة دي</p>
              <div class="timer-opts-grid">
                ${step.opts.map((mins, oi) => {
                  const lbl = (step.optLabels && step.optLabels[oi]) || '';
                  const durText = u.formatDuration(mins);
                  return `
                    <button type="button" class="btn btn-timer btn-timer-opt" data-cook-action="start-timer" data-min="${mins}" data-label="${u.escapeHtml(lbl ? `${lbl} (${durText})` : durText)}">
                      <span class="timer-opt-top">${u.icon('play')}<span>${u.escapeHtml(lbl || 'ابدأ')}</span></span>
                      <span class="timer-opt-dur">${u.escapeHtml(durText)}</span>
                    </button>`;
                }).join('')}
              </div>
            </div>`;
        } else if (step.min) {
          const durText = u.formatDuration(step.min);
          timerHtml = `
            <div class="cook-timers">
              <p class="cook-mini-title">${u.icon('clock')} عداد الوقت للخطوة دي</p>
              <button type="button" class="btn btn-timer btn-block" data-cook-action="start-timer" data-min="${step.min}" data-label="${u.escapeHtml(durText)}">
                ${u.icon('play')}
                <span>ابدأ عداد — ${u.escapeHtml(durText)}</span>
              </button>
            </div>`;
        }
        if (runningHere) {
          timerHtml += `
            <div class="inline-timer-status" data-inline-timer-id="${u.escapeHtml(runningHere.id)}">
              <div class="its-left">
                ${u.icon('clock')}
                <span>${u.escapeHtml(runningHere.label)}</span>
              </div>
              <strong class="its-clock" dir="ltr">${u.formatClock(NEB.timers.getRemainingSec(runningHere))}</strong>
            </div>`;
        }
      }

      const relevantHtml = relevant.length
        ? `
          <div class="cook-amounts">
            <p class="cook-mini-title">${u.icon('basket')} المقادير في الخطوة دي</p>
            <ul class="amount-list">
              ${relevant.map((txt) => `<li>${u.escapeHtml(txt)}</li>`).join('')}
            </ul>
          </div>`
        : '';

      const safetyHtml = (r.safety && stepMentionsSafety(step.t))
        ? `
          <div class="safety-callout">
            ${u.icon('warn')}
            <p>${u.escapeHtml(r.safety)}</p>
          </div>`
        : '';

      const allIngDrawer = session.showAllIngs
        ? `
          <div class="cook-all-ings">
            <ul class="amount-list">
              ${(r.ingredients || []).map((row) => `<li>${u.escapeHtml(session.doubled && row.text2 ? row.text2 : row.text)}</li>`).join('')}
            </ul>
          </div>`
        : '';

      container.innerHTML = `
        <div class="view cook-view">
          <header class="sub-header">
            <button type="button" class="icon-btn back-btn" data-cook-action="leave" aria-label="رجوع">
              ${u.icon('back')}
              <span>رجوع</span>
            </button>
            <div class="cook-progress-meta">
              <span class="cook-dish-mini">${u.escapeHtml(r.name)}</span>
              <span class="cook-step-count">الخطوة ${u.toArabicDigits(idx + 1)} من ${u.toArabicDigits(total)}</span>
            </div>
            <button type="button" class="icon-btn" data-cook-action="show-fixes" aria-label="حصلت مشكلة؟">
              ${u.icon('help')}
            </button>
          </header>

          <div class="progress-track" role="progressbar" aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="${idx + 1}">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>

          <main class="cook-main cook-step-main">
            <div class="step-big-num">${u.toArabicDigits(idx + 1)}</div>
            <p class="step-big-text">${u.escapeHtml(step.t)}</p>

            ${safetyHtml}
            ${relevantHtml}
            ${timerHtml}

            <div class="cook-utils">
              ${showReadAloud ? `
                <button type="button" class="util-btn${speaking ? ' is-active' : ''}" data-cook-action="speak">
                  ${u.icon('sound')}
                  <span class="cook-util-label">${speaking ? 'وقف الصوت' : 'اسمع الخطوة'}</span>
                </button>` : ''}
              ${showWake ? `
                <button type="button" class="util-btn${wakeWanted ? ' is-active' : ''}" data-cook-action="wake" aria-pressed="${wakeWanted}">
                  ${u.icon('tip')}
                  <span class="cook-util-label">${wakeWanted ? 'الشاشة صاحية' : 'خلي الشاشة منورة'}</span>
                </button>` : ''}
              <button type="button" class="util-btn" data-cook-action="toggle-all-ings" aria-expanded="${session.showAllIngs}">
                ${u.icon('basket')}
                <span>${session.showAllIngs ? 'اخفي المقادير' : 'كل المقادير'}</span>
              </button>
              <button type="button" class="util-btn" data-cook-action="show-fixes">
                ${u.icon('help')}
                <span>حصلت مشكلة؟</span>
              </button>
            </div>
            ${allIngDrawer}
          </main>

          <div class="cook-footer cook-nav-footer">
            <button type="button" class="btn btn-outline" data-cook-action="prev">
              ${idx === 0 ? 'التجهيز' : 'السابقة'}
            </button>
            <button type="button" class="btn btn-primary btn-grow" data-cook-action="next">
              ${isLast ? 'خلصت' : 'الخطوة الجاية'}
            </button>
          </div>
        </div>
      `;
      return;
    }

    // Finish phase
    const fav = showFav && callbacks.isFav && callbacks.isFav(r.id);
    const shareText = `عملت ${r.name} النهاردة من تطبيق ناكل ايه بكرا`;
    container.innerHTML = `
      <div class="view cook-view cook-finish-view">
        <header class="sub-header">
          <button type="button" class="icon-btn back-btn" data-cook-action="finish-home" aria-label="رجوع">
            ${u.icon('back')}
            <span>الرئيسية</span>
          </button>
          <div class="header-spacer"></div>
          <div class="header-spacer"></div>
        </header>

        <main class="finish-main">
          ${showPhotos ? `
            <div class="finish-photo-wrap">
              <img src="../img/nakol-eh-bokra_dish_${u.escapeHtml(r.id)}.webp" alt="${u.escapeHtml(r.name)}" class="finish-photo" onerror="this.parentElement.style.display='none'">
            </div>` : ''}
          <h1 class="finish-title">بالهنا والشفا</h1>
          <p class="finish-sub">${u.escapeHtml(u.phrase('readyToShare', { name: r.name }))}</p>

          <div class="finish-actions">
            ${showFav ? `
              <button type="button" class="btn btn-outline btn-block" data-cook-action="toggle-fav">
                ${u.icon(fav ? 'heartOn' : 'heart')}
                <span>${fav ? 'محفوظة في المفضلة' : 'احفظها في المفضلة'}</span>
              </button>` : ''}
            <a class="btn btn-olive btn-block" href="${u.escapeHtml(u.buildWhatsAppUrl(shareText))}" target="_blank" rel="noopener noreferrer">
              ${u.icon('share')}
              <span>ابعت لحد على واتساب</span>
            </a>
            <button type="button" class="btn btn-primary btn-block" data-cook-action="finish-home">
              <span>يلا نطبخ حاجة تانية</span>
            </button>
          </div>
        </main>
      </div>
    `;
  }

  function updateInlineTimer() {
    if (!session || session.phase !== 'step') return;
    const el = document.querySelector('[data-inline-timer-id]');
    if (!el) return;
    const id = el.getAttribute('data-inline-timer-id');
    const t = NEB.timers.getAll().find((x) => x.id === id);
    if (!t || t.fired) {
      el.remove();
      return;
    }
    const clk = el.querySelector('.its-clock');
    if (clk) clk.textContent = NEB.utils.formatClock(NEB.timers.getRemainingSec(t));
  }

  function confirmWithTimerIfNeeded(kind, onProceed) {
    if (!session) {
      onProceed();
      return;
    }
    const active = NEB.timers.hasActiveTimer(session.recipe.id);
    if (!active) {
      onProceed();
      return;
    }
    const info = NEB.timers.getActiveSummary(session.recipe.id);
    const u = NEB.utils;
    if (kind === 'finish') {
      callbacks.openConfirm({
        title: 'فيه عداد شغال',
        message: u.phrase('confirmFinishTimer', { info }),
        confirmText: 'أيوة خلص',
        cancelText: 'لسه',
        onConfirm: () => {
          NEB.timers.stopTimersForRecipe(session.recipe.id);
          onProceed();
        }
      });
    } else if (kind === 'leave') {
      callbacks.openConfirm({
        title: 'العداد لسه شغال',
        message: u.phrase('confirmLeaveTimer', { info }),
        confirmText: 'اخرج وكمل العداد',
        cancelText: 'استنى هنا',
        onConfirm: onProceed,
        onCancel: () => {
          if (callbacks.onCancelLeave) callbacks.onCancelLeave();
        }
      });
    } else {
      callbacks.openConfirm({
        title: 'العداد لسه شغال',
        message: u.phrase('confirmLeaveTimer', { info }),
        confirmText: 'كمّل',
        cancelText: 'استنى هنا',
        onConfirm: onProceed
      });
    }
  }

  function handleAction(ev, rerender) {
    const btn = ev.target.closest('[data-cook-action]');
    if (!btn || !session) return false;
    const action = btn.getAttribute('data-cook-action');
    const r = session.recipe;
    const u = NEB.utils;

    if (action === 'toggle-tool') {
      const idx = Number(btn.getAttribute('data-idx'));
      if (session.checkedTools.has(idx)) session.checkedTools.delete(idx);
      else session.checkedTools.add(idx);
      rerender();
      return true;
    }
    if (action === 'toggle-ing') {
      const idx = Number(btn.getAttribute('data-idx'));
      if (session.checkedIngs.has(idx)) session.checkedIngs.delete(idx);
      else session.checkedIngs.add(idx);
      rerender();
      return true;
    }
    if (action === 'start-steps') {
      session.phase = 'step';
      saveResume();
      rerender();
      window.scrollTo(0, 0);
      return true;
    }
    if (action === 'prev') {
      stopSpeaking();
      const goPrev = () => {
        if (session.stepIndex > 0) {
          session.stepIndex--;
          session.showAllIngs = false;
          saveResume();
        } else {
          session.phase = 'prep';
          saveResume();
        }
        rerender();
        window.scrollTo(0, 0);
      };
      if (session.stepIndex > 0) {
        confirmWithTimerIfNeeded('step', goPrev);
      } else {
        goPrev();
      }
      return true;
    }
    if (action === 'next') {
      stopSpeaking();
      const isLast = session.stepIndex >= r.steps.length - 1;
      if (isLast) {
        confirmWithTimerIfNeeded('finish', () => {
          session.phase = 'done';
          clearResume();
          wakeWanted = false;
          releaseWakeLock();
          rerender();
          window.scrollTo(0, 0);
        });
      } else {
        confirmWithTimerIfNeeded('step', () => {
          session.stepIndex++;
          session.showAllIngs = false;
          saveResume();
          rerender();
          window.scrollTo(0, 0);
        });
      }
      return true;
    }
    if (action === 'start-timer') {
      const mins = Number(btn.getAttribute('data-min')) || 1;
      const lbl = btn.getAttribute('data-label') || u.formatDuration(mins);
      NEB.timers.startTimer({
        recipeId: r.id,
        recipeName: r.name,
        stepIndex: session.stepIndex,
        totalSteps: r.steps.length,
        label: `الخطوة ${u.toArabicDigits(session.stepIndex + 1)}: ${lbl}`,
        minutes: mins
      });
      callbacks.showToast('العداد بدأ وهنفكرك لما يخلص');
      rerender();
      return true;
    }
    if (action === 'speak') {
      if (speaking) {
        stopSpeaking();
        syncSpeakBtn();
      } else {
        speakText(r.steps[session.stepIndex].t);
      }
      return true;
    }
    if (action === 'wake') {
      wakeWanted = !wakeWanted;
      if (wakeWanted) requestWakeLock();
      else releaseWakeLock();
      syncWakeBtn();
      return true;
    }
    if (action === 'toggle-all-ings') {
      session.showAllIngs = !session.showAllIngs;
      rerender();
      return true;
    }
    if (action === 'show-fixes') {
      callbacks.openFixesSheet(r);
      return true;
    }
    if (action === 'toggle-fav') {
      if (callbacks.toggleFav) callbacks.toggleFav(r.id);
      rerender();
      return true;
    }
    if (action === 'leave') {
      confirmWithTimerIfNeeded('leave', () => {
        saveResume();
        exitSession();
        if (callbacks.onLeaveCook) callbacks.onLeaveCook();
      });
      return true;
    }
    if (action === 'finish-home') {
      exitSession();
      if (callbacks.onFinishHome) callbacks.onFinishHome();
      return true;
    }
    return false;
  }

  function init(cbs) {
    callbacks = cbs || {};
    initVoices(() => {
      if (session && session.phase === 'step' && callbacks.rerender) {
        callbacks.rerender();
      }
    });
    document.addEventListener('visibilitychange', handleVisibilityWake);
  }

  NEB.cook = {
    init,
    start,
    exitSession,
    render,
    handleAction,
    updateInlineTimer,
    confirmLeave: (onProceed) => confirmWithTimerIfNeeded('leave', onProceed),
    getSession: () => session,
    getResumeInfo,
    clearResume,
    hasArabicVoice: () => !!arabicVoice
  };
})(window.NEB);
