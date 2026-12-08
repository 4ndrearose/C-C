/**
 * Zero-cost client-side pixel scrubber & auto-healer for 2D Highrise wearable sprites.
 *
 * Runs 100% locally on HTMLCanvasElement ($0 API cost) to fix the three most common
 * AI chroma-matting defects automatically on BOTH existing cached sprites and new sprites:
 *   1. Faint low-saturation ghost mannequin wireframes (alpha < 148, low chroma).
 *   2. Hollow 1-3px mannequin outline traces lacking a solid painted core.
 *   3. Chroma-key interior holes (e.g. teal/cyan/green/pink scarf or gem patches eaten out
 *      inside an item's contour) AND mannequin-arm bite notches carved into standalone
 *      plushie/pet/trinket silhouettes — healed seamlessly via isotropic neighbor inpainting!
 */

const scrubbedUrlCache = new Map<string, string>();
const scrubbedUrlPending = new Map<string, Promise<string>>();

function buildSat(mask: Uint8Array, w: number, h: number): Int32Array {
  const stride = w + 1;
  const sat = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    const rowOff = y * w;
    const satCur = (y + 1) * stride;
    const satPrev = y * stride;
    for (let x = 0; x < w; x++) {
      rowSum += mask[rowOff + x];
      sat[satCur + x + 1] = sat[satPrev + x + 1] + rowSum;
    }
  }
  return sat;
}

function querySat(
  sat: Int32Array,
  stride: number,
  w: number,
  h: number,
  cx: number,
  cy: number,
  r: number
): number {
  const x0 = Math.max(0, cx - r);
  const y0 = Math.max(0, cy - r);
  const x1 = Math.min(w - 1, cx + r) + 1;
  const y1 = Math.min(h - 1, cy + r) + 1;
  return (
    sat[y1 * stride + x1] -
    sat[y0 * stride + x1] -
    sat[y1 * stride + x0] +
    sat[y0 * stride + x0]
  );
}

/**
 * Iteratively inpaints every pixel marked `1` in `healMask` using surrounding painted
 * pixels, preferring true interior fur/fabric colors over dark charcoal cut-edge lines
 * so healed chroma holes and mannequin-arm bites blend seamlessly into the illustration.
 */
