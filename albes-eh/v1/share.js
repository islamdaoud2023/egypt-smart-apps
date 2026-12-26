/* 1080x1350 outfit share card canvas generator (C18) */
(function (global) {
  'use strict';

  function loadImg(src) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => resolve(null), 4000);
      img.onload = () => { clearTimeout(timer); resolve(img); };
      img.onerror = () => { clearTimeout(timer); resolve(null); };
      img.src = src;
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawContain(ctx, img, x, y, w, h, pad) {
    const p = pad || 18;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const maxW = w - p * 2;
    const maxH = h - p * 2;
    const scale = Math.min(maxW / iw, maxH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  async function renderCard(outfit, options) {
    const opts = options || {};
    const resolveImg = opts.resolveImg || ((x) => x);
    const logoSrc = resolveImg(opts.logoSrc || 'img/albes-eh_logo.webp');

    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
      }
    } catch (_) {}

    const W = 1080;
    const H = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Warm ivory background
    ctx.fillStyle = '#F7F3EE';
    ctx.fillRect(0, 0, W, H);

    // Top plum header band
    ctx.fillStyle = '#3B1E3A';
    ctx.fillRect(0, 0, W, 210);
    // Gold rule
    ctx.fillStyle = '#C9A96E';
    ctx.fillRect(0, 210, W, 6);

    const logoImg = await loadImg(logoSrc);
    if (logoImg) {
      drawContain(ctx, logoImg, W / 2 - 120, 22, 240, 166, 8);
    } else {
      ctx.fillStyle = '#F7F3EE';
      ctx.font = '700 62px Amiri, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('البس ايه', W / 2, 108);
    }

    // Question headline
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#3B1E3A';
    ctx.font = '700 58px Amiri, serif';
    ctx.fillText('إيه رأيكم في طقمي؟', W / 2, 286);

    // Context subtitle (place + verdict)
    const contextParts = [];
    if (outfit.place) contextParts.push(global.AlbesI18N.placePhrase(outfit.place));
    if (outfit.weatherBucket) contextParts.push(`الجو ${outfit.weatherBucket}`);
    const ctxText = contextParts.join(' · ');
    if (ctxText) {
      ctx.fillStyle = '#665D62';
      ctx.font = '500 30px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText(ctxText, W / 2, 344);
    }

    // Outfit pieces grid (main + up to 3 accessories)
    const main = (outfit.mainPieces || []).slice(0, 5);
    const acc = (outfit.accessories || []).slice(0, 3);
    const loadedMain = await Promise.all(main.map((p) => loadImg(resolveImg(p.photo))));
    const loadedAcc = await Promise.all(acc.map((p) => loadImg(resolveImg(p.photo))));

    const gridTop = 398;
    const gridW = 940;
    const gridX = (W - gridW) / 2;
    const gap = 24;
    const mainAreaH = acc.length ? 590 : 720;

    if (main.length === 1) {
      roundRect(ctx, gridX + 120, gridTop, gridW - 240, mainAreaH, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(59,30,58,0.08)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (loadedMain[0]) drawContain(ctx, loadedMain[0], gridX + 120, gridTop, gridW - 240, mainAreaH, 32);
    } else if (main.length === 2) {
      const cw = (gridW - gap) / 2;
      for (let i = 0; i < 2; i++) {
        const cx = gridX + i * (cw + gap);
        roundRect(ctx, cx, gridTop, cw, mainAreaH, 28);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = 'rgba(59,30,58,0.08)';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (loadedMain[i]) drawContain(ctx, loadedMain[i], cx, gridTop, cw, mainAreaH, 28);
      }
    } else {
      const cols = main.length <= 4 ? 2 : 3;
      const rows = Math.ceil(main.length / cols);
      const cw = (gridW - gap * (cols - 1)) / cols;
      const ch = (mainAreaH - gap * (rows - 1)) / rows;
      for (let i = 0; i < main.length; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const itemsInRow = (r === rows - 1) ? (main.length - r * cols) : cols;
        const rowWidth = itemsInRow * cw + (itemsInRow - 1) * gap;
        const rowStartX = (W - rowWidth) / 2;
        const cx = rowStartX + (itemsInRow - 1 - c) * (cw + gap);
        const cy = gridTop + r * (ch + gap);
        roundRect(ctx, cx, cy, cw, ch, 24);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = 'rgba(59,30,58,0.08)';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (loadedMain[i]) drawContain(ctx, loadedMain[i], cx, cy, cw, ch, 20);
      }
    }

    // Accessories row
    if (acc.length) {
      const accTop = gridTop + mainAreaH + 28;
      const accH = 144;
      const accW = 160;
      const totalAccW = acc.length * accW + (acc.length - 1) * 20;
      let startX = (W - totalAccW) / 2;
      for (let i = 0; i < acc.length; i++) {
        roundRect(ctx, startX, accTop, accW, accH, 22);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = 'rgba(59,30,58,0.08)';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (loadedAcc[i]) drawContain(ctx, loadedAcc[i], startX, accTop, accW, accH, 16);
        startX += accW + 20;
      }
    }

    // Verdict + colour dots
    const footerY = 1210;
    const verdict = outfit.verdict || '';
    if (verdict) {
      roundRect(ctx, W / 2 - 190, footerY - 38, 380, 68, 34);
      ctx.fillStyle = '#3B1E3A';
      ctx.fill();
      ctx.fillStyle = '#F7F3EE';
      ctx.font = '700 32px Amiri, serif';
      ctx.fillText(verdict, W / 2, footerY - 3);
    }

    // Colour dots
    const dotColours = [];
    const seenHex = new Set();
    for (const p of (outfit.allPieces || [])) {
      if (p.hex && !seenHex.has(p.hex)) {
        seenHex.add(p.hex);
        dotColours.push(p.hex);
      }
    }
    if (dotColours.length) {
      const r = 13;
      const sp = 38;
      const startX = W / 2 - ((dotColours.length - 1) * sp) / 2;
      const dy = footerY + 62;
      dotColours.forEach((hex, idx) => {
        ctx.beginPath();
        ctx.arc(startX + idx * sp, dy, r, 0, Math.PI * 2);
        ctx.fillStyle = hex;
        ctx.fill();
        ctx.strokeStyle = 'rgba(30,27,30,0.18)';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }

    // Subtle footer line
    ctx.fillStyle = '#665D62';
    ctx.font = '500 22px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('البس ايه', W / 2, 1316);

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('blob_failed'));
      }, 'image/png');
    });
  }

  async function shareOutfit(outfit, options) {
    const blob = await renderCard(outfit, options);
    const filename = 'albes-eh-outfit.png';
    const file = new File([blob], filename, { type: 'image/png' });

    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'البس ايه',
          text: 'إيه رأيكم في طقمي؟'
        });
        return { method: 'share' };
      } catch (err) {
        if (err && err.name === 'AbortError') return { method: 'cancelled' };
      }
    }

    // Download fallback
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return { method: 'download' };
  }

  global.AlbesShare = { renderCard, shareOutfit };
})(window);
