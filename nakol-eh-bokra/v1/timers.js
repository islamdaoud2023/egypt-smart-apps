'use strict';

window.NEB = window.NEB || {};

(function (NEB) {
  const STORAGE_KEY = 'nakol-eh-bokra:timers';
  const NOTIF_ASKED_KEY = 'nakol-eh-bokra:notif_asked';
  let timers = [];
  let intervalId = null;
  let audioCtx = null;
  let onOpenStep = null;
  let onTick = null;
  let onAlert = null;
  let rootEl = null;

  function load() {
    const raw = NEB.utils.getJSON(STORAGE_KEY, []);
    timers = Array.isArray(raw) ? raw.filter((t) => t && t.id && t.durationSec > 0) : [];
  }

  function save() {
    NEB.utils.setJSON(STORAGE_KEY, timers);
  }

  function getRemainingSec(t) {
    if (t.paused) return Math.max(0, Math.ceil(t.remainingSecWhenPaused || 0));
    if (t.fired) return 0;
    return Math.max(0, Math.ceil((t.endTimeMs - Date.now()) / 1000));
  }

  function unlockAudio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
    } catch (e) {}
  }

  function playChime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      const now = audioCtx.currentTime;
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.22);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.22);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.22 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.22 + 0.75);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.22);
        osc.stop(now + idx * 0.22 + 0.8);
      });
    } catch (e) {}
  }

  function maybeRequestNotificationPermission() {
    try {
      if (localStorage.getItem(NOTIF_ASKED_KEY)) return;
      localStorage.setItem(NOTIF_ASKED_KEY, '1');
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    } catch (e) {}
  }

  function sendNotification(t) {
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        const title = `الوقت خلص: ${t.recipeName}`;
        const body = t.label || `الخطوة ${NEB.utils.toArabicDigits(t.stepIndex + 1)}`;
        new Notification(title, {
          body,
          icon: '../icons/icon-192.png',
          tag: `neb-timer-${t.id}`
        });
      }
    } catch (e) {}
  }

  function fireTimer(t) {
    t.fired = true;
    t.paused = false;
    t.remainingSecWhenPaused = 0;
    save();
    playChime();
    try {
      if (navigator.vibrate) navigator.vibrate([240, 100, 240, 100, 320]);
    } catch (e) {}
    if (document.hidden) sendNotification(t);
    if (typeof onAlert === 'function') onAlert(t);
  }

  function checkTimers() {
    let changed = false;
    for (let i = 0; i < timers.length; i++) {
      const t = timers[i];
      if (!t.paused && !t.fired && getRemainingSec(t) <= 0) {
        fireTimer(t);
        changed = true;
      }
    }
    renderBar();
    if (typeof onTick === 'function') onTick(timers.slice());
    if (changed) save();
  }

  function ensureTicker() {
    if (intervalId) return;
    intervalId = setInterval(() => {
      if (!timers.length) {
        clearInterval(intervalId);
        intervalId = null;
        return;
      }
      checkTimers();
    }, 500);
  }

  function startTimer(opts) {
    unlockAudio();
    maybeRequestNotificationPermission();
    const minutes = Number(opts.minutes) || 1;
    const durationSec = Math.round(minutes * 60);
    const id = `${opts.recipeId}:${opts.stepIndex}:${opts.label || ''}:${Date.now()}`;
    const existingIdx = timers.findIndex(
      (x) => x.recipeId === opts.recipeId && x.stepIndex === opts.stepIndex && !x.fired
    );
    if (existingIdx !== -1) {
      timers.splice(existingIdx, 1);
    }
    const timer = {
      id,
      recipeId: opts.recipeId,
      recipeName: opts.recipeName,
      stepIndex: opts.stepIndex,
      totalSteps: opts.totalSteps || 1,
      label: opts.label || `الخطوة ${NEB.utils.toArabicDigits(opts.stepIndex + 1)}`,
      durationSec,
      endTimeMs: Date.now() + durationSec * 1000,
      remainingSecWhenPaused: durationSec,
      paused: false,
      fired: false
    };
    timers.push(timer);
    save();
    renderBar();
    ensureTicker();
    if (typeof onTick === 'function') onTick(timers.slice());
    return timer;
  }

  function togglePause(id) {
    const t = timers.find((x) => x.id === id);
    if (!t || t.fired) return;
    if (t.paused) {
      unlockAudio();
      t.paused = false;
      t.endTimeMs = Date.now() + (t.remainingSecWhenPaused || 1) * 1000;
    } else {
      t.remainingSecWhenPaused = getRemainingSec(t);
      t.paused = true;
    }
    save();
    renderBar();
    if (typeof onTick === 'function') onTick(timers.slice());
  }

  function stopTimer(id) {
    timers = timers.filter((x) => x.id !== id);
    save();
    renderBar();
    if (typeof onTick === 'function') onTick(timers.slice());
  }

  function stopTimersForRecipe(recipeId) {
    timers = timers.filter((x) => x.recipeId !== recipeId);
    save();
    renderBar();
    if (typeof onTick === 'function') onTick(timers.slice());
  }

  function dismissFinished(id) {
    stopTimer(id);
  }

  function hasActiveTimer(recipeId) {
    return timers.some((t) => (!recipeId || t.recipeId === recipeId) && !t.fired);
  }

  function getTimersForStep(recipeId, stepIndex) {
    return timers.filter((t) => t.recipeId === recipeId && t.stepIndex === stepIndex);
  }

  function getActiveSummary(recipeId) {
    const list = timers.filter((t) => (!recipeId || t.recipeId === recipeId) && !t.fired);
    if (!list.length) return '';
    const primary = list[0];
    return `${NEB.utils.formatClock(getRemainingSec(primary))} — ${primary.label}`;
  }

  function getDisplayTimer() {
    if (!timers.length) return null;
    const fired = timers.find((t) => t.fired);
    if (fired) return fired;
    return timers.slice().sort((a, b) => getRemainingSec(a) - getRemainingSec(b))[0];
  }

  function renderBar() {
    if (!rootEl) return;
    if (!timers.length) {
      rootEl.innerHTML = '';
      document.body.classList.remove('has-timer-bar');
      return;
    }
    document.body.classList.add('has-timer-bar');
    const t = getDisplayTimer();
    const rem = getRemainingSec(t);
    const extraCount = timers.length - 1;
    const u = NEB.utils;
    const statusText = t.fired
      ? 'خلص الوقت'
      : t.paused
        ? 'متوقف مؤقتًا'
        : t.label;

    rootEl.innerHTML = `
      <div class="floating-timer${t.fired ? ' is-fired' : ''}${t.paused ? ' is-paused' : ''}" role="region" aria-label="عداد الطبخ">
        <button type="button" class="ft-open" data-ft-action="open" data-ft-id="${u.escapeHtml(t.id)}" aria-label="ارجع للعداد">
          <span class="ft-icon">${u.icon(t.fired ? 'bell' : 'clock')}</span>
          <span class="ft-text">
            <span class="ft-title">${u.escapeHtml(t.recipeName)}${extraCount > 0 ? ` (+${u.toArabicDigits(extraCount)})` : ''}</span>
            <span class="ft-sub">${u.escapeHtml(statusText)}</span>
          </span>
          <span class="ft-time" dir="ltr">${t.fired ? '٠٠:٠٠' : u.formatClock(rem)}</span>
        </button>
        <div class="ft-actions">
          ${t.fired ? `
            <button type="button" class="ft-btn ft-done-btn" data-ft-action="stop" data-ft-id="${u.escapeHtml(t.id)}">تمام</button>
          ` : `
            <button type="button" class="ft-btn" data-ft-action="pause" data-ft-id="${u.escapeHtml(t.id)}" aria-label="${t.paused ? 'كمّل العداد' : 'وقف مؤقت'}">
              ${t.paused ? 'كمّل' : 'إيقاف'}
            </button>
            <button type="button" class="ft-btn ft-stop" data-ft-action="stop" data-ft-id="${u.escapeHtml(t.id)}" aria-label="وقف العداد">
              ${u.icon('x')}
            </button>
          `}
        </div>
      </div>
    `;
  }

  function handleBarClick(ev) {
    const btn = ev.target.closest('[data-ft-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-ft-action');
    const id = btn.getAttribute('data-ft-id');
    const t = timers.find((x) => x.id === id);
    if (!t) return;
    if (action === 'open' && typeof onOpenStep === 'function') {
      onOpenStep(t.recipeId, t.stepIndex);
    } else if (action === 'pause') {
      togglePause(id);
    } else if (action === 'stop') {
      stopTimer(id);
    }
  }

  function init(opts = {}) {
    rootEl = document.getElementById('timer-bar-root');
    onOpenStep = opts.onOpenStep || null;
    onTick = opts.onTick || null;
    onAlert = opts.onAlert || null;
    if (rootEl) {
      rootEl.addEventListener('click', handleBarClick);
    }
    load();
    if (timers.length) {
      checkTimers();
      ensureTicker();
    } else {
      renderBar();
    }
  }

  NEB.timers = {
    init,
    startTimer,
    togglePause,
    stopTimer,
    stopTimersForRecipe,
    dismissFinished,
    hasActiveTimer,
    getActiveSummary,
    getTimersForStep,
    getRemainingSec,
    getAll: () => timers.slice()
  };
})(window.NEB);
