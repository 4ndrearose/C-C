import {
  AvatarLook,
  EquippedSlots,
  ItemCategory,
  OwnedItem,
} from '../game/types';
import { getCatalogItem, getEquippedIdsForSlot } from '../game/itemEngine';
import { getWigById } from '../game/incentivesEngine';
import {
  EVOLUTION_META,
  FABRIC_STAMPS,
  getCodexSetById,
  LIP_BASES,
  LIP_OVERLAYS,
} from '../game/fashionSystems';
import { getSpriteKey } from './spriteGenerator';

export type AvatarPose = 'classic' | 'peace' | 'handOnHip' | 'runwayWalk' | 'shyWave';
export type HighriseAngle = 'front' | 'threeQuarter' | 'side' | 'back';

export interface EquippedSpriteRef {
  spriteKey: string;
  catalogId: string;
  itemName: string;
  category: string;
  silhouetteName?: string;
  themePack?: string;
  palette?: { name?: string; primary?: string; secondary?: string; accent?: string };
  pattern?: string;
  shader?: string;
  customDyeHex?: string | null;
  fabricStampLabel?: string | null;
  evolutionLabel?: string | null;
}

export interface AvatarRenderSpec {
  skinToneDesc: string;
  hairStyleDesc: string;
  hairColorDesc: string;
  eyesDesc: string;
  lipsDesc: string;
  makeupDesc: string;
  expressionDesc: string;
  faceAccentDesc: string;
  poseDesc: string;
  outfitLines: string[];
  equippedItems: EquippedSpriteRef[];
  emptySlots: string[];
  tuckedTop?: boolean;
  auraDesc?: string;
}

const DB_NAME = 'curio_crate_highrise_avatars_v3_exact';
const STORE_NAME = 'avatars';
const DB_VERSION = 1;

const memoryCache = new Map<string, string>();
const inFlightMap = new Map<string, Promise<string | null>>();

