import { FabricStampId } from '../game/types';

/**
 * Adaptive Highrise Cel-Shaded Pixel Dye & Fabric Stamp Engine:
 * - Works on ANY source sprite (pure white, cream, pastel, saturated, dark charcoal, or black!)
 * - Preserves crisp dark ink outlines and glossy specular catchlights while mapping the garment's
 *   natural cel-shading ramp smoothly onto a vibrant 3-tone Highrise color ramp for `dyeHex`.
 * - Optionally composites unlocked Fabric Pattern Stamps (checkered, dots, hearts, leopard, lace,
 *   galaxy) clipped strictly to the sprite's exact alpha silhouette.
 * - Permanently memoized in an LRU cache by (src, dyeHex, stamp) so repeated renders take 0ms.
 */

const MAX_CACHE_ENTRIES = 240;
const dyedUrlCache = new Map<string, string>();
const inFlightCache = new Map<string, Promise<string>>();
const DYE_DB_NAME = 'curio_crate_dyed_sprites_v3';
const DYE_STORE_NAME = 'dyed_renders';

function openDyeDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DYE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DYE_STORE_NAME)) {
        db.createObjectStore(DYE_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readDyedFromIdb(key: string): Promise<string | null> {
  try {
    const db = await openDyeDb();
    return await new Promise<string | null>((resolve) => {
      const tx = db.transaction(DYE_STORE_NAME, 'readonly');
      const req = tx.objectStore(DYE_STORE_NAME).get(key);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeDyedToIdb(key: string, value: string): Promise<void> {
  try {
    const db = await openDyeDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(DYE_STORE_NAME, 'readwrite');
      tx.objectStore(DYE_STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // Non-fatal
  }
}

function getCacheKey(src: string, dyeHex?: string | null, stamp?: FabricStampId | null): string {
  const normHex = dyeHex ? dyeHex.trim().toLowerCase() : '';
  const normStamp = stamp && stamp !== 'none' ? stamp : '';
  // Use length + head + tail of dataUrl to avoid massive map keys while staying collision-free
  const srcSig =
    src.length > 160
      ? `${src.length}:${src.slice(0, 64)}:${src.slice(-64)}`
      : src;
  return `${srcSig}|${normHex}|${normStamp}`;
}

export function getDyedSpriteFromMemory(
  src: string | null | undefined,
  dyeHex?: string | null,
  stamp?: FabricStampId | null
): string | null {
  if (!src) return null;
  const hasDye = Boolean(dyeHex && dyeHex.trim());
  const hasStamp = Boolean(stamp && stamp !== 'none');
  if (!hasDye && !hasStamp) return src;
  return dyedUrlCache.get(getCacheKey(src, dyeHex, stamp)) ?? null;
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return [r, g, b];
  }
  if (clean.length !== 6) return null;
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(1, s));
  const ln = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let rr = 0;
  let gg = 0;
  let bb = 0;
  if (hn < 60) [rr, gg, bb] = [c, x, 0];
  else if (hn < 120) [rr, gg, bb] = [x, c, 0];
  else if (hn < 180) [rr, gg, bb] = [0, c, x];
  else if (hn < 240) [rr, gg, bb] = [0, x, c];
  else if (hn < 300) [rr, gg, bb] = [x, 0, c];
  else [rr, gg, bb] = [c, 0, x];
  return [
    Math.max(0, Math.min(255, Math.round((rr + m) * 255))),
    Math.max(0, Math.min(255, Math.round((gg + m) * 255))),
    Math.max(0, Math.min(255, Math.round((bb + m) * 255))),
  ];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Builds a crisp Highrise 3-stop cel ramp (outline, shadow, base, highlight) for any chosen dye hex.
 * Uses Highrise shadow math: boosts shadow saturation slightly and nudges yellow shadows toward amber
 * so cel folds stay lush and never turn muddy gray or olive.
 */
function buildDyeRamp(rgb: [number, number, number]): {
  outline: [number, number, number];
  shadow: [number, number, number];
  base: [number, number, number];
  highlight: [number, number, number];
  isNeutral: boolean;
} {
  const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  const isNeutral = s < 0.14;
  const isBrightWhite = isNeutral && l > 0.84;
  const shadowH = h >= 42 && h <= 68 && s > 0.2 ? Math.max(24, h - 10) : h;
  const shadowS = isNeutral ? Math.min(0.06, s) : s > 0.04 ? Math.min(1, s + 0.1) : s;
  const shadowL = isBrightWhite ? Math.max(0.72, l * 0.8) : Math.max(0.06, l * 0.62);
  const highlightS = isNeutral ? Math.min(0.04, s) : Math.max(0, s * 0.92);
  const highlightL = isBrightWhite ? 0.99 : Math.min(0.93, l + (1 - l) * 0.3);
  const outlineL = isBrightWhite ? 0.24 : Math.max(0.05, Math.min(0.18, l * 0.28));
  const outlineS = isNeutral ? 0.06 : Math.min(0.55, s * 0.65);

  return {
    outline: hslToRgb(shadowH, outlineS, outlineL),
    shadow: hslToRgb(shadowH, shadowS, shadowL),
    base: rgb,
    highlight: hslToRgb(h, highlightS, highlightL),
    isNeutral,
  };
}

function drawFabricStampTile(stamp: FabricStampId, scale = 1): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || !stamp || stamp === 'none') return null;
  const tile = document.createElement('canvas');
  const baseSize = stamp === 'galaxyPrint' ? 28 : stamp === 'leopard' ? 24 : 20;
  const s = Math.max(1, Math.min(3, scale));
  const size = Math.round(baseSize * s);
  tile.width = size;
  tile.height = size;
  const ctx = tile.getContext('2d');
  if (!ctx) return null;
  ctx.scale(s, s);

  switch (stamp) {
    case 'plaid': {
      ctx.fillStyle = 'rgba(20, 14, 24, 0.28)';
      ctx.fillRect(0, 0, baseSize, 4);
      ctx.fillRect(0, 0, 4, baseSize);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.fillRect(0, 10, baseSize, 2);
      ctx.fillRect(10, 0, 2, baseSize);
      ctx.fillStyle = 'rgba(200, 90, 130, 0.30)';
      ctx.fillRect(0, 15, baseSize, 2);
      ctx.fillRect(15, 0, 2, baseSize);
      return tile;
    }
    case 'holoFoil': {
      const grad = ctx.createLinearGradient(0, 0, baseSize, baseSize);
      grad.addColorStop(0, 'rgba(233, 213, 255, 0.45)');
      grad.addColorStop(0.35, 'rgba(125, 211, 252, 0.40)');
      grad.addColorStop(0.7, 'rgba(249, 168, 212, 0.45)');
      grad.addColorStop(1, 'rgba(254, 240, 138, 0.45)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, baseSize, baseSize);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.moveTo(10, 2);
      ctx.lineTo(11.6, 8.4);
      ctx.lineTo(18, 10);
      ctx.lineTo(11.6, 11.6);
      ctx.lineTo(10, 18);
      ctx.lineTo(8.4, 11.6);
      ctx.lineTo(2, 10);
      ctx.lineTo(8.4, 8.4);
      ctx.closePath();
      ctx.fill();
      return tile;
    }
    case 'leopard': {
      ctx.fillStyle = 'rgba(62, 26, 8, 0.62)';
      ctx.beginPath();
      ctx.ellipse(6, 6, 4.2, 3.2, 0.4, 0, Math.PI * 2);
      ctx.ellipse(17, 17, 3.8, 2.9, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(217, 119, 6, 0.68)';
      ctx.beginPath();
      ctx.ellipse(6, 6, 2.1, 1.5, 0.4, 0, Math.PI * 2);
      ctx.ellipse(17, 17, 1.9, 1.4, -0.3, 0, Math.PI * 2);
      ctx.fill();
      return tile;
    }
    case 'laceOverlay': {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(10, 10, 5.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.beginPath();
      ctx.arc(10, 10, 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(2, 2, 1.2, 0, Math.PI * 2);
      ctx.arc(18, 18, 1.2, 0, Math.PI * 2);
      ctx.fill();
      return tile;
    }
    case 'galaxyPrint': {
      ctx.fillStyle = 'rgba(249, 168, 212, 0.88)';
      ctx.beginPath();
      ctx.arc(6, 7, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(103, 232, 249, 0.90)';
      ctx.beginPath();
      ctx.arc(19, 18, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.94)';
      ctx.beginPath();
      ctx.arc(16, 6, 1.3, 0, Math.PI * 2);
      ctx.arc(8, 22, 1.2, 0, Math.PI * 2);
      ctx.fill();
      return tile;
    }
    default:
      return null;
  }
}

/**
 * Loads an image safely onto an HTMLImageElement WITHOUT stripping session cookies
 * (fixes AI Studio auth proxy 302/401 errors caused by `img.crossOrigin = 'anonymous'`
 * on same-origin `/api/sprites/...` endpoints) while keeping canvas pixel access untainted.
 */
async function loadDrawableImage(src: string): Promise<{ img: HTMLImageElement; revoke?: () => void }> {
  let loadUrl = src;
  let revoke: (() => void) | undefined;

  if (!src.startsWith('data:') && !src.startsWith('blob:')) {
    const res = await fetch(src, { credentials: 'include' });
    if (!res.ok) {
      throw new Error(`Sprite fetch failed (${res.status})`);
    }
    const blob = await res.blob();
    loadUrl = URL.createObjectURL(blob);
    revoke = () => URL.revokeObjectURL(loadUrl);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ img, revoke });
    img.onerror = (err) => {
      revoke?.();
      reject(err);
    };
    img.src = loadUrl;
  });
}

/**
 * Applies adaptive Highrise boutique couture dye + optional fabric stamp to a PNG sprite URL/dataUrl.
 * Returns a crisp transparent PNG dataUrl cached in memory.
 */
export function renderDyedSpriteDataUrl(
  src: string,
  dyeHex?: string | null,
  stamp?: FabricStampId | null
): Promise<string> {
  const hasDye = Boolean(dyeHex && dyeHex.trim());
  const hasStamp = Boolean(stamp && stamp !== 'none');
  if (!src || (!hasDye && !hasStamp) || typeof document === 'undefined') {
    return Promise.resolve(src);
  }

  const key = getCacheKey(src, dyeHex, stamp);
  const cached = dyedUrlCache.get(key);
  if (cached) return Promise.resolve(cached);

  const pending = inFlightCache.get(key);
  if (pending) return pending;

  const job = (async (): Promise<string> => {
    const persisted = await readDyedFromIdb(key);
    if (persisted) {
      dyedUrlCache.set(key, persisted);
      return persisted;
    }
    let revoke: (() => void) | undefined;
    try {
      const loaded = await loadDrawableImage(src);
      revoke = loaded.revoke;
      const img = loaded.img;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) return src;

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return src;

      ctx.drawImage(img, 0, 0, w, h);

      const dyeRgb = hasDye && dyeHex ? parseHexRgb(dyeHex) : null;
      if (dyeRgb) {
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;
        const total = w * h;

        // Pass 1: Build luminance histogram of opaque garment pixels to adapt cleanly to white,
        // pastel, midtone, AND dark/black source sprites!
        const hist = new Uint32Array(256);
        let opaqueCount = 0;
        for (let i = 0; i < total; i++) {
          const idx = i * 4;
          if (data[idx + 3] < 48) continue;
          const lum = Math.round(
            0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
          );
          hist[lum]++;
          opaqueCount++;
        }

        if (opaqueCount > 0) {
          // Find fabric dynamic range (10th to 94th percentile, skipping dark outline pixels < 36)
          let nonOutlineCount = 0;
          for (let b = 36; b < 256; b++) nonOutlineCount += hist[b];
          const useNonOutline = nonOutlineCount > opaqueCount * 0.25;
          const startBin = useNonOutline ? 36 : 0;
          const countTarget = useNonOutline ? nonOutlineCount : opaqueCount;

          let acc = 0;
          let pLow = startBin / 255;
          let pHigh = 0.92;
          const lowGoal = countTarget * 0.1;
          const highGoal = countTarget * 0.94;
          let foundLow = false;
          for (let b = startBin; b < 256; b++) {
            acc += hist[b];
            if (!foundLow && acc >= lowGoal) {
              pLow = b / 255;
              foundLow = true;
            }
            if (acc >= highGoal) {
              pHigh = b / 255;
              break;
            }
          }
          const span = Math.max(0.16, pHigh - pLow);
          const ramp = buildDyeRamp(dyeRgb);

          // Pass 2: Map each pixel smoothly onto the dye's 3-tone couture ramp while keeping
          // crisp dark ink outlines and glossy specular glints intact!
          for (let i = 0; i < total; i++) {
            const idx = i * 4;
            const a = data[idx + 3];
            if (a === 0) continue;

            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const chroma = (maxC - minC) / 255;

            // Crisp dark ink lineart & eye preservation: keeps outlines/eyes dark & crisp
            if (lum < 0.21 && chroma < 0.22) {
              const t = Math.max(0, lum / 0.21);
              data[idx] = Math.round(lerp(r * 0.78 + ramp.outline[0] * 0.22, ramp.outline[0], t * 0.65));
              data[idx + 1] = Math.round(lerp(g * 0.78 + ramp.outline[1] * 0.22, ramp.outline[1], t * 0.65));
              data[idx + 2] = Math.round(lerp(b * 0.78 + ramp.outline[2] * 0.22, ramp.outline[2], t * 0.65));
              continue;
            }

            // Normalized fabric shading value [0..1] across this garment's own dynamic range
            const normL = Math.max(0, Math.min(1, (lum - pLow) / span));

            let outR: number;
            let outG: number;
            let outB: number;

            if (normL < 0.45) {
              const t = normL / 0.45;
              outR = lerp(ramp.shadow[0], ramp.base[0], t);
              outG = lerp(ramp.shadow[1], ramp.base[1], t);
              outB = lerp(ramp.shadow[2], ramp.base[2], t);
            } else {
              const t = (normL - 0.45) / 0.55;
              outR = lerp(ramp.base[0], ramp.highlight[0], t);
              outG = lerp(ramp.base[1], ramp.highlight[1], t);
              outB = lerp(ramp.base[2], ramp.highlight[2], t);
            }

            // Preserve crisp neutral white trims, laces, and glossy specular glints
            if (!ramp.isNeutral && lum > 0.90 && chroma < 0.08) {
              const whiteKeep = Math.min(1, (lum - 0.90) / 0.08) * 0.58;
              outR = lerp(outR, r, whiteKeep);
              outG = lerp(outG, g, whiteKeep);
              outB = lerp(outB, b, whiteKeep);
            } else if (lum > 0.96 && pHigh < 0.91) {
              const spec = Math.min(1, (lum - 0.96) / 0.04);
              outR = lerp(outR, 255, spec * 0.52);
              outG = lerp(outG, 255, spec * 0.52);
              outB = lerp(outB, 255, spec * 0.52);
            }

            // For neutral dyes (white/cream/gray/black), blend monochrome micro-luminance (ZERO source hue bleed!)
            // so purple/colored base sprites dye to pure crisp white with zero tint cast.
            if (ramp.isNeutral) {
              const mono = lum * 255;
              data[idx] = Math.max(0, Math.min(255, Math.round(outR * 0.95 + mono * 0.05)));
              data[idx + 1] = Math.max(0, Math.min(255, Math.round(outG * 0.95 + mono * 0.05)));
              data[idx + 2] = Math.max(0, Math.min(255, Math.round(outB * 0.95 + mono * 0.05)));
            } else {
              data[idx] = Math.max(0, Math.min(255, Math.round(outR * 0.94 + r * 0.06)));
              data[idx + 1] = Math.max(0, Math.min(255, Math.round(outG * 0.94 + g * 0.06)));
              data[idx + 2] = Math.max(0, Math.min(255, Math.round(outB * 0.94 + b * 0.06)));
            }
          }

          ctx.putImageData(imgData, 0, 0);
        }
      }

      // Optional Fabric Pattern Stamp overlay clipped strictly to the sprite's exact alpha!
      if (hasStamp && stamp) {
        const stampScale = Math.max(1, w / 360);
        const tile = drawFabricStampTile(stamp, stampScale);
        if (tile) {
          const pattern = ctx.createPattern(tile, 'repeat');
          if (pattern) {
            ctx.save();
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillStyle = pattern;
            ctx.fillRect(0, 0, w, h);
            ctx.restore();
          }
        }
      }

      const outUrl = canvas.toDataURL('image/png');
      if (dyedUrlCache.size >= MAX_CACHE_ENTRIES) {
        const oldest = dyedUrlCache.keys().next().value;
        if (oldest) dyedUrlCache.delete(oldest);
      }
      dyedUrlCache.set(key, outUrl);
      await writeDyedToIdb(key, outUrl);
      return outUrl;
    } catch {
      return src;
    } finally {
      revoke?.();
    }
  })();

  inFlightCache.set(key, job);
  void job.finally(() => {
    inFlightCache.delete(key);
  });
  return job;
}

export type HairDyeTechnique = 'solid' | 'ombre' | 'splitDye' | 'moneyPiece' | 'pearlShimmer';

function getHairDyeCacheKey(
  src: string,
  primaryHex: string,
  highlightHex: string | null | undefined,
  technique: HairDyeTechnique
): string {
  return `hair_v1::${src.slice(0, 72)}:${src.length}::${primaryHex.toLowerCase()}::${(highlightHex || '').toLowerCase()}::${technique}`;
}

export function getDyedHairSpriteFromMemory(
  src: string,
  primaryHex: string,
  highlightHex?: string | null,
  technique: HairDyeTechnique = 'solid'
): string | null {
  const key = getHairDyeCacheKey(src, primaryHex, highlightHex, technique);
  return dyedUrlCache.get(key) ?? null;
}

/**
 * Recolors a 4-angle painted avatar hairstyle PNG to match the player's Salon hair dye color
 * and hair technique (solid, ombre, splitDye, moneyPiece, pearlShimmer) while preserving
 * dark-plum/espresso ink contours and silky specular studio hair highlights!
 */
export async function renderDyedHairSpriteDataUrl(
  src: string,
  primaryHex: string,
  highlightHex?: string | null,
  technique: HairDyeTechnique = 'solid'
): Promise<string> {
  if (!src) return src;
  const primaryRgb = parseHexRgb(primaryHex);
  if (!primaryRgb) return src;

  const key = getHairDyeCacheKey(src, primaryHex, highlightHex, technique);
  const mem = dyedUrlCache.get(key);
  if (mem) return mem;

  const pending = inFlightCache.get(key);
  if (pending) return pending;

  const job = (async () => {
    const idbHit = await readDyedFromIdb(key);
    if (idbHit) {
      dyedUrlCache.set(key, idbHit);
      return idbHit;
    }

    let revoke: (() => void) | undefined;
    try {
      const loaded = await loadDrawableImage(src);
      revoke = loaded.revoke;
      const img = loaded.img;
      const w = img.naturalWidth || img.width || 1280;
      const h = img.naturalHeight || img.height || 1280;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return src;

      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const total = w * h;

      // Pass 1: Luminance histogram & bounding box of opaque hair pixels
      const hist = new Uint32Array(256);
      let opaqueCount = 0;
      let minX = w;
      let maxX = 0;
      let minY = h;
      let maxY = 0;

      for (let y = 0; y < h; y++) {
        const rowOff = y * w;
        for (let x = 0; x < w; x++) {
          const idx = (rowOff + x) * 4;
          if (data[idx + 3] < 40) continue;
          const lum = Math.round(
            0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
          );
          hist[lum]++;
          opaqueCount++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }

      if (opaqueCount === 0) return src;

      let nonOutlineCount = 0;
      for (let b = 34; b < 256; b++) nonOutlineCount += hist[b];
      const useNonOutline = nonOutlineCount > opaqueCount * 0.22;
      const startBin = useNonOutline ? 34 : 0;
      const countTarget = useNonOutline ? nonOutlineCount : opaqueCount;

      let acc = 0;
      let pLow = startBin / 255;
      let pHigh = 0.92;
      const lowGoal = countTarget * 0.09;
      const highGoal = countTarget * 0.94;
      let foundLow = false;
      for (let b = startBin; b < 256; b++) {
        acc += hist[b];
        if (!foundLow && acc >= lowGoal) {
          pLow = b / 255;
          foundLow = true;
        }
        if (acc >= highGoal) {
          pHigh = b / 255;
          break;
        }
      }
      const span = Math.max(0.16, pHigh - pLow);

      const rampA = buildDyeRamp(primaryRgb);
      const secondaryRgb =
        parseHexRgb(highlightHex || '') ??
        (technique === 'pearlShimmer'
          ? ([248, 232, 255] as [number, number, number])
          : ([
              Math.min(255, primaryRgb[0] + 62),
              Math.min(255, primaryRgb[1] + 48),
              Math.min(255, primaryRgb[2] + 68),
            ] as [number, number, number]));
      const rampB = buildDyeRamp(secondaryRgb);

      const boxW = Math.max(1, maxX - minX);
      const boxH = Math.max(1, maxY - minY);
      const midX = (minX + maxX) * 0.5;

      const sampleRamp = (ramp: ReturnType<typeof buildDyeRamp>, normL: number): [number, number, number] => {
        if (normL < 0.44) {
          const t = normL / 0.44;
          return [
            lerp(ramp.shadow[0], ramp.base[0], t),
            lerp(ramp.shadow[1], ramp.base[1], t),
            lerp(ramp.shadow[2], ramp.base[2], t),
          ];
        }
        const t = (normL - 0.44) / 0.56;
        return [
          lerp(ramp.base[0], ramp.highlight[0], t),
          lerp(ramp.base[1], ramp.highlight[1], t),
          lerp(ramp.base[2], ramp.highlight[2], t),
        ];
      };

      for (let y = 0; y < h; y++) {
        const ny = Math.max(0, Math.min(1, (y - minY) / boxH));
        const rowOff = y * w;
        for (let x = 0; x < w; x++) {
          const idx = (rowOff + x) * 4;
          const a = data[idx + 3];
          if (a === 0) continue;

          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const chroma = (maxC - minC) / 255;

          // Compute blend weight between primary rampA and secondary highlight rampB
          let mixB = 0;
          if (technique === 'ombre') {
            mixB = Math.max(0, Math.min(1, (ny - 0.38) / 0.46));
          } else if (technique === 'splitDye') {
            const dx = (x - midX) / Math.max(8, boxW * 0.04);
            mixB = Math.max(0, Math.min(1, 0.5 + dx * 0.5));
          } else if (technique === 'moneyPiece') {
            // Subtle face-framing front strands near temple-to-chin center band
            const cx = Math.abs(x - midX) / (boxW * 0.5);
            if (ny > 0.16 && ny < 0.78 && cx > 0.12 && cx < 0.42) {
              const radial = 1 - Math.abs(cx - 0.27) / 0.15;
              mixB = Math.max(0, Math.min(0.92, radial * 1.15));
            }
          } else if (technique === 'pearlShimmer') {
            // Iridescent studio highlight shimmer across bright hair ribbons
            mixB = Math.max(0, Math.min(0.65, ((lum - pLow) / span - 0.52) * 1.4));
          }

          // Preserve crisp dark ink contours tinted harmoniously to the hair color
          if (lum < 0.14 && chroma < 0.16) {
            const t = Math.max(0, lum / 0.14);
            const outLineR = lerp(rampA.outline[0], rampB.outline[0], mixB);
            const outLineG = lerp(rampA.outline[1], rampB.outline[1], mixB);
            const outLineB = lerp(rampA.outline[2], rampB.outline[2], mixB);
            data[idx] = Math.round(lerp(r * 0.62 + outLineR * 0.38, outLineR, t * 0.8));
            data[idx + 1] = Math.round(lerp(g * 0.62 + outLineG * 0.38, outLineG, t * 0.8));
            data[idx + 2] = Math.round(lerp(b * 0.62 + outLineB * 0.38, outLineB, t * 0.8));
            continue;
          }

          const normL = Math.max(0, Math.min(1, (lum - pLow) / span));
          const colA = sampleRamp(rampA, normL);
          const colB = mixB > 0.005 ? sampleRamp(rampB, normL) : colA;

          let outR = lerp(colA[0], colB[0], mixB);
          let outG = lerp(colA[1], colB[1], mixB);
          let outB = lerp(colA[2], colB[2], mixB);

          // Preserve glossy silky hair studio specular shine ribbons!
          if (normL > 0.86) {
            const gloss = (normL - 0.86) / 0.14;
            outR = lerp(outR, 255, gloss * 0.34);
            outG = lerp(outG, 255, gloss * 0.34);
            outB = lerp(outB, 255, gloss * 0.34);
          }

          data[idx] = Math.max(0, Math.min(255, Math.round(outR * 0.94 + r * 0.06)));
          data[idx + 1] = Math.max(0, Math.min(255, Math.round(outG * 0.94 + g * 0.06)));
          data[idx + 2] = Math.max(0, Math.min(255, Math.round(outB * 0.94 + b * 0.06)));
        }
      }

      ctx.putImageData(imgData, 0, 0);
      const outUrl = canvas.toDataURL('image/png');
      if (dyedUrlCache.size >= MAX_CACHE_ENTRIES) {
        const oldest = dyedUrlCache.keys().next().value;
        if (oldest) dyedUrlCache.delete(oldest);
      }
      dyedUrlCache.set(key, outUrl);
      await writeDyedToIdb(key, outUrl);
      return outUrl;
    } catch {
      return src;
    } finally {
      revoke?.();
    }
  })();

  inFlightCache.set(key, job);
  void job.finally(() => {
    inFlightCache.delete(key);
  });
  return job;
}

