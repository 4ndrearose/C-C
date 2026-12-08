import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  AvatarLook,
  CatalogItem,
  EquippedSlots,
  FabricStampId,
  ItemCategory,
  OwnedItem,
} from '../game/types';
import { getCatalogItem, getEquippedIdsForSlot } from '../game/itemEngine';
import { getWigById } from '../game/incentivesEngine';
import {
  DEFAULT_LAYER_ORDER,
  getCodexSetById,
  LIP_BASES,
  LIP_OVERLAYS,
} from '../game/fashionSystems';
import type { HighriseAngle } from '../services/avatarArtService';
import {
  checkExistingAvatarHandsViews,
  checkExistingAvatarNailsViews,
  checkExistingSpriteViews,
  checkExistingWigWearableViews,
  getAllSpriteViewsFromMemory,
  getOrGenerateItemSpriteViews,
  getOrGenerateWigWearableViews,
  getSpriteKey,
  getStaticManifestViewsSync,
  getWigWearableSpriteKey,
  getWigWearableViewsFromMemory,
  HIGHRISE_Z_ORDER,
  invalidateBrokenSpriteViews,
  SpriteViewMap,
  subscribeSpritesReset,
  subscribeSpriteViewsReady,
} from '../services/spriteGenerator';
import {
  buildArticulatedHandMarkup,
  getWearableHandsViews,
  getWearableNailsViews,
  HandSideView,
} from '../services/wearableHandsEngine';
import {
  getDyedHairSpriteFromMemory,
  getDyedSpriteFromMemory,
  renderDyedHairSpriteDataUrl,
  renderDyedSpriteDataUrl,
} from '../services/dyeEngine';
import {
  getScrubbedSpriteFromMemory,
  getScrubbedSpriteUrl,
} from '../services/spriteScrubber';
import { resolveEffectiveColorwayDyeHex } from '../game/baseSpriteRegistry';

interface HighrisePaperDollProps {
  svgRef?: React.RefObject<SVGSVGElement | null>;
  look: AvatarLook;
  equipped: EquippedSlots;
  inventory: OwnedItem[];
  equippedWigId: string;
  angle: HighriseAngle;
  layerOrder?: ItemCategory[];
  activeCodexAuraId?: string | null;
  catalogVersion?: number;
}

interface ResolvedEquip {
  owned: OwnedItem;
  item: CatalogItem;
  primary: string;
  secondary: string;
  accent: string;
  highlight: string;
  spriteKey: string;
}

interface NormalizedAlphaBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

const plushieAlphaBoundsCache = new Map<string, NormalizedAlphaBounds>();
const plushieAlphaPending = new Map<string, Promise<NormalizedAlphaBounds | null>>();

function classifyCompanionItem(item: CatalogItem): 'pet' | 'compact' | 'long' | 'plushie' {
  const hay = `${item.catalogId} ${item.name} ${item.silhouetteName || ''}`.toLowerCase();
  if (/\b(sword|staff|wand|umbrella|parasol|broom|spear|guitar|scythe|trident|cane|rod|bow)\b/.test(hay)) {
    return 'long';
  }
  if (
    /\b(controller|gamepad|console|gameboy|switch|phone|cup|mug|boba|coffee|tea|drink|soda|camera|book|diary|journal|potion|bottle|mirror|candle|lantern|bell|fan|cookie|cake|donut|ice cream|flower|rose|bouquet|key|mic|microphone|basket)\b/.test(
      hay
    )
  ) {
    return 'compact';
  }
  const isInanimateToy = /\b(teddy|doll|pillow|cushion|bag|purse|backpack)\b/.test(hay);
  if (
    item.catalogId.startsWith('pet_') ||
    (!isInanimateToy &&
      /\b(pet|swan|cat|kitten|kitty|puppy|pup|dog|corgi|shiba|fox|bunny|rabbit|duck|duckling|owl|frog|toad|bear|cub|panda|hamster|hedgehog|fawn|deer|ferret|otter|seal|penguin|koala|alpaca|llama|capybara|dragon|unicorn|pegasus|chick|bird|parrot|cockatiel|dove|butterfly|moth|bee|slime|ghost|spirit|familiar|companion|koi|goldfish|turtle|chinchilla|raccoon|squirrel|mouse|bat|axolotl|lamb|sheep|goat|pony|horse|wolf|tiger|lion|leopard|cheetah|panther|stag)\b/.test(
        hay
      ))
  ) {
    return 'pet';
  }
  return 'plushie';
}

