import { CatalogItem, ItemCategory, OwnedItem, Rarity } from '../game/types';
import {
  getBaseSilhouetteKey,
  StaticSpriteManifest,
} from '../game/baseSpriteRegistry';
import { isWearablePaperdollItem } from '../game/hobbySeriesKit';
import {
  applySmoothAuraOvalFeather,
  applySoftChromaMatting,
  CHROMA_CHANNELS,
  detectBoxCutOrCorruptedLayerCanvas,
  DualChromaPlan,
  extractRegisteredAngleCanvas,
  getSlotViewport,
  isWideDollLayerCategory,
  pickOptimalDualChroma,
  renderPaperDollTemplateBase64,
  validateExtractedWearableSheet,
} from '../game/paperdollTemplate';
export {
  HIGHRISE_LAYER_ORDER,
  HIGHRISE_Z_ORDER,
  validateHighriseOutfit,
  renderHighrisePaperdoll,
  isBiologicalHighriseSlot,
} from '../game/highriseLayerEngine';
export type {
  HighriseSlot,
  EquippedLayer,
  HighriseItemBlueprint,
} from '../game/highriseLayerEngine';

export const SPRITE_STYLE_VERSION = 'v18_couture_hd';
export const SPRITE_ANGLES = ['threeQuarter', 'front', 'side', 'back'] as const;
export type SpriteAngle = (typeof SPRITE_ANGLES)[number];
export type SpriteViewMap = Record<SpriteAngle, string> & {
  thumbnail?: string;
  auraUnclippedV3?: boolean;
  auraWideV4?: boolean;
  wideLayerV5?: boolean;
  /** True when this colorway reuses a sibling canonical base silhouette (re-dyed client-side at $0 API cost) */
  reusedFromBase?: boolean;
};

const DB_NAME = 'curio_crate_sprites_v18_couture_hd_m4';
const STORE_NAME = 'sprite_views';
const DB_VERSION = 1;

// Permanent Painted-Art Vault: NEVER wipe browser sprite caches on startup.
// Fast synchronous L0 memory cache so cards & paper-doll avatar layers resolve in 0ms.
const viewMemoryCache = new Map<string, SpriteViewMap>();
const inFlightViewRequests = new Map<string, Promise<SpriteViewMap | null>>();
const syncedToServerKeys = new Set<string>();

type SpriteReadyListener = (spriteKey: string, dataUrl: string) => void;
type SpriteViewsReadyListener = (spriteKey: string, views: SpriteViewMap) => void;
type SpritesResetListener = () => void;
const spriteListeners = new Set<SpriteReadyListener>();
const spriteViewsListeners = new Set<SpriteViewsReadyListener>();
const spritesResetListeners = new Set<SpritesResetListener>();

// Optional static CDN/public pre-generated manifest (/sprites/manifest.json)
let staticManifestCache: StaticSpriteManifest | null | undefined = undefined;
let staticManifestPromise: Promise<StaticSpriteManifest | null> | null = null;

// Server index cache (tells us which 4-view paper-doll assets already live in SQLite on the server)
let serverIndexMap: Record<string, { isTransparent: boolean; hasAllViews: boolean; catalogId?: string; baseKey?: string }> | null = null;
let serverByCatalogIdMap: Record<string, string> = {};
let serverByBaseKeyMap: Record<string, string> = {};
let serverIndexPromise: Promise<
  Record<string, { isTransparent: boolean; hasAllViews: boolean; catalogId?: string; baseKey?: string }>
> | null = null;

export function subscribeSpriteReady(listener: SpriteReadyListener): () => void {
  spriteListeners.add(listener);
  return () => {
    spriteListeners.delete(listener);
  };
}

export function subscribeSpriteViewsReady(listener: SpriteViewsReadyListener): () => void {
  spriteViewsListeners.add(listener);
  return () => {
    spriteViewsListeners.delete(listener);
  };
}

export function subscribeSpritesReset(listener: SpritesResetListener): () => void {
  spritesResetListeners.add(listener);
  return () => {
    spritesResetListeners.delete(listener);
  };
}

/**
 * Wipes ALL generated item sprites from the server SQLite/disk store, browser IndexedDB,
 * and L0 memory cache, then notifies all mounted components to regenerate fresh from scratch.
 */
export async function resetAllSprites(): Promise<boolean> {
  try {
    await fetch('/api/sprites/reset-all', { method: 'POST' });
  } catch {
    // Still clear client caches even if server call fails
  }
  viewMemoryCache.clear();
  inFlightViewRequests.clear();
  serverIndexMap = {};
  serverIndexPromise = null;
  try {
    const db = await openSpriteDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IndexedDB errors
  }
  spritesResetListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore subscriber errors
    }
  });
  return true;
}

function emitViewsReady(spriteKey: string, views: SpriteViewMap): void {
  viewMemoryCache.set(spriteKey, views);
  spriteViewsListeners.forEach((fn) => {
    try {
      fn(spriteKey, views);
    } catch {
      // Ignore subscriber errors
    }
  });
  spriteListeners.forEach((fn) => {
    try {
      fn(spriteKey, views.thumbnail ?? views.threeQuarter ?? views.front);
    } catch {
      // Ignore subscriber errors
    }
  });
}

/**
 * Deterministic sprite key shared across Shop, Closet, Scrapbook, Unboxing, and the Paper-Doll Avatar.
 * Once generated ONCE for a catalog item, all 4 views (threeQuarter, front, side, back) are locked permanently.
 */
