/* Arabic wording, feminine/masculine grammar, numerals, and search normalization */
(function (global) {
  'use strict';

  const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  const DAY_NAMES = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];

  const FEM_GARMENT_TYPES_WOMEN = new Set([
    'top', 'bottom', 'dress', 'hijab', 'shoes', 'bag', 'watch', 'necklace', 'glasses'
  ]);
  const FEM_GARMENT_TYPES_MEN = new Set([
    'shoes', 'bag', 'watch', 'scarf', 'glasses'
  ]);

  let currentGender = 'women';
  let wordingMap = new Map(); // text_for_men -> text_for_women
  let femWords = {};
  let colourFemMap = new Map(); // name_ar -> feminine_ar

  function setGender(gender) {
    currentGender = gender === 'men' ? 'men' : 'women';
  }

  function isWomen() {
    return currentGender !== 'men';
  }

  function loadDictionaries(interfaceWording, feminineWords, coloursData) {
    wordingMap = new Map();
    if (interfaceWording && Array.isArray(interfaceWording.rows)) {
      for (const row of interfaceWording.rows) {
        if (row && typeof row.text_for_men === 'string' && typeof row.text_for_women === 'string') {
          wordingMap.set(row.text_for_men, row.text_for_women);
        }
      }
    }
    femWords = feminineWords && typeof feminineWords === 'object' ? feminineWords : {};
    colourFemMap = new Map();
    if (coloursData && Array.isArray(coloursData.colours)) {
      for (const c of coloursData.colours) {
        if (c && c.name_ar) {
          colourFemMap.set(c.name_ar, c.feminine_ar || c.name_ar);
        }
      }
    }
  }

  function toArDigits(input) {
    return String(input === null || input === undefined ? '' : input).replace(/[0-9]/g, (d) => AR_DIGITS[+d]);
  }

  function formatNumber(n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return toArDigits(n);
    const neg = num < 0;
    const absInt = Math.round(Math.abs(num));
    const grouped = absInt.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
    return (neg ? '-' : '') + toArDigits(grouped);
  }

  function formatPrice(value) {
    if (value === null || value === undefined || String(value).trim() === '') {
      return 'السعر بيظهر في المتجر';
    }
    return toArDigits(String(value));
  }

  function applyFemWords(text) {
    if (!text) return '';
    return String(text).replace(/[^\s،.؟!:«»"()\-·]+/g, (token) => {
      return Object.prototype.hasOwnProperty.call(femWords, token) ? femWords[token] : token;
    });
  }

  /** Pick masculine or feminine wording. */
  function t(menText, womenText) {
    if (!isWomen()) return menText;
    if (typeof womenText === 'string') return womenText;
    if (wordingMap.has(menText)) return wordingMap.get(menText);
    return applyFemWords(menText);
  }

  /** Arabic colour name matching grammatical gender of the garment type. */
  function colourLabel(nameAr, typeId, genderOverride) {
    const g = genderOverride || currentGender;
    if (!nameAr) return '';
    // Keep dress/bottom/top natural in Egyptian Arabic
    let useFem = false;
    if (g === 'women') {
      useFem = FEM_GARMENT_TYPES_WOMEN.has(typeId);
      // "فستان" is grammatically masculine in Egyptian Arabic
      if (typeId === 'dress') useFem = false;
    } else {
      useFem = FEM_GARMENT_TYPES_MEN.has(typeId);
    }
    if (useFem && colourFemMap.has(nameAr)) {
      return colourFemMap.get(nameAr);
    }
    return nameAr;
  }

  function plural(count, one, two, few, many) {
    const n = Math.abs(Math.round(Number(count) || 0));
    const ar = formatNumber(n);
    if (n === 0) return `${ar} ${many || few}`;
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return `${ar} ${few}`;
    return `${ar} ${many || one}`;
  }

  function todayIso(offsetDays) {
    const d = new Date();
    if (offsetDays) d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseIsoLocal(iso) {
    const parts = String(iso || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function daysBetween(fromIso, toIso) {
    const a = parseIsoLocal(fromIso);
    const b = parseIsoLocal(toIso || todayIso());
    return Math.round((b - a) / 86400000);
  }

  function relativeDay(iso) {
    const diff = daysBetween(iso, todayIso());
    if (diff <= 0) return 'النهارده';
    if (diff === 1) return 'امبارح';
    if (diff === 2) return 'من يومين';
    if (diff <= 10) return `من ${toArDigits(diff)} أيام`;
    return `من ${toArDigits(diff)} يوم`;
  }

  function dayLabel(iso) {
    const diff = daysBetween(todayIso(), iso);
    if (diff === 0) return 'النهارده';
    if (diff === 1) return 'بكرة';
    const d = parseIsoLocal(iso);
    return DAY_NAMES[d.getDay()];
  }

  function shortDayName(iso) {
    const d = parseIsoLocal(iso);
    return DAY_NAMES[d.getDay()];
  }

  function placePhrase(placeName) {
    if (placeName === 'شغل') return 'للشغل';
    if (placeName === 'خروجة') return 'للخروجة';
    if (placeName === 'مناسبة') return 'للمناسبة';
    if (placeName === 'البيت') return 'للبيت';
    if (placeName) return `لـ ${placeName}`;
    return '';
  }

  /** Typo-free Egyptian Arabic message when planning an outfit for a day. */
  function plannedMessage(iso) {
    const diff = daysBetween(todayIso(), iso);
    let target;
    if (diff === 0) target = 'للنهارده';
    else if (diff === 1) target = 'لبكرة';
    else target = `ليوم ${shortDayName(iso)}`;
    return isWomen()
      ? `اتخطط ${target}، هتلاقيه مستنيكي الصبح.`
      : `اتخطط ${target}، هتلاقيه مستنيك الصبح.`;
  }

  /** Typo-free Egyptian Arabic message when changing/removing a planned outfit (fixes brief fault #2). */
  function planClearedMessage(iso) {
    const diff = daysBetween(todayIso(), iso);
    let target;
    if (diff === 0) target = 'النهارده';
    else if (diff === 1) target = 'بكرة';
    else target = `يوم ${shortDayName(iso)}`;
    return isWomen()
      ? `اتشال من خطة ${target}، اختاري طقم تاني.`
      : `اتشال من خطة ${target}، اختار طقم تاني.`;
  }

  function planReplacedMessage(iso) {
    const diff = daysBetween(todayIso(), iso);
    let target;
    if (diff === 0) target = 'للنهارده';
    else if (diff === 1) target = 'لبكرة';
    else target = `ليوم ${shortDayName(iso)}`;
    return `اتغيّر الطقم المخطط ${target}.`;
  }

  /** Forgiving Arabic normalization for wardrobe search (C23). */
  function normalizeArabic(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const SEARCH_SYNONYMS = {
    'جزمه': ['حذاء', 'كوتشي', 'شوز', 'صندل', 'بوت', 'كلاسيك'],
    'كوتشي': ['جزمه', 'حذاء', 'شوز'],
    'شوز': ['جزمه', 'حذاء'],
    'بنطلون': ['سروال', 'جينز', 'بناطيل'],
    'جيبه': ['تنوره', 'سكيرت'],
    'بلوزه': ['قميص', 'تيشيرت', 'توب', 'بدي'],
    'تيشيرت': ['قميص', 'بلوزه', 'توب'],
    'قميص': ['بلوزه', 'تيشيرت', 'شيميز'],
    'جاكيت': ['بليزر', 'كارديجان', 'كوت', 'بلوفر', 'سويت'],
    'كارديجان': ['جاكيت', 'كيمونو'],
    'طرحه': ['حجاب', 'ايشارب', 'شال'],
    'حجاب': ['طرحه', 'ايشارب'],
    'فستان': ['دريس', 'عبايه'],
    'عبايه': ['فستان', 'دريس'],
    'شنطه': ['حقيبه', 'باج'],
    'سلسله': ['عقد', 'كوليه'],
    'نضاره': ['نظاره', 'شمس'],
    'نظاره': ['نضاره', 'شمس'],
    'ساعه': ['اسوره', 'بريسلت'],
    'اسوره': ['ساعه', 'بريسلت'],
    'سكارف': ['كوفيه', 'شال'],
    'كوفيه': ['سكارف', 'شال'],
    'كاب': ['طاقيه', 'قبعه'],
    'طاقيه': ['كاب', 'قبعه'],
    'دهبي': ['ذهبي', 'جولد'],
    'ذهبي': ['دهبي', 'جولد'],
    'سودا': ['اسود'],
    'بيضا': ['ابيض'],
    'حمرا': ['احمر'],
    'زرقا': ['ازرق'],
    'خضرا': ['اخضر'],
    'صفرا': ['اصفر'],
    'كحلي': ['نيفي', 'ازرق غامق'],
    'رمادي': ['رصاصي', 'جراي'],
    'نبيتي': ['عنابي', 'برغندي', 'خمري'],
    'وردي': ['بينك', 'زهري', 'بمبي'],
    'لبني': ['سماوي'],
    'باذنجاني': ['بتنجاني', 'برقوقي'],
    'بيج': ['كافيه', 'نود']
  };

  function expandQueryTokens(rawQuery) {
    const norm = normalizeArabic(rawQuery);
    if (!norm) return [];
    const tokens = norm.split(' ').filter(Boolean);
    return tokens.map((tok) => {
      const variants = new Set([tok]);
      // Strip leading "ال"
      if (tok.startsWith('ال') && tok.length > 3) variants.add(tok.slice(2));
      for (const [k, list] of Object.entries(SEARCH_SYNONYMS)) {
        const nk = normalizeArabic(k);
        if (nk === tok || (tok.startsWith('ال') && tok.slice(2) === nk)) {
          variants.add(nk);
          for (const v of list) variants.add(normalizeArabic(v));
        }
      }
      return Array.from(variants);
    });
  }

  function greeting() {
    const h = new Date().getHours();
    return h >= 4 && h < 16 ? 'صباح الخير' : 'مساء الخير';
  }

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  global.AlbesI18N = {
    setGender,
    isWomen,
    loadDictionaries,
    toArDigits,
    formatNumber,
    formatPrice,
    t,
    colourLabel,
    plural,
    todayIso,
    parseIsoLocal,
    daysBetween,
    relativeDay,
    dayLabel,
    shortDayName,
    placePhrase,
    plannedMessage,
    planClearedMessage,
    planReplacedMessage,
    normalizeArabic,
    expandQueryTokens,
    greeting,
    esc
  };
})(window);