function measureOpaqueAlphaBounds(url: string): Promise<NormalizedAlphaBounds | null> {
  const cached = plushieAlphaBoundsCache.get(url);
  if (cached) return Promise.resolve(cached);
  const inflight = plushieAlphaPending.get(url);
  if (inflight) return inflight;

  const task = new Promise<NormalizedAlphaBounds | null>((resolve) => {
    if (typeof window === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const nw = img.naturalWidth || 0;
        const nh = img.naturalHeight || 0;
        if (nw < 4 || nh < 4) {
          resolve(null);
          return;
        }
        const scale = Math.min(1, 180 / Math.max(nw, nh));
        const cw = Math.max(8, Math.round(nw * scale));
        const ch = Math.max(8, Math.round(nh * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, cw, ch);
        const data = ctx.getImageData(0, 0, cw, ch).data;
        let minX = cw;
        let minY = ch;
        let maxX = -1;
        let maxY = -1;
        for (let y = 0; y < ch; y++) {
          for (let x = 0; x < cw; x++) {
            if (data[(y * cw + x) * 4 + 3] > 28) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX <= minX || maxY <= minY) {
          resolve(null);
          return;
        }
        const bounds: NormalizedAlphaBounds = {
          minX: minX / cw,
          minY: minY / ch,
          maxX: (maxX + 1) / cw,
          maxY: (maxY + 1) / ch,
        };
        plushieAlphaBoundsCache.set(url, bounds);
        resolve(bounds);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  }).finally(() => {
    plushieAlphaPending.delete(url);
  });

  plushieAlphaPending.set(url, task);
  return task;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#F7D9C4').replace('#', '');
  if (clean.length !== 6) return [247, 217, 196];
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [247, 217, 196];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t]
      .map((v) => clamp(v).toString(16).padStart(2, '0'))
      .join('')
  );
}

/**
 * Highrise Shadow Math: lifts saturation (+5–10%) while stepping value down cleanly
 * so cel-shaded hair shadows stay vibrant instead of muddy gray; shifts yellow hues
 * gently toward warm orange in shadow planes.
 */
function shiftHighriseTone(hex: string, satDelta: number, lightDelta: number): string {
  const [r0, g0, b0] = hexToRgb(hex);
  const r = r0 / 255;
  const g = g0 / 255;
  const b = b0 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }

  // Shift yellow/blonde shadows slightly toward warm amber-orange to prevent muddy olive
  let nextH = h;
  if (lightDelta < 0 && h >= 40 && h <= 68 && s > 0.18) {
    nextH = Math.max(24, h - 10);
  }
  const nextS = Math.max(0, Math.min(1, s + satDelta));
  const nextL = Math.max(0.05, Math.min(0.97, l + lightDelta));

  const c = (1 - Math.abs(2 * nextL - 1)) * nextS;
  const x = c * (1 - Math.abs(((nextH / 60) % 2) - 1));
  const m = nextL - c / 2;
  let rr = 0;
  let gg = 0;
  let bb = 0;
  if (nextH < 60) [rr, gg, bb] = [c, x, 0];
  else if (nextH < 120) [rr, gg, bb] = [x, c, 0];
  else if (nextH < 180) [rr, gg, bb] = [0, c, x];
  else if (nextH < 240) [rr, gg, bb] = [0, x, c];
  else if (nextH < 300) [rr, gg, bb] = [x, 0, c];
  else [rr, gg, bb] = [c, 0, x];

  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round((v + m) * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(rr)}${toHex(gg)}${toHex(bb)}`;
}

/**
 * Official Highrise Chibi-Fashion 2D Paper-Doll Avatar Renderer:
 * - Authentic ~1:3.4 Highrise chibi paper-doll proportions (large smooth oval head ~34% height,
 *   low-set expressive oversized eyes, compact slender neck & torso with soft navel/scapula
 *   sculpting, slender outward-angled arms with splayed-thumb hands, compact sculpted calves &
 *   rounded-oval feet).
 * - Strictly LINELESS crisp 2-to-3-tone Highrise cel-shading (solid light & warm rose-taupe shadow
 *   planes with zero heavy dark outlines, matching official create.highrise.game design guidelines
 *   and the paired v7_highrise_chibi 4-angle wearable cutouts).
 * - True 4-angle anatomical turnaround (Front 0°, 3/4 Right ~30°, Right Side Profile 90°, Back 180°)
 *   so every item aligns identically and deterministically on the mannequin every time.
 */
export const HighrisePaperDoll: React.FC<HighrisePaperDollProps> = ({
  svgRef,
  look: baseLook,
  equipped,
  inventory,
  equippedWigId,
  angle,
  layerOrder = DEFAULT_LAYER_ORDER,
  activeCodexAuraId,
  catalogVersion = 0,
}) => {
  const uid = useId().replace(/:/g, '');
  const fallbackWig = useMemo(() => getWigById(equippedWigId), [equippedWigId]);

  const byId = useMemo(() => {
    const map = new Map<string, OwnedItem>();
    for (const it of inventory) map.set(it.instanceId, it);
    return map;
  }, [inventory]);

  const resolvedBySlot = useMemo(() => {
    void catalogVersion;
    const map: Record<ItemCategory, ResolvedEquip[]> = {
      hat: [],
      eyewear: [],
      top: [],
      bottom: [],
      fullBody: [],
      shoes: [],
      bag: [],
      jewelry: [],
      plushie: [],
      aura: [],
      hair: [],
      beauty: [],
      trinket: [],
    };
    (Object.keys(map) as ItemCategory[]).forEach((slot) => {
      const ids = getEquippedIdsForSlot(equipped, slot);
      for (const id of ids) {
        const owned = byId.get(id);
        if (!owned) continue;
        const item = getCatalogItem(owned.catalogId);
        const primary = owned.customDyeHex || item.palette.primary;
        map[slot].push({
          owned,
          item,
          primary,
          secondary: item.palette.secondary,
          accent: item.palette.accent,
          highlight: item.palette.highlight,
          spriteKey: getSpriteKey(item, owned),
        });
      }
    });
    return map;
  }, [equipped, byId, catalogVersion]);

  // Apply all multi-equipped Closet beauty items (eyebrows, lashes, lips, blush, hair finish, face art, nails, etc.)
  const look = useMemo(() => {
    if (resolvedBySlot.beauty.length === 0) return baseLook;
    const merged: AvatarLook = { ...baseLook };
    const mergedRecord = merged as unknown as Record<string, unknown>;
    for (const eq of resolvedBySlot.beauty) {
      const ref = eq.item.salonRef;
      if (ref?.kind === 'beauty' && ref.lookField && ref.beautyValue !== undefined) {
        mergedRecord[ref.lookField] = ref.beautyValue;
      }
    }
    return merged;
  }, [baseLook, resolvedBySlot.beauty]);

  // Hydrate & permanently lock 4-view paper-doll cutouts (front, threeQuarter, side, back)
  const equippedSpriteEntries = useMemo(() => {
    const entries: { key: string; item: CatalogItem; owned: OwnedItem }[] = [];
    const seen = new Set<string>();
    (Object.keys(resolvedBySlot) as ItemCategory[]).forEach((slot) => {
      for (const r of resolvedBySlot[slot]) {
        if (seen.has(r.spriteKey)) continue;
        seen.add(r.spriteKey);
        entries.push({ key: r.spriteKey, item: r.item, owned: r.owned });
      }
    });
    return entries;
  }, [resolvedBySlot]);

  const [spriteViewsMap, setSpriteViewsMap] = useState<Record<string, SpriteViewMap>>(() => {
    const init: Record<string, SpriteViewMap> = {};
    for (const entry of equippedSpriteEntries) {
      const hit =
        getAllSpriteViewsFromMemory(entry.key) ?? getStaticManifestViewsSync(entry.item);
      if (hit) init[entry.key] = hit;
    }
    return init;
  });

  useEffect(() => {
    let mounted = true;
    const hydrateAll = (forceFresh = false) => {
      const initial: Record<string, SpriteViewMap> = {};
      for (const entry of equippedSpriteEntries) {
        const mem = !forceFresh
          ? (getAllSpriteViewsFromMemory(entry.key) ?? getStaticManifestViewsSync(entry.item))
          : null;
        if (mem) {
          initial[entry.key] = mem;
        } else {
          void checkExistingSpriteViews(entry.item, entry.owned).then((existing) => {
            if (!mounted) return;
            if (existing && !forceFresh) {
              setSpriteViewsMap((prev) =>
                prev[entry.key] === existing ? prev : { ...prev, [entry.key]: existing }
              );
            } else {
              void getOrGenerateItemSpriteViews(entry.item, entry.owned, {
                priority: true,
                forceRegenerate: forceFresh,
              }).then((generated) => {
                if (mounted && generated) {
                  setSpriteViewsMap((prev) =>
                    prev[entry.key] === generated ? prev : { ...prev, [entry.key]: generated }
                  );
                }
              });
            }
          });
        }
      }
      if (Object.keys(initial).length > 0) {
        setSpriteViewsMap((prev) => ({ ...prev, ...initial }));
      }
    };

    hydrateAll(false);

    const unsubReady = subscribeSpriteViewsReady((readyKey, views) => {
      if (!mounted) return;
      if (equippedSpriteEntries.some((e) => e.key === readyKey)) {
        setSpriteViewsMap((prev) => ({ ...prev, [readyKey]: views }));
      }
    });

    const unsubReset = subscribeSpritesReset(() => {
      if (!mounted) return;
      setSpriteViewsMap({});
      hydrateAll(true);
    });

    return () => {
      mounted = false;
      unsubReady();
      unsubReset();
    };
  }, [equippedSpriteEntries]);

  // Auto-detect wide 640x640 (1280x1280 Retina) vs legacy narrow 360x640 layers so ballgowns,
  // coats, skirts, hats, bags, and plushies NEVER get squashed or clipped into a narrow box!
  const [wideLayerByKey, setWideLayerByKey] = useState<Record<string, boolean>>({});
  useEffect(() => {
    let mounted = true;
    const entries = Object.entries(spriteViewsMap);
    for (const [key, views] of entries) {
      if (views.wideLayerV5 || views.auraWideV4) {
        if (!wideLayerByKey[key]) {
          setWideLayerByKey((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
        }
        continue;
      }
      if (wideLayerByKey[key] !== undefined) continue;
      const sampleUrl = views.threeQuarter || views.front;
      if (!sampleUrl) continue;
      const probe = new Image();
      probe.crossOrigin = 'anonymous';
      probe.onload = () => {
        if (!mounted) return;
        const nw = probe.naturalWidth || 0;
        const nh = probe.naturalHeight || 0;
        const isWide = nw > 0 && nh > 0 && nw >= nh * 0.85;
        setWideLayerByKey((prev) =>
          prev[key] === isWide ? prev : { ...prev, [key]: isWide }
        );
      };
      probe.src = sampleUrl;
    }
    return () => {
      mounted = false;
    };
  }, [spriteViewsMap, wideLayerByKey]);

  const getLayerImageRect = (eq: ResolvedEquip) => {
    // Registered wearable paperdoll layers are either 360x640 or 640x640 centered on x=180.
    // Using x=-140, width=640, height=640 with preserveAspectRatio="xMidYMid meet" maps BOTH
    // 360x640 (centered at x=0..360) and 640x640 (x=-140..500) pixel-for-pixel identically
    // with zero async image-probe race and zero horizontal squashing!
    if (eq.item.category !== 'plushie') {
      return {
        x: -140,
        y: 0,
        width: 640,
        height: 640,
        preserveAspectRatio: 'xMidYMid meet' as const,
      };
    }
    const views = spriteViewsMap[eq.spriteKey];
    const isWide = Boolean(
      views?.wideLayerV5 || views?.auraWideV4 || wideLayerByKey[eq.spriteKey]
    );
    return isWide
      ? { x: -140, y: 0, width: 640, height: 640, preserveAspectRatio: 'xMidYMid meet' as const }
      : { x: 0, y: 0, width: 360, height: 640, preserveAspectRatio: 'none' as const };
  };

  const allEquippedItems = useMemo(() => {
    const list: ResolvedEquip[] = [];
    (Object.keys(resolvedBySlot) as ItemCategory[]).forEach((slot) => {
      for (const r of resolvedBySlot[slot]) list.push(r);
    });
    return list;
  }, [resolvedBySlot]);

  const [dyedLayerMap, setDyedLayerMap] = useState<Record<string, string>>({});
  const [, setCompanionBoundsRev] = useState(0);
  const [scrubbedLayerRev, setScrubbedLayerRev] = useState(0);

  // Clean any legacy ghost mannequin wireframe outlines from cached non-aura layers
  useEffect(() => {
    let active = true;
    for (const eq of allEquippedItems) {
      if (eq.item.category === 'aura') continue;
      const views = spriteViewsMap[eq.spriteKey];
      const rawUrl = views?.[angle] ?? views?.threeQuarter ?? views?.front ?? null;
      if (!rawUrl || getScrubbedSpriteFromMemory(rawUrl)) continue;
      void getScrubbedSpriteUrl(rawUrl, eq.item.category).then((cleaned) => {
        if (!active) return;
        if (cleaned !== rawUrl) setScrubbedLayerRev((v) => v + 1);
      });
    }
    return () => {
      active = false;
    };
  }, [allEquippedItems, spriteViewsMap, angle]);

  useEffect(() => {
    let active = true;
    for (const eq of resolvedBySlot.plushie) {
      const views = spriteViewsMap[eq.spriteKey];
      const rawUrl = views?.[angle] ?? views?.threeQuarter ?? views?.front ?? null;
      if (!rawUrl) continue;
      void getScrubbedSpriteUrl(rawUrl, eq.item.category).then((cleanUrl) => {
        if (!active) return;
        if (plushieAlphaBoundsCache.has(cleanUrl)) {
          if (cleanUrl !== rawUrl) setCompanionBoundsRev((v) => v + 1);
          return;
        }
        void measureOpaqueAlphaBounds(cleanUrl).then((res) => {
          if (active && res) {
            plushieAlphaBoundsCache.set(rawUrl, res);
            setCompanionBoundsRev((v) => v + 1);
          }
        });
      });
    }
    return () => {
      active = false;
    };
  }, [resolvedBySlot.plushie, spriteViewsMap, angle]);

  useEffect(() => {
    let active = true;
    for (const eq of allEquippedItems) {
      const views = spriteViewsMap[eq.spriteKey];
      const dyeHex = resolveEffectiveColorwayDyeHex(eq.item, eq.owned, views?.reusedFromBase);
      const stamp = eq.owned.fabricStamp ?? null;
      if (!dyeHex && (!stamp || stamp === 'none')) continue;
      const rawUrl = views?.[angle] ?? views?.threeQuarter ?? views?.front ?? null;
      if (!rawUrl) continue;
      const cleanUrl =
        eq.item.category === 'aura'
          ? rawUrl
          : (getScrubbedSpriteFromMemory(rawUrl, eq.item.category) ?? rawUrl);
      const urlSig = cleanUrl.length > 48 ? `${cleanUrl.length}:${cleanUrl.slice(-24)}` : cleanUrl;
      const cacheKey = `${eq.owned.instanceId}|${angle}|${dyeHex ?? ''}|${stamp ?? ''}|${eq.spriteKey}|${urlSig}`;
      const mem = getDyedSpriteFromMemory(cleanUrl, dyeHex, stamp);
      if (mem) {
        setDyedLayerMap((prev) => (prev[cacheKey] === mem ? prev : { ...prev, [cacheKey]: mem }));
        continue;
      }
      void renderDyedSpriteDataUrl(cleanUrl, dyeHex, stamp).then((dyedUrl) => {
        if (!active) return;
        setDyedLayerMap((prev) =>
          prev[cacheKey] === dyedUrl ? prev : { ...prev, [cacheKey]: dyedUrl }
        );
      });
    }
    return () => {
      active = false;
    };
  }, [allEquippedItems, spriteViewsMap, angle, scrubbedLayerRev]);

  const [brokenLayerUrls, setBrokenLayerUrls] = useState<Record<string, boolean>>({});

  const markEquipImageBroken = (eq: ResolvedEquip, url: string) => {
    invalidateBrokenSpriteViews(eq.spriteKey);
    setBrokenLayerUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
    setSpriteViewsMap((prev) => {
      if (!prev[eq.spriteKey]) return prev;
      const next = { ...prev };
      delete next[eq.spriteKey];
      return next;
    });
  };

  const getLayerPngForEquip = (eq: ResolvedEquip): string | null => {
    const views = spriteViewsMap[eq.spriteKey];
    if (!views) return null;
    const rawUrl = views[angle] ?? views.threeQuarter ?? views.front ?? null;
    if (!rawUrl || brokenLayerUrls[rawUrl]) return null;
    const cleanUrl =
      eq.item.category === 'aura'
        ? rawUrl
        : (getScrubbedSpriteFromMemory(rawUrl, eq.item.category) ?? rawUrl);
    const dyeHex = resolveEffectiveColorwayDyeHex(eq.item, eq.owned, views.reusedFromBase);
    const stamp = eq.owned.fabricStamp ?? null;
    if (!dyeHex && (!stamp || stamp === 'none')) return cleanUrl;
    const mem = getDyedSpriteFromMemory(cleanUrl, dyeHex, stamp);
    if (mem) return mem;
    const urlSig = cleanUrl.length > 48 ? `${cleanUrl.length}:${cleanUrl.slice(-24)}` : cleanUrl;
    const cacheKey = `${eq.owned.instanceId}|${angle}|${dyeHex ?? ''}|${stamp ?? ''}|${eq.spriteKey}|${urlSig}`;
    if (dyedLayerMap[cacheKey]) return dyedLayerMap[cacheKey];
    // If scrubbed cleanUrl dye is still computing, use the rawUrl dyed cache before falling back to undyed!
    if (cleanUrl !== rawUrl) {
      const rawMem = getDyedSpriteFromMemory(rawUrl, dyeHex, stamp);
      if (rawMem) return rawMem;
      const rawSig = rawUrl.length > 48 ? `${rawUrl.length}:${rawUrl.slice(-24)}` : rawUrl;
      const rawCacheKey = `${eq.owned.instanceId}|${angle}|${dyeHex ?? ''}|${stamp ?? ''}|${eq.spriteKey}|${rawSig}`;
      if (dyedLayerMap[rawCacheKey]) return dyedLayerMap[rawCacheKey];
    }
    return cleanUrl;
  };

  // =========================================================================
  // OFFICIAL HIGHRISE STUDIO 3-TONE CEL-SHADED + WARM CONTOUR COLOR SYSTEM
  // Faithfully matches the 4-view blank canvas reference doll & generated items!
  // =========================================================================
  const skinBase = look.skinTone || '#F8D8C6';
  const skinLit = mixHex(skinBase, '#FFF9F4', 0.14);
  const skinCel = mixHex(skinBase, '#9E6159', 0.27); // Primary crisp Highrise cel shadow plane
  const skinDeep = mixHex(skinBase, '#6E3B39', 0.46); // Chin, inner-ear, collarbone, bust crease
  const skinScalp = mixHex(skinBase, '#9C625F', 0.24); // Soft curved hairline/scalp shadow cap
  const skinFarLimb = mixHex(skinBase, '#A46861', 0.16); // Slight atmospheric receded limb tone
  const skinHighlight = mixHex(skinBase, '#FFFFFF', 0.52);
  const skinContour = mixHex(skinBase, '#4A271E', 0.62); // Cohesive warm vector contour across entire doll

  // Sync Closet-equipped Hair item with active wig even for pre-existing saves
  const equippedHairCard = resolvedBySlot.hair[0] ?? null;
  const wig = useMemo(() => {
    if (
      equippedHairCard?.item.salonRef?.kind === 'wig' &&
      equippedHairCard.item.salonRef.wigId
    ) {
      return getWigById(equippedHairCard.item.salonRef.wigId);
    }
    return fallbackWig;
  }, [equippedHairCard, fallbackWig]);

  const hairPrimary =
    equippedHairCard && wig.id !== fallbackWig.id
      ? equippedHairCard.owned.customDyeHex || wig.signatureColor
      : look.hairColor || wig.signatureColor;
  const hairHighlight =
    look.hairHighlightColor || wig.secondaryColor || shiftHighriseTone(hairPrimary, 0.06, 0.22);
  // Spherical Highrise 3-zone hair tones: vibrant saturation-lifted shadows (zero muddy gray)
  const hairLit = shiftHighriseTone(hairPrimary, 0.05, 0.14); // Zone 1: Forehead & left-temple crown light
  const hairCel = shiftHighriseTone(hairPrimary, 0.08, -0.14); // Zone 2: Bottom-back-left mid-shadow
  const hairDeep = shiftHighriseTone(hairPrimary, 0.1, -0.27); // Zone 3: Right-side back deepest shadow + lost-and-found seams
  const hairTech = look.hairTechnique ?? 'solid';
  const isHoloWig = wig.styleIndex === 7;

  // =========================================================================
  // 4-ANGLE PAINTED COUTURE AVATAR HAIR (Verified centered pre-baked sprites only —
  // zero live generation cost & automatic crisp 4-angle SVG fallback for all styles!)
  // =========================================================================
  const wigSpriteKey = useMemo(() => getWigWearableSpriteKey(wig), [wig]);
  const [wigSpriteViews, setWigSpriteViews] = useState<SpriteViewMap | null>(() => {
    const mem = getWigWearableViewsFromMemory(wig.id);
    return mem && !mem.reusedFromBase ? mem : null;
  });
  const [dyedHairLayerMap, setDyedHairLayerMap] = useState<Record<string, string>>({});

  const isStarterVectorWig = wig.cost === 0;

  useEffect(() => {
    let mounted = true;
    if (isStarterVectorWig) {
      setWigSpriteViews(null);
      return;
    }

    const hydrateWig = () => {
      const mem = getWigWearableViewsFromMemory(wig.id);
      if (mem && !mem.reusedFromBase) {
        setWigSpriteViews(mem);
        return;
      }
      setWigSpriteViews(null);
      // Only use verified exact pre-generated avatar_hair_<wigId> assets; never substitute
      // a mismatched sibling base or trigger live runtime generation!
      void checkExistingWigWearableViews(wig).then((existing) => {
        if (!mounted) return;
        if (existing && !existing.reusedFromBase) {
          setWigSpriteViews(existing);
        }
      });
    };

    hydrateWig();

    const unsubReady = subscribeSpriteViewsReady((readyKey, views) => {
      if (!mounted) return;
      if (readyKey === wigSpriteKey && !views.reusedFromBase) {
        setWigSpriteViews(views);
      }
    });

    const unsubReset = subscribeSpritesReset(() => {
      if (!mounted) return;
      setWigSpriteViews(null);
    });

    return () => {
      mounted = false;
      unsubReady();
      unsubReset();
    };
  }, [wig, wigSpriteKey]);

  const rawPaintedHairUrl =
    wigSpriteViews?.[angle] ?? wigSpriteViews?.threeQuarter ?? wigSpriteViews?.front ?? null;

  const needsHairDye = useMemo(() => {
    if (isHoloWig) return false;
    // Preserve rich multi-tone painted artwork (split-dyes, satin bows, clips, ribbons)
    // whenever wearing a wig in its default signature look!
    if (wig.id === 'y2k_split_bob' || wig.id === 'high_ponytail') {
      const sig = (wig.signatureColor || '').trim().toLowerCase();
      const cur = (hairPrimary || '').trim().toLowerCase();
      return Boolean(cur && sig && cur !== sig && equippedHairCard?.owned.customDyeHex);
    }
    const sig = (wig.signatureColor || '').trim().toLowerCase();
    const cur = (hairPrimary || '').trim().toLowerCase();
    return Boolean((cur && sig && cur !== sig) || hairTech !== 'solid');
  }, [isHoloWig, wig.id, wig.signatureColor, hairPrimary, hairTech, equippedHairCard]);

  useEffect(() => {
    let active = true;
    if (!rawPaintedHairUrl || !needsHairDye) return;
    const urlSig =
      rawPaintedHairUrl.length > 48
        ? `${rawPaintedHairUrl.length}:${rawPaintedHairUrl.slice(-24)}`
        : rawPaintedHairUrl;
    const cacheKey = `${wigSpriteKey}|${angle}|${hairPrimary.toLowerCase()}|${hairHighlight.toLowerCase()}|${hairTech}|${urlSig}`;
    const mem = getDyedHairSpriteFromMemory(
      rawPaintedHairUrl,
      hairPrimary,
      hairHighlight,
      hairTech
    );
    if (mem) {
      setDyedHairLayerMap((prev) => (prev[cacheKey] === mem ? prev : { ...prev, [cacheKey]: mem }));
      return;
    }
    void renderDyedHairSpriteDataUrl(
      rawPaintedHairUrl,
      hairPrimary,
      hairHighlight,
      hairTech
    ).then((dyedUrl) => {
      if (!active) return;
      setDyedHairLayerMap((prev) =>
        prev[cacheKey] === dyedUrl ? prev : { ...prev, [cacheKey]: dyedUrl }
      );
    });
    return () => {
      active = false;
    };
  }, [rawPaintedHairUrl, needsHairDye, wigSpriteKey, angle, hairPrimary, hairHighlight, hairTech]);

  const paintedHairPng = useMemo(() => {
    if (!rawPaintedHairUrl) return null;
    if (!needsHairDye) return rawPaintedHairUrl;
    const mem = getDyedHairSpriteFromMemory(
      rawPaintedHairUrl,
      hairPrimary,
      hairHighlight,
      hairTech
    );
    if (mem) return mem;
    const urlSig =
      rawPaintedHairUrl.length > 48
        ? `${rawPaintedHairUrl.length}:${rawPaintedHairUrl.slice(-24)}`
        : rawPaintedHairUrl;
    const cacheKey = `${wigSpriteKey}|${angle}|${hairPrimary.toLowerCase()}|${hairHighlight.toLowerCase()}|${hairTech}|${urlSig}`;
    return dyedHairLayerMap[cacheKey] ?? rawPaintedHairUrl;
  }, [
    rawPaintedHairUrl,
    needsHairDye,
    hairPrimary,
    hairHighlight,
    hairTech,
    wigSpriteKey,
    angle,
    dyedHairLayerMap,
  ]);

  const lipBaseObj =
    LIP_BASES.find((b) => b.id === (look.lipBase ?? 'bare')) ?? LIP_BASES[0];
  const lipOverlayObj =
    LIP_OVERLAYS.find((o) => o.id === (look.lipOverlay ?? 'none')) ?? LIP_OVERLAYS[0];

  const leftEyeHex = look.eyeColor || '#3B3638';
  const rightEyeHex = look.rightEyeColor || leftEyeHex;
  const contactStyle = look.contactStyle ?? 'classic';
  const makeupStyle = look.makeupStyle ?? 'natural';
  const lashStyle = look.lashStyle ?? 'none';
  const browStyle = look.browStyle ?? 'feathered';
  const noseStyle = look.noseStyle ?? 'softButton';
  const lipShape = look.lipShape ?? 'classicPlush';
  const blushStyle = look.blushStyle ?? 'clean';
  const faceAccent = look.faceAccent ?? 'none';
  const nailStyle = look.nailStyle ?? 'natural';
  const expression = look.expression ?? 'smirk';
  const isBareEye = makeupStyle === 'natural';
  const hasLashes = lashStyle !== 'none';
  const isBareEyesAndLashes = isBareEye && !hasLashes;
  const isBareLip = lipBaseObj.id === 'bare' && lipOverlayObj.id === 'none';
  const effectiveLipHex =
    lipBaseObj.id === 'bare' || lipBaseObj.color === 'transparent'
      ? mixHex(skinBase, skinDeep, 0.18)
      : lipBaseObj.color;

  const hasTop = resolvedBySlot.top.length > 0;
  const hasBottom = resolvedBySlot.bottom.length > 0;
  const hasFullBody = resolvedBySlot.fullBody.length > 0;

  const codexAura = activeCodexAuraId ? getCodexSetById(activeCodexAuraId) : null;

  const isFront = angle === 'front';
  const isThreeQuarter = angle === 'threeQuarter';
  const isSide = angle === 'side';
  const isBack = angle === 'back';

  const hairFillId = isHoloWig
    ? `url(#${uid}_holoHair)`
    : hairTech === 'ombre'
      ? `url(#${uid}_ombreHair)`
      : hairTech === 'splitDye'
        ? `url(#${uid}_splitHair)`
        : hairTech === 'pearlShimmer'
          ? `url(#${uid}_pearlHair)`
          : hairPrimary;

  const getFabricFill = (eq: ResolvedEquip) => {
    if (eq.item.shader === 'holographic') return `url(#${uid}_holoGarment)`;
    if (eq.item.shader === 'goldLeaf') return `url(#${uid}_goldGarment)`;
    return eq.primary;
  };

  const renderFabricOverlayPattern = (stamp?: FabricStampId, pattern?: string) => {
    if (stamp === 'plaid') return `url(#${uid}_stamp_plaid)`;
    if (stamp === 'leopard') return `url(#${uid}_stamp_leopard)`;
    if (stamp === 'holoFoil') return `url(#${uid}_holoGarment)`;
    if (stamp === 'laceOverlay') return `url(#${uid}_stamp_lace)`;
    if (stamp === 'galaxyPrint') return `url(#${uid}_stamp_galaxy)`;
    if (pattern === 'dots') return `url(#${uid}_pat_dots)`;
    if (pattern === 'stripes') return `url(#${uid}_pat_stripes)`;
    if (pattern === 'checker') return `url(#${uid}_pat_checker)`;
    if (pattern === 'stars') return `url(#${uid}_pat_stars)`;
    return null;
  };

  const getNailColors = (): {
    fill: string;
    tip?: string;
    tipOpacity?: number;
    dot?: string;
    stroke?: string;
    aura?: string;
    chrome?: boolean;
    cross?: boolean;
    bow?: boolean;
  } => {
    switch (nailStyle) {
      case 'frenchTip':
        return { fill: '#FBD5E5', tip: '#FFFFFF', tipOpacity: 0.98 };
      case 'cherryStiletto':
        return { fill: '#BE123C', stroke: '#6E0A24' };
      case 'pearlChrome':
        return { fill: '#F1F5F9', tip: '#FEF3C7', tipOpacity: 0.65, chrome: true };
      case 'gothCoffin':
        return { fill: '#18181B', stroke: '#09090B', dot: '#E2E8F0', cross: true };
      case 'pastelAura':
        return { fill: '#F472B6', aura: '#DDD6FE', dot: '#C4B5FD' };
      case 'coquetteBows':
        return { fill: '#FCE7F3', dot: '#EC4899', bow: true };
      default:
        return {
          fill: mixHex(skinBase, '#FFE8E4', 0.68),
          tip: '#FFF9F6',
          tipOpacity: 0.78,
        };
    }
  };
  const nailColors = getNailColors();

  // =========================================================================
  // 4-SIDED WEARABLE ITEM HANDS & MANICURED NAILS (Exact same 4-angle item layer system!)
  // Automatically uses pre-generated 4-angle sprites if present in DB/manifest (live-dyed at $0),
  // and falls back synchronously on frame 0 to pixel-locked 4-sided wearable layers at $0 cost!
  // =========================================================================
  const nailShapeForLayer = look.nailShape ?? 'almond';
  const [prebakedHandsViews, setPrebakedHandsViews] = useState<SpriteViewMap | null>(null);
  const [prebakedNailsViews, setPrebakedNailsViews] = useState<SpriteViewMap | null>(null);
  const [dyedPrebakedHands, setDyedPrebakedHands] = useState<Record<string, string>>({});
  const [dyedPrebakedNails, setDyedPrebakedNails] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    void checkExistingAvatarHandsViews().then((views) => {
      if (active && views) setPrebakedHandsViews(views);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setPrebakedNailsViews(null);
    void checkExistingAvatarNailsViews(nailShapeForLayer).then((views) => {
      if (active && views) setPrebakedNailsViews(views);
    });
    return () => {
      active = false;
    };
  }, [nailShapeForLayer]);

  const rawPrebakedHandsUrl = prebakedHandsViews?.[angle] ?? null;
  const rawPrebakedNailsUrl = prebakedNailsViews?.[angle] ?? null;

  useEffect(() => {
    let active = true;
    if (!rawPrebakedHandsUrl) return;
    const key = `${angle}|${skinLit.toLowerCase()}|${rawPrebakedHandsUrl.slice(-24)}`;
    const mem = getDyedSpriteFromMemory(rawPrebakedHandsUrl, skinLit, null);
    if (mem) {
      setDyedPrebakedHands((prev) => (prev[key] === mem ? prev : { ...prev, [key]: mem }));
      return;
    }
    void renderDyedSpriteDataUrl(rawPrebakedHandsUrl, skinLit, null).then((dyed) => {
      if (!active) return;
      setDyedPrebakedHands((prev) => (prev[key] === dyed ? prev : { ...prev, [key]: dyed }));
    });
    return () => {
      active = false;
    };
  }, [rawPrebakedHandsUrl, angle, skinLit]);

  useEffect(() => {
    let active = true;
    if (!rawPrebakedNailsUrl) return;
    const key = `${angle}|${nailColors.fill.toLowerCase()}|${rawPrebakedNailsUrl.slice(-24)}`;
    const mem = getDyedSpriteFromMemory(rawPrebakedNailsUrl, nailColors.fill, null);
    if (mem) {
      setDyedPrebakedNails((prev) => (prev[key] === mem ? prev : { ...prev, [key]: mem }));
      return;
    }
    void renderDyedSpriteDataUrl(rawPrebakedNailsUrl, nailColors.fill, null).then((dyed) => {
      if (!active) return;
      setDyedPrebakedNails((prev) => (prev[key] === dyed ? prev : { ...prev, [key]: dyed }));
    });
    return () => {
      active = false;
    };
  }, [rawPrebakedNailsUrl, angle, nailColors.fill]);

  const instantWearableHandsViews = useMemo(() => getWearableHandsViews(skinBase), [skinBase]);
  const instantWearableNailsViews = useMemo(
    () => getWearableNailsViews(nailShapeForLayer, nailStyle, skinBase),
    [nailShapeForLayer, nailStyle, skinBase]
  );

  const wearableHandsHref = useMemo(
    () => instantWearableHandsViews[angle],
    [angle, instantWearableHandsViews]
  );

  const wearableNailsHref = useMemo(
    () => (isBack ? '' : instantWearableNailsViews[angle]),
    [isBack, angle, instantWearableNailsViews]
  );

  // =========================================================================
  // HIGHRISE SPLIT-ASSET `hair_back` LAYER (Back Z-Index behind body-flesh & garments)
  // - Asymmetric centerline offset: shifts LEFT & UP on 3/4 view
  // - Right-side foreshortening on dual silhouettes (buns, pigtails, puffs, braids)
  // - Spherical front top-left lighting: mid-shadow bottom-left, deepest shadow right-back
  // =========================================================================
  const renderBackHair = () => {
    const s = wig.styleIndex;
    const accentCol = hairTech === 'solid' ? wig.secondaryColor ?? hairHighlight : hairHighlight;

    // SIDE PROFILE (90° RIGHT): Back hair sweeps seamlessly from behind the cranium & nape on the LEFT
    if (isSide) {
      const isUltraShort = s === 22 || s === 25;
      const isShort = s === 3 || s === 5 || s === 9 || s >= 20;
      const isFloor = s === 15 || s === 19;
      const isLong =
        s === 2 ||
        s === 6 ||
        s === 7 ||
        s === 8 ||
        s === 10 ||
        s === 11 ||
        s === 12 ||
        s === 13 ||
        s === 14 ||
        s === 16 ||
        s === 17 ||
        s === 18;
      if (isUltraShort) {
        return (
          <g stroke={hairDeep} strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round">
            <path
              d="M 108 148 C 106 184 118 214 148 228 L 160 226 C 154 202 152 178 150 150 Z"
              fill={hairFillId}
            />
          </g>
        );
      }
      const endY = isFloor ? 536 : isLong ? 374 : s === 24 ? 268 : isShort ? 236 : 298;

      return (
        <g stroke={hairDeep} strokeWidth="1.35" strokeLinejoin="round" strokeLinecap="round">
          {/* Style-specific rear accents (buns, ponytails, curls, ribbon tails) */}
          {(s === 1 || s === 18) && (
            <g>
              <circle cx="112" cy="84" r="30" fill={hairFillId} />
              <path
                d="M 90 76 A 28 28 0 0 0 128 108 A 26 26 0 0 1 90 76 Z"
                fill={hairCel}
                opacity="0.58"
                stroke="none"
              />
              <path
                d="M 102 62 Q 118 58 128 70"
                stroke={hairLit}
                strokeWidth="3.2"
                fill="none"
                strokeLinecap="round"
                opacity="0.68"
              />
            </g>
          )}
          {(s === 4 || s === 11 || s === 16) && (
            <g>
              <path
                d={
                  s === 11 || s === 16
                    ? 'M 110 132 C 62 146 54 252 72 384 C 100 374 116 286 126 196 Z'
                    : 'M 112 146 C 68 158 56 244 72 344 C 96 334 112 276 124 198 Z'
                }
                fill={hairFillId}
              />
              <path
                d={
                  s === 11 || s === 16
                    ? 'M 74 198 C 64 258 66 322 76 378 C 92 366 102 316 104 256 Z'
                    : 'M 76 208 C 66 254 68 300 76 340 C 90 330 98 296 102 252 Z'
                }
                fill={hairCel}
                opacity="0.52"
                stroke="none"
              />
            </g>
          )}
          {s === 12 && <circle cx="102" cy="108" r="38" fill={hairFillId} />}

          {/* Main Side-Profile Back Cascade (anchored cleanly inside cranium so nothing pokes above crown!) */}
          <path
            d={`M 112 152 C 96 190 92 ${Math.min(endY - 34, 248)} 96 ${endY} C 122 ${endY + 12} 154 ${endY + 4} 168 ${Math.min(endY - 12, 276)} C 166 232 164 194 156 154 Z`}
            fill={hairFillId}
          />

          {/* Soft back-left mid-shadow & under-nape occlusion */}
          <path
            d={`M 106 168 C 96 212 96 ${Math.min(endY - 22, 276)} 104 ${endY - 4} L 122 ${endY - 6} C 114 254 114 206 118 164 Z`}
            fill={hairCel}
            opacity="0.52"
            stroke="none"
          />
          <path
            d={`M 138 206 C 138 238 144 264 154 ${Math.min(endY - 10, 274)} L 166 ${Math.min(endY - 16, 266)} C 166 232 166 208 160 192 Z`}
            fill={hairDeep}
            opacity="0.34"
            stroke="none"
          />

          {/* Soft bottom specular strand */}
          <path
            d={`M 126 176 C 120 218 122 ${Math.min(endY - 36, 256)} 130 ${endY - 18}`}
            stroke={hairLit}
            strokeWidth="4.8"
            strokeLinecap="round"
            opacity="0.36"
            fill="none"
          />
        </g>
      );
    }

    // Highrise Asymmetric Centerline Offset: back hair shifts slightly LEFT (-7) and UP (-3) in 3/4 view
    const shiftX = isThreeQuarter ? -7 : 0;
    const shiftY = isThreeQuarter ? -3 : 0;
    // Right-side foreshortening factor for receding symmetrical elements on 3/4 view
    const rightScaleX = isThreeQuarter ? 0.82 : 1;
    const rightScaleY = isThreeQuarter ? 0.94 : 1;

    return (
      <g
        transform={`translate(${shiftX}, ${shiftY})`}
        stroke={hairDeep}
        strokeWidth="1.35"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {(() => {
          switch (s) {
            case 0: // Layered Lob (clean tapered shoulder-length lob with soft inward curve)
              return (
                <g>
                  <path
                    d="M 96 142 C 90 198 96 248 118 274 C 138 282 222 282 242 274 C 264 248 270 198 264 142 C 254 58 106 58 96 142 Z"
                    fill={hairFillId}
                  />
                  {/* Soft left mid-shadow */}
                  <path
                    d="M 96 164 C 92 212 99 252 120 274 L 142 277 C 122 252 113 214 114 162 Z"
                    fill={hairCel}
                    opacity="0.46"
                    stroke="none"
                  />
                  {/* Right-side deepest shadow */}
                  <path
                    d="M 226 116 C 242 162 244 222 228 276 L 242 274 C 264 248 270 198 264 142 C 258 108 246 86 228 74 C 234 92 232 106 226 116 Z"
                    fill={hairDeep}
                    opacity="0.42"
                    stroke="none"
                  />
                  {/* Delicate tapered end movement */}
                  <path
                    d="M 108 248 C 114 264 124 274 138 278"
                    stroke={hairDeep}
                    strokeWidth="1.2"
                    opacity="0.45"
                    fill="none"
                  />
                  <path
                    d="M 252 248 C 246 264 236 274 222 278"
                    stroke={hairDeep}
                    strokeWidth="1.2"
                    opacity="0.45"
                    fill="none"
                  />
                </g>
              );
            case 1: // Double Space Buns (Right bun foreshortened on 3/4 view!)
              return (
                <g>
                  {/* Forward Left Bun (larger, lit from top-left) */}
                  <g>
                    <circle cx="104" cy="72" r="35" fill={hairFillId} />
                    <path d="M 78 78 A 33 33 0 0 0 132 95 A 35 35 0 0 1 78 78 Z" fill={hairCel} opacity="0.54" stroke="none" />
                    <path d="M 88 55 Q 105 44 121 54" stroke={hairLit} strokeWidth="4.2" strokeLinecap="round" opacity="0.72" fill="none" />
                  </g>
                  {/* Receding Right Bun (foreshortened narrower & darker in 3/4 view!) */}
                  <g transform={`translate(254, 74) scale(${rightScaleX}, ${rightScaleY}) translate(-254, -74)`}>
                    <circle cx="254" cy="74" r="33" fill={hairFillId} />
                    <path d="M 232 94 A 32 32 0 0 0 282 64 A 33 33 0 0 1 232 94 Z" fill={hairDeep} opacity="0.52" stroke="none" />
                    <path d="M 238 56 Q 250 48 264 56" stroke={hairLit} strokeWidth="3.2" strokeLinecap="round" opacity="0.44" fill="none" />
                  </g>
                  <path
                    d="M 104 146 C 102 204 112 240 132 254 L 228 254 C 248 240 258 204 256 146 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 218 150 L 256 146 C 258 204 248 240 228 254 L 210 254 C 226 232 230 194 218 150 Z"
                    fill={hairDeep}
                    opacity="0.4"
                    stroke="none"
                  />
                </g>
              );
            case 2: // Berry-Blonde Split Bob (chin-length shaggy Y2K bob with flipped ends & butterfly clips!)
              return (
                <g>
                  <path
                    d="M 94 142 C 78 196 86 244 102 274 L 118 264 L 136 276 L 180 264 L 180 60 C 128 56 102 86 94 142 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 266 142 C 282 196 274 244 258 274 L 242 264 L 224 276 L 180 264 L 180 60 C 232 56 258 86 266 142 Z"
                    fill={accentCol}
                  />
                  <path
                    d="M 232 126 C 250 176 248 228 236 270 L 258 274 C 274 244 282 196 266 142 C 260 104 248 82 232 70 Z"
                    fill={hairDeep}
                    opacity="0.28"
                    stroke="none"
                  />
                </g>
              );
            case 3: // Sleek Ribbon Ponytail (voluminous high wavy ponytail + crimson satin ribbon bow!)
              return (
                <g>
                  {/* Sweeping high wavy ponytail cascading down the back/side */}
                  <path
                    d="M 148 76 C 98 92 70 184 82 292 C 88 338 108 378 138 394 C 154 374 156 322 154 256 C 154 188 164 126 180 86 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 94 196 C 84 260 90 326 112 374 C 128 362 134 320 132 268 C 114 254 102 224 94 196 Z"
                    fill={hairCel}
                    opacity="0.48"
                    stroke="none"
                  />
                  {/* High glossy satin ribbon bow + flowing ribbon tails */}
                  <path d="M 150 66 C 122 42 118 82 162 82 Z" fill={accentCol} />
                  <path d="M 206 66 C 234 42 238 82 194 82 Z" fill={accentCol} />
                  <path d="M 164 82 C 148 136 138 192 142 246 L 154 234 C 156 184 162 134 174 84 Z" fill={accentCol} />
                  <circle cx="178" cy="74" r="8" fill={accentCol} />
                  {/* Clean swept-up nape */}
                  <path
                    d="M 106 142 C 106 190 116 226 138 240 L 222 240 C 244 226 254 190 254 142 C 246 62 114 62 106 142 Z"
                    fill={hairFillId}
                  />
                </g>
              );
            case 4: // Long Mermaid Waves (waist-length glossy S-waves)
              return (
                <g>
                  <path
                    d="M 92 132 C 66 218 84 292 72 378 C 68 410 88 434 122 438 C 156 444 204 444 238 438 C 272 434 292 410 288 378 C 276 292 294 218 268 132 C 252 52 108 52 92 132 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 234 122 C 258 210 258 326 238 436 L 268 430 C 288 412 294 374 286 326 C 276 256 294 204 268 132 C 260 96 246 76 228 66 Z"
                    fill={hairDeep}
                    opacity="0.44"
                    stroke="none"
                  />
                  <path
                    d="M 104 232 C 122 264 98 314 116 368 M 256 232 C 238 264 262 314 244 368"
                    stroke={hairLit}
                    strokeWidth="4.6"
                    strokeLinecap="round"
                    opacity="0.46"
                    fill="none"
                  />
                </g>
              );
            case 5: // Boho Twin Braids (woven twin braids with gold cuffs)
              return (
                <g>
                  <g>
                    <path
                      d="M 102 136 C 80 218 86 318 104 402 C 124 410 140 394 138 346 C 136 276 132 204 132 150 Z"
                      fill={hairFillId}
                    />
                    <path
                      d="M 110 220 L 130 236 M 106 262 L 128 278 M 104 304 L 126 320"
                      stroke={accentCol}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                  </g>
                  <g transform={`translate(248, 150) scale(${rightScaleX}, 1) translate(-248, -150)`}>
                    <path
                      d="M 258 136 C 280 218 274 318 256 402 C 236 410 220 394 222 346 C 224 276 228 204 228 150 Z"
                      fill={hairFillId}
                    />
                    <path
                      d="M 250 220 L 230 236 M 254 262 L 232 278 M 256 304 L 234 320"
                      stroke={accentCol}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                  </g>
                </g>
              );
            case 6: // Hime Straight Cut
              return (
                <g>
                  <path
                    d="M 98 134 L 92 382 L 268 382 L 262 134 C 248 56 112 56 98 134 Z"
                    fill={hairFillId}
                  />
                  <path d="M 96 184 L 92 382 L 116 382 L 114 184 Z" fill={hairCel} opacity="0.42" stroke="none" />
                  <path d="M 232 126 L 236 382 L 268 382 L 262 134 C 256 100 244 80 228 70 Z" fill={hairDeep} opacity="0.44" stroke="none" />
                </g>
              );
            case 7: // Holo Prism Waves
              return (
                <g>
                  <path
                    d="M 92 132 C 66 220 76 322 84 426 C 126 446 234 446 276 426 C 284 322 294 220 268 132 C 252 52 108 52 92 132 Z"
                    fill={`url(#${uid}_holoHair)`}
                  />
                  <path
                    d="M 236 122 C 256 212 254 318 244 432 L 276 426 C 284 322 294 220 268 132 C 260 96 248 76 230 66 Z"
                    fill={hairDeep}
                    opacity="0.28"
                    stroke="none"
                  />
                </g>
              );
            case 8: // Butterfly Wolf Cut (layered feathered wolf shag with flipped tips)
              return (
                <g>
                  <path
                    d="M 94 136 C 76 186 80 238 96 286 L 116 268 L 122 308 L 150 286 L 180 298 L 210 286 L 238 308 L 244 268 L 264 286 C 280 238 284 186 266 136 C 250 56 110 56 94 136 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 224 128 C 244 176 244 236 232 298 L 238 308 L 244 268 L 264 286 C 280 238 284 186 266 136 C 256 102 242 82 224 72 Z"
                    fill={hairDeep}
                    opacity="0.44"
                    stroke="none"
                  />
                </g>
              );
            case 9: // French Claw-Clip Updo (Parisian twisted updo with tortoiseshell claw clip)
              return (
                <g>
                  <path
                    d="M 102 128 C 88 76 136 44 180 46 C 224 44 272 76 258 128 C 264 190 252 234 230 248 L 130 248 C 108 234 96 190 102 128 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 224 94 C 244 138 244 202 222 248 L 230 248 C 252 234 264 190 258 128 C 264 98 246 68 220 56 Z"
                    fill={hairDeep}
                    opacity="0.44"
                    stroke="none"
                  />
                  <path
                    d="M 158 50 C 138 28 134 58 174 66 C 146 72 152 90 176 72 L 184 72 C 208 90 214 72 186 66 C 226 58 222 28 202 50 Z"
                    fill={accentCol}
                  />
                </g>
              );
            case 10: // Coquette Ribbon Half-Up (soft cascading curls with satin ballet bows)
              return (
                <g>
                  <path
                    d="M 94 134 C 72 216 80 314 96 402 C 134 420 226 420 264 402 C 280 314 288 216 266 134 C 250 56 110 56 94 134 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 232 124 C 252 206 250 310 236 408 L 264 402 C 280 314 288 216 266 134 C 258 98 246 78 228 68 Z"
                    fill={hairDeep}
                    opacity="0.44"
                    stroke="none"
                  />
                  <path d="M 148 72 C 120 48 122 88 162 88 Z" fill={accentCol} />
                  <path d="M 212 72 C 240 48 238 88 198 88 Z" fill={accentCol} />
                  <circle cx="180" cy="80" r="8" fill={accentCol} />
                </g>
              );
            case 11: // Woodland Fairy Waves (enchanted cottagecore waves with mossy shimmer)
              return (
                <g>
                  <path
                    d="M 88 134 C 62 218 76 318 96 394 C 138 412 222 412 264 394 C 284 318 298 218 272 134 C 254 54 106 54 88 134 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 236 120 C 260 206 258 312 238 398 L 264 394 C 284 318 298 218 272 134 C 262 96 248 76 230 66 Z"
                    fill={hairDeep}
                    opacity="0.45"
                    stroke="none"
                  />
                  <path
                    d="M 102 240 C 116 276 96 324 114 374 M 258 240 C 244 276 264 324 246 374"
                    stroke={accentCol}
                    strokeWidth="3.8"
                    strokeLinecap="round"
                    opacity="0.55"
                    fill="none"
                  />
                </g>
              );
            case 12: // Goddess Box Braids (waist-length sleek braids with gold cuffs)
              return (
                <g>
                  <path
                    d="M 94 134 C 78 228 84 338 92 432 L 116 426 L 128 436 L 154 428 L 180 438 L 206 428 L 232 436 L 244 426 L 268 432 C 276 338 282 228 266 134 C 250 54 110 54 94 134 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 114 166 L 106 422 M 136 168 L 130 430 M 158 170 L 156 426 M 202 170 L 204 426 M 224 168 L 230 430 M 246 166 L 254 422"
                    stroke={hairDeep}
                    strokeWidth="2.4"
                    opacity="0.6"
                  />
                  <path
                    d="M 106 270 L 114 270 M 130 330 L 138 330 M 244 270 L 252 270 M 224 330 L 232 330"
                    stroke={accentCol}
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                </g>
              );
            case 13: // Y2K Spiky Messy Buns (twin spiky Y2K buns with hot-pink face-framing money-piece)
              return (
                <g>
                  <g>
                    <circle cx="104" cy="74" r="32" fill={hairFillId} />
                    <path d="M 78 52 L 94 64 M 106 34 L 108 54 M 128 44 L 118 60" stroke={hairPrimary} strokeWidth="4.5" strokeLinecap="round" />
                  </g>
                  <g transform={`translate(254, 76) scale(${rightScaleX}, ${rightScaleY}) translate(-254, -76)`}>
                    <circle cx="254" cy="76" r="30" fill={hairFillId} />
                    <path d="M 280 54 L 264 66 M 252 36 L 250 56 M 230 46 L 240 62" stroke={hairPrimary} strokeWidth="4.5" strokeLinecap="round" />
                  </g>
                  <path
                    d="M 104 146 C 102 204 112 240 132 254 L 228 254 C 248 240 258 204 256 146 Z"
                    fill={hairFillId}
                  />
                </g>
              );
            case 14: // Velvet Victorian Ringlets (dramatic sculpted spiral ringlets)
              return (
                <g>
                  <path
                    d="M 92 136 C 68 184 94 236 74 288 C 60 328 84 374 112 394 C 144 406 216 406 248 394 C 276 374 300 328 286 288 C 266 236 292 184 268 136 C 250 56 110 56 92 136 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 104 234 C 122 252 94 294 116 322 C 128 338 102 368 122 388 M 256 234 C 238 252 266 294 244 322 C 232 338 258 368 238 388"
                    stroke={hairLit}
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    opacity="0.52"
                    fill="none"
                  />
                </g>
              );
            case 15: // Honeysuckle Floor-Length Silk
              return (
                <g>
                  <path
                    d="M 96 132 C 74 236 86 388 74 556 C 122 576 238 576 286 556 C 274 388 286 236 264 132 C 248 52 112 52 96 132 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 234 126 C 254 246 252 396 254 562 L 286 556 C 274 388 286 236 264 132 C 258 96 244 74 228 66 Z"
                    fill={hairDeep}
                    opacity="0.44"
                    stroke="none"
                  />
                  <path
                    d="M 110 274 C 102 368 108 456 98 542"
                    stroke={hairLit}
                    strokeWidth="6"
                    strokeLinecap="round"
                    opacity="0.44"
                    fill="none"
                  />
                </g>
              );
            case 16: // China Blue Ribbon Twin Braids
              return (
                <g>
                  <path
                    d="M 102 132 C 80 218 86 322 104 416 C 122 422 138 404 136 352 C 134 282 130 206 130 148 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 108 214 L 130 230 M 104 260 L 128 276 M 102 308 L 126 324 M 102 356 L 124 372"
                    stroke={accentCol}
                    strokeWidth="3.6"
                    strokeLinecap="round"
                  />
                  <circle cx="114" cy="404" r="6" fill={accentCol} />
                  <g transform={`translate(248, 148) scale(${rightScaleX}, 1) translate(-248, -148)`}>
                    <path
                      d="M 258 132 C 280 218 274 322 256 416 C 238 422 222 404 224 352 C 226 282 230 206 230 148 Z"
                      fill={hairFillId}
                    />
                    <path
                      d="M 252 214 L 230 230 M 256 260 L 232 276 M 258 308 L 234 324 M 258 356 L 236 372"
                      stroke={accentCol}
                      strokeWidth="3.6"
                      strokeLinecap="round"
                    />
                    <circle cx="246" cy="404" r="6" fill={accentCol} />
                  </g>
                </g>
              );
            case 17: // Frost & Velvet Glacier Hollywood Waves
              return (
                <g>
                  <path
                    d="M 92 134 C 62 192 84 252 68 318 C 58 360 76 412 108 424 C 148 434 212 434 252 424 C 284 412 302 360 292 318 C 276 252 298 192 268 134 C 250 52 110 52 92 134 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 234 126 C 258 206 258 326 236 426 L 252 424 C 284 412 302 360 292 318 C 276 252 298 192 268 134 C 260 96 244 74 226 66 Z"
                    fill={hairDeep}
                    opacity="0.4"
                    stroke="none"
                  />
                  <path
                    d="M 96 242 C 118 262 102 312 120 356 M 264 242 C 242 262 258 312 240 356"
                    stroke={accentCol}
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    opacity="0.55"
                    fill="none"
                  />
                </g>
              );
            case 18: // Sakura Blossom Braided Loops
              return (
                <g>
                  <circle cx="96" cy="88" r="32" fill="none" stroke={hairPrimary} strokeWidth="14" />
                  <circle cx="96" cy="88" r="32" fill="none" stroke={hairDeep} strokeWidth="1.5" />
                  <g transform={`translate(262, 88) scale(${rightScaleX}, ${rightScaleY}) translate(-262, -88)`}>
                    <circle cx="262" cy="88" r="32" fill="none" stroke={hairPrimary} strokeWidth="14" />
                    <circle cx="262" cy="88" r="32" fill="none" stroke={hairDeep} strokeWidth="1.5" />
                  </g>
                  <path
                    d="M 96 144 C 78 218 88 296 114 338 L 246 338 C 272 296 282 218 264 144 Z"
                    fill={hairFillId}
                  />
                  <circle cx="96" cy="118" r="7" fill={accentCol} />
                  <circle cx="262" cy="118" r="7" fill={accentCol} />
                </g>
              );
            case 19: // Celestial Starlight Floor Cascade
              return (
                <g>
                  <path
                    d="M 92 130 C 66 238 80 392 64 562 C 118 584 242 584 296 562 C 280 392 294 238 268 130 C 250 50 110 50 92 130 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 234 126 C 258 248 256 398 258 568 L 296 562 C 280 392 294 238 268 130 C 260 94 246 72 228 64 Z"
                    fill={hairDeep}
                    opacity="0.45"
                    stroke="none"
                  />
                  <path
                    d="M 108 264 C 96 364 104 456 92 544 M 248 264 C 260 364 252 456 264 544"
                    stroke={accentCol}
                    strokeWidth="4.6"
                    strokeLinecap="round"
                    opacity="0.65"
                    fill="none"
                  />
                  <circle cx="104" cy="340" r="4" fill="#FFFFFF" stroke="none" opacity="0.85" />
                  <circle cx="256" cy="390" r="3.5" fill="#FFFFFF" stroke="none" opacity="0.85" />
                  <circle cx="118" cy="482" r="4.5" fill="#FDE68A" stroke="none" opacity="0.9" />
                </g>
              );
            case 20: // Layered Crop (clean tapered nape & balanced volume)
            case 21: // Soft Curtain (natural airy nape)
            case 25: // Runway Undercut Quiff
              return (
                <g>
                  <path
                    d={
                      s === 21
                        ? 'M 100 144 C 98 186 108 218 128 234 C 154 242 206 242 232 234 C 252 218 262 186 260 144 C 252 60 108 60 100 144 Z'
                        : 'M 106 144 C 104 182 114 212 134 228 C 158 234 202 234 226 228 C 246 212 256 182 254 144 C 246 62 114 62 106 144 Z'
                    }
                    fill={hairFillId}
                  />
                  <path
                    d="M 222 114 C 238 148 240 190 222 232 L 230 232 C 248 216 258 184 256 144 C 252 112 240 88 222 76 Z"
                    fill={hairDeep}
                    opacity="0.4"
                    stroke="none"
                  />
                </g>
              );
            case 22: // Clean Buzz (smooth sculpted cranium contour)
              return (
                <g>
                  <path
                    d="M 111 148 C 111 72 249 72 249 148 C 249 180 238 206 222 220 C 198 226 162 226 138 220 C 122 206 111 180 111 148 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 124 194 Q 180 212 236 194 L 222 220 C 198 226 162 226 138 220 Z"
                    fill={hairCel}
                    opacity="0.48"
                    stroke="none"
                  />
                </g>
              );
            case 23: // Curly Taper (organic sculpted curl halo + clean tapered nape)
              return (
                <g>
                  <path
                    d="M 98 136 C 90 114 98 86 116 74 C 128 56 154 48 178 52 C 204 46 234 58 246 78 C 264 92 268 124 256 146 C 254 180 242 208 224 224 C 198 230 162 230 136 224 C 118 208 106 180 104 146 C 100 143 99 140 98 136 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 220 98 C 240 132 242 180 222 224 L 226 224 C 244 208 254 180 256 146 C 266 124 264 94 246 78 C 238 88 230 94 220 98 Z"
                    fill={hairDeep}
                    opacity="0.38"
                    stroke="none"
                  />
                </g>
              );
            case 24: // Feathered Shag (curved layered mid-length shag with soft feathered ends)
              return (
                <g>
                  <path
                    d="M 96 142 C 88 186 92 224 106 254 C 118 260 128 252 138 262 C 154 266 168 258 180 264 C 192 258 206 266 222 262 C 232 252 242 260 254 254 C 268 224 272 186 264 142 C 252 58 108 58 96 142 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 96 172 C 90 208 94 234 106 254 C 116 256 122 250 128 242 C 114 222 108 198 110 168 Z"
                    fill={hairCel}
                    opacity="0.44"
                    stroke="none"
                  />
                  <path
                    d="M 226 122 C 244 166 246 214 234 256 L 254 254 C 268 224 272 186 264 142 C 258 104 244 82 226 72 Z"
                    fill={hairDeep}
                    opacity="0.42"
                    stroke="none"
                  />
                </g>
              );
            case 26: // Short Twist Locs (sculpted short dread/twist clusters)
              return (
                <g>
                  <path
                    d="M 98 136 C 92 178 96 218 112 246 L 128 240 L 140 250 L 160 242 L 180 248 L 200 242 L 220 250 L 232 240 L 248 246 C 264 218 268 178 262 136 C 252 58 108 58 98 136 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 116 148 L 116 238 M 138 148 L 138 246 M 160 150 L 160 240 M 180 150 L 180 246 M 200 150 L 200 240 M 222 148 L 222 246 M 244 148 L 244 238"
                    stroke={hairDeep}
                    strokeWidth="2.1"
                    opacity="0.52"
                    strokeLinecap="round"
                  />
                </g>
              );
            case 27: // Spiky Street Crop (energetic star-spiked anime silhouette)
              return (
                <g>
                  <path
                    d="M 96 146 L 80 124 L 102 106 L 94 78 L 126 72 L 142 46 L 170 60 L 192 42 L 214 64 L 246 58 L 248 88 L 274 96 L 258 124 L 272 150 L 252 174 C 248 206 238 228 222 240 L 138 240 C 122 228 112 206 108 174 Z"
                    fill={hairFillId}
                  />
                  <path
                    d="M 224 106 C 244 146 244 198 222 240 L 236 228 L 252 174 L 272 150 L 258 124 L 274 96 L 248 88 Z"
                    fill={hairDeep}
                    opacity="0.42"
                    stroke="none"
                  />
                </g>
              );
            default:
              return (
                <path
                  d="M 96 142 C 88 212 96 266 126 278 L 234 278 C 264 266 272 212 264 142 C 254 54 106 54 96 142 Z"
                  fill={hairFillId}
                />
              );
          }
        })()}
        {/* Crisp Highrise flat occlusion behind neck & lower jaw (ONLY on front/3/4 views for medium/long cuts) */}
        {!isBack && s < 20 && (
          <path
            d="M 122 222 Q 180 248 238 222 L 230 264 Q 180 280 130 264 Z"
            fill={hairDeep}
            opacity="0.52"
            stroke="none"
          />
        )}
      </g>
    );
  };

  // =========================================================================
  // HIGHRISE SPLIT-ASSET `hair_front` LAYER (Top Hair Depth above face & upper garments)
  // - Spherical top-left lighting: brightest over forehead & left temple bangs,
  //   mid-shadow bottom-left turn, deepest shadow right-side back
  // - Asymmetric centerline offset: shifts slightly RIGHT (+4.5) and DOWN (+2) in 3/4 view
  // - Planar cel blocks + lost-and-found seams + stray outer wisps
  // =========================================================================
  const renderFrontHair = () => {
    const s = wig.styleIndex;
    const isMoneyPiece = hairTech === 'moneyPiece' || s === 13;
    const moneyColor =
      hairTech === 'moneyPiece' ? hairHighlight : wig.secondaryColor ?? hairHighlight;

    // BACK VIEW (180°): Glossy top-left crown highlight & parting overlay (sits cleanly over long hair cascade without cutting across it!)
    if (isBack) {
      return (
        <g pointerEvents="none">
          {/* Spherical Zone 1: Top-left glossy angel-ring highlight */}
          <path
            d="M 122 108 C 146 84 188 84 212 102 C 188 94 148 96 122 108 Z"
            fill={hairLit}
            opacity="0.68"
          />
          <path
            d="M 134 98 C 154 86 178 86 196 94"
            stroke="#FFFDF9"
            strokeWidth="2.8"
            strokeLinecap="round"
            opacity="0.54"
            fill="none"
          />
          {/* Subtle back center parting shifted slightly left-and-up per Highrise geometry */}
          {s !== 8 && s !== 10 && s !== 12 && (
            <path
              d="M 176 66 L 176 118"
              stroke={hairDeep}
              strokeWidth="2.0"
              opacity="0.4"
              strokeLinecap="round"
            />
          )}
        </g>
      );
    }

    // SIDE PROFILE (90° RIGHT): Smooth rounded cranium wrapping cleanly behind ear & nape (zero exposed back skull!)
    if (isSide) {
      if (s === 22) {
        // Clean Buzz Fade side profile (tight sculpted fade)
        return (
          <g>
            <path
              d="M 108 152 C 108 72 206 58 234 114 C 236 122 232 130 222 128 C 202 122 182 128 172 152 C 166 168 164 176 156 178 C 148 180 144 196 152 210 C 134 206 112 188 108 152 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            <path
              d="M 142 88 C 170 72 204 76 224 98 C 202 86 168 84 142 88 Z"
              fill={hairLit}
              opacity="0.55"
            />
          </g>
        );
      }
      if (s >= 20) {
        // Crisp short boy/unisex side profile (clean around ear, no long dangling sideburn lock)
        return (
          <g>
            <path
              d="M 194 114 C 216 126 232 142 234 156 C 222 148 206 140 190 138 Z"
              fill={skinCel}
              opacity="0.42"
            />
            <path
              d={
                s === 25
                  ? 'M 106 154 C 104 66 196 42 246 92 C 254 106 244 128 226 128 C 206 124 188 134 178 164 C 170 176 164 178 154 178 C 146 182 144 198 154 214 C 130 210 108 188 106 154 Z'
                  : s === 23
                    ? 'M 102 148 C 94 116 106 78 138 62 C 168 46 218 54 242 96 C 252 116 246 140 232 146 C 222 128 204 120 186 128 C 174 142 170 166 166 182 C 156 178 144 186 148 206 C 150 212 156 216 156 226 C 128 220 106 190 102 148 Z'
                    : 'M 104 154 C 102 64 208 50 242 110 C 248 128 244 146 234 154 C 228 132 212 118 192 120 C 180 132 174 154 170 180 C 162 176 150 180 147 192 C 144 202 150 214 160 216 C 162 222 162 228 158 232 C 128 226 106 196 104 154 Z'
              }
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M 106 154 C 106 108 126 76 158 64 C 134 86 124 128 128 184 C 132 204 140 216 152 226 C 124 218 108 192 106 154 Z"
              fill={hairCel}
              opacity="0.46"
            />
            {/* Short choppy bangs forward */}
            <path
              d={
                s === 25
                  ? 'M 196 68 C 224 64 248 80 250 102 C 236 90 216 84 196 86 Z'
                  : 'M 212 104 C 234 118 244 138 240 156 C 232 140 222 128 206 118 Z'
              }
              fill={isMoneyPiece ? moneyColor : hairFillId}
              stroke={hairDeep}
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <path
              d="M 146 90 C 174 72 210 76 230 100 C 208 87 172 84 146 90 Z"
              fill={hairLit}
              opacity="0.7"
            />
          </g>
        );
      }

      return (
        <g>
          {/* Crisp flat Highrise bang shadow cast onto forehead */}
          <path
            d="M 194 114 C 216 126 234 146 236 164 C 222 152 206 144 190 142 Z"
            fill={skinCel}
            opacity="0.48"
          />
          {/* Full Side-Profile Cranium Cap: wraps smoothly around back of skull & tucks cleanly behind ear to nape! */}
          <path
            d="M 104 156 C 102 64 208 52 240 114 C 246 132 243 150 234 158 C 228 132 214 118 194 118 C 180 132 174 156 170 184 C 165 178 152 178 147 188 C 142 198 146 212 158 214 C 164 214 166 218 164 238 C 132 232 106 202 104 156 Z"
            fill={hairFillId}
            stroke={hairDeep}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Rear cranium shadow turning away from front top-left light */}
          <path
            d="M 105 156 C 105 108 126 76 158 64 C 132 86 122 132 128 192 C 132 212 142 224 156 234 C 126 226 106 198 105 156 Z"
            fill={hairCel}
            opacity="0.5"
          />
          {/* Soft sideburn / face-framing lock in front of ear */}
          <path
            d="M 192 118 C 184 158 184 202 198 236 C 178 220 168 182 172 134 Z"
            fill={isMoneyPiece ? moneyColor : hairFillId}
            stroke={hairDeep}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Sweeping wispy front fringe over brow */}
          <path
            d="M 216 104 C 234 122 242 142 240 160 C 232 144 224 128 208 116 Z"
            fill={isMoneyPiece ? moneyColor : hairFillId}
            stroke={hairDeep}
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          {/* Crisp Graphic Hair Specular Ribbon along rounded top crown */}
          <path
            d="M 146 92 C 174 74 210 78 230 102 C 208 89 172 86 146 92 Z"
            fill={hairLit}
            opacity="0.72"
          />
          <path
            d="M 164 84 C 184 78 204 82 218 94"
            stroke="#FFFDF9"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.58"
            fill="none"
          />
        </g>
      );
    }

    // FRONT (0°) AND 3/4 HIGHRISE (~30°): Front details shift slightly RIGHT (+4.5) and DOWN (+2)
    const shiftX = isThreeQuarter ? 4.5 : 0;
    const shiftY = isThreeQuarter ? 2 : 0;

    return (
      <g transform={`translate(${shiftX}, ${shiftY})`}>
        {/* Crisp Highrise flat cel shadow cast by bangs across forehead */}
        <path
          d="M 122 138 Q 180 154 238 138 L 232 152 Q 180 166 128 152 Z"
          fill={skinCel}
          opacity="0.48"
        />

        {s === 2 ? (
          <>
            <path
              d="M 104 166 C 102 62 146 54 180 58 L 180 132 C 154 136 126 154 114 192 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            <path
              d="M 256 166 C 258 62 214 54 180 58 L 180 132 C 206 136 234 154 246 192 Z"
              fill={hairTech === 'solid' ? wig.secondaryColor ?? hairHighlight : hairHighlight}
              stroke={hairDeep}
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            {/* Spherical right-side shadow block */}
            <path
              d="M 218 62 C 242 78 256 112 256 166 L 246 192 C 244 156 236 124 224 96 C 222 82 220 70 218 62 Z"
              fill={hairDeep}
              opacity="0.28"
            />
          </>
        ) : s === 6 ? (
          <>
            <path
              d="M 104 158 C 102 58 258 58 256 158 L 244 144 L 244 138 L 116 138 L 116 144 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            {/* Right-side spherical shadow on hime cap */}
            <path
              d="M 216 62 C 242 78 256 112 256 158 L 244 144 L 244 138 L 230 138 C 232 108 228 82 216 62 Z"
              fill={hairDeep}
              opacity="0.4"
            />
            <path d="M 104 136 L 126 136 L 126 238 L 106 238 Z" fill={hairFillId} stroke={hairDeep} strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M 234 136 L 256 136 L 254 238 L 234 238 Z" fill={hairFillId} stroke={hairDeep} strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M 244 136 L 256 136 L 254 238 L 244 238 Z" fill={hairDeep} opacity="0.38" />
          </>
        ) : s === 20 ? (
          /* Layered Crop: modern curved feathered fringe, natural rounded crown & clean tapered temples */
          <>
            <path
              d="M 105 162 C 102 64 258 64 255 162 C 248 144 239 132 226 128 C 216 142 204 144 196 128 C 186 145 170 146 160 128 C 148 144 136 142 128 128 C 118 134 111 146 105 162 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            {/* Soft curved overlapping fringe strands (organic sweep, zero harsh zigzags) */}
            <path
              d="M 146 102 C 138 120 132 134 122 146 C 134 138 146 128 156 112 Z"
              fill={isMoneyPiece ? moneyColor : hairFillId}
              stroke={hairDeep}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <path
              d="M 176 98 C 170 118 164 134 156 148 C 170 138 180 126 186 106 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <path
              d="M 206 102 C 214 120 220 134 230 146 C 218 138 208 128 198 112 Z"
              fill={isMoneyPiece ? moneyColor : hairFillId}
              stroke={hairDeep}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            {/* Top-left lit tonal plane & right-side depth shadow */}
            <path
              d="M 118 124 C 126 84 156 66 196 68 C 174 82 164 102 162 118 C 142 116 128 119 118 124 Z"
              fill={hairLit}
              opacity="0.4"
            />
            <path
              d="M 214 68 C 242 82 256 116 255 162 C 247 142 237 130 223 125 C 232 108 230 84 214 68 Z"
              fill={hairDeep}
              opacity="0.4"
            />
            {/* Smooth curved temple tapers hugging cleanly above ears */}
            <path
              d="M 105 152 C 106 168 110 179 115 184 C 117 174 118 164 118 154 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <path
              d="M 255 152 C 254 168 250 179 245 184 C 243 174 242 164 242 154 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
          </>
        ) : s === 21 ? (
          /* Soft Curtain: airy center-parted layered unisex curtain cut with smooth S-curve framing */
          <>
            <path
              d="M 101 174 C 97 62 263 62 259 174 C 248 154 236 134 220 120 C 206 110 190 108 180 118 C 170 108 154 110 140 120 C 124 134 112 154 101 174 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            {/* Lit left-crown volume plane */}
            <path
              d="M 116 130 C 122 86 150 66 184 68 C 168 84 156 104 148 122 C 134 122 124 125 116 130 Z"
              fill={hairLit}
              opacity="0.44"
            />
            {/* Sculpted natural part crease */}
            <path
              d="M 180 74 C 179 90 179 104 180 118"
              stroke={hairDeep}
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.52"
              fill="none"
            />
            {/* Layered S-curved left curtain lock + soft inner wisp */}
            <path
              d="M 178 100 C 150 108 124 138 108 184 C 118 190 126 184 134 172 C 148 154 164 140 176 122 C 179 114 180 106 178 100 Z"
              fill={isMoneyPiece ? moneyColor : hairFillId}
              stroke={hairDeep}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M 164 112 C 146 128 134 146 124 166"
              stroke={hairDeep}
              strokeWidth="1.05"
              strokeLinecap="round"
              opacity="0.42"
              fill="none"
            />
            {/* Layered S-curved right curtain lock + soft inner wisp */}
            <path
              d="M 182 100 C 210 108 236 138 252 184 C 242 190 234 184 226 172 C 212 154 196 140 184 122 C 181 114 180 106 182 100 Z"
              fill={isMoneyPiece ? moneyColor : hairFillId}
              stroke={hairDeep}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M 196 112 C 214 128 226 146 236 166"
              stroke={hairDeep}
              strokeWidth="1.05"
              strokeLinecap="round"
              opacity="0.42"
              fill="none"
            />
            {/* Soft ear-skimming side pieces */}
            <path
              d="M 103 162 C 100 184 104 204 113 216 C 114 200 115 184 118 168 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path
              d="M 257 162 C 260 184 256 204 247 216 C 246 200 245 184 242 168 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path
              d="M 216 66 C 244 82 259 118 259 174 C 249 152 238 134 222 122 C 232 106 232 82 216 66 Z"
              fill={hairDeep}
              opacity="0.38"
            />
          </>
        ) : s === 22 ? (
          /* Clean Buzz: crisp natural close-cropped buzz with smooth hairline & soft tapered temples */
          <>
            <path
              d="M 110 158 C 110 70 250 70 250 158 C 245 140 236 126 218 120 C 198 113 162 113 142 120 C 124 126 115 140 110 158 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            {/* Soft top-left crown contour */}
            <path
              d="M 126 114 C 136 86 160 76 192 78 C 172 86 156 98 146 114 Z"
              fill={hairLit}
              opacity="0.32"
            />
            <path
              d="M 212 74 C 238 88 250 120 250 158 C 244 138 234 124 218 118 C 228 104 226 86 212 74 Z"
              fill={hairDeep}
              opacity="0.38"
            />
            {/* Subtle rounded temple taper (no sharp triangles) */}
            <path
              d="M 110 154 C 111 164 113 172 117 175 C 119 168 120 160 120 152 Z"
              fill={hairCel}
              opacity="0.52"
            />
            <path
              d="M 250 154 C 249 164 247 172 243 175 C 241 168 240 160 240 152 Z"
              fill={hairCel}
              opacity="0.52"
            />
          </>
        ) : s === 23 ? (
          /* Curly Taper: organic sculpted curl clusters on top with clean tapered temples */
          <>
            <path
              d="M 102 158 C 94 136 98 106 112 90 C 120 68 144 54 170 56 C 190 46 220 52 238 72 C 258 84 266 114 256 144 L 252 162 C 246 146 238 134 226 134 C 216 146 202 148 190 138 C 178 150 158 148 148 136 C 134 146 118 142 108 158 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            {/* Soft overlapping foreground curl puffs */}
            <path
              d="M 118 122 C 124 106 142 104 150 118 C 156 104 176 100 186 116 C 194 102 214 104 220 118 C 228 108 242 112 244 126"
              fill="none"
              stroke={hairDeep}
              strokeWidth="1.3"
              strokeLinecap="round"
              opacity="0.62"
            />
            <path
              d="M 134 94 C 142 82 158 82 166 92 M 182 88 C 192 76 210 78 218 90 M 148 130 C 156 122 168 122 174 132 M 196 128 C 204 120 216 122 222 132"
              fill="none"
              stroke={hairLit}
              strokeWidth="2.0"
              strokeLinecap="round"
              opacity="0.46"
            />
            <path
              d="M 218 62 C 248 76 262 110 256 144 L 252 162 C 244 142 236 130 222 124 C 236 104 236 78 218 62 Z"
              fill={hairDeep}
              opacity="0.38"
            />
          </>
        ) : s === 24 ? (
          /* Feathered Shag: effortless layered mid-short cut with curved sweeping fringe & soft jaw framing */
          <>
            <path
              d="M 99 176 C 96 60 264 60 261 176 C 252 154 240 138 224 130 C 212 146 198 146 188 128 C 176 148 160 148 150 128 C 138 146 124 146 114 134 C 106 146 102 160 99 176 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            {/* Layered curved fringe pieces */}
            <path
              d="M 176 104 C 164 122 154 138 144 152 C 158 142 172 130 182 112 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <path
              d="M 186 104 C 198 122 208 138 218 152 C 204 142 192 130 182 112 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            {/* Soft feathered side locks framing cheeks & jaw */}
            <path
              d="M 102 156 C 95 188 100 218 114 234 C 113 212 114 186 120 160 Z"
              fill={isMoneyPiece ? moneyColor : hairFillId}
              stroke={hairDeep}
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <path
              d="M 258 156 C 265 188 260 218 246 234 C 247 212 246 186 240 160 Z"
              fill={isMoneyPiece ? moneyColor : hairFillId}
              stroke={hairDeep}
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <path
              d="M 216 64 C 246 80 262 118 261 176 C 252 154 240 138 224 128 C 234 108 234 82 216 64 Z"
              fill={hairDeep}
              opacity="0.4"
            />
          </>
        ) : s === 25 ? (
          /* Runway Undercut Quiff: swept-up high-fashion pompadour with clean tapered temples */
          <>
            <path
              d="M 110 160 C 106 116 112 76 144 58 C 176 40 224 44 248 74 C 260 94 256 130 250 160 C 244 134 232 114 206 108 C 178 102 146 108 126 126 C 118 136 114 148 110 160 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Swept-back wave crease */}
            <path
              d="M 134 94 C 166 74 208 74 236 96"
              fill="none"
              stroke={hairDeep}
              strokeWidth="1.45"
              strokeLinecap="round"
              opacity="0.72"
            />
            <path
              d="M 216 56 C 244 70 258 106 250 160 C 244 134 232 116 216 108 C 230 92 232 72 216 56 Z"
              fill={hairDeep}
              opacity="0.42"
            />
          </>
        ) : s === 26 ? (
          /* Short Twist Locs: sculpted short hanging locs over brow & temples */
          <>
            <path
              d="M 104 162 C 100 62 260 62 256 162 C 246 132 216 122 180 122 C 144 122 114 132 104 162 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Sculpted front twist-loc clusters */}
            {[
              'M 118 116 C 110 144 108 170 116 192 C 126 190 128 164 130 124 Z',
              'M 140 108 C 134 136 134 156 142 172 C 152 170 152 146 154 114 Z',
              'M 164 104 C 160 132 162 150 170 164 C 178 162 180 138 178 108 Z',
              'M 188 104 C 190 134 194 152 202 166 C 210 162 210 138 204 108 Z',
              'M 212 108 C 218 136 222 158 228 174 C 236 170 236 144 226 114 Z',
              'M 232 116 C 240 144 244 170 238 192 C 248 188 250 162 246 124 Z',
            ].map((d, i) => (
              <path
                key={i}
                d={d}
                fill={isMoneyPiece && (i === 0 || i === 5) ? moneyColor : hairFillId}
                stroke={hairDeep}
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
            ))}
          </>
        ) : s === 27 ? (
          /* Spiky Street Crop: dynamic star-spiked anime/Harajuku short boy cut */
          <>
            <path
              d="M 102 168 L 90 138 L 106 112 L 100 84 L 128 76 L 146 50 L 176 62 L 198 46 L 218 68 L 246 62 L 248 92 L 268 112 L 254 140 L 258 168 L 240 144 L 228 164 L 212 134 L 194 162 L 180 132 L 164 164 L 148 134 L 130 162 L 118 142 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M 218 68 L 246 62 L 248 92 L 268 112 L 254 140 L 258 168 L 240 144 C 238 116 234 92 218 68 Z"
              fill={hairDeep}
              opacity="0.4"
            />
          </>
        ) : (
          <>
            {/* Sculpted Highrise chibi hair cap */}
            <path
              d="M 104 168 C 100 54 260 54 256 168 C 244 132 218 118 182 126 C 152 118 118 132 104 168 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Spherical Zone 1: Lit tonal plane above forehead & left temple */}
            <path
              d="M 118 132 C 122 86 152 64 196 64 C 174 78 164 102 162 122 C 142 120 128 125 118 132 Z"
              fill={hairLit}
              opacity="0.46"
            />
            {/* Spherical Zone 2: Soft bottom-left turn mid-shadow */}
            <path
              d="M 104 168 C 103 136 108 114 118 96 C 114 122 114 142 118 152 C 112 157 107 162 104 168 Z"
              fill={hairCel}
              opacity="0.48"
            />
            {/* Spherical Zone 3: Right-side back darkest shadow (furthest from top-left light!) */}
            <path
              d="M 212 62 C 242 76 258 114 256 168 C 248 144 236 130 220 124 C 232 108 230 82 212 62 Z"
              fill={hairDeep}
              opacity="0.48"
            />
            {/* Cute Highrise sculpted bang locks (lost-and-found delicate edge lines, zero heavy outline clutter) */}
            <path
              d="M 176 110 C 162 134 148 148 130 156 C 144 138 154 126 160 112 Z"
              fill={hairFillId}
            />
            <path
              d="M 176 110 C 162 134 148 148 130 156"
              stroke={hairDeep}
              strokeWidth="1.15"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M 184 110 C 198 134 212 148 230 156 C 216 138 206 126 200 112 Z"
              fill={hairFillId}
            />
            <path
              d="M 184 110 C 198 134 212 148 230 156"
              stroke={hairDeep}
              strokeWidth="1.15"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M 178 114 C 174 134 170 146 164 154 C 174 142 182 134 186 116 Z"
              fill={hairFillId}
            />
            <path
              d="M 178 114 C 174 134 170 146 164 154"
              stroke={hairDeep}
              strokeWidth="1.05"
              strokeLinecap="round"
              fill="none"
            />
            {/* Side face-framing tendrils (right tendril foreshortened slightly narrower in 3/4 view) */}
            <path
              d="M 108 152 C 101 190 108 230 124 256 C 116 226 116 194 122 158 Z"
              fill={isMoneyPiece ? moneyColor : hairFillId}
              stroke={hairDeep}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d={
                isThreeQuarter
                  ? 'M 248 152 C 253 186 248 222 235 246 C 242 220 242 192 238 158 Z'
                  : 'M 252 152 C 258 190 252 228 236 254 C 244 226 244 194 238 158 Z'
              }
              fill={isMoneyPiece ? moneyColor : hairFillId}
              stroke={hairDeep}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Dynamic outer stray hair wisps for Highrise flow & silhouette polish */}
            <path
              d="M 106 118 C 96 130 94 144 98 156"
              stroke={hairPrimary}
              strokeWidth="2.1"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M 164 56 C 174 46 188 45 198 52"
              stroke={hairPrimary}
              strokeWidth="2.1"
              strokeLinecap="round"
              fill="none"
            />
          </>
        )}

        {/* Golden Butterfly Clips & Feathered Framing Wisps for Butterfly Wolf Cut (s === 8) */}
        {s === 8 && (
          <g>
            {/* Feathered flipped side layers */}
            <path
              d="M 102 182 C 92 204 88 228 102 246 C 98 228 104 210 112 194 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M 258 182 C 268 204 272 228 258 246 C 262 228 256 210 248 194 Z"
              fill={hairFillId}
              stroke={hairDeep}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Signature golden butterfly hair clips */}
            <g transform="translate(230, 128) rotate(14)">
              <path d="M 0 0 C -7 -6 -11 -1 -7 4 C -4 7 -1 4 0 2 Z" fill="#F5B841" stroke="#6E3B16" strokeWidth="1.1" />
              <path d="M 0 0 C 7 -6 11 -1 7 4 C 4 7 1 4 0 2 Z" fill="#FCD34D" stroke="#6E3B16" strokeWidth="1.1" />
              <circle cx="0" cy="1" r="1.4" fill="#6E3B16" />
            </g>
            <g transform="translate(242, 168) rotate(24) scale(0.84)">
              <path d="M 0 0 C -7 -6 -11 -1 -7 4 C -4 7 -1 4 0 2 Z" fill="#F5B841" stroke="#6E3B16" strokeWidth="1.1" />
              <path d="M 0 0 C 7 -6 11 -1 7 4 C 4 7 1 4 0 2 Z" fill="#FCD34D" stroke="#6E3B16" strokeWidth="1.1" />
              <circle cx="0" cy="1" r="1.4" fill="#6E3B16" />
            </g>
          </g>
        )}

        {/* Spherical Zone 1 Glossy Specular Highlight: shifted toward forehead & left temple! */}
        <path
          d="M 122 102 C 144 79 188 79 216 98 C 190 88 148 90 122 102 Z"
          fill="#FFFDF9"
          opacity="0.54"
        />
        <path
          d="M 134 91 C 150 82 174 82 194 88"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          opacity="0.68"
          fill="none"
        />
      </g>
    );
  };

  // =========================================================================
  // OFFICIAL HIGHRISE LOW-SET OVERSIZED CHIBI FACE, EYES, NOSE & LIPS
  // Strict Highrise Z-Order: body-flesh -> eye/eyebrow/nose/mouth -> freckle/blush -> hair_front
  // Eye baseline: y = 176, Brow y = 152, Nose y = 197, Lips y = 216
  // =========================================================================
  const renderEyeUnit = (
    cx: number,
    cy: number,
    irisHex: string,
    isRight: boolean,
    scaleX = 1
  ) => {
    const dir = isRight || isSide ? 1 : -1;
    const eyeClipId = `${uid}_eyeClip_${isRight ? 'r' : 'l'}_${isSide ? 's' : 'f'}`;
    const irisGradId = `${uid}_irisGrad_${isRight ? 'r' : 'l'}_${isSide ? 's' : 'f'}`;

    const shadowConfig: Record<
      string,
      { lid: string; shimmer?: string; wing: string; graphic?: boolean }
    > = {
      natural: { lid: skinCel, wing: '#341C28' },
      softGlam: { lid: '#DD849A', shimmer: '#FDE68A', wing: '#26121E' },
      coquette: { lid: '#F472B6', shimmer: '#FFF1F7', wing: '#431836' },
      foxBronze: { lid: '#A65C37', shimmer: '#F6C88C', wing: '#1D1015' },
      fairyEmerald: { lid: '#4F7A54', shimmer: '#E9C46A', wing: '#1C2E22' },
      editorial: { lid: '#3B2C4A', shimmer: '#C084FC', wing: '#120B18' },
      cyberGraphic: { lid: '#38BDF8', shimmer: '#FFFFFF', wing: '#191426', graphic: true },
      celestialStarlight: { lid: '#9333EA', shimmer: '#FDE047', wing: '#1C1130', graphic: true },
    };
    const sh = shadowConfig[makeupStyle] ?? shadowConfig.natural;

    // Local eye space: x = -16 is ALWAYS inner tear duct, x = +16 is ALWAYS outer wing corner!
    // Keeps BOTH eyes flaring outward symmetrically with zero cross-lid wing bug.
    const isWinkClosed = expression === 'wink' && isRight && !isSide;
    if (isWinkClosed) {
      if (isBareEyesAndLashes) {
        return (
          <g transform={`translate(${cx}, ${cy}) scale(${dir * scaleX}, 1)`}>
            <path
              d="M -14.2 3.2 C -7.4 -4.6 7.4 -5.0 14.4 2.4"
              fill="none"
              stroke="#2E2528"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          </g>
        );
      }
      return (
        <g transform={`translate(${cx}, ${cy}) scale(${dir * scaleX}, 1)`}>
          {/* Soft layered lid wash behind happy wink */}
          <ellipse cx="0" cy="-3" rx="17" ry="8.5" fill={sh.lid} opacity="0.2" />
          <ellipse cx="1" cy="-1.5" rx="11.5" ry="5" fill={sh.lid} opacity="0.22" />
          {/* Sculpted tapered filled happy wink arch */}
          <path
            d="M -15.5 3.6 C -8.5 -5.8 7.5 -6.6 15.8 1.2 C 18.6 -0.2 21.2 -2.4 22.8 -4.4 C 20.6 0.6 17.6 3.5 14.6 4.4 C 7.2 -2.2 -7.4 -1.6 -14.2 5.2 C -15.4 5.5 -16.2 4.5 -15.5 3.6 Z"
            fill={sh.wing}
          />
          {/* Delicate outer wink flutter tips */}
          <path
            d="M 14.2 1.2 L 19.6 -5.2 M 16.4 2.4 L 22.4 -1.2"
            stroke={sh.wing}
            strokeWidth="1.55"
            strokeLinecap="round"
          />
          {/* Subtle under-eye glow cushion */}
          <path
            d="M -9 6.6 Q 0 9.4 9.5 6.4"
            fill="none"
            stroke="#FFF7F4"
            strokeWidth="2.1"
            opacity="0.45"
            strokeLinecap="round"
          />
        </g>
      );
    }

    const irisDeep = mixHex(irisHex, '#120D14', 0.54);
    const irisUpper = mixHex(irisHex, '#1C1620', 0.3);
    const irisLight = mixHex(irisHex, '#F6F3F0', 0.36);
    const irisGlow = mixHex(irisHex, '#FFF4E0', 0.56);
    const irisFiberHi = mixHex(irisHex, '#FFFFFF', 0.44);
    const irisCollarette = mixHex(irisHex, '#FEF08A', 0.44);
    const irisRadialId = `${uid}_eye_rad_${isRight ? 'r' : 'l'}`;
    const scleraGradId = `${uid}_eye_scl_${isRight ? 'r' : 'l'}`;
    // Keep specular catchlights locked to global front-top-left studio light source in world space
    const topLeftX = -3.4 * dir;
    const bottomRightX = 3.6 * dir;
    const wingLen = makeupStyle === 'foxBronze' || makeupStyle === 'editorial' ? 23.4 : 20.8;
    const wingY = makeupStyle === 'coquette' ? -1.4 : -4.8;
    const lidThick = makeupStyle === 'editorial' ? 4.3 : makeupStyle === 'natural' ? 2.95 : 3.6;

    // Exact almond eye aperture shared by sclera + iris clipPath
    const eyeAperturePath =
      'M -15.8 2.1 C -11.5 -11.6 7.5 -12.8 15.8 0.8 C 10.6 11.8 -8.2 12.6 -15.8 2.1 Z';

    return (
      <g transform={`translate(${cx}, ${cy}) scale(${dir * scaleX}, 1)`}>
        <defs>
          <clipPath id={eyeClipId}>
            <path d={eyeAperturePath} />
          </clipPath>
          <linearGradient id={irisGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={irisDeep} />
            <stop offset="30%" stopColor={irisUpper} />
            <stop offset="65%" stopColor={irisHex} />
            <stop offset="100%" stopColor={irisLight} />
          </linearGradient>
          <radialGradient id={irisRadialId} cx="50%" cy="62%" r="58%">
            <stop offset="0%" stopColor={irisGlow} stopOpacity="0.88" />
            <stop offset="58%" stopColor={irisHex} stopOpacity="0.18" />
            <stop offset="86%" stopColor={irisDeep} stopOpacity="0.45" />
            <stop offset="100%" stopColor={irisDeep} stopOpacity="0.82" />
          </radialGradient>
          <linearGradient id={scleraGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={isBareEyesAndLashes ? '#E2DFE6' : '#DDD5E8'} />
            <stop offset="28%" stopColor="#FAF9FB" />
            <stop offset="76%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor={isBareEyesAndLashes ? '#F7F5F7' : '#FCEEF2'} />
          </linearGradient>
        </defs>

        {/* Soft orbital socket depth */}
        <ellipse cx="1.2" cy="-6.4" rx="18.5" ry="10.8" fill={skinCel} opacity={isBareEyesAndLashes ? 0.14 : 0.22} />
        {!isBareEyesAndLashes && (
          <ellipse cx="-1.8" cy="-12.2" rx="10.5" ry="3.2" fill="#FFFDF9" opacity="0.34" />
        )}

        {/* Eyeshadow washes — strictly skipped on bare natural eyes */}
        {!isBareEye && (
          <>
            <ellipse cx="1.6" cy="-5.2" rx="18.6" ry="11.2" fill={sh.lid} opacity="0.18" />
            <ellipse cx="2.8" cy="-4.6" rx="14.2" ry="7.8" fill={sh.lid} opacity="0.26" />
            <ellipse cx="6.2" cy="-3.6" rx="8.8" ry="5.2" fill={mixHex(sh.lid, '#200E1B', 0.34)} opacity="0.2" />
            {sh.shimmer && (
              <>
                <ellipse cx="-2.4" cy="-4.2" rx="8.0" ry="3.4" fill={sh.shimmer} opacity="0.56" />
                <circle cx="-4.2" cy="-4.6" r="1.15" fill="#FFFFFF" opacity="0.72" />
                <circle cx="0.6" cy="-5.2" r="0.85" fill="#FFFFFF" opacity="0.58" />
              </>
            )}
          </>
        )}

        {/* Minimal clean eyelid crease fold */}
        <path
          d="M -12.4 -9.6 C -5.5 -14.8 6.8 -15.0 13.4 -9.2"
          fill="none"
          stroke={skinDeep}
          strokeWidth={isBareEyesAndLashes ? 1.05 : 1.2}
          opacity={isBareEyesAndLashes ? 0.38 : 0.56}
          strokeLinecap="round"
        />
        {!isBareEye && sh.graphic && (
          <path
            d="M -11.8 -10.8 C -4 -16.8 9 -16.2 18.8 -7.8"
            fill="none"
            stroke={makeupStyle === 'cyberGraphic' ? '#FFFFFF' : '#FDE047'}
            strokeWidth="1.95"
            strokeLinecap="round"
          />
        )}

        {/* Clipped Luminous Eye Interior */}
        <g clipPath={`url(#${eyeClipId})`}>
          <rect x="-18" y="-14" width="36" height="28" fill={`url(#${scleraGradId})`} />

          {/* Rosy inner tear-duct caruncle only when styled with makeup/lashes */}
          {!isBareEyesAndLashes && (
            <>
              <ellipse cx="-14.4" cy="2.0" rx="3.4" ry="2.6" fill="#E89CA8" opacity="0.52" />
              <ellipse cx="14.6" cy="1.2" rx="2.8" ry="2.2" fill="#D5B8C8" opacity="0.32" />
            </>
          )}

          {/* Soft upper-lid cast shadow across top of sclera */}
          <path
            d="M -17 -1.4 C -8 -10.4 8 -11 17 -1.4 L 17 -14 L -17 -14 Z"
            fill={isBareEyesAndLashes ? '#9D9AA6' : '#9F8FB4'}
            opacity={isBareEyesAndLashes ? 0.24 : 0.34}
          />

          {/* Clean Iris */}
          <g transform="translate(0.4, 0.2)">
            <ellipse
              cx="0"
              cy="0"
              rx="8.9"
              ry="9.7"
              fill={`url(#${irisGradId})`}
              stroke={irisDeep}
              strokeWidth="1.45"
            />
            {!isBareEyesAndLashes && (
              <>
                <ellipse cx="0" cy="0" rx="8.6" ry="9.4" fill={`url(#${irisRadialId})`} />
                <g opacity="0.34">
                  {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg, idx) => {
                    const rad = (deg * Math.PI) / 180;
                    const x1 = Math.cos(rad) * 3.8;
                    const y1 = Math.sin(rad) * 4.2;
                    const x2 = Math.cos(rad) * 7.8;
                    const y2 = Math.sin(rad) * 8.5;
                    return (
                      <line
                        key={deg}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={idx % 2 === 0 ? irisFiberHi : irisDeep}
                        strokeWidth={idx % 2 === 0 ? 0.65 : 0.55}
                        strokeLinecap="round"
                      />
                    );
                  })}
                </g>
                <ellipse
                  cx="0"
                  cy="0.4"
                  rx="5.4"
                  ry="6.0"
                  fill="none"
                  stroke={irisCollarette}
                  strokeWidth="0.95"
                  opacity="0.42"
                />
              </>
            )}

            {/* Upper-lid shadow dome inside iris */}
            <path
              d="M -9.0 -0.8 A 9.0 9.6 0 0 1 9.0 -0.8 Q 0 1.6 -9.0 -0.8 Z"
              fill={irisDeep}
              opacity={isBareEyesAndLashes ? 0.38 : 0.52}
            />

            {/* Lower iris highlight (subtle when bare, radiant when styled) */}
            {!isBareEyesAndLashes ? (
              <>
                <path
                  d="M -7.0 3.2 Q 0 9.8 7.0 3.2 Q 0 6.8 -7.0 3.2 Z"
                  fill={irisGlow}
                  opacity="0.92"
                />
                <ellipse cx="0" cy="6.1" rx="4.6" ry="1.85" fill="#FFFDF8" opacity="0.56" />
                <ellipse cx="0" cy="7.4" rx="2.6" ry="0.85" fill="#FFFFFF" opacity="0.5" />
              </>
            ) : (
              <ellipse cx="0" cy="5.6" rx="4.4" ry="1.6" fill={irisLight} opacity="0.34" />
            )}

            {/* Contact Lens Specialty Effects */}
            {contactStyle === 'ringlight' && (
              <ellipse
                cx="0"
                cy="0"
                rx="8.1"
                ry="8.9"
                fill="none"
                stroke={irisDeep}
                strokeWidth="2.1"
                opacity="0.86"
              />
            )}
            {contactStyle === 'galaxyIris' && (
              <>
                <circle cx="-3.3" cy="3.6" r="1.95" fill="#67E8F9" opacity="0.92" />
                <circle cx="3.4" cy="-1.6" r="1.55" fill="#F9A8D4" opacity="0.92" />
                <circle cx="1.2" cy="5.2" r="0.95" fill="#FEF08A" opacity="0.95" />
                <circle cx="-4.6" cy="-1.2" r="0.7" fill="#FFFFFF" opacity="0.85" />
              </>
            )}

            {/* Clean Pupil */}
            {contactStyle === 'catSlit' ? (
              <ellipse cx="0" cy="0.2" rx="1.8" ry="6.9" fill="#13061A" stroke={irisDeep} strokeWidth="0.6" />
            ) : (
              <>
                <ellipse cx="0" cy="0.2" rx="4.1" ry="4.55" fill={irisDeep} opacity="0.6" />
                <ellipse cx="0" cy="0.2" rx="3.55" ry="3.95" fill="#161218" />
              </>
            )}

            {/* Catchlights (clean single studio highlight when bare; full doll sparkle when styled) */}
            {contactStyle === 'starry' ? (
              <>
                <path
                  d={`M ${topLeftX} -5.8 L ${topLeftX + 1.15} -2.8 L ${topLeftX + 4.0} -1.8 L ${topLeftX + 1.15} -0.8 L ${topLeftX} 2.1 L ${topLeftX - 1.15} -0.8 L ${topLeftX - 4.0} -1.8 L ${topLeftX - 1.15} -2.8 Z`}
                  fill="#FFFBEB"
                />
                <circle cx={bottomRightX} cy="3.9" r="1.25" fill="#FFFFFF" opacity="0.9" />
              </>
            ) : contactStyle === 'heartPupil' ? (
              <>
                <path
                  d={`M ${topLeftX} -1.2 C ${topLeftX - 2.5} -4.3 ${topLeftX + 2.1} -5.6 ${topLeftX} -2.6 C ${topLeftX - 2.1} -5.6 ${topLeftX + 2.5} -4.3 ${topLeftX} -1.2 Z`}
                  fill="#FFF0F6"
                />
                <circle cx={bottomRightX} cy="3.8" r="1.2" fill="#FFFFFF" opacity="0.9" />
              </>
            ) : isBareEyesAndLashes ? (
              <ellipse
                cx={topLeftX}
                cy="-3.0"
                rx="2.35"
                ry="1.9"
                transform={`rotate(${-14 * dir} ${topLeftX} -3.0)`}
                fill="#FFFFFF"
                opacity="0.9"
              />
            ) : (
              <>
                <ellipse
                  cx={topLeftX}
                  cy="-3.1"
                  rx="3.1"
                  ry="2.55"
                  transform={`rotate(${-16 * dir} ${topLeftX} -3.1)`}
                  fill="#FFFFFF"
                />
                <circle cx={topLeftX - 2.6 * dir} cy="0.6" r="0.95" fill="#FFFFFF" opacity="0.72" />
                <circle cx={bottomRightX} cy="3.7" r="1.5" fill="#FFFFFF" opacity="0.95" />
                <circle cx={bottomRightX + 0.7 * dir} cy="-3.3" r="0.9" fill="#FFFFFF" opacity="0.76" />
              </>
            )}
          </g>
        </g>

        {isBareEyesAndLashes ? (
          /* CLEAN BARE ANDROGYNOUS EYELID RIM — zero lashes, zero wing, zero shimmer */
          <>
            <path
              d="M -15.6 2.1 C -11.2 -11.2 7.4 -12.1 15.6 0.9"
              fill="none"
              stroke="#2C2528"
              strokeWidth="2.35"
              strokeLinecap="round"
            />
            <path
              d="M -10.8 8.3 Q 0.4 10.6 11.4 7.7"
              fill="none"
              stroke={skinDeep}
              strokeWidth="0.95"
              opacity="0.34"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            {/* Soft tinted upper-lash root blend */}
            <path
              d={`M -15.6 1.8 C -10.8 ${-12.2 - lidThick * 0.7} 7.8 ${-13.2 - lidThick * 0.75} 16.8 -0.8 L ${wingLen - 1.2} ${wingY - 0.6}`}
              fill="none"
              stroke={mixHex(sh.lid, sh.wing, 0.55)}
              strokeWidth="2.0"
              strokeLinecap="round"
              opacity="0.42"
            />

            {/* Sculpted Tapered Filled Upper Lashline & Tailored Cat-Eye Wing */}
            <path
              d={`M -16.4 2.4 C -11.8 ${-11.2 - lidThick * 0.65} 7.6 ${-12.6 - lidThick * 0.72} 16.4 -0.4 L ${wingLen} ${wingY} C 18.8 ${wingY + 3.8} 17.2 2.4 14.8 2.2 C 7.4 ${-8.8 + lidThick * 0.12} -10.2 ${-8.2 + lidThick * 0.14} -15.4 3.1 C -16.2 3.3 -16.7 2.9 -16.4 2.4 Z`}
              fill={sh.wing}
            />
            {/* Crisp outer corner lash feathering */}
            {hasLashes && (
              <path
                d={`M 12.6 -5.2 L ${wingLen - 3.6} ${wingY - 5.2} M 14.6 -3.0 L ${wingLen - 1.2} ${wingY - 3.8} M 16.2 -0.8 L ${wingLen + 1.0} ${wingY - 0.8}`}
                stroke={sh.wing}
                strokeWidth="1.35"
                strokeLinecap="round"
              />
            )}

            {/* Luminous inner tear-duct highlight pearl */}
            <circle cx="-13.6" cy="2.0" r="1.45" fill="#FFFDF8" opacity="0.86" />

            {/* Lower waterline, delicate outer lower lashes & under-eye highlight */}
            <path
              d="M -11.2 8.4 Q 0.4 11.4 12.2 7.8"
              fill="none"
              stroke={mixHex(skinDeep, sh.wing, 0.36)}
              strokeWidth="1.15"
              opacity="0.52"
              strokeLinecap="round"
            />
            {hasLashes && (
              <path
                d="M 5.8 9.2 L 7.2 11.4 M 9.2 8.2 L 11.0 10.3 M 12.0 6.8 L 14.0 8.5"
                stroke={sh.wing}
                strokeWidth="0.85"
                opacity="0.62"
                strokeLinecap="round"
              />
            )}
            <path
              d="M -8.0 11.2 Q 0.4 13.6 8.6 10.8"
              fill="none"
              stroke="#FFF9F5"
              strokeWidth="2.1"
              opacity="0.54"
              strokeLinecap="round"
            />
            <path
              d="M -6.2 13.0 Q 0.4 14.9 6.8 12.6"
              fill="none"
              stroke={skinCel}
              strokeWidth="1.15"
              opacity="0.45"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Salon Eyelash Styles (all cleanly in local eye space so left & right mirror symmetrically!) */}
        {lashStyle === 'mangaSpikes' && (
          <g fill={sh.wing}>
            <polygon points="-9.5,-8.4 -12.6,-15.6 -6.8,-9.8" />
            <polygon points="-1.2,-10.8 0.4,-18.0 2.4,-10.8" />
            <polygon points="7.4,-9.6 11.8,-16.2 10.2,-8.2" />
            <polygon points="-5.0,9.6 -6.6,14.2 -3.4,10.2" />
            <polygon points="4.4,9.6 6.2,14.2 2.8,10.2" />
          </g>
        )}
        {lashStyle === 'catEyeMink' && (
          <g fill={sh.wing}>
            <polygon points="8.0,-7.8 17.6,-14.4 11.0,-5.8" />
            <polygon points="11.6,-4.8 22.2,-10.2 13.8,-2.8" />
            <polygon points="14.0,-1.6 24.0,-5.4 15.6,0.6" />
          </g>
        )}
        {(lashStyle === 'dollFlutter' || lashStyle === 'runwayFeathered') && (
          <g
            stroke={lashStyle === 'runwayFeathered' ? '#3B182C' : sh.wing}
            strokeWidth="1.75"
            strokeLinecap="round"
          >
            {[-11, -6.5, -1.8, 3.2, 8.2, 12.6].map((dx) => (
              <line
                key={dx}
                x1={dx}
                y1={-8.4 + Math.abs(dx) * 0.28}
                x2={dx * 1.28}
                y2={-16.2 + Math.abs(dx) * 0.36}
              />
            ))}
          </g>
        )}
      </g>
    );
  };

  const renderFace = () => {
    if (isBack) return null;

    const browColor =
      browStyle === 'bleachedEditorial'
        ? '#E6D6C2'
        : mixHex(hairPrimary, '#281520', 0.34);

    // Sculpted tapered filled eyebrow in local space (x = -15 inner head, x = +16 fine outer tail)
    const renderTaperedBrow = (bx: number, by: number, dir: 1 | -1, sc = 1) => {
      const exprLift = expression === 'grin' ? -1.4 : expression === 'wink' && dir === 1 ? 1.0 : 0;
      const fillOpacity = browStyle === 'bleachedEditorial' ? 0.88 : 0.94;

      if (browStyle === 'highArch') {
        return (
          <g transform={`translate(${bx}, ${by + exprLift}) scale(${dir * sc}, 1)`}>
            <path
              d="M -14.8 2.6 C -9.2 -3.4 -1.4 -6.8 4.4 -6.6 C 9.2 -6.4 13.8 -2.8 16.4 0.8 C 12.6 -1.6 8.2 -3.8 3.8 -3.7 C -1.8 -3.5 -8.4 -0.4 -13.6 4.4 C -14.8 4.8 -15.4 3.6 -14.8 2.6 Z"
              fill={browColor}
              opacity={fillOpacity}
            />
          </g>
        );
      }
      if (browStyle === 'kBeautyStraight') {
        return (
          <g transform={`translate(${bx}, ${by + exprLift}) scale(${dir * sc}, 1)`}>
            <path
              d="M -14.6 0.4 C -6 -0.8 4.8 -1.2 15.6 -0.2 C 15.8 0.6 15.4 1.2 14.4 1.5 C 5.2 1.8 -5.4 2.4 -14.2 3.2 C -15.4 3.0 -15.4 0.8 -14.6 0.4 Z"
              fill={browColor}
              opacity={fillOpacity}
            />
          </g>
        );
      }
      if (browStyle === 'browSlit') {
        return (
          <g transform={`translate(${bx}, ${by + exprLift}) scale(${dir * sc}, 1)`}>
            <path
              d="M -14.8 2.4 C -8.6 -2.6 -1.2 -4.6 5.6 -3.8 L 4.4 -0.9 C -1.4 -1.4 -8.0 0.4 -13.8 4.4 C -14.9 4.7 -15.4 3.4 -14.8 2.4 Z"
              fill={browColor}
              opacity={fillOpacity}
            />
            <path
              d="M 9.6 -2.9 C 12.4 -1.8 14.8 -0.2 16.4 1.4 C 13.8 0.8 11.4 -0.1 8.8 -0.5 Z"
              fill={browColor}
              opacity={fillOpacity}
            />
          </g>
        );
      }
      // Clean natural androgynous feathered brow
      return (
        <g transform={`translate(${bx}, ${by + exprLift}) scale(${dir * sc}, 1)`}>
          <path
            d="M -14.4 1.6 C -7.8 -1.8 0.4 -2.8 6.8 -2.0 C 10.8 -1.5 13.8 -0.2 15.6 1.2 C 12.2 0.5 8.8 -0.1 5.2 -0.1 C -0.6 -0.1 -7.6 1.2 -13.4 3.4 C -14.6 3.6 -15.1 2.4 -14.4 1.6 Z"
            fill={browColor}
            opacity={fillOpacity}
          />
        </g>
      );
    };

    // =======================================================================
    // TRUE RIGHT-FACING SIDE PROFILE CHIBI FACE
    // =======================================================================
    if (isSide) {
      const blushUrl =
        blushStyle === 'sunKissed'
          ? `url(#${uid}_blushCoral)`
          : blushStyle === 'igariDoll'
            ? `url(#${uid}_blushIgari)`
            : blushStyle === 'runwaySculpt'
              ? `url(#${uid}_blushContour)`
              : blushStyle === 'glassPearl'
                ? `url(#${uid}_blushPearl)`
                : `url(#${uid}_blushRosy)`;
      const sideLipUpper = mixHex(effectiveLipHex, '#280A16', 0.22);
      const sideLipLight = mixHex(effectiveLipHex, '#FFF4F7', 0.38);
      const sideLipLiner = mixHex(effectiveLipHex, '#260814', 0.44);

      return (
        <g>
          {/* Single Large Clipped Side-Profile Eye */}
          {renderEyeUnit(222, 176, leftEyeHex, true, 0.72)}

          {/* Sculpted Tapered Side-Profile Brow */}
          {renderTaperedBrow(222, 154, 1, 0.76)}

          {/* Clean Side-Profile Nose Bridge & Nostril (zero rosy blush when blushStyle === 'clean') */}
          <g>
            <path
              d="M 236 180 C 238 186 241.5 191 244.5 194.2 C 242 197.4 238 198.4 234 196.8"
              fill="none"
              stroke={skinDeep}
              strokeWidth="1.2"
              opacity="0.56"
              strokeLinecap="round"
            />
            {blushStyle !== 'clean' && (
              <>
                <path
                  d="M 237.2 183 L 242.6 192.2"
                  stroke="#FFFDF9"
                  strokeWidth="1.8"
                  opacity="0.62"
                  strokeLinecap="round"
                />
                <ellipse cx="241.5" cy="194.4" rx="3.4" ry="2.2" fill="#F48CA5" opacity="0.28" />
                <ellipse cx="242.4" cy="192.6" rx="1.9" ry="1.15" transform="rotate(-24 242.4 192.6)" fill="#FFFFFF" opacity="0.82" />
              </>
            )}
            <ellipse cx="239.2" cy="196.8" rx="2.6" ry="1.2" fill={skinCel} opacity="0.46" />
            <ellipse cx="238.4" cy="196.2" rx="1.35" ry="0.8" fill={skinDeep} opacity="0.55" />
            {noseStyle === 'crystalStud' && (
              <g>
                <circle cx="240" cy="196" r="2.0" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="0.75" />
                <circle cx="239.4" cy="195.4" r="0.7" fill="#FFFFFF" />
              </g>
            )}
            {noseStyle === 'silverSeptum' && (
              <path d="M 238 200 A 3.2 3.2 0 1 0 244.5 200" fill="none" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round" />
            )}
            {noseStyle === 'noseBandage' && (
              <g>
                <rect x="228" y="185" width="17" height="6.5" rx="3" fill="#FBCFE8" stroke="#C06C84" strokeWidth="0.75" />
                <rect x="234" y="186.2" width="5.5" height="4.1" rx="1" fill="#FFF5F9" />
              </g>
            )}
          </g>

          {/* Side-Profile Mouth / Lips */}
          {isBareLip && lipShape === 'classicPlush' ? (
            <g>
              <path
                d="M 227 215.8 Q 234 217.2 240.8 216.2"
                fill="none"
                stroke={mixHex(skinDeep, '#2B2024', 0.34)}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <ellipse cx="234" cy="221.4" rx="4.2" ry="1.3" fill={skinCel} opacity="0.38" />
            </g>
          ) : (
            <g>
              <ellipse cx="233.5" cy="224.2" rx="5.6" ry="2.0" fill={skinCel} opacity="0.56" />
              <path
                d="M 226 215.4 C 232 210.8 238.8 210.6 242.4 214.6 C 238.4 217.2 232 217.4 226 215.4 Z"
                fill={sideLipUpper}
                stroke={sideLipLiner}
                strokeWidth="0.7"
                strokeLinejoin="round"
              />
              <path
                d="M 226.4 215.8 C 231.5 223.8 239.6 223.6 241.8 217.8 C 237.6 216.2 231.8 216.2 226.4 215.8 Z"
                fill={effectiveLipHex}
                stroke={sideLipLiner}
                strokeWidth="0.7"
                strokeLinejoin="round"
              />
              <ellipse cx="235.6" cy="219.4" rx="4.2" ry="1.8" fill={sideLipLight} opacity="0.54" />
              <path
                d="M 226.4 215.6 Q 234 217.4 241.4 216.2"
                fill="none"
                stroke={sideLipLiner}
                strokeWidth="1.15"
                strokeLinecap="round"
              />
              {lipOverlayObj.id !== 'none' && (
                <ellipse
                  cx="236.4"
                  cy="219.0"
                  rx="3.0"
                  ry="1.2"
                  fill={lipOverlayObj.tint !== 'transparent' ? lipOverlayObj.tint : '#FFFFFF'}
                  opacity={0.9}
                />
              )}
              {lipShape === 'lipRingGlam' && (
                <path d="M 239 218 C 244 221 244 225 239 224" fill="none" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round" />
              )}
            </g>
          )}

          {/* Side Blush Overlay (strictly hidden when blushStyle === 'clean') */}
          {blushStyle !== 'clean' && (
            <>
              <ellipse cx="214" cy="196" rx="18" ry="11" fill={blushUrl} />
              <ellipse cx="216" cy="195" rx="11.5" ry="6.8" fill={blushUrl} opacity="0.65" />
            </>
          )}
          {(blushStyle === 'glassPearl' || blushStyle === 'runwaySculpt') && (
            <ellipse cx="219" cy="189" rx="6.8" ry="2.4" fill="#FFFFFF" opacity="0.62" />
          )}

          {/* Profile Face Accents */}
          {faceAccent === 'freckles' && (
            <g fill="#9A5B3D" opacity="0.54">
              <circle cx="218" cy="194" r="1.05" />
              <circle cx="224" cy="196" r="1.05" />
              <circle cx="230" cy="194" r="1.05" />
              <circle cx="220" cy="200" r="0.95" />
            </g>
          )}
          {faceAccent === 'beautyMark' && <circle cx="216" cy="201" r="1.65" fill="#2E1B24" />}
          {faceAccent === 'holoStickers' && (
            <path d="M 210 191 l 2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z" fill="#E9D5FF" />
          )}
          {faceAccent === 'cheekBandage' && (
            <g transform="translate(212, 198) rotate(-12)">
              <rect x="-10" y="-4" width="20" height="8" rx="3.5" fill="#FBCFE8" />
              <circle cx="0" cy="0" r="2.2" fill="#FEF08A" />
            </g>
          )}
          {faceAccent === 'pearlGems' && (
            <g fill="#FFFFFF">
              <circle cx="206" cy="178" r="2.1" />
              <circle cx="204" cy="184" r="1.6" />
            </g>
          )}
        </g>
      );
    }

    // =======================================================================
    // FRONT (0°) AND SIGNATURE HIGHRISE 3/4 RIGHT (~30°) CHIBI FACE
    // =======================================================================
    const fx = isThreeQuarter ? 195 : 180;
    const leftEyeX = isThreeQuarter ? 166 : 151;
    const rightEyeX = isThreeQuarter ? 219 : 209;
    const rightEyeScaleX = isThreeQuarter ? 0.84 : 1;
    const eyeY = 176;

    return (
      <g>
        {/* 1. MANDATORY FACIAL BASE: OVERSIZED PAINTERLY HIGHRISE EYES */}
        {renderEyeUnit(leftEyeX, eyeY, leftEyeHex, false, 1)}
        {renderEyeUnit(rightEyeX, eyeY, rightEyeHex, true, rightEyeScaleX)}

        {/* 2. MANDATORY FACIAL BASE: SCULPTED TAPERED EYEBROWS */}
        {renderTaperedBrow(leftEyeX, 152, -1, 1)}
        {renderTaperedBrow(rightEyeX, 152, 1, rightEyeScaleX)}

        {/* 3. MANDATORY FACIAL BASE: PAINTERLY SCULPTED HIGHRISE NOSE (y = 197) */}
        <g>
          {/* Soft painterly nasal bridge contour shadow (left/shadow side) + opposite plane highlight */}
          <path
            d={`M ${fx - 3.4} 181.5 C ${fx - 3.8} 187.5 ${fx - 4.4} 192.5 ${fx - 4.8} 196.2 C ${fx - 2.4} 199.4 ${fx + 2.4} 199.4 ${fx + 4.4} 196.4 C ${fx + 3.2} 197.4 ${fx + 1.2} 198.0 ${fx - 0.8} 197.6 C ${fx - 2.6} 196.8 ${fx - 2.2} 191.5 ${fx - 2.0} 182.2 Z`}
            fill={skinCel}
            opacity="0.48"
          />
          {/* Subtle upper bridge light plane (only when editorial highlight or blush active) */}
          {(noseStyle === 'editorialBridge' || blushStyle !== 'clean') && (
            <path
              d={`M ${fx - 0.5} 182.5 L ${fx - 0.2} 194.2`}
              stroke="#FFFDF9"
              strokeWidth={noseStyle === 'editorialBridge' ? 2.6 : 1.75}
              opacity={noseStyle === 'editorialBridge' ? 0.84 : 0.42}
              strokeLinecap="round"
            />
          )}
          {/* Soft cel-shaded under-nose cast shadow (no pink nose-tip blush when blushStyle === 'clean') */}
          <ellipse cx={fx - (isThreeQuarter ? 1.0 : 0)} cy="198.4" rx="4.6" ry="1.9" fill={skinCel} opacity={blushStyle === 'clean' ? 0.44 : 0.62} />
          {(blushStyle !== 'clean' || noseStyle === 'upturnedPixie') && (
            <ellipse cx={fx + (isThreeQuarter ? 0.3 : 0)} cy="195.8" rx="4.8" ry="2.8" fill="#F48CA5" opacity={noseStyle === 'upturnedPixie' ? 0.38 : 0.22} />
          )}

          {/* Sculpted delicate alar wings + soft teardrop nostrils + fine ink tip contour */}
          {noseStyle === 'sculptedClassic' && (
            <>
              <path
                d={`M ${fx - 1.6} 183.5 C ${fx - 2.2} 189.2 ${fx - 2.6} 193.5 ${fx - 2.2} 196.8 Q ${fx + 0.6} 199.8 ${fx + 3.8} 196.8`}
                fill="none"
                stroke={skinDeep}
                strokeWidth="1.35"
                opacity="0.78"
                strokeLinecap="round"
              />
              <ellipse cx={fx - 2.8} cy="197.6" rx="1.35" ry="0.72" transform={`rotate(12 ${fx - 2.8} 197.6)`} fill={skinDeep} opacity="0.68" />
              <ellipse cx={fx + 2.8} cy="197.6" rx="1.2" ry="0.68" transform={`rotate(-12 ${fx + 2.8} 197.6)`} fill={skinDeep} opacity="0.58" />
              <ellipse cx={fx - 0.2} cy="195.4" rx="1.8" ry="1.1" fill="#FFFFFF" opacity="0.82" />
            </>
          )}
          {noseStyle === 'upturnedPixie' && (
            <>
              <path
                d={`M ${fx - 4.2} 196.6 C ${fx - 2.6} 199.4 ${fx + 2.6} 199.4 ${fx + 4.2} 196.4`}
                fill="none"
                stroke={skinDeep}
                strokeWidth="1.3"
                opacity="0.78"
                strokeLinecap="round"
              />
              <ellipse cx={fx - 2.4} cy="197.5" rx="1.25" ry="0.68" fill={skinDeep} opacity="0.66" />
              <ellipse cx={fx + 2.5} cy="197.4" rx="1.15" ry="0.65" fill={skinDeep} opacity="0.58" />
              <ellipse cx={fx - 0.1} cy="194.6" rx="2.1" ry="1.35" fill="#FFFFFF" opacity="0.88" />
            </>
          )}
          {noseStyle === 'editorialBridge' && (
            <>
              <path
                d={`M ${fx - 3.6} 197.2 Q ${fx} 200.0 ${fx + 3.6} 197.2`}
                fill="none"
                stroke={skinDeep}
                strokeWidth="1.35"
                opacity="0.8"
                strokeLinecap="round"
              />
              <ellipse cx={fx - 2.8} cy="197.6" rx="1.35" ry="0.7" fill={skinDeep} opacity="0.68" />
              <ellipse cx={fx + 2.8} cy="197.6" rx="1.25" ry="0.68" fill={skinDeep} opacity="0.62" />
              <ellipse cx={fx - 0.2} cy="196.0" rx="2.2" ry="1.3" fill="#FFFFFF" opacity="0.92" />
            </>
          )}
          {(noseStyle === 'softButton' ||
            noseStyle === 'crystalStud' ||
            noseStyle === 'silverSeptum' ||
            noseStyle === 'noseBandage' ||
            noseStyle === 'starChain') && (
            <>
              {/* Soft sculpted side alar wing hints */}
              <path
                d={`M ${fx - 5.2} 195.8 C ${fx - 5.6} 197.2 ${fx - 4.6} 198.2 ${fx - 3.4} 198.0`}
                fill="none"
                stroke={skinDeep}
                strokeWidth="0.95"
                opacity="0.48"
                strokeLinecap="round"
              />
              <path
                d={`M ${fx + 5.2} 195.8 C ${fx + 5.6} 197.2 ${fx + 4.6} 198.2 ${fx + 3.4} 198.0`}
                fill="none"
                stroke={skinDeep}
                strokeWidth="0.95"
                opacity="0.42"
                strokeLinecap="round"
              />
              {/* Delicate underside tip contour + subtle nostrils */}
              <path
                d={`M ${fx - 2.8} 197.2 Q ${fx + (isThreeQuarter ? 0.6 : 0)} 199.5 ${fx + 3.0} 197.0`}
                fill="none"
                stroke={skinDeep}
                strokeWidth="1.2"
                opacity={blushStyle === 'clean' && isBareEye ? 0.62 : 0.78}
                strokeLinecap="round"
              />
              <ellipse cx={fx - 2.4} cy="197.6" rx="1.1" ry="0.58" transform={`rotate(12 ${fx - 2.4} 197.6)`} fill={skinDeep} opacity="0.52" />
              <ellipse cx={fx + 2.5} cy="197.5" rx="1.05" ry="0.55" transform={`rotate(-12 ${fx + 2.5} 197.5)`} fill={skinDeep} opacity="0.46" />
              {/* Studio nose-tip highlight dot only when makeup/blush is applied */}
              {(!isBareEye || blushStyle !== 'clean') && (
                <ellipse cx={fx - (isThreeQuarter ? 0.2 : 0.4)} cy="195.4" rx="1.95" ry="1.15" fill="#FFFFFF" opacity="0.86" />
              )}
            </>
          )}
          {noseStyle === 'crystalStud' && (
            <g>
              <circle cx={fx - 4.8} cy="196.6" r="2.1" fill="#BAE6FD" stroke="#0284C7" strokeWidth="0.7" />
              <circle cx={fx - 5.3} cy="196.0" r="0.75" fill="#FFFFFF" />
            </g>
          )}
          {noseStyle === 'silverSeptum' && (
            <g>
              <path d={`M ${fx - 3.2} 200.4 A 3.2 3.2 0 1 0 ${fx + 3.2} 200.4`} fill="none" stroke="#94A3B8" strokeWidth="2.1" strokeLinecap="round" />
              <path d={`M ${fx - 3.2} 200.4 A 3.2 3.2 0 1 0 ${fx + 3.2} 200.4`} fill="none" stroke="#F8FAFC" strokeWidth="1.05" strokeLinecap="round" />
            </g>
          )}
          {noseStyle === 'noseBandage' && (
            <g transform={`translate(${fx}, 190)`}>
              <rect x="-14.8" y="-4.0" width="29.6" height="8.0" rx="3.6" fill="#FBCFE8" stroke="#B85C7E" strokeWidth="0.9" />
              <rect x="-5.4" y="-2.7" width="10.8" height="5.4" rx="1.3" fill="#FFF4F8" stroke="#F2A2C2" strokeWidth="0.6" />
              <circle cx="-9.5" cy="0" r="0.7" fill="#D97B9F" />
              <circle cx="9.5" cy="0" r="0.7" fill="#D97B9F" />
            </g>
          )}
          {noseStyle === 'starChain' && (
            <g>
              <path d={`M ${fx - 6.8} 196.2 Q ${fx} 189.2 ${fx + 6.8} 196.2`} fill="none" stroke="#B45309" strokeWidth="1.9" strokeLinecap="round" />
              <path d={`M ${fx - 6.8} 196.2 Q ${fx} 189.2 ${fx + 6.8} 196.2`} fill="none" stroke="#FDE047" strokeWidth="1.0" strokeDasharray="1.8 1.4" strokeLinecap="round" />
              <path d={`M ${fx} 189.6 L ${fx + 0.9} 191.5 L ${fx + 2.8} 192.2 L ${fx + 0.9} 192.9 L ${fx} 194.8 L ${fx - 0.9} 192.9 L ${fx - 2.8} 192.2 L ${fx - 0.9} 191.5 Z`} fill="#FEF08A" stroke="#B45309" strokeWidth="0.45" />
            </g>
          )}
        </g>

        {/* 4. MANDATORY FACIAL BASE: MOUTH / LIPS (y = 216) */}
        <g transform={`translate(${fx - (isThreeQuarter ? 1.2 : 0)}, 216)`}>
          {(() => {
            const cornerY =
              expression === 'grin'
                ? -1.6
                : expression === 'wink'
                  ? -1.2
                  : expression === 'cool'
                    ? 0.6
                    : -0.6;

            // CLEAN BARE ANDROGYNOUS MOUTH — zero lipstick pigment, zero liner, zero gloss
            if (isBareLip && lipShape === 'classicPlush') {
              const mouthInk = mixHex(skinDeep, '#2B2226', 0.36);
              return (
                <>
                  {expression === 'grin' ? (
                    <g>
                      <path
                        d={`M -9.2 ${cornerY + 0.4} Q 0 ${cornerY + 5.2} 9.2 ${cornerY + 0.4} Q 0 ${cornerY + 1.2} -9.2 ${cornerY + 0.4} Z`}
                        fill={mixHex(skinDeep, '#422B2E', 0.45)}
                      />
                      <path
                        d={`M -7.4 ${cornerY + 0.6} Q 0 ${cornerY + 2.5} 7.4 ${cornerY + 0.6} Q 0 ${cornerY + 1.1} -7.4 ${cornerY + 0.6} Z`}
                        fill="#FFFDFB"
                      />
                    </g>
                  ) : (
                    <>
                      <path
                        d={`M -10.8 ${cornerY + 0.2} C -4.8 ${cornerY + 1.5} 4.8 ${cornerY + 1.5} 10.8 ${cornerY + (expression === 'wink' ? -0.4 : 0.2)}`}
                        fill="none"
                        stroke={mouthInk}
                        strokeWidth="1.55"
                        strokeLinecap="round"
                      />
                      {/* Subtle skin-toned lower-lip contour shadow */}
                      <path
                        d={`M -5.4 ${cornerY + 4.4} Q 0 ${cornerY + 5.6} 5.4 ${cornerY + 4.4}`}
                        fill="none"
                        stroke={skinCel}
                        strokeWidth="1.35"
                        opacity="0.52"
                        strokeLinecap="round"
                      />
                    </>
                  )}
                </>
              );
            }

            const w = lipShape === 'poutyDoll' || lipShape === 'editorialFull' ? 15.2 : 13.4;
            const upperPeak = lipShape === 'heartCupid' ? -6.6 : -5.3;
            const cupidDip = lipShape === 'heartCupid' ? -2.2 : -2.9;
            const lowerH = lipShape === 'poutyDoll' || lipShape === 'editorialFull' ? 8.1 : 6.7;
            const lipUpperDeep = mixHex(effectiveLipHex, '#2A0816', 0.34);
            const lipUpperMid = mixHex(effectiveLipHex, '#2D0A18', 0.14);
            const lipLinerColor = mixHex(effectiveLipHex, '#290714', 0.44);
            const innerSeamColor = mixHex(effectiveLipHex, '#1E050E', 0.66);
            const lowerPillowHighlight = mixHex(effectiveLipHex, '#FFF4F7', 0.46);
            const lowerRimShade = mixHex(effectiveLipHex, '#340A1B', 0.24);
            const upperLipGradId = `${uid}_lip_up`;
            const lowerLipGradId = `${uid}_lip_lo`;

            return (
              <>
                <defs>
                  <linearGradient id={upperLipGradId} x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor={lipUpperMid} />
                    <stop offset="55%" stopColor={effectiveLipHex} />
                    <stop offset="100%" stopColor={lipUpperDeep} />
                  </linearGradient>
                  <linearGradient id={lowerLipGradId} x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor={lipUpperDeep} />
                    <stop offset="32%" stopColor={effectiveLipHex} />
                    <stop offset="72%" stopColor={lowerPillowHighlight} />
                    <stop offset="100%" stopColor={lowerRimShade} />
                  </linearGradient>
                </defs>

                {/* Subtle philtrum dimple above Cupid's bow */}
                <path
                  d={`M -2.2 ${upperPeak - 4.4} Q 0 ${upperPeak - 1.2} 2.2 ${upperPeak - 4.4}`}
                  fill="none"
                  stroke={skinCel}
                  strokeWidth="1.2"
                  opacity="0.45"
                  strokeLinecap="round"
                />

                {/* Layered sculpted chin/under-lip shadow */}
                <ellipse cx="0" cy={lowerH + 2.8} rx="8.2" ry="2.2" fill={skinCel} opacity="0.54" />
                <ellipse cx="0" cy={lowerH + 1.8} rx="5.2" ry="1.35" fill={skinDeep} opacity="0.32" />

                {/* Plush Lower Lip Base */}
                <path
                  d={`M ${-w} ${cornerY} C ${-w * 0.66} ${lowerH + 0.8} ${-w * 0.24} ${lowerH + 1.1} 0 ${lowerH + 0.2} C ${w * 0.24} ${lowerH + 1.1} ${w * 0.66} ${lowerH + 0.8} ${w} ${cornerY} Q 0 ${cornerY + 1.9} ${-w} ${cornerY} Z`}
                  fill={`url(#${lowerLipGradId})`}
                  stroke={lipLinerColor}
                  strokeWidth="0.72"
                  strokeLinejoin="round"
                />
                <ellipse cx="-0.8" cy={lowerH * 0.52} rx={w * 0.46} ry={lowerH * 0.34} fill={lowerPillowHighlight} opacity="0.56" />
                <g stroke={lipLinerColor} strokeWidth="0.45" opacity="0.24" strokeLinecap="round">
                  <path d={`M -4.2 ${cornerY + 2.2} Q -4.6 ${lowerH * 0.62} -3.6 ${lowerH - 0.8}`} fill="none" />
                  <path d={`M 0.2 ${cornerY + 2.4} Q 0 ${lowerH * 0.66} 0.1 ${lowerH - 0.6}`} fill="none" />
                  <path d={`M 4.4 ${cornerY + 2.2} Q 4.8 ${lowerH * 0.62} 3.8 ${lowerH - 0.8}`} fill="none" />
                </g>

                {/* Sculpted Cupid's Bow Upper Lip */}
                <path
                  d={`M ${-w} ${cornerY} C ${-w * 0.68} ${upperPeak + 0.4} ${-w * 0.3} ${upperPeak - 0.1} 0 ${cupidDip} C ${w * 0.3} ${upperPeak - 0.1} ${w * 0.68} ${upperPeak + 0.4} ${w} ${cornerY} C ${w * 0.45} ${cornerY + 1.7} ${-w * 0.45} ${cornerY + 1.7} ${-w} ${cornerY} Z`}
                  fill={`url(#${upperLipGradId})`}
                  stroke={lipLinerColor}
                  strokeWidth="0.72"
                  strokeLinejoin="round"
                />
                <path
                  d={`M ${-w * 0.36} ${upperPeak - 0.6} Q ${-w * 0.16} ${upperPeak - 0.9} 0 ${cupidDip - 0.7} Q ${w * 0.16} ${upperPeak - 0.9} ${w * 0.36} ${upperPeak - 0.6}`}
                  fill="none"
                  stroke="#FFFDFB"
                  strokeWidth="1.2"
                  opacity="0.62"
                  strokeLinecap="round"
                />

                {expression === 'grin' ? (
                  <g>
                    <path
                      d={`M ${-w * 0.68} ${cornerY + 0.5} Q 0 ${cornerY + 6.0} ${w * 0.68} ${cornerY + 0.5} Q 0 ${cornerY + 1.4} ${-w * 0.68} ${cornerY + 0.5} Z`}
                      fill="#691F35"
                    />
                    <path
                      d={`M ${-w * 0.52} ${cornerY + 0.7} Q 0 ${cornerY + 2.9} ${w * 0.52} ${cornerY + 0.7} Q 0 ${cornerY + 1.3} ${-w * 0.52} ${cornerY + 0.7} Z`}
                      fill="#FFFDFB"
                    />
                  </g>
                ) : (
                  <>
                    <path
                      d={`M ${-w + 1.4} ${cornerY + 0.15} C ${-w * 0.42} ${cornerY + 1.65} ${w * 0.42} ${cornerY + 1.65} ${w - 1.4} ${cornerY + (expression === 'wink' ? -0.4 : 0.15)}`}
                      fill="none"
                      stroke={innerSeamColor}
                      strokeWidth="1.35"
                      strokeLinecap="round"
                    />
                    <ellipse cx="0" cy={cornerY + 1.4} rx="2.8" ry="0.65" fill={innerSeamColor} opacity="0.72" />
                    <circle cx={-w + 0.9} cy={cornerY + 0.25} r="0.95" fill={innerSeamColor} opacity="0.68" />
                    <circle cx={w - 0.9} cy={cornerY + (expression === 'wink' ? -0.4 : 0.25)} r="0.95" fill={innerSeamColor} opacity="0.68" />
                  </>
                )}

                {/* Glass-Gloss Highlights (subtle when matte lipstick, high-shine when gloss overlay active) */}
                {lipOverlayObj.id !== 'none' && (
                  <>
                    <path
                      d={`M -6.4 ${lowerH * 0.42} Q -2.2 ${lowerH * 0.62} 1.4 ${lowerH * 0.44}`}
                      fill="none"
                      stroke={lipOverlayObj.tint !== 'transparent' ? lipOverlayObj.tint : '#FFFFFF'}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      opacity={Math.min(0.94, lipOverlayObj.opacity + 0.42)}
                    />
                    <ellipse cx="-3.8" cy={lowerH * 0.44} rx="3.2" ry="1.15" fill="#FFFFFF" opacity="0.92" />
                    <circle cx="4.1" cy={lowerH * 0.42} r="1.45" fill="#FFFFFF" opacity="0.9" />
                    <circle cx="-3.2" cy={upperPeak + 2.2} r="1.0" fill="#FFFFFF" opacity="0.64" />
                  </>
                )}

                {lipShape === 'playfulFangs' && (
                  <g stroke="#CBD5E1" strokeWidth="0.45" strokeLinejoin="round">
                    <polygon points="-5.8,0.4 -3.4,0.4 -4.6,4.4" fill="#FFFFFF" />
                    <polygon points="3.4,0.4 5.8,0.4 4.6,4.4" fill="#FFFFFF" />
                  </g>
                )}
                {lipShape === 'lipRingGlam' && (
                  <g>
                    <path d="M 5.4 2.8 C 8.6 6.2 8.6 9.4 5.4 8.9" fill="none" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
                    <path d="M 5.4 2.8 C 8.6 6.2 8.6 9.4 5.4 8.9" fill="none" stroke="#F8FAFC" strokeWidth="1.05" strokeLinecap="round" />
                  </g>
                )}
              </>
            );
          })()}
        </g>

        {/* 5. OPTIONAL FACIAL OVERLAYS: HIGHRISE STACKED GRADIENT BLUSH & FRECKLES (strictly above base features, below hair_front!) */}
        {blushStyle === 'rosyApple' && (
          <g>
            <ellipse cx={leftEyeX - 5} cy={195} rx="21" ry="12.5" fill={`url(#${uid}_blushRosy)`} />
            <ellipse cx={leftEyeX - 4} cy={194} rx="12" ry="7.2" fill={`url(#${uid}_blushRosy)`} opacity="0.62" />
            <ellipse cx={rightEyeX + 4} cy={195} rx="19" ry="11.5" fill={`url(#${uid}_blushRosy)`} />
            <ellipse cx={rightEyeX + 3} cy={194} rx="11" ry="6.8" fill={`url(#${uid}_blushRosy)`} opacity="0.6" />
          </g>
        )}
        {blushStyle === 'sunKissed' && (
          <g>
            <ellipse cx={leftEyeX - 4} cy={193} rx="20" ry="10.5" fill={`url(#${uid}_blushCoral)`} />
            <ellipse cx={fx} cy={192} rx="17" ry="6.5" fill={`url(#${uid}_blushCoral)`} opacity="0.72" />
            <ellipse cx={rightEyeX + 3} cy={193} rx="18" ry="10" fill={`url(#${uid}_blushCoral)`} />
          </g>
        )}
        {blushStyle === 'igariDoll' && (
          <g>
            <ellipse cx={leftEyeX - 1} cy={189} rx="19" ry="9.5" fill={`url(#${uid}_blushIgari)`} />
            <ellipse cx={leftEyeX - 1} cy={188.5} rx="11" ry="5.6" fill={`url(#${uid}_blushIgari)`} opacity="0.65" />
            <ellipse cx={rightEyeX + 1} cy={189} rx="17.5" ry="9.2" fill={`url(#${uid}_blushIgari)`} />
            <ellipse cx={rightEyeX + 1} cy={188.5} rx="10" ry="5.4" fill={`url(#${uid}_blushIgari)`} opacity="0.62" />
          </g>
        )}
        {blushStyle === 'runwaySculpt' && (
          <g>
            <ellipse cx={leftEyeX - 9} cy={199} rx="18" ry="11" fill={`url(#${uid}_blushContour)`} />
            <ellipse cx={rightEyeX + 8} cy={199} rx="16" ry="10.5" fill={`url(#${uid}_blushContour)`} />
            <ellipse cx={leftEyeX - 7} cy={190} rx="7.5" ry="2.6" fill="#FFF9E6" opacity="0.54" />
            <ellipse cx={rightEyeX + 6} cy={190} rx="6.6" ry="2.4" fill="#FFF9E6" opacity="0.5" />
          </g>
        )}
        {blushStyle === 'glassPearl' && (
          <g>
            <ellipse cx={leftEyeX - 4} cy={193} rx="19" ry="10" fill={`url(#${uid}_blushPearl)`} />
            <ellipse cx={leftEyeX - 6} cy={189} rx="7.2" ry="2.5" fill="#FFFFFF" opacity="0.68" />
            <ellipse cx={rightEyeX + 3} cy={193} rx="17" ry="9.5" fill={`url(#${uid}_blushPearl)`} />
            <ellipse cx={rightEyeX + 5} cy={189} rx="6.4" ry="2.3" fill="#FFFFFF" opacity="0.64" />
          </g>
        )}

        {/* Subtle front-top-left cheekbone radiance (only when styled with blush or eye makeup) */}
        {(blushStyle !== 'clean' || !isBareEye) && (
          <ellipse cx={leftEyeX - 7} cy={191} rx="5.2" ry="2.0" fill="#FFFBF8" opacity="0.34" />
        )}

        {/* FACE ART, STICKERS, FRECKLES & PIERCINGS */}
        {faceAccent === 'freckles' && (
          <g fill="#9A5B3D" opacity="0.54">
            {[-29, -23, -17, -25, -19, 17, 23, 29, 19, 25, -4, 0.5, 5].map((dx, i) => (
              <circle key={i} cx={fx + dx} cy={193 + (i % 3) * 2.6} r={i % 2 === 0 ? 1.05 : 0.85} />
            ))}
          </g>
        )}
        {faceAccent === 'beautyMark' && <circle cx={leftEyeX - 3} cy={196} r="1.65" fill="#2E1B24" />}
        {faceAccent === 'holoStickers' && (
          <g>
            <path d={`M ${leftEyeX - 14} 191 l 2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z`} fill="#E9D5FF" />
            <path d={`M ${rightEyeX + 12} 191 l 2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z`} fill="#BAE6FD" />
          </g>
        )}
        {faceAccent === 'cheekBandage' && (
          <g transform={`translate(${rightEyeX + 7}, 198) rotate(-14)`}>
            <rect x="-12" y="-4.5" width="24" height="9" rx="4" fill="#FBCFE8" />
            <circle cx="0" cy="0" r="2.3" fill="#FEF08A" />
          </g>
        )}
        {faceAccent === 'pearlGems' && (
          <g fill="#FFFFFF">
            <circle cx={leftEyeX - 16} cy={176} r="2.2" />
            <circle cx={leftEyeX - 18} cy={182} r="1.7" />
            <circle cx={rightEyeX + 16} cy={176} r="2.2" />
            <circle cx={rightEyeX + 18} cy={182} r="1.7" />
          </g>
        )}
        {faceAccent === 'glitterTears' && (
          <g fill="#67E8F9" opacity="0.9">
            <circle cx={leftEyeX} cy={190} r="2.1" />
            <circle cx={leftEyeX - 1.2} cy={196} r="1.6" />
            <circle cx={leftEyeX + 1.2} cy={201} r="1.3" />
            <circle cx={rightEyeX} cy={190} r="2.1" />
            <circle cx={rightEyeX + 1.2} cy={196} r="1.6" />
            <circle cx={rightEyeX - 1.2} cy={201} r="1.3" />
          </g>
        )}
        {faceAccent === 'butterflyTattoo' && (
          <g transform={`translate(${rightEyeX + 9}, 196) scale(0.88)`}>
            <path d="M 0 0 C -8 -7 -11 2 -2 5 C -8 8 -4 12 0 6 C 4 12 8 8 2 5 C 11 2 8 -7 0 0 Z" fill="#A78BFA" />
          </g>
        )}
        {faceAccent === 'septumStud' && (
          <g fill="#E2E8F0">
            <circle cx={leftEyeX - 12} cy={192} r="1.8" />
            <circle cx={leftEyeX - 7} cy={196} r="1.5" />
          </g>
        )}
        {faceAccent === 'lipBrowPiercing' && (
          <g fill="#CBD5E1">
            <line x1={leftEyeX - 12} y1={148} x2={leftEyeX - 11} y2={160} stroke="#94A3B8" strokeWidth="1.6" />
            <circle cx={leftEyeX - 12} cy={148} r="1.8" />
            <circle cx={leftEyeX - 11} cy={160} r="1.8" />
          </g>
        )}
      </g>
    );
  };

  // =========================================================================
  // OFFICIAL HIGHRISE CHIBI PAPER-DOLL BASE BODY, HANDS & STARTER LOUNGEWEAR
  // Exact 1:3.4 proportions matching official Highrise blank starter across all 4 views!
  // =========================================================================
  const upperGarments = hasFullBody ? resolvedBySlot.fullBody : resolvedBySlot.top;
  const explicitFullSleeveRe =
    /(long[- ]?sleeve|puff[- ]?sleeve|bell[- ]?sleeve|bishop[- ]?sleeve|balloon[- ]?sleeve|lantern[- ]?sleeve|blouse|coat|jacket|cardigan|sweater|hoodie|pullover|knit|cloak|cape|robe|kimono|trench|parka|duster|bolero|shrug|tunic|gown|sweatshirt|flannel|blazer|windbreaker|turtleneck|sleeved)/;
  const explicitBareOrShortArmRe =
    /(sleeveless|strapless|tank|tube|camisole|slip|bikini|bra|corset|bustier|bodice|halter|overall|dungaree|spaghetti|sundress|vest|pinafore|apron|t-shirt|tee\b|polo|short[- ]?sleeve|cap[- ]?sleeve|crop[- ]?top|romper)/;

  const isGarmentFullSleeved = (eq: ResolvedEquip) => {
    const desc = `${eq.item.name} ${eq.item.silhouetteName || ''}`.toLowerCase();
    if (explicitFullSleeveRe.test(desc)) return true;
    return !explicitBareOrShortArmRe.test(desc);
  };

  const hasSleevedUpper = upperGarments.some(isGarmentFullSleeved);
  // Highrise HQ limb-masking rule: whenever a painted 4-angle sleeved garment PNG is loaded,
  // hide the rigid bare base-body arms so elbows/forearms/hands NEVER poke sideways through painted sleeves!
  const hasPaintedFullSleevedUpper = upperGarments.some(
    (eq) => Boolean(getLayerPngForEquip(eq)) && isGarmentFullSleeved(eq)
  );

  const nailShape = look.nailShape ?? 'almond';
  const activePose = look.pose ?? 'classic';

  // Highrise HQ Dramatic Hybrid Pose Rig Transforms
  // 1) Whole-body stance uses cohesive rotate + hip-pop skewX + translate so garments move cleanly
  //    with the avatar silhouette.
  // 2) Head/Face/Eyewear/Hair/Hat counter-tilt in lockstep around the neck joint (180, 252).
  // 3) Arms AND clothing sleeves (painted PNGs via shoulder-pivot clipPaths + SVG fallbacks)
  //    articulate together around exact shoulder joints (140, 272) and (220, 272) in EVERY pose!
  const poseRig = (() => {
    switch (activePose) {
      case 'runway':
        return {
          body: 'translate(16, -2) rotate(-8.5 180 578) skewX(6.5)',
          head: 'translate(-5, -2) rotate(12 180 252)',
          leftArm: 'rotate(22 140 272)',
          rightArm: 'rotate(-26 220 272)',
          sideArm: 'rotate(-16 174 276)',
          isFloating: false,
        };
      case 'cuteTilt':
        return {
          body: 'translate(-10, 3) rotate(7.5 180 578) skewX(-3.8)',
          head: 'translate(4, 2) rotate(-17.5 180 252)',
          leftArm: 'rotate(-22 140 272)',
          rightArm: 'rotate(22 220 272)',
          sideArm: 'rotate(14 174 276)',
          isFloating: false,
        };
      case 'handOnHip':
        return {
          body: 'translate(-18, 2) rotate(9.5 180 578) skewX(-7.5)',
          head: 'translate(6, -3) rotate(-13.5 180 252)',
          leftArm: 'rotate(30 140 272)',
          rightArm: 'rotate(-34 220 272)',
          sideArm: 'rotate(-22 174 276)',
          isFloating: false,
        };
      case 'dreamyFloat':
        return {
          body: 'translate(6, -46) rotate(-10.5 180 340) skewX(3.5)',
          head: 'translate(2, -2) rotate(-11.5 180 252)',
          leftArm: 'rotate(38 140 272)',
          rightArm: 'rotate(-40 220 272)',
          sideArm: 'rotate(-28 174 276)',
          isFloating: true,
        };
      case 'wave':
        return {
          body: 'translate(-12, -3) rotate(-8 180 578) skewX(4.2)',
          head: 'translate(-3, -1) rotate(14 180 252)',
          leftArm: 'rotate(16 140 272)',
          rightArm: 'rotate(-106 220 272)',
          sideArm: 'rotate(-82 174 276)',
          isFloating: false,
        };
      case 'classic':
      default:
        return {
          body: 'translate(0, 0)',
          head: 'translate(0, 0)',
          leftArm: 'rotate(0 140 272)',
          rightArm: 'rotate(0 220 272)',
          sideArm: 'rotate(0 174 276)',
          isFloating: false,
        };
    }
  })();

  const leftArmTransform = poseRig.leftArm;
  const rightArmTransform = poseRig.rightArm;
  const sideArmTransform = poseRig.sideArm;
  const poseTransitionStyle: React.CSSProperties = {
    transition: 'transform 0.42s cubic-bezier(0.34, 1.38, 0.64, 1)',
  };

  // Classic stance renders 4-sided wearable Hands & Nails <image> layers;
  // dynamic poses render articulated inline hands inside each rotating arm group so hands & sleeves move as one!
  const useWearableHandsItemLayer = activePose === 'classic';

  const renderWearableHandsAndNailsItemLayer = () => (
    <g style={{ pointerEvents: 'none' }}>
      <image
        href={wearableHandsHref}
        x={0}
        y={0}
        width={360}
        height={640}
        preserveAspectRatio="none"
      />
      {!isBack && wearableNailsHref && (
        <image
          href={wearableNailsHref}
          x={0}
          y={0}
          width={360}
          height={640}
          preserveAspectRatio="none"
        />
      )}
    </g>
  );

  // Articulated 4-sided Highrise fashion-doll hand + manicured nails for raised-arm non-classic poses
  const renderHighriseHand = (
    hx: number,
    hy: number,
    sideSign: -1 | 1,
    fillHex: string,
    handView: HandSideView
  ) => {
    if (useWearableHandsItemLayer) return null;
    const { handMarkup, nailsMarkup } = buildArticulatedHandMarkup(
      hx,
      hy,
      sideSign,
      handView,
      fillHex,
      skinBase,
      nailShape,
      nailStyle
    );
    return (
      <g
        dangerouslySetInnerHTML={{
          __html: `${handMarkup}${nailsMarkup}`,
        }}
      />
    );
  };

  // Neutral Flat-Chest Starter Loungewear (clean flat cotton tee + base shorts; hidden once clothing is equipped)
  const renderStarterLoungewear = (mode: 'front' | 'threeQuarter' | 'side' | 'back') => {
    if (hasFullBody || (hasTop && hasBottom)) return null;
    const teeFill = '#F6F4F0';
    const teeShade = '#E4DFD8';
    const teeStroke = '#6E645E';

    const renderFlatStarterTee = () => {
      if (mode === 'side') {
        return (
          <g>
            {/* Flat neutral side-profile cotton tee (straight chest front, zero bust contour) */}
            <path
              d="M 164 263 C 176 260 192 264 198 274 C 201 298 201 324 199 354 Q 178 360 150 354 C 149 324 150 292 164 263 Z"
              fill={teeFill}
              stroke={teeStroke}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M 164 264 C 153 292 151 324 152 353 L 166 355 C 163 324 164 292 172 266 Z"
              fill={teeShade}
              opacity="0.72"
            />
            <path
              d="M 152 349 Q 178 355 198 349"
              fill="none"
              stroke={teeStroke}
              strokeWidth="0.9"
              strokeDasharray="2.5 2"
              opacity="0.5"
            />
          </g>
        );
      }

      if (mode === 'threeQuarter') {
        return (
          <g>
            {/* Flat neutral 3/4 cotton crewneck tee (smooth chest, zero bust shading) */}
            <path
              d="M 138 267 C 146 261 158 259 166 262 Q 181 273 196 262 C 204 259 213 261 219 267 L 226 289 L 214 294 L 212 355 Q 180 362 146 355 L 144 294 L 130 290 Z"
              fill={teeFill}
              stroke={teeStroke}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M 139 268 L 132 289 L 145 293 L 147 354 L 161 356 L 159 292 L 154 266 Z"
              fill={teeShade}
              opacity="0.65"
            />
            {/* Clean crewneck rib collar & hem stitch */}
            <path
              d="M 164 262 Q 181 275 198 262"
              fill="none"
              stroke={teeStroke}
              strokeWidth="1.35"
              strokeLinecap="round"
            />
            <path
              d="M 148 350 Q 180 356 211 350"
              fill="none"
              stroke={teeStroke}
              strokeWidth="0.9"
              strokeDasharray="2.5 2"
              opacity="0.5"
            />
          </g>
        );
      }

      const isBackTee = mode === 'back';
      return (
        <g>
          {/* Flat neutral symmetrical front/back cotton tee (smooth chest, zero bust shading) */}
          <path
            d={
              isBackTee
                ? 'M 139 267 C 148 260 158 259 166 261 Q 180 266 194 261 C 202 259 212 260 221 267 L 228 290 L 215 294 L 213 355 Q 180 361 147 355 L 145 294 L 132 290 Z'
                : 'M 139 267 C 148 260 158 259 166 262 Q 180 274 194 262 C 202 259 212 260 221 267 L 228 290 L 215 294 L 213 355 Q 180 361 147 355 L 145 294 L 132 290 Z'
            }
            fill={teeFill}
            stroke={teeStroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M 140 268 L 133 289 L 146 293 L 148 354 L 160 356 L 158 292 L 154 266 Z"
            fill={teeShade}
            opacity="0.6"
          />
          <path
            d={isBackTee ? 'M 164 261 Q 180 268 196 261' : 'M 164 262 Q 180 276 196 262'}
            fill="none"
            stroke={teeStroke}
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <path
            d="M 149 350 Q 180 356 211 350"
            fill="none"
            stroke={teeStroke}
            strokeWidth="0.9"
            strokeDasharray="2.5 2"
            opacity="0.5"
          />
        </g>
      );
    };

    return (
      <g className="item-true-color" data-true-color="true">
        {!hasBottom && (
          <image
            href={`/sprites/base_underwear/bottom_${mode}.png`}
            x={-140}
            y={0}
            width={640}
            height={640}
            preserveAspectRatio="xMidYMid meet"
          />
        )}
        {!hasTop && renderFlatStarterTee()}
      </g>
    );
  };

  const renderSideNearArm = () => (
    <g transform={sideArmTransform} style={poseTransitionStyle}>
      <path
        d="M 166 274 C 160 314 162 356 170 398 C 172 406 184 406 186 396 C 184 356 184 316 184 282 C 184 268 168 266 166 274 Z"
        fill={skinLit}
        stroke={skinContour}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M 167 275 C 161 314 163 356 171 397 L 176 397 C 170 356 170 316 174 276 Z"
        fill={skinCel}
      />
      {renderHighriseHand(178, 399, 1, skinLit, 'sideProfile')}
    </g>
  );

  const renderHeadShell = () => {
    if (isSide) {
      return (
        <g>
          {/* LARGE SMOOTH HIGHRISE CHIBI SIDE-PROFILE HEAD (y: 66..244) */}
          <path
            d="M 110 150 C 110 74 206 60 232 118 C 238 136 238 166 238 180 L 246 192 C 248 196 244 200 238 200 L 238 209 C 243 213 242 218 237 220 C 240 223 238 228 233 230 C 230 238 224 243 212 244 C 170 245 110 218 110 150 Z"
            fill={skinLit}
            stroke={skinContour}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M 111 150 C 111 76 205 62 231 118 C 212 104 180 100 156 116 C 138 128 132 152 134 176 C 118 172 111 164 111 150 Z"
            fill={skinScalp}
            opacity="0.46"
          />
          <path
            d="M 113 162 C 119 214 166 241 212 243 C 222 242 228 237 231 232 C 194 234 146 216 130 176 Z"
            fill={skinCel}
            opacity="0.72"
          />
          <path
            d="M 156 182 C 146 182 144 204 156 212 C 166 214 170 202 168 192 C 166 184 162 182 156 182 Z"
            fill={skinLit}
            stroke={skinContour}
            strokeWidth="1.55"
            strokeLinejoin="round"
          />
          <path
            d="M 156 188 C 151 191 151 202 158 206 C 162 204 162 194 156 188 Z"
            fill={skinCel}
          />
        </g>
      );
    }

    if (isThreeQuarter) {
      return (
        <g>
          {/* Prominent Cute Left Ear with Crisp Warm Contour & Inner-Ear Cel Shading */}
          <path
            d="M 116 178 C 102 178 100 202 116 212 C 124 214 128 206 126 196 C 124 186 122 178 116 178 Z"
            fill={skinLit}
            stroke={skinContour}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M 116 184 C 108 186 108 200 117 206 C 122 204 122 192 116 184 Z"
            fill={skinCel}
          />
          <path
            d="M 116 190 C 112 193 113 198 117 200 Z"
            fill={skinDeep}
            opacity="0.55"
          />

          {/* LARGE SMOOTH EGG-OVAL HIGHRISE 3/4 HEAD (y: 66..244, exact reference match!) */}
          <path
            d="M 110 148 C 110 74 238 68 244 140 C 248 192 224 238 190 244 C 146 244 110 206 110 148 Z"
            fill={skinLit}
            stroke={skinContour}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M 111 148 C 111 76 237 70 243 140 C 241 122 232 104 212 94 C 180 82 140 94 134 134 C 132 156 138 182 144 196 C 122 192 111 174 111 148 Z"
            fill={skinScalp}
            opacity="0.46"
          />
          <path
            d="M 112 162 C 116 208 150 241 190 243 C 198 242 206 239 212 236 C 176 236 142 214 130 176 Z"
            fill={skinCel}
            opacity="0.7"
          />
        </g>
      );
    }

    return (
      <g>
        {/* Cute Symmetrical Chibi Ears with Warm Contour */}
        <path
          d="M 114 178 C 100 178 100 202 114 212 C 122 214 124 204 122 194 Z"
          fill={skinLit}
          stroke={skinContour}
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
        <path d="M 114 185 C 107 188 108 200 115 205 Z" fill={skinCel} />
        <path
          d="M 246 178 C 260 178 260 202 246 212 C 238 214 236 204 238 194 Z"
          fill={skinLit}
          stroke={skinContour}
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
        <path d="M 246 185 C 253 188 252 200 245 205 Z" fill={skinCel} />

        {/* LARGE SMOOTH EGG-OVAL HIGHRISE CHIBI HEAD (y: 66..244) */}
        <path
          d="M 112 148 C 112 68 248 68 248 148 C 248 206 220 242 180 244 C 140 242 112 206 112 148 Z"
          fill={skinLit}
          stroke={skinContour}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {isBack ? (
          <path
            d="M 113 148 C 113 94 138 72 164 69 C 134 86 124 126 130 172 C 138 212 168 234 216 234 C 202 241 192 243 180 243 C 140 241 113 206 113 148 Z"
            fill={skinCel}
            opacity="0.72"
          />
        ) : (
          <>
            <path
              d="M 113 148 C 113 70 247 70 247 148 C 243 120 222 96 180 94 C 138 96 117 120 113 148 Z"
              fill={skinScalp}
              opacity="0.44"
            />
            <path
              d="M 113 152 C 117 206 144 241 180 243 C 188 243 196 241 202 239 C 166 237 136 212 126 168 Z"
              fill={skinCel}
              opacity="0.65"
            />
          </>
        )}
        {!isBack && (
          <path
            d="M 224 122 C 234 140 236 162 230 182"
            stroke={skinHighlight}
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.38"
            fill="none"
          />
        )}
      </g>
    );
  };

  const renderBodyTorsoAndLegs = (omitSideNearArm = false) => {
    // -----------------------------------------------------------------------
    // 1. TRUE RIGHT-FACING SIDE PROFILE HIGHRISE CHIBI BODY (90° →)
    // -----------------------------------------------------------------------
    if (isSide) {
      return (
        <g>
          {/* Far/Back Leg (Receded warm tone + warm contour) */}
          <path
            d="M 178 392 C 174 446 178 502 182 554 C 182 566 192 574 214 574 C 222 574 222 564 210 558 C 202 554 200 546 200 536 C 204 494 202 444 196 394 Z"
            fill={skinFarLimb}
            stroke={skinContour}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />

          {/* Near/Front Profile Chibi Leg (Cute sculpted calf & rounded oval foot pointing right!) */}
          <path
            d="M 162 390 C 154 444 156 498 164 556 C 164 570 164 580 182 580 L 206 580 C 216 580 216 570 202 564 C 192 560 188 552 188 542 C 196 496 196 444 188 392 Z"
            fill={skinLit}
            stroke={skinContour}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M 163 392 C 156 444 158 498 165 555 L 175 555 C 169 498 169 446 175 393 Z"
            fill={skinCel}
          />

          {/* Compact Neutral Flat-Chest Side-Profile Chibi Torso */}
          <path
            d="M 166 262 C 182 260 195 267 199 284 C 201 302 201 320 197 338 C 202 358 204 382 197 396 C 188 408 160 408 150 396 C 144 378 148 358 156 338 C 150 314 152 282 166 262 Z"
            fill={skinLit}
            stroke={skinContour}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M 166 263 C 155 282 151 314 157 338 C 149 358 145 378 151 395 C 158 403 166 405 172 405 C 162 384 164 358 168 338 C 164 312 166 284 174 265 Z"
            fill={skinCel}
          />

          {/* Compact Chibi Neck */}
          <path
            d="M 164 234 L 164 268 C 174 274 188 274 194 266 L 194 234 Z"
            fill={skinLit}
            stroke={skinContour}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path d="M 165 236 L 193 236 L 193 252 Q 178 260 165 252 Z" fill={skinCel} />
          <path d="M 168 240 Q 182 248 193 240 L 193 247 Q 182 254 168 247 Z" fill={skinDeep} opacity="0.55" />

          {/* Starter Loungewear */}
          {renderStarterLoungewear('side')}

          {/* Near/Front Side-Profile Arm (bare upper arm hidden under painted sleeves, hands still peek from cuffs!) */}
          {!omitSideNearArm &&
            (!hasPaintedFullSleevedUpper ? (
              renderSideNearArm()
            ) : (
              <g transform={sideArmTransform} style={poseTransitionStyle}>
                {renderHighriseHand(178, 399, 1, skinLit, 'sideProfile')}
              </g>
            ))}
        </g>
      );
    }

    // -----------------------------------------------------------------------
    // 2. SIGNATURE OFFICIAL HIGHRISE 3/4 RIGHT (~30°) CHIBI DOLL
    // Faithfully matches highrise_blank_canvas_doll_4views.png proportions, cel planes & warm contours!
    // -----------------------------------------------------------------------
    if (isThreeQuarter) {
      return (
        <g>
          {/* Rear Right Arm (bare upper arm hidden under painted sleeves, manicured hand peeks neatly below cuff) */}
          <g transform={rightArmTransform} style={poseTransitionStyle}>
            {!hasPaintedFullSleevedUpper && (
              <>
                <path
                  d="M 214 274 C 226 306 238 352 246 392 C 248 400 238 402 234 394 C 224 358 212 316 204 290 Z"
                  fill={skinFarLimb}
                  stroke={skinContour}
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path
                  d="M 210 286 C 218 320 228 358 236 394 L 241 394 C 232 356 222 318 214 282 Z"
                  fill={skinCel}
                  opacity="0.58"
                />
              </>
            )}
            {renderHighriseHand(240, 394, 1, skinFarLimb, 'threeQuarterFar')}
          </g>

          {/* Rear Right Chibi Leg (Slightly back/higher foot matching Highrise 3/4 perspective!) */}
          <path
            d="M 210 388 C 214 432 212 468 206 498 C 202 518 204 540 204 554 C 202 564 218 572 232 568 C 238 566 236 558 224 552 C 218 548 216 540 216 530 C 222 496 226 446 220 392 Z"
            fill={skinFarLimb}
            stroke={skinContour}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M 207 396 C 203 440 203 494 205 552 L 211 550 C 209 494 211 442 215 396 Z"
            fill={skinCel}
          />

          {/* Front Left Chibi Leg (Forward, smooth sculpted calf & cute rounded-oval foot!) */}
          <path
            d="M 142 388 C 138 438 142 478 146 508 C 144 528 146 548 146 564 C 144 576 164 584 180 578 C 186 575 184 566 170 560 C 164 556 162 548 164 538 C 172 498 176 446 178 394 Z"
            fill={skinLit}
            stroke={skinContour}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Crisp Highrise flat cel shadow along inner/left front leg */}
          <path
            d="M 143 390 C 139 438 143 478 147 508 C 145 528 147 548 147 563 L 155 561 C 155 544 153 522 155 504 C 151 472 149 434 153 391 Z"
            fill={skinCel}
          />
          <path
            d="M 171 396 C 167 446 165 496 159 544 L 163 542 C 171 496 175 446 177 394 Z"
            fill={skinCel}
            opacity="0.52"
          />

          {/* Compact Neutral Flat-Chest 3/4 Highrise Torso */}
          <path
            d="M 138 268 C 154 258 206 258 218 268 C 221 290 217 314 210 336 C 218 358 224 378 218 398 C 204 410 156 410 142 398 C 136 378 144 358 152 336 C 143 314 136 290 138 268 Z"
            fill={skinLit}
            stroke={skinContour}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Crisp flat cel shadows on left waist/rib & lower right hip (zero bust crease) */}
          <path
            d="M 139 269 C 136 290 143 314 153 336 C 145 358 137 378 143 397 C 149 401 155 403 160 404 C 152 382 156 358 162 336 C 154 312 148 288 150 269 Z"
            fill={skinCel}
          />
          <path
            d="M 215 358 C 211 380 198 396 172 404 C 194 408 210 406 217 397 C 221 384 221 370 215 358 Z"
            fill={skinCel}
            opacity="0.72"
          />
          {/* Cute Highrise navel dimple */}
          <ellipse cx="188" cy="356" rx="2.5" ry="4.2" fill={skinCel} opacity="0.82" />
          <ellipse cx="187.5" cy="356" rx="1.1" ry="2.0" fill={skinDeep} opacity="0.45" />

          {/* Short Slender Neck & Crisp Collarbone Plane */}
          <path
            d="M 164 234 L 164 268 C 174 276 190 276 196 268 L 196 234 Z"
            fill={skinLit}
            stroke={skinContour}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path d="M 165 236 L 195 236 L 195 254 Q 180 264 165 254 Z" fill={skinCel} />
          <path d="M 166 240 Q 182 252 195 242 L 195 248 Q 182 258 166 248 Z" fill={skinDeep} opacity="0.45" />
          <path d="M 152 272 Q 170 278 184 274 Q 198 278 210 270 Q 196 282 184 280 Q 168 282 152 272 Z" fill={skinCel} opacity="0.72" />

          {/* Cozy Starter Loungewear (hidden whenever top/bottom/fullBody are equipped) */}
          {renderStarterLoungewear('threeQuarter')}

          {/* Front Left Outward-Angled Arm & Hand (bare upper arm hidden under painted sleeves, hand peeks neatly from cuff) */}
          <g transform={leftArmTransform} style={poseTransitionStyle}>
            {!hasPaintedFullSleevedUpper && (
              <>
                <path
                  d="M 138 272 C 124 308 112 356 102 398 C 100 406 110 408 114 400 C 124 362 136 320 148 290 Z"
                  fill={skinLit}
                  stroke={skinContour}
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
                {/* Crisp inner arm cel shadow */}
                <path
                  d="M 142 288 C 132 320 120 360 110 399 L 114 399 C 124 362 136 320 147 290 Z"
                  fill={skinCel}
                  opacity="0.7"
                />
              </>
            )}
            {renderHighriseHand(108, 400, -1, skinLit, 'threeQuarterNear')}
          </g>
        </g>
      );
    }

    // -----------------------------------------------------------------------
    // 3. FRONT (0°) AND BACK (180°) OFFICIAL HIGHRISE CHIBI SYMMETRICAL DOLL
    // Back view faithfully mirrors highrise_blank_canvas_doll_4views.png!
    // -----------------------------------------------------------------------
    return (
      <g>
        {/* Left & Right Compact Sculpted Chibi Legs & Rounded-Oval Feet */}
        <path
          d="M 142 388 C 138 438 140 478 144 508 C 142 528 144 548 144 564 C 140 576 156 582 168 578 C 174 575 172 566 164 560 C 160 554 160 546 162 536 C 168 496 172 446 174 394 Z"
          fill={skinLit}
          stroke={skinContour}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M 218 388 C 222 438 220 478 216 508 C 218 528 216 548 216 564 C 220 576 204 582 192 578 C 186 575 188 566 196 560 C 200 554 200 546 198 536 C 192 496 188 446 186 394 Z"
          fill={skinLit}
          stroke={skinContour}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Crisp Highrise cel shadow planes along inner & left legs */}
        <path
          d="M 143 390 C 139 438 141 478 145 508 L 153 508 C 149 476 149 438 153 391 Z"
          fill={skinCel}
        />
        <path
          d="M 164 394 C 162 446 160 496 156 544 L 162 544 C 168 496 172 446 173 394 Z"
          fill={skinCel}
          opacity="0.58"
        />
        <path
          d="M 187 394 C 189 446 193 496 198 544 L 204 544 C 198 496 196 446 194 394 Z"
          fill={skinCel}
          opacity="0.65"
        />
        {isBack && (
          <g fill={skinCel} opacity="0.55">
            <ellipse cx="154" cy="482" rx="7" ry="3.2" />
            <ellipse cx="206" cy="482" rx="7" ry="3.2" />
          </g>
        )}

        {/* Left & Right Bare Base-Body Arms (bare upper arm hidden under painted sleeves, manicured hands peek neatly from cuffs) */}
        <g transform={leftArmTransform} style={poseTransitionStyle}>
          {!hasPaintedFullSleevedUpper && (
            <>
              <path
                d="M 138 272 C 122 308 110 356 100 398 C 98 406 108 408 112 400 C 122 362 134 320 148 290 Z"
                fill={skinLit}
                stroke={skinContour}
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path
                d="M 142 288 C 130 320 118 360 108 399 L 112 399 C 122 362 134 320 147 290 Z"
                fill={skinCel}
                opacity="0.65"
              />
            </>
          )}
          {renderHighriseHand(106, 400, -1, skinLit, isBack ? 'backDorsal' : 'frontPalm')}
        </g>

        <g transform={rightArmTransform} style={poseTransitionStyle}>
          {!hasPaintedFullSleevedUpper && (
            <>
              <path
                d="M 222 272 C 238 308 250 356 260 398 C 262 406 252 408 248 400 C 238 362 226 320 212 290 Z"
                fill={skinLit}
                stroke={skinContour}
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path
                d="M 218 288 C 230 320 242 360 252 399 L 248 399 C 238 362 226 320 213 290 Z"
                fill={skinCel}
                opacity="0.5"
              />
            </>
          )}
          {renderHighriseHand(254, 400, 1, skinLit, isBack ? 'backDorsal' : 'frontPalm')}
        </g>

        {/* Compact Sculpted Chibi Torso, Waist & Hips */}
        <path
          d="M 140 268 C 156 258 204 258 220 268 C 226 288 220 314 210 336 C 218 358 224 378 218 398 C 204 410 156 410 142 398 C 136 378 142 358 150 336 C 140 314 134 288 140 268 Z"
          fill={skinLit}
          stroke={skinContour}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Crisp Highrise flat cel shadow planes on torso */}
        <path
          d="M 141 269 C 135 288 141 314 151 336 C 143 358 137 378 143 397 C 149 401 155 404 160 405 C 152 384 156 358 162 336 C 152 312 148 288 150 269 Z"
          fill={skinCel}
        />
        {isBack ? (
          /* Authentic Highrise Back Scapula & Spine Dimple Shading */
          <g>
            <path d="M 170 296 L 180 288 L 190 296 Q 180 294 170 296 Z" fill={skinCel} opacity="0.82" />
            <path d="M 180 310 C 178 326 179 342 180 356 C 182 342 182 326 180 310 Z" fill={skinCel} opacity="0.72" />
            <path d="M 144 394 Q 162 406 180 398 Q 198 406 216 394 Q 198 410 180 404 Q 162 410 144 394 Z" fill={skinCel} opacity="0.8" />
          </g>
        ) : (
          /* Neutral Flat-Chest Navel Dimple & Lower Hip Cel Shadow (zero bust crease) */
          <g>
            <ellipse cx="180" cy="356" rx="2.5" ry="4.2" fill={skinCel} opacity="0.82" />
            <ellipse cx="180" cy="356" rx="1.1" ry="2.0" fill={skinDeep} opacity="0.45" />
            <path d="M 146 394 Q 180 408 214 394 Q 204 409 180 409 Q 156 409 146 394 Z" fill={skinCel} opacity="0.58" />
          </g>
        )}

        {/* Compact Slender Neck & Collarbone / Nape Shadow */}
        <path
          d="M 164 234 L 164 268 C 174 276 186 276 196 268 L 196 234 Z"
          fill={skinLit}
          stroke={skinContour}
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
        <path d="M 165 236 L 195 236 L 195 254 Q 180 264 165 254 Z" fill={skinCel} />
        <path d="M 166 240 Q 180 252 194 240 L 194 247 Q 180 258 166 247 Z" fill={skinDeep} opacity="0.45" />
        {!isBack && (
          <path d="M 150 272 Q 168 278 180 274 Q 192 278 210 272 Q 194 282 180 280 Q 166 282 150 272 Z" fill={skinCel} opacity="0.68" />
        )}

        {/* Cozy Starter Loungewear (visible ONLY when empty!) */}
        {renderStarterLoungewear(isBack ? 'back' : 'front')}
      </g>
    );
  };

  // =========================================================================
  // CALIBRATED 4-ANGLE HIGHRISE CHIBI PAPER-DOLL ITEM LAYERS (ALL 10 SLOTS!)
  // Custom dyes & fabric stamps are composited at pixel level via dyeEngine.ts
  // =========================================================================
  // Ordered body clothing slots honoring Highrise Z-Index stack + custom Layer Order (supports tucked bottom over top!)
  const orderedBodySlots = useMemo(() => {
    const allowed: ItemCategory[] = ['shoes', 'bottom', 'top', 'fullBody', 'jewelry', 'bag'];
    const baseZ: Record<ItemCategory, number> = {
      shoes: HIGHRISE_Z_ORDER.shoes,
      bottom: HIGHRISE_Z_ORDER.pants,
      top: HIGHRISE_Z_ORDER.shirt,
      fullBody: HIGHRISE_Z_ORDER.dress,
      jewelry: 78,
      bag: HIGHRISE_Z_ORDER.bag,
      hat: HIGHRISE_Z_ORDER.hat,
      eyewear: 88,
      plushie: HIGHRISE_Z_ORDER.plushie,
      aura: HIGHRISE_Z_ORDER.aura,
      hair: 92,
      beauty: 93,
      trinket: 94,
    };
    if (layerOrder && layerOrder.length > 0) {
      const bodyOnly: ItemCategory[] = layerOrder.filter((s) => allowed.includes(s));
      allowed.forEach((req) => {
        if (!bodyOnly.includes(req)) bodyOnly.push(req);
      });
      return bodyOnly;
    }
    return [...allowed].sort((a, b) => baseZ[a] - baseZ[b]);
  }, [layerOrder]);

  // Smart Layer Clipping:
  // 1) When full-length pants/jeans/flares/cargos/maxi/jumpsuit drape OVER shoes/boots,
  //    smoothly mask the upper boot shaft inside the pant legs so cowboy/combat shafts never poke through!
  const shouldMaskBootShaftUnderPants = useMemo(() => {
    const shoeEq = resolvedBySlot.shoes[0];
    if (!shoeEq) return false;
    const shoesIdx = orderedBodySlots.indexOf('shoes');
    if (hasFullBody) {
      const fbEq = resolvedBySlot.fullBody[0];
      if (!fbEq) return false;
      const fbIdx = orderedBodySlots.indexOf('fullBody');
      const fbDesc = `${fbEq.item.name} ${fbEq.item.silhouetteName || ''}`.toLowerCase();
      const isFullLengthFb =
        fbEq.item.silhouetteIndex === 3 ||
        fbEq.item.silhouetteIndex === 5 ||
        /\b(jumpsuit|overalls|boilersuit|dungaree|gown|maxi|ballgown|floor)\b/.test(fbDesc);
      return fbIdx > shoesIdx && isFullLengthFb;
    }
    const botEq = resolvedBySlot.bottom[0];
    if (!botEq) return false;
    const botIdx = orderedBodySlots.indexOf('bottom');
    if (botIdx <= shoesIdx) return false;
    const botDesc = `${botEq.item.name} ${botEq.item.silhouetteName || ''}`.toLowerCase();
    const isShortOrSlim =
      /\b(short|shorts|mini|skort|bloomer|boxer|briefs|skinny|legging|tights|stocking|capri)\b/.test(
        botDesc
      );
    const isFullLengthPant =
      !isShortOrSlim &&
      (botEq.item.silhouetteIndex === 1 ||
        botEq.item.silhouetteIndex === 2 ||
        botEq.item.silhouetteIndex === 4 ||
        /\b(flare|flares|wide|palazzo|bell|maxi|culotte|baggy|cargo|sweatpant|jeans|denim|trouser|trousers|pants|slacks|chinos|straight|bootcut|jogger|relaxed|selvedge|linen|flannel|corduroy)\b/.test(
          botDesc
        ));
    return isFullLengthPant;
  }, [resolvedBySlot.shoes, resolvedBySlot.bottom, resolvedBySlot.fullBody, hasFullBody, orderedBodySlots]);

  // 2) When bottom (skirt/shorts/pants) is layered OVER top (tucked-in styling),
  //    neatly clip any lower untucked shirt hem beneath the waistband.
  const shouldMaskTopUnderBottom = useMemo(() => {
    if (hasFullBody) return false;
    if (resolvedBySlot.top.length === 0 || resolvedBySlot.bottom.length === 0) return false;
    return orderedBodySlots.indexOf('bottom') > orderedBodySlots.indexOf('top');
  }, [hasFullBody, resolvedBySlot.top.length, resolvedBySlot.bottom.length, orderedBodySlots]);

  const getCustomDyeFilterAttr = (_eq: ResolvedEquip) => undefined;

  const renderSlotLayer = (slot: ItemCategory) => {
    const items = resolvedBySlot[slot];
    if (items.length === 0) return null;

    switch (slot) {
      case 'aura': {
        return (
          <g key="slot_aura">
            {items.map((eq, idx) => {
              const png = getLayerPngForEquip(eq);
              if (png) {
                return (
                  <g key={eq.owned.instanceId} opacity={0.94}>
                    <ellipse
                      cx="180"
                      cy="312"
                      rx={165 + idx * 14}
                      ry={246 + idx * 10}
                      fill={`url(#${uid}_auraGlow_${idx})`}
                      opacity="0.34"
                    />
                    <image
                      href={png}
                      x="-150"
                      y="-12"
                      width="660"
                      height="660"
                      preserveAspectRatio="xMidYMid meet"
                      filter={getCustomDyeFilterAttr(eq)}
                      onError={() => markEquipImageBroken(eq, png)}
                    />
                  </g>
                );
              }
              const s = eq.item.silhouetteIndex % 6;
              return (
                <g key={eq.owned.instanceId} opacity={0.92}>
                  <ellipse
                    cx="180"
                    cy="312"
                    rx={160 + idx * 14}
                    ry={242 + idx * 10}
                    fill={`url(#${uid}_auraGlow_${idx})`}
                    opacity="0.44"
                  />
                  {s === 1 ? (
                    <g opacity="0.88">
                      <path d="M 152 292 C 82 224 38 260 62 324 C 78 354 118 348 152 324 Z" fill={eq.primary} />
                      <path d="M 208 292 C 278 224 322 260 298 324 C 282 354 242 348 208 324 Z" fill={eq.primary} />
                    </g>
                  ) : (
                    <g>
                      {[
                        { x: 56, y: 152, sc: 1.15 },
                        { x: 304, y: 170, sc: 1.05 },
                        { x: 48, y: 318, sc: 0.95 },
                        { x: 310, y: 336, sc: 1.2 },
                        { x: 74, y: 468, sc: 0.9 },
                        { x: 286, y: 478, sc: 1.0 },
                      ].map((pt, pIdx) => (
                        <g key={pIdx} transform={`translate(${pt.x}, ${pt.y}) scale(${pt.sc})`}>
                          <path
                            d="M 0 -11 L 3 -3 L 11 0 L 3 3 L 0 11 L -3 3 L -11 0 L -3 -3 Z"
                            fill={pIdx % 2 === 0 ? eq.highlight : eq.primary}
                          />
                        </g>
                      ))}
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        );
      }

      case 'shoes': {
        const eq = items[0];
        const png = getLayerPngForEquip(eq);
        const shoesMask = shouldMaskBootShaftUnderPants ? `url(#${uid}_bootTuckMask)` : undefined;
        if (png) {
          const rect = getLayerImageRect(eq);
          return (
            <g key="slot_shoes" mask={shoesMask}>
              <image
                href={png}
                x={rect.x}
                y={rect.y}
                width={rect.width}
                height={rect.height}
                preserveAspectRatio={rect.preserveAspectRatio}
                filter={getCustomDyeFilterAttr(eq)}
                onError={() => markEquipImageBroken(eq, png)}
              />
            </g>
          );
        }
        const s = eq.item.silhouetteIndex % 6;
        const fill = getFabricFill(eq);
        const shade = mixHex(eq.primary, '#1C0E1E', 0.28);
        const isBoot = s === 0 || s === 3;
        const isHiTop = s === 1;
        const isSlipper = s === 4;
        const soleFill = isHiTop ? '#FFFDFB' : eq.accent;

        if (isSide) {
          return (
            <g key="slot_shoes" mask={shoesMask}>
              <path
                d={
                  isBoot
                    ? 'M 156 504 L 192 504 L 200 558 L 218 568 C 223 576 216 584 202 584 L 160 584 C 154 584 154 570 156 558 Z'
                    : isHiTop
                      ? 'M 158 530 L 193 530 L 201 558 L 220 568 C 224 576 216 584 202 584 L 160 584 C 154 584 154 570 158 556 Z'
                      : 'M 158 548 L 192 548 L 200 562 L 218 570 C 222 578 214 584 200 584 L 160 584 C 154 584 154 570 158 560 Z'
                }
                fill={fill}
              />
              {isHiTop && (
                <>
                  <path d="M 157 530 Q 175 535 193 530 L 194 538 Q 175 543 157 538 Z" fill={eq.secondary} />
                  <path d="M 192 542 L 201 546 M 195 550 L 205 554 M 198 558 L 209 561" stroke="#FFFDFB" strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M 205 564 C 216 566 222 572 220 578 L 202 578 Z" fill="#FFFDFB" opacity="0.92" />
                </>
              )}
              <rect x="155" y="575" width="66" height="9" rx="4.5" fill={soleFill} />
              {isHiTop && <rect x="156" y="578" width="63" height="2.4" rx="1.2" fill={eq.accent} opacity="0.6" />}
            </g>
          );
        }

        if (isThreeQuarter) {
          // Exact 3/4 feet coordinates: back right foot (201..239, y: 528..573), front left foot (143..187, y: 536..584)
          const feet3Q = [
            { ax: 201, bx: 221, toeX: 239, topY: isBoot ? 496 : isHiTop ? 524 : 542, baseY: 572, scaleX: 0.94 },
            { ax: 143, bx: 167, toeX: 187, topY: isBoot ? 504 : isHiTop ? 530 : 548, baseY: 583, scaleX: 1.0 },
          ];
          return (
            <g key="slot_shoes" mask={shoesMask}>
              {feet3Q.map((ft, idx) => (
                <g key={idx}>
                  {/* Main 3/4 angled shoe body wrapping shin/ankle and pointing right-forward */}
                  <path
                    d={`M ${ft.ax} ${ft.topY} Q ${(ft.ax + ft.bx) / 2} ${ft.topY + 5} ${ft.bx} ${ft.topY} L ${ft.bx + 4} ${ft.baseY - 22} C ${ft.bx + 14} ${ft.baseY - 17} ${ft.toeX + 2} ${ft.baseY - 10} ${ft.toeX} ${ft.baseY - 3} C ${ft.toeX - 2} ${ft.baseY + 2} ${ft.toeX - 16} ${ft.baseY + 2} ${ft.ax + 12} ${ft.baseY + 2} C ${ft.ax - 2} ${ft.baseY + 2} ${ft.ax - 3} ${ft.baseY - 8} ${ft.ax - 1} ${ft.baseY - 18} Z`}
                    fill={fill}
                  />
                  {/* Left-side core shadow plane */}
                  <path
                    d={`M ${ft.ax} ${ft.topY} L ${ft.ax + 9} ${ft.topY + 3} L ${ft.ax + 10} ${ft.baseY + 1} C ${ft.ax - 1} ${ft.baseY + 1} ${ft.ax - 3} ${ft.baseY - 8} ${ft.ax - 1} ${ft.baseY - 18} Z`}
                    fill={shade}
                    opacity="0.34"
                  />
                  {/* Hi-Top Sneaker ankle cuff, laces, and rubber toe cap */}
                  {isHiTop && (
                    <>
                      <path
                        d={`M ${ft.ax - 1} ${ft.topY} Q ${(ft.ax + ft.bx) / 2} ${ft.topY + 6} ${ft.bx + 1} ${ft.topY} L ${ft.bx + 2} ${ft.topY + 9} Q ${(ft.ax + ft.bx) / 2} ${ft.topY + 15} ${ft.ax - 1} ${ft.topY + 9} Z`}
                        fill={eq.secondary}
                      />
                      <path
                        d={`M ${ft.ax + 10} ${ft.topY + 14} L ${ft.bx + 2} ${ft.topY + 16} M ${ft.ax + 11} ${ft.topY + 21} L ${ft.bx + 4} ${ft.topY + 23} M ${ft.ax + 13} ${ft.topY + 28} L ${ft.bx + 7} ${ft.topY + 30}`}
                        stroke="#FFFDFB"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                      />
                      <path
                        d={`M ${ft.toeX - 16} ${ft.baseY - 13} C ${ft.toeX - 6} ${ft.baseY - 14} ${ft.toeX + 1} ${ft.baseY - 9} ${ft.toeX} ${ft.baseY - 3} L ${ft.toeX - 15} ${ft.baseY - 3} Z`}
                        fill="#FFFDFB"
                        opacity="0.94"
                      />
                    </>
                  )}
                  {isSlipper && (
                    <ellipse cx={(ft.ax + ft.toeX) / 2} cy={ft.topY + 4} rx={14 * ft.scaleX} ry="5.5" fill={eq.secondary} />
                  )}
                  {/* Chunky 3/4 outsole / midsole */}
                  <path
                    d={`M ${ft.ax - 1} ${ft.baseY - 7} Q ${(ft.ax + ft.toeX) / 2} ${ft.baseY - 4} ${ft.toeX} ${ft.baseY - 6} C ${ft.toeX + 1} ${ft.baseY + 2} ${ft.toeX - 14} ${ft.baseY + 3} ${ft.ax + 10} ${ft.baseY + 3} C ${ft.ax - 1} ${ft.baseY + 3} ${ft.ax - 3} ${ft.baseY - 1} ${ft.ax - 1} ${ft.baseY - 7} Z`}
                    fill={soleFill}
                  />
                  {isHiTop && (
                    <path
                      d={`M ${ft.ax + 1} ${ft.baseY - 2} Q ${(ft.ax + ft.toeX) / 2} ${ft.baseY + 1} ${ft.toeX - 2} ${ft.baseY - 1}`}
                      fill="none"
                      stroke={eq.accent}
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      opacity="0.65"
                    />
                  )}
                </g>
              ))}
            </g>
          );
        }

        const pairCoords = [
          { x: 155, y: 0 },
          { x: 205, y: 0 },
        ];
        return (
          <g key="slot_shoes" mask={shoesMask}>
            {pairCoords.map((pt, idx) => (
              <g key={idx} transform={`translate(0, ${pt.y})`}>
                <path
                  d={
                    isBoot
                      ? `M ${pt.x - 16} 504 L ${pt.x + 16} 504 L ${pt.x + 20} 562 C ${pt.x + 23} 576 ${pt.x + 16} 584 ${pt.x} 584 C ${pt.x - 16} 584 ${pt.x - 23} 576 ${pt.x - 20} 562 Z`
                      : isHiTop
                        ? `M ${pt.x - 15} 528 Q ${pt.x} 533 ${pt.x + 15} 528 L ${pt.x + 20} 566 C ${pt.x + 22} 578 ${pt.x + 15} 584 ${pt.x} 584 C ${pt.x - 15} 584 ${pt.x - 22} 578 ${pt.x - 20} 566 Z`
                        : `M ${pt.x - 15} 546 L ${pt.x + 15} 546 L ${pt.x + 20} 568 C ${pt.x + 22} 578 ${pt.x + 15} 584 ${pt.x} 584 C ${pt.x - 15} 584 ${pt.x - 22} 578 ${pt.x - 20} 568 Z`
                  }
                  fill={fill}
                />
                <path
                  d={`M ${pt.x - 15} ${isBoot ? 504 : isHiTop ? 528 : 546} L ${pt.x - 5} ${isBoot ? 504 : isHiTop ? 528 : 546} L ${pt.x - 7} 582 C ${pt.x - 16} 582 ${pt.x - 21} 575 ${pt.x - 19} 564 Z`}
                  fill={shade}
                  opacity="0.35"
                />
                {isHiTop && !isBack && (
                  <>
                    <path d={`M ${pt.x - 15} 528 Q ${pt.x} 534 ${pt.x + 15} 528 L ${pt.x + 16} 537 Q ${pt.x} 543 ${pt.x - 16} 537 Z`} fill={eq.secondary} />
                    <path d={`M ${pt.x - 7} 544 L ${pt.x + 7} 544 M ${pt.x - 7} 551 L ${pt.x + 7} 551 M ${pt.x - 8} 558 L ${pt.x + 8} 558`} stroke="#FFFDFB" strokeWidth="2.3" strokeLinecap="round" />
                    <path d={`M ${pt.x - 14} 566 Q ${pt.x} 561 ${pt.x + 14} 566 L ${pt.x + 17} 575 L ${pt.x - 17} 575 Z`} fill="#FFFDFB" opacity="0.92" />
                  </>
                )}
                <path
                  d={`M ${pt.x - 20} 574 L ${pt.x + 20} 574 C ${pt.x + 19} 582 ${pt.x + 12} 584 ${pt.x} 584 C ${pt.x - 12} 584 ${pt.x - 19} 582 ${pt.x - 20} 574 Z`}
                  fill={soleFill}
                />
                {isHiTop && (
                  <path d={`M ${pt.x - 18} 578 L ${pt.x + 18} 578`} stroke={eq.accent} strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
                )}
              </g>
            ))}
          </g>
        );
      }

      case 'bottom': {
        if (hasFullBody) return null;
        const eq = items[0];
        const png = getLayerPngForEquip(eq);
        const s = eq.item.silhouetteIndex % 6;
        if (png) {
          const rect = getLayerImageRect(eq);
          return (
            <g key="slot_bottom">
              <image
                href={png}
                x={rect.x}
                y={rect.y}
                width={rect.width}
                height={rect.height}
                preserveAspectRatio={rect.preserveAspectRatio}
                filter={getCustomDyeFilterAttr(eq)}
                onError={() => markEquipImageBroken(eq, png)}
              />
            </g>
          );
        }
        const fill = getFabricFill(eq);
        const shade = mixHex(eq.primary, '#1C0E1E', 0.26);
        const pat = renderFabricOverlayPattern(eq.owned.fabricStamp, eq.item.pattern);
        const isSkirt = s === 0 || s === 5;
        const isShorts = s === 3;

        const shapePath = isSide
          ? isSkirt
            ? 'M 148 338 L 204 338 C 216 374 222 412 224 440 Q 176 448 130 440 C 134 410 140 374 148 338 Z'
            : isShorts
              ? 'M 148 338 L 204 338 L 208 416 L 144 416 Z'
              : 'M 148 338 L 204 338 L 210 546 L 152 546 Z'
          : isThreeQuarter
            ? isSkirt
              ? 'M 148 336 Q 182 344 214 336 C 228 372 234 408 236 436 Q 182 446 122 438 C 126 410 134 374 148 336 Z'
              : isShorts
                ? 'M 148 336 Q 182 344 214 336 L 226 414 L 194 416 L 184 396 L 176 418 L 136 416 Z'
                : 'M 148 336 Q 182 344 214 336 C 224 374 226 432 224 538 L 198 538 C 198 474 196 426 184 404 C 174 432 170 486 168 548 L 138 548 C 136 468 136 396 148 336 Z'
            : isSkirt
              ? 'M 144 336 Q 180 344 216 336 C 232 372 240 410 244 438 Q 180 448 116 438 C 120 410 128 372 144 336 Z'
              : isShorts
                ? 'M 144 336 Q 180 344 216 336 L 226 416 L 185 416 L 180 394 L 175 416 L 134 416 Z'
                : 'M 144 336 Q 180 344 216 336 L 224 548 L 190 548 L 180 404 L 170 548 L 136 548 Z';

        return (
          <g key="slot_bottom">
            <path d={shapePath} fill={fill} />
            <path d={shapePath} fill={shade} opacity="0.22" clipPath={`inset(0 58% 0 0)`} />
            {pat && <path d={shapePath} fill={pat} opacity="0.42" />}
            <path
              d={
                isSide
                  ? 'M 148 337 Q 176 344 204 337 L 204 347 Q 176 354 148 347 Z'
                  : isThreeQuarter
                    ? 'M 148 335 Q 182 344 214 335 L 215 345 Q 182 354 147 345 Z'
                    : 'M 144 335 Q 180 344 216 335 L 217 345 Q 180 354 143 345 Z'
              }
              fill={eq.accent}
            />
          </g>
        );
      }

      case 'top': {
        if (hasFullBody) return null;
        const eq = items[0];
        const png = getLayerPngForEquip(eq);
        const topMask = shouldMaskTopUnderBottom ? `url(#${uid}_topTuckMask)` : undefined;
        const s = eq.item.silhouetteIndex % 6;
        const topDesc = `${eq.item.name} ${eq.item.silhouetteName || ''}`.toLowerCase();
        const isCoat = /coat|trench|parka|cloak|duster|robe|overcoat/.test(topDesc) || s === 4;
        const isSleevelessGarment =
          /(sleeveless|strapless|tank|tube|camisole|slip|bikini|bra|corset|bustier|bodice|halter|overall|dungaree|spaghetti|vest|pinafore|apron)/.test(
            topDesc
          );
        if (png) {
          const rect = getLayerImageRect(eq);
          // When posed (non-classic) and garment has sleeves (short or long), split the painted PNG along
          // the diagonal armpit seams so BOTH clothing sleeves rotate smoothly around the shoulder joints
          // in lockstep with the avatar's arms!
          if (activePose !== 'classic' && !isSleevelessGarment && !isSide) {
            return (
              <g key="slot_top" mask={topMask}>
                {/* Left sleeve rotating cleanly around left shoulder (140, 272) */}
                <g transform={leftArmTransform} style={poseTransitionStyle}>
                  <g clipPath={`url(#${uid}_leftSleeveClip)`}>
                    <image
                      href={png}
                      x={rect.x}
                      y={rect.y}
                      width={rect.width}
                      height={rect.height}
                      preserveAspectRatio={rect.preserveAspectRatio}
                      filter={getCustomDyeFilterAttr(eq)}
                      onError={() => markEquipImageBroken(eq, png)}
                    />
                  </g>
                </g>
                {/* Right sleeve rotating cleanly around right shoulder (220, 272) */}
                <g transform={rightArmTransform} style={poseTransitionStyle}>
                  <g clipPath={`url(#${uid}_rightSleeveClip)`}>
                    <image
                      href={png}
                      x={rect.x}
                      y={rect.y}
                      width={rect.width}
                      height={rect.height}
                      preserveAspectRatio={rect.preserveAspectRatio}
                      filter={getCustomDyeFilterAttr(eq)}
                      onError={() => markEquipImageBroken(eq, png)}
                    />
                  </g>
                </g>
                {/* Center torso & lower hem staying cleanly anchored on body */}
                <g clipPath={`url(#${uid}_torsoCoreClip)`}>
                  <image
                    href={png}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    preserveAspectRatio={rect.preserveAspectRatio}
                    filter={getCustomDyeFilterAttr(eq)}
                    onError={() => markEquipImageBroken(eq, png)}
                  />
                </g>
              </g>
            );
          }
          if (activePose !== 'classic' && !isSleevelessGarment && isSide) {
            return (
              <g key="slot_top" mask={topMask}>
                <g clipPath={`url(#${uid}_sideTorsoClip)`}>
                  <image
                    href={png}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    preserveAspectRatio={rect.preserveAspectRatio}
                    filter={getCustomDyeFilterAttr(eq)}
                    onError={() => markEquipImageBroken(eq, png)}
                  />
                </g>
                <g transform={sideArmTransform} style={poseTransitionStyle}>
                  <g clipPath={`url(#${uid}_sideSleeveClip)`}>
                    <image
                      href={png}
                      x={rect.x}
                      y={rect.y}
                      width={rect.width}
                      height={rect.height}
                      preserveAspectRatio={rect.preserveAspectRatio}
                      filter={getCustomDyeFilterAttr(eq)}
                      onError={() => markEquipImageBroken(eq, png)}
                    />
                  </g>
                </g>
              </g>
            );
          }
          return (
            <g key="slot_top" mask={topMask}>
              <image
                href={png}
                x={rect.x}
                y={rect.y}
                width={rect.width}
                height={rect.height}
                preserveAspectRatio={rect.preserveAspectRatio}
                filter={getCustomDyeFilterAttr(eq)}
                onError={() => markEquipImageBroken(eq, png)}
              />
            </g>
          );
        }
        const fill = getFabricFill(eq);
        const shade = mixHex(eq.primary, '#1C0E1E', 0.24);
        const ink = mixHex(eq.primary, '#1C0E1E', 0.48);
        const pat = renderFabricOverlayPattern(eq.owned.fabricStamp, eq.item.pattern);
        const topNameDesc = `${eq.item.name} ${eq.item.silhouetteName || ''}`.toLowerCase();
        const isExplicitShortSleeve = /(tee|t-shirt|short sleeve|polo|crop|tank)/.test(topNameDesc);
        const isExplicitLongSleeve =
          /(sweater|pullover|crewneck|hoodie|jacket|bomber|cardigan|trench|blouse|coat|long sleeve|varsity)/.test(
            topNameDesc
          );
        const isLongSleeves = isExplicitLongSleeve
          ? true
          : isExplicitShortSleeve
            ? false
            : s === 0 || s === 1 || s === 2 || s === 4;

        if (isSide) {
          const sideTorso = isCoat
            ? 'M 159 262 L 195 262 L 204 294 L 200 422 L 150 422 L 152 296 Z'
            : 'M 159 262 L 195 262 L 204 294 L 199 348 Q 176 353 151 348 L 152 296 Z';
          return (
            <g key="slot_top" mask={topMask}>
              <path d={sideTorso} fill={fill} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
              {pat && <path d={sideTorso} fill={pat} opacity="0.4" />}
              <g transform={sideArmTransform} style={poseTransitionStyle}>
                <path
                  d={
                    isLongSleeves
                      ? 'M 164 274 L 161 364 L 185 366 L 184 282 Z'
                      : 'M 164 274 L 160 314 L 185 316 L 184 282 Z'
                  }
                  fill={s === 1 ? eq.secondary : fill}
                  stroke={ink}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          );
        }

        const torsoPath = isThreeQuarter
          ? isCoat
            ? 'M 142 264 Q 182 276 214 264 L 220 284 L 218 422 Q 182 430 140 422 L 136 282 Z'
            : 'M 142 264 Q 182 276 214 264 L 220 284 L 212 346 Q 182 353 146 346 L 136 282 Z'
          : isCoat
            ? 'M 144 264 Q 180 274 216 264 L 222 284 L 218 422 Q 180 430 142 422 L 138 284 Z'
            : 'M 144 264 Q 180 274 216 264 L 222 284 L 214 346 Q 180 353 146 346 L 138 284 Z';

        const leftSleeveLong = 'M 140 268 C 127 302 117 344 109 380 L 124 384 C 132 350 141 316 151 290 Z';
        const rightSleeveLong = isThreeQuarter
          ? 'M 212 270 C 223 302 232 344 239 376 L 225 380 C 218 348 209 314 201 290 Z'
          : 'M 220 268 C 233 302 243 344 251 380 L 236 384 C 228 350 219 316 209 290 Z';
        const leftSleeveShort = 'M 140 268 L 122 314 L 138 320 L 151 290 Z';
        const rightSleeveShort = isThreeQuarter
          ? 'M 212 270 L 229 312 L 214 318 L 202 290 Z'
          : 'M 220 268 L 238 314 L 222 320 L 209 290 Z';

        return (
          <g key="slot_top" mask={topMask}>
            <g transform={leftArmTransform} style={poseTransitionStyle}>
              <path
                d={isLongSleeves ? leftSleeveLong : leftSleeveShort}
                fill={isLongSleeves && s === 1 ? eq.secondary : fill}
                stroke={ink}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </g>
            <g transform={rightArmTransform} style={poseTransitionStyle}>
              <path
                d={isLongSleeves ? rightSleeveLong : rightSleeveShort}
                fill={isLongSleeves && s === 1 ? eq.secondary : fill}
                stroke={ink}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </g>
            <path d={torsoPath} fill={fill} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M 142 264 L 158 274 L 156 347 L 146 346 L 136 282 Z" fill={shade} opacity="0.24" />
            {pat && <path d={torsoPath} fill={pat} opacity="0.4" />}
            <path
              d={isThreeQuarter ? 'M 154 266 Q 184 281 206 265' : 'M 154 265 Q 180 281 206 265'}
              fill="none"
              stroke={eq.secondary}
              strokeWidth="4.8"
              strokeLinecap="round"
            />
          </g>
        );
      }

      case 'fullBody': {
        const eq = items[0];
        const png = getLayerPngForEquip(eq);
        const fbDesc = `${eq.item.name} ${eq.item.silhouetteName || ''}`.toLowerCase();
        const isSleevelessFullBody =
          /(sleeveless|strapless|tank|tube|camisole|slip|bikini|corset|bustier|bodice|halter|overall|dungaree|spaghetti|sundress|pinafore|apron)/.test(
            fbDesc
          );
        if (png) {
          const rect = getLayerImageRect(eq);
          if (activePose !== 'classic' && !isSleevelessFullBody && !isSide) {
            return (
              <g key="slot_fullBody">
                <g transform={leftArmTransform} style={poseTransitionStyle}>
                  <g clipPath={`url(#${uid}_leftSleeveClip)`}>
                    <image
                      href={png}
                      x={rect.x}
                      y={rect.y}
                      width={rect.width}
                      height={rect.height}
                      preserveAspectRatio={rect.preserveAspectRatio}
                      filter={getCustomDyeFilterAttr(eq)}
                      onError={() => markEquipImageBroken(eq, png)}
                    />
                  </g>
                </g>
                <g transform={rightArmTransform} style={poseTransitionStyle}>
                  <g clipPath={`url(#${uid}_rightSleeveClip)`}>
                    <image
                      href={png}
                      x={rect.x}
                      y={rect.y}
                      width={rect.width}
                      height={rect.height}
                      preserveAspectRatio={rect.preserveAspectRatio}
                      filter={getCustomDyeFilterAttr(eq)}
                      onError={() => markEquipImageBroken(eq, png)}
                    />
                  </g>
                </g>
                <g clipPath={`url(#${uid}_torsoCoreClip)`}>
                  <image
                    href={png}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    preserveAspectRatio={rect.preserveAspectRatio}
                    filter={getCustomDyeFilterAttr(eq)}
                    onError={() => markEquipImageBroken(eq, png)}
                  />
                </g>
              </g>
            );
          }
          return (
            <g key="slot_fullBody">
              <image
                href={png}
                x={rect.x}
                y={rect.y}
                width={rect.width}
                height={rect.height}
                preserveAspectRatio={rect.preserveAspectRatio}
                filter={getCustomDyeFilterAttr(eq)}
                onError={() => markEquipImageBroken(eq, png)}
              />
            </g>
          );
        }
        const s = eq.item.silhouetteIndex % 6;
        const fill = getFabricFill(eq);
        const shade = mixHex(eq.primary, '#1C0E1E', 0.24);
        const ink = mixHex(eq.primary, '#1C0E1E', 0.48);
        const pat = renderFabricOverlayPattern(eq.owned.fabricStamp, eq.item.pattern);
        const isJumpsuit =
          /(jumpsuit|overall|boilersuit|fullsuit|romper|dungaree|onesie|techwear)/.test(fbDesc) ||
          eq.item.sourceCategory === 'fullsuit';

        if (isJumpsuit) {
          if (isSide) {
            const sideSuit =
              'M 158 262 L 195 262 L 204 294 L 200 356 L 206 530 L 160 530 L 152 356 L 152 296 Z';
            return (
              <g key="slot_fullBody">
                <path d={sideSuit} fill={fill} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
                {pat && <path d={sideSuit} fill={pat} opacity="0.35" />}
                <path d="M 153 346 Q 178 352 201 346" stroke={eq.secondary} strokeWidth="5.5" strokeLinecap="round" fill="none" />
                {!isSleevelessFullBody && (
                  <g transform={sideArmTransform} style={poseTransitionStyle}>
                    <path d="M 164 274 L 160 318 L 185 320 L 184 282 Z" fill={fill} stroke={ink} strokeWidth="1.5" strokeLinejoin="round" />
                  </g>
                )}
              </g>
            );
          }

          const jumpsuitPath = isThreeQuarter
            ? 'M 142 264 Q 182 276 214 264 L 220 284 L 214 348 L 222 414 L 218 532 L 188 532 L 184 416 L 176 416 L 170 532 L 138 532 L 138 414 L 144 348 L 136 282 Z'
            : 'M 144 264 Q 180 274 216 264 L 222 284 L 216 348 L 222 414 L 218 532 L 188 532 L 183 416 L 177 416 L 172 532 L 142 532 L 138 414 L 144 348 L 138 284 Z';
          const leftSuitSleeve = 'M 140 268 L 122 316 L 138 322 L 151 290 Z';
          const rightSuitSleeve = isThreeQuarter
            ? 'M 212 270 L 229 314 L 214 320 L 202 290 Z'
            : 'M 220 268 L 238 316 L 222 322 L 209 290 Z';

          return (
            <g key="slot_fullBody">
              {!isSleevelessFullBody && (
                <>
                  <g transform={leftArmTransform} style={poseTransitionStyle}>
                    <path d={leftSuitSleeve} fill={fill} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
                  </g>
                  <g transform={rightArmTransform} style={poseTransitionStyle}>
                    <path d={rightSuitSleeve} fill={fill} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
                  </g>
                </>
              )}
              <path d={jumpsuitPath} fill={fill} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M 142 264 L 158 274 L 154 532 L 138 532 L 138 414 L 144 348 L 136 282 Z" fill={shade} opacity="0.22" />
              {pat && <path d={jumpsuitPath} fill={pat} opacity="0.35" />}
              <line
                x1={isThreeQuarter ? 182 : 180}
                y1="274"
                x2={isThreeQuarter ? 182 : 180}
                y2="348"
                stroke={eq.accent}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d={isThreeQuarter ? 'M 144 346 Q 182 353 214 346' : 'M 144 346 Q 180 353 216 346'}
                stroke={eq.secondary}
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          );
        }

        const isGown = s === 5;
        const skirtBottomY = isGown ? 554 : 468;
        const skirtSpread = isSide ? 48 : isGown ? 84 : 70;
        const dressPath = isSide
          ? `M 156 264 L 196 264 L 204 342 C ${176 + skirtSpread} 388 ${176 + skirtSpread} ${skirtBottomY} ${176 + skirtSpread} ${skirtBottomY} Q 176 ${skirtBottomY + 10} ${176 - skirtSpread} ${skirtBottomY} C ${176 - skirtSpread} 388 150 342 150 342 Z`
          : `M 148 264 Q 180 282 212 264 L 220 342 C ${180 + skirtSpread} 388 ${180 + skirtSpread + 6} ${skirtBottomY - 26} ${180 + skirtSpread} ${skirtBottomY} Q 180 ${skirtBottomY + 14} ${180 - skirtSpread} ${skirtBottomY} C ${180 - skirtSpread - 6} ${skirtBottomY - 26} ${180 - skirtSpread} 388 140 342 Z`;

        return (
          <g key="slot_fullBody">
            <path d={dressPath} fill={fill} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
            {pat && <path d={dressPath} fill={pat} opacity="0.4" />}
            <path
              d={isSide ? 'M 150 340 Q 178 346 204 340' : 'M 140 340 Q 180 348 220 340'}
              stroke={eq.secondary}
              strokeWidth="8"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        );
      }

      case 'jewelry': {
        return (
          <g key="slot_jewelry">
            {items.map((eq, idx) => {
              const png = getLayerPngForEquip(eq);
              if (png) {
                const rect = getLayerImageRect(eq);
                return (
                  <g key={eq.owned.instanceId} transform={idx > 0 ? `translate(0, ${idx * 6})` : undefined}>
                    <image
                      href={png}
                      x={rect.x}
                      y={rect.y}
                      width={rect.width}
                      height={rect.height}
                      preserveAspectRatio={rect.preserveAspectRatio}
                      filter={getCustomDyeFilterAttr(eq)}
                      onError={() => markEquipImageBroken(eq, png)}
                    />
                  </g>
                );
              }
              const jewelDesc = `${eq.item.name} ${eq.item.silhouetteName || ''}`.toLowerCase();
              const isPlainChain = /chain|curb|link/.test(jewelDesc) && !/pendant|locket|charm|pearl/.test(jewelDesc);
              return (
                <g key={eq.owned.instanceId} transform={`translate(${isThreeQuarter ? 3 : 0}, ${idx * 7})`}>
                  <path
                    d={isSide ? 'M 164 258 Q 186 276 200 268' : 'M 156 258 Q 180 278 204 258'}
                    fill="none"
                    stroke={mixHex(eq.primary, '#1C0E1E', 0.35)}
                    strokeWidth={isPlainChain ? '4.8' : '4.2'}
                    strokeLinecap="round"
                  />
                  <path
                    d={isSide ? 'M 164 258 Q 186 276 200 268' : 'M 156 258 Q 180 278 204 258'}
                    fill="none"
                    stroke={eq.primary}
                    strokeWidth={isPlainChain ? '3.0' : '2.8'}
                    strokeDasharray={isPlainChain ? '3.2 2.0' : undefined}
                    strokeLinecap="round"
                  />
                  {!isPlainChain && (
                    <circle cx={isSide ? 196 : 180} cy="274" r="5" fill={eq.secondary} />
                  )}
                </g>
              );
            })}
          </g>
        );
      }

      case 'bag': {
        return (
          <g key="slot_bag">
            {items.map((eq, idx) => {
              const cachedUrl = getLayerPngForEquip(eq);
              const bagDesc = `${eq.item.name} ${eq.item.silhouetteName || ''}`.toLowerCase();
              const isBackpack = /backpack|rucksack|knapsack|wing|pack/.test(bagDesc);
              // Match Highrise Bags fitting reference: backpacks center on upper back, handbags drape at hand/hip
              const box =
                isBack && isBackpack
                  ? { x: 130, y: 256 + idx * 10, w: 100, h: 112 }
                  : isSide && isBackpack
                    ? { x: 104, y: 260 + idx * 10, w: 72, h: 106 }
                    : isBackpack
                      ? { x: 132, y: 256 + idx * 10, w: 96, h: 108 }
                      : isSide
                        ? { x: 136 + idx * 10, y: 342 + idx * 10, w: 76, h: 78 }
                        : { x: idx % 2 === 0 ? 222 : 62, y: 342 + idx * 12, w: 76, h: 78 };
              if (cachedUrl) {
                const rect = getLayerImageRect(eq);
                return (
                  <g key={eq.owned.instanceId}>
                    <image
                      href={cachedUrl}
                      x={rect.x}
                      y={rect.y}
                      width={rect.width}
                      height={rect.height}
                      preserveAspectRatio={rect.preserveAspectRatio}
                      filter={getCustomDyeFilterAttr(eq)}
                      onError={() => markEquipImageBroken(eq, cachedUrl)}
                    />
                  </g>
                );
              }
              const bagInk = mixHex(eq.primary, '#1C0E1E', 0.45);
              if (isBackpack) {
                return (
                  <g key={eq.owned.instanceId} transform={`translate(${box.x + 12}, ${box.y + 12})`}>
                    {!isBack && !isSide && (
                      <>
                        <path d="M 8 6 C 4 36 4 64 10 86" fill="none" stroke={eq.secondary} strokeWidth="6" strokeLinecap="round" />
                        <path d="M 64 6 C 68 36 68 64 62 86" fill="none" stroke={eq.secondary} strokeWidth="6" strokeLinecap="round" />
                      </>
                    )}
                    {(isBack || isSide) && (
                      <>
                        <rect x="6" y="10" width={isSide ? 44 : 60} height="74" rx="16" fill={eq.primary} stroke={bagInk} strokeWidth="2" />
                        <rect x="12" y="46" width={isSide ? 32 : 48} height="28" rx="8" fill={eq.secondary} stroke={bagInk} strokeWidth="1.5" />
                      </>
                    )}
                  </g>
                );
              }
              return (
                <g key={eq.owned.instanceId} transform={`translate(${box.x + 6}, ${box.y + 8})`}>
                  <path d="M 15 16 C 15 -8 45 -8 45 16" fill="none" stroke={eq.accent} strokeWidth="3.2" strokeLinecap="round" />
                  <rect x="6" y="16" width="48" height="48" rx="8" fill={eq.primary} stroke={bagInk} strokeWidth="1.8" />
                  <line x1="6" y1="26" x2="54" y2="26" stroke={eq.secondary} strokeWidth="2" opacity="0.7" />
                </g>
              );
            })}
          </g>
        );
      }

      case 'plushie': {
        // Pets stand grounded on the stage floor beside the avatar's feet with a soft floor shadow;
        // Plushies & handheld props tuck snugly at the avatar's hand/arm instead of floating mid-thigh.
        const handheldPositions = isSide
          ? [
              { x: 192, y: 368, rot: 4 },
              { x: 146, y: 376, rot: -5 },
              { x: 204, y: 404, rot: 3 },
              { x: 136, y: 408, rot: -4 },
            ]
          : isBack
            ? [
                { x: 252, y: 368, rot: 5 },
                { x: 108, y: 372, rot: -5 },
                { x: 260, y: 402, rot: 4 },
                { x: 100, y: 404, rot: -4 },
              ]
            : [
                { x: 86, y: 368, rot: -5 },
                { x: 274, y: 372, rot: 5 },
                { x: 76, y: 404, rot: -4 },
                { x: 284, y: 406, rot: 4 },
              ];
        const petFloorPositions = isSide
          ? [
              { x: 238, bottomY: 556 },
              { x: 112, bottomY: 558 },
              { x: 272, bottomY: 562 },
              { x: 84, bottomY: 562 },
            ]
          : isBack
            ? [
                { x: 274, bottomY: 556 },
                { x: 86, bottomY: 558 },
                { x: 294, bottomY: 564 },
                { x: 66, bottomY: 564 },
              ]
            : [
                { x: 84, bottomY: 556 },
                { x: 276, bottomY: 558 },
                { x: 64, bottomY: 564 },
                { x: 296, bottomY: 564 },
              ];

        let petIdx = 0;
        let heldIdx = 0;

        return (
          <g key="slot_plushie">
            {items.map((eq) => {
              const kind = classifyCompanionItem(eq.item);
              const isPet = kind === 'pet';
              const slotIndex = isPet ? petIdx++ : heldIdx++;
              const cachedUrl = getLayerPngForEquip(eq);
              const rawViews = spriteViewsMap[eq.spriteKey];
              const rawUrl = rawViews?.[angle] ?? rawViews?.threeQuarter ?? rawViews?.front ?? null;

              if (cachedUrl) {
                const rect = getLayerImageRect(eq);
                const bounds = (rawUrl ? plushieAlphaBoundsCache.get(rawUrl) : undefined) ?? plushieAlphaBoundsCache.get(cachedUrl);

                if (isPet) {
                  const floorSlot = petFloorPositions[slotIndex % petFloorPositions.length];
                  let layerTransform: string | undefined;
                  let shadowRx = 30;
                  if (bounds) {
                    const curX = rect.x + bounds.minX * rect.width;
                    const curY = rect.y + bounds.minY * rect.height;
                    const curW = Math.max(8, (bounds.maxX - bounds.minX) * rect.width);
                    const curH = Math.max(8, (bounds.maxY - bounds.minY) * rect.height);
                    const curCx = curX + curW / 2;
                    const curBottomY = curY + curH;
                    const fitScale = Math.min(108 / curW, 114 / curH);
                    const s = Math.max(0.75, Math.min(2.35, fitScale));
                    const tx = floorSlot.x - curCx * s;
                    const ty = floorSlot.bottomY - curBottomY * s;
                    layerTransform = `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${s.toFixed(3)})`;
                    shadowRx = Math.max(20, Math.min(44, curW * s * 0.42));
                  } else {
                    const dx = floorSlot.x - 104;
                    layerTransform = `translate(${dx}, 122)`;
                  }
                  return (
                    <g key={eq.owned.instanceId}>
                      <ellipse
                        cx={floorSlot.x}
                        cy={floorSlot.bottomY - 2}
                        rx={shadowRx}
                        ry={7.5}
                        fill="rgba(18, 22, 32, 0.22)"
                      />
                      <g transform={layerTransform}>
                        <image
                          href={cachedUrl}
                          x={rect.x}
                          y={rect.y}
                          width={rect.width}
                          height={rect.height}
                          preserveAspectRatio={rect.preserveAspectRatio}
                          filter={getCustomDyeFilterAttr(eq)}
                          onError={() => markEquipImageBroken(eq, cachedUrl)}
                        />
                      </g>
                    </g>
                  );
                }

                const heldSlot = handheldPositions[slotIndex % handheldPositions.length];
                let heldTransform: string | undefined;
                if (bounds) {
                  const curX = rect.x + bounds.minX * rect.width;
                  const curY = rect.y + bounds.minY * rect.height;
                  const curW = Math.max(8, (bounds.maxX - bounds.minX) * rect.width);
                  const curH = Math.max(8, (bounds.maxY - bounds.minY) * rect.height);
                  const curCx = curX + curW / 2;
                  const curCy = curY + curH / 2;
                  const targetW = kind === 'compact' ? 62 : kind === 'long' ? 98 : 92;
                  const targetH = kind === 'compact' ? 62 : kind === 'long' ? 172 : 96;
                  const fitScale = Math.min(targetW / curW, targetH / curH);
                  const s = Math.max(0.7, Math.min(1.85, fitScale));
                  const tx = heldSlot.x - curCx * s;
                  const ty = heldSlot.y - curCy * s;
                  heldTransform = `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${s.toFixed(3)})`;
                } else if (slotIndex > 0) {
                  heldTransform = `translate(${slotIndex % 2 === 1 ? 146 : 0}, ${slotIndex * 18})`;
                }

                return (
                  <g key={eq.owned.instanceId} transform={heldTransform}>
                    <image
                      href={cachedUrl}
                      x={rect.x}
                      y={rect.y}
                      width={rect.width}
                      height={rect.height}
                      preserveAspectRatio={rect.preserveAspectRatio}
                      filter={getCustomDyeFilterAttr(eq)}
                      onError={() => markEquipImageBroken(eq, cachedUrl)}
                    />
                  </g>
                );
              }

              if (isPet) {
                const floorSlot = petFloorPositions[slotIndex % petFloorPositions.length];
                return (
                  <g key={eq.owned.instanceId}>
                    <ellipse
                      cx={floorSlot.x}
                      cy={floorSlot.bottomY - 2}
                      rx={28}
                      ry={7}
                      fill="rgba(18, 22, 32, 0.2)"
                    />
                    <g transform={`translate(${floorSlot.x - 36}, ${floorSlot.bottomY - 76})`}>
                      <circle cx="18" cy="18" r="10.5" fill={eq.primary} />
                      <circle cx="54" cy="18" r="10.5" fill={eq.primary} />
                      <ellipse cx="36" cy="54" rx="22" ry="20" fill={eq.primary} />
                      <circle cx="36" cy="30" r="21" fill={eq.primary} />
                      <ellipse cx="36" cy="36" rx="8.5" ry="6" fill={eq.highlight} />
                      <circle cx="28" cy="28" r="2.5" fill="#2A1724" />
                      <circle cx="44" cy="28" r="2.5" fill="#2A1724" />
                    </g>
                  </g>
                );
              }

              const pos = handheldPositions[slotIndex % handheldPositions.length];
              return (
                <g
                  key={eq.owned.instanceId}
                  transform={`translate(${pos.x - 36}, ${pos.y - 36}) rotate(${pos.rot}, 36, 36)`}
                >
                  <circle cx="18" cy="18" r="10.5" fill={eq.primary} />
                  <circle cx="54" cy="18" r="10.5" fill={eq.primary} />
                  <ellipse cx="36" cy="54" rx="20" ry="18" fill={eq.primary} />
                  <circle cx="36" cy="30" r="21" fill={eq.primary} />
                  <ellipse cx="36" cy="36" rx="8.5" ry="6" fill={eq.highlight} />
                  <circle cx="28" cy="28" r="2.5" fill="#2A1724" />
                  <circle cx="44" cy="28" r="2.5" fill="#2A1724" />
                </g>
              );
            })}
          </g>
        );
      }

      case 'eyewear': {
        if (isBack) return null;
        const eq = items[0];
        const png = getLayerPngForEquip(eq);
        if (png) {
          const rect = getLayerImageRect(eq);
          return (
            <g key="slot_eyewear">
              <image
                href={png}
                x={rect.x}
                y={rect.y}
                width={rect.width}
                height={rect.height}
                preserveAspectRatio={rect.preserveAspectRatio}
                filter={getCustomDyeFilterAttr(eq)}
                onError={() => markEquipImageBroken(eq, png)}
              />
            </g>
          );
        }
        if (isSide) {
          return (
            <g key="slot_eyewear">
              <line x1="164" y1="180" x2="222" y2="176" stroke={eq.accent} strokeWidth="3.2" strokeLinecap="round" />
              <ellipse cx="228" cy="176" rx="12" ry="14" fill={eq.primary} fillOpacity="0.34" stroke={eq.accent} strokeWidth="3" />
            </g>
          );
        }
        const fx = isThreeQuarter ? 196 : 180;
        return (
          <g key="slot_eyewear" transform={`translate(${fx}, 176)`}>
            <rect x="-48" y="-15" width="38" height="28" rx="11" fill={eq.primary} fillOpacity="0.34" stroke={eq.accent} strokeWidth="3.2" />
            <line x1="-10" y1="-2" x2="10" y2="-2" stroke={eq.accent} strokeWidth="3" />
            <rect x="10" y="-15" width={isThreeQuarter ? 32 : 38} height="28" rx="11" fill={eq.primary} fillOpacity="0.34" stroke={eq.accent} strokeWidth="3.2" />
          </g>
        );
      }

      case 'hat': {
        return (
          <g key="slot_hat">
            {items.map((eq, idx) => {
              const png = getLayerPngForEquip(eq);
              if (png) {
                const rect = getLayerImageRect(eq);
                return (
                  <g key={eq.owned.instanceId} transform={idx > 0 ? `translate(0, ${-idx * 10})` : undefined}>
                    <image
                      href={png}
                      x={rect.x}
                      y={rect.y}
                      width={rect.width}
                      height={rect.height}
                      preserveAspectRatio={rect.preserveAspectRatio}
                      filter={getCustomDyeFilterAttr(eq)}
                      onError={() => markEquipImageBroken(eq, png)}
                    />
                  </g>
                );
              }
              const fill = getFabricFill(eq);
              const shade = mixHex(eq.primary, '#1C0E1E', 0.24);
              const hatInk = mixHex(eq.primary, '#1C0E1E', 0.48);
              return (
                <g key={eq.owned.instanceId} transform={`translate(${isSide ? -4 : 0}, ${-idx * 10})`}>
                  <path
                    d="M 102 104 C 98 46 262 42 258 102 C 230 112 130 112 102 104 Z"
                    fill={fill}
                    stroke={hatInk}
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 102 104 C 100 72 118 54 144 50 C 126 62 120 84 122 107 C 113 106 107 105 102 104 Z"
                    fill={shade}
                    opacity="0.32"
                  />
                  <path
                    d="M 100 94 Q 180 106 260 94 L 258 108 Q 180 120 102 108 Z"
                    fill={eq.secondary}
                    stroke={hatInk}
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}
          </g>
        );
      }

      default:
        return null;
    }
  };

  return (
    <svg
      ref={svgRef}
      viewBox="-170 -24 700 696"
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full max-h-full select-none overflow-visible"
      role="img"
      aria-label={`Highrise Chibi Paper-Doll Fashion Avatar (${angle} view)`}
    >
      <defs>
        <filter id={`${uid}_softBlur`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="3.4" />
        </filter>

        {/* Highrise Gradient-Exception Stacked Translucent Blush & Contour Gradients */}
        <radialGradient id={`${uid}_blushRosy`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F27E9C" stopOpacity="0.34" />
          <stop offset="45%" stopColor="#F48CA5" stopOpacity="0.22" />
          <stop offset="78%" stopColor="#F7A7BC" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#F7A7BC" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}_blushCoral`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#EA7A62" stopOpacity="0.34" />
          <stop offset="48%" stopColor="#EE8E77" stopOpacity="0.20" />
          <stop offset="80%" stopColor="#F4AC96" stopOpacity="0.07" />
          <stop offset="100%" stopColor="#F4AC96" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}_blushIgari`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F472B6" stopOpacity="0.36" />
          <stop offset="46%" stopColor="#F68EC5" stopOpacity="0.22" />
          <stop offset="78%" stopColor="#FBCFE8" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#FBCFE8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}_blushContour`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#AC6C5B" stopOpacity="0.28" />
          <stop offset="52%" stopColor="#B87A6A" stopOpacity="0.16" />
          <stop offset="82%" stopColor="#C48E7F" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#C48E7F" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}_blushPearl`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F9A8D4" stopOpacity="0.30" />
          <stop offset="50%" stopColor="#FBCFE8" stopOpacity="0.18" />
          <stop offset="82%" stopColor="#FFF1F7" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#FFF1F7" stopOpacity="0" />
        </radialGradient>

        {/* Salon Hair Techniques */}
        <linearGradient id={`${uid}_ombreHair`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={hairPrimary} />
          <stop offset="52%" stopColor={hairPrimary} />
          <stop offset="100%" stopColor={hairHighlight} />
        </linearGradient>
        <linearGradient id={`${uid}_splitHair`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={hairPrimary} />
          <stop offset="49.5%" stopColor={hairPrimary} />
          <stop offset="50.5%" stopColor={hairHighlight} />
          <stop offset="100%" stopColor={hairHighlight} />
        </linearGradient>
        <linearGradient id={`${uid}_pearlHair`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={hairPrimary} />
          <stop offset="35%" stopColor={hairHighlight} />
          <stop offset="68%" stopColor={hairPrimary} />
          <stop offset="100%" stopColor="#FDE68A" />
        </linearGradient>
        <linearGradient id={`${uid}_holoHair`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F9A8D4" />
          <stop offset="35%" stopColor="#C084FC" />
          <stop offset="68%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#FDE68A" />
        </linearGradient>

        {/* Special Garment Shaders */}
        <linearGradient id={`${uid}_holoGarment`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F9A8D4" />
          <stop offset="35%" stopColor="#C4B5FD" />
          <stop offset="70%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#FEF08A" />
        </linearGradient>
        <linearGradient id={`${uid}_goldGarment`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF7CC" />
          <stop offset="45%" stopColor="#EAB308" />
          <stop offset="100%" stopColor="#A16207" />
        </linearGradient>

        {resolvedBySlot.aura.map((a, idx) => (
          <radialGradient key={a.owned.instanceId} id={`${uid}_auraGlow_${idx}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={a.primary} stopOpacity="0.62" />
            <stop offset="55%" stopColor={a.secondary} stopOpacity="0.22" />
            <stop offset="100%" stopColor={a.primary} stopOpacity="0" />
          </radialGradient>
        ))}

        {/* Fabric Stamps & Textile Patterns */}
        <pattern id={`${uid}_stamp_plaid`} width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M 0 7 H 14 M 7 0 V 14" stroke="#1E1B4B" strokeWidth="2.2" opacity="0.45" />
          <path d="M 0 2 H 14 M 2 0 V 14" stroke="#DC2626" strokeWidth="1.2" opacity="0.5" />
        </pattern>
        <pattern id={`${uid}_stamp_leopard`} width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="3.2" fill="#451A03" opacity="0.55" />
          <circle cx="6" cy="6" r="1.6" fill="#D97706" opacity="0.7" />
          <circle cx="14" cy="13" r="2.8" fill="#451A03" opacity="0.55" />
        </pattern>
        <pattern id={`${uid}_stamp_lace`} width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="3.5" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.7" />
          <circle cx="6" cy="6" r="1.2" fill="#FFFFFF" opacity="0.7" />
        </pattern>
        <pattern id={`${uid}_stamp_galaxy`} width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="6" r="1.4" fill="#F9A8D4" />
          <circle cx="15" cy="14" r="1.6" fill="#67E8F9" />
          <circle cx="12" cy="4" r="0.9" fill="#FEF08A" />
        </pattern>
        <pattern id={`${uid}_pat_dots`} width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="1.8" fill="#FFFFFF" opacity="0.55" />
          <circle cx="10" cy="10" r="1.4" fill="#FFFFFF" opacity="0.4" />
        </pattern>
        <pattern id={`${uid}_pat_stripes`} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="3" height="10" fill="#FFFFFF" opacity="0.4" />
        </pattern>
        <pattern id={`${uid}_pat_checker`} width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#1F1D24" opacity="0.22" />
          <rect x="6" y="6" width="6" height="6" fill="#1F1D24" opacity="0.22" />
        </pattern>
        <pattern id={`${uid}_pat_stars`} width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M 9 3 L 10.5 7.5 L 15 9 L 10.5 10.5 L 9 15 L 7.5 10.5 L 3 9 L 7.5 7.5 Z" fill="#FFFFFF" opacity="0.55" />
        </pattern>

        {/* Painted Avatar Hair Anatomical Split Masks (crown/bangs over head & face, long cascades behind shoulders & clothes) */}
        <linearGradient
          id={`${uid}_hairFrontSplitGrad`}
          x1="0"
          y1="0"
          x2="0"
          y2="640"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="35%" stopColor="#FFFFFF" />
          <stop offset="38.2%" stopColor="#000000" />
          <stop offset="100%" stopColor="#000000" />
        </linearGradient>
        <mask
          id={`${uid}_hairFrontMask`}
          maskUnits="userSpaceOnUse"
          x="-140"
          y="0"
          width="640"
          height="640"
        >
          <rect x="-140" y="0" width="640" height="640" fill={`url(#${uid}_hairFrontSplitGrad)`} />
        </mask>
        <linearGradient
          id={`${uid}_hairBackSplitGrad`}
          x1="0"
          y1="0"
          x2="0"
          y2="640"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#000000" />
          <stop offset="34%" stopColor="#000000" />
          <stop offset="37.2%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
        <mask
          id={`${uid}_hairBackMask`}
          maskUnits="userSpaceOnUse"
          x="-140"
          y="0"
          width="640"
          height="640"
        >
          <rect x="-140" y="0" width="640" height="640" fill={`url(#${uid}_hairBackSplitGrad)`} />
        </mask>

        {/* Smart Layer Clipping Masks: cleanly hide boot shafts tucked under full-length pants, and top hems tucked under waistbands */}
        <linearGradient
          id={`${uid}_bootTuckGrad`}
          x1="0"
          y1="0"
          x2="0"
          y2="640"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#000000" />
          <stop offset="81.6%" stopColor="#000000" />
          <stop offset="83.6%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
        <mask
          id={`${uid}_bootTuckMask`}
          maskUnits="userSpaceOnUse"
          x="-140"
          y="0"
          width="640"
          height="640"
        >
          <rect x="-140" y="0" width="640" height="640" fill={`url(#${uid}_bootTuckGrad)`} />
        </mask>

        <linearGradient
          id={`${uid}_topTuckGrad`}
          x1="0"
          y1="0"
          x2="0"
          y2="640"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55.3%" stopColor="#FFFFFF" />
          <stop offset="57.2%" stopColor="#000000" />
          <stop offset="100%" stopColor="#000000" />
        </linearGradient>
        <mask
          id={`${uid}_topTuckMask`}
          maskUnits="userSpaceOnUse"
          x="-140"
          y="0"
          width="640"
          height="640"
        >
          <rect x="-140" y="0" width="640" height="640" fill={`url(#${uid}_topTuckGrad)`} />
        </mask>

        {/* Shoulder-Pivot Sleeve Split ClipPaths: cleanly detach painted top/dress sleeves along diagonal armpit seams so sleeves articulate with avatar poses */}
        <clipPath id={`${uid}_leftSleeveClip`} clipPathUnits="userSpaceOnUse">
          <path d="M -140 242 L 144 242 C 154 256 154 276 146 290 L 126 346 L 114 408 L -140 408 Z" />
          <circle cx="140" cy="274" r="16" />
        </clipPath>
        <clipPath id={`${uid}_rightSleeveClip`} clipPathUnits="userSpaceOnUse">
          <path
            d={
              isThreeQuarter
                ? 'M 206 242 L 500 242 L 500 408 L 242 408 L 228 346 L 204 290 C 198 276 198 256 206 242 Z'
                : 'M 216 242 L 500 242 L 500 408 L 246 408 L 234 346 L 214 290 C 206 276 206 256 216 242 Z'
            }
          />
          <circle cx={isThreeQuarter ? 212 : 220} cy="274" r="16" />
        </clipPath>
        <clipPath id={`${uid}_torsoCoreClip`} clipPathUnits="userSpaceOnUse">
          <path
            d={
              isThreeQuarter
                ? 'M -140 0 L 500 0 L 500 244 L 208 244 C 202 258 202 276 207 290 L 230 346 L 244 406 L 500 406 L 500 640 L -140 640 L -140 406 L 112 406 L 124 346 L 144 290 C 150 276 150 258 142 244 L -140 244 Z'
                : 'M -140 0 L 500 0 L 500 244 L 218 244 C 210 258 210 276 216 290 L 236 346 L 248 406 L 500 406 L 500 640 L -140 640 L -140 406 L 112 406 L 124 346 L 144 290 C 150 276 150 258 142 244 L -140 244 Z'
            }
          />
        </clipPath>
        <clipPath id={`${uid}_sideSleeveClip`} clipPathUnits="userSpaceOnUse">
          <path d="M 152 266 C 166 258 188 262 192 276 L 194 404 L 148 404 Z" />
        </clipPath>
        <clipPath id={`${uid}_sideTorsoClip`} clipPathUnits="userSpaceOnUse">
          <path
            clipRule="evenodd"
            d="M -140 0 L 500 0 L 500 640 L -140 640 Z M 154 274 L 190 274 L 192 404 L 150 404 Z"
          />
        </clipPath>

      </defs>

      {/* LAYER 1: CODEX AURA & EQUIPPED WEARABLE AURAS */}
      {codexAura && (
        <ellipse
          cx="180"
          cy="312"
          rx="168"
          ry="248"
          fill={codexAura.auraPrimary}
          opacity="0.16"
        />
      )}
      {renderSlotLayer('aura')}

      {/* Soft Studio Contact Shadow grounded cleanly beneath Highrise chibi feet (shrinks & glows when floating) */}
      <ellipse
        cx={isSide ? 184 : isThreeQuarter ? 186 : 180}
        cy="584"
        rx={(isSide ? 44 : isThreeQuarter ? 56 : 58) * (poseRig.isFloating ? 0.56 : 1)}
        ry={poseRig.isFloating ? 6 : 10}
        fill="#3B2232"
        opacity={poseRig.isFloating ? 0.12 : 0.18}
        filter={`url(#${uid}_softBlur)`}
      />
      {poseRig.isFloating && (
        <g opacity="0.72">
          <ellipse
            cx={182}
            cy={568}
            rx={62}
            ry={11}
            fill="none"
            stroke="#93C5FD"
            strokeWidth="2"
            strokeDasharray="6 6"
            opacity="0.65"
          />
          <path d="M 118 532 L 121 538 L 127 541 L 121 544 L 118 550 L 115 544 L 109 541 L 115 538 Z" fill="#FDE68A" />
          <path d="M 248 518 L 250.5 523 L 255.5 525.5 L 250.5 528 L 248 533 L 245.5 528 L 240.5 525.5 L 245.5 523 Z" fill="#BAE6FD" />
        </g>
      )}

      <g className={poseRig.isFloating ? 'animate-float-slow' : undefined}>
        <g transform={poseRig.body} style={poseTransitionStyle}>
          {isBack ? (
            <>
              {/* BACK VIEW (180°): Held plushies peek from behind her hip/arm */}
              {renderSlotLayer('plushie')}

              {/* BACK BODY */}
              {renderBodyTorsoAndLegs(false)}

              {/* 4-SIDED WEARABLE HANDS & MANICURED NAILS (tucked neatly under long sleeve cuffs when sleeved) */}
              {useWearableHandsItemLayer && hasPaintedFullSleevedUpper && renderWearableHandsAndNailsItemLayer()}

              {/* BACK CLOTHING (shoes, bottom, top, fullBody, jewelry — strictly UNDER long back hair!) */}
              {orderedBodySlots
                .filter((slot) => slot !== 'bag')
                .map((slot) => renderSlotLayer(slot))}

              {/* 4-SIDED WEARABLE HANDS & MANICURED NAILS (over bare wrists/skirts when sleeveless) */}
              {useWearableHandsItemLayer && !hasPaintedFullSleevedUpper && renderWearableHandsAndNailsItemLayer()}

              {/* BACK HEAD + HAIR + HAT IN LOCKSTEP */}
              <g transform={poseRig.head} style={poseTransitionStyle}>
                {renderHeadShell()}

                {paintedHairPng ? (
                  /* PAINTED 4-ANGLE COUTURE BACK HAIR CASCADES SEAMLESSLY OVER BACK HEAD & CLOTHES */
                  <image
                    href={paintedHairPng}
                    x={-140}
                    y={0}
                    width={640}
                    height={640}
                    preserveAspectRatio="xMidYMid meet"
                    onError={() => {
                      invalidateBrokenSpriteViews(wigSpriteKey);
                      setWigSpriteViews(null);
                    }}
                    style={{ pointerEvents: 'none' }}
                  />
                ) : (
                  <>
                    {/* BACK SKULL HAIR BASE (fallback while painted hairstyle generates) */}
                    <g>
                      <path
                        d="M 104 152 C 104 54 256 54 256 152 C 256 212 226 248 180 252 C 134 248 104 212 104 152 Z"
                        fill={hairFillId}
                        stroke={hairDeep}
                        strokeWidth="1.4"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M 206 60 C 234 72 256 104 256 152 C 256 212 226 248 180 252 C 216 236 234 196 232 146 C 230 106 220 76 206 60 Z"
                        fill={hairDeep}
                        opacity="0.42"
                      />
                    </g>

                    {/* LONG BACK HAIR CASCADES SEAMLESSLY OVER THE BACK OF HER CLOTHES */}
                    {renderBackHair()}

                    {/* GLOSSY TOP-LEFT CROWN SHINE & PARTING */}
                    {renderFrontHair()}
                  </>
                )}

                {/* HATS SIT ON TOP OF BACK CROWN */}
                {renderSlotLayer('hat')}
              </g>

              {/* BACKPACKS & BAGS REST CLEANLY OVER BACK CLOTHES & HAIR */}
              {renderSlotLayer('bag')}
            </>
          ) : (
            <>
              {/* LAYER 2: HIGHRISE `hair_back` BEHIND HEAD, SHOULDERS & CLOTHES (tracks head tilt!) */}
              <g transform={poseRig.head} style={poseTransitionStyle}>
                {paintedHairPng ? (
                  <image
                    href={paintedHairPng}
                    x={-140}
                    y={0}
                    width={640}
                    height={640}
                    preserveAspectRatio="xMidYMid meet"
                    mask={`url(#${uid}_hairBackMask)`}
                    onError={() => {
                      invalidateBrokenSpriteViews(wigSpriteKey);
                      setWigSpriteViews(null);
                    }}
                    style={{ pointerEvents: 'none' }}
                  />
                ) : (
                  renderBackHair()
                )}
              </g>

              {/* BACKPACKS ON FRONT/3/4 PEEK BEHIND SHOULDERS */}
              {!isSide &&
                resolvedBySlot.bag.some((eq) =>
                  /backpack|rucksack|knapsack|wing|pack/.test(
                    `${eq.item.name} ${eq.item.silhouetteName || ''}`.toLowerCase()
                  )
                ) &&
                renderSlotLayer('bag')}

              {/* LAYER 3: OFFICIAL HIGHRISE CHIBI BODY TORSO & LEGS */}
              {renderBodyTorsoAndLegs(isSide && !hasSleevedUpper)}

              {/* LAYER 3B: 4-SIDED WEARABLE HANDS & MANICURED NAILS UNDER LONG SLEEVE CUFFS */}
              {useWearableHandsItemLayer && hasPaintedFullSleevedUpper && renderWearableHandsAndNailsItemLayer()}

              {/* LAYER 4: FITTED BODY GARMENTS (shoes, bottom, top, fullBody in custom layer order) */}
              {orderedBodySlots
                .filter((slot) => slot !== 'bag' && slot !== 'jewelry')
                .map((slot) => renderSlotLayer(slot))}

              {/* LAYER 4B: SIDE-VIEW NEAR ARM + 4-SIDED WEARABLE HANDS & MANICURED NAILS OVER BOTTOMS/SKIRTS */}
              {isSide && !hasSleevedUpper && renderSideNearArm()}
              {useWearableHandsItemLayer && !hasPaintedFullSleevedUpper && renderWearableHandsAndNailsItemLayer()}

              {/* LAYER 4C: JEWELRY (necklaces/chokers cleanly on neck & over collars) */}
              {renderSlotLayer('jewelry')}

              {/* LAYER 5-8: CHIBI HEAD SHELL, SALON FACE, EYEWEAR, FRONT HAIR & HATS IN LOCKSTEP */}
              <g transform={poseRig.head} style={poseTransitionStyle}>
                {renderHeadShell()}
                {renderFace()}
                {renderSlotLayer('eyewear')}

                {paintedHairPng ? (
                  <image
                    href={paintedHairPng}
                    x={-140}
                    y={0}
                    width={640}
                    height={640}
                    preserveAspectRatio="xMidYMid meet"
                    mask={`url(#${uid}_hairFrontMask)`}
                    onError={() => {
                      invalidateBrokenSpriteViews(wigSpriteKey);
                      setWigSpriteViews(null);
                    }}
                    style={{ pointerEvents: 'none' }}
                  />
                ) : (
                  renderFrontHair()
                )}

                {renderSlotLayer('hat')}
              </g>

              {/* LAYER 9: HANDBAGS / TOTES / CROSSBODIES (and Side-View backpacks) */}
              {(isSide ||
                !resolvedBySlot.bag.some((eq) =>
                  /backpack|rucksack|knapsack|wing|pack/.test(
                    `${eq.item.name} ${eq.item.silhouetteName || ''}`.toLowerCase()
                  )
                )) &&
                renderSlotLayer('bag')}

              {/* LAYER 10: PLUSHIES & HANDHELD COMPANIONS */}
              {renderSlotLayer('plushie')}
            </>
          )}
        </g>
      </g>

      {isFront && null}
    </svg>
  );
};