export function getSpriteKey(item: CatalogItem, owned?: OwnedItem): string {
  const traitIds =
    owned?.secondaryTraits && owned.secondaryTraits.length > 0
      ? owned.secondaryTraits
          .map((t) => t.id)
          .sort()
          .join('_')
      : '';
  const base = traitIds ? `${item.catalogId}__${traitIds}` : item.catalogId;
  return `${base}__${SPRITE_STYLE_VERSION}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export function getAllSpriteViewsFromMemory(spriteKey: string): SpriteViewMap | null {
  return viewMemoryCache.get(spriteKey) ?? null;
}

export function getSpriteViewFromMemory(
  spriteKey: string,
  angle: SpriteAngle = 'threeQuarter'
): string | null {
  const views = viewMemoryCache.get(spriteKey);
  if (!views) return null;
  return views[angle] ?? views.threeQuarter ?? views.front ?? null;
}

export function getSpriteFromMemory(spriteKey: string): string | null {
  const views = viewMemoryCache.get(spriteKey);
  if (!views) return null;
  return views.thumbnail ?? views.threeQuarter ?? views.front ?? null;
}

function openSpriteDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getCachedSpriteViews(key: string): Promise<SpriteViewMap | null> {
  const mem = viewMemoryCache.get(key);
  if (mem) return mem;
  try {
    const db = await openSpriteDB();
    const res = await new Promise<SpriteViewMap | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const val = req.result as SpriteViewMap | undefined;
        if (val && val.front && val.threeQuarter && val.side && val.back) {
          resolve(val);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
    if (res) {
      viewMemoryCache.set(key, res);
    }
    return res;
  } catch {
    return null;
  }
}

export async function cacheSpriteViews(key: string, views: SpriteViewMap): Promise<void> {
  viewMemoryCache.set(key, views);
  try {
    const db = await openSpriteDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(views, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // Ignore IndexedDB quota/private-mode errors
  }
}

async function deleteCachedSpriteViews(key: string): Promise<void> {
  viewMemoryCache.delete(key);
  try {
    const db = await openSpriteDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // Ignore IndexedDB errors
  }
}

function isStaticPublicSpriteUrl(url?: string | null): url is string {
  return typeof url === 'string' && url.startsWith('/sprites/');
}

function extractApiSpriteKeyFromUrl(url?: string | null): string | null {
  if (typeof url !== 'string' || !url.startsWith('/api/sprites/')) return null;
  const rest = url.slice('/api/sprites/'.length);
  const slashIdx = rest.indexOf('/');
  const encodedKey = slashIdx >= 0 ? rest.slice(0, slashIdx) : rest;
  try {
    return decodeURIComponent(encodedKey);
  } catch {
    return encodedKey;
  }
}

function areApiViewsPresentInServerIndex(
  views: SpriteViewMap,
  liveIndex: Record<string, { isTransparent: boolean; hasAllViews: boolean; catalogId?: string; baseKey?: string }>
): boolean {
  const urls = [views.threeQuarter, views.front, views.side, views.back, views.thumbnail];
  for (const u of urls) {
    const key = extractApiSpriteKeyFromUrl(u);
    if (key && !liveIndex[key]) {
      return false;
    }
  }
  return true;
}

export function invalidateBrokenSpriteViews(spriteKey: string): void {
  viewMemoryCache.delete(spriteKey);
  void deleteCachedSpriteViews(spriteKey);
}

async function getStaticSpriteManifest(): Promise<StaticSpriteManifest | null> {
  if (staticManifestCache !== undefined) return staticManifestCache;
  if (staticManifestPromise) return staticManifestPromise;
  staticManifestPromise = (async () => {
    try {
      const res = await fetch('/sprites/manifest.json');
      if (!res.ok) {
        staticManifestCache = null;
        return null;
      }
      const data = (await res.json()) as StaticSpriteManifest;
      if (data && (data.byCatalogId || data.byBaseKey)) {
        staticManifestCache = data;
        return data;
      }
      staticManifestCache = null;
      return null;
    } catch {
      staticManifestCache = null;
      return null;
    } finally {
      staticManifestPromise = null;
    }
  })();
  return staticManifestPromise;
}

// Eagerly warm the zero-cost pre-generated sprite manifest at startup so items render on frame 0
if (typeof window !== 'undefined') {
  void getStaticSpriteManifest();
}

export function getStaticManifestViewsSync(item: CatalogItem): SpriteViewMap | null {
  const manifest = staticManifestCache;
  if (!manifest) return null;
  const exact = manifest.byCatalogId?.[item.catalogId];
  const baseKey = !exact ? getBaseSilhouetteKey(item) : null;
  const baseHit = baseKey ? manifest.byBaseKey?.[baseKey] : undefined;
  const hit = exact ?? baseHit;
  if (
    !hit?.views?.threeQuarter ||
    !hit.views.front ||
    !hit.views.side ||
    !hit.views.back ||
    !isStaticPublicSpriteUrl(hit.views.threeQuarter) ||
    !isStaticPublicSpriteUrl(hit.views.front) ||
    !isStaticPublicSpriteUrl(hit.views.side) ||
    !isStaticPublicSpriteUrl(hit.views.back)
  ) {
    return null;
  }
  return {
    threeQuarter: hit.views.threeQuarter,
    front: hit.views.front,
    side: hit.views.side,
    back: hit.views.back,
    thumbnail: isStaticPublicSpriteUrl(hit.views.thumbnail)
      ? hit.views.thumbnail
      : hit.views.threeQuarter,
    reusedFromBase: Boolean(baseHit && !exact),
  };
}

async function getServerSpriteIndex(): Promise<
  Record<string, { isTransparent: boolean; hasAllViews: boolean; catalogId?: string; baseKey?: string }>
> {
  if (serverIndexMap) return serverIndexMap;
  if (serverIndexPromise) return serverIndexPromise;
  serverIndexPromise = (async () => {
    try {
      const res = await fetch('/api/sprites-index');
      if (!res.ok) return {};
      const data = await res.json();
      serverIndexMap = data.sprites ?? {};
      serverByCatalogIdMap = data.byCatalogId ?? {};
      serverByBaseKeyMap = data.byBaseKey ?? {};
      return serverIndexMap!;
    } catch {
      return {};
    } finally {
      serverIndexPromise = null;
    }
  })();
  return serverIndexPromise;
}

type BackdropKind = 'chromaGreen' | 'chromaMagenta' | 'chromaCyan' | 'nearWhite';

function detectQuadrantBackdrop(data: Uint8ClampedArray, w: number, h: number): BackdropKind {
  // Find the opaque bounding box so we detect chroma squares BOTH on raw 1024x1024 sheets
  // AND on already-saved thumbnails that have a transparent outer padding margin!
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  const stepX = Math.max(1, Math.floor(w / 64));
  const stepY = Math.max(1, Math.floor(h / 64));
  for (let y = 0; y < h; y += stepY) {
    for (let x = 0; x < w; x += stepX) {
      if (data[(y * w + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX + 4 || maxY <= minY + 4) {
    minX = 0;
    minY = 0;
    maxX = w - 1;
    maxY = h - 1;
  }

  const insetX = Math.max(2, Math.min(8, Math.floor((maxX - minX) * 0.03)));
  const insetY = Math.max(2, Math.min(8, Math.floor((maxY - minY) * 0.03)));
  const midX = Math.floor((minX + maxX) / 2);
  const midY = Math.floor((minY + maxY) / 2);
  const sampleCoords = [
    [minX + insetX, minY + insetY],
    [maxX - insetX, minY + insetY],
    [minX + insetX, maxY - insetY],
    [maxX - insetX, maxY - insetY],
    [midX, minY + insetY],
    [midX, maxY - insetY],
    [minX + insetX, midY],
    [maxX - insetX, midY],
  ];
  let greenVotes = 0;
  let magentaVotes = 0;
  let cyanVotes = 0;

  for (const [sx, sy] of sampleCoords) {
    const cx = Math.max(0, Math.min(w - 1, sx));
    const cy = Math.max(0, Math.min(h - 1, sy));
    const i4 = (cy * w + cx) * 4;
    if (data[i4 + 3] < 24) continue;
    const r = data[i4];
    const g = data[i4 + 1];
    const b = data[i4 + 2];
    if (g > 150 && g - r > 52 && g - b > 52) {
      greenVotes++;
    } else if (r > 150 && b > 150 && r - g > 52 && b - g > 52) {
      magentaVotes++;
    } else if (g > 145 && b > 145 && g - r > 50 && b - r > 50) {
      cyanVotes++;
    }
  }

  if (greenVotes >= 3) return 'chromaGreen';
  if (magentaVotes >= 3) return 'chromaMagenta';
  if (cyanVotes >= 3) return 'chromaCyan';
  return 'nearWhite';
}

/**
 * Edge-aware BFS chroma-key & spill-suppression processor on a single quadrant Canvas:
 * - Automatically detects pure chroma-key green (#00FF00), pure chroma-key magenta (#FF00FF),
 *   pure chroma-key cyan (#00FFFF), or legacy pure white (#FFFFFF) from outer corners of the opaque region.
 * - On chroma-key backdrops, preserves 100% of white garments, sneakers, lace, and pale auras
 *   while applying clean green/magenta/cyan spill suppression on anti-aliased edge rims.
 * - Never clips dark hat horns, shoe soles, or floating aura particles on chroma-key sheets!
 */
function keyOutQuadrantBackdrop(sourceCanvas: HTMLCanvasElement): BackdropKind {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 'nearWhite';

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const kind = detectQuadrantBackdrop(data, w, h);

  const isBgPixel = (idx4: number): boolean => {
    const a = data[idx4 + 3];
    if (a < 18) return true;
    const r = data[idx4];
    const g = data[idx4 + 1];
    const b = data[idx4 + 2];

    if (kind === 'chromaGreen') {
      return g > 135 && g - r > 42 && g - b > 42;
    }
    if (kind === 'chromaMagenta') {
      return r > 135 && b > 135 && r - g > 42 && b - g > 42;
    }
    if (kind === 'chromaCyan') {
      return g > 130 && b > 130 && g - r > 42 && b - r > 42;
    }
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    return r > 228 && g > 228 && b > 228 && sat < 24;
  };

  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x: number, y: number) => {
    const p = y * w + x;
    if (visited[p]) return;
    if (isBgPixel(p * 4)) {
      visited[p] = 1;
      isBg[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x, 0);
    trySeed(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    trySeed(0, y);
    trySeed(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;

    const neighbors = [
      x > 0 ? p - 1 : -1,
      x < w - 1 ? p + 1 : -1,
      y > 0 ? p - w : -1,
      y < h - 1 ? p + w : -1,
    ];

    for (let n = 0; n < 4; n++) {
      const np = neighbors[n];
      if (np < 0 || visited[np]) continue;
      visited[np] = 1;
      if (isBgPixel(np * 4)) {
        isBg[np] = 1;
        queue[tail++] = np;
      }
    }
  }

  // Also clear enclosed interior chroma-key pockets (e.g., between handles, bows, pant legs, aura rings)
  if (kind === 'chromaGreen' || kind === 'chromaMagenta' || kind === 'chromaCyan') {
    for (let p = 0; p < total; p++) {
      if (isBg[p]) continue;
      const i4 = p * 4;
      if (data[i4 + 3] < 18) {
        isBg[p] = 1;
        continue;
      }
      const r = data[i4];
      const g = data[i4 + 1];
      const b = data[i4 + 2];
      if (
        (kind === 'chromaGreen' && g > 175 && g - r > 70 && g - b > 70) ||
        (kind === 'chromaMagenta' && r > 175 && b > 175 && r - g > 70 && b - g > 70) ||
        (kind === 'chromaCyan' && g > 165 && b > 165 && g - r > 65 && b - r > 65)
      ) {
        isBg[p] = 1;
      }
    }
  }

  // Apply true local-foreground soft alpha-matting & color decontamination on chroma backdrops
  if (kind === 'chromaGreen' || kind === 'chromaMagenta' || kind === 'chromaCyan') {
    const bgSpec =
      kind === 'chromaGreen'
        ? CHROMA_CHANNELS.green
        : kind === 'chromaMagenta'
          ? CHROMA_CHANNELS.magenta
          : CHROMA_CHANNELS.cyan;
    applySoftChromaMatting(data, w, h, isBg, bgSpec);
  } else {
    for (let p = 0; p < total; p++) {
      const i4 = p * 4;
      if (isBg[p]) {
        data[i4 + 3] = 0;
        continue;
      }
      const x = p % w;
      const y = (p - x) / w;
      const touchesBg =
        (x > 0 && isBg[p - 1]) ||
        (x < w - 1 && isBg[p + 1]) ||
        (y > 0 && isBg[p - w]) ||
        (y < h - 1 && isBg[p + w]);
      if (!touchesBg) continue;
      const r = data[i4];
      const g = data[i4 + 1];
      const b = data[i4 + 2];
      const lum = (r + g + b) / 3;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (lum > 202 && sat < 34) {
        const factor = Math.max(0, Math.min(1, 1 - (lum - 202) / 53));
        data[i4 + 3] = Math.round(data[i4 + 3] * factor);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return kind;
}

/**
 * Fast client-side detector (<2ms): checks whether an already-cached image still has an un-keyed
 * neon chroma-key cyan/green/magenta square backdrop so we can strip it locally with ZERO API calls!
 */
function imageUrlHasOpaqueChromaBackdrop(dataUrl: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (!dataUrl) {
      resolve(false);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = Math.min(256, img.naturalWidth || img.width || 0);
        const h = Math.min(256, img.naturalHeight || img.height || 0);
        if (w < 16 || h < 16) {
          resolve(false);
          return;
        }
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(false);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const kind = detectQuadrantBackdrop(ctx.getImageData(0, 0, w, h).data, w, h);
        resolve(kind === 'chromaCyan' || kind === 'chromaGreen' || kind === 'chromaMagenta');
      } catch {
        resolve(false);
      }
    };
    img.onerror = () => resolve(false);
    img.src = dataUrl;
  });
}

function stripChromaBackdropInPlace(dataUrl: string, tightCrop = false): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || 512;
        const h = img.naturalHeight || img.height || 512;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        keyOutQuadrantBackdrop(c);
        resolve(tightCrop ? createTightThumbnailFromCanvas(c, 512) : canvasToCompactDataUrl(c, 0.9));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function healChromaBackdropsInViewsLocally(
  views: SpriteViewMap,
  options?: { isSalonIcon?: boolean }
): Promise<{ views: SpriteViewMap; changed: boolean }> {
  const isSalonIcon = Boolean(options?.isSalonIcon);
  if (isSalonIcon) {
    const src = views.thumbnail ?? views.threeQuarter ?? views.front;
    if (!src || !(await imageUrlHasOpaqueChromaBackdrop(src))) {
      return { views, changed: false };
    }
    const cleaned = await stripChromaBackdropInPlace(src, true);
    return {
      views: {
        ...views,
        threeQuarter: cleaned,
        front: cleaned,
        side: cleaned,
        back: cleaned,
        thumbnail: cleaned,
      },
      changed: true,
    };
  }

  let changed = false;
  const next: SpriteViewMap = { ...views };
  if (views.thumbnail && (await imageUrlHasOpaqueChromaBackdrop(views.thumbnail))) {
    next.thumbnail = await stripChromaBackdropInPlace(views.thumbnail, true);
    changed = true;
  }
  const angleChecks = await Promise.all(
    SPRITE_ANGLES.map((angle) => imageUrlHasOpaqueChromaBackdrop(views[angle]))
  );
  if (angleChecks.some(Boolean)) {
    await Promise.all(
      SPRITE_ANGLES.map(async (angle, idx) => {
        if (angleChecks[idx]) {
          next[angle] = await stripChromaBackdropInPlace(views[angle], false);
        }
      })
    );
    changed = true;
  }
  return { views: next, changed };
}

function canvasToCompactDataUrl(canvas: HTMLCanvasElement, quality = 0.9): string {
  try {
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp')) return webp;
  } catch {
    // Fallback to PNG
  }
  return canvas.toDataURL('image/png');
}

/**
 * Preserves full-quadrant coordinates uniformly into outSize x outSize (NO tight-crop/center!)
 * for Highrise static-template paperdoll canvas compositing.
 */
export function normalizeQuadrantForPaperdoll(
  sourceCanvas: HTMLCanvasElement,
  outSize = 512
): string {
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outSize;
  outCanvas.height = outSize;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return canvasToCompactDataUrl(sourceCanvas, 0.9);

  outCtx.drawImage(
    sourceCanvas,
    0,
    0,
    sourceCanvas.width,
    sourceCanvas.height,
    0,
    0,
    outSize,
    outSize
  );
  return canvasToCompactDataUrl(outCanvas, 0.9);
}

/**
 * Tight-crops & centers a keyed quadrant ONLY for UI thumbnails (Shop, Closet, Scrapbook cards)
 * and slot-anchored cutouts.
 */
export function createTightThumbnailFromCanvas(
  sourceCanvas: HTMLCanvasElement,
  outSize = 512
): string {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return sourceCanvas.toDataURL('image/png');

  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 42) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX > minX + 10 && maxY > minY + 10) {
    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const side = Math.max(cropW, cropH);
    const pad = Math.round(outSize * 0.06);
    const outCanvas = document.createElement('canvas');
    outCanvas.width = outSize;
    outCanvas.height = outSize;
    const outCtx = outCanvas.getContext('2d');
    if (outCtx) {
      outCtx.imageSmoothingEnabled = true;
      outCtx.imageSmoothingQuality = 'high';
      const drawScale = (outSize - pad * 2) / side;
      const dw = cropW * drawScale;
      const dh = cropH * drawScale;
      const dx = (outSize - dw) / 2;
      const dy = (outSize - dh) / 2;
      outCtx.drawImage(sourceCanvas, minX, minY, cropW, cropH, dx, dy, dw, dh);
      return canvasToCompactDataUrl(outCanvas, 0.9);
    }
  }

  return normalizeQuadrantForPaperdoll(sourceCanvas, outSize);
}

/**
 * Tight-crops a keyed quadrant to its EXACT natural garment aspect ratio (zero square padding bloat!)
 * so tall pants/dresses and wide hats/glasses/shoes scale accurately to anatomical SVG anchor boxes.
 */
export function createTightLayerCutoutFromCanvas(
  sourceCanvas: HTMLCanvasElement,
  maxDim = 512
): string {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return sourceCanvas.toDataURL('image/png');

  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX > minX + 10 && maxY > minY + 10) {
    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const scale = Math.min(1, maxDim / Math.max(cropW, cropH));
    const pad = 4;
    const dw = Math.max(16, Math.round(cropW * scale));
    const dh = Math.max(16, Math.round(cropH * scale));
    const outCanvas = document.createElement('canvas');
    outCanvas.width = dw + pad * 2;
    outCanvas.height = dh + pad * 2;
    const outCtx = outCanvas.getContext('2d');
    if (outCtx) {
      outCtx.drawImage(sourceCanvas, minX, minY, cropW, cropH, pad, pad, dw, dh);
      return outCanvas.toDataURL('image/png');
    }
  }

  return normalizeQuadrantForPaperdoll(sourceCanvas, maxDim);
}

/**
 * Slices a unified 2x2 Highrise Paper-Doll Turnaround Sheet into 4 separate transparent
 * cutout PNGs matching the official Highrise reference order 1:1:
 *   Top-Left     -> threeQuarter (Highrise primary 3/4 view)
 *   Top-Right    -> front
 *   Bottom-Left  -> side
 *   Bottom-Right -> back
 * Plus a dedicated tight-cropped square `thumbnail` derived from the primary 3/4 view.
 */
export function slicePaperDollSheetTo4Views(
  sheetDataUrl: string,
  options?: {
    preserveFullDollCanvas?: boolean;
    wideAura?: boolean;
    wideLayer?: boolean;
    category?: ItemCategory | string;
    useSlotViewport?: boolean;
  }
): Promise<SpriteViewMap> {
  const preserveFullDollCanvas = Boolean(options?.preserveFullDollCanvas);
  const wideAura = Boolean(options?.wideAura || options?.category === 'aura');
  const isWide = Boolean(
    wideAura ||
      options?.wideLayer ||
      (preserveFullDollCanvas && isWideDollLayerCategory(options?.category))
  );
  const useSlotViewport = Boolean(options?.useSlotViewport && options?.category);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = img.naturalWidth || img.width || 1024;
      const h = img.naturalHeight || img.height || 1024;
      const halfW = Math.floor(w / 2);
      const halfH = Math.floor(h / 2);
      const insetX = preserveFullDollCanvas ? 0 : Math.max(2, Math.floor(w * 0.018));
      const insetY = preserveFullDollCanvas ? 0 : Math.max(2, Math.floor(h * 0.018));

      const processQuadrant = (
        sx: number,
        sy: number,
        sw: number,
        sh: number,
        withSquareThumb = false
      ): { layer: string; thumb: string } => {
        const c = document.createElement('canvas');
        c.width = sw;
        c.height = sh;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return { layer: sheetDataUrl, thumb: sheetDataUrl };
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        keyOutQuadrantBackdrop(c);
        // CRITICAL: Never tight-crop wearable paperdoll layers — map full quadrant cleanly onto 360x640 or 640x640!
        let layer: string;
        if (preserveFullDollCanvas) {
          const dollC = document.createElement('canvas');
          dollC.width = isWide ? 640 : 360;
          dollC.height = 640;
          const dctx = dollC.getContext('2d');
          if (dctx) {
            if (useSlotViewport && options?.category) {
              const vp = getSlotViewport(options.category);
              const xOff = isWide ? 140 : 0;
              dctx.drawImage(c, 0, 0, sw, sh, vp.x + xOff, vp.y, vp.size, vp.size);
            } else {
              if (!isWide) dctx.translate(-140, 0);
              dctx.drawImage(c, 0, 0, sw, sh, 0, 0, 640, 640);
            }
          }
          if (wideAura) {
            applySmoothAuraOvalFeather(dollC, { isNarrow: false });
          }
          layer = canvasToCompactDataUrl(dollC, 0.9);
        } else {
          layer = createTightLayerCutoutFromCanvas(c, 512);
        }
        const thumb = withSquareThumb ? createTightThumbnailFromCanvas(c, 512) : layer;
        return { layer, thumb };
      };

      const qw = Math.max(32, halfW - insetX * 2);
      const qh = Math.max(32, halfH - insetY * 2);

      // 1:1 with server prompt & official Highrise turnaround reference sheets:
      // Top-Left = 3/4 Highrise, Top-Right = Front, Bottom-Left = Side, Bottom-Right = Back
      const qThreeQuarter = processQuadrant(insetX, insetY, qw, qh, true);
      const qFront = processQuadrant(halfW + insetX, insetY, qw, qh);
      const qSide = processQuadrant(insetX, halfH + insetY, qw, qh);
      const qBack = processQuadrant(halfW + insetX, halfH + insetY, qw, qh);

      resolve({
        threeQuarter: qThreeQuarter.layer,
        front: qFront.layer,
        side: qSide.layer,
        back: qBack.layer,
        thumbnail: qThreeQuarter.thumb,
        ...(wideAura ? { auraUnclippedV3: true, auraWideV4: true } : {}),
        ...(preserveFullDollCanvas && isWide ? { wideLayerV5: true } : {}),
      });
    };
    img.onerror = () => {
      resolve({
        threeQuarter: sheetDataUrl,
        front: sheetDataUrl,
        side: sheetDataUrl,
        back: sheetDataUrl,
        thumbnail: sheetDataUrl,
      });
    };
    img.src = sheetDataUrl;
  });
}

/**
 * Slices a Highrise Outline-Fill Dual-Chroma 2x2 dressed mannequin sheet into 4 pixel-registered
 * 360x640 transparent paper-doll layers (threeQuarter, front, side, back) + a crisp zoomed-in
 * 512x512 square thumbnail for Shop/Closet/Scrapbook cards.
 */
export function extractRegisteredPaperDollViews(
  sheetDataUrl: string,
  chromaPlan: DualChromaPlan,
  category?: ItemCategory | string,
  itemName?: string
): Promise<SpriteViewMap & { __qualityValid?: boolean; __qualityReason?: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      try {
        const w = img.naturalWidth || img.width || 1024;
        const h = img.naturalHeight || img.height || 1024;
        const halfW = Math.floor(w / 2);
        const halfH = Math.floor(h / 2);

        const [cThreeQuarter, cFront, cSide, cBack] = await Promise.all([
          extractRegisteredAngleCanvas(img, 0, 0, halfW, halfH, 'threeQuarter', chromaPlan, category, itemName),
          extractRegisteredAngleCanvas(img, halfW, 0, halfW, halfH, 'front', chromaPlan, category, itemName),
          extractRegisteredAngleCanvas(img, 0, halfH, halfW, halfH, 'side', chromaPlan, category, itemName),
          extractRegisteredAngleCanvas(img, halfW, halfH, halfW, halfH, 'back', chromaPlan, category, itemName),
        ]);

        const quality = validateExtractedWearableSheet(
          [cThreeQuarter, cFront, cSide, cBack],
          category
        );

        // Build ultra-crisp 768px HD Shop/Closet thumbnail directly from the native slot-zoomed 2K quadrant!
        const thumbnail = createTightThumbnailFromCanvas(cThreeQuarter.nativeQuadCanvas, 768);
        resolve({
          threeQuarter: canvasToCompactDataUrl(cThreeQuarter.dollCanvas, 0.9),
          front: canvasToCompactDataUrl(cFront.dollCanvas, 0.9),
          side: canvasToCompactDataUrl(cSide.dollCanvas, 0.9),
          back: canvasToCompactDataUrl(cBack.dollCanvas, 0.9),
          thumbnail,
          ...(category === 'aura' ? { auraUnclippedV3: true, auraWideV4: true } : {}),
          ...(isWideDollLayerCategory(category) ? { wideLayerV5: true } : {}),
          __qualityValid: quality.valid,
          __qualityReason: quality.reason,
        });
      } catch {
        const fallback = await slicePaperDollSheetTo4Views(sheetDataUrl, {
          preserveFullDollCanvas: true,
          wideAura: category === 'aura',
          wideLayer: isWideDollLayerCategory(category),
          category,
          useSlotViewport: true,
        });
        resolve({ ...fallback, __qualityValid: true });
      }
    };
    img.onerror = () => {
      resolve({
        threeQuarter: sheetDataUrl,
        front: sheetDataUrl,
        side: sheetDataUrl,
        back: sheetDataUrl,
        thumbnail: sheetDataUrl,
        __qualityValid: false,
      });
    };
    img.src = sheetDataUrl;
  });
}

async function fetchUrlAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function fetchAll4ViewsFromServer(
  spriteKey: string,
  urls?: Partial<Record<SpriteAngle, string>>
): Promise<SpriteViewMap | null> {
  const [results, thumbUrl] = await Promise.all([
    Promise.all(
      SPRITE_ANGLES.map(async (angle) => {
        const url = urls?.[angle] ?? `/api/sprites/${encodeURIComponent(spriteKey)}/view/${angle}`;
        const dataUrl = await fetchUrlAsDataUrl(url);
        return [angle, dataUrl] as const;
      })
    ),
    fetchUrlAsDataUrl(`/api/sprites/${encodeURIComponent(spriteKey)}`),
  ]);
  const map: Partial<SpriteViewMap> = {};
  for (const [angle, dataUrl] of results) {
    if (!dataUrl) return null;
    map[angle] = dataUrl;
  }
  if (thumbUrl) {
    map.thumbnail = thumbUrl;
  }
  return map as SpriteViewMap;
}

async function persistAll4ViewsToServer(
  spriteKey: string,
  views: SpriteViewMap,
  meta?: { catalogId?: string; itemName?: string; category?: string }
): Promise<void> {
  try {
    const res = await fetch(`/api/sprites/${encodeURIComponent(spriteKey)}/views`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ views, meta }),
    });
    if (res.ok) {
      syncedToServerKeys.add(spriteKey);
      if (serverIndexMap) {
        serverIndexMap[spriteKey] = {
          isTransparent: true,
          hasAllViews: true,
          catalogId: meta?.catalogId,
        };
      }
      if (meta?.catalogId) {
        serverByCatalogIdMap[meta.catalogId] = spriteKey;
      }
    }
  } catch {
    // Non-fatal: client IndexedDB already cached all 4 transparent views
  }
}

// Self-healing bidirectional sync: if IndexedDB holds permanently painted art that a restarted server lost,
// silently upload it back to the server so it stays locked across both layers without EVER regenerating.
function ensureServerHasLocalViews(
  spriteKey: string,
  views: SpriteViewMap,
  item: CatalogItem
): void {
  if (views.reusedFromBase || syncedToServerKeys.has(spriteKey)) return;
  void getServerSpriteIndex().then((index) => {
    if (index[spriteKey]?.hasAllViews) {
      syncedToServerKeys.add(spriteKey);
      return;
    }
    syncedToServerKeys.add(spriteKey);
    void persistAll4ViewsToServer(spriteKey, views, {
      catalogId: item.catalogId,
      itemName: item.name,
      category: item.category,
    });
  });
}

function auraViewNeedsBorderSoftening(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = img.naturalWidth || img.width || 0;
      const h = img.naturalHeight || img.height || 0;
      if (w < 8 || h < 8) {
        resolve(false);
        return;
      }
      // Any narrow 360x640 / 720x1280 aura has compressed side bounds and should be oval-feathered & widened to 1:1
      if (w < h * 0.85) {
        resolve(true);
        return;
      }
      try {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(false);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        const pad = 6;
        // Scan outer 6px border strips for any hard-sliced opaque/semi-opaque aura pixels
        for (let y = 0; y < h; y++) {
          const isTopOrBot = y < pad || y >= h - pad;
          if (isTopOrBot) {
            for (let x = 0; x < w; x++) {
              if (data[(y * w + x) * 4 + 3] > 12) {
                resolve(true);
                return;
              }
            }
          } else {
            for (let x = 0; x < pad; x++) {
              if (data[(y * w + x) * 4 + 3] > 12) {
                resolve(true);
                return;
              }
            }
            for (let x = w - pad; x < w; x++) {
              if (data[(y * w + x) * 4 + 3] > 12) {
                resolve(true);
                return;
              }
            }
          }
        }
        resolve(false);
      } catch {
        resolve(false);
      }
    };
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

function softenAuraViewDataUrl(url: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || 0;
        const h = img.naturalHeight || img.height || 0;
        if (w < 8 || h < 8) {
          resolve(url);
          return;
        }
        const isNarrow = w < h * 0.85;
        const work = document.createElement('canvas');
        work.width = w;
        work.height = h;
        const wctx = work.getContext('2d', { willReadFrequently: true });
        if (!wctx) {
          resolve(url);
          return;
        }
        wctx.drawImage(img, 0, 0, w, h);
        applySmoothAuraOvalFeather(work, { isNarrow });

        if (isNarrow) {
          const targetSize = Math.max(h, w);
          const wide = document.createElement('canvas');
          wide.width = targetSize;
          wide.height = targetSize;
          const wideCtx = wide.getContext('2d');
          if (wideCtx) {
            const dx = Math.round((targetSize - w) / 2);
            const dy = Math.round((targetSize - h) / 2);
            wideCtx.drawImage(work, dx, dy);
            resolve(canvasToCompactDataUrl(wide, 0.9));
            return;
          }
        }

        resolve(canvasToCompactDataUrl(work, 0.9));
      } catch {
        resolve(url);
      }
    };
    img.onerror = () => resolve(url);
    img.src = url;
  });
}

function isAuraImageNarrowClipped(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = img.naturalWidth || img.width || 0;
      const h = img.naturalHeight || img.height || 0;
      resolve(w > 8 && h > 8 && w < h * 0.85);
    };
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

async function auraViewsHaveNarrowCut(views: SpriteViewMap): Promise<boolean> {
  const results = await Promise.all(
    SPRITE_ANGLES.map((angle) => isAuraImageNarrowClipped(views[angle]))
  );
  return results.some(Boolean);
}

async function sanitizeAuraViewsIfNeeded(
  views: SpriteViewMap
): Promise<{ views: SpriteViewMap; changed: boolean }> {
  const checks = await Promise.all(
    SPRITE_ANGLES.map((angle) => auraViewNeedsBorderSoftening(views[angle]))
  );
  if (!checks.some(Boolean)) {
    if (!views.auraUnclippedV3 || !views.auraWideV4) {
      return { views: { ...views, auraUnclippedV3: true, auraWideV4: true }, changed: true };
    }
    return { views, changed: false };
  }
  const updated: SpriteViewMap = { ...views, auraUnclippedV3: true, auraWideV4: true };
  await Promise.all(
    SPRITE_ANGLES.map(async (angle, idx) => {
      if (checks[idx]) {
        updated[angle] = await softenAuraViewDataUrl(views[angle]);
      }
    })
  );
  return { views: updated, changed: true };
}

const repairedWearableKeys = new Set<string>();

function checkWearableUrlCorruptedOrBoxCut(
  url: string,
  category?: ItemCategory | string
): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || 0;
        const h = img.naturalHeight || img.height || 0;
        if (w < 64 || h < 64) {
          resolve(false);
          return;
        }
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(false);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(detectBoxCutOrCorruptedLayerCanvas(c, category));
      } catch {
        resolve(false);
      }
    };
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

async function wearableViewsNeedRepair(
  views: SpriteViewMap,
  category?: ItemCategory | string
): Promise<boolean> {
  if (
    !category ||
    category === 'aura' ||
    category === 'hair' ||
    category === 'beauty' ||
    views.wideLayerV5
  ) {
    return false;
  }
  const [bad34, badFront] = await Promise.all([
    checkWearableUrlCorruptedOrBoxCut(views.threeQuarter, category),
    checkWearableUrlCorruptedOrBoxCut(views.front, category),
  ]);
  return bad34 || badFront;
}

/**
 * Checks L0 memory -> L1 IndexedDB -> L2 Server SQLite WITHOUT triggering AI generation.
 * Hydrates all 4 locked angles (front, threeQuarter, side, back) if already generated.
 * Applies FREE client-side cleanup (cyan/green/magenta backdrop removal or aura border softening)
 * and NEVER deletes or regenerates already-created artwork!
 */
export async function checkExistingSpriteViews(
  item: CatalogItem,
  owned?: OwnedItem
): Promise<SpriteViewMap | null> {
  const spriteKey = getSpriteKey(item, owned);
  const local = await getCachedSpriteViews(spriteKey);
  if (local) {
    // Purge stale IndexedDB entries that reference /api/sprites/... keys no longer present on the server
    const hasApiUrl = [local.threeQuarter, local.front, local.side, local.back, local.thumbnail].some(
      (u) => typeof u === 'string' && u.startsWith('/api/sprites/')
    );
    let localValid = true;
    if (hasApiUrl) {
      const liveIndex = await getServerSpriteIndex();
      if (!areApiViewsPresentInServerIndex(local, liveIndex)) {
        await deleteCachedSpriteViews(spriteKey);
        localValid = false;
      }
    }
    if (localValid) {
      let working = local;
      let changed = false;

      const backdropHealed = await healChromaBackdropsInViewsLocally(working);
      if (backdropHealed.changed) {
        working = backdropHealed.views;
        changed = true;
      }

      if (item.category === 'aura' && !working.auraWideV4) {
        const cleaned = await sanitizeAuraViewsIfNeeded(working);
        if (cleaned.changed) {
          working = cleaned.views;
          changed = true;
        }
      }

      if (changed) {
        await Promise.all([
          cacheSpriteViews(spriteKey, working),
          persistAll4ViewsToServer(spriteKey, working, {
            catalogId: item.catalogId,
            itemName: item.name,
            category: item.category,
          }),
        ]);
        emitViewsReady(spriteKey, working);
        return working;
      }

      ensureServerHasLocalViews(spriteKey, working, item);
      return working;
    }
  }

  const baseKey = getBaseSilhouetteKey(item);
  const hasTraits = Boolean(owned?.secondaryTraits && owned.secondaryTraits.length > 0);

  // L1.5: Check optional static CDN/public pre-generated manifest first ($0 API cost!)
  // Only accept static /sprites/ files here; dynamic /api/sprites/ URLs are resolved strictly via live server index.
  const manifest = await getStaticSpriteManifest();
  if (manifest) {
    const exactManifest = manifest.byCatalogId?.[item.catalogId];
    const baseManifest = !exactManifest && baseKey ? manifest.byBaseKey?.[baseKey] : undefined;
    const hit = exactManifest ?? baseManifest;
    if (
      hit?.views?.threeQuarter &&
      hit.views.front &&
      hit.views.side &&
      hit.views.back &&
      isStaticPublicSpriteUrl(hit.views.threeQuarter) &&
      isStaticPublicSpriteUrl(hit.views.front) &&
      isStaticPublicSpriteUrl(hit.views.side) &&
      isStaticPublicSpriteUrl(hit.views.back)
    ) {
      const views: SpriteViewMap = {
        threeQuarter: hit.views.threeQuarter,
        front: hit.views.front,
        side: hit.views.side,
        back: hit.views.back,
        thumbnail: isStaticPublicSpriteUrl(hit.views.thumbnail)
          ? hit.views.thumbnail
          : hit.views.threeQuarter,
        reusedFromBase: Boolean(baseManifest && !exactManifest),
      };
      await cacheSpriteViews(spriteKey, views);
      emitViewsReady(spriteKey, views);
      return views;
    }
  }

  const index = await getServerSpriteIndex();
  const exactServerKey = index[spriteKey]
    ? spriteKey
    : !hasTraits && serverByCatalogIdMap[item.catalogId]
      ? serverByCatalogIdMap[item.catalogId]
      : null;
  const baseServerKey =
    !exactServerKey && baseKey && serverByBaseKeyMap[baseKey]
      ? serverByBaseKeyMap[baseKey]
      : null;
  const resolvedServerKey = exactServerKey ?? baseServerKey;
  const reusedFromBase = Boolean(baseServerKey && !exactServerKey);

  if (!resolvedServerKey) return null;
  const entry = index[resolvedServerKey];
  if (!entry) return null;

  if (entry.hasAllViews) {
    const rawViews = await fetchAll4ViewsFromServer(resolvedServerKey);
    if (rawViews) {
      let views: SpriteViewMap = reusedFromBase ? { ...rawViews, reusedFromBase: true } : rawViews;
      let locallyHealed = false;
      const backdropHealed = await healChromaBackdropsInViewsLocally(views);
      if (backdropHealed.changed) {
        views = reusedFromBase
          ? { ...backdropHealed.views, reusedFromBase: true }
          : backdropHealed.views;
        locallyHealed = true;
      }
      if (item.category === 'aura') {
        const auraHealed = await sanitizeAuraViewsIfNeeded(views);
        if (auraHealed.changed) {
          views = reusedFromBase
            ? { ...auraHealed.views, reusedFromBase: true }
            : auraHealed.views;
          locallyHealed = true;
        }
      }
      await cacheSpriteViews(spriteKey, views);
      if (locallyHealed && !reusedFromBase) {
        void persistAll4ViewsToServer(resolvedServerKey, views, {
          catalogId: item.catalogId,
          itemName: item.name,
          category: item.category,
        });
      }
      syncedToServerKeys.add(spriteKey);
      emitViewsReady(spriteKey, views);
      return views;
    }
  }

  // Fallback: raw unsliced sheet exists on server -> slice once locally & save all 4 views permanently (0 API calls!)
  const rawSheet = await fetchUrlAsDataUrl(`/api/sprites/${encodeURIComponent(resolvedServerKey)}`);
  if (!rawSheet) return null;
  const isWearable =
    isWearablePaperdollItem(item) &&
    item.category !== 'plushie' &&
    item.sourceDomain !== 'furniture' &&
    item.category !== ('furniture' as unknown as ItemCategory);
  const sliced = isWearable
    ? await extractRegisteredPaperDollViews(
        rawSheet,
        pickOptimalDualChroma({ itemName: item.name, palette: item.palette }),
        item.category,
        item.name
      )
    : await slicePaperDollSheetTo4Views(rawSheet, {
        preserveFullDollCanvas: isWearable,
        wideAura: item.category === 'aura',
        wideLayer: isWideDollLayerCategory(item.category),
        category: item.category,
      });
  const views: SpriteViewMap = reusedFromBase ? { ...sliced, reusedFromBase: true } : sliced;
  await Promise.all([
    cacheSpriteViews(spriteKey, views),
    persistAll4ViewsToServer(reusedFromBase ? resolvedServerKey : spriteKey, views, {
      catalogId: item.catalogId,
      itemName: item.name,
      category: item.category,
    }),
  ]);
  emitViewsReady(spriteKey, views);
  return views;
}

export async function checkExistingSprite(
  item: CatalogItem,
  owned?: OwnedItem
): Promise<string | null> {
  const views = await checkExistingSpriteViews(item, owned);
  return views?.thumbnail ?? views?.threeQuarter ?? views?.front ?? null;
}

const MAX_CONCURRENT = 3;
let activeCount = 0;
const waitQueue: (() => void)[] = [];

function acquireSlot(priority = false): Promise<void> {
  if (activeCount < MAX_CONCURRENT) {
    activeCount++;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const start = () => {
      activeCount++;
      resolve();
    };
    if (priority) {
      waitQueue.unshift(start);
    } else {
      waitQueue.push(start);
    }
  });
}

function releaseSlot(): void {
  activeCount = Math.max(0, activeCount - 1);
  const next = waitQueue.shift();
  if (next) next();
}

/**
 * Slices and permanently persists a custom Atelier Designer 4-view sheet (from /api/atelier/design-item)
 * into server SQLite + browser IndexedDB + L0 memory so it renders immediately on the paperdoll.
 */
export async function processCustomBlueprintSheet(
  spriteKey: string,
  sheetUrl: string,
  chromaPlan?: DualChromaPlan,
  category?: ItemCategory | string
): Promise<SpriteViewMap | null> {
  const rawDataUrl = await fetchUrlAsDataUrl(sheetUrl);
  if (!rawDataUrl) return null;
  const isWearableBlueprint =
    category !== 'plushie' && category !== 'trinket' && category !== 'furniture';
  const views = chromaPlan
    ? await extractRegisteredPaperDollViews(rawDataUrl, chromaPlan, category)
    : await slicePaperDollSheetTo4Views(rawDataUrl, {
        preserveFullDollCanvas: isWearableBlueprint,
        wideAura: category === 'aura',
        wideLayer: isWideDollLayerCategory(category),
        category,
      });
  void persistAll4ViewsToServer(spriteKey, views);
  if (serverIndexMap) {
    serverIndexMap[spriteKey] = { isTransparent: true, hasAllViews: true };
  }
  await cacheSpriteViews(spriteKey, views);
  emitViewsReady(spriteKey, views);
  return views;
}

/**
 * Retrieves an item's 4-view Highrise paper-doll cutout layers from L0/L1/L2 persistent DB,
 * OR generates the unified 2x2 turnaround sheet ONCE via Gemini, slices all 4 transparent
 * layers (threeQuarter, front, side, back), and saves them permanently so it NEVER regenerates again!
 */
export async function getOrGenerateItemSpriteViews(
  item: CatalogItem,
  owned?: OwnedItem,
  options?: { forceRegenerate?: boolean; priority?: boolean }
): Promise<SpriteViewMap | null> {
  const spriteKey = getSpriteKey(item, owned);
  const forceRegenerate = Boolean(options?.forceRegenerate);
  const priority = Boolean(options?.priority);

  // Synchronous in-flight dedup BEFORE any await so concurrent mounts NEVER double-spend API credits!
  const existingJob = !forceRegenerate ? inFlightViewRequests.get(spriteKey) : undefined;
  if (existingJob) return existingJob;

  const promise = (async (): Promise<SpriteViewMap | null> => {
    if (!forceRegenerate) {
      // Always check L0 -> L1 IndexedDB -> L2 Server SQLite (including legacy catalogId fallback)
      // BEFORE ever invoking the server painter endpoint!
      const existing = await checkExistingSpriteViews(item, owned);
      if (existing) return existing;
    }

    await acquireSlot(priority);
    try {
      // Plushies, pets, and display-only curios generate 100% standalone (NO mannequin body!)
      const isWearable =
        isWearablePaperdollItem(item) &&
        item.category !== 'plushie' &&
        item.sourceDomain !== 'furniture' &&
        item.category !== ('furniture' as unknown as ItemCategory);
      const baseKey = getBaseSilhouetteKey(item);
      const chromaPlan = pickOptimalDualChroma({
        itemName: item.name,
        palette: item.palette,
      });

      let templatePngBase64: string | undefined;
      if (isWearable && typeof document !== 'undefined') {
        try {
          templatePngBase64 = await renderPaperDollTemplateBase64(chromaPlan, item.category);
        } catch {
          templatePngBase64 = undefined;
        }
      }

      const slotViewport = isWearable ? getSlotViewport(item.category) : null;

      const payload = JSON.stringify({
        spriteKey,
        catalogId: item.catalogId,
        baseKey: baseKey ?? undefined,
        itemName: item.name,
        category: item.category,
        silhouetteName: item.silhouetteName,
        prefixName: item.prefixName,
        themePack: item.collectionId,
        palette: item.palette,
        pattern:
          owned?.secondaryTraits?.find((t) => t.visualMod.pattern)?.visualMod.pattern ??
          item.pattern,
        sticker: item.sticker,
        shader:
          owned?.secondaryTraits?.find((t) => t.visualMod.shader)?.visualMod.shader ??
          item.shader,
        flavorNote: item.flavorNote,
        traits: owned?.secondaryTraits?.map((t) => `${t.name} (${t.description})`) ?? [],
        sourceDomain: item.sourceDomain,
        forceRegenerate,
        templatePngBase64,
        bgChromaName: chromaPlan.bg.name,
        bodyChromaName: chromaPlan.body.name,
        slotFraming: slotViewport?.framingDescription,
      });

      let res: Response | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          res = await fetch('/api/sprites/ensure', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
          });
          if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
            break;
          }
        } catch {
          res = null;
        }
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 900));
        }
      }

      if (!res || !res.ok) return null;
      const data = await res.json();
      if (data.zeroCostFallback) return null;
      const reusedFromBase = Boolean(data.reusedFromBase);

      // Fast path: server ALREADY has all 4 transparent views permanently stored — NEVER regenerate!
      if (data.hasAllViews && data.views) {
        const rawFetched = await fetchAll4ViewsFromServer(data.spriteKey || spriteKey, data.views);
        if (rawFetched) {
          let fetched: SpriteViewMap = reusedFromBase
            ? { ...rawFetched, reusedFromBase: true }
            : rawFetched;
          const backdropHealed = await healChromaBackdropsInViewsLocally(fetched);
          if (backdropHealed.changed) {
            fetched = reusedFromBase
              ? { ...backdropHealed.views, reusedFromBase: true }
              : backdropHealed.views;
          }
          if (item.category === 'aura') {
            const healedAura = (await sanitizeAuraViewsIfNeeded(fetched)).views;
            fetched = reusedFromBase ? { ...healedAura, reusedFromBase: true } : healedAura;
          }
          if (serverIndexMap) {
            serverIndexMap[data.spriteKey || spriteKey] = {
              isTransparent: true,
              hasAllViews: true,
              catalogId: item.catalogId,
              baseKey: baseKey ?? undefined,
            };
          }
          if (baseKey && data.spriteKey) {
            serverByBaseKeyMap[baseKey] = data.spriteKey;
          }
          syncedToServerKeys.add(spriteKey);
          await cacheSpriteViews(spriteKey, fetched);
          emitViewsReady(spriteKey, fetched);
          return fetched;
        }
      }

      // First-time sheet path: download the unified 2x2 sheet, extract 4 clean transparent layers, and persist forever!
      // Never auto-retry with forceRegenerate so each item is generated AT MOST ONCE.
      const sheetUrl = data.sheetUrl || data.url;
      if (!sheetUrl) return null;
      const rawDataUrl = await fetchUrlAsDataUrl(sheetUrl);
      if (!rawDataUrl) return null;

      const extracted =
        isWearable && templatePngBase64
          ? await extractRegisteredPaperDollViews(rawDataUrl, chromaPlan, item.category, item.name)
          : await slicePaperDollSheetTo4Views(rawDataUrl, {
              preserveFullDollCanvas: isWearable,
              wideAura: item.category === 'aura',
              wideLayer: isWideDollLayerCategory(item.category),
              category: item.category,
            });

      const views: SpriteViewMap = {
        threeQuarter: extracted.threeQuarter,
        front: extracted.front,
        side: extracted.side,
        back: extracted.back,
        thumbnail: extracted.thumbnail,
        auraUnclippedV3: extracted.auraUnclippedV3,
        auraWideV4: extracted.auraWideV4,
        wideLayerV5: extracted.wideLayerV5,
      };
      await Promise.all([
        cacheSpriteViews(spriteKey, views),
        persistAll4ViewsToServer(spriteKey, views, {
          catalogId: item.catalogId,
          itemName: item.name,
          category: item.category,
        }),
      ]);
      emitViewsReady(spriteKey, views);
      return views;
    } catch {
      return null;
    } finally {
      releaseSlot();
      inFlightViewRequests.delete(spriteKey);
    }
  })();

  inFlightViewRequests.set(spriteKey, promise);
  return promise;
}

export async function getOrGenerateItemSprite(
  item: CatalogItem,
  owned?: OwnedItem,
  options?: { forceRegenerate?: boolean; priority?: boolean; angle?: SpriteAngle }
): Promise<string | null> {
  const views = await getOrGenerateItemSpriteViews(item, owned, options);
  if (options?.angle) {
    return views?.[options.angle] ?? views?.threeQuarter ?? views?.front ?? null;
  }
  return views?.thumbnail ?? views?.threeQuarter ?? views?.front ?? null;
}

/**
 * Helper to batch pre-generate 4-view paper-doll art for revealed crates, thrift racks, or equipped outfits.
 */
export async function preGenerateSprites(
  entries: { item: CatalogItem; owned?: OwnedItem; priority?: boolean }[]
): Promise<void> {
  await Promise.allSettled(
    entries.map(({ item, owned, priority }) =>
      getOrGenerateItemSpriteViews(item, owned, { priority })
    )
  );
}

// ============================================================================
// SALON COLLECTIBLE ITEM SPRITES (Hairs/Wigs & Makeup/Beauty in Matching Couture Style)
// ============================================================================

export interface SalonSpriteSpec {
  id: string;
  itemName: string;
  category: 'salon_wig' | 'salon_beauty' | 'dollhouse_mini';
  silhouetteName: string;
  primaryColor: string;
  secondaryColor?: string;
  shader?: string;
  themePack?: string;
}

export function getSalonItemSpriteKey(spec: Pick<SalonSpriteSpec, 'id' | 'category'>): string {
  return `${spec.category}_${spec.id}__${SPRITE_STYLE_VERSION}`
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
}

export function getSalonSpriteFromMemory(spriteKey: string): string | null {
  return getSpriteFromMemory(spriteKey);
}

function keyOutSingleSalonIcon(rawDataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || 1024;
        const h = img.naturalHeight || img.height || 1024;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        keyOutQuadrantBackdrop(c);
        const crisp = createTightThumbnailFromCanvas(c, 512);
        resolve(crisp);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export async function checkExistingSalonSprite(
  spec: Pick<SalonSpriteSpec, 'id' | 'category'>
): Promise<string | null> {
  const spriteKey = getSalonItemSpriteKey(spec);
  const catalogId = `${spec.category}_${spec.id}`;
  const local = await getCachedSpriteViews(spriteKey);
  if (local) {
    const hasApiUrl = [local.threeQuarter, local.front, local.side, local.back, local.thumbnail].some(
      (u) => typeof u === 'string' && u.startsWith('/api/sprites/')
    );
    let localValid = true;
    if (hasApiUrl) {
      const liveIndex = await getServerSpriteIndex();
      if (!areApiViewsPresentInServerIndex(local, liveIndex)) {
        await deleteCachedSpriteViews(spriteKey);
        localValid = false;
      }
    }
    if (localValid) {
      // Automatically strip any previously saved un-keyed cyan/green/magenta background LOCALLY (0 API calls!)
      const healed = await healChromaBackdropsInViewsLocally(local, { isSalonIcon: true });
      if (healed.changed) {
        await Promise.all([
          cacheSpriteViews(spriteKey, healed.views),
          persistAll4ViewsToServer(spriteKey, healed.views, {
            catalogId,
            itemName: spec.id,
            category: spec.category,
          }),
        ]);
        emitViewsReady(spriteKey, healed.views);
        return healed.views.thumbnail ?? healed.views.threeQuarter ?? healed.views.front ?? null;
      }
      return local.thumbnail ?? local.threeQuarter ?? local.front ?? null;
    }
  }

  const index = await getServerSpriteIndex();
  const resolvedServerKey = index[spriteKey]
    ? spriteKey
    : serverByCatalogIdMap[catalogId]
      ? serverByCatalogIdMap[catalogId]
      : null;
  if (!resolvedServerKey) return null;
  const entry = index[resolvedServerKey];
  if (!entry) return null;

  if (entry.hasAllViews) {
    const fetched = await fetchAll4ViewsFromServer(resolvedServerKey);
    if (fetched) {
      const healed = await healChromaBackdropsInViewsLocally(fetched, { isSalonIcon: true });
      const finalViews = healed.views;
      await cacheSpriteViews(spriteKey, finalViews);
      if (healed.changed) {
        void persistAll4ViewsToServer(resolvedServerKey, finalViews, {
          catalogId,
          itemName: spec.id,
          category: spec.category,
        });
      }
      syncedToServerKeys.add(spriteKey);
      emitViewsReady(spriteKey, finalViews);
      return finalViews.thumbnail ?? finalViews.threeQuarter ?? finalViews.front;
    }
  }

  const rawUrl = await fetchUrlAsDataUrl(`/api/sprites/${encodeURIComponent(resolvedServerKey)}`);
  if (!rawUrl) return null;
  const keyed = await keyOutSingleSalonIcon(rawUrl);
  const views: SpriteViewMap = {
    threeQuarter: keyed,
    front: keyed,
    side: keyed,
    back: keyed,
    thumbnail: keyed,
  };
  await Promise.all([
    cacheSpriteViews(spriteKey, views),
    persistAll4ViewsToServer(spriteKey, views, {
      catalogId,
      itemName: spec.id,
      category: spec.category,
    }),
  ]);
  emitViewsReady(spriteKey, views);
  return keyed;
}

const SALON_MAX_CONCURRENT = 4;
let salonActiveCount = 0;
const salonWaitQueue: (() => void)[] = [];

function acquireSalonSlot(priority = false): Promise<void> {
  if (salonActiveCount < SALON_MAX_CONCURRENT) {
    salonActiveCount++;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const start = () => {
      salonActiveCount++;
      resolve();
    };
    if (priority) {
      salonWaitQueue.unshift(start);
    } else {
      salonWaitQueue.push(start);
    }
  });
}

function releaseSalonSlot(): void {
  salonActiveCount = Math.max(0, salonActiveCount - 1);
  const next = salonWaitQueue.shift();
  if (next) next();
}

export async function getOrGenerateSalonItemSprite(
  spec: SalonSpriteSpec,
  options?: { priority?: boolean }
): Promise<string | null> {
  const spriteKey = getSalonItemSpriteKey(spec);

  // Synchronous in-flight lock BEFORE any await so duplicate cards NEVER double-call Gemini!
  const existingJob = inFlightViewRequests.get(spriteKey);
  if (existingJob) {
    const res = await existingJob;
    return res?.thumbnail ?? res?.threeQuarter ?? null;
  }

  const priority = Boolean(options?.priority);
  const promise = (async (): Promise<SpriteViewMap | null> => {
    const existing = await checkExistingSalonSprite(spec);
    if (existing) {
      return getAllSpriteViewsFromMemory(spriteKey) ?? {
        threeQuarter: existing,
        front: existing,
        side: existing,
        back: existing,
        thumbnail: existing,
      };
    }

    await acquireSalonSlot(priority);
    try {
      const chromaPlan = pickOptimalDualChroma({
        itemName: spec.itemName,
        palette: {
          primary: spec.primaryColor,
          secondary: spec.secondaryColor ?? spec.primaryColor,
          accent: spec.secondaryColor ?? spec.primaryColor,
        },
      });

      const payload = JSON.stringify({
        spriteKey,
        catalogId: `${spec.category}_${spec.id}`,
        itemName: spec.itemName,
        category: spec.category,
        silhouetteName: spec.silhouetteName,
        themePack: spec.themePack ?? 'boutique_salon',
        palette: {
          name: spec.itemName,
          primary: spec.primaryColor,
          secondary: spec.secondaryColor ?? spec.primaryColor,
          accent: spec.secondaryColor ?? spec.primaryColor,
        },
        shader: spec.shader ?? 'none',
        sourceDomain: 'salon_item',
        bgChromaName: chromaPlan.bg.name,
      });

      let res: Response | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          res = await fetch('/api/sprites/ensure', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
          });
          if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
            break;
          }
        } catch {
          res = null;
        }
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 900));
        }
      }

      if (!res || !res.ok) return null;
      const data = await res.json();

      if (data.hasAllViews && data.views) {
        const fetched = await fetchAll4ViewsFromServer(data.spriteKey || spriteKey, data.views);
        if (fetched) {
          const healed = await healChromaBackdropsInViewsLocally(fetched, { isSalonIcon: true });
          const finalViews = healed.views;
          if (serverIndexMap) {
            serverIndexMap[spriteKey] = {
              isTransparent: true,
              hasAllViews: true,
              catalogId: `${spec.category}_${spec.id}`,
            };
          }
          if (healed.changed) {
            void persistAll4ViewsToServer(data.spriteKey || spriteKey, finalViews, {
              catalogId: `${spec.category}_${spec.id}`,
              itemName: spec.itemName,
              category: spec.category,
            });
          }
          syncedToServerKeys.add(spriteKey);
          await cacheSpriteViews(spriteKey, finalViews);
          emitViewsReady(spriteKey, finalViews);
          return finalViews;
        }
      }

      const rawImgUrl = data.sheetUrl || data.url;
      if (!rawImgUrl) return null;
      const rawDataUrl = await fetchUrlAsDataUrl(rawImgUrl);
      if (!rawDataUrl) return null;

      const keyed = await keyOutSingleSalonIcon(rawDataUrl);
      const views: SpriteViewMap = {
        threeQuarter: keyed,
        front: keyed,
        side: keyed,
        back: keyed,
        thumbnail: keyed,
      };
      await Promise.all([
        cacheSpriteViews(spriteKey, views),
        persistAll4ViewsToServer(spriteKey, views, {
          catalogId: `${spec.category}_${spec.id}`,
          itemName: spec.itemName,
          category: spec.category,
        }),
      ]);
      emitViewsReady(spriteKey, views);
      return views;
    } catch {
      return null;
    } finally {
      releaseSalonSlot();
      inFlightViewRequests.delete(spriteKey);
    }
  })();

  inFlightViewRequests.set(spriteKey, promise);
  const views = await promise;
  return views?.thumbnail ?? views?.threeQuarter ?? null;
}

// ============================================================================
// 4-ANGLE WEARABLE AVATAR HAIR SPRITES (Identical Dual-Chroma Couture Pipeline as Clothes!)
// ============================================================================

export interface WearableWigSpec {
  id: string;
  name: string;
  description: string;
  signatureColor: string;
  secondaryColor?: string;
  rarity?: Rarity;
  styleIndex?: number;
}

/**
 * Builds a virtual CatalogItem representing an avatar hairstyle so it flows through
 * the EXACT same 4-angle pixel-locked Dual-Chroma mannequin sprite pipeline,
 * SQLite + IndexedDB cache, and quality validator as every clothing piece.
 */
export function getWigWearableCatalogItem(wig: WearableWigSpec): CatalogItem {
  const isHolo = wig.styleIndex === 7;
  const primary = wig.signatureColor || '#3D261C';
  const secondary = wig.secondaryColor || primary;
  return {
    catalogId: `avatar_hair_${wig.id}`,
    name: wig.name,
    category: 'hair',
    silhouetteIndex: wig.styleIndex ?? 0,
    silhouetteName: wig.description,
    prefixId: 'salon_hair',
    prefixName: 'Boutique',
    collectionId: 'grandCouture',
    rarity: wig.rarity ?? 'rare',
    rarityIndex: 65,
    weightLbs: 0.4,
    baseValue: 0,
    palette: {
      id: `hair_${wig.id}`,
      name: wig.name,
      primary,
      secondary,
      accent: secondary,
      highlight: '#FFF6F0',
    },
    pattern: 'solid',
    sticker: 'none',
    shader: isHolo ? 'holographic' : 'none',
    flavorNote: wig.description,
    stats: {
      stylePower: 18,
      luckBonus: 0,
      charmBonus: 0,
      coinBonus: 0,
      peekBonus: 0,
    },
    sourceDomain: 'clothing',
    sourceCategory: 'hair',
  };
}

export function getWigWearableSpriteKey(wig: Pick<WearableWigSpec, 'id'>): string {
  return getSpriteKey({ catalogId: `avatar_hair_${wig.id}` } as CatalogItem);
}

export function getWigWearableViewsFromMemory(wigId: string): SpriteViewMap | null {
  return getAllSpriteViewsFromMemory(getWigWearableSpriteKey({ id: wigId }));
}

export async function checkExistingWigWearableViews(
  wig: WearableWigSpec
): Promise<SpriteViewMap | null> {
  return checkExistingSpriteViews(getWigWearableCatalogItem(wig));
}

export async function getOrGenerateWigWearableViews(
  wig: WearableWigSpec,
  options?: { forceRegenerate?: boolean; priority?: boolean }
): Promise<SpriteViewMap | null> {
  return getOrGenerateItemSpriteViews(getWigWearableCatalogItem(wig), undefined, options);
}

// ============================================================================
// 4-ANGLE PAINTED SIMPLE STARTER UNDERWEAR (Same couture image style as clothes, kept minimal)
// ============================================================================

export type BaseUnderwearPart = 'top' | 'bottom';

export const BASE_UNDERWEAR_TOP_ITEM: CatalogItem = {
  catalogId: 'base_underwear_top',
  name: 'Simple Cotton Starter Cami',
  category: 'top',
  silhouetteIndex: 0,
  silhouetteName: 'simple minimal cream ribbed cotton camisole bralette tank with thin straps',
  prefixId: 'starter_basewear',
  prefixName: 'Simple',
  collectionId: 'grandCouture',
  rarity: 'common',
  rarityIndex: 1,
  weightLbs: 0.1,
  baseValue: 0,
  palette: {
    id: 'starter_underwear_top_cream',
    name: 'Soft Ivory Cream',
    primary: '#FFF7F2',
    secondary: '#EADAD2',
    accent: '#D8C3BA',
    highlight: '#FFFFFF',
  },
  pattern: 'solid',
  sticker: 'none',
  shader: 'none',
  flavorNote: 'Simple everyday cotton starter cami.',
  stats: {
    stylePower: 0,
    luckBonus: 0,
    charmBonus: 0,
    coinBonus: 0,
    peekBonus: 0,
  },
  sourceDomain: 'clothing',
  sourceCategory: 'top',
};

export const BASE_UNDERWEAR_BOTTOM_ITEM: CatalogItem = {
  catalogId: 'base_underwear_bottom',
  name: 'Simple Cotton Starter Shorts',
  category: 'bottom',
  silhouetteIndex: 3,
  silhouetteName: 'simple minimal soft lavender-cream cotton boyshort briefs with smooth elastic waistband',
  prefixId: 'starter_basewear',
  prefixName: 'Simple',
  collectionId: 'grandCouture',
  rarity: 'common',
  rarityIndex: 1,
  weightLbs: 0.1,
  baseValue: 0,
  palette: {
    id: 'starter_underwear_bottom_lilac_cream',
    name: 'Soft Dove Cream',
    primary: '#EFE8F0',
    secondary: '#D4C6D8',
    accent: '#C1AFC7',
    highlight: '#FAF7FB',
  },
  pattern: 'solid',
  sticker: 'none',
  shader: 'none',
  flavorNote: 'Simple everyday cotton starter shorts.',
  stats: {
    stylePower: 0,
    luckBonus: 0,
    charmBonus: 0,
    coinBonus: 0,
    peekBonus: 0,
  },
  sourceDomain: 'clothing',
  sourceCategory: 'bottom',
};

export function getBaseUnderwearCatalogItem(part: BaseUnderwearPart): CatalogItem {
  return part === 'top' ? BASE_UNDERWEAR_TOP_ITEM : BASE_UNDERWEAR_BOTTOM_ITEM;
}

export function getBaseUnderwearSpriteKey(part: BaseUnderwearPart): string {
  return getSpriteKey(getBaseUnderwearCatalogItem(part));
}

export function getBaseUnderwearViewsFromMemory(part: BaseUnderwearPart): SpriteViewMap | null {
  return getAllSpriteViewsFromMemory(getBaseUnderwearSpriteKey(part));
}

export async function checkExistingBaseUnderwearViews(
  part: BaseUnderwearPart
): Promise<SpriteViewMap | null> {
  return checkExistingSpriteViews(getBaseUnderwearCatalogItem(part));
}

export async function getOrGenerateBaseUnderwearViews(
  part: BaseUnderwearPart,
  options?: { forceRegenerate?: boolean; priority?: boolean }
): Promise<SpriteViewMap | null> {
  return getOrGenerateItemSpriteViews(getBaseUnderwearCatalogItem(part), undefined, options);
}

// ============================================================================
// 4-ANGLE WEARABLE AVATAR HANDS & MANICURED NAILS (Item-Style Turnaround Layers)
// ============================================================================

export const AVATAR_HANDS_BASE_ITEM: CatalogItem = {
  catalogId: 'avatar_hands_base_v1',
  name: 'Highrise 4-Sided Couture Hands',
  category: 'hands' as unknown as ItemCategory,
  silhouetteIndex: 0,
  silhouetteName: 'graceful 5-finger Highrise fashion doll hands in 4-sided turnaround',
  prefixId: 'avatar_hands',
  prefixName: 'Couture',
  collectionId: 'everydayBasics',
  rarity: 'common',
  rarityIndex: 1,
  weightLbs: 0,
  baseValue: 0,
  palette: {
    id: 'avatar_hands_neutral_studio',
    name: 'Neutral Warm Studio Skin',
    primary: '#D9A78E',
    secondary: '#B47C66',
    accent: '#8E5A49',
    highlight: '#F6DDD0',
  },
  pattern: 'solid',
  sticker: 'none',
  shader: 'none',
  flavorNote: '4-sided wearable doll hands re-tinted seamlessly to any skin tone.',
  stats: { stylePower: 0, luckBonus: 0, charmBonus: 0, coinBonus: 0, peekBonus: 0 },
  sourceDomain: 'clothing',
  sourceCategory: 'hands',
};

export function getAvatarHandsSpriteKey(): string {
  return getSpriteKey(AVATAR_HANDS_BASE_ITEM);
}

export async function checkExistingAvatarHandsViews(): Promise<SpriteViewMap | null> {
  return checkExistingSpriteViews(AVATAR_HANDS_BASE_ITEM);
}

export function getAvatarNailsCatalogItem(nailShape: string): CatalogItem {
  return {
    catalogId: `avatar_nails_${nailShape}_v1`,
    name: `Sculpted ${nailShape.charAt(0).toUpperCase() + nailShape.slice(1)} Manicure`,
    category: 'nails' as unknown as ItemCategory,
    silhouetteIndex: 0,
    silhouetteName: `sculpted ${nailShape} glossy manicured fingernails across 4-sided hands`,
    prefixId: 'avatar_nails',
    prefixName: 'Salon',
    collectionId: 'everydayBasics',
    rarity: 'common',
    rarityIndex: 1,
    weightLbs: 0,
    baseValue: 0,
    palette: {
      id: `avatar_nails_${nailShape}`,
      name: 'Studio Rose Gloss',
      primary: '#DF9FB2',
      secondary: '#B56E84',
      accent: '#FFFFFF',
      highlight: '#FFF4F7',
    },
    pattern: 'solid',
    sticker: 'none',
    shader: 'gloss',
    flavorNote: `4-sided wearable ${nailShape} manicure layer.`,
    stats: { stylePower: 0, luckBonus: 0, charmBonus: 0, coinBonus: 0, peekBonus: 0 },
    sourceDomain: 'clothing',
    sourceCategory: 'nails',
  };
}

export async function checkExistingAvatarNailsViews(
  nailShape: string
): Promise<SpriteViewMap | null> {
  return checkExistingSpriteViews(getAvatarNailsCatalogItem(nailShape));
}