function inpaintMaskedPixels(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  healMask: Uint8Array,
  maxPasses: number
): boolean {
  const total = w * h;
  const filled = new Uint8Array(total);
  let remaining = 0;
  for (let p = 0; p < total; p++) {
    if (healMask[p]) {
      remaining++;
    } else if (data[p * 4 + 3] >= 120) {
      filled[p] = 1;
    }
  }
  if (remaining === 0) return false;

  // Build an interior-color preference map (skip dark outline pixels right on the bite edge when brighter fur/fabric neighbors exist)
  const isDarkOutline = new Uint8Array(total);
  for (let p = 0; p < total; p++) {
    if (!filled[p]) continue;
    const i4 = p * 4;
    const luma = 0.299 * data[i4] + 0.587 * data[i4 + 1] + 0.114 * data[i4 + 2];
    if (luma < 66) isDarkOutline[p] = 1;
  }

  const nextR = new Uint8ClampedArray(total);
  const nextG = new Uint8ClampedArray(total);
  const nextB = new Uint8ClampedArray(total);
  const stepFilled: number[] = [];

  for (let pass = 0; pass < maxPasses && remaining > 0; pass++) {
    stepFilled.length = 0;
    for (let y = 1; y < h - 1; y++) {
      const rowOff = y * w;
      for (let x = 1; x < w - 1; x++) {
        const p = rowOff + x;
        if (!healMask[p] || filled[p]) continue;

        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sw = 0;
        let brightCount = 0;

        // First look for non-outline painted neighbors in a 5x5 neighborhood on early passes so we sample real fur/fabric
        const rad = pass < 3 ? 2 : 1;
        for (let dy = -rad; dy <= rad; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          const nRow = ny * w;
          for (let dx = -rad; dx <= rad; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            const np = nRow + nx;
            if (!filled[np]) continue;
            const distSq = dx * dx + dy * dy;
            const baseW = 1 / distSq;
            const outlinePenalty = isDarkOutline[np] ? 0.14 : 1.0;
            const wt = baseW * outlinePenalty;
            const n4 = np * 4;
            sr += data[n4] * wt;
            sg += data[n4 + 1] * wt;
            sb += data[n4 + 2] * wt;
            sw += wt;
            if (!isDarkOutline[np]) brightCount++;
          }
        }

        // Require at least 1 immediate 8-connected filled neighbor to advance the front smoothly
        const hasImmediateNeighbor =
          filled[p - 1] ||
          filled[p + 1] ||
          filled[p - w] ||
          filled[p + w] ||
          filled[p - w - 1] ||
          filled[p - w + 1] ||
          filled[p + w - 1] ||
          filled[p + w + 1];

        if (!hasImmediateNeighbor || sw <= 0) continue;

        // Slight smoothing preference when bright interior color exists
        nextR[p] = Math.round(sr / sw);
        nextG[p] = Math.round(sg / sw);
        nextB[p] = Math.round(sb / sw);
        if (brightCount > 0) {
          isDarkOutline[p] = 0;
        }
        stepFilled.push(p);
      }
    }

    if (stepFilled.length === 0) break;
    for (let i = 0; i < stepFilled.length; i++) {
      const p = stepFilled[i];
      const i4 = p * 4;
      data[i4] = nextR[p];
      data[i4 + 1] = nextG[p];
      data[i4 + 2] = nextB[p];
      data[i4 + 3] = 255;
      filled[p] = 1;
      remaining--;
    }
  }

  // Soft 2-pass color diffusion strictly inside the healed zone so seams disappear cleanly
  const blurR = new Uint8ClampedArray(total);
  const blurG = new Uint8ClampedArray(total);
  const blurB = new Uint8ClampedArray(total);
  for (let bPass = 0; bPass < 2; bPass++) {
    for (let y = 1; y < h - 1; y++) {
      const rowOff = y * w;
      for (let x = 1; x < w - 1; x++) {
        const p = rowOff + x;
        if (!healMask[p] || !filled[p]) continue;
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let cnt = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const nRow = (y + dy) * w;
          for (let dx = -1; dx <= 1; dx++) {
            const np = nRow + x + dx;
            if (data[np * 4 + 3] < 180) continue;
            const wt = dx === 0 && dy === 0 ? 2 : 1;
            sr += data[np * 4] * wt;
            sg += data[np * 4 + 1] * wt;
            sb += data[np * 4 + 2] * wt;
            cnt += wt;
          }
        }
        if (cnt > 0) {
          blurR[p] = Math.round(sr / cnt);
          blurG[p] = Math.round(sg / cnt);
          blurB[p] = Math.round(sb / cnt);
        }
      }
    }
    for (let p = 0; p < total; p++) {
      if (!healMask[p] || !filled[p]) continue;
      const i4 = p * 4;
      if (blurR[p] || blurG[p] || blurB[p]) {
        data[i4] = blurR[p];
        data[i4 + 1] = blurG[p];
        data[i4 + 2] = blurB[p];
      }
    }
  }

  return true;
}

/**
 * Pass 3: Zero-cost client-side auto-repair for:
 *  - Enclosed interior chroma-key holes (e.g. cyan/green/pink scarf/gem patches eaten out inside a sprite)
 *  - Concave mannequin-arm bite notches sliced out of standalone plushie/pet/trinket bodies
 */
