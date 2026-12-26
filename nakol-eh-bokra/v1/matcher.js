'use strict';

window.NEB = window.NEB || {};

(function (NEB) {
  // Never suggest a nearly-ready dish if any missing required item is one of these main proteins.
  const PROTECTED_MISSING = new Set(['chicken', 'meat', 'mince', 'liver', 'sausage', 'fish']);
  const MAIN_ORDER = ['chicken', 'meat', 'mince', 'liver', 'sausage', 'fish', 'tuna', 'eggs'];

  function findOwnedSwap(swaps, itemId, ownedSet) {
    if (!swaps || !swaps.length) return null;
    for (let i = 0; i < swaps.length; i++) {
      const sw = swaps[i];
      if (sw && sw.id === itemId && sw.with && ownedSet.has(sw.with)) {
        return sw;
      }
    }
    return null;
  }

  function findAnySwapText(swaps, itemId) {
    if (!swaps || !swaps.length) return null;
    for (let i = 0; i < swaps.length; i++) {
      const sw = swaps[i];
      if (sw && sw.id === itemId && sw.text) return sw;
    }
    return null;
  }

  function evaluateRecipe(recipe, ownedSet, ingMap) {
    const need = recipe.need || [];
    const extra = recipe.extra || [];
    const swaps = recipe.swaps || [];

    const missing = [];
    const missingNames = [];
    const usedSwaps = [];
    let matchedCount = 0;

    for (let i = 0; i < need.length; i++) {
      const id = need[i];
      if (ownedSet.has(id)) {
        matchedCount++;
      } else {
        const sw = findOwnedSwap(swaps, id, ownedSet);
        if (sw) {
          matchedCount++;
          usedSwaps.push({
            id,
            with: sw.with,
            text: sw.text || '',
            origName: (ingMap[id] && ingMap[id].name) || id,
            withName: (ingMap[sw.with] && ingMap[sw.with].name) || sw.with
          });
        } else {
          missing.push(id);
          missingNames.push((ingMap[id] && ingMap[id].name) || id);
        }
      }
    }

    const extraSwaps = [];
    const missingExtra = [];
    for (let i = 0; i < extra.length; i++) {
      const id = extra[i];
      if (ownedSet.has(id)) continue;
      const sw = findOwnedSwap(swaps, id, ownedSet);
      if (sw) {
        extraSwaps.push({
          id,
          with: sw.with,
          text: sw.text || '',
          origName: (ingMap[id] && ingMap[id].name) || id,
          withName: (ingMap[sw.with] && ingMap[sw.with].name) || sw.with
        });
      } else {
        missingExtra.push(id);
      }
    }

    const missesProtected = missing.some((id) => PROTECTED_MISSING.has(id));
    let status = 'need_more';
    if (missing.length === 0) {
      status = 'ready';
    } else if (missing.length <= 2 && !missesProtected) {
      status = 'almost';
    }

    return {
      recipe,
      status,
      missing,
      missingNames,
      missingExtra,
      usedSwaps,
      extraSwaps,
      matchedCount,
      totalNeed: need.length
    };
  }

  function getIngredientRowStatus(row, recipe, ownedSet, ingMap) {
    if (!row || !row.id) {
      return { kind: 'staple', label: 'موجود في البيت', swap: null };
    }
    const id = row.id;
    const isExtra = (recipe.extra || []).includes(id);
    if (ownedSet.has(id)) {
      return { kind: 'have', label: 'عندك', swap: null };
    }
    const ownedSwap = findOwnedSwap(recipe.swaps || [], id, ownedSet);
    if (ownedSwap) {
      return {
        kind: 'swap',
        label: 'عندك بديل',
        swap: {
          origName: (ingMap[id] && ingMap[id].name) || id,
          withName: (ingMap[ownedSwap.with] && ingMap[ownedSwap.with].name) || ownedSwap.with,
          text: ownedSwap.text || ''
        }
      };
    }
    const tipSwap = findAnySwapText(recipe.swaps || [], id);
    if (isExtra) {
      return { kind: 'optional', label: 'لو موجود', swap: tipSwap ? { text: tipSwap.text } : null };
    }
    return { kind: 'missing', label: 'مش عندك', swap: tipSwap ? { text: tipSwap.text } : null };
  }

  function passesFilters(recipe, mealFilter, budgetFilter) {
    if (mealFilter && mealFilter !== 'all') {
      if (mealFilter === 'under30') {
        if ((Number(recipe.time) || 0) >= 30) return false;
      } else if (recipe.meal !== mealFilter) {
        return false;
      }
    }
    if (budgetFilter !== null && budgetFilter !== undefined && budgetFilter !== 'all') {
      if ((Number(recipe.cost) || 0) > Number(budgetFilter)) return false;
    }
    return true;
  }

  function sortEvaluations(list) {
    return list.slice().sort((a, b) => {
      if (a.status !== b.status) return a.status === 'ready' ? -1 : 1;
      if (a.missing.length !== b.missing.length) return a.missing.length - b.missing.length;
      if (a.usedSwaps.length !== b.usedSwaps.length) return a.usedSwaps.length - b.usedSwaps.length;
      if (a.recipe.time !== b.recipe.time) return a.recipe.time - b.recipe.time;
      return a.recipe.cost - b.recipe.cost;
    });
  }

  function countMatches(recipes, selectedIds, ingMap, showAlmost = true) {
    const ownedSet = selectedIds instanceof Set ? selectedIds : new Set(selectedIds);
    let ready = 0;
    let almost = 0;
    for (let i = 0; i < recipes.length; i++) {
      const ev = evaluateRecipe(recipes[i], ownedSet, ingMap);
      if (ev.status === 'ready') ready++;
      else if (ev.status === 'almost' && showAlmost) almost++;
    }
    return { ready, almost };
  }

  function buildResults(recipes, selectedIds, lookups, ingMap, options = {}) {
    const ownedSet = selectedIds instanceof Set ? selectedIds : new Set(selectedIds);
    const mealFilter = options.mealFilter || 'all';
    const budgetFilter = options.budgetFilter || null;
    const showAlmost = options.showAlmost !== false;
    const mainTitles = (lookups && lookups.main_item_titles) || {};

    const evaluated = [];
    for (let i = 0; i < recipes.length; i++) {
      const r = recipes[i];
      if (!passesFilters(r, mealFilter, budgetFilter)) continue;
      const ev = evaluateRecipe(r, ownedSet, ingMap);
      if (ev.status === 'ready' || (showAlmost && ev.status === 'almost')) {
        evaluated.push(ev);
      }
    }

    const selectedMains = MAIN_ORDER.filter((id) => ownedSet.has(id));
    const placedIds = new Set();
    const mainGroups = [];

    for (let m = 0; m < selectedMains.length; m++) {
      const mainId = selectedMains[m];
      // Match recipes whose primary item (need[0]) is this mainId, or which require it and aren't yet placed.
      const groupItems = evaluated.filter((ev) => {
        if (placedIds.has(ev.recipe.id)) return false;
        const need = ev.recipe.need || [];
        return need[0] === mainId || need.includes(mainId);
      });
      if (!groupItems.length) continue;

      const sorted = sortEvaluations(groupItems);
      const readyItems = sorted.filter((ev) => ev.status === 'ready');
      const almostItems = showAlmost ? sorted.filter((ev) => ev.status === 'almost') : [];
      sorted.forEach((ev) => placedIds.add(ev.recipe.id));

      mainGroups.push({
        mainId,
        title: mainTitles[mainId] || (ingMap[mainId] && ingMap[mainId].name) || mainId,
        ready: readyItems,
        almost: almostItems
      });
    }

    const remaining = sortEvaluations(evaluated.filter((ev) => !placedIds.has(ev.recipe.id)));
    const otherReady = remaining.filter((ev) => ev.status === 'ready');
    const otherAlmost = showAlmost ? remaining.filter((ev) => ev.status === 'almost') : [];

    const totalReady = evaluated.filter((ev) => ev.status === 'ready').length;
    const totalAlmost = showAlmost ? evaluated.filter((ev) => ev.status === 'almost').length : 0;

    return {
      mainGroups,
      otherReady,
      otherAlmost,
      totalReady,
      totalAlmost,
      allShown: evaluated
    };
  }

  NEB.matcher = {
    PROTECTED_MISSING,
    MAIN_ORDER,
    evaluateRecipe,
    getIngredientRowStatus,
    passesFilters,
    countMatches,
    buildResults
  };
})(window.NEB);
