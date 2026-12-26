/* Full outfit matching, accessories, shopping simulator, and packing list engine */
(function (global) {
  'use strict';

  const DARK_NAMES = new Set(['أسود', 'كحلي', 'باذنجاني', 'نبيتي', 'بني', 'رمادي غامق', 'بنفسجي']);
  const LIGHT_NAMES = new Set(['أبيض', 'كريمي', 'بيج', 'رمادي فاتح']);

  function hexToHsl(hex) {
    const clean = String(hex || '#8b8b8b').replace('#', '');
    const full = clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16);
    if (isNaN(num)) return { h: 0, s: 0, l: 0.5 };
    const r = ((num >> 16) & 255) / 255;
    const g = ((num >> 8) & 255) / 255;
    const b = (num & 255) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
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

  function createEngine(config) {
    const rules = config.rules || {};
    const coloursData = config.coloursData || { colours: [], bonus_pairs: [] };
    const typesData = config.typesData || { types: [] };
    const placesData = Array.isArray(config.placesData) ? config.placesData : [];

    const colourMap = new Map();
    for (const c of (coloursData.colours || [])) {
      colourMap.set(c.name_ar, Object.assign({}, c, { hsl: hexToHsl(c.hex) }));
    }

    const bonusSet = new Set();
    for (const pair of (coloursData.bonus_pairs || [])) {
      if (Array.isArray(pair) && pair.length >= 2) {
        bonusSet.add(`${pair[0]}|${pair[1]}`);
        bonusSet.add(`${pair[1]}|${pair[0]}`);
      }
    }

    const typeMap = new Map();
    for (const ty of (typesData.types || [])) {
      typeMap.set(ty.id, ty);
    }

    function getColourMeta(item) {
      if (colourMap.has(item.colour_ar)) return colourMap.get(item.colour_ar);
      const hsl = hexToHsl(item.hex || '#8b8b8b');
      return { name_ar: item.colour_ar, hex: item.hex || '#8b8b8b', calm: hsl.s < 0.2, hsl };
    }

    function isCalm(item) {
      return !!getColourMeta(item).calm;
    }

    function isJeans(item) {
      return item && item.colour_ar === 'جينز';
    }

    function isDark(item) {
      if (!item) return false;
      if (DARK_NAMES.has(item.colour_ar)) return true;
      return getColourMeta(item).hsl.l < 0.28;
    }

    function isLight(item) {
      if (!item) return false;
      if (LIGHT_NAMES.has(item.colour_ar)) return true;
      return getColourMeta(item).hsl.l > 0.68;
    }

    function isBright(item) {
      if (!item) return false;
      const meta = getColourMeta(item);
      if (meta.calm) return false;
      return meta.hsl.s > 0.55 && meta.hsl.l >= 0.25 && meta.hsl.l <= 0.82;
    }

    function hasBonusPair(a, b) {
      return bonusSet.has(`${a.colour_ar}|${b.colour_ar}`);
    }

    function hueDiff(h1, h2) {
      const d = Math.abs(h1 - h2) % 360;
      return d > 180 ? 360 - d : d;
    }

    function pairScore(a, b) {
      if (!a || !b) return 0.7;
      const ma = getColourMeta(a);
      const mb = getColourMeta(b);
      let score;

      if (ma.calm && mb.calm) {
        if (ma.name_ar === mb.name_ar) {
          score = 0.7;
        } else {
          const ld = Math.min(0.5, Math.abs(ma.hsl.l - mb.hsl.l));
          score = 0.8 + ld * 0.3;
        }
      } else if (ma.calm || mb.calm) {
        score = 0.88;
      } else {
        const hd = hueDiff(ma.hsl.h, mb.hsl.h);
        const ld = Math.abs(ma.hsl.l - mb.hsl.l);
        if (hd < 30) {
          score = ld > 0.15 ? 0.78 : 0.62;
        } else if (hd < 60) {
          score = 0.6;
        } else if (hd < 150) {
          score = 0.42;
        } else {
          score = (ma.hsl.s < 0.45 || mb.hsl.s < 0.45) ? 0.74 : 0.52;
        }
      }

      if (hasBonusPair(a, b)) score += 0.08;
      return Math.max(0, Math.min(1, score));
    }

    function verdictFor(score) {
      const list = Array.isArray(rules.verdicts) ? rules.verdicts : [
        { from: 0.85, text: 'لايقين جدًا' },
        { from: 0.74, text: 'لايقين' },
        { from: 0.62, text: 'ينفع' },
        { from: 0, text: 'مش أحسن اختيار' }
      ];
      for (const v of list) {
        if (score >= v.from) return v.text;
      }
      return 'مش أحسن اختيار';
    }

    function seasonBucket(month1to12) {
      const m = month1to12 || (new Date().getMonth() + 1);
      const season = (rules.weather && rules.weather.season_when_no_temperature) || {
        'برد': [12, 1, 2],
        'معتدل': [3, 4, 11],
        'حر': [5, 6, 7, 8, 9, 10]
      };
      for (const [label, months] of Object.entries(season)) {
        if (Array.isArray(months) && months.includes(m)) return label;
      }
      return 'معتدل';
    }

    function weatherBucketFromTemp(tempC) {
      const hotFrom = (rules.weather && rules.weather.hot_from_celsius) ?? 28;
      const coldUpTo = (rules.weather && rules.weather.cold_up_to_celsius) ?? 20;
      if (tempC >= hotFrom) return 'حر';
      if (tempC <= coldUpTo) return 'برد';
      return 'معتدل';
    }

    function wantsJacket(weatherBucket, place, gender) {
      if (weatherBucket === 'برد') return true;
      if (weatherBucket === 'معتدل' && place === 'شغل') return true;
      if (weatherBucket === 'معتدل' && place === 'مناسبة' && gender === 'men') return true;
      return false;
    }

    function recentWornSet(wears, enabled) {
      const set = new Set();
      if (!enabled || !Array.isArray(wears)) return set;
      const I18N = global.AlbesI18N;
      for (const entry of wears) {
        if (!entry || !entry.date || !Array.isArray(entry.pieceIds)) continue;
        const diff = I18N.daysBetween(entry.date, I18N.todayIso());
        if (diff >= 0 && diff < 3) {
          for (const id of entry.pieceIds) set.add(id);
        }
      }
      return set;
    }

    function parseRuleEntry(raw) {
      // Parses strings like "glasses (hot only)" or "cap (cold, no headscarf)"
      const m = String(raw).match(/^([a-z]+)(?:\s*\(([^)]+)\))?$/i);
      if (!m) return { id: raw, cond: '' };
      return { id: m[1], cond: (m[2] || '').toLowerCase() };
    }

    function beltShoesClash(belt, shoes) {
      if (!belt || !shoes) return false;
      return (belt.colour_ar === 'بني' && shoes.colour_ar === 'أسود') ||
             (belt.colour_ar === 'أسود' && shoes.colour_ar === 'بني');
    }

    function beltMatchesShoes(belt, shoes) {
      if (!belt || !shoes) return true;
      if (beltShoesClash(belt, shoes)) return false;
      if (belt.colour_ar === shoes.colour_ar) return true;
      if (isCalm(belt) && isCalm(shoes)) return true;
      return false;
    }

    function pickAccessories(outfitPieces, allItems, place, weatherBucket, gender) {
      if (place === 'البيت') return [];
      const accRules = rules.accessories || {};
      const maxAcc = accRules.maximum ?? 3;
      const orderMap = accRules.order_by_place || {};
      const hasKnownPlace = place && Object.prototype.hasOwnProperty.call(orderMap, place);
      const orderList = hasKnownPlace ? orderMap[place] : (orderMap['no place chosen'] || ['watch', 'bag', 'glasses (hot only)', 'scarf (cold only)', 'belt']);

      const hasDress = outfitPieces.some((p) => p.type === 'dress');
      const hasHijab = outfitPieces.some((p) => p.type === 'hijab');
      const shoes = outfitPieces.find((p) => p.type === 'shoes') || null;
      const basePieces = outfitPieces.filter((p) => p.type === 'top' || p.type === 'bottom' || p.type === 'dress');

      const chosen = [];
      const usedTypes = new Set();

      for (const rawEntry of orderList) {
        if (chosen.length >= maxAcc) break;
        const { id, cond } = parseRuleEntry(rawEntry);
        if (usedTypes.has(id)) continue;

        // Gender & condition gates
        if (cond.includes('women') && gender !== 'women') continue;
        if (cond.includes('men') && gender !== 'men') continue;
        if (id === 'necklace' && gender !== 'women') continue;
        if (cond.includes('hot only') && weatherBucket !== 'حر') continue;
        if (cond.includes('cold only') && weatherBucket !== 'برد') continue;
        if (cond.includes('cold') && !cond.includes('hot') && weatherBucket !== 'برد') continue;
        if ((id === 'cap' || id === 'scarf') && hasHijab) continue;
        if (id === 'belt' && hasDress) continue;

        let candidates = allItems.filter((it) => it.type === id);
        if (id === 'belt') {
          if (shoes) {
            candidates = candidates.filter((b) => beltMatchesShoes(b, shoes));
          } else {
            candidates = candidates.filter((b) => !beltShoesClash(b, shoes));
          }
        }
        if (!candidates.length) continue;

        // Choose best colour-matched accessory against base pieces
        let best = null;
        let bestScore = -1;
        for (const cand of candidates) {
          const avg = basePieces.length
            ? basePieces.reduce((sum, bp) => sum + pairScore(cand, bp), 0) / basePieces.length
            : 0.7;
          const ownBonus = !cand.sample ? 0.02 : 0;
          const s = avg + ownBonus;
          if (s > bestScore) {
            bestScore = s;
            best = cand;
          }
        }
        if (best) {
          chosen.push(best);
          usedTypes.add(id);
        }
      }
      return chosen;
    }

    function avgScoreAgainst(candidate, targets) {
      if (!candidate || !targets.length) return 0.7;
      let sum = 0;
      for (const t of targets) sum += pairScore(candidate, t);
      return sum / targets.length;
    }

    function bestChoice(pool, targets, scorerExtra) {
      if (!pool.length) return null;
      let best = pool[0];
      let bestVal = -999;
      for (const p of pool) {
        let v = avgScoreAgainst(p, targets);
        if (scorerExtra) v += scorerExtra(p);
        if (!p.sample) v += 0.015;
        if (v > bestVal) {
          bestVal = v;
          best = p;
        }
      }
      return best;
    }

    function buildReason(basePieces, place, weatherBucket, usedJacket, isDress, gender) {
      const I18N = global.AlbesI18N;
      if (place === 'البيت') return 'في البيت: مريح ومن غير جزمة.';
      if (place === 'مناسبة' && isDress) return 'للمناسبة: فستان كامل شيك.';
      if (place === 'مناسبة' && basePieces.some(isDark)) return 'للمناسبة: لون غامق بيدّي شياكة.';
      if (place === 'شغل' && basePieces.every(isCalm)) return 'للشغل: ألوان هادية ومحترمة.';
      if (weatherBucket === 'برد' && usedJacket) return 'الجو برد، ضفنالك جاكيت.';
      if (weatherBucket === 'حر' && !usedJacket) return 'الجو حر، من غير جاكيت.';

      if (isDress && basePieces[0]) {
        const d = basePieces[0];
        const col = I18N.colourLabel(d.colour_ar, d.type, gender);
        return `فستان ${col} لبسة كاملة لوحدها، والباقي اخترناه يمشي معاه.`;
      }

      if (basePieces.length >= 2) {
        const a = basePieces[0];
        const b = basePieces[1];
        const ca = a.colour_ar;
        const cb = b.colour_ar;
        const calmA = isCalm(a);
        const calmB = isCalm(b);
        if (calmA && calmB) return `${ca} مع ${cb}: ألوان هادية تمشي مع بعض دايمًا.`;
        if (calmA || calmB) return `${ca} مع ${cb}: لون حلو جنب لون هادي، شكلهم شيك.`;
        const ma = getColourMeta(a);
        const mb = getColourMeta(b);
        const hd = hueDiff(ma.hsl.h, mb.hsl.h);
        if (hd < 30) return `${ca} و${cb} ألوان قريبة من بعض، شكلها هادي ومريح.`;
        if (hd >= 150 && (ma.hsl.s < 0.45 || mb.hsl.s < 0.45)) return `${ca} و${cb} عكس بعض، بيلفتوا النظر بشياكة.`;
        if (hd >= 60 && hd < 150) {
          return gender === 'women'
            ? `${ca} و${cb} مع بعض جريئين شوية، جرّبي تغيّري واحد فيهم.`
            : `${ca} و${cb} مع بعض جريئين شوية، جرّب تغيّر واحد فيهم.`;
        }
      }

      if (place === 'خروجة') return 'للخروجة: لبس بسيط ومريح.';
      return 'اختيار متناسق يليق باليوم والجو.';
    }

    function scoreOutfitPieces(opts) {
      const { basePieces, shoes, hijab, layer, isDress, place, weatherBucket, gender, wears, wornMemoryEnabled, needJacket, availableJackets } = opts;
      const oRules = rules.outfit_score || {};
      const topBottomW = oRules.top_with_bottom_weight ?? 3;
      const dressBase = oRules.dress_base_score ?? 0.86;
      const shoesW = oRules.shoes_weight ?? 1;
      const hijabW = oRules.headscarf_weight ?? 1;
      const jacketW = oRules.jacket_weight ?? 1;

      let totalScore = 0;
      let totalWeight = 0;
      if (isDress) {
        totalScore += dressBase * topBottomW;
        totalWeight += topBottomW;
      } else if (basePieces.length >= 2) {
        totalScore += pairScore(basePieces[0], basePieces[1]) * topBottomW;
        totalWeight += topBottomW;
      } else {
        totalScore += 0.72 * topBottomW;
        totalWeight += topBottomW;
      }

      if (shoes) {
        totalScore += avgScoreAgainst(shoes, basePieces) * shoesW;
        totalWeight += shoesW;
      }
      if (hijab) {
        totalScore += avgScoreAgainst(hijab, basePieces) * hijabW;
        totalWeight += hijabW;
      }
      if (layer) {
        totalScore += avgScoreAgainst(layer, basePieces) * jacketW;
        totalWeight += jacketW;
      }

      let score = totalWeight ? totalScore / totalWeight : 0.7;

      const mainPieces = [...basePieces];
      if (shoes) mainPieces.push(shoes);
      if (hijab) mainPieces.push(hijab);
      if (layer) mainPieces.push(layer);

      const brightCount = mainPieces.filter(isBright).length;
      if (brightCount > 1) {
        score -= 0.10 * (brightCount - 1);
      }

      // Place scoring rules (unknown custom cloud occasions gracefully fall back to neutral!)
      const hasJeans = mainPieces.some(isJeans);
      const allCalm = mainPieces.every(isCalm);
      const hasDarkMain = basePieces.some(isDark) || (layer && isDark(layer));

      if (place === 'شغل') {
        score -= 0.06 * brightCount;
        if (hasJeans) score -= 0.12;
        if (allCalm) score += 0.04;
      } else if (place === 'خروجة') {
        if (brightCount === 1) score += 0.07;
        if (hasJeans) score += 0.06;
        if (allCalm && !hasJeans) score -= 0.04;
        if (isDress) score -= 0.02;
      } else if (place === 'مناسبة') {
        if (isDress) score += 0.12;
        if (hasDarkMain) score += 0.06;
        if (hasJeans) score -= 0.22;
        if (brightCount > 1) score -= 0.05;
        if (allCalm && !isDress && !hasDarkMain) score -= 0.05;
      } else if (place === 'البيت') {
        if (hasJeans) score -= 0.04;
        if (isDress && basePieces[0] && getColourMeta(basePieces[0]).hsl.l < 0.28) score -= 0.03;
      }

      // Shoes rules
      if (shoes) {
        if (isCalm(shoes)) score += 0.05;
        if (gender === 'men' && (place === 'شغل' || place === 'مناسبة') && isLight(shoes)) score -= 0.20;
        if (place === 'خروجة' && isLight(shoes)) score += 0.05;
        if (place === 'مناسبة' && isDark(shoes)) score += 0.05;
      }

      // Cold weather without jacket
      if (weatherBucket === 'برد' && !layer && place !== 'البيت') {
        if (availableJackets > 0 || needJacket) score -= 0.05;
      }

      // Own photographed piece bonus (+0.02)
      if (mainPieces.some((p) => !p.sample)) {
        score += 0.02;
      }

      // 3-day wear penalty (-0.18)
      const recentlyWorn = recentWornSet(wears, wornMemoryEnabled);
      const wornHits = mainPieces.filter((p) => recentlyWorn.has(p.id)).length;
      const isRecentlyWorn = wornHits > 0;
      if (isRecentlyWorn) {
        score -= 0.18;
      }

      score = Math.max(0, Math.min(1, score));
      return { score, isRecentlyWorn, verdict: verdictFor(score) };
    }

    function generateOutfits(items, options) {
      const opts = options || {};
      const gender = opts.gender === 'men' ? 'men' : 'women';
      const place = opts.place || null;
      const weatherBucket = opts.weatherBucket || seasonBucket();
      const hijabEnabled = gender === 'women' && opts.hijabEnabled !== false;
      const wornMemoryEnabled = opts.wornMemoryEnabled !== false;
      const wears = opts.wears || [];
      const filterPieceId = opts.filterPieceId || null;

      const list = Array.isArray(items) ? items : [];
      const tops = list.filter((x) => x.type === 'top');
      const bottoms = list.filter((x) => x.type === 'bottom');
      const dresses = gender === 'women' ? list.filter((x) => x.type === 'dress') : [];
      const shoesList = place === 'البيت' ? [] : list.filter((x) => x.type === 'shoes');
      const hijabList = (place === 'البيت' || !hijabEnabled) ? [] : list.filter((x) => x.type === 'hijab');
      const layerList = list.filter((x) => x.type === 'layer');
      const needJacket = wantsJacket(weatherBucket, place, gender);

      const shoeExtra = (s) => {
        let e = 0;
        if (isCalm(s)) e += 0.05;
        if (gender === 'men' && (place === 'شغل' || place === 'مناسبة') && isLight(s)) e -= 0.20;
        if (place === 'خروجة' && isLight(s)) e += 0.05;
        if (place === 'مناسبة' && isDark(s)) e += 0.05;
        return e;
      };

      const rawBases = [];
      for (const top of tops) {
        for (const bottom of bottoms) {
          rawBases.push({ basePieces: [top, bottom], isDress: false });
        }
      }
      for (const dress of dresses) {
        rawBases.push({ basePieces: [dress], isDress: true });
      }

      const outfits = [];
      const seenKeys = new Set();

      for (const entry of rawBases) {
        const { basePieces, isDress } = entry;
        const recentlyWorn = recentWornSet(wears, wornMemoryEnabled);
        const pen = (p) => recentlyWorn.has(p.id) ? -0.18 : 0;

        const shoes = bestChoice(shoesList, basePieces, (s) => shoeExtra(s) + pen(s));
        const hijab = bestChoice(hijabList, basePieces, pen);
        const layer = (needJacket && layerList.length && place !== 'البيت')
          ? bestChoice(layerList, basePieces, pen)
          : null;

        const mainPieces = [...basePieces];
        if (layer) mainPieces.push(layer);
        if (hijab) mainPieces.push(hijab);
        if (shoes) mainPieces.push(shoes);

        const accessories = pickAccessories(mainPieces, list, place, weatherBucket, gender);
        const allPieces = [...mainPieces, ...accessories];

        if (filterPieceId && !allPieces.some((p) => p.id === filterPieceId)) {
          continue;
        }

        const key = mainPieces.map((p) => p.id).sort().join('|');
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        const scored = scoreOutfitPieces({
          basePieces,
          shoes,
          hijab,
          layer,
          isDress,
          place,
          weatherBucket,
          gender,
          wears,
          wornMemoryEnabled,
          needJacket,
          availableJackets: layerList.length
        });

        outfits.push({
          key,
          basePieces,
          isDress,
          shoes,
          hijab,
          layer,
          mainPieces,
          accessories,
          allPieces,
          score: scored.score,
          verdict: scored.verdict,
          isRecentlyWorn: scored.isRecentlyWorn,
          place,
          weatherBucket,
          reason: buildReason(basePieces, place, weatherBucket, !!layer, isDress, gender)
        });
      }

      outfits.sort((a, b) => b.score - a.score);
      return outfits;
    }

    function reconstructOutfitFromIds(pieceIds, items, options) {
      const byId = new Map((items || []).map((it) => [it.id, it]));
      const found = (pieceIds || []).map((id) => byId.get(id)).filter(Boolean);
      if (!found.length) return null;

      const basePieces = found.filter((p) => p.type === 'top' || p.type === 'bottom' || p.type === 'dress');
      const isDress = basePieces.some((p) => p.type === 'dress');
      const shoes = found.find((p) => p.type === 'shoes') || null;
      const hijab = found.find((p) => p.type === 'hijab') || null;
      const layer = found.find((p) => p.type === 'layer') || null;
      const accessories = found.filter((p) => typeMap.get(p.type)?.accessory);
      const mainPieces = [...basePieces];
      if (layer) mainPieces.push(layer);
      if (hijab) mainPieces.push(hijab);
      if (shoes) mainPieces.push(shoes);

      const opts = options || {};
      const gender = opts.gender === 'men' ? 'men' : 'women';
      const place = opts.place || null;
      const weatherBucket = opts.weatherBucket || seasonBucket();

      const scored = scoreOutfitPieces({
        basePieces: basePieces.length ? basePieces : found.slice(0, 1),
        shoes,
        hijab,
        layer,
        isDress,
        place,
        weatherBucket,
        gender,
        wears: opts.wears || [],
        wornMemoryEnabled: opts.wornMemoryEnabled !== false,
        needJacket: wantsJacket(weatherBucket, place, gender),
        availableJackets: (items || []).filter((i) => i.type === 'layer').length
      });

      return {
        key: mainPieces.map((p) => p.id).sort().join('|'),
        basePieces,
        isDress,
        shoes,
        hijab,
        layer,
        mainPieces,
        accessories,
        allPieces: [...mainPieces, ...accessories],
        score: scored.score,
        verdict: scored.verdict,
        isRecentlyWorn: scored.isRecentlyWorn,
        place,
        weatherBucket,
        reason: buildReason(basePieces, place, weatherBucket, !!layer, isDress, gender)
      };
    }

    function swapPieceInOutfit(outfit, targetPieceId, items, options) {
      const target = (outfit.allPieces || []).find((p) => p.id === targetPieceId);
      if (!target) return [];
      const candidates = (items || []).filter((it) => it.type === target.type && it.id !== target.id);
      return candidates
        .map((cand) => {
          const newIds = outfit.allPieces.map((p) => (p.id === target.id ? cand.id : p.id));
          const built = reconstructOutfitFromIds(newIds, items, options);
          return { piece: cand, outfit: built, score: built ? built.score : 0 };
        })
        .sort((a, b) => b.score - a.score);
    }

    function bestMatchesForPiece(piece, items, options) {
      const gender = (options && options.gender) === 'men' ? 'men' : 'women';
      const hijabEnabled = !(options && options.hijabEnabled === false);
      const list = (items || []).filter((it) => it.id !== piece.id);
      const candidates = list.filter((it) => {
        if (it.type === piece.type) return false;
        if (it.type === 'hijab' && (gender !== 'women' || !hijabEnabled)) return false;
        if (it.type === 'dress' && (piece.type === 'top' || piece.type === 'bottom')) return false;
        if (piece.type === 'dress' && (it.type === 'top' || it.type === 'bottom')) return false;
        if (it.type === 'belt' && piece.type === 'dress') return false;
        if (piece.type === 'belt' && it.type === 'dress') return false;
        if (beltShoesClash(piece.type === 'belt' ? piece : it, piece.type === 'shoes' ? piece : it)) return false;
        return true;
      });
      return candidates
        .map((cand) => ({ piece: cand, score: pairScore(piece, cand) + (!cand.sample ? 0.01 : 0) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);
    }

    /** "كمّلي/كمّل دولابك" simulator ranking suggestions by new good outfits (>=0.74). */
    function rankShoppingSuggestions(items, suggestionsData, options) {
      const opts = options || {};
      const gender = opts.gender === 'men' ? 'men' : 'women';
      const hijabEnabled = gender === 'women' && opts.hijabEnabled !== false;
      const threshold = (rules.shopping && rules.shopping.good_outfit_from_score) ?? 0.74;
      const maxSugg = (rules.shopping && rules.shopping.most_suggestions) ?? 3;
      const maxAcc = (rules.shopping && rules.shopping.most_accessories) ?? 1;

      const list = (suggestionsData && Array.isArray(suggestionsData[gender])) ? suggestionsData[gender] : [];
      const currentItems = Array.isArray(items) ? items : [];
      const ownedSignatures = new Set(currentItems.map((it) => `${it.type}|${it.colour_ar}`));

      const simOpts = {
        gender,
        place: opts.place || null,
        weatherBucket: opts.weatherBucket || seasonBucket(),
        hijabEnabled,
        wornMemoryEnabled: false,
        wears: []
      };

      const baseGood = generateOutfits(currentItems, simOpts).filter((o) => o.score >= threshold).length;

      const scored = [];
      for (const s of list) {
        if (s.type === 'hijab' && !hijabEnabled) continue;
        if (ownedSignatures.has(`${s.type}|${s.colour_ar}`)) continue;

        const mockItem = {
          id: '__sim__',
          type: s.type,
          colour_ar: s.colour_ar,
          hex: s.hex,
          sample: true
        };
        const newGood = generateOutfits([...currentItems, mockItem], simOpts).filter((o) => o.score >= threshold).length;
        const added = Math.max(0, newGood - baseGood);
        const isAcc = !!(typeMap.get(s.type) && typeMap.get(s.type).accessory);
        scored.push(Object.assign({}, s, { added, isAcc }));
      }

      scored.sort((a, b) => {
        if (b.added !== a.added) return b.added - a.added;
        if (a.isAcc !== b.isAcc) return a.isAcc ? 1 : -1;
        return 0;
      });

      const result = [];
      let accCount = 0;
      for (const s of scored) {
        if (result.length >= maxSugg) break;
        if (s.isAcc && accCount >= maxAcc) continue;
        result.push(s);
        if (s.isAcc) accCount++;
      }
      return result;
    }

    /** C30: Build a smart travel packing checklist from user's wardrobe. */
    function buildPackingList(items, days, place, weatherBucket, options) {
      const nDays = Math.max(2, Math.min(14, Math.round(Number(days) || 3)));
      const gender = (options && options.gender) === 'men' ? 'men' : 'women';
      const hijabEnabled = gender === 'women' && !(options && options.hijabEnabled === false);
      const list = Array.isArray(items) ? items : [];

      const byType = (t) => list.filter((it) => it.type === t);
      const tops = byType('top');
      const bottoms = byType('bottom');
      const dresses = gender === 'women' ? byType('dress') : [];
      const shoes = byType('shoes');
      const layers = byType('layer');
      const hijabs = hijabEnabled ? byType('hijab') : [];

      // Sort by versatility (calm first, then average match against bottoms/tops, then own pieces)
      const rankVersatile = (pool, compareWith) => {
        return pool
          .slice()
          .sort((a, b) => {
            const sa = (isCalm(a) ? 0.12 : 0) + (!a.sample ? 0.04 : 0) + (compareWith.length ? avgScoreAgainst(a, compareWith) : 0.7) + (place === 'شغل' && isJeans(a) ? -0.15 : 0);
            const sb = (isCalm(b) ? 0.12 : 0) + (!b.sample ? 0.04 : 0) + (compareWith.length ? avgScoreAgainst(b, compareWith) : 0.7) + (place === 'شغل' && isJeans(b) ? -0.15 : 0);
            return sb - sa;
          });
      };

      const wantBottoms = Math.max(1, Math.min(4, Math.ceil(nDays / 3)));
      const wantTops = Math.max(2, Math.min(8, Math.ceil(nDays * 0.75)));
      const wantDresses = gender === 'women' ? (place === 'مناسبة' ? Math.min(2, dresses.length) : Math.min(1, dresses.length)) : 0;
      const wantShoes = nDays >= 5 ? 2 : 1;
      const wantLayers = (weatherBucket === 'برد' || weatherBucket === 'معتدل' || place === 'شغل' || nDays >= 4) ? 1 : 0;
      const wantHijabs = hijabEnabled ? Math.max(1, Math.min(4, Math.ceil(nDays / 2))) : 0;

      const pickedBottoms = rankVersatile(bottoms, tops).slice(0, wantBottoms);
      const pickedTops = rankVersatile(tops, pickedBottoms.length ? pickedBottoms : tops).slice(0, wantTops);
      const pickedDresses = rankVersatile(dresses, []).slice(0, wantDresses);
      const anchor = [...pickedBottoms, ...pickedTops, ...pickedDresses];
      const pickedShoes = rankVersatile(shoes, anchor).slice(0, wantShoes);
      const pickedLayers = rankVersatile(layers, anchor).slice(0, wantLayers);
      const pickedHijabs = rankVersatile(hijabs, anchor).slice(0, wantHijabs);

      const packedMain = [...pickedTops, ...pickedBottoms, ...pickedDresses, ...pickedLayers, ...pickedHijabs, ...pickedShoes];
      const accPicks = pickAccessories(packedMain, list, place || 'خروجة', weatherBucket, gender).slice(0, 3);

      const groups = [
        { key: 'tops', title: gender === 'women' ? 'بلوزات وتيشيرتات' : 'قمصان وتيشيرتات', items: pickedTops },
        { key: 'bottoms', title: gender === 'women' ? 'بناطيل وجيبات' : 'بناطيل', items: pickedBottoms },
        { key: 'dresses', title: 'فساتين أو عبايات', items: pickedDresses },
        { key: 'layers', title: 'جاكيت أو كارديجان', items: pickedLayers },
        { key: 'hijabs', title: 'طرح', items: pickedHijabs },
        { key: 'shoes', title: 'جزم', items: pickedShoes },
        { key: 'acc', title: 'إكسسوارات', items: accPicks }
      ].filter((g) => g.items.length > 0);

      const totalCount = groups.reduce((s, g) => s + g.items.length, 0);
      return { days: nDays, place, weatherBucket, groups, totalCount };
    }

    function placePhoto(placeName) {
      const match = placesData.find((p) => p && p.name === placeName);
      if (match && match.photo) return match.photo;
      // Graceful fallback photo for custom/renamed cloud occasions (fixes brief fault #4)
      return 'albes-eh_occasion_out.webp';
    }

    return {
      colourMap,
      typeMap,
      getColourMeta,
      isCalm,
      isBright,
      isJeans,
      pairScore,
      verdictFor,
      seasonBucket,
      weatherBucketFromTemp,
      wantsJacket,
      generateOutfits,
      reconstructOutfitFromIds,
      swapPieceInOutfit,
      bestMatchesForPiece,
      rankShoppingSuggestions,
      buildPackingList,
      placePhoto
    };
  }

  global.AlbesMatcher = { createEngine, hexToHsl };
})(window);
