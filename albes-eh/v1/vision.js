/* On-device image resizing, edge flood-fill background removal, and perceptual CIE Lab colour matching */
(function (global) {
  'use strict';

  const MAX_DIM = 640;

  function hexToRgb(hex) {
    const clean = String(hex || '#8b8b8b').replace('#', '');
    const full = clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16);
    if (isNaN(num)) return { r: 139, g: 139, b: 139 };
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  function rgbToLab(r, g, b) {
    let lr = r / 255;
    let lg = g / 255;
    let lb = b / 255;
    lr = lr > 0.04045 ? Math.pow((lr + 0.055) / 1.055, 2.4) : lr / 12.92;
    lg = lg > 0.04045 ? Math.pow((lg + 0.055) / 1.055, 2.4) : lg / 12.92;
    lb = lb > 0.04045 ? Math.pow((lb + 0.055) / 1.055, 2.4) : lb / 12.92;

    const x = (lr * 0.4124564 + lg * 0.3575761 + lb * 0.1804375) / 0.95047;
    const y = (lr * 0.2126729 + lg * 0.7151522 + lb * 0.0721750) / 1.00000;
    const z = (lr * 0.0193339 + lg * 0.1191920 + lb * 0.9503041) / 1.08883;

    const f = (v) => (v > 0.008856 ? Math.cbrt(v) : (7.787 * v) + (16 / 116));
    const fx = f(x);
    const fy = f(y);
    const fz = f(z);
    return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
  }

  function deltaE(lab1, lab2) {
    const dL = lab1.L - lab2.L;
    const da = lab1.a - lab2.a;
    const db = lab1.b - lab2.b;
    // Slight weighting toward chroma so greys vs navy/olive separate accurately
    return Math.sqrt(dL * dL * 0.85 + da * da * 1.15 + db * db * 1.15);
  }

  function rgbDist(r1, g1, b1, r2, g2, b2) {
    const dr = r1 - r2;
    const dg = g1 - g2;
    const db = b1 - b2;
    return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) * 1.732;
  }

  function median(arr) {
    if (!arr.length) return 0;
    const s = arr.slice().sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function nearestColour(r, g, b, coloursList) {
    const list = Array.isArray(coloursList) ? coloursList : [];
    if (!list.length) return { name_ar: 'رمادي', feminine_ar: 'رمادي', hex: '#8b8b8b', calm: true };
    const sampleLab = rgbToLab(r, g, b);
    let best = list[0];
    let bestDist = Infinity;
    for (const c of list) {
      const crgb = hexToRgb(c.hex);
      const clab = rgbToLab(crgb.r, crgb.g, crgb.b);
      const d = deltaE(sampleLab, clab);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || typeof file.size !== 'number' || file.size === 0) {
        reject(new Error('invalid_image'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('read_error'));
      reader.onload = () => {
        const dataUrl = reader.result;
        if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
          reject(new Error('invalid_data'));
          return;
        }
        const img = new Image();
        img.onload = () => {
          if (!img.naturalWidth || !img.naturalHeight) {
            reject(new Error('empty_dimensions'));
            return;
          }
          resolve(img);
        };
        img.onerror = () => reject(new Error('decode_error'));
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function drawResized(img, maxDim = MAX_DIM) {
    const sw = img.naturalWidth || img.width;
    const sh = img.naturalHeight || img.height;
    const scale = Math.min(1, maxDim / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    return canvas;
  }

  function canvasToDataUrl(canvas) {
    try {
      const webp = canvas.toDataURL('image/webp', 0.84);
      if (webp && webp.startsWith('data:image/webp')) return webp;
    } catch (_) {}
    return canvas.toDataURL('image/png');
  }

  /** Edge-sampled flood-fill cutout with busy-background detection. */
  function attemptCutout(origCanvas) {
    const w = origCanvas.width;
    const h = origCanvas.height;
    const origCtx = origCanvas.getContext('2d', { willReadFrequently: true });
    const imgData = origCtx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // Sample border pixels (every ~4px)
    const rs = [];
    const gs = [];
    const bs = [];
    let transparentBorder = 0;
    let totalBorder = 0;
    const step = Math.max(1, Math.floor(Math.min(w, h) / 48));

    function pushBorderPixel(x, y) {
      const i = (y * w + x) * 4;
      totalBorder++;
      if (data[i + 3] < 40) {
        transparentBorder++;
        return;
      }
      rs.push(data[i]);
      gs.push(data[i + 1]);
      bs.push(data[i + 2]);
    }

    for (let x = 0; x < w; x += step) {
      pushBorderPixel(x, 0);
      pushBorderPixel(x, Math.min(h - 1, 2));
      pushBorderPixel(x, h - 1);
      pushBorderPixel(x, Math.max(0, h - 3));
    }
    for (let y = 0; y < h; y += step) {
      pushBorderPixel(0, y);
      pushBorderPixel(Math.min(w - 1, 2), y);
      pushBorderPixel(w - 1, y);
      pushBorderPixel(Math.max(0, w - 3), y);
    }

    // Already transparent cutout image (e.g. PNG sticker)
    if (totalBorder > 0 && transparentBorder / totalBorder > 0.7) {
      return {
        cutoutCanvas: origCanvas,
        busy: false,
        alreadyTransparent: true,
        removedRatio: transparentBorder / totalBorder
      };
    }

    const bgR = median(rs);
    const bgG = median(gs);
    const bgB = median(bs);

    // Measure border colour spread to detect busy/patterned backgrounds
    let spreadSum = 0;
    for (let k = 0; k < rs.length; k++) {
      spreadSum += rgbDist(rs[k], gs[k], bs[k], bgR, bgG, bgB);
    }
    const spread = rs.length ? spreadSum / rs.length : 999;

    // High border variance = busy background → keep original photo
    if (spread > 44) {
      return { cutoutCanvas: null, busy: true, removedRatio: 0, spread };
    }

    const threshold = Math.max(28, Math.min(54, 30 + spread * 0.7));
    const softBand = threshold + 16;

    const total = w * h;
    const visited = new Uint8Array(total);
    const mask = new Uint8Array(total); // 1 = background
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    function enqueue(idx) {
      if (idx < 0 || idx >= total || visited[idx]) return;
      visited[idx] = 1;
      const p = idx * 4;
      if (data[p + 3] < 40) {
        mask[idx] = 1;
        queue[tail++] = idx;
        return;
      }
      const d = rgbDist(data[p], data[p + 1], data[p + 2], bgR, bgG, bgB);
      if (d <= threshold) {
        mask[idx] = 1;
        queue[tail++] = idx;
      }
    }

    for (let x = 0; x < w; x++) {
      enqueue(x);
      enqueue((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      enqueue(y * w);
      enqueue(y * w + (w - 1));
    }

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) enqueue(idx - 1);
      if (x < w - 1) enqueue(idx + 1);
      if (y > 0) enqueue(idx - w);
      if (y < h - 1) enqueue(idx + w);
    }

    const removedRatio = tail / total;
    // Safety guard: too little removed or garment eaten away
    if (removedRatio < 0.06 || removedRatio > 0.90) {
      return { cutoutCanvas: null, busy: true, removedRatio, spread };
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = w;
    outCanvas.height = h;
    const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
    const outData = outCtx.createImageData(w, h);
    const dst = outData.data;

    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (let idx = 0; idx < total; idx++) {
      const p = idx * 4;
      if (mask[idx]) {
        dst[p + 3] = 0;
        continue;
      }
      dst[p] = data[p];
      dst[p + 1] = data[p + 1];
      dst[p + 2] = data[p + 2];

      const x = idx % w;
      const y = (idx - x) / w;
      const touchesBg =
        (x > 0 && mask[idx - 1]) ||
        (x < w - 1 && mask[idx + 1]) ||
        (y > 0 && mask[idx - w]) ||
        (y < h - 1 && mask[idx + w]);

      if (touchesBg) {
        const d = rgbDist(data[p], data[p + 1], data[p + 2], bgR, bgG, bgB);
        if (d < softBand) {
          const factor = Math.max(0, Math.min(1, (d - threshold * 0.65) / (softBand - threshold * 0.65)));
          dst[p + 3] = Math.round(data[p + 3] * factor * 0.85);
        } else {
          dst[p + 3] = data[p + 3];
        }
      } else {
        dst[p + 3] = data[p + 3];
      }

      if (dst[p + 3] > 32) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }

    outCtx.putImageData(outData, 0, 0);

    // Lightly trim empty transparent margins while preserving a pleasant studio border
    if (maxX > minX && maxY > minY) {
      const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.08);
      const sx = Math.max(0, minX - pad);
      const sy = Math.max(0, minY - pad);
      const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
      const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);
      const cropped = document.createElement('canvas');
      cropped.width = sw;
      cropped.height = sh;
      cropped.getContext('2d').drawImage(outCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
      return { cutoutCanvas: cropped, busy: false, removedRatio, spread };
    }

    return { cutoutCanvas: outCanvas, busy: false, removedRatio, spread };
  }

  /** Detect dominant garment colour from non-transparent center region. */
  function detectDominantColour(canvas, coloursList) {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const data = ctx.getImageData(0, 0, w, h).data;

    const x0 = Math.floor(w * 0.22);
    const x1 = Math.ceil(w * 0.78);
    const y0 = Math.floor(h * 0.22);
    const y1 = Math.ceil(h * 0.78);
    const step = Math.max(1, Math.floor(Math.min(x1 - x0, y1 - y0) / 36));

    const rs = [];
    const gs = [];
    const bs = [];
    for (let y = y0; y < y1; y += step) {
      for (let x = x0; x < x1; x += step) {
        const i = (y * w + x) * 4;
        if (data[i + 3] < 160) continue;
        rs.push(data[i]);
        gs.push(data[i + 1]);
        bs.push(data[i + 2]);
      }
    }
    if (!rs.length) {
      // Fallback: sample whole image non-transparent pixels
      for (let y = 0; y < h; y += Math.max(1, Math.floor(h / 24))) {
        for (let x = 0; x < w; x += Math.max(1, Math.floor(w / 24))) {
          const i = (y * w + x) * 4;
          if (data[i + 3] < 160) continue;
          rs.push(data[i]);
          gs.push(data[i + 1]);
          bs.push(data[i + 2]);
        }
      }
    }
    const r = Math.round(median(rs));
    const g = Math.round(median(gs));
    const b = Math.round(median(bs));
    return {
      rgb: { r, g, b },
      colour: nearestColour(r, g, b, coloursList)
    };
  }

  /** Sample median RGB around normalized (0..1) tap point on canvas. */
  function sampleColourAt(canvas, normX, normY, coloursList) {
    const w = canvas.width;
    const h = canvas.height;
    const cx = Math.max(0, Math.min(w - 1, Math.round(normX * w)));
    const cy = Math.max(0, Math.min(h - 1, Math.round(normY * h)));
    const radius = 5;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const x0 = Math.max(0, cx - radius);
    const y0 = Math.max(0, cy - radius);
    const sw = Math.min(w - x0, radius * 2 + 1);
    const sh = Math.min(h - y0, radius * 2 + 1);
    const data = ctx.getImageData(x0, y0, sw, sh).data;
    const rs = [], gs = [], bs = [];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 80) continue;
      rs.push(data[i]);
      gs.push(data[i + 1]);
      bs.push(data[i + 2]);
    }
    if (!rs.length) return null;
    const r = Math.round(median(rs));
    const g = Math.round(median(gs));
    const b = Math.round(median(bs));
    return {
      rgb: { r, g, b },
      colour: nearestColour(r, g, b, coloursList)
    };
  }

  async function processUploadedFile(file, coloursList) {
    const img = await loadImageFromFile(file);
    const origCanvas = drawResized(img, MAX_DIM);
    const cutoutResult = attemptCutout(origCanvas);
    const activeCanvas = !cutoutResult.busy && cutoutResult.cutoutCanvas
      ? cutoutResult.cutoutCanvas
      : origCanvas;
    const detected = detectDominantColour(activeCanvas, coloursList);
    return {
      origCanvas,
      cutoutCanvas: cutoutResult.busy ? null : cutoutResult.cutoutCanvas,
      busy: cutoutResult.busy,
      originalDataUrl: canvasToDataUrl(origCanvas),
      cutoutDataUrl: cutoutResult.busy ? null : canvasToDataUrl(cutoutResult.cutoutCanvas),
      detectedColour: detected.colour,
      detectedRgb: detected.rgb
    };
  }

  global.AlbesVision = {
    hexToRgb,
    rgbToLab,
    nearestColour,
    processUploadedFile,
    sampleColourAt,
    canvasToDataUrl
  };
})(window);