function fnv1aHash(str: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 255);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(36)}_${(h2 >>> 0).toString(36)}`;
}

const SKIN_NAMES: Record<string, string> = {
  '#F7D9C4': 'porcelain peach fair skin (#F7D9C4)',
  '#EDBE9B': 'warm ivory light-medium skin (#EDBE9B)',
  '#D5986B': 'golden honey tan skin (#D5986B)',
  '#A96B47': 'rich caramel bronze skin (#A96B47)',
  '#6E412A': 'deep radiant espresso skin (#6E412A)',
};

const EYE_NAMES: Record<string, string> = {
  '#4A3428': 'warm chocolate brown',
  '#3B6E8C': 'steel sapphire blue',
  '#4D7C5D': 'emerald forest green',
  '#7C5496': 'amethyst violet',
  '#9B6B38': 'golden hazel amber',
  '#E11D48': 'crimson ruby red',
  '#38BDF8': 'icy sky cyan',
};

const HAIR_NAMES: Record<string, string> = {
  '#2A1D1B': 'jet espresso black',
  '#543225': 'rich chestnut brunette',
  '#8C5C3E': 'warm honey caramel brown',
  '#E3B963': 'champagne golden blonde',
  '#B84A5E': 'velvet rose burgundy',
  '#6C54A8': 'dreamy plum lavender',
  '#F472B6': 'sakura cotton-candy pink',
  '#38BDF8': 'electric pastel sky blue',
  '#34D399': 'mint pastel seafoam green',
  '#A78BFA': 'iridescent lilac pastel purple',
};

const MAKEUP_DESCS: Record<string, string> = {
  natural: 'clean dewy skin, feathered natural brows, soft peach blush, wispy mascara',
  softGlam: 'soft rose-gold shimmer eyeshadow, crisp winged eyeliner, luminous cheekbone highlight, rosy blush',
  coquette: 'flushed doll-pink blush across cheeks and nose bridge, dainty winged liner, pearl inner-corner shimmer',
  editorial: 'dramatic smoky graphic eyeliner, sculpted runway contour, glossy highlighter',
};

const EXPRESSION_DESCS: Record<string, string> = {
  smirk: 'confident subtle boutique smirk with poised allure',
  grin: 'warm charming bright smile',
  wink: 'playful glamorous wink with one eye closed and subtle smile',
  cool: 'fierce high-fashion editorial runway gaze',
};

const ACCENT_DESCS: Record<string, string> = {
  none: 'No extra face stickers or piercings',
  freckles: 'Delicate sun-kissed freckles dusted lightly across nose and upper cheeks',
  holoStickers: 'Tiny iridescent holographic star stickers decorating cheekbones',
  beautyMark: 'Classic chic beauty mark beneath the left eye',
  septumStud: 'Delicate polished silver nose septum stud piercing',
};

const POSE_DESCS: Record<AvatarPose, string> = {
  classic: 'Poised full-body fashion lookbook stance, weight slightly shifted to one hip, graceful relaxed arms and hands',
  peace: 'Playful cute Highrise pose raising one hand near her cheek making a stylish peace sign with delicate fingers, slight head tilt',
  handOnHip: 'Confident editorial model pose with one hand gracefully resting on her hip and opposite shoulder angled',
  runwayWalk: 'Dynamic mid-stride fashion runway walk pose, one foot stepping gracefully forward with flowing garment movement',
  shyWave: 'Sweet charming boutique greeting pose with one hand lifted in a gentle wave and a graceful slight head tilt',
};

export function buildAvatarPromptSpec(params: {
  look: AvatarLook;
  equipped: EquippedSlots;
  inventory: OwnedItem[];
  equippedWigId: string;
  pose: AvatarPose;
  layerOrder?: ItemCategory[];
  activeCodexAuraId?: string | null;
}): { lookHash: string; spec: AvatarRenderSpec } {
  const { look, equipped, inventory, equippedWigId, pose, layerOrder, activeCodexAuraId } = params;

  const byId = new Map<string, OwnedItem>();
  for (const it of inventory) byId.set(it.instanceId, it);

  const wig = getWigById(equippedWigId);
  const skinToneDesc = SKIN_NAMES[look.skinTone] ?? `natural skin tone (${look.skinTone})`;
  const hairColorDesc = HAIR_NAMES[look.hairColor] ?? `vibrant hair color (${look.hairColor})`;
  const hairStyleDesc = `${wig.name} (${wig.description})`;

  const leftEye = EYE_NAMES[look.eyeColor] ?? look.eyeColor;
  const rightEyeHex = look.rightEyeColor || look.eyeColor;
  const rightEye = EYE_NAMES[rightEyeHex] ?? rightEyeHex;
  const eyesDesc =
    rightEyeHex !== look.eyeColor
      ? `striking heterochromia eyes — left eye ${leftEye} (${look.eyeColor}) and right eye ${rightEye} (${rightEyeHex})`
      : `${leftEye} (${look.eyeColor}) eyes`;

  const lipBase = LIP_BASES.find((b) => b.id === (look.lipBase ?? 'bare')) ?? LIP_BASES[0];
  const lipOverlay =
    LIP_OVERLAYS.find((o) => o.id === (look.lipOverlay ?? 'none')) ?? LIP_OVERLAYS[0];
  const lipsDesc =
    lipBase.id === 'bare' && lipOverlay.id === 'none'
      ? 'clean natural bare lips with no lipstick or gloss'
      : lipOverlay.id === 'none'
        ? `plush sculpted matte lips in ${lipBase.label} (${lipBase.color})`
        : `plush sculpted lips in ${lipBase.label} (${lipBase.color}) layered with lustrous ${lipOverlay.label} finish`;

  const makeupDesc = MAKEUP_DESCS[look.makeupStyle ?? 'natural'] ?? MAKEUP_DESCS.natural;
  const expressionDesc = EXPRESSION_DESCS[look.expression ?? 'smirk'] ?? EXPRESSION_DESCS.smirk;
  const faceAccentDesc = ACCENT_DESCS[look.faceAccent ?? 'none'] ?? ACCENT_DESCS.none;
  const poseDesc = POSE_DESCS[pose] ?? POSE_DESCS.classic;

  const allWearableSlots: ItemCategory[] = [
    'hat',
    'eyewear',
    'jewelry',
    'top',
    'bottom',
    'shoes',
    'bag',
    'plushie',
  ];

  const outfitLines: string[] = [];
  const equippedItems: EquippedSpriteRef[] = [];
  const emptySlots: string[] = [];
  const outfitSignatureParts: string[] = [];

  for (const cat of allWearableSlots) {
    const instIds = getEquippedIdsForSlot(equipped, cat);
    const resolvedOwned = instIds
      .map((id) => byId.get(id))
      .filter((x): x is OwnedItem => Boolean(x));

    if (resolvedOwned.length === 0) {
      emptySlots.push(cat);
      continue;
    }

    for (const owned of resolvedOwned) {
      const item = getCatalogItem(owned.catalogId);
      const dyeHex = owned.customDyeHex || item.palette.primary;
      const stampObj =
        owned.fabricStamp && owned.fabricStamp !== 'none'
          ? FABRIC_STAMPS.find((s) => s.id === owned.fabricStamp)
          : null;
      const evoLabel =
        owned.evolutionTier && owned.evolutionTier > 0
          ? EVOLUTION_META[owned.evolutionTier].label
          : null;
      const patternPart = stampObj
        ? `with ${stampObj.name} fabric pattern`
        : item.pattern !== 'solid'
          ? `with subtle ${item.pattern} pattern`
          : '';
      const colorPart = owned.customDyeHex
        ? `custom-dyed ${owned.customDyeHex} with ${item.palette.accent} trim`
        : `in ${item.palette.name} tones (${dyeHex}, ${item.palette.secondary}, accent ${item.palette.accent})`;
      const slotHint =
        cat === 'plushie'
          ? 'Held adorably tucked under one arm as a collectible plush companion'
          : cat === 'bag'
            ? 'Worn stylishly on shoulder or held by handle'
            : cat.toUpperCase();

      outfitLines.push(
        `${slotHint}: "${item.name}" (${item.silhouetteName}), ${colorPart} ${patternPart}${evoLabel ? `, ${evoLabel} couture trim` : ''}`.trim()
      );
      equippedItems.push({
        spriteKey: getSpriteKey(item, owned),
        catalogId: item.catalogId,
        itemName: item.name,
        category: item.category,
        silhouetteName: item.silhouetteName,
        themePack: item.collectionId,
        palette: item.palette,
        pattern: item.pattern,
        shader: item.shader,
        customDyeHex: owned.customDyeHex ?? null,
        fabricStampLabel: stampObj?.name ?? null,
        evolutionLabel: evoLabel,
      });
      outfitSignatureParts.push(
        `${cat}:${item.catalogId}:${item.category}:${item.name}:${owned.customDyeHex ?? ''}:${owned.fabricStamp ?? ''}:${owned.evolutionTier ?? 0}`
      );
    }
  }

  // Layer tucking note if both top & bottom are equipped and bottom is above top
  const hasTop = !emptySlots.includes('top');
  const hasBottom = !emptySlots.includes('bottom');
  const tuckedTop = Boolean(
    hasTop && hasBottom && layerOrder && layerOrder.indexOf('bottom') > layerOrder.indexOf('top')
  );
  if (tuckedTop) {
    outfitLines.push('STYLING NOTE: Top is neatly tucked into the high-waisted bottom.');
    outfitSignatureParts.push('tucked:1');
  }

  // Wearable Auras + Codex Set Aura (also attach aura sprite reference if equipped!)
  const auraParts: string[] = [];
  const equippedAuraIds = getEquippedIdsForSlot(equipped, 'aura');
  for (const id of equippedAuraIds) {
    const owned = byId.get(id);
    if (!owned) continue;
    const item = getCatalogItem(owned.catalogId);
    auraParts.push(`${item.name} (${item.palette.primary} & ${item.palette.accent})`);
    equippedItems.push({
      spriteKey: getSpriteKey(item, owned),
      catalogId: item.catalogId,
      itemName: item.name,
      category: 'aura',
      silhouetteName: item.silhouetteName,
      themePack: item.collectionId,
      palette: item.palette,
      pattern: item.pattern,
      shader: item.shader,
    });
    outfitSignatureParts.push(`aura:${item.catalogId}`);
  }
  if (activeCodexAuraId) {
    const setDef = getCodexSetById(activeCodexAuraId);
    if (setDef) {
      auraParts.push(`${setDef.auraName} (${setDef.auraPrimary} & ${setDef.auraSecondary})`);
      outfitSignatureParts.push(`codexAura:${activeCodexAuraId}`);
    }
  }
  if (auraParts.length === 0) {
    emptySlots.push('aura');
  }

  const spec: AvatarRenderSpec = {
    skinToneDesc,
    hairStyleDesc,
    hairColorDesc,
    eyesDesc,
    lipsDesc,
    makeupDesc,
    expressionDesc,
    faceAccentDesc,
    poseDesc,
    outfitLines,
    equippedItems,
    emptySlots,
    tuckedTop,
    auraDesc: auraParts.length > 0 ? auraParts.join(' + ') : undefined,
  };

  const rawKey = JSON.stringify({
    v: 3,
    s: look.skinTone,
    hc: look.hairColor,
    w: equippedWigId,
    le: look.eyeColor,
    re: rightEyeHex,
    lb: look.lipBase ?? 'roseNude',
    lo: look.lipOverlay ?? 'crystalClear',
    m: look.makeupStyle ?? 'softGlam',
    ex: look.expression ?? 'smirk',
    fa: look.faceAccent ?? 'none',
    p: pose,
    o: outfitSignatureParts,
    e: emptySlots,
  });

  const lookHash = `hre_${fnv1aHash(rawKey)}`;
  return { lookHash, spec };
}

function openAvatarDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getCachedAvatarLocal(cacheKey: string): Promise<string | null> {
  const mem = memoryCache.get(cacheKey);
  if (mem) return mem;
  try {
    const db = await openAvatarDB();
    const res = await new Promise<string | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(cacheKey);
      getReq.onsuccess = () => resolve((getReq.result as string) ?? null);
      getReq.onerror = () => resolve(null);
    });
    if (res) memoryCache.set(cacheKey, res);
    return res;
  } catch {
    return null;
  }
}

async function putCachedAvatarLocal(cacheKey: string, dataUrl: string): Promise<void> {
  memoryCache.set(cacheKey, dataUrl);
  try {
    const db = await openAvatarDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(dataUrl, cacheKey);
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Edge-aware BFS flood-fill studio white-background remover with 1px smooth anti-aliased edge feathering.
 * Preserves pure-white highlights, sclera, pearls, lace, and glossy reflections inside the character!
 */
function cutOutAvatarWhiteBackground(srcUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = img.naturalWidth || img.width || 768;
      const h = img.naturalHeight || img.height || 1024;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        resolve(srcUrl);
        return;
      }

      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const total = w * h;
      const visited = new Uint8Array(total);
      const isBg = new Uint8Array(total);

      const isNearWhiteStudioBg = (idx4: number): boolean => {
        const a = data[idx4 + 3];
        if (a < 18) return true;
        const r = data[idx4];
        const g = data[idx4 + 1];
        const b = data[idx4 + 2];
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const lum = (r + g + b) / 3;
        return lum >= 232 && maxC - minC <= 26;
      };

      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const trySeed = (x: number, y: number) => {
        const p = y * w + x;
        if (visited[p]) return;
        if (isNearWhiteStudioBg(p * 4)) {
          visited[p] = 1;
          isBg[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let x = 0; x < w; x++) {
        trySeed(x, 0);
        trySeed(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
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
        for (const np of neighbors) {
          if (np < 0 || visited[np]) continue;
          if (isNearWhiteStudioBg(np * 4)) {
            visited[np] = 1;
            isBg[np] = 1;
            queue[tail++] = np;
          }
        }
      }

      // Clear background pixels & apply subtle edge anti-aliasing to bordering bright fringe pixels
      for (let p = 0; p < total; p++) {
        const idx4 = p * 4;
        if (isBg[p]) {
          data[idx4 + 3] = 0;
          continue;
        }
        const x = p % w;
        const y = (p - x) / w;
        const touchesBg =
          (x > 0 && isBg[p - 1]) ||
          (x < w - 1 && isBg[p + 1]) ||
          (y > 0 && isBg[p - w]) ||
          (y < h - 1 && isBg[p + w]);
        if (touchesBg) {
          const r = data[idx4];
          const g = data[idx4 + 1];
          const b = data[idx4 + 2];
          const lum = (r + g + b) / 3;
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          if (lum > 218 && sat < 34) {
            data[idx4 + 3] = Math.round(data[idx4 + 3] * Math.max(0.15, (245 - lum) / 35));
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      try {
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(srcUrl);
      }
    };
    img.onerror = () => resolve(srcUrl);
    img.src = srcUrl;
  });
}

export function getHighriseAvatarMemory(lookHash: string, angle: HighriseAngle): string | null {
  return memoryCache.get(`${lookHash}__${angle}`) ?? null;
}

export async function renderHighriseAvatarAngle(
  lookHash: string,
  angle: HighriseAngle,
  spec: AvatarRenderSpec,
  forceRegenerate = false,
  signal?: AbortSignal
): Promise<string | null> {
  const cacheKey = `${lookHash}__${angle}`;

  if (!forceRegenerate) {
    const local = await getCachedAvatarLocal(cacheKey);
    if (local) return local;

    const existingJob = inFlightMap.get(cacheKey);
    if (existingJob) return existingJob;
  }

  const job = (async (): Promise<string | null> => {
    try {
      const res = await fetch('/api/avatar/render-angle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lookHash, angle, spec, forceRegenerate }),
        signal,
      });
      if (!res.ok) {
        return null;
      }
      const payload = (await res.json()) as {
        renderKey: string;
        url: string;
        isTransparent: boolean;
      };
      if (!payload.url) return null;

      if (payload.isTransparent) {
        // Already clean transparent PNG on disk — load into dataURL so snapshot canvas works cleanly too
        const imgRes = await fetch(payload.url, { signal });
        const blob = await imgRes.blob();
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result || payload.url));
          reader.readAsDataURL(blob);
        });
        await putCachedAvatarLocal(cacheKey, dataUrl);
        return dataUrl;
      }

      // Remove white studio background cleanly and persist transparent PNG back to SQLite/disk!
      const transparentDataUrl = await cutOutAvatarWhiteBackground(payload.url);
      await putCachedAvatarLocal(cacheKey, transparentDataUrl);

      if (transparentDataUrl.startsWith('data:image/png;base64,')) {
        void fetch(`/api/avatar/${encodeURIComponent(payload.renderKey)}/transparent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: transparentDataUrl }),
        }).catch(() => {});
      }

      return transparentDataUrl;
    } catch {
      return null;
    } finally {
      inFlightMap.delete(cacheKey);
    }
  })();

  inFlightMap.set(cacheKey, job);
  return job;
}
