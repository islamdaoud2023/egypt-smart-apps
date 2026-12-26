/* Utility helpers for عايز اسافر (v1)
   - Arabic-Indic numerals & thousands grouping
   - Safe HTML escaping & <bdi> isolation for Latin codes/names/URLs
   - Forgiving Arabic/English search normalization
   - Currency conversion strictly from lookups.exchange_rates_to_egp.rates
   - Gender/tone wording helper (neutral default, switchable to ليك / ليكي)
   - Cloud-first data loader with admin override, 4s timeout, and localStorage cache */

(function (global) {
  'use strict';

  const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  const AR_MONTHS = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];

  const STORAGE_PREFIX = 'ayez-asafer:';
  const TONE_KEY = STORAGE_PREFIX + 'tone';

  function getTone() {
    try {
      const v = localStorage.getItem(TONE_KEY);
      if (v === 'm' || v === 'f' || v === 'neutral') return v;
    } catch (_) {}
    return 'neutral';
  }

  function setTone(toneValue) {
    const clean = (toneValue === 'm' || toneValue === 'f') ? toneValue : 'neutral';
    try { localStorage.setItem(TONE_KEY, clean); } catch (_) {}
    return clean;
  }

  /* Returns wording tailored to selected tone (neutral by default) */
  function tone(neutralText, maleText, femaleText) {
    const t = getTone();
    if (t === 'm') return maleText;
    if (t === 'f') return femaleText;
    return neutralText;
  }

  function toArabicDigits(value) {
    return String(value == null ? '' : value).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]);
  }

  function toAsciiDigits(value) {
    return String(value == null ? '' : value)
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
  }

  function formatNumber(num) {
    if (num == null || !Number.isFinite(Number(num))) return '';
    const rounded = Math.round(Number(num));
    const neg = rounded < 0 ? '−' : '';
    const withComma = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
    return neg + toArabicDigits(withComma);
  }

  function formatDecimal(num, decimals) {
    if (num == null || !Number.isFinite(Number(num))) return '';
    const n = Number(num);
    if (Number.isInteger(n)) return formatNumber(n);
    const fixed = n.toFixed(decimals == null ? 2 : decimals).replace(/\.?0+$/, '');
    const parts = fixed.split('.');
    const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
    return toArabicDigits(parts.length > 1 ? intPart + '٫' + parts[1] : intPart);
  }

  function formatDateAr(isoDate) {
    if (!isoDate || typeof isoDate !== 'string') return 'لسه بنتأكد منها';
    const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return toArabicDigits(isoDate);
    const y = m[1];
    const mo = Number(m[2]) - 1;
    const d = Number(m[3]);
    if (mo < 0 || mo > 11) return toArabicDigits(isoDate);
    return `${toArabicDigits(d)} ${AR_MONTHS[mo]} ${toArabicDigits(y)}`;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* Converts numeric runs in Arabic prose to Arabic-Indic digits while preserving
     URLs, emails, international phone numbers (+20...), and alphanumeric codes (B1/B2, A1). */
  function localizeProseDigits(raw) {
    if (raw == null) return '';
    const str = String(raw);
    const tokenRe = /(https?:\/\/[^\s]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|\+\d[\d\s()-]{5,}\d|\b[A-Za-z][A-Za-z0-9/-]*\d[A-Za-z0-9/-]*\b|\b\d+[A-Za-z][A-Za-z0-9/-]*\b)/g;
    let out = '';
    let lastIdx = 0;
    let match;
    while ((match = tokenRe.exec(str)) !== null) {
      out += convertNumericSegment(str.slice(lastIdx, match.index));
      out += match[0];
      lastIdx = tokenRe.lastIndex;
    }
    out += convertNumericSegment(str.slice(lastIdx));
    return out;
  }

  function convertNumericSegment(seg) {
    return seg
      .replace(/(\d),(\d{3})(?!\d)/g, '$1٬$2')
      .replace(/(\d),(\d{3})(?!\d)/g, '$1٬$2')
      .replace(/(\d)\.(\d)/g, '$1٫$2')
      .replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]);
  }

  /* Safely escapes text, localizes Arabic prose digits, and isolates Latin runs/codes/phones/emails in <bdi dir="ltr"> */
  function formatRichText(raw) {
    if (raw == null) return '';
    const str = String(raw);
    const tokenRe = /(https?:\/\/[^\s،)]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|\+\d[\d\s()-]{5,}\d|[A-Za-z][A-Za-z0-9&.+/'\-]*(?:\s+[A-Za-z][A-Za-z0-9&.+/'\-]*)*)/g;
    let out = '';
    let lastIdx = 0;
    let match;
    while ((match = tokenRe.exec(str)) !== null) {
      const before = str.slice(lastIdx, match.index);
      out += escapeHtml(convertNumericSegment(before));
      out += '<bdi dir="ltr">' + escapeHtml(match[0]) + '</bdi>';
      lastIdx = tokenRe.lastIndex;
    }
    out += escapeHtml(convertNumericSegment(str.slice(lastIdx)));
    return out;
  }

  function normalizeSearch(str) {
    if (!str) return '';
    return toAsciiDigits(String(str))
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function safeUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (trimmed.startsWith('app:')) return trimmed;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return '';
  }

  function resolveImg(rawPath) {
    if (!rawPath || typeof rawPath !== 'string') return '../img/ayez-asafer_logo.webp';
    const clean = rawPath.split('?')[0].split('#')[0].trim();
    const parts = clean.split('/');
    const base = parts[parts.length - 1];
    if (!base) return '../img/ayez-asafer_logo.webp';
    return '../img/' + encodeURIComponent(base);
  }

  function getStorageJson(key, fallback) {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function setStorageJson(key, value) {
    try {
      localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
    } catch (_) {}
  }

  function removeStorage(key) {
    try {
      localStorage.removeItem(STORAGE_PREFIX + key);
    } catch (_) {}
  }

  /* Cloud-first JSON loader:
     1) Check localStorage admin override key: ayez-asafer:admin_override:<file>
     2) Fetch ../data/<file>?t=<Date.now()> with cache:'no-store' and 4s timeout
     3) Fallback to localStorage cache copy: ayez-asafer:cache:<file> */
  async function cloudLoadJson(filename, timeoutMs) {
    const ms = timeoutMs || 4000;
    const overrideKey = STORAGE_PREFIX + 'admin_override:' + filename;
    const cacheKey = STORAGE_PREFIX + 'cache:' + filename;

    try {
      const ov = localStorage.getItem(overrideKey);
      if (ov) {
        return { data: JSON.parse(ov), source: 'override' };
      }
    } catch (_) {}

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), ms) : null;

    try {
      const res = await fetch(`../data/${filename}?t=${Date.now()}`, {
        cache: 'no-store',
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      const data = JSON.parse(text);
      try { localStorage.setItem(cacheKey, text); } catch (_) {}
      return { data, source: 'network' };
    } catch (err) {
      if (timer) clearTimeout(timer);
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          return { data: JSON.parse(cached), source: 'cache' };
        }
      } catch (_) {}
      throw err;
    }
  }

  /* Exchange rate conversion strictly from lookups.exchange_rates_to_egp.rates */
  function convertToEgp(amount, currency, rates) {
    if (amount == null || !Number.isFinite(Number(amount))) return null;
    const cur = String(currency || 'EGP').toUpperCase();
    if (cur === 'EGP') return Number(amount);
    if (!rates || typeof rates !== 'object' || !(cur in rates)) return null;
    const rate = Number(rates[cur]);
    if (!Number.isFinite(rate) || rate <= 0) return null;
    return Number(amount) * rate;
  }

  function isValidPair(pair) {
    return Array.isArray(pair) && pair.length >= 2 &&
      pair[0] != null && pair[1] != null &&
      Number.isFinite(Number(pair[0])) && Number.isFinite(Number(pair[1])) &&
      (Number(pair[0]) > 0 || Number(pair[1]) > 0);
  }

  function roundConvertedEgp(val) {
    if (val >= 1000) return Math.round(val / 10) * 10;
    return Math.round(val);
  }

  function formatEgpRange(minVal, maxVal, isApprox) {
    const a = Math.round(Number(minVal));
    const b = Math.round(Number(maxVal));
    const prefix = isApprox ? 'حوالي ' : '';
    if (a === b) return `${prefix}${formatNumber(a)} ج.م`;
    return `${prefix}${formatNumber(a)} – ${formatNumber(b)} ج.م`;
  }

  function getPriceInfo(egpPair, otherPair, currency, rates, currenciesMap) {
    if (isValidPair(egpPair)) {
      const a = Math.min(Number(egpPair[0]), Number(egpPair[1]));
      const b = Math.max(Number(egpPair[0]), Number(egpPair[1]));
      return {
        minEgp: a,
        maxEgp: b,
        text: formatEgpRange(a, b, false),
        converted: false,
        hasPrice: true,
        rawOnly: false
      };
    }
    if (isValidPair(otherPair)) {
      const cur = String(currency || '').toUpperCase();
      const rawA = Math.min(Number(otherPair[0]), Number(otherPair[1]));
      const rawB = Math.max(Number(otherPair[0]), Number(otherPair[1]));
      const convA = convertToEgp(rawA, cur, rates);
      const convB = convertToEgp(rawB, cur, rates);
      if (convA != null && convB != null) {
        const ra = roundConvertedEgp(convA);
        const rb = roundConvertedEgp(convB);
        return {
          minEgp: ra,
          maxEgp: rb,
          text: formatEgpRange(ra, rb, true),
          origText: rawA === rawB
            ? `${formatDecimal(rawA)} ${cur}`
            : `${formatDecimal(rawA)}–${formatDecimal(rawB)} ${cur}`,
          converted: true,
          hasPrice: true,
          rawOnly: false
        };
      }
      const curLabel = (currenciesMap && currenciesMap[cur]) || cur;
      const numText = rawA === rawB
        ? formatDecimal(rawA)
        : `${formatDecimal(rawA)} – ${formatDecimal(rawB)}`;
      return {
        minEgp: null,
        maxEgp: null,
        text: `${numText} ${curLabel}`,
        converted: false,
        hasPrice: true,
        rawOnly: true
      };
    }
    return {
      minEgp: null,
      maxEgp: null,
      text: '',
      converted: false,
      hasPrice: false,
      rawOnly: false
    };
  }

  function getAirlinePricing(airline, lookups) {
    const rates = (lookups && lookups.exchange_rates_to_egp && lookups.exchange_rates_to_egp.rates) || {};
    const curMap = (lookups && lookups.currencies) || {};
    const ow = getPriceInfo(airline.oneway_egp, airline.oneway_other, airline.currency, rates, curMap);
    const rt = getPriceInfo(airline.return_egp, airline.return_other, airline.currency, rates, curMap);
    let sortKey = Infinity;
    if (rt.minEgp != null) sortKey = rt.minEgp;
    else if (ow.minEgp != null) sortKey = ow.minEgp;
    return {
      oneway: ow,
      returnTrip: rt,
      hasAnyPrice: ow.hasPrice || rt.hasPrice,
      isConverted: ow.converted || rt.converted,
      sortKey
    };
  }

  /* Cheapest verified return flight across all airlines; falls back to one-way if no return price exists */
  function getCheapestFlight(country, lookups) {
    const airlines = Array.isArray(country && country.airlines) ? country.airlines : [];
    let bestReturn = null;
    let bestOneway = null;
    for (const a of airlines) {
      const p = getAirlinePricing(a, lookups);
      if (p.returnTrip.minEgp != null) {
        if (!bestReturn || p.returnTrip.minEgp < bestReturn.egp) {
          bestReturn = { egp: p.returnTrip.minEgp, tripType: 'return', label: 'ذهاب وعودة', approx: p.returnTrip.converted };
        }
      }
      if (p.oneway.minEgp != null) {
        if (!bestOneway || p.oneway.minEgp < bestOneway.egp) {
          bestOneway = { egp: p.oneway.minEgp, tripType: 'oneway', label: 'ذهاب بس', approx: p.oneway.converted };
        }
      }
    }
    return bestReturn || bestOneway || null;
  }

  function getHotelTierEgp(tierPair, currency, lookups) {
    if (!isValidPair(tierPair)) return null;
    const rates = (lookups && lookups.exchange_rates_to_egp && lookups.exchange_rates_to_egp.rates) || {};
    const curMap = (lookups && lookups.currencies) || {};
    const cur = String(currency || 'USD').toUpperCase();
    const curLabel = curMap[cur] || cur;
    const rawA = Math.min(Number(tierPair[0]), Number(tierPair[1]));
    const rawB = Math.max(Number(tierPair[0]), Number(tierPair[1]));
    const convA = convertToEgp(rawA, cur, rates);
    const convB = convertToEgp(rawB, cur, rates);
    if (convA == null || convB == null) {
      return {
        minEgp: null,
        maxEgp: null,
        text: rawA === rawB ? `${formatDecimal(rawA)} ${curLabel}` : `${formatDecimal(rawA)} – ${formatDecimal(rawB)} ${curLabel}`,
        origText: null
      };
    }
    const ra = roundConvertedEgp(convA);
    const rb = roundConvertedEgp(convB);
    return {
      minEgp: ra,
      maxEgp: rb,
      avgEgp: Math.round((ra + rb) / 2),
      text: ra === rb ? `حوالي ${formatNumber(ra)} ج.م` : `حوالي ${formatNumber(ra)} – ${formatNumber(rb)} ج.م`,
      origText: rawA === rawB ? `${formatDecimal(rawA)} ${curLabel}` : `${formatDecimal(rawA)} – ${formatDecimal(rawB)} ${curLabel}`
    };
  }

  function getCheapestHotel(country, lookups) {
    const hotels = Array.isArray(country && country.hotels) ? country.hotels : [];
    let best = null;
    for (const h of hotels) {
      const b = getHotelTierEgp(h.budget, h.currency, lookups);
      if (b && b.minEgp != null) {
        if (!best || b.minEgp < best.egp) {
          best = { egp: b.minEgp, cityAr: h.city_ar || country.city || '' };
        }
      }
    }
    return best;
  }

  /* Arabic pluralization helpers for clean copy */
  function countLabel(n, one, two, few, many) {
    const num = Number(n);
    if (num === 0) return `٠ ${many}`;
    if (num === 1) return one;
    if (num === 2) return two;
    if (num >= 3 && num <= 10) return `${formatNumber(num)} ${few}`;
    return `${formatNumber(num)} ${many}`;
  }

  /* Checklist persistence helpers */
  function docKey(doc, idx) {
    return doc && doc.name ? String(doc.name).trim() : String(idx);
  }

  function getDocsState(countryId) {
    const raw = getStorageJson('docs:' + countryId, []);
    return Array.isArray(raw) ? raw : [];
  }

  function setDocsState(countryId, checkedKeys) {
    setStorageJson('docs:' + countryId, checkedKeys);
  }

  function getChecklistProgress(country) {
    const docs = Array.isArray(country && country.docs) ? country.docs : [];
    const total = docs.length;
    if (total === 0) return { checked: 0, total: 0, isStarted: false, isComplete: false, keys: new Set() };
    const saved = new Set(getDocsState(country.id));
    let checked = 0;
    docs.forEach((d, idx) => {
      if (saved.has(docKey(d, idx)) || saved.has(String(idx))) checked++;
    });
    return {
      checked,
      total,
      isStarted: checked > 0,
      isComplete: checked >= total,
      keys: saved
    };
  }

  function getResumeCandidate(countries) {
    const visible = (Array.isArray(countries) ? countries : []).filter((c) => c && c.on !== false);
    const lastTrip = getStorageJson('last_trip', null);
    if (lastTrip && lastTrip.id) {
      const match = visible.find((c) => c.id === lastTrip.id);
      if (match) {
        const p = getChecklistProgress(match);
        if (p.checked > 0 && p.checked < p.total) {
          return { country: match, progress: p };
        }
      }
    }
    for (const c of visible) {
      const p = getChecklistProgress(c);
      if (p.checked > 0 && p.checked < p.total) {
        return { country: c, progress: p };
      }
    }
    return null;
  }

  /* Extract conservative EGP estimate from glance.cost text if unambiguous (used in budget calculator) */
  function extractVisaFeeHint(country) {
    const cost = country && country.glance && country.glance.cost ? String(country.glance.cost).trim() : '';
    if (!cost) return { label: 'لسه بنتأكد منها', egp: null };
    if (cost.includes('ببلاش') || cost === 'مجانا' || cost === 'مجانًا') return { label: 'ببلاش', egp: 0 };
    const ascii = toAsciiDigits(cost).replace(/,/g, '');
    const m = ascii.match(/(\d+(?:\.\d+)?)/);
    if (m && (ascii.includes('جنيه') || ascii.includes('ج.م'))) {
      const val = Math.round(Number(m[1]));
      if (Number.isFinite(val) && val > 0) {
        return { label: localizeProseDigits(cost), egp: val, isFrom: cost.includes('من') };
      }
    }
    return { label: localizeProseDigits(cost), egp: null };
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  /* Inline thin SVG helpers only for share & close icons not present in ../line-icons/ */
  const INLINE_SVG = {
    close: '<svg class="inline-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    share: '<svg class="inline-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
    external: '<svg class="inline-svg" style="width:16px;height:16px" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M19 5l-9 9M10 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></svg>'
  };

  function iconHtml(name, extraClass) {
    return `<span class="icon icon-${escapeHtml(name)} ${extraClass || ''}" aria-hidden="true"></span>`;
  }

  global.Utils = {
    AR_MONTHS,
    getTone,
    setTone,
    tone,
    toArabicDigits,
    toAsciiDigits,
    formatNumber,
    formatDecimal,
    formatDateAr,
    escapeHtml,
    localizeProseDigits,
    formatRichText,
    normalizeSearch,
    safeUrl,
    resolveImg,
    getStorageJson,
    setStorageJson,
    removeStorage,
    cloudLoadJson,
    convertToEgp,
    isValidPair,
    getAirlinePricing,
    getCheapestFlight,
    getHotelTierEgp,
    getCheapestHotel,
    countLabel,
    docKey,
    getDocsState,
    setDocsState,
    getChecklistProgress,
    getResumeCandidate,
    extractVisaFeeHint,
    showToast,
    INLINE_SVG,
    iconHtml
  };
})(window);