function healChromaHolesAndBites(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  category?: string
): boolean {
  const total = w * h;
  const isStandaloneCreature = category === 'plushie' || category === 'trinket';
  const isDressOrSkirt = category === 'fullBody' || category === 'bottom';
  const opaque = new Uint8Array(total);
  let opaqueCount = 0;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const p = rowOff + x;
      if (data[p * 4 + 3] >= 90) {
        opaque[p] = 1;
        opaqueCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (opaqueCount < 80 || maxX <= minX + 10 || maxY <= minY + 10) return false;

  const healMask = new Uint8Array(total);
  let anyToHeal = false;

  // --- Pass 3A: Flood-fill exterior transparency to isolate enclosed interior chroma/hand holes ---
  const exterior = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  const enqueueIfTrans = (p: number) => {
    if (!opaque[p] && !exterior[p]) {
      exterior[p] = 1;
      queue[qTail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueueIfTrans(x);
    enqueueIfTrans((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    enqueueIfTrans(y * w);
    enqueueIfTrans(y * w + (w - 1));
  }

  while (qHead < qTail) {
    const cur = queue[qHead++];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    if (cx > 0) enqueueIfTrans(cur - 1);
    if (cx < w - 1) enqueueIfTrans(cur + 1);
    if (cy > 0) enqueueIfTrans(cur - w);
    if (cy < h - 1) enqueueIfTrans(cur + w);
  }

  // Group enclosed interior holes into connected components & heal accidental chroma/hand cutouts
  const visitedHole = new Uint8Array(total);
  const maxEnclosedArea = Math.round(
    opaqueCount * (isStandaloneCreature ? 0.18 : isDressOrSkirt ? 0.11 : 0.038)
  );
  const compPixels: number[] = [];

  for (let y = minY; y <= maxY; y++) {
    const rowOff = y * w;
    for (let x = minX; x <= maxX; x++) {
      const start = rowOff + x;
      if (opaque[start] || exterior[start] || visitedHole[start]) continue;

      compPixels.length = 0;
      qHead = 0;
      qTail = 0;
      visitedHole[start] = 1;
      queue[qTail++] = start;

      while (qHead < qTail) {
        const cur = queue[qHead++];
        compPixels.push(cur);
        const cx = cur % w;
        const cy = (cur - cx) / w;
        const neighbors = [
          cx > 0 ? cur - 1 : -1,
          cx < w - 1 ? cur + 1 : -1,
          cy > 0 ? cur - w : -1,
          cy < h - 1 ? cur + w : -1,
        ];
        for (let ni = 0; ni < 4; ni++) {
          const np = neighbors[ni];
          if (np >= 0 && !opaque[np] && !exterior[np] && !visitedHole[np]) {
            visitedHole[np] = 1;
            queue[qTail++] = np;
          }
        }
      }

      if (compPixels.length >= 2 && compPixels.length <= maxEnclosedArea) {
        for (let i = 0; i < compPixels.length; i++) {
          healMask[compPixels[i]] = 1;
        }
        anyToHeal = true;
      }
    }
  }

  // --- Pass 3B: Concave Mannequin-Arm Bite Healing for plushies/trinkets AND wide-skirt dresses ---
  if (isStandaloneCreature || category === 'fullBody') {
    const bboxH = maxY - minY + 1;
    const span = Math.max(maxX - minX + 1, bboxH);
    const closeR = isStandaloneCreature
      ? Math.max(9, Math.min(26, Math.round(span * 0.095)))
      : Math.max(12, Math.min(34, Math.round(span * 0.115)));
    const stride = w + 1;
    const opaqueSat = buildSat(opaque, w, h);

    // Dilate opaque mask by closeR
    const dilated = new Uint8Array(total);
    const padMinX = Math.max(0, minX - closeR);
    const padMaxX = Math.min(w - 1, maxX + closeR);
    const padMinY = Math.max(0, minY - closeR);
    const padMaxY = Math.min(h - 1, maxY + closeR);

    for (let y = padMinY; y <= padMaxY; y++) {
      const rowOff = y * w;
      for (let x = padMinX; x <= padMaxX; x++) {
        if (querySat(opaqueSat, stride, w, h, x, y, closeR) > 0) {
          dilated[rowOff + x] = 1;
        }
      }
    }

    // Erode dilated mask by closeR -> morphological closing hull
    const dilatedSat = buildSat(dilated, w, h);
    const biteCandidate = new Uint8Array(total);
    const rayMax = Math.round(closeR * (isStandaloneCreature ? 1.55 : 2.1));

    const hasOpaqueAlongRay = (sx: number, sy: number, dx: number, dy: number): boolean => {
      for (let step = 1; step <= rayMax; step++) {
        const nx = sx + dx * step;
        const ny = sy + dy * step;
        if (nx < minX || nx > maxX || ny < minY || ny > maxY) return false;
        if (opaque[ny * w + nx]) return true;
      }
      return false;
    };

    // For dresses, restrict arm-cutout healing strictly to the lower-bodice/skirt band so necklines & leg-gaps stay untouched
    const scanMinY = isStandaloneCreature ? minY : Math.round(minY + bboxH * 0.34);
    const scanMaxY = isStandaloneCreature ? maxY : Math.round(maxY - bboxH * 0.04);

    for (let y = scanMinY; y <= scanMaxY; y++) {
      const rowOff = y * w;
      for (let x = minX; x <= maxX; x++) {
        const p = rowOff + x;
        if (opaque[p] || healMask[p]) continue;
        const x0 = Math.max(0, x - closeR);
        const y0 = Math.max(0, y - closeR);
        const x1 = Math.min(w - 1, x + closeR);
        const y1 = Math.min(h - 1, y + closeR);
        const fullArea = (x1 - x0 + 1) * (y1 - y0 + 1);
        const sum =
          dilatedSat[(y1 + 1) * stride + (x1 + 1)] -
          dilatedSat[y0 * stride + (x1 + 1)] -
          dilatedSat[(y1 + 1) * stride + x0] +
          dilatedSat[y0 * stride + x0];

        if (sum < fullArea) continue;

        if (isStandaloneCreature) {
          // Verify this pixel is genuinely bracketed on opposite sides (a carved limb-bite notch, not open exterior air!)
          const bracketedAxes =
            (hasOpaqueAlongRay(x, y, -1, 0) && hasOpaqueAlongRay(x, y, 1, 0) ? 1 : 0) +
            (hasOpaqueAlongRay(x, y, 0, -1) && hasOpaqueAlongRay(x, y, 0, 1) ? 1 : 0) +
            (hasOpaqueAlongRay(x, y, -1, -1) && hasOpaqueAlongRay(x, y, 1, 1) ? 1 : 0) +
            (hasOpaqueAlongRay(x, y, 1, -1) && hasOpaqueAlongRay(x, y, -1, 1) ? 1 : 0);

          if (bracketedAxes >= 2) {
            biteCandidate[p] = 1;
          }
        } else {
          // Dress skirt arm/hand cutout: horizontally bracketed by skirt fabric on both left & right,
          // AND has skirt fabric below (so open air between jumpsuit/overall pant legs is never filled!).
          const horizBracket = hasOpaqueAlongRay(x, y, -1, 0) && hasOpaqueAlongRay(x, y, 1, 0);
          const hasSkirtBelow = hasOpaqueAlongRay(x, y, 0, 1);
          const hasDiagSupport =
            (hasOpaqueAlongRay(x, y, -1, 1) && hasOpaqueAlongRay(x, y, 1, -1)) ||
            (hasOpaqueAlongRay(x, y, 1, 1) && hasOpaqueAlongRay(x, y, -1, -1));
          if (horizBracket && (hasSkirtBelow || hasDiagSupport)) {
            biteCandidate[p] = 1;
          }
        }
      }
    }

    // Group bite candidates into connected components and heal genuine arm-bite scars
    const visitedBite = new Uint8Array(total);
    const maxBiteArea = Math.round(opaqueCount * (isStandaloneCreature ? 0.28 : 0.14));

    for (let y = scanMinY; y <= scanMaxY; y++) {
      const rowOff = y * w;
      for (let x = minX; x <= maxX; x++) {
        const start = rowOff + x;
        if (!biteCandidate[start] || visitedBite[start]) continue;

        compPixels.length = 0;
        qHead = 0;
        qTail = 0;
        visitedBite[start] = 1;
        queue[qTail++] = start;
        let boundaryOpaque = 0;
        let boundaryTotal = 0;

        while (qHead < qTail) {
          const cur = queue[qHead++];
          compPixels.push(cur);
          const cx = cur % w;
          const cy = (cur - cx) / w;
          const neighbors = [
            cx > 0 ? cur - 1 : -1,
            cx < w - 1 ? cur + 1 : -1,
            cy > 0 ? cur - w : -1,
            cy < h - 1 ? cur + w : -1,
          ];
          for (let ni = 0; ni < 4; ni++) {
            const np = neighbors[ni];
            if (np < 0) continue;
            if (biteCandidate[np]) {
              if (!visitedBite[np]) {
                visitedBite[np] = 1;
                queue[qTail++] = np;
              }
            } else {
              boundaryTotal++;
              if (opaque[np] || healMask[np]) boundaryOpaque++;
            }
          }
        }

        const opaqueWrapRatio = boundaryTotal > 0 ? boundaryOpaque / boundaryTotal : 0;
        if (
          compPixels.length >= 12 &&
          compPixels.length <= maxBiteArea &&
          opaqueWrapRatio >= (isStandaloneCreature ? 0.42 : 0.48)
        ) {
          for (let i = 0; i < compPixels.length; i++) {
            healMask[compPixels[i]] = 1;
          }
          anyToHeal = true;
        }
      }
    }
  }

  if (!anyToHeal) return false;
  return inpaintMaskedPixels(data, w, h, healMask, 72);
}

export function scrubGhostMannequinCanvas(
  canvas: HTMLCanvasElement,
  skip = false,
  category?: string
): boolean {
  if (skip) return false;
  const w = canvas.width;
  const h = canvas.height;
  if (w < 24 || h < 24) return false;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;

  let modified = false;

  // Pass 1: Clear faint low-saturation translucent ghost strokes (classic mannequin trace)
  for (let p = 0; p < total; p++) {
    const i4 = p * 4;
    const a = data[i4 + 3];
    if (a === 0 || a >= 152) continue;
    const r = data[i4];
    const g = data[i4 + 1];
    const b = data[i4 + 2];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    if (chroma < 32 && a < 148) {
      data[i4 + 3] = 0;
      modified = true;
    }
  }

  // Pass 2: Morphological solid-core erosion + dilation to strip hollow 1-3px ghost wireframes
  const solidMask = new Uint8Array(total);
  let solidCount = 0;
  for (let p = 0; p < total; p++) {
    if (data[p * 4 + 3] >= 172) {
      solidMask[p] = 1;
      solidCount++;
    }
  }

  if (solidCount >= 24) {
    const stride = w + 1;
    const sat = buildSat(solidMask, w, h);

    // Scale erosion radius subtly for very large retina canvases while staying >= 2px
    const erodeR = Math.max(2, Math.min(4, Math.round(Math.max(w, h) / 260)));
    const boxSide = erodeR * 2 + 1;
    const minCorePixels = Math.ceil(boxSide * boxSide * 0.78);

    const coreMask = new Uint8Array(total);
    let coreCount = 0;
    for (let y = erodeR; y < h - erodeR; y++) {
      const rowOff = y * w;
      for (let x = erodeR; x < w - erodeR; x++) {
        const p = rowOff + x;
        if (!solidMask[p]) continue;
        if (querySat(sat, stride, w, h, x, y, erodeR) >= minCorePixels) {
          coreMask[p] = 1;
          coreCount++;
        }
      }
    }

    // Safety guard: only strip wireframes when the sprite clearly has a solid painted body (>= 12% core)
    if (coreCount > 0 && coreCount / solidCount >= 0.12) {
      const coreSat = buildSat(coreMask, w, h);
      const dilateR = Math.max(6, Math.min(14, Math.round(Math.max(w, h) * 0.018)));
      for (let y = 0; y < h; y++) {
        const y0 = Math.max(0, y - dilateR);
        const y1 = Math.min(h - 1, y + dilateR) + 1;
        const rowOff = y * w;
        for (let x = 0; x < w; x++) {
          const p = rowOff + x;
          const i4 = p * 4;
          if (data[i4 + 3] === 0) continue;
          const x0 = Math.max(0, x - dilateR);
          const x1 = Math.min(w - 1, x + dilateR) + 1;
          const nearCore =
            coreSat[y1 * stride + x1] -
            coreSat[y0 * stride + x1] -
            coreSat[y1 * stride + x0] +
            coreSat[y0 * stride + x0];
          if (nearCore === 0) {
            data[i4 + 3] = 0;
            modified = true;
          }
        }
      }
    }
  }

  // Pass 3: Zero-cost client-side healing for accidental chroma-key holes & mannequin-arm bites
  if (healChromaHolesAndBites(data, w, h, category)) {
    modified = true;
  }

  if (modified) {
    ctx.putImageData(imgData, 0, 0);
  }
  return modified;
}

function cacheKeyFor(url: string, category?: string): string {
  return category ? `${category}|${url}` : url;
}

export function getScrubbedSpriteFromMemory(url: string, category?: string): string | null {
  return scrubbedUrlCache.get(cacheKeyFor(url, category)) ?? scrubbedUrlCache.get(url) ?? null;
}

export function getScrubbedSpriteUrl(url: string, category?: string): Promise<string> {
  if (!url || category === 'aura') return Promise.resolve(url);
  const key = cacheKeyFor(url, category);
  const cached = scrubbedUrlCache.get(key);
  if (cached) return Promise.resolve(cached);
  const pending = scrubbedUrlPending.get(key);
  if (pending) return pending;

  const task = new Promise<string>((resolve) => {
    if (typeof window === 'undefined') {
      resolve(url);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const nw = img.naturalWidth || 0;
        const nh = img.naturalHeight || 0;
        if (nw < 24 || nh < 24) {
          scrubbedUrlCache.set(key, url);
          resolve(url);
          return;
        }
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(nw, nh));
        const cw = Math.max(24, Math.round(nw * scale));
        const ch = Math.max(24, Math.round(nh * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          scrubbedUrlCache.set(key, url);
          resolve(url);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, cw, ch);
        const changed = scrubGhostMannequinCanvas(canvas, false, category);
        const result = changed ? canvas.toDataURL('image/png') : url;
        scrubbedUrlCache.set(key, result);
        resolve(result);
      } catch {
        scrubbedUrlCache.set(key, url);
        resolve(url);
      }
    };
    img.onerror = () => {
      scrubbedUrlCache.set(key, url);
      resolve(url);
    };
    img.src = url;
  }).finally(() => {
    scrubbedUrlPending.delete(key);
  });

  scrubbedUrlPending.set(key, task);
  return task;
}
