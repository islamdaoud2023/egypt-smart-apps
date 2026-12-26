'use strict';

window.NEB = window.NEB || {};

(function (NEB) {
  const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  const OVR_PREFIX = 'nakol-eh-bokra:admin_override:';
  const CACHE_PREFIX = 'nakol-eh-bokra:cache:';
  const TONE_KEY = 'nakol-eh-bokra:tone';
  const APK_KEY = 'nakol-eh-bokra:apk';
  const DATA_FILES = [
    'app-settings.json',
    'ingredients.json',
    'recipes.json',
    'lookups.json',
    'interface-wording.json'
  ];

  function toArabicDigits(val) {
    return String(val).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)]);
  }

  function formatNumber(n) {
    const num = Math.round(Number(n) || 0);
    const sign = num < 0 ? '-' : '';
    const s = Math.abs(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
    return sign + toArabicDigits(s);
  }

  function formatPrice(n) {
    if (n === null || n === undefined || Number.isNaN(Number(n))) {
      return 'لسه بنتأكد منها';
    }
    return `${formatNumber(n)} جنيه`;
  }

  function formatServes(n, withPrefix = false) {
    const count = Number(n) || 0;
    if (count === 1) return withPrefix ? 'لفرد واحد' : 'فرد واحد';
    if (count === 2) return withPrefix ? 'لفردين' : 'فردين';
    return withPrefix ? `لـ${toArabicDigits(count)} أفراد` : `${toArabicDigits(count)} أفراد`;
  }

  function formatMinutesPart(m) {
    if (m === 1) return 'دقيقة';
    if (m === 2) return 'دقيقتين';
    if (m >= 3 && m <= 10) return `${toArabicDigits(m)} دقايق`;
    return `${toArabicDigits(m)} دقيقة`;
  }

  function formatDuration(minutes) {
    const m = Math.round(Number(minutes) || 0);
    if (m <= 0) return '—';
    if (m < 60) return formatMinutesPart(m);
    const h = Math.floor(m / 60);
    const rem = m % 60;
    const hText = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${toArabicDigits(h)} ساعات`;
    if (rem === 0) return hText;
    if (rem === 15) return `${hText} وربع`;
    if (rem === 30) return `${hText} ونص`;
    return `${hText} و${formatMinutesPart(rem)}`;
  }

  function formatReadyCount(n) {
    if (n === 0) return 'مفيش أكلات جاهزة';
    if (n === 1) return 'أكلة واحدة جاهزة';
    if (n === 2) return 'أكلتين جاهزين';
    if (n >= 3 && n <= 10) return `${toArabicDigits(n)} أكلات جاهزة`;
    return `${formatNumber(n)} أكلة جاهزة`;
  }

  function formatDishCount(n) {
    if (n === 1) return 'أكلة واحدة';
    if (n === 2) return 'أكلتين';
    if (n >= 3 && n <= 10) return `${toArabicDigits(n)} أكلات`;
    return `${formatNumber(n)} أكلة`;
  }

  function formatClock(totalSec) {
    const s = Math.max(0, Math.ceil(totalSec));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    const pad = (x) => String(x).padStart(2, '0');
    const out = hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
    return toArabicDigits(out);
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function icon(name, extraClass = '') {
    const cls = extraClass ? ` ${extraClass}` : '';
    if (name === 'heartOn' || name === 'check') {
      return `<img class="ico-img${cls}" src="../line-icons/${name}.svg" alt="" aria-hidden="true">`;
    }
    return `<span class="ico${cls}" style="--ico-url:url('../line-icons/${name}.svg')" aria-hidden="true"></span>`;
  }

  function normalizeArabic(text) {
    if (!text) return '';
    return String(text)
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isEditDistanceLe1(a, b) {
    if (a === b) return true;
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    if (la === lb) {
      let diff = 0;
      for (let i = 0; i < la; i++) {
        if (a[i] !== b[i]) {
          diff++;
          if (diff > 1) return false;
        }
      }
      return diff === 1;
    }
    const shorter = la < lb ? a : b;
    const longer = la < lb ? b : a;
    let i = 0;
    let j = 0;
    let skipped = false;
    while (i < shorter.length && j < longer.length) {
      if (shorter[i] === longer[j]) {
        i++;
        j++;
      } else {
        if (skipped) return false;
        skipped = true;
        j++;
      }
    }
    return true;
  }

  function tokenMatchesText(qToken, normTarget, targetTokens) {
    if (!qToken) return true;
    if (normTarget.includes(qToken)) return true;
    // Strip leading "ال" for looser Arabic matching (e.g. "الفراخ" -> "فراخ")
    const stripped = qToken.length > 3 && qToken.startsWith('ال') ? qToken.slice(2) : qToken;
    if (stripped !== qToken && normTarget.includes(stripped)) return true;
    if (stripped.length >= 3) {
      for (let i = 0; i < targetTokens.length; i++) {
        const t = targetTokens[i];
        const tStripped = t.length > 3 && t.startsWith('ال') ? t.slice(2) : t;
        if (isEditDistanceLe1(stripped, t) || isEditDistanceLe1(stripped, tStripped)) {
          return true;
        }
        if (qToken !== stripped && isEditDistanceLe1(qToken, t)) {
          return true;
        }
      }
    }
    return false;
  }

  function matchesQuery(rawQuery, searchBlob) {
    const qNorm = normalizeArabic(rawQuery);
    if (!qNorm) return true;
    const normBlob = normalizeArabic(searchBlob);
    if (normBlob.includes(qNorm)) return true;
    const qTokens = qNorm.split(' ').filter(Boolean);
    const tTokens = normBlob.split(' ').filter(Boolean);
    return qTokens.every((qt) => tokenMatchesText(qt, normBlob, tTokens));
  }

  function buildIngredientSearchBlob(ing) {
    return [ing.name, ing.other_search_words || '', ing.shop_search || '', ing.id || ''].join(' ');
  }

  function buildRecipeSearchBlob(recipe, lookups, ingMap) {
    const mealLabel = (lookups && lookups.meals && lookups.meals[recipe.meal]) || '';
    const ingBits = [];
    const ids = (recipe.need || []).concat(recipe.extra || []);
    for (let i = 0; i < ids.length; i++) {
      const it = ingMap && ingMap[ids[i]];
      if (it) ingBits.push(it.name, it.other_search_words || '', it.id || '');
    }
    return [
      recipe.name,
      recipe.about || '',
      recipe.id || '',
      recipe.meal || '',
      mealLabel,
      ingBits.join(' ')
    ].join(' ');
  }

  function getJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function setJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  function isApkMode() {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('apk') === '1') {
        sessionStorage.setItem(APK_KEY, '1');
      }
      return sessionStorage.getItem(APK_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function getTone() {
    try {
      const v = localStorage.getItem(TONE_KEY);
      if (v === 'female' || v === 'male' || v === 'neutral') return v;
    } catch (e) {}
    return 'neutral';
  }

  function setTone(tone) {
    try {
      localStorage.setItem(TONE_KEY, tone);
    } catch (e) {}
  }

  // Tone helper: gender-neutral Egyptian Arabic by default, cleanly switchable for women/men.
  const PHRASES = {
    homeSubtitle: {
      neutral: 'اختيار الحاجات الموجودة في المطبخ بيجيبلكم الأكلات المناسبة.',
      female: 'دوسي على الحاجات الموجودة، وإحنا نقولك نطبخ إيه.',
      male: 'دوس على الحاجات الموجودة، وإحنا نقولك نطبخ إيه.'
    },
    chooseHint: {
      neutral: 'اضغطوا على الحاجات الموجودة فوق',
      female: 'اختاري الحاجات اللي عندك من فوق',
      male: 'اختار الحاجات اللي عندك من فوق'
    },
    resultsTitle: {
      neutral: 'نطبخ إيه؟',
      female: 'نطبخ إيه؟',
      male: 'نطبخ إيه؟'
    },
    canCookNow: {
      neutral: 'تقدروا تطبخوا دلوقتي',
      female: 'تقدري تطبخي دلوقتي',
      male: 'تقدر تطبخ دلوقتي'
    },
    pickOne: {
      neutral: 'الضغط على أي أكلة بيفتح المقادير والخطوات',
      female: 'اختاري أي أكلة وابدئي',
      male: 'اختار أي أكلة وابدأ'
    },
    allDone: {
      neutral: 'كله جاهز، يلا نبدأ',
      female: 'كله جاهز، يلا نبدأ',
      male: 'كله جاهز، يلا نبدأ'
    },
    prepTitle: {
      neutral: 'تجهيز قبل البداية',
      female: 'جهّزي قبل ما تبدئي',
      male: 'جهّز قبل ما تبدأ'
    },
    prepCheck: {
      neutral: 'المقادير ({n}): علامة صح على اللي جاهز',
      female: 'المقادير ({n}): علّمي على اللي جهزتيه',
      male: 'المقادير ({n}): علّم على اللي جهزته'
    },
    favHint: {
      neutral: 'من أي أكلة، علامة القلب بتحفظها هنا على طول.',
      female: 'افتحي أي أكلة ودوسي على القلب، وهتلاقيها هنا على طول.',
      male: 'افتح أي أكلة ودوس على القلب، وهتلاقيها هنا على طول.'
    },
    tryOther: {
      neutral: 'نجرب كلمة تانية أو نمسح الفلاتر.',
      female: 'جربي كلمة تانية أو امسحي الفلاتر.',
      male: 'جرب كلمة تانية أو امسح الفلاتر.'
    },
    goBackChoose: {
      neutral: 'نرجع نختار حاجات',
      female: 'ارجعي اختاري حاجات',
      male: 'ارجع اختار حاجات'
    },
    readyToShare: {
      neutral: '{name} جاهزة، وتسلم الأيادي.',
      female: '{name} جاهزة، وعلى إيدك الحلوة كمان.',
      male: '{name} جاهزة، وعلى إيدك كمان.'
    },
    confirmLeaveTimer: {
      neutral: 'العداد لسه شغال ({info}). ممكن تكملوا الخطوات وهنفكركم لما يخلص.',
      female: 'العداد لسه شغال ({info}). تقدري تكملي والعداد شغال، وهنفكرك لما يخلص.',
      male: 'العداد لسه شغال ({info}). تقدر تكمل والعداد شغال، وهنفكرك لما يخلص.'
    },
    confirmFinishTimer: {
      neutral: 'لسه فيه عداد شغال ({info}). متأكدين إن الأكل خلص؟',
      female: 'لسه فيه عداد شغال ({info}). متأكدة إن الأكل خلص؟',
      male: 'لسه فيه عداد شغال ({info}). متأكد إن الأكل خلص؟'
    },
    addMoreHint: {
      neutral: 'إضافة حاجات كمان من المطبخ، زي بصل أو طماطم أو رز.',
      female: 'زودي حاجات كمان من المطبخ، زي بصل أو طماطم أو رز.',
      male: 'زود حاجات كمان من المطبخ، زي بصل أو طماطم أو رز.'
    },
    servesQuestion: {
      neutral: 'الطبخة لكام فرد؟',
      female: 'هتطبخي لكام فرد؟',
      male: 'هتطبخ لكام فرد؟'
    },
    noMatchSearch: {
      neutral: 'نجرب كلمة تانية.',
      female: 'جربي كلمة تانية.',
      male: 'جرب كلمة تانية.'
    }
  };

  function phrase(key, vars) {
    const tone = getTone();
    const entry = PHRASES[key];
    let text = (entry && (entry[tone] || entry.neutral)) || '';
    if (vars) {
      Object.keys(vars).forEach((k) => {
        text = text.replace(`{${k}}`, vars[k]);
      });
    }
    return text;
  }

  function featureOn(settings, key) {
    if (!settings || !settings.features) return true;
    return settings.features[key] !== false;
  }

  function mergeSettings(base, override) {
    if (!override || typeof override !== 'object') return base;
    if (!base || typeof base !== 'object') return override;
    return Object.assign({}, base, override, {
      features: Object.assign({}, base.features || {}, override.features || {}),
      notice: Object.assign({}, base.notice || {}, override.notice || {})
    });
  }

  async function fetchJsonWithTimeout(url, timeoutMs = 4000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function loadJsonFile(filename) {
    let overrideData = null;
    try {
      const ovRaw = localStorage.getItem(OVR_PREFIX + filename);
      if (ovRaw) overrideData = JSON.parse(ovRaw);
    } catch (e) {}

    if (overrideData && filename !== 'app-settings.json') {
      return { data: overrideData, source: 'override' };
    }

    let fetched = null;
    try {
      fetched = await fetchJsonWithTimeout(`../data/${filename}?t=${Date.now()}`, 4000);
      setJSON(CACHE_PREFIX + filename, fetched);
      if (overrideData && filename === 'app-settings.json') {
        return { data: mergeSettings(fetched, overrideData), source: 'override' };
      }
      return { data: fetched, source: 'network' };
    } catch (e) {
      const cached = getJSON(CACHE_PREFIX + filename, null);
      if (overrideData && filename === 'app-settings.json') {
        return { data: mergeSettings(cached || {}, overrideData), source: 'override' };
      }
      if (cached !== null) {
        return { data: cached, source: 'cache' };
      }
      return { data: null, source: 'missing' };
    }
  }

  async function loadAllData() {
    const results = await Promise.all(DATA_FILES.map((f) => loadJsonFile(f)));
    const out = {};
    DATA_FILES.forEach((f, idx) => {
      out[f] = results[idx];
    });
    return out;
  }

  function hasReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function buildWhatsAppUrl(text) {
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  NEB.utils = {
    toArabicDigits,
    formatNumber,
    formatPrice,
    formatServes,
    formatDuration,
    formatReadyCount,
    formatDishCount,
    formatClock,
    escapeHtml,
    icon,
    normalizeArabic,
    isEditDistanceLe1,
    matchesQuery,
    buildIngredientSearchBlob,
    buildRecipeSearchBlob,
    getJSON,
    setJSON,
    isApkMode,
    getTone,
    setTone,
    phrase,
    featureOn,
    loadJsonFile,
    loadAllData,
    hasReducedMotion,
    copyText,
    buildWhatsAppUrl
  };
})(window.NEB);
