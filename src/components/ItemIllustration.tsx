import React, { useEffect, useId, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { CatalogItem, OwnedItem } from '../game/types';
import { isCatalogItemLoaded, RARITY_META } from '../game/itemEngine';
import {
  checkExistingSprite,
  checkExistingSpriteViews,
  getAllSpriteViewsFromMemory,
  getOrGenerateItemSprite,
  getSpriteFromMemory,
  getSpriteKey,
  getStaticManifestViewsSync,
  invalidateBrokenSpriteViews,
  SpriteViewMap,
  subscribeSpriteReady,
  subscribeSpritesReset,
  subscribeSpriteViewsReady,
} from '../services/spriteGenerator';
import { getDyedSpriteFromMemory, renderDyedSpriteDataUrl } from '../services/dyeEngine';
import { scrubGhostMannequinCanvas } from '../services/spriteScrubber';
import { resolveEffectiveColorwayDyeHex } from '../game/baseSpriteRegistry';
import { useDisplayPrefs } from '../context/DisplayPrefsContext';
import { getWigById } from '../game/incentivesEngine';
import {
  BeautyItemIllustration,
  BeautyItemKind,
  WigItemIllustration,
} from './BeautyItemIllustration';

interface ItemIllustrationProps {
  item: CatalogItem;
  size?: number;
  className?: string;
  silhouetteOnly?: boolean;
  owned?: OwnedItem;
  /** When true (default), auto-generates persistent Highrise PNG artwork as soon as the item enters the viewport. */
  autoGenerate?: boolean;
  /** Optional priority boost for active reveals / equipped highlights. */
  priority?: boolean;
  /** Optional subtle on-demand art button when autoGenerate is false and no art exists yet. */
  showGenerateButton?: boolean;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [180, 140, 150];
  const n = parseInt(clean, 16);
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
 * Boutique Painterly Item Illustration Renderer:
 * Displays high-detail persistent painterly anime-boutique PNG artwork from the
 * server SQLite + IndexedDB asset pipeline, with live updates and a clean
 * multi-stop painterly SVG fallback while generating or offline.
 */
const SalonCatalogItemIllustration: React.FC<ItemIllustrationProps> = ({
  item,
  size = 96,
  className = '',
  silhouetteOnly = false,
  owned,
  priority = false,
}) => {
  const ref = item.salonRef!;
  const content =
    ref.kind === 'wig' && ref.wigId ? (
      <WigItemIllustration
        wig={getWigById(ref.wigId)}
        color={owned?.customDyeHex || item.palette.primary}
        size={size}
        priority={priority}
      />
    ) : (
      <BeautyItemIllustration
        kind={(ref.beautyKind as BeautyItemKind) || 'lipBase'}
        swatch={ref.swatch || item.palette.primary}
        swatchSecondary={ref.swatchSecondary || item.palette.secondary}
        valueKey={ref.beautyValue}
        itemId={ref.beautyUnlockId || item.catalogId}
        itemName={item.name}
        size={size}
        priority={priority}
      />
    );

  const rarityMeta = RARITY_META[item.rarity];
  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${
        silhouetteOnly ? 'grayscale-[0.78] contrast-[0.92] opacity-55' : ''
      } ${className}`}
      style={{
        width: size,
        height: size,
        filter: silhouetteOnly ? `drop-shadow(0 0 6px ${rarityMeta.mutedBorder})` : undefined,
      }}
    >
      {content}
    </div>
  );
};

const autoCenteredThumbCache = new Map<string, string>();
const autoCenteredThumbPending = new Map<string, Promise<string>>();
const bestDisplayViewCache = new Map<string, string>();
const bestDisplayViewPending = new Map<string, Promise<string>>();

function isExplicitBackFeaturedItem(item: CatalogItem): boolean {
  const hay = `${item.name} ${item.silhouetteName || ''}`.toLowerCase();
  if (
    /\b(backpack|rucksack|knapsack|ita pack|plush pack|jetpack|quiver|wings|wing|cape|cloak|mantle|back bow|back ribbon|turtle shell|shell pack)\b/.test(
      hay
    )
  ) {
    return true;
  }
  if (item.category === 'bag' && /\b(pack|bagpack|harness|strap)\b/.test(hay)) {
    return true;
  }
  return false;
}

function measureScrubbedOpaqueCoverage(url: string, allowScrub: boolean): Promise<number> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !url) {
      resolve(0);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const nw = img.naturalWidth || 0;
        const nh = img.naturalHeight || 0;
        if (nw < 12 || nh < 12) {
          resolve(0);
          return;
        }
        const cw = 96;
        const ch = 96;
        const c = document.createElement('canvas');
        c.width = cw;
        c.height = ch;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(0);
          return;
        }
        ctx.drawImage(img, 0, 0, cw, ch);
        if (allowScrub) {
          scrubGhostMannequinCanvas(c, false);
        }
        const d = ctx.getImageData(0, 0, cw, ch).data;
        let count = 0;
        for (let i = 3; i < d.length; i += 4) {
          if (d[i] > 42) count++;
        }
        resolve(count);
      } catch {
        resolve(0);
      }
    };
    img.onerror = () => resolve(0);
    img.src = url;
  });
}

function pickBestViewForThumbnail(
  item: CatalogItem,
  spriteKey: string,
  views: SpriteViewMap
): Promise<string> {
  const fallback = views.threeQuarter || views.front || views.back || '';
  if (!views.back || views.back === fallback) {
    return Promise.resolve(fallback);
  }
  if (isExplicitBackFeaturedItem(item)) {
    bestDisplayViewCache.set(spriteKey, views.back);
    return Promise.resolve(views.back);
  }
  const cacheKey = `${spriteKey}|${fallback.slice(-18)}|${views.back.slice(-18)}`;
  const cached = bestDisplayViewCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  const inflight = bestDisplayViewPending.get(cacheKey);
  if (inflight) return inflight;

  // For categories that can live on the back (bags/backpacks, capes/tops, fullBody, auras, plushies),
  // dynamically show whichever side displays more of the actual item!
  const shouldCompareBack =
    item.category === 'bag' ||
    item.category === 'aura' ||
    item.category === 'top' ||
    item.category === 'fullBody' ||
    item.category === 'plushie';

  if (!shouldCompareBack) {
    bestDisplayViewCache.set(cacheKey, fallback);
    return Promise.resolve(fallback);
  }

  const allowScrub = item.category !== 'aura';
  const task = Promise.all([
    measureScrubbedOpaqueCoverage(fallback, allowScrub),
    measureScrubbedOpaqueCoverage(views.back, allowScrub),
  ])
    .then(([frontArea, backArea]) => {
      const winner = backArea > 40 && backArea > frontArea * 1.24 ? views.back : fallback;
      bestDisplayViewCache.set(cacheKey, winner);
      bestDisplayViewCache.set(spriteKey, winner);
      return winner;
    })
    .finally(() => {
      bestDisplayViewPending.delete(cacheKey);
    });

  bestDisplayViewPending.set(cacheKey, task);
  return task;
}

function ensureCenteredItemThumbnail(
  srcUrl: string,
  allowScrub: boolean,
  category?: string
): Promise<string> {
  const cacheKey = `${allowScrub ? 's1' : 's0'}|${category || 'any'}|${srcUrl}`;
  const cached = autoCenteredThumbCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  const inflight = autoCenteredThumbPending.get(cacheKey);
  if (inflight) return inflight;

  const task = new Promise<string>((resolve) => {
    if (typeof window === 'undefined') {
      resolve(srcUrl);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const nw = img.naturalWidth || 0;
        const nh = img.naturalHeight || 0;
        if (nw < 16 || nh < 16) {
          autoCenteredThumbCache.set(cacheKey, srcUrl);
          resolve(srcUrl);
          return;
        }
        const workScale = Math.min(1, 384 / Math.max(nw, nh));
        const ww = Math.max(24, Math.round(nw * workScale));
        const wh = Math.max(24, Math.round(nh * workScale));
        const workCanvas = document.createElement('canvas');
        workCanvas.width = ww;
        workCanvas.height = wh;
        const wctx = workCanvas.getContext('2d', { willReadFrequently: true });
        if (!wctx) {
          autoCenteredThumbCache.set(cacheKey, srcUrl);
          resolve(srcUrl);
          return;
        }
        wctx.imageSmoothingEnabled = true;
        wctx.imageSmoothingQuality = 'high';
        wctx.drawImage(img, 0, 0, ww, wh);

        // Strip ghost mannequin wireframes & heal chroma holes / arm bites BEFORE measuring bounds!
        if (allowScrub) {
          scrubGhostMannequinCanvas(workCanvas, false, category);
        }

        const data = wctx.getImageData(0, 0, ww, wh).data;
        let minX = ww;
        let minY = wh;
        let maxX = -1;
        let maxY = -1;
        for (let y = 0; y < wh; y++) {
          for (let x = 0; x < ww; x++) {
            if (data[(y * ww + x) * 4 + 3] > 34) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX <= minX + 4 || maxY <= minY + 4) {
          autoCenteredThumbCache.set(cacheKey, srcUrl);
          resolve(srcUrl);
          return;
        }

        const cropX = Math.max(0, minX - 2);
        const cropY = Math.max(0, minY - 2);
        const cropW = Math.max(8, Math.min(ww - cropX, maxX - minX + 5));
        const cropH = Math.max(8, Math.min(wh - cropY, maxY - minY + 5));

        const outSize = 256;
        const pad = Math.round(outSize * 0.032);
        const drawScale = (outSize - pad * 2) / Math.max(cropW, cropH);
        const dw = cropW * drawScale;
        const dh = cropH * drawScale;
        const dx = (outSize - dw) / 2;
        const dy = (outSize - dh) / 2;

        const outCanvas = document.createElement('canvas');
        outCanvas.width = outSize;
        outCanvas.height = outSize;
        const octx = outCanvas.getContext('2d');
        if (!octx) {
          autoCenteredThumbCache.set(cacheKey, srcUrl);
          resolve(srcUrl);
          return;
        }
        octx.imageSmoothingEnabled = true;
        octx.imageSmoothingQuality = 'high';
        octx.drawImage(workCanvas, cropX, cropY, cropW, cropH, dx, dy, dw, dh);
        const cropped = outCanvas.toDataURL('image/png');
        autoCenteredThumbCache.set(cacheKey, cropped);
        resolve(cropped);
      } catch {
        autoCenteredThumbCache.set(cacheKey, srcUrl);
        resolve(srcUrl);
      }
    };
    img.onerror = () => {
      autoCenteredThumbCache.set(cacheKey, srcUrl);
      resolve(srcUrl);
    };
    img.src = srcUrl;
  }).finally(() => {
    autoCenteredThumbPending.delete(cacheKey);
  });

  autoCenteredThumbPending.set(cacheKey, task);
  return task;
}

export const ItemIllustration: React.FC<ItemIllustrationProps> = (props) => {
  if (props.item.salonRef) {
    return <SalonCatalogItemIllustration {...props} />;
  }
  return <StandardItemIllustration {...props} />;
};

const StandardItemIllustration: React.FC<ItemIllustrationProps> = ({
  item,
  size = 96,
  className = '',
  silhouetteOnly = false,
  owned,
  autoGenerate = true,
  priority = false,
  showGenerateButton = false,
}) => {
  const { autoPaintEnabled } = useDisplayPrefs();
  const effectiveAutoGenerate = autoGenerate && autoPaintEnabled;
  const uid = useId().replace(/:/g, '');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const spriteKey = getSpriteKey(item, owned);
  const initialViews =
    getAllSpriteViewsFromMemory(spriteKey) ?? getStaticManifestViewsSync(item);
  const [reusedFromBase, setReusedFromBase] = useState<boolean>(() =>
    Boolean(initialViews?.reusedFromBase)
  );
  const customDyeHex = resolveEffectiveColorwayDyeHex(item, owned, reusedFromBase);
  const fabricStamp = owned?.fabricStamp ?? null;
  const hasCustomVisual = Boolean(customDyeHex || (fabricStamp && fabricStamp !== 'none'));

  const [aiSpriteUrl, setAiSpriteUrl] = useState<string | null>(() => {
    if (silhouetteOnly) return null;
    const cachedBest = bestDisplayViewCache.get(spriteKey);
    if (cachedBest) return cachedBest;
    const memViews = initialViews;
    if (memViews) {
      if (isExplicitBackFeaturedItem(item) && memViews.back) return memViews.back;
      return memViews.thumbnail ?? memViews.threeQuarter ?? memViews.front ?? null;
    }
    return getSpriteFromMemory(spriteKey);
  });
  const [dyedSpriteUrl, setDyedSpriteUrl] = useState<string | null>(() => {
    if (silhouetteOnly) return null;
    const raw = bestDisplayViewCache.get(spriteKey) ?? getSpriteFromMemory(spriteKey);
    if (!raw || !hasCustomVisual) return null;
    return getDyedSpriteFromMemory(raw, customDyeHex, fabricStamp);
  });
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [isInView, setIsInView] = useState<boolean>(() => priority || typeof IntersectionObserver === 'undefined');

  const isLoadedInCatalog = isCatalogItemLoaded(item.catalogId);

  // Observe viewport visibility so even 1,000+ item grids only paint cards currently on screen
  useEffect(() => {
    if (silhouetteOnly || isInView || !effectiveAutoGenerate) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '140px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [silhouetteOnly, isInView, effectiveAutoGenerate, spriteKey]);

  useEffect(() => {
    if (silhouetteOnly || !isLoadedInCatalog) {
      setAiSpriteUrl(null);
      setIsGeneratingAi(false);
      return;
    }

    let mounted = true;
    const resolveBestFromViews = (views: SpriteViewMap | null, fallbackUrl?: string | null) => {
      if (!mounted) return;
      if (views) {
        setReusedFromBase(Boolean(views.reusedFromBase));
        const immediate =
          bestDisplayViewCache.get(spriteKey) ??
          (isExplicitBackFeaturedItem(item) && views.back
            ? views.back
            : views.threeQuarter || views.front || views.back || fallbackUrl || null);
        if (immediate) setAiSpriteUrl(immediate);
        void pickBestViewForThumbnail(item, spriteKey, views).then((best) => {
          if (mounted && best) setAiSpriteUrl(best);
        });
      } else if (fallbackUrl) {
        setAiSpriteUrl(fallbackUrl);
      }
    };

    const memViews = getAllSpriteViewsFromMemory(spriteKey);
    const memHit = getSpriteFromMemory(spriteKey);
    if (memViews) {
      resolveBestFromViews(memViews, memHit);
      setIsGeneratingAi(false);
    } else if (memHit) {
      setAiSpriteUrl(memHit);
      setIsGeneratingAi(false);
      void checkExistingSpriteViews(item, owned).then((views) => {
        if (mounted && views) resolveBestFromViews(views, memHit);
      });
    } else {
      setAiSpriteUrl(null);
      void checkExistingSpriteViews(item, owned).then(async (existingViews) => {
        if (!mounted) return;
        if (existingViews) {
          resolveBestFromViews(existingViews);
          setIsGeneratingAi(false);
          return;
        }
        const existing = await checkExistingSprite(item, owned);
        if (!mounted) return;
        if (existing) {
          setAiSpriteUrl(existing);
          setIsGeneratingAi(false);
        } else if (effectiveAutoGenerate && isInView) {
          setIsGeneratingAi(true);
          const generated = await getOrGenerateItemSprite(item, owned, { priority });
          if (mounted) {
            const freshViews = getAllSpriteViewsFromMemory(spriteKey);
            if (freshViews) resolveBestFromViews(freshViews, generated);
            else if (generated) setAiSpriteUrl(generated);
            setIsGeneratingAi(false);
          }
        }
      });
    }

    const unsubscribe = subscribeSpriteReady((readyKey, url) => {
      if (mounted && readyKey === spriteKey) {
        const freshViews = getAllSpriteViewsFromMemory(spriteKey);
        if (freshViews) resolveBestFromViews(freshViews, url);
        else setAiSpriteUrl(url);
        setIsGeneratingAi(false);
      }
    });

    const unsubscribeViews = subscribeSpriteViewsReady((readyKey, views) => {
      if (mounted && readyKey === spriteKey) {
        resolveBestFromViews(views);
        setIsGeneratingAi(false);
      }
    });

    const unsubscribeReset = subscribeSpritesReset(() => {
      if (!mounted) return;
      bestDisplayViewCache.delete(spriteKey);
      setAiSpriteUrl(null);
      if (effectiveAutoGenerate && isInView) {
        setIsGeneratingAi(true);
        void getOrGenerateItemSprite(item, owned, { priority }).then((generated) => {
          if (mounted) {
            const freshViews = getAllSpriteViewsFromMemory(spriteKey);
            if (freshViews) resolveBestFromViews(freshViews, generated);
            else if (generated) setAiSpriteUrl(generated);
            setIsGeneratingAi(false);
          }
        });
      } else {
        setIsGeneratingAi(false);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
      unsubscribeViews();
      unsubscribeReset();
    };
  }, [
    item,
    item.category,
    item.silhouetteName,
    owned,
    silhouetteOnly,
    effectiveAutoGenerate,
    priority,
    isInView,
    spriteKey,
    isLoadedInCatalog,
  ]);

  // Live adaptive canvas scrub + auto-heal + tight-crop + dye compositor for PNG thumbnails
  const allowScrub = item.category !== 'aura';
  const [centeredThumbUrl, setCenteredThumbUrl] = useState<string | null>(() => {
    if (silhouetteOnly || !aiSpriteUrl) return null;
    return autoCenteredThumbCache.get(`${allowScrub ? 's1' : 's0'}|${item.category}|${aiSpriteUrl}`) ?? null;
  });

  useEffect(() => {
    if (silhouetteOnly || !aiSpriteUrl) {
      setCenteredThumbUrl(null);
      return;
    }
    const cacheKey = `${allowScrub ? 's1' : 's0'}|${item.category}|${aiSpriteUrl}`;
    const cached = autoCenteredThumbCache.get(cacheKey);
    if (cached) {
      setCenteredThumbUrl(cached);
      return;
    }
    let active = true;
    void ensureCenteredItemThumbnail(aiSpriteUrl, allowScrub, item.category).then((res) => {
      if (active) setCenteredThumbUrl(res);
    });
    return () => {
      active = false;
    };
  }, [silhouetteOnly, aiSpriteUrl, allowScrub, item.category]);

  useEffect(() => {
    const baseUrl = centeredThumbUrl ?? aiSpriteUrl;
    if (silhouetteOnly || !baseUrl || !hasCustomVisual) {
      setDyedSpriteUrl(null);
      return;
    }
    const mem = getDyedSpriteFromMemory(baseUrl, customDyeHex, fabricStamp);
    if (mem) {
      setDyedSpriteUrl(mem);
      return;
    }
    let active = true;
    void renderDyedSpriteDataUrl(baseUrl, customDyeHex, fabricStamp).then((res) => {
      if (active) setDyedSpriteUrl(res);
    });
    return () => {
      active = false;
    };
  }, [silhouetteOnly, centeredThumbUrl, aiSpriteUrl, hasCustomVisual, customDyeHex, fabricStamp]);

  const handleManualGenerate = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isGeneratingAi || silhouetteOnly) return;
    setIsGeneratingAi(true);
    const generated = await getOrGenerateItemSprite(item, owned, { priority: true });
    if (generated) {
      setAiSpriteUrl(generated);
    }
    setIsGeneratingAi(false);
  };

  const renderCraftHtmlOverlays = () => {
    if (silhouetteOnly || !owned) return null;
    const trim = owned.craftTrim && owned.craftTrim !== 'none' ? owned.craftTrim : null;
    if (!trim && !owned.makerSigned && !owned.needsMending) return null;
    return (
      <div className="pointer-events-none absolute inset-0 overflow-visible">
        {trim === 'lace' && (
          <svg viewBox="0 0 96 96" className="absolute inset-0 h-full w-full">
            <path
              d="M14 82 q6 -6 12 0 t12 0 t12 0 t12 0 t12 0 t12 0"
              fill="none"
              stroke="#FFF8F0"
              strokeWidth="3.2"
              strokeLinecap="round"
              opacity="0.92"
            />
          </svg>
        )}
        {trim === 'ribbon' && (
          <svg viewBox="0 0 96 96" className="absolute inset-0 h-full w-full">
            <g transform="translate(68 12) scale(0.85)">
              <path d="M12 12 L2 5 C0 9 1 15 5 17 Z" fill="#E17A9B" stroke="#7A2844" strokeWidth="1.2" />
              <path d="M12 12 L22 5 C24 9 23 15 19 17 Z" fill="#E17A9B" stroke="#7A2844" strokeWidth="1.2" />
              <circle cx="12" cy="12" r="2.8" fill="#FFFDF8" stroke="#7A2844" strokeWidth="1" />
            </g>
          </svg>
        )}
        {trim === 'goldPiping' && (
          <div className="absolute inset-1 rounded-xl border border-[#D4A853]/85 shadow-[inset_0_0_8px_rgba(212,168,83,0.32)]" />
        )}
        {trim === 'pearlStuds' && (
          <svg viewBox="0 0 96 96" className="absolute inset-0 h-full w-full">
            <circle cx="16" cy="18" r="2.8" fill="#FFFDFB" stroke="#94A3B8" strokeWidth="0.9" />
            <circle cx="80" cy="18" r="2.8" fill="#FFFDFB" stroke="#94A3B8" strokeWidth="0.9" />
            <circle cx="16" cy="78" r="2.8" fill="#FFFDFB" stroke="#94A3B8" strokeWidth="0.9" />
            <circle cx="80" cy="78" r="2.8" fill="#FFFDFB" stroke="#94A3B8" strokeWidth="0.9" />
          </svg>
        )}
        {trim === 'patchwork' && (
          <svg viewBox="0 0 96 96" className="absolute inset-0 h-full w-full">
            <rect
              x="8"
              y="8"
              width="80"
              height="80"
              rx="14"
              fill="none"
              stroke="#3D8B68"
              strokeWidth="1.8"
              strokeDasharray="4 4"
              opacity="0.72"
            />
          </svg>
        )}
        {owned.makerSigned && (
          <span
            title="Maker Signed Original"
            className="absolute bottom-1 left-1 flex h-4 w-4 items-center justify-center rounded-full border border-[#F5D38E] bg-[#9E3B63] text-[8px] font-black text-[#FFF7CC] shadow-xs"
          >
            ✦
          </span>
        )}
        {owned.needsMending && (
          <span
            title="Fixer-Upper · Quick-Stitch to restore"
            className="absolute top-1 left-1 rounded-md border border-dashed border-[#C85A82] bg-[#FFF1F5]/95 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wider text-[#9E3B63]"
          >
            Mend
          </span>
        )}
      </div>
    );
  };

  if (!silhouetteOnly && aiSpriteUrl) {
    const framedUrl = centeredThumbUrl ?? aiSpriteUrl;
    const displayUrl = hasCustomVisual ? (dyedSpriteUrl ?? framedUrl) : framedUrl;
    return (
      <div
        ref={containerRef}
        data-true-color="true"
        className={`item-true-color relative inline-flex items-center justify-center ${className}`}
        style={{ width: size, height: size }}
      >
        <img
          src={displayUrl}
          alt={item.name}
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => {
            invalidateBrokenSpriteViews(spriteKey);
            setAiSpriteUrl(null);
            setCenteredThumbUrl(null);
            setDyedSpriteUrl(null);
          }}
          className="h-full w-full object-contain drop-shadow-[0_10px_18px_rgba(31,29,36,0.22)] transition-transform duration-300"
        />
        {renderCraftHtmlOverlays()}
      </div>
    );
  }

  const patId = `pat_${uid}`;
  const holoId = `holo_${uid}`;
  const goldId = `gold_${uid}`;
  const mistId = `mist_${uid}`;
  const primGradId = `pgrad_${uid}`;
  const secGradId = `sgrad_${uid}`;
  const sheenId = `sheen_${uid}`;
  const quiltId = `quilt_${uid}`;
  const ribId = `rib_${uid}`;
  const softShadowId = `shd_${uid}`;

  const rarityMeta = RARITY_META[item.rarity];
  const stroke = silhouetteOnly ? rarityMeta.silhouetteStroke : '#2A1E24';
  const sw = silhouetteOnly ? 1.55 : 1.95;

  const effectivePrimary = customDyeHex || item.palette.primary;
  const effectiveSecondary = customDyeHex
    ? mixHex(customDyeHex, '#FFFFFF', 0.22)
    : item.palette.secondary;
  const pLight = mixHex(effectivePrimary, '#FFFFFF', 0.28);
  const pDark = mixHex(effectivePrimary, '#1C1119', 0.34);
  const sLight = mixHex(effectiveSecondary, '#FFFFFF', 0.26);
  const sDark = mixHex(effectiveSecondary, '#1C1119', 0.26);

  const effectiveShader =
    owned?.secondaryTraits?.find((t) => t.visualMod.shader)?.visualMod.shader ?? item.shader;
  const effectivePattern =
    owned?.secondaryTraits?.find((t) => t.visualMod.pattern)?.visualMod.pattern ?? item.pattern;

  const fillPrimary = silhouetteOnly
    ? rarityMeta.silhouettePrimary
    : !customDyeHex && effectiveShader === 'holographic'
      ? `url(#${holoId})`
      : !customDyeHex && effectiveShader === 'goldLeaf'
        ? `url(#${goldId})`
        : !customDyeHex && effectiveShader === 'spookyMist'
          ? `url(#${mistId})`
          : `url(#${primGradId})`;
  const fillSecondary = silhouetteOnly ? rarityMeta.silhouetteSecondary : `url(#${secGradId})`;
  const fillAccent = silhouetteOnly
    ? rarityMeta.silhouetteAccent
    : customDyeHex
      ? mixHex(customDyeHex, '#1C1119', 0.22)
      : item.palette.accent;
  const fillHighlight = silhouetteOnly
    ? rarityMeta.silhouetteHighlight
    : customDyeHex
      ? mixHex(customDyeHex, '#FFFFFF', 0.48)
      : item.palette.highlight;
  const patternFill = !silhouetteOnly && effectivePattern !== 'solid' ? `url(#${patId})` : null;

  const renderPatternOverlay = (shape: React.ReactNode) => {
    if (!patternFill) return null;
    return <g opacity={0.34}>{shape}</g>;
  };

  const renderSecondaryTraitOverlays = () => {
    if (silhouetteOnly || !owned?.secondaryTraits || owned.secondaryTraits.length === 0) return null;
    return (
      <g className="trait-overlays" pointerEvents="none">
        {owned.secondaryTraits.map((t) => {
          if (t.id === 'vintage') {
            return (
              <g key={t.id} opacity={0.78}>
                <rect x="14" y="14" width="68" height="68" rx="16" fill="none" stroke="#D97706" strokeWidth="1.5" strokeDasharray="4 4" />
                <circle cx="16" cy="16" r="2.5" fill="#B45309" stroke="#2A1E24" strokeWidth="1" />
                <circle cx="80" cy="16" r="2.5" fill="#B45309" stroke="#2A1E24" strokeWidth="1" />
                <circle cx="16" cy="80" r="2.5" fill="#B45309" stroke="#2A1E24" strokeWidth="1" />
                <circle cx="80" cy="80" r="2.5" fill="#B45309" stroke="#2A1E24" strokeWidth="1" />
              </g>
            );
          }
          if (t.id === 'handStitched') {
            return (
              <g key={t.id} opacity={0.88}>
                <path d="M20 20h56v56H20z" fill="none" stroke="#E07A5F" strokeWidth="1.8" strokeDasharray="3 3" />
                <path d="M24 24l4 4m40-4l-4 4M24 72l4-4m40 4l-4-4" stroke="#FAF8F5" strokeWidth="1.5" strokeLinecap="round" />
              </g>
            );
          }
          if (t.id === 'gildedTrim') {
            return (
              <g key={t.id} opacity={0.92}>
                <rect x="12" y="12" width="72" height="72" rx="18" fill="none" stroke="#F59E0B" strokeWidth="2.2" />
                <path d="M12 48h8M76 48h8M48 12v8M48 76v8" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
                <circle cx="48" cy="48" r="3.5" fill="#FEF08A" stroke="#2A1E24" strokeWidth="1.2" />
              </g>
            );
          }
          if (t.id === 'rarePattern') {
            return (
              <g key={t.id} opacity={0.7}>
                <path d="M30 30l36 36M66 30L30 66" stroke="#2563EB" strokeWidth="1.5" strokeDasharray="2 4" />
                <polygon points="48,18 53,28 63,30 55,38 57,48 48,43 39,48 41,38 33,30 43,28" fill="none" stroke="#2563EB" strokeWidth="1.2" />
              </g>
            );
          }
          if (t.id === 'embroideredFloral') {
            return (
              <g key={t.id} opacity={0.9}>
                <path d="M26 62c6-10 12-16 22-16" fill="none" stroke="#10B981" strokeWidth="1.8" strokeLinecap="round" />
                <circle cx="50" cy="44" r="4" fill="#34D399" stroke="#2A1E24" strokeWidth="1.2" />
                <circle cx="56" cy="48" r="3" fill="#F472B6" stroke="#2A1E24" strokeWidth="1" />
                <circle cx="44" cy="48" r="3" fill="#F472B6" stroke="#2A1E24" strokeWidth="1" />
              </g>
            );
          }
          if (t.id === 'spellboundGlow') {
            return (
              <g key={t.id} opacity={0.88}>
                <circle cx="28" cy="32" r="2.5" fill="#F3E8FF" stroke="#8E6CEF" strokeWidth="1" />
                <circle cx="68" cy="62" r="3" fill="#F3E8FF" stroke="#8E6CEF" strokeWidth="1" />
                <path d="M48 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#FEF08A" stroke="#8E6CEF" strokeWidth="1" />
              </g>
            );
          }
          return null;
        })}
      </g>
    );
  };

  const renderSemanticHighrisePreview = (): React.ReactNode | null => {
    const hay = `${item.name} ${item.silhouetteName || ''}`.toLowerCase();

    // TOPS: Hoodie, Tank/Bralette/Camisole, Trench/Coat/Blazer, Zip/Bomber, Tee
    if (item.category === 'top') {
      if (/\b(hoodie|pullover|anorak|parka)\b/.test(hay)) {
        return (
          <g>
            {/* Sculpted Hood */}
            <path d="M31 24c1-12 33-12 34 0l-5 8H36l-5-8z" fill={fillSecondary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            <path d="M36 22c4-6 20-6 24 0-4 6-20 6-24 0z" fill={pDark} opacity="0.55" />
            {/* Torso + Raglan Sleeves */}
            <path d="M29 24l-16 14-4 32 11 4 8-22v30h40V52l8 22 11-4-4-32-16-14-12 7H41l-12-7z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            {renderPatternOverlay(<rect x="28" y="28" width="40" height="52" fill={patternFill!} />)}
            {/* Ribbed Cuffs & Hem */}
            <rect x="28" y="75" width="40" height="7" rx="2" fill={fillSecondary} stroke={stroke} strokeWidth="1.5" />
            {/* Kangaroo Pocket */}
            <path d="M34 56h28l4 15H30l4-15z" fill={fillSecondary} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
            {!silhouetteOnly && (
              <>
                <path d="M43 31v15M53 31v15" stroke={fillHighlight} strokeWidth="2.1" strokeLinecap="round" />
                <circle cx="43" cy="46.5" r="1.5" fill={stroke} />
                <circle cx="53" cy="46.5" r="1.5" fill={stroke} />
                <path d="M32 34c5 4 9 10 8 18M64 34c-5 4-9 10-8 18" fill="none" stroke={pDark} strokeWidth="1.3" opacity="0.34" strokeLinecap="round" />
                <path d="M21 44l5 2M75 44l-5 2" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.42" strokeLinecap="round" />
              </>
            )}
          </g>
        );
      }
      if (/\b(tank|camisole|cami|bralette|bra|bustier|corset|halter|tube|crop top|singlet|undershirt)\b/.test(hay)) {
        return (
          <g>
            <path d="M34 18v15M62 18v15" stroke={fillSecondary} strokeWidth="4.2" strokeLinecap="round" />
            <path d="M34 18v15M62 18v15" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M30 31c6 5 12 6 18 2 6 4 12 3 18-2l4 46c-14 4-30 4-44 0l4-46z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            {renderPatternOverlay(<path d="M31 33h34l3 42H28l3-42z" fill={patternFill!} />)}
            <path d="M27 72c14 3.5 28 3.5 42 0" fill="none" stroke={fillSecondary} strokeWidth="3.2" strokeLinecap="round" />
            {!silhouetteOnly && (
              <>
                <path d="M36 42c4 10 4 20 2 28M60 42c-4 10-4 20-2 28" fill="none" stroke={pDark} strokeWidth="1.2" opacity="0.35" strokeLinecap="round" />
                <path d="M34 36c6 3 22 3 28 0" fill="none" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.42" strokeLinecap="round" />
              </>
            )}
          </g>
        );
      }
      if (/\b(tee|t-shirt|shirt|polo|jersey|henley)\b/.test(hay) && !/\b(jacket|coat|sweater|hoodie|cardigan)\b/.test(hay)) {
        return (
          <g>
            <path d="M29 20l-16 14 7 15 11-5v38h34V44l11 5 7-15-16-14-11 6H40l-11-6z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            {renderPatternOverlay(<rect x="31" y="25" width="34" height="55" fill={patternFill!} />)}
            <path d="M38 21c5 7 15 7 20 0" fill="none" stroke={fillSecondary} strokeWidth="3.4" strokeLinecap="round" />
            <path d="M38 21c5 7 15 7 20 0" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
            {!silhouetteOnly && (
              <>
                <path d="M33 76h30" stroke={stroke} strokeWidth="1.1" strokeDasharray="2.5 2" opacity="0.45" />
                <path d="M35 36c3 12 2 24 0 36M61 36c-3 12-2 24 0 36" fill="none" stroke={pDark} strokeWidth="1.2" opacity="0.28" />
                <path d="M20 35l5-4" stroke="#FFFFFF" strokeWidth="2" opacity="0.42" strokeLinecap="round" />
              </>
            )}
          </g>
        );
      }
    }

    // BOTTOMS: Boxer Briefs / Intimates / Shorts / Pleated Skirt / Jeans / Cargo
    if (item.category === 'bottom') {
      if (/\b(boxer|brief|underwear|boyshort|bloomer|trunks|bikini bottom|panty)\b/.test(hay)) {
        return (
          <g>
            <path d="M22 32h52l5 32H55l-7-11-7 11H17l5-32z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            {renderPatternOverlay(<path d="M22 34h52l4 28H55l-7-10-7 10H18l4-28z" fill={patternFill!} />)}
            <rect x="21" y="25" width="54" height="10" rx="3" fill={fillSecondary} stroke={stroke} strokeWidth="1.7" />
            {!silhouetteOnly && (
              <>
                <path d="M43 35v13M53 35v13" stroke={pDark} strokeWidth="1.4" opacity="0.42" strokeLinecap="round" />
                <rect x="42" y="27.5" width="12" height="5" rx="1.5" fill={fillHighlight} stroke={stroke} strokeWidth="1" />
                <path d="M20 60h19M57 60h19" stroke={stroke} strokeWidth="1.1" strokeDasharray="2 2" opacity="0.5" />
              </>
            )}
          </g>
        );
      }
      if (/\b(legging|tight|yoga|jogger|sweatpant)\b/.test(hay)) {
        return (
          <g>
            <path d="M29 18h38l3 64H54l-6-36-6 36H26l3-64z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            <rect x="28" y="16" width="40" height="8.5" rx="3" fill={fillSecondary} stroke={stroke} strokeWidth="1.6" />
            {!silhouetteOnly && (
              <>
                <path d="M35 28l-2 48M61 28l2 48" stroke="#FFFFFF" strokeWidth="1.8" opacity="0.28" strokeLinecap="round" />
                <rect x="26" y="76" width="16" height="6" rx="2" fill={fillSecondary} stroke={stroke} strokeWidth="1.4" />
                <rect x="54" y="76" width="16" height="6" rx="2" fill={fillSecondary} stroke={stroke} strokeWidth="1.4" />
              </>
            )}
          </g>
        );
      }
    }

    // SHOES: Boots / Sneakers / Heels / Loafers
    if (item.category === 'shoes') {
      if (/\b(boot|combat|chelsea|cowboy|western|riding|platform boot|thigh)\b/.test(hay)) {
        return (
          <g>
            <path d="M24 16h28l2 34c11 3 22 6 26 15v8H20V20a4 4 0 0 1 4-4z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            {renderPatternOverlay(<rect x="23" y="19" width="28" height="44" fill={patternFill!} />)}
            <path d="M18 70h64c2 0 2 10-4 11H44v-3H34v3H20c-3 0-3-11-2-11z" fill="#1E2230" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            {!silhouetteOnly && (
              <>
                <path d="M38 22v26" stroke={stroke} strokeWidth="1.3" opacity="0.45" />
                <path d="M34 28h10M34 35h10M34 42h10" stroke={fillHighlight} strokeWidth="2.1" strokeLinecap="round" />
                <path d="M58 58c6 0 12 2 16 6" fill="none" stroke="#FFFFFF" strokeWidth="2.2" opacity="0.52" strokeLinecap="round" />
              </>
            )}
          </g>
        );
      }
      if (/\b(heel|pump|stiletto|sandal|mule|loafer|oxford|flat)\b/.test(hay)) {
        return (
          <g>
            <path d="M18 36c6 18 18 24 34 20l26 5c4 3 3 11-4 12H40c-6 0-12-8-14-15v15h-8V36z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            <path d="M18 38c8 14 20 18 34 15" fill="none" stroke={fillSecondary} strokeWidth="2.5" strokeLinecap="round" />
            {!silhouetteOnly && (
              <path d="M58 63c6 0 11 1.5 14 4" fill="none" stroke="#FFFFFF" strokeWidth="2.2" opacity="0.6" strokeLinecap="round" />
            )}
          </g>
        );
      }
    }

    // HATS: Baseball Cap / Beanie / Sleep Mask
    if (item.category === 'hat') {
      if (/\b(cap|snapback|dad hat|baseball|trucker|visor)\b/.test(hay)) {
        return (
          <g>
            <path d="M22 56c0-22 14-32 28-32s26 10 26 32H22z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            <path d="M46 24c-2 10-2 22-2 32M54 24c4 10 6 22 6 32" fill="none" stroke={stroke} strokeWidth="1.1" opacity="0.38" />
            <path d="M20 55c24-6 48-4 68 5-16 10-46 11-68 2v-7z" fill={fillSecondary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            <circle cx="50" cy="23.5" r="2.8" fill={fillAccent} stroke={stroke} strokeWidth="1.3" />
            {!silhouetteOnly && (
              <>
                <circle cx="38" cy="40" r="5" fill={fillHighlight} stroke={stroke} strokeWidth="1.3" />
                <path d="M32 61c18 3 36 2 50-1" fill="none" stroke="#FFFFFF" strokeWidth="1.8" opacity="0.45" strokeLinecap="round" />
              </>
            )}
          </g>
        );
      }
      if (/\b(beanie|knit|toque|skully|slouch)\b/.test(hay) && !/\b(cat|ear)\b/.test(hay)) {
        return (
          <g>
            <circle cx="48" cy="18" r="7" fill={fillSecondary} stroke={stroke} strokeWidth={sw} />
            <path d="M22 56c0-22 10-34 26-34s26 12 26 34H22z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            {!silhouetteOnly && <path d="M22 56c0-22 10-34 26-34s26 12 26 34H22z" fill={`url(#${ribId})`} opacity="0.7" />}
            <rect x="18" y="51" width="60" height="17" rx="6.5" fill={fillSecondary} stroke={stroke} strokeWidth={sw} />
            <path d="M28 52v15M38 52v15M48 52v15M58 52v15M68 52v15" stroke={stroke} strokeWidth="1.1" opacity="0.35" />
            {!silhouetteOnly && <rect x="40" y="55" width="16" height="9" rx="2" fill={fillHighlight} stroke={stroke} strokeWidth="1.2" />}
          </g>
        );
      }
    }

    // PLUSHIES & PETS: Semantic Highrise Animal Companions (Squirrel, Swan/Bird, Fox/Cat, Dog/Puppy, Dragon)
    if (item.category === 'plushie') {
      if (/\b(squirrel|chipmunk|acorn)\b/.test(hay)) {
        return (
          <g>
            {/* Big Fluffy Curled Squirrel Tail */}
            <path d="M34 74C12 72 8 44 22 26c10-12 24-6 22 8-2 10-12 12-10 22 2 6 8 8 12 8z" fill={fillSecondary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            {!silhouetteOnly && <path d="M22 36c4-7 12-8 14-2" fill="none" stroke={fillHighlight} strokeWidth="2.4" strokeLinecap="round" opacity="0.75" />}
            {/* Body & Head */}
            <ellipse cx="55" cy="65" rx="16" ry="15" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
            <path d="M44 33l-2-12 10 7zM65 33l3-12-10 7z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            <ellipse cx="55" cy="42" rx="16" ry="14" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
            {!silhouetteOnly && (
              <>
                <ellipse cx="56" cy="67" rx="9" ry="9.5" fill={fillHighlight} opacity="0.9" />
                <circle cx="49" cy="41" r="2.6" fill={stroke} />
                <circle cx="62" cy="41" r="2.6" fill={stroke} />
                <circle cx="48.2" cy="40.1" r="1" fill="#FFFFFF" />
                <circle cx="61.2" cy="40.1" r="1" fill="#FFFFFF" />
                <ellipse cx="44" cy="46" rx="3.2" ry="1.7" fill="#F472B6" opacity="0.45" />
                <ellipse cx="66" cy="46" rx="3.2" ry="1.7" fill="#F472B6" opacity="0.45" />
                <circle cx="56" cy="44.5" r="1.7" fill={stroke} />
                {/* Cute Held Acorn */}
                <ellipse cx="57" cy="64" rx="5.5" ry="6.2" fill="#B45309" stroke={stroke} strokeWidth="1.4" />
                <path d="M51 61c3-4 9-4 12 0z" fill="#78350F" stroke={stroke} strokeWidth="1.3" />
              </>
            )}
          </g>
        );
      }
      if (/\b(swan|duck|duckling|bird|owl|dove|chick|parrot|goose|penguin)\b/.test(hay)) {
        return (
          <g>
            {/* Graceful Highrise Chibi Bird / Swan Body & Wings */}
            <path d="M22 62c4-12 18-16 34-14 14 2 22 10 22 20-4 10-20 14-36 12-14-2-22-8-20-18z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            <path d="M32 54c12-4 24 0 32 10-10 6-24 6-34-2z" fill={fillSecondary} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M56 54c-4-12-2-24 4-30 6-6 14-2 14 6 0 10-6 18-8 26z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            {!silhouetteOnly && (
              <>
                <path d="M72 30l8 3-8 4z" fill="#F59E0B" stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" />
                <circle cx="67" cy="29" r="2.2" fill={stroke} />
                <circle cx="66.3" cy="28.3" r="0.8" fill="#FFFFFF" />
                <ellipse cx="63" cy="33" rx="2.6" ry="1.4" fill="#F472B6" opacity="0.45" />
                <path d="M36 58c8-1 16 1 22 6" fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.55" strokeLinecap="round" />
              </>
            )}
          </g>
        );
      }
      if (/\b(dog|puppy|pup|corgi|shiba|fox|wolf)\b/.test(hay)) {
        return (
          <g>
            <path d="M68 70c12-2 16-14 8-22" fill="none" stroke={fillSecondary} strokeWidth="7.5" strokeLinecap="round" />
            <path d="M68 70c12-2 16-14 8-22" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M28 34l-3-16 15 10zM68 34l3-16-15 10z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            <ellipse cx="48" cy="65" rx="20" ry="16" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
            <ellipse cx="48" cy="40" rx="20" ry="16" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
            {!silhouetteOnly && (
              <>
                <path d="M31 30l-1-8 8 5zM65 30l1-8-8 5z" fill={fillSecondary} />
                <ellipse cx="48" cy="46" rx="10" ry="6.5" fill={fillHighlight} />
                <ellipse cx="48" cy="43" rx="3" ry="2" fill={stroke} />
                <circle cx="40" cy="38" r="2.5" fill={stroke} />
                <circle cx="56" cy="38" r="2.5" fill={stroke} />
                <circle cx="39.2" cy="37.2" r="0.9" fill="#FFFFFF" />
                <circle cx="55.2" cy="37.2" r="0.9" fill="#FFFFFF" />
                <path d="M45 47c1.5 2 4.5 2 6 0" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
              </>
            )}
          </g>
        );
      }
    }

    // BAGS: Backpack specifically vs Crossbody
    if (item.category === 'bag' && /\b(backpack|rucksack|knapsack|pack)\b/.test(hay)) {
      return (
        <g>
          <path d="M35 24v-6a13 13 0 0 1 26 0v6" fill="none" stroke={stroke} strokeWidth="3.4" strokeLinecap="round" />
          <rect x="20" y="24" width="56" height="58" rx="16" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
          {renderPatternOverlay(<rect x="23" y="27" width="50" height="52" rx="13" fill={patternFill!} />)}
          <path d="M22 42c16 5 36 5 52 0" fill="none" stroke={stroke} strokeWidth="1.6" />
          <rect x="28" y="49" width="40" height="24" rx="7" fill={fillSecondary} stroke={stroke} strokeWidth="1.7" />
          {!silhouetteOnly && (
            <>
              <rect x="43" y="38.5" width="10" height="7" rx="2" fill="#F2C864" stroke={stroke} strokeWidth="1.3" />
              <path d="M33 55h30" stroke={stroke} strokeWidth="1.4" opacity="0.55" />
              <circle cx="48" cy="55" r="2.1" fill="#F2C864" stroke={stroke} strokeWidth="1" />
              <path d="M26 32c6-4 14-5 22-4" fill="none" stroke="#FFFFFF" strokeWidth="2.2" opacity="0.45" strokeLinecap="round" />
            </>
          )}
        </g>
      );
    }

    return null;
  };

  const renderShape = () => {
    const semantic = renderSemanticHighrisePreview();
    if (semantic) return semantic;

    const s = item.silhouetteIndex;

    switch (item.category) {
      case 'hat':
        if (s === 1) {
          // Stitched Streetwear Bucket Hat with Embroidered Frog Crest & Brim Stitching
          return (
            <g>
              <path d="M24 52c2-18 11-26 24-26s22 8 24 26H24z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {renderPatternOverlay(<path d="M26 51c2-15 10-22 22-22s20 7 22 22H26z" fill={patternFill!} />)}
              <path d="M39 27v24M57 27v24" stroke={stroke} strokeWidth="0.95" opacity="0.38" />
              <path d="M11 62c11-12 63-12 74 0-12 9-62 9-74 0z" fill={fillSecondary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {!silhouetteOnly && (
                <>
                  <path d="M17 61c17-6 45-6 62 0M20 64c15-5 41-5 56 0" fill="none" stroke={stroke} strokeWidth="0.85" strokeDasharray="2.5 2" opacity="0.5" />
                  <circle cx="48" cy="40" r="6.8" fill={fillHighlight} stroke={stroke} strokeWidth="1.5" />
                  <circle cx="45.6" cy="39" r="1.4" fill={stroke} />
                  <circle cx="50.4" cy="39" r="1.4" fill={stroke} />
                  <circle cx="45.2" cy="38.6" r="0.5" fill="#FFFFFF" />
                  <circle cx="50" cy="38.6" r="0.5" fill="#FFFFFF" />
                  <path d="M45.5 42.8c1.5 1.3 3.5 1.3 5 0" fill="none" stroke={stroke} strokeWidth="1.2" strokeLinecap="round" />
                </>
              )}
            </g>
          );
        }
        if (s === 2) {
          // Cat-Ear Rib-Knit Boutique Beanie with Metal Piercing Rings & Label Patch
          return (
            <g>
              <path d="M24 44l-3-22 15 10c7-4 17-4 24 0l15-10-3 22v14H24V44z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {!silhouetteOnly && <path d="M24 44l-3-22 15 10c7-4 17-4 24 0l15-10-3 22v14H24V44z" fill={`url(#${ribId})`} />}
              {renderPatternOverlay(<rect x="25" y="34" width="46" height="24" rx="6" fill={patternFill!} />)}
              <rect x="20" y="52" width="56" height="16" rx="6.5" fill={fillSecondary} stroke={stroke} strokeWidth={sw} />
              <path d="M29 53v14M38 53v14M48 53v14M58 53v14M67 53v14" stroke={stroke} strokeWidth="1.15" opacity="0.36" />
              {!silhouetteOnly && (
                <>
                  <circle cx="24" cy="28" r="2.6" fill="none" stroke="#E2E8F0" strokeWidth="1.5" />
                  <rect x="40" y="55.5" width="16" height="9" rx="2" fill="#FFFDFB" stroke={stroke} strokeWidth="1.3" />
                  <path d="M44 60h8" stroke={stroke} strokeWidth="1.1" opacity="0.55" />
                </>
              )}
            </g>
          );
        }
        if (s === 3) {
          // Sculpted Suede Rodeo Hat with Braided Leather Band & Gold Buckle
          return (
            <g>
              <path d="M26 56l6-29c5 5 11 5 16 0 5 5 11 5 16 0l6 29H26z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <rect x="26.5" y="48" width="43" height="8" rx="1.5" fill={fillAccent} stroke={stroke} strokeWidth="1.7" />
              <path d="M9 56c16 14 62 14 78 0-8 17-70 17-78 0z" fill={fillSecondary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {!silhouetteOnly && (
                <>
                  <rect x="42" y="48.5" width="12" height="7" rx="1.5" fill="#F2C864" stroke={stroke} strokeWidth="1.3" />
                  <circle cx="48" cy="52" r="1.4" fill="#FFFDF8" />
                </>
              )}
            </g>
          );
        }
        if (s === 4) {
          // Jeweled Velvet & Filigree Couture Crown
          return (
            <g>
              <path d="M18 66l-5-33 19 15 16-25 16 25 19-15-5 33H18z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <rect x="18" y="60" width="60" height="10" rx="3.5" fill={fillSecondary} stroke={stroke} strokeWidth="1.8" />
              {!silhouetteOnly && (
                <>
                  <circle cx="48" cy="23" r="3" fill="#FEF08A" stroke={stroke} strokeWidth="1.2" />
                  <circle cx="13" cy="33" r="2.4" fill="#FEF08A" stroke={stroke} strokeWidth="1.2" />
                  <circle cx="83" cy="33" r="2.4" fill="#FEF08A" stroke={stroke} strokeWidth="1.2" />
                  <path d="M48 43l5 6.5-5 6.5-5-6.5z" fill="#FACC15" stroke={stroke} strokeWidth="1.3" />
                  <circle cx="30" cy="54" r="3.2" fill="#FB7185" stroke={stroke} strokeWidth="1.3" />
                  <circle cx="66" cy="54" r="3.2" fill="#38BDF8" stroke={stroke} strokeWidth="1.3" />
                  <path d="M24 65h48" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.55" strokeDasharray="3 4" />
                </>
              )}
            </g>
          );
        }
        if (s === 5) {
          // Coquette Satin Ribbon Bow Headband with Pearl Center
          return (
            <g>
              <path d="M22 69c0-29 52-29 52 0" fill="none" stroke={fillAccent} strokeWidth="5.5" strokeLinecap="round" />
              <path d="M22 69c0-29 52-29 52 0" fill="none" stroke={stroke} strokeWidth="1.2" strokeLinecap="round" opacity="0.45" />
              {/* Ribbon Tails */}
              <path d="M44 47l-9 18 7-3 5-14zM52 47l9 18-7-3-5-14z" fill={fillSecondary} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
              {/* Sculpted Bow Loops */}
              <path d="M48 44L21 26c-7 10-5 24 6 28l21-10z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <path d="M48 44l27-18c7 10 5 24-6 28L48 44z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <path d="M27 38l15 6M69 38l-15 6" stroke={stroke} strokeWidth="1.15" opacity="0.4" />
              <circle cx="48" cy="44" r="6.8" fill={fillSecondary} stroke={stroke} strokeWidth="1.7" />
              {!silhouetteOnly && <circle cx="48" cy="44" r="3" fill="#FFFDF8" stroke={stroke} strokeWidth="1" />}
            </g>
          );
        }
        // Parisian Wool Artist Beret with Satin Trim & Pearl Pin (0)
        return (
          <g>
            <path d="M48 25v-5" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
            <ellipse cx="48" cy="46" rx="35" ry="18" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
            {renderPatternOverlay(<ellipse cx="48" cy="46" rx="32" ry="15" fill={patternFill!} />)}
            <path d="M22 44c14-11 38-11 52 0" fill="none" stroke="#FFFFFF" strokeWidth="1.8" opacity="0.34" strokeLinecap="round" />
            <rect x="23" y="56" width="50" height="9.5" rx="4.5" fill={fillSecondary} stroke={stroke} strokeWidth="1.8" />
            {!silhouetteOnly && (
              <circle cx="64" cy="48" r="3.2" fill="#FFFDF8" stroke="#D4AF37" strokeWidth="1.5" />
            )}
          </g>
        );

      case 'eyewear':
        if (s === 0) {
          // Translucent Acetate Heart Shades with Specular Glare
          return (
            <g>
              <line x1="42" y1="48" x2="54" y2="48" stroke={stroke} strokeWidth="2.1" />
              <path d="M29 65s-16.5-9-16.5-20.5a9.2 9.2 0 0 1 16.5-5 9.2 9.2 0 0 1 16.5 5C45.5 56 29 65 29 65z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <path d="M67 65s-16.5-9-16.5-20.5a9.2 9.2 0 0 1 16.5-5 9.2 9.2 0 0 1 16.5 5C83.5 56 67 65 67 65z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {!silhouetteOnly && (
                <>
                  <path d="M20 45l7-6M58 45l7-6" stroke="#FFFFFF" strokeWidth="2.5" opacity="0.78" strokeLinecap="round" />
                  <circle cx="38" cy="43" r="1.4" fill="#FFFFFF" opacity="0.85" />
                  <circle cx="76" cy="43" r="1.4" fill="#FFFFFF" opacity="0.85" />
                </>
              )}
            </g>
          );
        }
        if (s === 1) {
          // Rimless Y2K Star-Cut Gradient Sunglasses
          return (
            <g>
              <line x1="42" y1="48" x2="54" y2="48" stroke="#D4AF37" strokeWidth="2.4" />
              <path d="M28 28l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <path d="M68 28l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {!silhouetteOnly && (
                <path d="M23 42l5-5M63 42l5-5" stroke="#FFFFFF" strokeWidth="2.1" opacity="0.72" strokeLinecap="round" />
              )}
            </g>
          );
        }
        if (s === 3) {
          // Iridescent Cyber Plasma Visor with Chrome Temple Hinges
          return (
            <g>
              <path d="M12 42l8-10c14-4 42-4 56 0l8 10-4 22c-18 8-46 8-64 0l-4-22z" fill="#3B3A54" stroke={stroke} strokeWidth={sw + 0.3} strokeLinejoin="round" />
              <path d="M17 44c16-6 46-6 62 0l-4 17c-16 6-38 6-54 0l-4-17z" fill={silhouetteOnly ? fillPrimary : `url(#${holoId})`} stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
              {!silhouetteOnly && (
                <>
                  <path d="M22 52c8-5 16 5 26 0s18-6 26-1" fill="none" stroke="#FFFFFF" strokeWidth="2.4" opacity="0.88" strokeLinecap="round" />
                  <path d="M24 56c10 4 20-3 30 2s14-2 18-4" fill="none" stroke="#F472B6" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
                </>
              )}
            </g>
          );
        }
        if (s === 4) {
          // Filigree Gold Monocle with Pearl Chain
          return (
            <g>
              <path d="M64 52c8 10 8 20 2 28" fill="none" stroke="#D97706" strokeWidth="2.2" strokeDasharray="2.5 2.5" strokeLinecap="round" />
              <circle cx="48" cy="46" r="20" fill={fillSecondary} stroke={stroke} strokeWidth="2.4" />
              <circle cx="48" cy="46" r="14.5" fill={silhouetteOnly ? '#E2DCE6' : '#E0F2FE'} stroke="#D97706" strokeWidth="2.2" />
              {!silhouetteOnly && <path d="M39 41l7-6" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />}
            </g>
          );
        }
        // Tortoise Wire Glasses (2) & Sharp Designer Cat-Eye Shades (5)
        return (
          <g>
            <path d="M42 48c3-3 9-3 12 0" fill="none" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />
            {s === 5 ? (
              <>
                <path d="M11 37l31 5-4 18c-10 4-21 0-23-10l-4-13z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
                <path d="M85 37l-31 5 4 18c10 4 21 0 23-10l4-13z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
                {!silhouetteOnly && (
                  <>
                    <circle cx="16" cy="40" r="1.4" fill="#F6C85F" />
                    <circle cx="80" cy="40" r="1.4" fill="#F6C85F" />
                    <path d="M19 45l7 2M77 45l-7 2" stroke="#FFFFFF" strokeWidth="2.1" opacity="0.72" strokeLinecap="round" />
                  </>
                )}
              </>
            ) : (
              <>
                <circle cx="29" cy="49" r="15" fill={fillSecondary} stroke={stroke} strokeWidth="2.5" />
                <circle cx="67" cy="49" r="15" fill={fillSecondary} stroke={stroke} strokeWidth="2.5" />
                {!silhouetteOnly && (
                  <path d="M21 43l6-5M59 43l6-5" stroke="#FFFFFF" strokeWidth="2.4" opacity="0.82" strokeLinecap="round" />
                )}
              </>
            )}
          </g>
        );

      case 'top':
        if (s === 1) {
          // Tailored Varsity / Patched Denim Street Jacket
          return (
            <g>
              <path d="M28 20l-16 14-4 34 11 4 8-22v32h42V50l8 22 11-4-4-34-16-14-12 6H40l-12-6z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {renderPatternOverlay(<rect x="28" y="24" width="40" height="56" fill={patternFill!} />)}
              <path d="M36 20l12 13 12-13" fill={fillAccent} stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
              <line x1="48" y1="33" x2="48" y2="82" stroke={stroke} strokeWidth="1.7" />
              <rect x="31" y="38" width="12" height="12" rx="2" fill={fillPrimary} stroke={stroke} strokeWidth="1.5" />
              <rect x="53" y="38" width="12" height="12" rx="2" fill={fillPrimary} stroke={stroke} strokeWidth="1.5" />
              {!silhouetteOnly && (
                <>
                  <path d="M34 32v48M62 32v48" stroke={stroke} strokeWidth="0.9" strokeDasharray="2.5 2.5" opacity="0.45" />
                  <circle cx="37" cy="44" r="2.4" fill="#FFFDFB" stroke={stroke} strokeWidth="1.1" />
                  <circle cx="59" cy="44" r="2.4" fill="#FACC15" stroke={stroke} strokeWidth="1.1" />
                  <rect x="31" y="56" width="11" height="9" rx="1.8" fill="#E45B4C" stroke={stroke} strokeWidth="1.2" />
                  <circle cx="59" cy="60" r="4" fill="#F4845F" stroke={stroke} strokeWidth="1.2" />
                  <path d="M18 46l5 2M17 53l5 2M73 48l5-2M74 55l5-2" stroke={stroke} strokeWidth="1.1" opacity="0.42" />
                </>
              )}
            </g>
          );
        }
        if (s === 2) {
          // Cropped Boutique Cardigan / Iridescent Y2K Zip Jacket
          return (
            <g>
              <path d="M34 18h28l2 10 18 12 4 34-12 3-7-23v26H29V54l-7 23-12-3 4-34 18-12 2-10z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {!silhouetteOnly && <path d="M29 28h38v52H29z" fill={`url(#${ribId})`} opacity="0.6" />}
              <path d="M29 44l19 10 19-10v10L48 64 29 54V44z" fill={fillSecondary} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
              <line x1="48" y1="20" x2="48" y2="80" stroke={stroke} strokeWidth="1.8" />
              <path d="M36 18h24v10H36z" fill={fillHighlight} stroke={stroke} strokeWidth="1.6" />
              {!silhouetteOnly && (
                <>
                  {[35, 47, 59, 71].map((by) => (
                    <circle key={by} cx="48" cy={by} r="2.2" fill="#FFFDF8" stroke={stroke} strokeWidth="1" />
                  ))}
                  <path d="M29 75h38" stroke={stroke} strokeWidth="1.3" opacity="0.5" />
                </>
              )}
            </g>
          );
        }
        if (s === 4) {
          // Belted Velvet Trench / Layered Battle Vest with Pins
          return (
            <g>
              <path d="M30 16h36l6 14-5 16 4 36H25l4-36-5-16 6-14z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {renderPatternOverlay(<rect x="28" y="20" width="40" height="60" fill={patternFill!} />)}
              <path d="M37 16l11 18 11-18" fill={fillAccent} stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
              <line x1="48" y1="34" x2="48" y2="82" stroke={stroke} strokeWidth="1.7" />
              <rect x="27" y="54" width="42" height="6.5" rx="2" fill={fillSecondary} stroke={stroke} strokeWidth="1.5" />
              {!silhouetteOnly && (
                <>
                  <rect x="44" y="53.5" width="8" height="7.5" rx="1.5" fill="#F2C864" stroke={stroke} strokeWidth="1.2" />
                  <circle cx="37" cy="39" r="3.4" fill="#E45B4C" stroke={stroke} strokeWidth="1.2" />
                  <circle cx="59" cy="39" r="3.4" fill="#FACC15" stroke={stroke} strokeWidth="1.2" />
                  <circle cx="59" cy="48" r="2.6" fill="#34D399" stroke={stroke} strokeWidth="1.1" />
                </>
              )}
            </g>
          );
        }
        if (s === 5) {
          // Coquette Puff-Sleeve Lace Blouse with Satin Ribbon Tie
          return (
            <g>
              <path d="M33 22c-16 2-24 18-17 34l14 4 3-14v34h30V46l3 14 14-4c7-16-1-32-17-34l-15 8-15-8z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {renderPatternOverlay(<rect x="33" y="28" width="30" height="50" fill={patternFill!} />)}
              <path d="M36 22c6 9 18 9 24 0" fill="#FFFDFB" stroke={stroke} strokeWidth="1.6" />
              {!silhouetteOnly && (
                <>
                  <path d="M48 33l-7-4v8l7-4 7-4v8z" fill={fillSecondary} stroke={stroke} strokeWidth="1.2" />
                  <path d="M33 78c4 3 8 0 12 3s8 0 12 3 6-2 6-6" fill="none" stroke="#FFFDFB" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M22 36c3 4 4 9 3 14M74 36c-3 4-4 9-3 14" fill="none" stroke={stroke} strokeWidth="1" opacity="0.35" strokeLinecap="round" />
                </>
              )}
            </g>
          );
        }
        // Cozy Cable-Knit Sweater (0) & Studio Graphic Tee (3)
        return (
          <g>
            <path d="M28 20l-16 17 8 28 11-2 2-20v37h30V43l2 20 11 2 8-28-16-17-10 5H38l-10-5z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            {!silhouetteOnly && s === 0 && <rect x="33" y="24" width="30" height="52" fill={`url(#${ribId})`} opacity="0.55" />}
            {renderPatternOverlay(<rect x="33" y="25" width="30" height="52" fill={patternFill!} />)}
            <path d="M37 21c5 7 17 7 22 0" fill="none" stroke={fillSecondary} strokeWidth="3.4" strokeLinecap="round" />
            <path d="M37 21c5 7 17 7 22 0" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
            <rect x="33" y="73" width="30" height="6" rx="1.5" fill={fillSecondary} stroke={stroke} strokeWidth="1.5" />
            {!silhouetteOnly && (
              <>
                <rect x="39" y="38" width="18" height="22" rx="3" fill={fillSecondary} stroke={stroke} strokeWidth="1.4" />
                <path d="M48 42l2.3 5 5.4.6-4 3.6 1 5.3-4.7-2.6-4.7 2.6 1-5.3-4-3.6 5.4-.6z" fill={fillHighlight} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
                <path d="M20 44l4 2M76 44l-4 2M35 66l4-2M61 66l-4-2" stroke={stroke} strokeWidth="1" opacity="0.4" strokeLinecap="round" />
              </>
            )}
          </g>
        );

      case 'bottom':
        if (s === 0 || s === 5) {
          // Knife-Pleated / Ruffled Boutique Mini Skirt with Satin Waist Ribbon
          return (
            <g>
              <path d="M27 26h42l15 48c-16 4-56 4-72 0l15-48z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {renderPatternOverlay(<path d="M28 28h40l13 44H15l13-44z" fill={patternFill!} />)}
              <rect x="25" y="21" width="46" height="9" rx="3" fill={fillSecondary} stroke={stroke} strokeWidth="1.8" />
              {!silhouetteOnly && (
                <>
                  <path d="M35 30l-7 43h8l4-43zM53 30l4 43h8l-7-43z" fill={pDark} opacity="0.22" />
                  <path d="M36 30l-6 43M48 30v44M60 30l6 43" stroke={stroke} strokeWidth="1.35" opacity="0.55" />
                  <circle cx="48" cy="25.5" r="2.2" fill="#F2C864" stroke={stroke} strokeWidth="1.1" />
                  {s === 5 ? (
                    <path d="M14 73c6 4 12 0 18 3s12-2 18 2 12-2 18 2 10-3 14-6" fill="none" stroke="#FFFDFB" strokeWidth="2.4" strokeLinecap="round" />
                  ) : (
                    <path d="M16 69c18 3 46 3 64 0" fill="none" stroke={stroke} strokeWidth="0.9" strokeDasharray="3 2.5" opacity="0.48" />
                  )}
                </>
              )}
            </g>
          );
        }
        if (s === 2) {
          // Vintage Stitched Denim Overalls with Brass Buckles
          return (
            <g>
              <path d="M32 17v18M64 17v18" stroke={fillPrimary} strokeWidth="7.5" strokeLinecap="round" />
              <path d="M32 17v18M64 17v18" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
              <path d="M28 32h40v48H52V56h-8v24H28V32z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {renderPatternOverlay(<rect x="30" y="34" width="36" height="44" fill={patternFill!} />)}
              <rect x="38" y="37" width="20" height="12" rx="2.5" fill={fillSecondary} stroke={stroke} strokeWidth="1.6" />
              {!silhouetteOnly && (
                <>
                  <circle cx="33" cy="34" r="2.8" fill="#F2C864" stroke={stroke} strokeWidth="1.2" />
                  <circle cx="63" cy="34" r="2.8" fill="#F2C864" stroke={stroke} strokeWidth="1.2" />
                  <path d="M31 54h34" stroke="#F59E0B" strokeWidth="0.9" strokeDasharray="2.5 2" opacity="0.7" />
                </>
              )}
            </g>
          );
        }
        if (s === 1) {
          // Y2K Patchwork Cargo Pants with Silver Wallet-Chain
          return (
            <g>
              <path d="M28 18h40l5 62H53l-5-34-5 34H23l5-62z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {renderPatternOverlay(<rect x="26" y="22" width="44" height="56" fill={patternFill!} />)}
              <rect x="26" y="16" width="44" height="9" rx="2.5" fill={fillAccent} stroke={stroke} strokeWidth="1.8" />
              <rect x="20" y="38" width="12" height="17" rx="2" fill={fillPrimary} stroke={stroke} strokeWidth="1.6" />
              <rect x="64" y="38" width="12" height="17" rx="2" fill={fillPrimary} stroke={stroke} strokeWidth="1.6" />
              {!silhouetteOnly && (
                <>
                  <path d="M33 25c-1 8 2 14 10 16" fill="none" stroke="#E2E8F0" strokeWidth="1.9" strokeDasharray="2.5 1.8" strokeLinecap="round" />
                  <path d="M27 60c4 2 8 2 12 0M57 60c4 2 8 2 12 0" stroke={stroke} strokeWidth="1.2" strokeLinecap="round" opacity="0.5" />
                </>
              )}
            </g>
          );
        }
        // Checkered Shorts (3) & Bell-Bottom Flare Jeans (4)
        return (
          <g>
            <path
              d={
                s === 3
                  ? 'M24 28h48l5 36H53l-5-14-5 14H19l5-36z'
                  : 'M27 24h42l10 56H55l-7-28-7 28H17l10-56z'
              }
              fill={fillPrimary}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {renderPatternOverlay(<rect x="24" y="28" width="48" height="44" fill={patternFill!} />)}
            <rect x="24" y="21" width="48" height="9" rx="3" fill={fillSecondary} stroke={stroke} strokeWidth="1.8" />
            {!silhouetteOnly && (
              <>
                <circle cx="48" cy="25.5" r="2.2" fill="#F2C864" stroke={stroke} strokeWidth="1.1" />
                <path d="M48 30v14" stroke={stroke} strokeWidth="1.2" opacity="0.5" />
              </>
            )}
          </g>
        );

      case 'shoes':
        if (s === 2) {
          // Glossy Patent Mary Janes with Ankle Strap & Satin Bow
          return (
            <g>
              <path d="M22 44c4 14 16 18 30 14l26 4c4 3 4 12-4 13H18V46z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <path d="M22 46c12-4 22-4 32 10" fill="none" stroke={fillSecondary} strokeWidth="4" strokeLinecap="round" />
              <path d="M22 46c12-4 22-4 32 10" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
              <rect x="16" y="70" width="64" height="8" rx="3.5" fill="#2A1E24" stroke={stroke} strokeWidth="1.5" />
              {!silhouetteOnly && (
                <>
                  <circle cx="36" cy="48" r="2.6" fill="#F2C864" stroke={stroke} strokeWidth="1.1" />
                  <path d="M62 63c5-1 10 0 13 3" fill="none" stroke="#FFFFFF" strokeWidth="2.1" opacity="0.65" strokeLinecap="round" />
                </>
              )}
            </g>
          );
        }
        if (s === 4) {
          // Plush Shearling Platform Bunny Slippers
          return (
            <g>
              <path d="M20 46c4-14 26-18 42-8l16 14v12H18V50z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <path d="M20 44c6-6 18-6 24 2" fill="none" stroke={fillSecondary} strokeWidth="5.5" strokeLinecap="round" />
              <rect x="16" y="62" width="64" height="14" rx="5.5" fill={fillSecondary} stroke={stroke} strokeWidth={sw} />
              {!silhouetteOnly && <path d="M22 69h52" stroke={stroke} strokeWidth="1" opacity="0.4" />}
            </g>
          );
        }
        // Sculpted Platform Boots / Hi-Top Designer Sneakers with Laces & Lug Tread
        return (
          <g>
            <path
              d="M22 28l12-6 12 11c14 4 28 8 34 21v12H16V37a9 9 0 0 1 6-9z"
              fill={fillPrimary}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {renderPatternOverlay(<rect x="20" y="30" width="46" height="32" fill={patternFill!} />)}
            <path
              d="M22 49c12-6 26-2 38 6l12 4v8H18V53z"
              fill={fillSecondary}
              stroke={stroke}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M14 63h68c3 0 3 13-4 14H18c-5 0-6-14-4-14z"
              fill={!silhouetteOnly && (item.rarity === 'epic' || item.rarity === 'mythic' || item.rarity === 'rare') ? '#A7F3D0' : '#FFFDFB'}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {!silhouetteOnly && (
              <>
                <path d="M36 36l9 4M42 42l9 4M48 48l9 3.5" stroke="#FFFDFB" strokeWidth="2.3" strokeLinecap="round" />
                <circle cx="35" cy="36" r="1.3" fill="#D4AF37" />
                <circle cx="41" cy="42" r="1.3" fill="#D4AF37" />
                <path d="M20 74h56M26 77v-3.5M38 77v-3.5M50 77v-3.5M62 77v-3.5" stroke={stroke} strokeWidth="1.15" opacity="0.45" />
                <rect x="24" y="67" width="16" height="3.8" rx="1.9" fill={item.rarity === 'mythic' ? '#FBBF24' : '#34D399'} />
              </>
            )}
          </g>
        );

      case 'bag':
        if (s === 0) {
          // Quilted Boutique Mini Backpack with Gold Clasp
          return (
            <g>
              <path d="M36 28v-6a12 12 0 0 1 24 0v6" fill="none" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
              <rect x="22" y="28" width="52" height="52" rx="15" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              {!silhouetteOnly && <rect x="23" y="29" width="50" height="50" rx="14" fill={`url(#${quiltId})`} opacity="0.42" />}
              {renderPatternOverlay(<rect x="25" y="30" width="46" height="48" rx="12" fill={patternFill!} />)}
              <path d="M22 44c16 4 36 4 52 0" fill="none" stroke={stroke} strokeWidth="1.6" />
              <rect x="30" y="51" width="36" height="21" rx="6.5" fill={fillSecondary} stroke={stroke} strokeWidth="1.7" />
              {!silhouetteOnly && (
                <>
                  <rect x="43.5" y="40.5" width="9" height="7" rx="1.8" fill="#F2C864" stroke={stroke} strokeWidth="1.3" />
                  <path d="M34 56h28" stroke={stroke} strokeWidth="1.3" opacity="0.5" />
                </>
              )}
            </g>
          );
        }
        if (s === 1) {
          // Glossy Pearl-Handle Heart Crossbody Purse
          return (
            <g>
              <path d="M28 38c0-18 40-18 40 0" fill="none" stroke="#FFFDF8" strokeWidth="4.2" strokeDasharray="1 5.5" strokeLinecap="round" />
              <path d="M28 38c0-18 40-18 40 0" fill="none" stroke={fillAccent} strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
              <path
                d="M48 81S15 61 15 41.5a16.5 16.5 0 0 1 33-4 16.5 16.5 0 0 1 33 4C81 61 48 81 48 81z"
                fill={fillPrimary}
                stroke={stroke}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
              {renderPatternOverlay(<circle cx="48" cy="52" r="22" fill={patternFill!} />)}
              {!silhouetteOnly && (
                <>
                  <path d="M24 39c3-5 8-7 13-6" fill="none" stroke="#FFFFFF" strokeWidth="2.8" opacity="0.65" strokeLinecap="round" />
                  <rect x="43" y="45" width="10" height="8" rx="2.2" fill="#F2C864" stroke={stroke} strokeWidth="1.4" />
                </>
              )}
            </g>
          );
        }
        if (s === 4) {
          // Clear Window Ita-Bag Filled with Enamel Pins
          return (
            <g>
              <path d="M30 34v-8a18 18 0 0 1 36 0v8" fill="none" stroke={stroke} strokeWidth="3.6" strokeLinecap="round" />
              <rect x="16" y="32" width="64" height="50" rx="14" fill={silhouetteOnly ? fillPrimary : '#E2E8F0'} stroke={stroke} strokeWidth={sw} />
              <rect x="22" y="38" width="52" height="38" rx="9" fill={silhouetteOnly ? fillSecondary : '#F8FAFC'} stroke={stroke} strokeWidth="1.7" />
              {!silhouetteOnly && (
                <>
                  <circle cx="34" cy="50" r="5.5" fill="#FFFDF8" stroke={stroke} strokeWidth="1.4" />
                  <path d="M48 43l4 8 4-8 2 10H46z" fill="#94A3B8" stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" />
                  <path d="M58 58c4-6 10-6 12 0" fill="none" stroke="#E45B4C" strokeWidth="2.4" strokeLinecap="round" />
                  <rect x="52" y="63" width="14" height="8" rx="2.2" fill="#8E6CEF" stroke={stroke} strokeWidth="1.3" />
                  <circle cx="29" cy="68" r="2.1" fill="#FACC15" />
                  <circle cx="38" cy="65" r="2.1" fill="#34D399" />
                  <circle cx="44" cy="70" r="2.1" fill="#F472B6" />
                  <path d="M26 42l12 30" stroke="#FFFFFF" strokeWidth="2.6" opacity="0.55" strokeLinecap="round" />
                </>
              )}
            </g>
          );
        }
        // Quilted Leather Saddle Tote / Moon Satchel (2, 3, 5)
        return (
          <g>
            <path d="M34 36v-10a14 14 0 0 1 28 0v10" fill="none" stroke={stroke} strokeWidth="3.8" strokeLinecap="round" />
            <rect x="18" y="34" width="60" height="46" rx="11" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
            {!silhouetteOnly && <rect x="19" y="35" width="58" height="44" rx="10" fill={`url(#${quiltId})`} opacity="0.35" />}
            {renderPatternOverlay(<rect x="20" y="36" width="56" height="42" rx="9" fill={patternFill!} />)}
            <rect x="28" y="45" width="40" height="24" rx="6" fill={fillSecondary} stroke={stroke} strokeWidth="1.7" />
            {!silhouetteOnly && (
              <path d="M48 49l2.4 5.2 5.6.7-4.2 3.8 1 5.5L48 61.5l-4.8 2.7 1-5.5-4.2-3.8 5.6-.7z" fill="#F2C864" stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" />
            )}
          </g>
        );

      case 'jewelry':
        if (s === 5) {
          // Atomic Translucent Purple Handheld Charm
          return (
            <g>
              <rect x="24" y="14" width="48" height="70" rx="8.5" fill={silhouetteOnly ? fillPrimary : '#9370B8'} stroke={stroke} strokeWidth={sw} />
              {!silhouetteOnly && (
                <>
                  <path d="M30 56h12v14M56 54v16M40 74h18" fill="none" stroke="#FBBF24" strokeWidth="1.8" opacity="0.82" />
                  <circle cx="42" cy="70" r="1.9" fill="#FBBF24" />
                  <circle cx="56" cy="70" r="1.9" fill="#FBBF24" />
                  <rect x="30" y="21" width="36" height="26" rx="3.5" fill="#4B4358" stroke={stroke} strokeWidth="1.7" />
                  <rect x="34" y="25" width="28" height="18" rx="1.8" fill="#C4CC8B" stroke={stroke} strokeWidth="1.4" />
                  <path d="M35 55v10M30 60h10" stroke={stroke} strokeWidth="3.8" strokeLinecap="round" />
                  <circle cx="56" cy="62" r="3.4" fill="#C85A82" stroke={stroke} strokeWidth="1.3" />
                  <circle cx="64" cy="57" r="3.4" fill="#C85A82" stroke={stroke} strokeWidth="1.3" />
                </>
              )}
            </g>
          );
        }
        if (s === 0) {
          // Luminous Pearl Strand Choker with Faceted Gem Drop
          return (
            <g>
              {[
                { cx: 23, cy: 39, r: 5.8 },
                { cx: 30, cy: 51, r: 6.3 },
                { cx: 41, cy: 59, r: 6.8 },
                { cx: 55, cy: 59, r: 6.8 },
                { cx: 66, cy: 51, r: 6.3 },
                { cx: 73, cy: 39, r: 5.8 },
              ].map((p, i) => (
                <g key={i}>
                  <circle cx={p.cx} cy={p.cy} r={p.r} fill={fillHighlight} stroke={stroke} strokeWidth="1.8" />
                  {!silhouetteOnly && (
                    <circle cx={p.cx - 1.8} cy={p.cy - 1.8} r={p.r * 0.32} fill="#FFFFFF" opacity="0.92" />
                  )}
                </g>
              ))}
              <path d="M48 62l7.5 10.5L48 83l-7.5-10.5L48 62z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {!silhouetteOnly && <path d="M46 67l2 5-3 3" fill="none" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.85" strokeLinecap="round" />}
            </g>
          );
        }
        // Sculpted Gold Chain & Faceted Star Medallion (1, 2, 3, 4)
        return (
          <g>
            <path d="M22 22c6 30 46 30 52 0" fill="none" stroke="#E5A93B" strokeWidth="4.4" strokeLinecap="round" />
            <path d="M22 22c6 30 46 30 52 0" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
            <circle cx="48" cy="60" r="18" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
            <path d="M48 48l3.5 7.5 8 1-6 5.5 1.5 8-7-4-7 4 1.5-8-6-5.5 8-1z" fill="#FEF08A" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
          </g>
        );

      case 'plushie':
        if (s === 0) {
          // Cozy Vintage Teddy Bear with Satin Ribbon Bow & Stitched Muzzle
          return (
            <g>
              <circle cx="30" cy="24" r="9.5" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              <circle cx="66" cy="24" r="9.5" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              {!silhouetteOnly && (
                <>
                  <circle cx="30" cy="24" r="5" fill={fillSecondary} />
                  <circle cx="66" cy="24" r="5" fill={fillSecondary} />
                </>
              )}
              <ellipse cx="48" cy="64" rx="22" ry="20" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              <ellipse cx="30" cy="60" rx="8" ry="12" transform="rotate(18 30 60)" fill={fillPrimary} stroke={stroke} strokeWidth="1.8" />
              <ellipse cx="66" cy="60" rx="8" ry="12" transform="rotate(-18 66 60)" fill={fillPrimary} stroke={stroke} strokeWidth="1.8" />
              <circle cx="36" cy="79" r="8" fill={fillPrimary} stroke={stroke} strokeWidth="1.8" />
              <circle cx="60" cy="79" r="8" fill={fillPrimary} stroke={stroke} strokeWidth="1.8" />
              <ellipse cx="48" cy="38" rx="20" ry="17" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              {!silhouetteOnly && (
                <>
                  <ellipse cx="48" cy="66" rx="12" ry="11" fill={fillSecondary} opacity="0.9" />
                  <circle cx="36" cy="79" r="4.2" fill={fillSecondary} />
                  <circle cx="60" cy="79" r="4.2" fill={fillSecondary} />
                  <ellipse cx="48" cy="43" rx="8.5" ry="6" fill={fillHighlight} />
                  <ellipse cx="48" cy="41" rx="3.2" ry="2.2" fill={stroke} />
                  <circle cx="40" cy="36" r="2.5" fill={stroke} />
                  <circle cx="56" cy="36" r="2.5" fill={stroke} />
                  <circle cx="39.2" cy="35" r="0.9" fill="#FFFFFF" />
                  <circle cx="55.2" cy="35" r="0.9" fill="#FFFFFF" />
                  <ellipse cx="35" cy="41" rx="3.5" ry="1.8" fill="#F472B6" opacity="0.45" />
                  <ellipse cx="61" cy="41" rx="3.5" ry="1.8" fill="#F472B6" opacity="0.45" />
                  <path d="M45 45c1.5 1.8 4.5 1.8 6 0" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
                  {/* Satin Neck Bow */}
                  <path d="M48 54l-9-5v10l9-5 9-5v10z" fill={fillAccent} stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" />
                  <circle cx="48" cy="54" r="2.6" fill={fillSecondary} stroke={stroke} strokeWidth="1.1" />
                </>
              )}
            </g>
          );
        }
        if (s === 1) {
          // Floppy Lop-Eared Velvet Bunny with Satin Bow
          return (
            <g>
              <path d="M31 30c-12 6-18 22-12 36 4 6 12 2 14-8l4-20z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <path d="M65 30c12 6 18 22 12 36-4 6-12 2-14-8l-4-20z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <ellipse cx="48" cy="66" rx="19" ry="17" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              <ellipse cx="48" cy="39" rx="18" ry="16" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              {!silhouetteOnly && (
                <>
                  <path d="M27 39c-6 8-7 17-3 22" fill="none" stroke={fillSecondary} strokeWidth="4" strokeLinecap="round" />
                  <path d="M69 39c6 8 7 17 3 22" fill="none" stroke={fillSecondary} strokeWidth="4" strokeLinecap="round" />
                  <ellipse cx="48" cy="68" rx="10" ry="10" fill={fillHighlight} />
                  <circle cx="41" cy="38" r="2.4" fill={stroke} />
                  <circle cx="55" cy="38" r="2.4" fill={stroke} />
                  <circle cx="40.3" cy="37.2" r="0.85" fill="#FFFFFF" />
                  <circle cx="54.3" cy="37.2" r="0.85" fill="#FFFFFF" />
                  <path d="M46 42l2 2 2-2z" fill="#F472B6" />
                  <path d="M45 45c1.5 1.5 4.5 1.5 6 0" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
                  <ellipse cx="36" cy="42" rx="3.4" ry="1.8" fill="#F472B6" opacity="0.45" />
                  <ellipse cx="60" cy="42" rx="3.4" ry="1.8" fill="#F472B6" opacity="0.45" />
                  <path d="M48 54l-8-4.5v9l8-4.5 8-4.5v9z" fill={fillSecondary} stroke={stroke} strokeWidth="1.2" />
                </>
              )}
            </g>
          );
        }
        if (s === 2) {
          // Sleepy Calico Kitty Plushie with Tail & Whiskers
          return (
            <g>
              <path d="M68 72c12-2 16-14 10-20" fill="none" stroke={fillPrimary} strokeWidth="7" strokeLinecap="round" />
              <path d="M68 72c12-2 16-14 10-20" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
              <path d="M30 34l4-16 12 10zM66 34l-4-16-12 10z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <ellipse cx="48" cy="65" rx="20" ry="17" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              <ellipse cx="48" cy="40" rx="19" ry="15" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              {!silhouetteOnly && (
                <>
                  <path d="M34 31l2-8 6 5zM62 31l-2-8-6 5z" fill={fillSecondary} />
                  <ellipse cx="48" cy="67" rx="11" ry="9" fill={fillHighlight} />
                  <path d="M37 40c2-2.5 5-2.5 7 0M52 40c2-2.5 5-2.5 7 0" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M24 41h9M25 45h8M63 41h9M63 45h8" stroke={stroke} strokeWidth="1.1" strokeLinecap="round" opacity="0.6" />
                  <path d="M46 43l2 1.8 2-1.8" fill="none" stroke="#F472B6" strokeWidth="1.6" strokeLinecap="round" />
                  <ellipse cx="35" cy="44" rx="3.4" ry="1.8" fill="#FB7185" opacity="0.42" />
                  <ellipse cx="61" cy="44" rx="3.4" ry="1.8" fill="#FB7185" opacity="0.42" />
                </>
              )}
            </g>
          );
        }
        if (s === 3) {
          // Chubby Pastel Frog Plushie with Big Eyes & Rosy Cheeks
          return (
            <g>
              <circle cx="34" cy="28" r="9.5" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              <circle cx="62" cy="28" r="9.5" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              <ellipse cx="48" cy="56" rx="26" ry="24" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              {!silhouetteOnly && (
                <>
                  <ellipse cx="48" cy="64" rx="17" ry="12" fill={fillHighlight} opacity="0.92" />
                  <circle cx="34" cy="28" r="4.8" fill="#FFFFFF" stroke={stroke} strokeWidth="1.2" />
                  <circle cx="62" cy="28" r="4.8" fill="#FFFFFF" stroke={stroke} strokeWidth="1.2" />
                  <circle cx="34.6" cy="28" r="2.6" fill={stroke} />
                  <circle cx="61.4" cy="28" r="2.6" fill={stroke} />
                  <circle cx="33.5" cy="26.8" r="0.9" fill="#FFFFFF" />
                  <circle cx="60.3" cy="26.8" r="0.9" fill="#FFFFFF" />
                  <ellipse cx="30" cy="46" rx="4.5" ry="2.4" fill="#F472B6" opacity="0.52" />
                  <ellipse cx="66" cy="46" rx="4.5" ry="2.4" fill="#F472B6" opacity="0.52" />
                  <path d="M40 45c4 4 12 4 16 0" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
                </>
              )}
            </g>
          );
        }
        if (s === 4) {
          // Strawberry Cow Plushie with Little Horns & Spotted Coat
          return (
            <g>
              <path d="M32 23c-3-6 2-10 6-6l3 6zM64 23c3-6-2-10-6-6l-3 6z" fill={fillSecondary} stroke={stroke} strokeWidth="1.7" />
              <ellipse cx="26" cy="31" rx="7.5" ry="4.5" transform="rotate(-18 26 31)" fill={fillPrimary} stroke={stroke} strokeWidth="1.8" />
              <ellipse cx="70" cy="31" rx="7.5" ry="4.5" transform="rotate(18 70 31)" fill={fillPrimary} stroke={stroke} strokeWidth="1.8" />
              <ellipse cx="48" cy="66" rx="21" ry="17" fill={fillHighlight} stroke={stroke} strokeWidth={sw} />
              <ellipse cx="48" cy="39" rx="19" ry="16" fill={fillHighlight} stroke={stroke} strokeWidth={sw} />
              {!silhouetteOnly && (
                <>
                  <circle cx="38" cy="33" r="6" fill={fillPrimary} opacity="0.88" />
                  <circle cx="59" cy="65" r="7" fill={fillPrimary} opacity="0.88" />
                  <ellipse cx="48" cy="46" rx="12" ry="7.5" fill={fillSecondary} stroke={stroke} strokeWidth="1.4" />
                  <circle cx="43.5" cy="45.5" r="1.4" fill={stroke} />
                  <circle cx="52.5" cy="45.5" r="1.4" fill={stroke} />
                  <circle cx="39" cy="36" r="2.3" fill={stroke} />
                  <circle cx="57" cy="36" r="2.3" fill={stroke} />
                  <circle cx="38.3" cy="35.2" r="0.8" fill="#FFFFFF" />
                  <circle cx="56.3" cy="35.2" r="0.8" fill="#FFFFFF" />
                </>
              )}
            </g>
          );
        }
        // Cloud Lamb Plushie (5)
        return (
          <g>
            <ellipse cx="26" cy="36" rx="7" ry="4.5" transform="rotate(-24 26 36)" fill={fillSecondary} stroke={stroke} strokeWidth="1.8" />
            <ellipse cx="70" cy="36" rx="7" ry="4.5" transform="rotate(24 70 36)" fill={fillSecondary} stroke={stroke} strokeWidth="1.8" />
            <path d="M30 52a12 12 0 1 1 8-20 13 13 0 1 1 20 0 12 12 0 1 1 8 20 13 13 0 1 1-10 24 13 13 0 1 1-16 0 13 13 0 1 1-10-24z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            {!silhouetteOnly && (
              <>
                <ellipse cx="48" cy="44" rx="13" ry="11" fill={fillHighlight} stroke={stroke} strokeWidth="1.4" />
                <circle cx="43" cy="43" r="2" fill={stroke} />
                <circle cx="53" cy="43" r="2" fill={stroke} />
                <circle cx="42.4" cy="42.3" r="0.7" fill="#FFFFFF" />
                <circle cx="52.4" cy="42.3" r="0.7" fill="#FFFFFF" />
                <ellipse cx="38.5" cy="46.5" rx="2.8" ry="1.4" fill="#F472B6" opacity="0.45" />
                <ellipse cx="57.5" cy="46.5" rx="2.8" ry="1.4" fill="#F472B6" opacity="0.45" />
                <path d="M46 47.5c1 1.4 3 1.4 4 0" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
              </>
            )}
          </g>
        );

      case 'aura':
        if (s === 0) {
          // Floating Luminous Hearts Aura
          return (
            <g>
              <path d="M48 68S22 52 22 36a13 13 0 0 1 26-3 13 13 0 0 1 26 3c0 16-26 32-26 32z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {!silhouetteOnly && (
                <>
                  <path d="M74 34s-8-5-8-10a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 5-8 10-8 10z" fill={fillSecondary} stroke={stroke} strokeWidth="1.3" />
                  <path d="M22 66s-7-4-7-8.5a3.5 3.5 0 0 1 7-1 3.5 3.5 0 0 1 7 1c0 4.5-7 8.5-7 8.5z" fill={fillHighlight} stroke={stroke} strokeWidth="1.2" />
                  <path d="M34 32c3-4 8-4 11-1" fill="none" stroke="#FFFFFF" strokeWidth="2.2" opacity="0.72" strokeLinecap="round" />
                </>
              )}
            </g>
          );
        }
        if (s === 1) {
          // Luminous Gossamer Fairy Wings with Delicate Veining
          return (
            <g>
              <path d="M48 50C26 18 8 24 14 48c4 14 20 12 34 6z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <path d="M48 50c22-32 40-26 34-2-4 14-20 12-34 6z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <path d="M48 54c-16 4-28 18-18 28 8 8 18-6 18-28z" fill={fillSecondary} stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
              <path d="M48 54c16 4 28 18 18 28-8 8-18-6-18-28z" fill={fillSecondary} stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
              {!silhouetteOnly && (
                <>
                  <path d="M36 42c-10-12-18-10-16 2M60 42c10-12 18-10 16 2" fill="none" stroke="#FFFFFF" strokeWidth="1.8" opacity="0.7" strokeLinecap="round" />
                  <circle cx="48" cy="52" r="5" fill="#FEF08A" stroke={stroke} strokeWidth="1.6" />
                </>
              )}
            </g>
          );
        }
        if (s === 2) {
          // Swirling Sakura Petals Aura
          return (
            <g>
              <path d="M48 20c8 8 8 20 0 28-8-8-8-20 0-28z" fill={fillPrimary} stroke={stroke} strokeWidth="1.7" />
              <path d="M74 44c-8 8-20 8-28 0 8-8 20-8 28 0z" fill={fillSecondary} stroke={stroke} strokeWidth="1.7" />
              <path d="M22 44c8 8 20 8 28 0-8-8-20-8-28 0z" fill={fillSecondary} stroke={stroke} strokeWidth="1.7" />
              <path d="M48 76c8-8 8-20 0-28-8 8-8 20 0 28z" fill={fillPrimary} stroke={stroke} strokeWidth="1.7" />
              {!silhouetteOnly && <circle cx="48" cy="48" r="6" fill="#FEF08A" stroke={stroke} strokeWidth="1.4" />}
            </g>
          );
        }
        if (s === 4) {
          // Iridescent Butterflies Halo
          return (
            <g>
              <path d="M48 48C32 22 14 26 20 46c4 10 16 10 28 2zM48 48c16-26 34-22 28-2-4 10-16 10-28 2z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <path d="M48 50c-14 6-22 18-12 26 8 6 12-8 12-26zM48 50c14 6 22 18 12 26-8 6-12-8-12-26z" fill={fillSecondary} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
              {!silhouetteOnly && (
                <>
                  <ellipse cx="48" cy="52" rx="2.5" ry="12" fill={stroke} />
                  <circle cx="32" cy="40" r="3" fill={fillHighlight} />
                  <circle cx="64" cy="40" r="3" fill={fillHighlight} />
                </>
              )}
            </g>
          );
        }
        if (s === 5) {
          // Ethereal Crescent Moonlit Mist Aura
          return (
            <g>
              <path d="M58 22a26 26 0 1 0 12 48 20 20 0 1 1-12-48z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {!silhouetteOnly && (
                <>
                  <path d="M68 28l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#FEF08A" stroke={stroke} strokeWidth="1.3" />
                  <circle cx="24" cy="34" r="3" fill={fillSecondary} />
                  <circle cx="72" cy="64" r="2.5" fill={fillHighlight} />
                </>
              )}
            </g>
          );
        }
        // Starlight Orbit Halo (3)
        return (
          <g>
            <ellipse cx="48" cy="50" rx="34" ry="15" transform="rotate(-16 48 50)" fill="none" stroke={fillPrimary} strokeWidth="5" />
            <ellipse cx="48" cy="50" rx="34" ry="15" transform="rotate(-16 48 50)" fill="none" stroke={stroke} strokeWidth="1.35" />
            <path d="M48 22l5 12 12 5-12 5-5 12-5-12-12-5 12-5z" fill="#FEF08A" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
            <path d="M74 28l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" fill={fillSecondary} stroke={stroke} strokeWidth="1.4" strokeLinejoin="round" />
          </g>
        );

      case 'fullBody': {
        if (s === 1 || s === 3) {
          // Denim Overalls / Cargo Jumpsuit
          return (
            <g>
              <path
                d="M36 20h6v18h12V20h6v24l6 38H51l-3-24-3 24H30l6-38V20z"
                fill={fillPrimary}
                stroke={stroke}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
              {renderPatternOverlay(<path d="M36 38h24l6 44H30l6-44z" fill={patternFill!} />)}
              <rect x="40" y="34" width="16" height="12" rx="3" fill={fillSecondary} stroke={stroke} strokeWidth="1.4" />
              <circle cx="39" cy="34" r="2" fill={fillAccent} />
              <circle cx="57" cy="34" r="2" fill={fillAccent} />
            </g>
          );
        }
        // Cottagecore Dress / Pinafore / Velvet Slip / Silk Gown
        return (
          <g>
            <path
              d="M38 18c4 4 16 4 20 0l4 18c8 14 14 30 14 44H20c0-14 6-30 14-44l4-18z"
              fill={fillPrimary}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {renderPatternOverlay(
              <path d="M34 36h28c8 14 14 30 14 44H20c0-14 6-30 14-44z" fill={patternFill!} />
            )}
            <path d="M34 40h28" stroke={fillSecondary} strokeWidth="4" strokeLinecap="round" />
            <path d="M34 40h28" stroke={stroke} strokeWidth="1.2" strokeLinecap="round" />
            {!silhouetteOnly && (
              <path d="M22 76c16-4 36-4 52 0" fill="none" stroke={fillHighlight} strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
            )}
          </g>
        );
      }

      case 'trinket': {
        const bKey = item.baseSilhouetteKey || '';
        if (bKey === 'trinket-woodfired_pizza_box') {
          return (
            <g>
              <polygon points="18,46 56,34 80,52 42,66" fill="#F5EFE6" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <polygon points="18,46 42,66 42,76 18,56" fill="#D6C7B2" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <polygon points="42,66 80,52 80,62 42,76" fill="#C4B199" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <polygon points="18,46 56,34 52,18 14,30" fill="#FAF6F0" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {!silhouetteOnly && (
                <>
                  <ellipse cx="48" cy="50" rx="18" ry="10" fill={fillSecondary} stroke={stroke} strokeWidth="1.5" />
                  <ellipse cx="48" cy="49" rx="14" ry="7.5" fill="#FBBF24" />
                  <circle cx="43" cy="48" r="2.6" fill="#DC2626" />
                  <circle cx="52" cy="47" r="2.4" fill="#DC2626" />
                  <circle cx="48" cy="52" r="2.4" fill="#DC2626" />
                  <circle cx="34" cy="29" r="3" fill={fillPrimary} />
                </>
              )}
            </g>
          );
        }
        if (bKey === 'trinket-painted_marine_squad') {
          return (
            <g>
              <ellipse cx="48" cy="76" rx="26" ry="7" fill="#334155" stroke={stroke} strokeWidth={sw} />
              <rect x="36" y="42" width="24" height="24" rx="5" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              <path d="M24 44c0-8 12-8 14 0v12H24zM58 44c2-8 14-8 14 0v12H58z" fill={fillSecondary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <rect x="40" y="25" width="16" height="17" rx="6" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              <rect x="38" y="65" width="8" height="11" rx="2" fill={fillSecondary} stroke={stroke} strokeWidth="1.5" />
              <rect x="50" y="65" width="8" height="11" rx="2" fill={fillSecondary} stroke={stroke} strokeWidth="1.5" />
              {!silhouetteOnly && (
                <>
                  <path d="M42 33h12l-2 4h-8z" fill="#EF4444" stroke={stroke} strokeWidth="1" />
                  <circle cx="48" cy="52" r="4.5" fill={fillHighlight} stroke={stroke} strokeWidth="1.2" />
                </>
              )}
            </g>
          );
        }
        if (bKey === 'trinket-paint_pots_kolinsky') {
          return (
            <g>
              <rect x="26" y="44" width="18" height="28" rx="4" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              <rect x="24" y="38" width="22" height="7" rx="2" fill="#1E293B" stroke={stroke} strokeWidth="1.5" />
              <rect x="48" y="50" width="18" height="24" rx="4" fill={fillSecondary} stroke={stroke} strokeWidth={sw} />
              <rect x="46" y="44" width="22" height="7" rx="2" fill="#1E293B" stroke={stroke} strokeWidth="1.5" />
              <path d="M68 20L34 74" stroke="#92400E" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M72 16l-6 7 3 2z" fill="#CBD5E1" stroke={stroke} strokeWidth="1.2" />
            </g>
          );
        }
        if (bKey === 'trinket-mint_lotus_foil_slab') {
          return (
            <g>
              <rect x="24" y="16" width="40" height="62" rx="5" fill="#E2E8F0" stroke={stroke} strokeWidth={sw} />
              <rect x="29" y="21" width="30" height="10" rx="2" fill="#0F172A" />
              <rect x="29" y="34" width="30" height="39" rx="3" fill={fillPrimary} stroke={stroke} strokeWidth="1.5" />
              {!silhouetteOnly && (
                <>
                  <circle cx="44" cy="51" r="9" fill={fillHighlight} stroke={stroke} strokeWidth="1.3" />
                  <path d="M44 43l3 7 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1z" fill={fillSecondary} />
                  <polygon points="70,56 80,62 80,74 70,80 60,74 60,62" fill={fillSecondary} stroke={stroke} strokeWidth="1.7" />
                  <polygon points="70,58 76,68 64,68" fill={fillHighlight} opacity="0.7" />
                </>
              )}
            </g>
          );
        }
        if (bKey === 'trinket-split_agate_geode') {
          return (
            <g>
              <path d="M22 66c-4-18 6-40 26-44 20-4 30 14 26 36-4 14-14 20-28 20-12 0-21-4-24-12z" fill={fillSecondary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {!silhouetteOnly && (
                <>
                  <path d="M30 61c-2-12 5-28 18-30 13-3 20 10 18 24-3 10-10 14-19 14-9 0-15-3-17-8z" fill={fillPrimary} stroke={fillHighlight} strokeWidth="2.4" />
                  <polygon points="44,36 52,44 48,58 38,52" fill={fillHighlight} opacity="0.85" />
                  <polygon points="56,42 62,50 54,60 49,53" fill={fillHighlight} opacity="0.65" />
                </>
              )}
            </g>
          );
        }
        if (bKey === 'trinket-cast_iron_skillet') {
          return (
            <g>
              <path d="M62 60l18 14" stroke="#1E293B" strokeWidth="6" strokeLinecap="round" />
              <ellipse cx="44" cy="52" rx="26" ry="18" fill="#1E293B" stroke={stroke} strokeWidth={sw} />
              <ellipse cx="44" cy="48" rx="22" ry="14" fill="#334155" stroke={stroke} strokeWidth="1.5" />
              {!silhouetteOnly && (
                <>
                  <ellipse cx="40" cy="48" rx="8" ry="5" fill="#FFFDF8" />
                  <circle cx="40" cy="48" r="3" fill="#F59E0B" />
                  <path d="M51 44c4 1 6 5 3 8" stroke={fillPrimary} strokeWidth="3.5" strokeLinecap="round" fill="none" />
                </>
              )}
            </g>
          );
        }
        if (bKey === 'trinket-turntable_vinyl_crate' || bKey === 'trinket-amp_pedalboard') {
          return (
            <g>
              <polygon points="16,44 48,28 80,44 48,60" fill={fillSecondary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <polygon points="16,44 48,60 48,76 16,60" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <polygon points="48,60 80,44 80,60 48,76" fill="#1E293B" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {!silhouetteOnly && (
                <>
                  <ellipse cx="45" cy="44" rx="16" ry="9" fill="#0F172A" stroke={fillHighlight} strokeWidth="1.2" />
                  <ellipse cx="45" cy="44" rx="5" ry="2.8" fill={fillHighlight} />
                  <path d="M62 38L52 46" stroke="#CBD5E1" strokeWidth="2.2" strokeLinecap="round" />
                </>
              )}
            </g>
          );
        }
        if (bKey === 'trinket-embossed_tome_stack' || bKey === 'trinket-espresso_notebook') {
          return (
            <g>
              <polygon points="18,58 50,44 80,58 48,74" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <polygon points="18,58 48,74 48,82 18,66" fill="#F8FAFC" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
              <polygon points="22,42 52,28 76,42 46,56" fill={fillSecondary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <polygon points="22,42 46,56 46,64 22,50" fill="#F1F5F9" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
              {!silhouetteOnly && (
                <path d="M40 36l12-5 6 4-12 5z" fill={fillHighlight} opacity="0.85" />
              )}
            </g>
          );
        }
        if (
          bKey === 'trinket-topo_compass_kit' ||
          bKey === 'trinket-brass_lantern_compass' ||
          bKey === 'trinket-stamped_passport_cam' ||
          bKey === 'trinket-chrome_key_fob_gloves' ||
          bKey === 'trinket-cairn_trail_marker' ||
          bKey === 'trinket-enamel_campfire_mug'
        ) {
          return (
            <g>
              <rect x="20" y="34" width="56" height="40" rx="8" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
              <circle cx="48" cy="54" r="14" fill={fillSecondary} stroke={stroke} strokeWidth={sw} />
              <rect x="34" y="24" width="28" height="10" rx="4" fill={fillSecondary} stroke={stroke} strokeWidth="1.6" />
              {!silhouetteOnly && (
                <>
                  <circle cx="48" cy="54" r="8.5" fill="#0F172A" />
                  <path d="M48 45l3 9-3 9-3-9z" fill={fillHighlight} />
                  <circle cx="67" cy="43" r="3" fill={fillHighlight} />
                </>
              )}
            </g>
          );
        }
        if (s === 1) {
          // Faceted Potion / Perfume Crystal Vial
          return (
            <g>
              <rect x="41" y="16" width="14" height="10" rx="3" fill={fillSecondary} stroke={stroke} strokeWidth={sw} />
              <path d="M42 26h12l4 10c12 8 14 26 4 38-6 6-22 6-28 0-10-12-8-30 4-38l4-10z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              {!silhouetteOnly && (
                <>
                  <path d="M34 52c8 4 20 4 28 0-2 10-8 16-14 16s-12-6-14-16z" fill={fillSecondary} opacity="0.72" />
                  <path d="M36 42c-3 6-3 14 1 20" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.72" />
                  <circle cx="48" cy="48" r="2.2" fill="#FEF08A" />
                </>
              )}
            </g>
          );
        }
        if (s === 2 || s === 4) {
          // Porcelain Teacup / Keepsake Music Box
          return (
            <g>
              <ellipse cx="48" cy="74" rx="28" ry="6.5" fill={fillSecondary} stroke={stroke} strokeWidth={sw} />
              <path d="M26 40h44c0 18-8 31-22 31S26 58 26 40z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
              <path d="M69 44c9 0 11 14 0 16" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
              {!silhouetteOnly && (
                <>
                  <path d="M29 44h38" stroke={fillHighlight} strokeWidth="2.2" opacity="0.85" />
                  <circle cx="48" cy="54" r="5" fill={fillSecondary} stroke={stroke} strokeWidth="1.2" />
                </>
              )}
            </g>
          );
        }
        // Crystal Snowglobe / Glass Cloche Curio (default)
        return (
          <g>
            <circle cx="48" cy="44" r="27" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
            <path d="M26 66h44l4 12H22l4-12z" fill={fillSecondary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            {!silhouetteOnly && (
              <>
                <circle cx="48" cy="44" r="21" fill="#FFFFFF" opacity="0.18" />
                <path d="M34 32c5-6 13-8 20-6" fill="none" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" opacity="0.78" />
                <path d="M48 34l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill={fillHighlight} stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" />
                <circle cx="36" cy="48" r="1.8" fill="#FFFDF8" />
                <circle cx="60" cy="42" r="1.6" fill="#FFFDF8" />
              </>
            )}
          </g>
        );
      }

      case 'hair': {
        const bKey = (item.baseSilhouetteKey || item.name || '').toLowerCase();
        const isSpaceBuns = bKey.includes('space_buns') || bKey.includes('puff_buns');
        const isPuffBuns = bKey.includes('puff_buns');
        const isPigtails = bKey.includes('pigtail');
        const isPonytail = bKey.includes('ponytail');
        const isLongWaves = bKey.includes('mermaid') || bKey.includes('exam_waves') || bKey.includes('blunt_bangs');
        const isBluntLong = bKey.includes('blunt_bangs');
        const isShortFade = bKey.includes('undercut_fade') || bKey.includes('buzz_fade') || bKey.includes('curtain_undercut');
        const isBuzzCrop = bKey.includes('buzz_fade');
        const isMullet = bKey.includes('mullet') || bKey.includes('wolf');
        const isSpiky = bKey.includes('spiky');
        const isBobOrLob = bKey.includes('bob') || bKey.includes('lob');
        const faceFill = silhouetteOnly ? rarityMeta.silhouetteSecondary : '#FCE7DA';

        return (
          <g>
            {/* Back hair volume behind face silhouette */}
            {isSpaceBuns && (
              <>
                <circle cx="24" cy="24" r={isPuffBuns ? 13 : 11} fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
                <circle cx="72" cy="24" r={isPuffBuns ? 13 : 11} fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
                {!silhouetteOnly && !isPuffBuns && (
                  <>
                    <path d="M18 20c4-3 8-3 12 0M18 26c4-3 8-3 12 0" fill="none" stroke={pDark} strokeWidth="1.4" opacity="0.6" />
                    <path d="M66 20c4-3 8-3 12 0M66 26c4-3 8-3 12 0" fill="none" stroke={pDark} strokeWidth="1.4" opacity="0.6" />
                  </>
                )}
              </>
            )}
            {isPigtails && (
              <>
                <path d="M24 34C10 42 8 64 16 82c7-4 12-12 13-26z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
                <path d="M72 34c14 8 16 30 8 48-7-4-12-12-13-26z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
                {!silhouetteOnly && (
                  <>
                    <circle cx="25" cy="36" r="3.4" fill={fillSecondary} stroke={stroke} strokeWidth="1.2" />
                    <circle cx="71" cy="36" r="3.4" fill={fillSecondary} stroke={stroke} strokeWidth="1.2" />
                  </>
                )}
              </>
            )}
            {isPonytail && (
              <path d="M56 54c14 4 22 14 20 28-8-2-15-6-20-16z" fill={fillPrimary} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            )}
            {isLongWaves && (
              <path
                d={
                  isBluntLong
                    ? 'M22 36c-2 18-3 36-2 48h56c1-12 0-30-2-48z'
                    : 'M22 36c-6 14 0 24-4 36-2 6 4 12 10 12h40c6 0 12-6 10-12-4-12 2-22-4-36z'
                }
                fill={fillPrimary}
                stroke={stroke}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
            )}
            {isMullet && (
              <path
                d={
                  isSpiky
                    ? 'M22 38l-8 14 8 4-6 16 14-4 8 12h20l8-12 14 4-6-16 8-4-8-14z'
                    : 'M22 38c-5 12-6 26-2 38l10-6 6 10h24l6-10 10 6c4-12 3-26-2-38z'
                }
                fill={fillPrimary}
                stroke={stroke}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
            )}
            {isBobOrLob && (
              <path
                d="M22 36c-4 14-3 26 2 34 6 4 42 4 48 0 5-8 6-20 2-34z"
                fill={fillPrimary}
                stroke={stroke}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
            )}

            {/* Subtle chibi mannequin silhouette so hair cut reads immediately */}
            <path
              d="M31 44c0 16 7 26 17 26s17-10 17-26c0-10-7-16-17-16s-17 6-17 16z"
              fill={faceFill}
              stroke={stroke}
              strokeWidth="1.4"
              opacity={silhouetteOnly ? 0.5 : 0.9}
            />

            {/* Crown & Bangs Cap */}
            <path
              d={
                isBuzzCrop
                  ? 'M29 42c0-14 8-22 19-22s19 8 19 22c-6-6-14-8-22-7-7 1-12 3-16 7z'
                  : isShortFade
                    ? 'M28 45c-1-16 8-26 20-26s21 10 20 26c-4-7-10-12-16-11-3 6-8 6-10 0-6-1-11 4-14 11z'
                    : isBluntLong
                      ? 'M23 48c0-18 10-30 25-30s25 12 25 30c-4-2-7-6-8-11H31c-1 5-4 9-8 11z'
                      : 'M24 50c-2-20 9-32 24-32s26 12 24 32c-5-6-8-13-11-18-3 7-8 10-13 6-5 4-10 1-13-6-3 5-6 12-11 18z'
              }
              fill={fillPrimary}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {renderPatternOverlay(
              <path d="M25 46c0-17 9-28 23-28s23 11 23 28c-8-8-16-10-23-6-7-4-15-2-23 6z" fill={patternFill!} />
            )}

            {/* Highrise Cel Hair Sheen Ribbon */}
            {!silhouetteOnly && (
              <>
                <path
                  d="M33 27c8-5 22-5 30 0"
                  fill="none"
                  stroke={fillHighlight}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  opacity="0.78"
                />
                <path
                  d="M37 32c5-2.5 11-2.5 16 0"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  opacity="0.58"
                />
              </>
            )}
          </g>
        );
      }

      case 'beauty': {
        const bKey = (item.baseSilhouetteKey || item.name || '').toLowerCase();
        const isEye = bKey.startsWith('eye-') || /\b(eye|eyes|gaze|lash|liner)\b/.test(bKey);
        const isMouth = bKey.startsWith('mouth-') || /\b(lip|lips|mouth|pout|smirk|fang)\b/.test(bKey);
        const isBlush = bKey.startsWith('blush-') || /\b(blush|contour|cheek|sticker)\b/.test(bKey);
        const isBrow = bKey.startsWith('eyebrow-') || /\b(brow|brows)\b/.test(bKey);
        const isFreckle = bKey.startsWith('freckle-') || /\b(freckle|dimple)\b/.test(bKey);
        const isNose = bKey.startsWith('nose-') || /\b(nose|septum)\b/.test(bKey);
        const cardSkin = silhouetteOnly ? rarityMeta.silhouetteSecondary : '#FCE7DA';

        // Soft vanity face frame medallion for crisp icon legibility
        const renderMedallion = (children: React.ReactNode) => (
          <g>
            <rect
              x="14"
              y="18"
              width="68"
              height="60"
              rx="18"
              fill={cardSkin}
              stroke={stroke}
              strokeWidth={sw}
            />
            {!silhouetteOnly && (
              <path d="M22 25h52" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.5" />
            )}
            {children}
          </g>
        );

        if (isEye) {
          const isSleepy = bKey.includes('sleepy') || bKey.includes('stoner') || bKey.includes('heavy');
          const isWinged = bKey.includes('winged') || bKey.includes('siren') || bKey.includes('fox') || bKey.includes('almond');
          const isStarry = bKey.includes('starry') || bKey.includes('sparkle') || bKey.includes('doll');
          const eyeH = isSleepy ? 7 : isStarry ? 13 : 10;
          return renderMedallion(
            <g>
              {[33, 63].map((cx, idx) => (
                <g key={cx}>
                  <ellipse cx={cx} cy="48" rx="11" ry={eyeH} fill="#FFFFFF" stroke={stroke} strokeWidth="1.6" />
                  <circle cx={cx} cy={isSleepy ? 50 : 48} r={isSleepy ? 5.5 : 7.2} fill={fillPrimary} stroke={stroke} strokeWidth="1.2" />
                  <circle cx={cx} cy={isSleepy ? 50 : 48} r="3.4" fill="#1E141C" />
                  {!silhouetteOnly && (
                    <>
                      <circle cx={cx - 2.5} cy={isSleepy ? 48 : 45} r="2.2" fill="#FFFFFF" />
                      {isStarry && <circle cx={cx + 2.8} cy="51" r="1.4" fill={fillHighlight} />}
                    </>
                  )}
                  {/* Upper lash line / winged liner */}
                  <path
                    d={
                      isWinged
                        ? idx === 0
                          ? `M${cx - 14} 42Q${cx} ${48 - eyeH - 4} ${cx + 10} 46`
                          : `M${cx - 10} 46Q${cx} ${48 - eyeH - 4} ${cx + 14} 42`
                        : `M${cx - 11} ${48 - eyeH + 3}Q${cx} ${48 - eyeH - 3} ${cx + 11} ${48 - eyeH + 3}`
                    }
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isWinged ? '3.2' : '2.6'}
                    strokeLinecap="round"
                  />
                  {isSleepy && (
                    <path
                      d={`M${cx - 11} 45h22`}
                      stroke={stroke}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  )}
                </g>
              ))}
            </g>
          );
        }

        if (isMouth) {
          const isSmirk = bKey.includes('smirk');
          const isFang = bKey.includes('fang');
          const isPierced = bKey.includes('pierced');
          const isGlossy = bKey.includes('glossy') || bKey.includes('heart') || bKey.includes('ombre');
          const isDarkLiner = bKey.includes('dark_liner');
          return renderMedallion(
            <g>
              {isSmirk ? (
                <>
                  <path
                    d="M30 52c8 4 22 4 36-5-6 12-26 14-36 5z"
                    fill={fillPrimary}
                    stroke={stroke}
                    strokeWidth={sw}
                    strokeLinejoin="round"
                  />
                  {isFang && !silhouetteOnly && (
                    <polygon points="56,48 60,46 58,53" fill="#FFFFFF" stroke={stroke} strokeWidth="0.9" />
                  )}
                </>
              ) : (
                <>
                  <path
                    d="M26 49c6-7 14-9 22-4 8-5 16-3 22 4-8 12-36 12-44 0z"
                    fill={fillPrimary}
                    stroke={isDarkLiner ? '#1A0F16' : stroke}
                    strokeWidth={isDarkLiner ? 2.6 : sw}
                    strokeLinejoin="round"
                  />
                  <path d="M29 49c10 2.5 28 2.5 38 0" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
                  {isGlossy && !silhouetteOnly && (
                    <path d="M38 53c5 2 14 2 20 0" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.82" />
                  )}
                  {isPierced && !silhouetteOnly && (
                    <>
                      <circle cx="38" cy="59" r="2.2" fill="#E2E8F0" stroke={stroke} strokeWidth="1" />
                      <circle cx="58" cy="59" r="2.2" fill="#E2E8F0" stroke={stroke} strokeWidth="1" />
                    </>
                  )}
                </>
              )}
            </g>
          );
        }

        if (isBrow) {
          const isBold = bKey.includes('bold') || bKey.includes('sharp');
          const isShort = bKey.includes('shaved');
          return renderMedallion(
            <g>
              <path
                d={isShort ? 'M25 46Q33 41 40 44' : 'M22 48Q33 38 43 44'}
                fill="none"
                stroke={fillPrimary}
                strokeWidth={isBold ? '5.5' : '3.8'}
                strokeLinecap="round"
              />
              <path
                d={isShort ? 'M56 44Q63 41 71 46' : 'M53 44Q63 38 74 48'}
                fill="none"
                stroke={fillPrimary}
                strokeWidth={isBold ? '5.5' : '3.8'}
                strokeLinecap="round"
              />
              {isShort && !silhouetteOnly && (
                <path d="M35 41l-2 6" stroke={cardSkin} strokeWidth="2.4" />
              )}
            </g>
          );
        }

        if (isNose) {
          const hasSeptum = bKey.includes('septum');
          return renderMedallion(
            <g>
              <path d="M48 30v18c0 4 5 5 5 8s-4 4-7 3" fill="none" stroke={stroke} strokeWidth="2.3" strokeLinecap="round" />
              <circle cx="44" cy="55" r="2.2" fill={pDark} opacity="0.55" />
              <circle cx="52" cy="55" r="2.2" fill={pDark} opacity="0.55" />
              {hasSeptum && !silhouetteOnly && (
                <path d="M44 58a4.5 4.5 0 0 0 8 0" fill="none" stroke="#FBBF24" strokeWidth="2.4" strokeLinecap="round" />
              )}
            </g>
          );
        }

        if (isFreckle) {
          const hasPiercing = bKey.includes('piercing') || bKey.includes('opal');
          return renderMedallion(
            <g>
              {[
                [28, 48], [34, 45], [32, 53], [40, 49], [46, 46],
                [52, 47], [58, 50], [64, 46], [68, 52], [62, 54],
              ].map(([fx, fy], i) => (
                <circle key={i} cx={fx} cy={fy} r={i % 2 === 0 ? 1.8 : 1.3} fill={fillPrimary} opacity="0.82" />
              ))}
              {hasPiercing && !silhouetteOnly && (
                <>
                  <circle cx="30" cy="60" r="3" fill={fillHighlight} stroke={stroke} strokeWidth="1.2" />
                  <circle cx="66" cy="60" r="3" fill={fillHighlight} stroke={stroke} strokeWidth="1.2" />
                </>
              )}
            </g>
          );
        }

        // Blush / Contour / Graphic Star Stickers
        const hasStars = bKey.includes('star');
        const isAcrossNose = bKey.includes('sunburn') || bKey.includes('across_nose');
        return renderMedallion(
          <g>
            {isAcrossNose ? (
              <rect x="22" y="42" width="52" height="14" rx="7" fill={fillPrimary} opacity="0.62" />
            ) : (
              <>
                <ellipse cx="30" cy="52" rx="11" ry="7.5" fill={fillPrimary} opacity="0.68" />
                <ellipse cx="66" cy="52" rx="11" ry="7.5" fill={fillPrimary} opacity="0.68" />
              </>
            )}
            {hasStars && !silhouetteOnly && (
              <>
                <path d="M30 46l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill={fillHighlight} stroke={stroke} strokeWidth="1" />
                <path d="M66 46l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill={fillHighlight} stroke={stroke} strokeWidth="1" />
              </>
            )}
          </g>
        );
      }

      default:
        return (
          <g>
            <circle cx="48" cy="48" r="26" fill={fillPrimary} stroke={stroke} strokeWidth={sw} />
          </g>
        );
    }
  };

  return (
    <div
      ref={containerRef}
      data-true-color="true"
      className={`item-true-color relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 96 96"
        className={`select-none shrink-0 overflow-visible transition-opacity duration-300 ${
          !silhouetteOnly && isGeneratingAi ? 'opacity-50 animate-pulse' : 'opacity-100'
        }`}
        aria-label={silhouetteOnly ? 'Uncollected item silhouette' : item.name}
        role="img"
      >
      <defs>
        <filter id={softShadowId} x="-16%" y="-16%" width="132%" height="132%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#2A1E24" floodOpacity="0.22" />
        </filter>

        {/* Rich Multi-Stop Primary & Secondary Fabric Depth Gradients */}
        <linearGradient id={primGradId} x1="12%" y1="6%" x2="88%" y2="94%">
          <stop offset="0%" stopColor={pLight} />
          <stop offset="45%" stopColor={effectivePrimary} />
          <stop offset="100%" stopColor={pDark} />
        </linearGradient>

        <linearGradient id={secGradId} x1="12%" y1="6%" x2="88%" y2="94%">
          <stop offset="0%" stopColor={sLight} />
          <stop offset="50%" stopColor={effectiveSecondary} />
          <stop offset="100%" stopColor={sDark} />
        </linearGradient>

        {/* Subtle Editorial Rim-Light Sheen */}
        <linearGradient id={sheenId} x1="8%" y1="4%" x2="92%" y2="96%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="42%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#1C1119" stopOpacity="0.16" />
        </linearGradient>

        {/* Tactile Quilted Leather & Ribbed Knit Micro-Patterns */}
        <pattern id={quiltId} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0h10M0 0v10" stroke="#2A1E24" strokeWidth="0.7" opacity="0.32" />
        </pattern>

        <pattern id={ribId} width="4.5" height="8" patternUnits="userSpaceOnUse">
          <line x1="2" y1="0" x2="2" y2="8" stroke="#2A1E24" strokeWidth="0.7" opacity="0.24" />
        </pattern>

        <linearGradient id={holoId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E9D5FF" />
          <stop offset="32%" stopColor="#7DD3FC" />
          <stop offset="65%" stopColor="#F9A8D4" />
          <stop offset="100%" stopColor="#FEF08A" />
        </linearGradient>

        <linearGradient id={goldId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF7CC" />
          <stop offset="40%" stopColor="#F2C15A" />
          <stop offset="74%" stopColor="#E5A93B" />
          <stop offset="100%" stopColor="#9A6014" />
        </linearGradient>

        <radialGradient id={mistId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#C084FC" stopOpacity="0.42" />
          <stop offset="70%" stopColor="#7E22CE" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#7E22CE" stopOpacity="0" />
        </radialGradient>

        {item.pattern === 'dots' && (
          <pattern id={patId} width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="2" fill={item.palette.highlight} />
            <circle cx="10" cy="10" r="1.5" fill={item.palette.secondary} />
          </pattern>
        )}
        {item.pattern === 'stripes' && (
          <pattern id={patId} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect width="3.2" height="10" fill={item.palette.highlight} />
          </pattern>
        )}
        {item.pattern === 'checker' && (
          <pattern id={patId} width="12" height="12" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill={item.palette.accent} />
            <rect x="6" y="6" width="6" height="6" fill={item.palette.accent} />
          </pattern>
        )}
        {item.pattern === 'stars' && (
          <pattern id={patId} width="18" height="18" patternUnits="userSpaceOnUse">
            <path d="M9 2l1.6 3.5L14 7l-3.4 1.5L9 12 7.4 8.5 4 7l3.4-1.5z" fill={item.palette.highlight} />
          </pattern>
        )}
        {item.pattern === 'swirl' && (
          <pattern id={patId} width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M2 8c3-4 9-4 12 0" fill="none" stroke={item.palette.highlight} strokeWidth="2" strokeLinecap="round" />
          </pattern>
        )}
        {item.pattern === 'botanical' && (
          <pattern id={patId} width="16" height="16" patternUnits="userSpaceOnUse">
            <ellipse cx="6" cy="8" rx="4" ry="2" transform="rotate(-30 6 8)" fill={item.palette.secondary} />
            <ellipse cx="12" cy="12" rx="3.5" ry="1.8" transform="rotate(25 12 12)" fill={item.palette.highlight} />
          </pattern>
        )}
      </defs>

      {!silhouetteOnly && item.shader === 'spookyMist' && (
        <circle cx="48" cy="50" r="44" fill={`url(#${mistId})`} />
      )}

      <ellipse cx="48" cy="88" rx="22" ry="3.4" fill="#2A1E24" opacity={silhouetteOnly ? 0.12 : 0.14} />

      <g filter={silhouetteOnly ? undefined : `url(#${softShadowId})`}>
        {renderShape()}
        {!silhouetteOnly && (
          <circle
            cx="48"
            cy="48"
            r="38"
            fill={`url(#${sheenId})`}
            style={{ mixBlendMode: 'soft-light', pointerEvents: 'none' }}
          />
        )}
      </g>
      {renderSecondaryTraitOverlays()}
    </svg>

      {renderCraftHtmlOverlays()}

      {!silhouetteOnly && isGeneratingAi && (
        <span className="pointer-events-none absolute bottom-1 right-1 inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)]/94 px-2 py-0.5 text-[9px] font-bold text-[var(--accent)] shadow-xs backdrop-blur-xs">
          <Sparkles className="h-2.5 w-2.5 animate-pulse" />
          <span>Painting</span>
        </span>
      )}

      {!silhouetteOnly && !isGeneratingAi && showGenerateButton && size >= 96 && (
        <span
          role="button"
          tabIndex={0}
          onClick={handleManualGenerate}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              void handleManualGenerate(e as unknown as React.MouseEvent);
            }
          }}
          title="Paint artwork"
          className="absolute bottom-1 right-1 z-20 inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)]/94 px-2 py-0.5 text-[10px] font-bold text-[var(--accent)] shadow-xs transition-colors hover:bg-[var(--accent)] hover:text-white cursor-pointer"
        >
          <Sparkles className="h-2.5 w-2.5" />
          <span>Paint</span>
        </span>
      )}
    </div>
  );
};
