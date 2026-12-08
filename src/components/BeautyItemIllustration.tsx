import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { RARITY_META } from '../game/itemEngine';
import { WigDef } from '../game/incentivesEngine';
import { Rarity } from '../game/types';
import { useDisplayPrefs } from '../context/DisplayPrefsContext';
import {
  checkExistingSalonSprite,
  getOrGenerateSalonItemSprite,
  getSalonItemSpriteKey,
  getSalonSpriteFromMemory,
  invalidateBrokenSpriteViews,
  SalonSpriteSpec,
  subscribeSpriteReady,
  subscribeSpritesReset,
} from '../services/spriteGenerator';
import { getDyedSpriteFromMemory, renderDyedSpriteDataUrl } from '../services/dyeEngine';
import { FoilCard } from './FoilCard';
import { CelArtWell, CelStatPill, resolveCelMaterial, resolveCelSurface } from './CelBox';

export type BeautyItemKind =
  | 'hairDye'
  | 'hairTechnique'
  | 'eyeColor'
  | 'contactLens'
  | 'eyeMakeup'
  | 'lash'
  | 'brow'
  | 'nose'
  | 'lipShape'
  | 'lipBase'
  | 'lipOverlay'
  | 'blush'
  | 'faceArt'
  | 'skinTone'
  | 'nail'
  | 'expression'
  | 'preset';

function useSalonPainterlySprite(
  spec: SalonSpriteSpec,
  options?: { priority?: boolean; tintHex?: string | null; disableAi?: boolean }
) {
  const { autoPaintEnabled } = useDisplayPrefs();
  const priority = options?.priority ?? false;
  const tintHex = options?.tintHex ?? null;
  const disableAi = options?.disableAi ?? false;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const spriteKey = getSalonItemSpriteKey(spec);

  const [aiSpriteUrl, setAiSpriteUrl] = useState<string | null>(() =>
    disableAi ? null : getSalonSpriteFromMemory(spriteKey)
  );
  const [dyedSpriteUrl, setDyedSpriteUrl] = useState<string | null>(() => {
    if (disableAi) return null;
    const raw = getSalonSpriteFromMemory(spriteKey);
    if (!raw || !tintHex) return null;
    return getDyedSpriteFromMemory(raw, tintHex, null);
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [isInView, setIsInView] = useState<boolean>(
    () => priority || typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    if (disableAi || isInView || !autoPaintEnabled) return;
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
      { rootMargin: '160px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [disableAi, isInView, autoPaintEnabled, spriteKey]);

  useEffect(() => {
    if (disableAi) {
      setAiSpriteUrl(null);
      setIsGenerating(false);
      return;
    }
    let mounted = true;
    const memHit = getSalonSpriteFromMemory(spriteKey);
    if (memHit) {
      setAiSpriteUrl(memHit);
      setIsGenerating(false);
    } else {
      setAiSpriteUrl(null);
      checkExistingSalonSprite(spec).then(async (existing) => {
        if (!mounted) return;
        if (existing) {
          setAiSpriteUrl(existing);
          setIsGenerating(false);
        } else if (autoPaintEnabled && isInView) {
          setIsGenerating(true);
          const generated = await getOrGenerateSalonItemSprite(spec, { priority });
          if (mounted && generated) {
            setAiSpriteUrl(generated);
          }
          if (mounted) {
            setIsGenerating(false);
          }
        }
      });
    }

    const unsubscribe = subscribeSpriteReady((readyKey, url) => {
      if (mounted && readyKey === spriteKey) {
        setAiSpriteUrl(url);
        setIsGenerating(false);
      }
    });

    const unsubscribeReset = subscribeSpritesReset(() => {
      if (!mounted) return;
      setAiSpriteUrl(null);
      if (autoPaintEnabled && isInView) {
        setIsGenerating(true);
        void getOrGenerateSalonItemSprite(spec, { priority }).then((generated) => {
          if (mounted && generated) setAiSpriteUrl(generated);
          if (mounted) setIsGenerating(false);
        });
      } else {
        setIsGenerating(false);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
      unsubscribeReset();
    };
  }, [spriteKey, spec, autoPaintEnabled, isInView, priority]);

  useEffect(() => {
    if (!aiSpriteUrl || !tintHex) {
      setDyedSpriteUrl(null);
      return;
    }
    const memHit = getDyedSpriteFromMemory(aiSpriteUrl, tintHex, null);
    if (memHit) {
      setDyedSpriteUrl(memHit);
      return;
    }
    let active = true;
    void renderDyedSpriteDataUrl(aiSpriteUrl, tintHex, null).then((url) => {
      if (active) setDyedSpriteUrl(url);
    });
    return () => {
      active = false;
    };
  }, [aiSpriteUrl, tintHex]);

  const displayUrl = aiSpriteUrl ? (tintHex ? (dyedSpriteUrl ?? aiSpriteUrl) : aiSpriteUrl) : null;
  const handleImageError = () => {
    invalidateBrokenSpriteViews(spriteKey);
    setAiSpriteUrl(null);
    setDyedSpriteUrl(null);
  };
  return { containerRef, displayUrl, isGenerating, handleImageError };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [196, 118, 148];
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [196, 118, 148];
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

const INK = '#2B1C26';

/**
 * Collectible Painterly Boutique Hair Item Illustration.
 * Uses the exact same luxury painterly PNG pipeline & live dye engine as clothing items,
 * with a clean cel-shaded SVG fallback only while painting for the first time.
 */
export const WigItemIllustration: React.FC<{
  wig: WigDef;
  color: string;
  size?: number;
  priority?: boolean;
}> = ({ wig, color, size = 66, priority = true }) => {
  const uid = useId().replace(/:/g, '');
  const isHolo = wig.styleIndex === 7;
  const s = wig.styleIndex;

  const base = color || wig.signatureColor || '#5C3A2E';
  const sigColor = wig.signatureColor || '#5C3A2E';
  const sec = wig.secondaryColor ?? '#F5C96B';

  const spriteSpec = useMemo<SalonSpriteSpec>(
    () => ({
      id: wig.id,
      itemName: wig.name,
      category: 'salon_wig',
      silhouetteName: wig.description,
      primaryColor: sigColor,
      secondaryColor: sec,
      shader: isHolo ? 'holographic' : 'none',
    }),
    [wig.id, wig.name, wig.description, sigColor, sec, isHolo]
  );

  const tintHex =
    isHolo || !color || color.trim().toLowerCase() === sigColor.trim().toLowerCase()
      ? null
      : color;

  const isStarterVectorWig = wig.cost === 0;
  const { containerRef, displayUrl, handleImageError } = useSalonPainterlySprite(spriteSpec, {
    priority,
    tintHex,
    disableAi: isStarterVectorWig,
  });

  if (displayUrl && !isStarterVectorWig) {
    return (
      <div
        ref={containerRef}
        data-true-color="true"
        className="item-true-color relative inline-flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <img
          src={displayUrl}
          alt={wig.name}
          draggable={false}
          referrerPolicy="no-referrer"
          onError={handleImageError}
          className="h-full w-full object-contain drop-shadow-[0_10px_18px_rgba(31,29,36,0.22)] transition-transform duration-300"
        />
      </div>
    );
  }

  const hi = mixHex(base, '#FFF5F8', 0.36);
  const mid = base;
  const shade = mixHex(base, '#1E1020', 0.38);
  const deep = mixHex(base, '#140B18', 0.56);

  const secHi = mixHex(sec, '#FFFFFF', 0.35);
  const secShade = mixHex(sec, '#261420', 0.32);

  const hairFill = isHolo ? `url(#${uid}_holo)` : `url(#${uid}_hair)`;
  const backFill = isHolo ? `url(#${uid}_holoBack)` : `url(#${uid}_back)`;
  const secFill = `url(#${uid}_sec)`;

  return (
    <div
      ref={containerRef}
      data-true-color="true"
      className="item-true-color relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 110 110"
        width={size}
        height={size}
        className="overflow-visible select-none"
        aria-hidden="true"
      >
        <defs>
        <linearGradient id={`${uid}_hair`} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor={hi} />
          <stop offset="48%" stopColor={mid} />
          <stop offset="100%" stopColor={shade} />
        </linearGradient>
        <linearGradient id={`${uid}_back`} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor={mid} />
          <stop offset="55%" stopColor={shade} />
          <stop offset="100%" stopColor={deep} />
        </linearGradient>
        <linearGradient id={`${uid}_sec`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={secHi} />
          <stop offset="60%" stopColor={sec} />
          <stop offset="100%" stopColor={secShade} />
        </linearGradient>
        <linearGradient id={`${uid}_holo`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F9A8D4" />
          <stop offset="36%" stopColor="#C084FC" />
          <stop offset="70%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#FDE68A" />
        </linearGradient>
        <linearGradient id={`${uid}_holoBack`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#DB2777" />
          <stop offset="50%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#0891B2" />
        </linearGradient>
      </defs>

      {/* Soft Boutique Item Drop Shadow */}
      <ellipse cx="55" cy="101" rx="30" ry="5.5" fill="#2B1C26" opacity="0.14" />

      {/* BACK VOLUME SILHOUETTE (All 20 hairstyles with crisp dark ink outlines) */}
      <g stroke={INK} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        {s === 0 && (
          <path d="M 24 44 C 19 68 24 85 36 88 L 74 88 C 86 85 91 68 86 44 Z" fill={backFill} />
        )}
        {s === 1 && (
          <g>
            <circle cx="25" cy="24" r="14.5" fill={hairFill} />
            <circle cx="85" cy="24" r="14.5" fill={hairFill} />
            <path d="M 24 38 C 18 56 22 72 29 80 C 33 70 33 56 32 42 Z" fill={backFill} />
            <path d="M 86 38 C 92 56 88 72 81 80 C 77 70 77 56 78 42 Z" fill={backFill} />
            <path d="M 19 35 L 32 35" stroke={sec} strokeWidth="3.5" />
            <path d="M 78 35 L 91 35" stroke={sec} strokeWidth="3.5" />
          </g>
        )}
        {s === 2 && (
          <g>
            <path d="M 24 42 C 19 68 23 84 36 87 L 55 87 L 55 30 Z" fill={backFill} />
            <path d="M 86 42 C 91 68 87 84 74 87 L 55 87 L 55 30 Z" fill={secFill} />
          </g>
        )}
        {s === 3 && (
          <g>
            <path
              d="M 55 18 C 80 14 98 36 92 70 C 88 84 79 92 71 95 C 74 75 78 52 67 38 Z"
              fill={backFill}
            />
            <path d="M 46 21 L 64 21 L 68 12 L 55 18 L 42 12 Z" fill={secFill} />
          </g>
        )}
        {(s === 4 || s === 7 || s === 11 || s === 15) && (
          <path
            d={
              s === 15
                ? 'M 22 38 C 12 64 17 85 15 99 C 34 103 76 103 95 99 C 93 85 98 64 88 38 Z'
                : 'M 24 40 C 15 62 21 80 18 95 C 34 99 76 99 92 95 C 89 80 95 62 86 40 Z'
            }
            fill={backFill}
          />
        )}
        {s === 5 && (
          <g>
            <path d="M 27 46 L 19 94 L 34 94 L 38 52 Z" fill={backFill} />
            <path d="M 83 46 L 91 94 L 76 94 L 72 52 Z" fill={backFill} />
            {[62, 73, 84].map((y) => (
              <g key={y}>
                <rect x="21.5" y={y} width="12" height="4" rx="2" fill={secFill} strokeWidth="1.6" />
                <rect x="76.5" y={y} width="12" height="4" rx="2" fill={secFill} strokeWidth="1.6" />
              </g>
            ))}
          </g>
        )}
        {s === 6 && <path d="M 24 38 L 20 94 L 90 94 L 86 38 Z" fill={backFill} />}
        {s === 8 && (
          <path
            d="M 24 40 C 15 60 22 74 15 88 L 32 85 L 40 94 L 70 94 L 78 85 L 95 88 C 88 74 95 60 86 40 Z"
            fill={backFill}
          />
        )}
        {s === 9 && (
          <g>
            <ellipse cx="55" cy="21" rx="19" ry="13" fill={hairFill} />
            <rect x="46" y="13" width="18" height="12" rx="4" fill={secFill} strokeWidth="2" />
            <path d="M 27 44 C 22 60 25 74 33 80 L 38 72 L 34 44 Z" fill={backFill} />
            <path d="M 83 44 C 88 60 85 74 77 80 L 72 72 L 76 44 Z" fill={backFill} />
          </g>
        )}
        {s === 10 && (
          <g>
            <path d="M 24 40 C 17 66 21 84 24 95 L 86 95 C 89 84 93 66 86 40 Z" fill={backFill} />
            <circle cx="32" cy="34" r="5.5" fill={secFill} strokeWidth="1.8" />
            <circle cx="78" cy="34" r="5.5" fill={secFill} strokeWidth="1.8" />
          </g>
        )}
        {s === 12 && (
          <g>
            {[25, 34, 43, 67, 76, 85].map((x) => (
              <rect
                key={x}
                x={x - 4}
                y="42"
                width="8"
                height="53"
                rx="4"
                fill={backFill}
                strokeWidth="2"
              />
            ))}
            <rect x="21" y="69" width="8" height="4" rx="1.5" fill={secFill} strokeWidth="1.4" />
            <rect x="81" y="75" width="8" height="4" rx="1.5" fill={secFill} strokeWidth="1.4" />
          </g>
        )}
        {s === 13 && (
          <g>
            <path d="M 26 24 L 14 9 L 27 16 L 25 5 L 36 16 Z" fill={hairFill} />
            <path d="M 84 24 L 96 9 L 83 16 L 85 5 L 74 16 Z" fill={hairFill} />
            <circle cx="30" cy="25" r="11" fill={hairFill} />
            <circle cx="80" cy="25" r="11" fill={hairFill} />
            <path d="M 26 42 L 21 82 L 32 82 L 35 44 Z" fill={secFill} />
            <path d="M 84 42 L 89 82 L 78 82 L 75 44 Z" fill={secFill} />
          </g>
        )}
        {s === 14 && (
          <g>
            <path d="M 22 40 C 15 60 25 72 19 94 L 91 94 C 85 72 95 60 88 40 Z" fill={backFill} />
            <circle cx="21" cy="76" r="7.5" fill={hairFill} />
            <circle cx="89" cy="76" r="7.5" fill={hairFill} />
          </g>
        )}
        {s === 16 && (
          <g>
            <path d="M 27 46 L 19 94 L 33 94 L 38 52 Z" fill={backFill} />
            <path d="M 83 46 L 91 94 L 77 94 L 72 52 Z" fill={backFill} />
            <circle cx="26" cy="68" r="4.5" fill={secFill} strokeWidth="1.6" />
            <circle cx="84" cy="68" r="4.5" fill={secFill} strokeWidth="1.6" />
            <path d="M 21 87 L 31 87 L 26 97 Z" fill={secFill} strokeWidth="1.6" />
            <path d="M 79 87 L 89 87 L 84 97 Z" fill={secFill} strokeWidth="1.6" />
          </g>
        )}
        {s === 17 && (
          <path
            d="M 22 38 C 12 62 20 76 14 98 C 34 103 76 103 96 98 C 90 76 98 62 88 38 Z"
            fill={backFill}
          />
        )}
        {s === 18 && (
          <g>
            <circle cx="26" cy="22" r="12.5" fill={hairFill} />
            <circle cx="84" cy="22" r="12.5" fill={hairFill} />
            <path d="M 21 32 L 13 50 L 23 45 Z" fill={secFill} strokeWidth="1.8" />
            <path d="M 89 32 L 97 50 L 87 45 Z" fill={secFill} strokeWidth="1.8" />
            <path d="M 24 40 L 21 93 L 89 93 L 86 40 Z" fill={backFill} />
          </g>
        )}
        {s === 19 && (
          <g>
            <path
              d="M 21 36 C 12 64 16 86 13 101 C 34 105 76 105 97 101 C 94 86 98 64 89 36 Z"
              fill={backFill}
            />
          </g>
        )}

        {s === 23 && (
          <path d="M 22 44 C 19 30 28 16 42 14 C 50 9 62 9 70 14 C 84 16 91 30 88 44 Z" fill={backFill} />
        )}
        {s === 24 && (
          <path d="M 23 44 C 19 58 22 72 28 78 L 82 78 C 88 72 91 58 87 44 Z" fill={backFill} />
        )}
        {s === 27 && (
          <path d="M 24 44 L 15 32 L 26 24 L 22 14 L 36 16 L 44 6 L 55 14 L 66 6 L 74 16 L 88 14 L 84 24 L 95 32 L 86 44 Z" fill={backFill} />
        )}

        {/* Clean Featureless Blank Mannequin Head & Neck (Highrise-authentic — ZERO face features!) */}
        <g stroke="#5C443B" strokeWidth="1.55" strokeLinejoin="round">
          <path d="M 48 80 L 48 93 C 51 95.5 59 95.5 62 93 L 62 80 Z" fill="#E8D7CE" />
          <ellipse cx="33.5" cy="57" rx="3.2" ry="5" fill="#EDE0D8" />
          <ellipse cx="76.5" cy="57" rx="3.2" ry="5" fill="#EDE0D8" />
          <path
            d="M 34 50 C 34 31 76 31 76 50 C 76 69 66.5 83.5 55 85 C 43.5 83.5 34 69 34 50 Z"
            fill="#F4E8E0"
          />
        </g>

        {/* FRONT CROWN, BANGS & SIDE FRAMING LOCKS */}
        {s === 2 ? (
          <g>
            <path
              d="M 25 48 C 25 20 44 15 55 15 L 55 40 C 46 39 36 48 31 64 C 25 60 25 54 25 48 Z"
              fill={hairFill}
            />
            <path
              d="M 85 48 C 85 20 66 15 55 15 L 55 40 C 64 39 74 48 79 64 C 85 60 85 54 85 48 Z"
              fill={secFill}
            />
          </g>
        ) : s === 6 ? (
          <g>
            <path
              d="M 25 46 C 25 19 85 19 85 46 L 78 46 L 78 41 L 32 41 L 32 46 Z"
              fill={hairFill}
            />
            <path d="M 25 40 L 35 40 L 34 78 L 25 74 Z" fill={hairFill} />
            <path d="M 75 40 L 85 40 L 85 74 L 76 78 Z" fill={hairFill} />
          </g>
        ) : s === 20 ? (
          <g>
            {/* Layered Crop — soft curved textured fringe & clean tapered sides */}
            <path
              d="M 27 50 C 26 22 40 16 55 16 C 70 16 84 22 83 50 C 80 43 75 39 69 40 C 65 44 61 45 57 40 C 52 45 47 45 43 40 C 37 39 31 43 27 50 Z"
              fill={hairFill}
            />
            <path d="M 38 34 C 42 42 48 45 54 43 C 51 39 48 36 44 33 Z" fill={hairFill} />
            <path d="M 55 33 C 60 40 66 43 72 41 C 69 37 64 34 59 32 Z" fill={hairFill} />
          </g>
        ) : s === 21 ? (
          <g>
            {/* Soft Curtain — airy center-parted swoops */}
            <path
              d="M 26 51 C 25 21 40 15 55 15 C 70 15 85 21 84 51 C 80 43 72 37 63 35 L 55 39 L 47 35 C 38 37 30 43 26 51 Z"
              fill={hairFill}
            />
            <path d="M 54 31 C 43 36 33 48 28 63 C 36 56 44 48 52 42 Z" fill={hairFill} />
            <path d="M 56 31 C 67 36 77 48 82 63 C 74 56 66 48 58 42 Z" fill={hairFill} />
          </g>
        ) : s === 22 ? (
          <path
            d="M 31 49 C 31 24 42 19 55 19 C 68 19 79 24 79 49 C 75 40 67 35 55 35 C 43 35 35 40 31 49 Z"
            fill={hairFill}
          />
        ) : s === 23 ? (
          <g>
            {/* Curly Taper — cloud-like rounded curls with clean temples */}
            <path
              d="M 26 48 C 22 36 27 21 38 17 C 46 11 64 11 72 17 C 83 21 88 36 84 48 C 78 41 71 42 65 46 C 59 40 51 40 45 46 C 39 42 32 41 26 48 Z"
              fill={hairFill}
            />
            <circle cx="38" cy="24" r="7" fill={hairFill} />
            <circle cx="55" cy="19" r="8" fill={hairFill} />
            <circle cx="72" cy="24" r="7" fill={hairFill} />
          </g>
        ) : s === 24 ? (
          <g>
            {/* Feathered Shag — wispy curved layers & ear-length flicks */}
            <path
              d="M 24 53 C 24 20 40 15 55 15 C 70 15 86 20 86 53 C 80 45 73 41 66 43 C 62 48 57 48 54 42 C 50 48 45 48 41 43 C 35 41 29 45 24 53 Z"
              fill={hairFill}
            />
            <path d="M 25 46 C 21 59 23 70 30 75 C 32 66 33 57 34 48 Z" fill={hairFill} />
            <path d="M 85 46 C 89 59 87 70 80 75 C 78 66 77 57 76 48 Z" fill={hairFill} />
          </g>
        ) : s === 25 ? (
          <path
            d="M 30 50 C 28 32 32 16 48 13 C 64 10 80 18 82 36 L 80 50 C 76 38 66 33 54 33 C 42 33 34 39 30 50 Z"
            fill={hairFill}
          />
        ) : s === 26 ? (
          <g>
            <path d="M 28 48 C 28 22 82 22 82 48 C 74 39 36 39 28 48 Z" fill={hairFill} />
            {[31, 40, 49, 59, 68, 76].map((x) => (
              <rect key={x} x={x - 3} y="34" width="6.5" height="22" rx="3.2" fill={hairFill} />
            ))}
          </g>
        ) : s === 27 ? (
          <path
            d="M 24 52 L 18 38 L 28 30 L 26 19 L 40 19 L 49 10 L 58 18 L 69 10 L 74 20 L 86 20 L 82 32 L 92 40 L 84 52 L 75 43 L 68 51 L 60 40 L 54 52 L 47 40 L 39 51 L 32 43 Z"
            fill={hairFill}
          />
        ) : (
          <g>
            <path
              d="M 25 50 C 25 18 85 18 85 50 C 83 62 79 68 74 71 C 74 53 71 42 64 39 C 58 43 52 43 46 39 C 39 42 36 53 36 71 C 31 68 27 62 25 50 Z"
              fill={hairFill}
            />
            {/* Delicate Center Bang Lock */}
            <path d="M 46 36 C 50 47 54 48 56 38 C 59 46 63 45 66 36" fill={hairFill} />
          </g>
        )}
      </g>

      {/* Glossy Anime Hair Halo Highlight Band (Signature Boutique Item Polish) */}
      <path
        d="M 35 31 Q 44 24 51 29 Q 55 25 59 29 Q 66 24 75 31"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity="0.58"
      />
      <path
        d="M 39 36 Q 55 31 71 36"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.34"
      />

      {/* Extra Celestial / Glitter Sparkles on Special Wigs */}
      {(s === 7 || s === 15 || s === 17 || s === 19 || wig.rarity === 'mythic' || wig.rarity === 'epic') && (
        <g fill="#FFFBEB" stroke={INK} strokeWidth="1">
          <path d="M 22 52 L 24 47 L 26 52 L 31 54 L 26 56 L 24 61 L 22 56 L 17 54 Z" />
          <path d="M 85 60 L 86.5 56.5 L 88 60 L 91.5 61.5 L 88 63 L 86.5 66.5 L 85 63 L 81.5 61.5 Z" />
        </g>
      )}
      </svg>
    </div>
  );
};

/**
 * Highrise-Accurate On-Character Beauty Feature Preview Icon.
 * Renders a consistent, Highrise-styled basic avatar head & face (matching HighrisePaperDoll's
 * sculpted oval head, soft cel-shaded planes, warm nose shadow, glossy anime eyes, ears, and
 * neck/shoulders) wearing the exact featured beauty item — dynamically synced to the player's
 * live skin tone & eye color. Nails render as a sleek 3-nail gel manicure fan (no blocky hand).
 */
export const BeautyItemIllustration: React.FC<{
  kind: BeautyItemKind;
  swatch?: string;
  swatchSecondary?: string;
  valueKey?: string;
  itemId?: string;
  itemName?: string;
  skinTone?: string;
  eyeColor?: string;
  size?: number;
  priority?: boolean;
}> = ({
  kind,
  swatch = '#2C6E73',
  swatchSecondary,
  valueKey = '',
  skinTone = '#F8D8C6',
  eyeColor = '#4A3428',
  size = 76,
}) => {
  const uid = useId().replace(/:/g, '');
  const primary = swatch || '#2C6E73';
  const secondary = swatchSecondary || mixHex(primary, '#FFF5F7', 0.45);

  const skin = kind === 'skinTone' ? primary : skinTone || '#F8D8C6';
  const skinHi = mixHex(skin, '#FFF9F4', 0.22);
  const skinCel = mixHex(skin, '#9E6159', 0.24);
  const skinDeep = mixHex(skin, '#6E3B39', 0.4);
  const skinContour = mixHex(skin, '#4A271E', 0.56);

  const hi = mixHex(primary, '#FFFFFF', 0.38);
  const shade = mixHex(primary, '#1E1424', 0.34);

  const irisBase = kind === 'eyeColor' ? primary : eyeColor || '#4A3428';
  const irisLight = mixHex(irisBase, '#FFFFFF', 0.44);
  const irisDark = mixHex(irisBase, '#140C18', 0.48);

  const isNail = kind === 'nail';

  // Render a single authentic Highrise anime eye positioned at (cx, cy) on the basic avatar face
  const renderFaceEye = (
    cx: number,
    cy: number,
    isRight: boolean,
    opts?: {
      contact?: string;
      lashMode?: string;
      showShadow?: boolean;
      wink?: boolean;
      softNeutral?: boolean;
    }
  ) => {
    const contactMode = opts?.contact || 'classic';
    const lashMode = opts?.lashMode || 'natural';
    const soft = opts?.softNeutral ?? false;
    const dir = isRight ? 1 : -1;

    if (opts?.wink) {
      return (
        <g key={`eye_${cx}`}>
          <path
            d={`M ${cx - 8} ${cy + 1} Q ${cx} ${cy - 4.8} ${cx + 8} ${cy + 1}`}
            fill="none"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d={`M ${cx + 7 * dir} ${cy} L ${cx + 10.5 * dir} ${cy - 2.2}`}
            fill="none"
            stroke={INK}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
      );
    }

    const eyeClip = `${uid}_ec_${isRight ? 'r' : 'l'}`;
    const shadowMode = opts?.showShadow ? valueKey : '';

    return (
      <g key={`eye_${cx}`} opacity={soft ? 0.88 : 1}>
        <defs>
          <clipPath id={eyeClip}>
            <path
              d={`M ${cx - 9.2} ${cy + 0.5} C ${cx - 6.8} ${cy - 7.8} ${cx + 6.8} ${cy - 7.8} ${cx + 9.2} ${cy + 0.5} C ${cx + 6.8} ${cy + 7.2} ${cx - 6.8} ${cy + 7.2} ${cx - 9.2} ${cy + 0.5} Z`}
            />
          </clipPath>
        </defs>

        {/* Eyeshadow wash & winged liner when showcasing eyeMakeup or glam preset */}
        {opts?.showShadow && (
          <g>
            <ellipse
              cx={cx + dir * 1}
              cy={cy - 3.6}
              rx="12.5"
              ry="7.2"
              fill={`url(#${uid}_p)`}
              opacity={shadowMode === 'natural' ? 0.45 : 0.84}
            />
            {swatchSecondary && (
              <ellipse
                cx={cx - dir * 1.5}
                cy={cy - 4}
                rx="6.5"
                ry="3.8"
                fill={secondary}
                opacity="0.65"
              />
            )}
            <path
              d={
                shadowMode === 'pastelGraphic' || shadowMode === 'glitterCutCrease'
                  ? `M ${cx - 8 * dir} ${cy - 2} Q ${cx} ${cy - 10.5} ${cx + 10 * dir} ${cy - 4} L ${cx + 13 * dir} ${cy - 7}`
                  : `M ${cx - 8 * dir} ${cy - 1} Q ${cx} ${cy - 8.5} ${cx + 9.5 * dir} ${cy - 2} L ${cx + 13.5 * dir} ${cy - 5.5}`
              }
              fill="none"
              stroke={shadowMode === 'pastelGraphic' ? primary : INK}
              strokeWidth={shadowMode === 'smokySiren' ? 2.8 : 2.1}
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Crisp white sclera */}
        <path
          d={`M ${cx - 9.2} ${cy + 0.5} C ${cx - 6.8} ${cy - 7.8} ${cx + 6.8} ${cy - 7.8} ${cx + 9.2} ${cy + 0.5} C ${cx + 6.8} ${cy + 7.2} ${cx - 6.8} ${cy + 7.2} ${cx - 9.2} ${cy + 0.5} Z`}
          fill="#FFFFFF"
        />

        <g clipPath={`url(#${eyeClip})`}>
          {/* Soft upper-lid sclera shadow */}
          <path
            d={`M ${cx - 10} ${cy - 1} C ${cx - 5} ${cy - 8} ${cx + 5} ${cy - 8} ${cx + 10} ${cy - 1} C ${cx + 5} ${cy - 3.6} ${cx - 5} ${cy - 3.6} ${cx - 10} ${cy - 1} Z`}
            fill="#CFC2D4"
            opacity="0.58"
          />
          {/* Highrise expressive painterly iris */}
          <ellipse
            cx={cx}
            cy={cy + 0.6}
            rx="6.2"
            ry="6.6"
            fill={contactMode === 'galaxyIris' ? `url(#${uid}_galaxy)` : `url(#${uid}_iris)`}
            stroke={irisDark}
            strokeWidth="0.95"
          />
          {/* Subtle radial iris fibers */}
          <g opacity="0.32">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, idx) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <line
                  key={deg}
                  x1={cx + Math.cos(rad) * 2.5}
                  y1={cy + 0.6 + Math.sin(rad) * 2.7}
                  x2={cx + Math.cos(rad) * 5.2}
                  y2={cy + 0.6 + Math.sin(rad) * 5.5}
                  stroke={idx % 2 === 0 ? '#FFFFFF' : irisDark}
                  strokeWidth="0.5"
                />
              );
            })}
          </g>
          {/* Lower luminous iris crescent */}
          <ellipse cx={cx} cy={cy + 4.2} rx="4.4" ry="2.2" fill={irisLight} opacity="0.82" />
          <ellipse cx={cx} cy={cy + 4.9} rx="2.4" ry="0.95" fill="#FFFFFF" opacity="0.52" />

          {/* Pupil / Contact Lens Motif */}
          {contactMode === 'starry' ? (
            <path
              d={`M ${cx} ${cy - 3.2} L ${cx + 1.1} ${cy - 0.5} L ${cx + 3.8} ${cy + 0.6} L ${cx + 1.1} ${cy + 1.7} L ${cx} ${cy + 4.4} L ${cx - 1.1} ${cy + 1.7} L ${cx - 3.8} ${cy + 0.6} L ${cx - 1.1} ${cy - 0.5} Z`}
              fill="#FFFBEB"
            />
          ) : contactMode === 'heartPupil' ? (
            <path
              d={`M ${cx} ${cy + 3.4} C ${cx - 3} ${cy + 1.2} ${cx - 3.6} ${cy - 1} ${cx - 1.8} ${cy - 2.2} C ${cx - 0.7} ${cy - 2.8} ${cx - 0.1} ${cy - 1.8} ${cx} ${cy - 1} C ${cx + 0.1} ${cy - 1.8} ${cx + 0.7} ${cy - 2.8} ${cx + 1.8} ${cy - 2.2} C ${cx + 3.6} ${cy - 1} ${cx + 3} ${cy + 1.2} ${cx} ${cy + 3.4} Z`}
              fill="#F472B6"
            />
          ) : contactMode === 'ringlight' ? (
            <>
              <circle cx={cx} cy={cy + 0.6} r="2.7" fill={INK} />
              <circle cx={cx} cy={cy + 0.6} r="4.8" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.9" />
            </>
          ) : contactMode === 'catSlit' ? (
            <ellipse cx={cx} cy={cy + 0.6} rx="1.35" ry="5.1" fill={INK} />
          ) : (
            <circle cx={cx} cy={cy + 0.6} r="2.8" fill={INK} />
          )}

          {/* Signature Highrise multi-layer catchlights */}
          <ellipse cx={cx - 2.5} cy={cy - 2.2} rx="2.05" ry="1.65" fill="#FFFFFF" />
          <circle cx={cx + 2.6} cy={cy + 2.9} r="1.0" fill="#FFFFFF" opacity="0.94" />
          <circle cx={cx + 2.5} cy={cy - 2.1} r="0.6" fill="#FFFFFF" opacity="0.72" />
        </g>

        {/* Upper Lash Line + Style-Specific Lashes */}
        <path
          d={`M ${cx - 9.6} ${cy - 0.2} C ${cx - 6.6} ${cy - 8.2} ${cx + 6.6} ${cy - 8.2} ${cx + 9.6} ${cy - 0.4}`}
          fill="none"
          stroke={lashMode === 'none' ? skinContour : INK}
          strokeWidth={lashMode === 'none' ? 1.5 : lashMode === 'megaVolume' ? 3.2 : 2.2}
          strokeLinecap="round"
        />
        {lashMode === 'mangaSpikes' && (
          <g fill={INK}>
            <path d={`M ${cx - 5} ${cy - 5} L ${cx - 7.5} ${cy - 11.2} L ${cx - 2.5} ${cy - 6} Z`} />
            <path d={`M ${cx - 1} ${cy - 6.4} L ${cx} ${cy - 12.6} L ${cx + 1.6} ${cy - 6.4} Z`} />
            <path d={`M ${cx + 3.5} ${cy - 5.6} L ${cx + 8} ${cy - 11} L ${cx + 6.4} ${cy - 4.4} Z`} />
          </g>
        )}
        {lashMode === 'catEyeFlare' && (
          <g fill={INK}>
            <path d={`M ${cx + 5 * dir} ${cy - 5} L ${cx + 13 * dir} ${cy - 10} L ${cx + 9.2 * dir} ${cy - 2} Z`} />
            <path d={`M ${cx + 7 * dir} ${cy - 3} L ${cx + 14 * dir} ${cy - 5.5} L ${cx + 9.6 * dir} ${cy + 0.2} Z`} />
          </g>
        )}
        {(lashMode === 'megaVolume' || lashMode === 'flutterWings') && (
          <g stroke={INK} strokeWidth="1.45" strokeLinecap="round" fill="none">
            <path d={`M ${cx - 6.5} ${cy - 3.6} L ${cx - 10} ${cy - 8}`} />
            <path d={`M ${cx - 2.8} ${cy - 6} L ${cx - 4.5} ${cy - 10.6}`} />
            <path d={`M ${cx + 2.8} ${cy - 6} L ${cx + 4.5} ${cy - 10.6}`} />
            <path d={`M ${cx + 6.5} ${cy - 3.6} L ${cx + 10.5} ${cy - 8}`} />
          </g>
        )}
        {lashMode === 'natural' && (
          <path
            d={`M ${cx + 7.4 * dir} ${cy - 2.8} L ${cx + 10.4 * dir} ${cy - 5.2}`}
            fill="none"
            stroke={INK}
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        )}

        {/* Inner corner highlight + delicate lower lash rim */}
        {lashMode !== 'none' && (
          <circle cx={cx - 7.8 * dir} cy={cy + 0.8} r="0.85" fill="#FFFDF9" opacity="0.82" />
        )}
        <path
          d={`M ${cx - 5.8} ${cy + 5.8} Q ${cx} ${cy + 7.5} ${cx + 5.8} ${cy + 5.8}`}
          fill="none"
          stroke={skinContour}
          strokeWidth="0.95"
          strokeLinecap="round"
          opacity="0.58"
        />
      </g>
    );
  };

  // Sculpted tapered Highrise eyebrow at (bx, by)
  const renderFaceBrow = (bx: number, by: number, dir: -1 | 1, style?: string, colorOverride?: string) => {
    const bStyle = style || 'natural';
    const bColor =
      bStyle === 'bleachedEditorial'
        ? '#E6D6C2'
        : colorOverride || mixHex(skinContour, '#2C1B24', 0.35);

    if (bStyle === 'highArch') {
      return (
        <g key={`brow_${bx}`} transform={`translate(${bx}, ${by}) scale(${dir}, 1)`}>
          <path
            d="M -8.4 1.6 C -4.8 -2.4 -0.4 -4.4 2.8 -4.2 C 5.6 -4 8.2 -1.6 9.6 0.8 C 7.2 -0.8 4.8 -2.2 2.2 -2.1 C -1.2 -1.9 -4.8 0 -7.8 2.8 Z"
            fill={bColor}
          />
        </g>
      );
    }
    if (bStyle === 'kBeautyStraight') {
      return (
        <g key={`brow_${bx}`} transform={`translate(${bx}, ${by}) scale(${dir}, 1)`}>
          <path
            d="M -8.4 0.3 C -3.4 -0.5 2.8 -0.7 9 -0.1 C 9.1 0.5 8.8 1 8.1 1.2 C 3 1.4 -3 1.8 -8 2.2 Z"
            fill={bColor}
          />
        </g>
      );
    }
    if (bStyle === 'browSlit') {
      return (
        <g key={`brow_${bx}`} transform={`translate(${bx}, ${by}) scale(${dir}, 1)`}>
          <path
            d="M -8.4 1.5 C -4.8 -1.6 -0.6 -2.8 3.2 -2.2 L 2.4 -0.2 C -0.8 -0.6 -4.6 0.4 -7.8 2.6 Z"
            fill={bColor}
          />
          <path
            d="M 5.6 -1.7 C 7.2 -1 8.6 0 9.6 1 C 8 0.6 6.6 0.1 5 -0.2 Z"
            fill={bColor}
          />
        </g>
      );
    }
    return (
      <g key={`brow_${bx}`} transform={`translate(${bx}, ${by}) scale(${dir}, 1)`}>
        <path
          d="M -8.4 1.4 C -4.6 -1.8 -0.2 -3.1 3.5 -2.5 C 6.2 -2 8.2 -0.7 9.4 0.8 C 7.4 -0.2 5.4 -0.9 3 -1 C -0.5 -1.2 -4.6 0.2 -7.8 2.5 Z"
          fill={bColor}
          opacity={style ? 0.96 : 0.72}
        />
      </g>
    );
  };

  // Sculpted plush Highrise lips centered at (50, 72)
  const renderFaceLips = (opts?: {
    featured?: boolean;
    shape?: string;
    isOverlay?: boolean;
    expressionMode?: string;
  }) => {
    const featured = opts?.featured ?? false;
    const isBareLip = kind === 'lipBase' && valueKey === 'bare';
    if (isBareLip) {
      return (
        <g>
          <path
            d="M 43.5 71.8 Q 50 73.1 56.5 71.8"
            fill="none"
            stroke={skinContour}
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.72"
          />
          <path
            d="M 46.5 74.6 Q 50 75.5 53.5 74.6"
            fill="none"
            stroke={skinCel}
            strokeWidth="1.05"
            strokeLinecap="round"
            opacity="0.55"
          />
        </g>
      );
    }
    const lipFill = featured
      ? opts?.isOverlay
        ? '#DF849E'
        : `url(#${uid}_p)`
      : mixHex(skin, '#C9697C', 0.48);
    const lipStroke = featured ? shade : mixHex(skinContour, '#8A4456', 0.4);

    if (opts?.expressionMode === 'grin') {
      return (
        <g>
          <path
            d="M 41 69.5 Q 50 79 59 69.5 Q 50 71.5 41 69.5 Z"
            fill="#E05A7F"
            stroke={INK}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M 43 70.5 Q 50 72.5 57 70.5" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );
    }
    if (opts?.expressionMode === 'cool') {
      return (
        <path
          d="M 43 72.5 Q 50 71.2 57 70.2"
          fill="none"
          stroke={INK}
          strokeWidth="1.85"
          strokeLinecap="round"
        />
      );
    }

    const shape = opts?.shape || 'classic';
    const d =
      shape === 'heartCupid'
        ? 'M 39.5 71.5 C 43.2 66.2 47.6 66.4 50 69.2 C 52.4 66.4 56.8 66.2 60.5 71.5 C 56 77.6 44 77.6 39.5 71.5 Z'
        : shape === 'poutyDoll'
          ? 'M 42 71.5 C 45 67.2 48 67.6 50 69.4 C 52 67.6 55 67.2 58 71.5 C 55 77.6 45 77.6 42 71.5 Z'
          : shape === 'editorialFull'
            ? 'M 38.2 71.5 C 42.4 65.8 47.2 66.6 50 69 C 52.8 66.6 57.6 65.8 61.8 71.5 C 57.4 78.6 42.6 78.6 38.2 71.5 Z'
            : 'M 40.5 71.5 C 44 67.6 47.6 68 50 69.6 C 52.4 68 56 67.6 59.5 71.5 C 55.8 76.4 44.2 76.4 40.5 71.5 Z';

    return (
      <g>
        <ellipse cx="50" cy="78.3" rx="6.6" ry="1.8" fill={skinCel} opacity="0.48" />
        <path d={d} fill={lipFill} stroke={lipStroke} strokeWidth={featured ? 1.15 : 0.8} strokeLinejoin="round" />
        {/* Luminous Cupid's bow rim highlight & lower pillow sheen */}
        <path
          d="M 45.2 67.2 Q 47.6 66.8 50 68.4 Q 52.4 66.8 54.8 67.2"
          fill="none"
          stroke="#FFFDFB"
          strokeWidth="0.95"
          opacity={featured ? 0.65 : 0.4}
          strokeLinecap="round"
        />
        <path
          d="M 42 71.5 Q 50 73.2 58 71.5"
          fill="none"
          stroke={INK}
          strokeWidth="1.15"
          strokeLinecap="round"
          opacity={featured ? 0.72 : 0.48}
        />
        {shape === 'playfulFangs' && (
          <g fill="#FFFFFF">
            <path d="M 45.2 72 L 46.3 75 L 47.4 72 Z" />
            <path d="M 52.6 72 L 53.7 75 L 54.8 72 Z" />
          </g>
        )}
        {shape === 'lipRingGlam' && (
          <path
            d="M 55.5 73 C 57 75.8 56.4 78.8 54.6 78.8 C 52.8 78.8 52.8 76 53.8 74.2"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        )}
        <ellipse
          cx="48.0"
          cy="73.9"
          rx={opts?.isOverlay ? 4.8 : 3.3}
          ry={opts?.isOverlay ? 1.6 : 1.05}
          fill="#FFFFFF"
          opacity={opts?.isOverlay ? 0.92 : featured ? 0.66 : 0.42}
        />
        <circle cx="53.6" cy="73.7" r={opts?.isOverlay ? 1.2 : 0.85} fill="#FFFFFF" opacity={opts?.isOverlay ? 0.88 : 0.5} />
        {opts?.isOverlay && (
          <path
            d="M 55.5 69.5 L 56.3 67.4 L 57.1 69.5 L 59.2 70.3 L 57.1 71.1 L 56.3 73.2 L 55.5 71.1 L 53.4 70.3 Z"
            fill={valueKey === 'goldShimmer' ? '#FEF08A' : '#FFFFFF'}
          />
        )}
      </g>
    );
  };

  const isEyesGroup =
    kind === 'eyeColor' || kind === 'contactLens' || kind === 'eyeMakeup' || kind === 'lash';
  const isLipsGroup = kind === 'lipShape' || kind === 'lipBase' || kind === 'lipOverlay';
  const isBrowGroup = kind === 'brow';
  const isNoseGroup = kind === 'nose';
  const isBlushOrArt = kind === 'blush' || kind === 'faceArt';
  const isHairSwatch = kind === 'hairDye' || kind === 'hairTechnique';
  const isSkinSwatch = kind === 'skinTone';
  const isExpressionOrPreset = kind === 'expression' || kind === 'preset';

  return (
    <div
      data-true-color="true"
      className="item-true-color relative inline-flex items-center justify-center overflow-hidden rounded-lg"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        className="select-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`${uid}_skinBg`} cx="45%" cy="35%" r="68%">
            <stop offset="0%" stopColor={skinHi} />
            <stop offset="65%" stopColor={skin} />
            <stop offset="100%" stopColor={skinCel} />
          </radialGradient>
          <radialGradient id={`${uid}_skinHalo`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={skinHi} stopOpacity="0.96" />
            <stop offset="64%" stopColor={skin} stopOpacity="0.86" />
            <stop offset="100%" stopColor={skinCel} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}_p`} x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor={hi} />
            <stop offset="52%" stopColor={primary} />
            <stop offset="100%" stopColor={shade} />
          </linearGradient>
          <linearGradient id={`${uid}_iris`} x1="30%" y1="0%" x2="70%" y2="100%">
            <stop offset="0%" stopColor={irisDark} />
            <stop offset="48%" stopColor={irisBase} />
            <stop offset="100%" stopColor={irisLight} />
          </linearGradient>
          <linearGradient id={`${uid}_galaxy`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#312E81" />
            <stop offset="45%" stopColor="#9333EA" />
            <stop offset="80%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#F9A8D4" />
          </linearGradient>
          <linearGradient id={`${uid}_hairGloss`} x1="10%" y1="0%" x2="90%" y2="100%">
            <stop offset="0%" stopColor={hi} />
            <stop offset="45%" stopColor={primary} />
            <stop offset="100%" stopColor={shade} />
          </linearGradient>
          <radialGradient id={`${uid}_blushSoft`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={primary} stopOpacity="0.82" />
            <stop offset="48%" stopColor={primary} stopOpacity="0.52" />
            <stop offset="78%" stopColor={primary} stopOpacity="0.16" />
            <stop offset="100%" stopColor={primary} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}_blushGlow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
            <stop offset="38%" stopColor={primary} stopOpacity="0.55" />
            <stop offset="74%" stopColor={secondary} stopOpacity="0.22" />
            <stop offset="100%" stopColor={primary} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}_blushChampagne`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF4D6" stopOpacity="0.62" />
            <stop offset="55%" stopColor="#FDE68A" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#FDE68A" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Clean Featureless Highrise Blank Mannequin Head Helper (Zero stray facial features!) */}
        {(() => {
          const renderBlankHead = (opts?: {
            showNeck?: boolean;
            showShoulders?: boolean;
            scale?: number;
            translateX?: number;
            translateY?: number;
          }) => {
            const showNeck = opts?.showNeck ?? true;
            const showShoulders = opts?.showShoulders ?? false;
            const sc = opts?.scale ?? 1;
            const tx = opts?.translateX ?? 0;
            const ty = opts?.translateY ?? 0;
            return (
              <g transform={`translate(${tx} ${ty}) scale(${sc})`}>
                {showShoulders && (
                  <path
                    d="M 20 96 C 24 83 36 80 50 80 C 64 80 76 83 80 96 Z"
                    fill={`url(#${uid}_skinBg)`}
                    stroke={skinContour}
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                )}
                {showNeck && (
                  <>
                    <path
                      d="M 43 75 L 43 89 C 46 91.5 54 91.5 57 89 L 57 75 Z"
                      fill={skinCel}
                      stroke={skinContour}
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                    <path d="M 43.8 77 Q 50 82 56.2 77 L 56.2 81.5 Q 50 84.5 43.8 81.5 Z" fill={skinDeep} opacity="0.28" />
                  </>
                )}
                {/* Soft ears */}
                <ellipse cx="22.5" cy="52" rx="4.2" ry="6.2" fill={skin} stroke={skinContour} strokeWidth="1.45" />
                <ellipse cx="77.5" cy="52" rx="4.2" ry="6.2" fill={skin} stroke={skinContour} strokeWidth="1.45" />
                {/* Sculpted Highrise oval blank head — 100% featureless! */}
                <path
                  d="M 23.5 47 C 23.5 21 76.5 21 76.5 47 C 76.5 66.5 65.5 81 50 82.5 C 34.5 81 23.5 66.5 23.5 47 Z"
                  fill={`url(#${uid}_skinBg)`}
                  stroke={skinContour}
                  strokeWidth="1.65"
                  strokeLinejoin="round"
                />
                {/* Soft cel-shaded jawline rim */}
                <path
                  d="M 27.5 60 C 31.5 72.5 40.5 79 50 80.2 C 59.5 79 68.5 72.5 72.5 60 C 66.5 71 58.5 76.2 50 77.2 C 41.5 76.2 33.5 71 27.5 60 Z"
                  fill={skinCel}
                  opacity="0.34"
                />
                {/* Subtle studio crown highlight */}
                <ellipse cx="44" cy="30" rx="13" ry="4.8" fill={skinHi} opacity="0.45" />
              </g>
            );
          };

          if (isNail) return null;

          // 1. HIGHRISE BLANK HEAD + ONLY EYES / CONTACTS / EYE MAKEUP / LASHES (ZERO brows, nose, lips, blush, hair!)
          if (isEyesGroup) {
            return (
              <g>
                {renderBlankHead({ showNeck: true, scale: 1.06, translateX: -3, translateY: -2 })}
                <g transform="translate(-8 -5) scale(1.16)">
                  {renderFaceEye(36, 51, false, {
                    contact: kind === 'contactLens' ? valueKey || 'starry' : 'classic',
                    lashMode: kind === 'lash' ? valueKey || 'natural' : 'natural',
                    showShadow: kind === 'eyeMakeup',
                    softNeutral: false,
                  })}
                  {renderFaceEye(64, 51, true, {
                    contact: kind === 'contactLens' ? valueKey || 'starry' : 'classic',
                    lashMode: kind === 'lash' ? valueKey || 'natural' : 'natural',
                    showShadow: kind === 'eyeMakeup',
                    softNeutral: false,
                  })}
                </g>
              </g>
            );
          }

          // 2. HIGHRISE BLANK HEAD + ONLY LIPS / LIP SHAPE / LIP SHADE / LIP GLOSS (ZERO eyes, brows, nose, blush, hair!)
          if (isLipsGroup) {
            return (
              <g>
                {renderBlankHead({ showNeck: true, scale: 1.06, translateX: -3, translateY: -8 })}
                <g transform="translate(-18 -27) scale(1.36)">
                  {renderFaceLips({
                    featured: true,
                    shape: kind === 'lipShape' ? valueKey : 'classic',
                    isOverlay: kind === 'lipOverlay',
                  })}
                </g>
              </g>
            );
          }

          // 3. HIGHRISE BLANK HEAD + ONLY SCULPTED BROWS (ZERO eyes, nose, lips, blush, hair!)
          if (isBrowGroup) {
            return (
              <g>
                {renderBlankHead({ showNeck: true, scale: 1.06, translateX: -3, translateY: 2 })}
                <g transform="translate(-10 -4) scale(1.2)">
                  {renderFaceBrow(36, 44, -1, valueKey || 'natural', primary)}
                  {renderFaceBrow(64, 44, 1, valueKey || 'natural', primary)}
                </g>
              </g>
            );
          }

          // 4. HIGHRISE BLANK HEAD + ONLY NOSE / NOSE HIGHLIGHT / NOSE PIERCING (ZERO eyes, brows, lips, blush, hair!)
          if (isNoseGroup) {
            return (
              <g>
                {renderBlankHead({ showNeck: true, scale: 1.06, translateX: -3, translateY: -3 })}
                <g transform="translate(-25 -32) scale(1.5)">
                  <path
                    d="M 48.2 48.5 C 47.8 53 47.4 57 47.2 60.2 C 48.8 62.6 51.2 62.6 52.8 60.2 C 51.6 61.2 49.4 61.4 48.6 60.4 C 48.4 57 48.6 53 48.9 48.8 Z"
                    fill={skinCel}
                    opacity="0.52"
                  />
                  <ellipse cx="50" cy="61.6" rx="3.8" ry="1.7" fill={skinCel} opacity="0.58" />
                  <ellipse cx="50" cy="59.8" rx="3.4" ry="1.9" fill="#F48CA5" opacity="0.22" />
                  <ellipse cx="50" cy="59.2" rx="2.1" ry="1.2" fill="#FFFFFF" opacity="0.82" />
                  <ellipse cx="48.1" cy="61.2" rx="0.9" ry="0.48" fill={skinContour} opacity="0.68" />
                  <ellipse cx="51.9" cy="61.2" rx="0.9" ry="0.48" fill={skinContour} opacity="0.62" />
                  <path
                    d={
                      valueKey === 'upturnedPixie'
                        ? 'M 47.2 60.5 Q 50 63.6 52.8 60'
                        : 'M 47.8 60.6 Q 50 62.7 52.2 60.6'
                    }
                    fill="none"
                    stroke={skinContour}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  {valueKey === 'editorialBridge' && (
                    <path d="M 50 47 L 50 59" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
                  )}
                  {valueKey === 'crystalStud' && (
                    <circle cx="53.8" cy="60.4" r="2.2" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="0.9" />
                  )}
                  {valueKey === 'silverSeptum' && (
                    <path d="M 47.2 62.2 A 2.9 2.9 0 1 0 52.8 62.2" fill="none" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round" />
                  )}
                  {valueKey === 'noseBandage' && (
                    <g transform="translate(50 56) rotate(-7)">
                      <rect x="-11.5" y="-3.6" width="23" height="7.2" rx="3.2" fill="#FDE2EB" stroke="#BE5A7B" strokeWidth="1" />
                      <circle cx="0" cy="0" r="1.6" fill="#FEF08A" />
                    </g>
                  )}
                  {valueKey === 'starChain' && (
                    <g stroke="#FBBF24" strokeWidth="1.25" fill="none">
                      <path d="M 35 57 Q 50 62.5 65 57" strokeDasharray="1.8 2.2" />
                      <circle cx="50" cy="60.6" r="2.1" fill="#FEF08A" stroke="none" />
                    </g>
                  )}
                </g>
              </g>
            );
          }

          // 5. HIGHRISE BLANK HEAD + ONLY BLUSH / FACE ART (STRICTLY ZERO eyes, brows, nose, or lips!)
          if (isBlushOrArt) {
            return (
              <g>
                {renderBlankHead({ showNeck: true, scale: 1.06, translateX: -3, translateY: -3 })}
                {kind === 'blush' ? (
                  <g>
                    {valueKey === 'clean' ? (
                      /* Clean Natural: pure bare satin complexion — zero cheek blobs */
                      <ellipse cx="50" cy="46" rx="16" ry="10" fill={skinHi} opacity="0.22" />
                    ) : valueKey === 'sunKissed' ? (
                      /* Sun-Kissed Flush: soft airbrushed peachy-coral clouds across lower cheeks & bridge */
                      <>
                        <ellipse cx="32.5" cy="59.5" rx="12.5" ry="8.5" fill={`url(#${uid}_blushSoft)`} />
                        <ellipse cx="67.5" cy="59.5" rx="12.5" ry="8.5" fill={`url(#${uid}_blushSoft)`} />
                        <ellipse cx="50" cy="58" rx="15" ry="6" fill={`url(#${uid}_blushSoft)`} opacity="0.72" />
                      </>
                    ) : valueKey === 'igariDoll' ? (
                      /* Igari Under-Eye Doll: soft airbrushed berry-pink flush draped high across cheeks & bridge */
                      <>
                        <ellipse cx="33.5" cy="56.5" rx="13" ry="8" fill={`url(#${uid}_blushSoft)`} />
                        <ellipse cx="66.5" cy="56.5" rx="13" ry="8" fill={`url(#${uid}_blushSoft)`} />
                        <ellipse cx="50" cy="56.5" rx="14" ry="5.5" fill={`url(#${uid}_blushSoft)`} opacity="0.65" />
                        <ellipse cx="33.5" cy="57" rx="7.5" ry="4.5" fill={`url(#${uid}_blushSoft)`} opacity="0.55" />
                        <ellipse cx="66.5" cy="57" rx="7.5" ry="4.5" fill={`url(#${uid}_blushSoft)`} opacity="0.55" />
                      </>
                    ) : valueKey === 'editorialContour' || valueKey === 'runwaySculpt' ? (
                      /* Runway Sculpt Contour: soft diagonal outer-cheekbone bronzer drape + champagne highlight */
                      <>
                        <ellipse
                          cx="31"
                          cy="62"
                          rx="11"
                          ry="5.5"
                          transform="rotate(28 31 62)"
                          fill={`url(#${uid}_blushSoft)`}
                        />
                        <ellipse
                          cx="69"
                          cy="62"
                          rx="11"
                          ry="5.5"
                          transform="rotate(-28 69 62)"
                          fill={`url(#${uid}_blushSoft)`}
                        />
                        <ellipse
                          cx="32"
                          cy="56.5"
                          rx="9"
                          ry="4"
                          transform="rotate(22 32 56.5)"
                          fill={`url(#${uid}_blushChampagne)`}
                        />
                        <ellipse
                          cx="68"
                          cy="56.5"
                          rx="9"
                          ry="4"
                          transform="rotate(-22 68 56.5)"
                          fill={`url(#${uid}_blushChampagne)`}
                        />
                      </>
                    ) : valueKey === 'glassPearl' ? (
                      /* Glass-Skin Pearl Glow: dewy opalescent radial sheen along outer cheekbones + fine sparkle glints */
                      <>
                        <ellipse
                          cx="32"
                          cy="59.5"
                          rx="12"
                          ry="8"
                          transform="rotate(14 32 59.5)"
                          fill={`url(#${uid}_blushGlow)`}
                        />
                        <ellipse
                          cx="68"
                          cy="59.5"
                          rx="12"
                          ry="8"
                          transform="rotate(-14 68 59.5)"
                          fill={`url(#${uid}_blushGlow)`}
                        />
                        <path
                          d="M 27.5 56.5 Q 31.5 58.2 35.5 60.5"
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          opacity="0.72"
                        />
                        <path
                          d="M 72.5 56.5 Q 68.5 58.2 64.5 60.5"
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          opacity="0.72"
                        />
                        <path
                          d="M 29.5 54 L 30.2 55.6 L 31.8 56.3 L 30.2 57 L 29.5 58.6 L 28.8 57 L 27.2 56.3 L 28.8 55.6 Z"
                          fill="#FFFFFF"
                          opacity="0.9"
                        />
                        <path
                          d="M 70.5 54 L 71.2 55.6 L 72.8 56.3 L 71.2 57 L 70.5 58.6 L 69.8 57 L 68.2 56.3 L 69.8 55.6 Z"
                          fill="#FFFFFF"
                          opacity="0.9"
                        />
                      </>
                    ) : (
                      /* Rosy Apple Cheeks (default): soft airbrushed blooming rose clouds on the lower cheek apples */
                      <>
                        <ellipse cx="32.5" cy="60.5" rx="12" ry="9" fill={`url(#${uid}_blushSoft)`} />
                        <ellipse cx="67.5" cy="60.5" rx="12" ry="9" fill={`url(#${uid}_blushSoft)`} />
                      </>
                    )}
                  </g>
                ) : (
                  <g>
                    {/* Clean Canvas (valueKey === 'none') intentionally renders pure featureless blank head */}
                    {valueKey === 'freckles' && (
                      <g fill="#7C4026" opacity="0.86">
                        {[
                          [29.5, 58.5, 1.35],
                          [33.5, 56.8, 1.1],
                          [36.8, 60.2, 1.4],
                          [32, 62.2, 1.05],
                          [44.5, 57.5, 1.05],
                          [50, 56.5, 1.2],
                          [55.5, 57.5, 1.05],
                          [63.2, 60.2, 1.4],
                          [66.5, 56.8, 1.1],
                          [70.5, 58.5, 1.35],
                          [68, 62.2, 1.05],
                        ].map(([cx, cy, r], i) => (
                          <circle key={i} cx={cx} cy={cy} r={r} />
                        ))}
                      </g>
                    )}
                    {valueKey === 'beautyMark' && <circle cx="63.5" cy="62.5" r="2.4" fill="#2E1B24" />}
                    {valueKey === 'cheekBandage' && (
                      <g transform="translate(62 60.5) rotate(-14)">
                        <rect x="-10.5" y="-4.2" width="21" height="8.4" rx="3.8" fill="#FDE2EB" stroke="#BE5A7B" strokeWidth="1.15" />
                        <circle cx="0" cy="0" r="1.9" fill="#FEF08A" />
                        <circle cx="-4.8" cy="-0.4" r="1.05" fill="#F472B6" opacity="0.7" />
                        <circle cx="4.8" cy="0.4" r="1.05" fill="#F472B6" opacity="0.7" />
                      </g>
                    )}
                    {valueKey === 'pearlGems' && (
                      <g fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.75">
                        <circle cx="29" cy="54.5" r="2.15" />
                        <circle cx="31.5" cy="58.8" r="1.65" />
                        <circle cx="34.8" cy="62" r="1.2" />
                        <circle cx="71" cy="54.5" r="2.15" />
                        <circle cx="68.5" cy="58.8" r="1.65" />
                        <circle cx="65.2" cy="62" r="1.2" />
                      </g>
                    )}
                    {valueKey === 'glitterTears' && (
                      <g fill="#67E8F9" stroke="#0284C7" strokeWidth="0.6">
                        <path d="M 35 55 C 33.4 57.8 33.4 59.6 35 59.6 C 36.6 59.6 36.6 57.8 35 55 Z" />
                        <circle cx="34.2" cy="63" r="1.6" />
                        <circle cx="35.6" cy="67.2" r="1.15" />
                        <path d="M 65 55 C 63.4 57.8 63.4 59.6 65 59.6 C 66.6 59.6 66.6 57.8 65 55 Z" />
                        <circle cx="65.8" cy="63" r="1.6" />
                        <circle cx="64.4" cy="67.2" r="1.15" />
                      </g>
                    )}
                    {valueKey === 'butterflyTattoo' && (
                      <path
                        d="M 63 57.5 C 55 50 52.5 59 60.5 61.2 C 55.5 64.2 59.5 69 63 63 C 66.5 69 70.5 64.2 65.5 61.2 C 73.5 59 71 50 63 57.5 Z"
                        fill="#A78BFA"
                        stroke="#5B21B6"
                        strokeWidth="1.1"
                      />
                    )}
                    {valueKey === 'holoStickers' && (
                      <g>
                        <path
                          d="M 31 54.5 L 32.5 57.8 L 35.8 59.3 L 32.5 60.8 L 31 64.1 L 29.5 60.8 L 26.2 59.3 L 29.5 57.8 Z"
                          fill="#E9D5FF"
                          stroke="#7E22CE"
                          strokeWidth="0.95"
                        />
                        <path
                          d="M 36.5 61.5 L 37.3 63.3 L 39.1 64.1 L 37.3 64.9 L 36.5 66.7 L 35.7 64.9 L 33.9 64.1 L 35.7 63.3 Z"
                          fill="#FDE68A"
                          stroke="#B45309"
                          strokeWidth="0.7"
                        />
                        <path
                          d="M 69 54.5 L 70.5 57.8 L 73.8 59.3 L 70.5 60.8 L 69 64.1 L 67.5 60.8 L 64.2 59.3 L 67.5 57.8 Z"
                          fill="#BAE6FD"
                          stroke="#0284C7"
                          strokeWidth="0.95"
                        />
                        <path
                          d="M 63.5 61.5 L 64.3 63.3 L 66.1 64.1 L 64.3 64.9 L 63.5 66.7 L 62.7 64.9 L 60.9 64.1 L 62.7 63.3 Z"
                          fill="#FBCFE8"
                          stroke="#BE185D"
                          strokeWidth="0.7"
                        />
                      </g>
                    )}
                    {valueKey === 'septumStud' && (
                      /* Dermal Cheek Crystals: twin sparkling micro-dermal studs along upper outer cheekbone */
                      <g>
                        <circle cx="65.2" cy="57.2" r="2.1" fill="#F8FAFC" stroke="#475569" strokeWidth="0.95" />
                        <circle cx="65.2" cy="57.2" r="0.85" fill="#FFFFFF" />
                        <circle cx="69.5" cy="60.4" r="1.85" fill="#E0F2FE" stroke="#475569" strokeWidth="0.9" />
                        <circle cx="69.5" cy="60.4" r="0.75" fill="#FFFFFF" />
                      </g>
                    )}
                    {valueKey === 'lipBrowPiercing' && (
                      /* Editorial Brow & Cheek Studs: sleek silver brow barbell + cheek micro-stud */
                      <g>
                        <line x1="33.5" y1="37" x2="35" y2="44.5" stroke="#CBD5E1" strokeWidth="1.9" strokeLinecap="round" />
                        <circle cx="33.5" cy="37" r="2.2" fill="#F8FAFC" stroke="#475569" strokeWidth="0.95" />
                        <circle cx="35" cy="44.5" r="2.2" fill="#F8FAFC" stroke="#475569" strokeWidth="0.95" />
                        <circle cx="66.5" cy="59.5" r="1.8" fill="#F8FAFC" stroke="#475569" strokeWidth="0.9" />
                      </g>
                    )}
                  </g>
                )}
              </g>
            );
          }

          // 6. HIGHRISE BLANK HEAD + HAIR SHADE / HAIR TECHNIQUE (STRICTLY ZERO FACE FEATURES!)
          if (isHairSwatch) {
            const tech = kind === 'hairTechnique' ? valueKey : 'solid';
            return (
              <g>
                {/* Back hair drape behind the blank head */}
                <path
                  d="M 21 44 C 16 66 20 82 29 88 L 71 88 C 80 82 84 66 79 44 C 77 18 23 18 21 44 Z"
                  fill={shade}
                  stroke={INK}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                {tech === 'splitDye' && (
                  <path
                    d="M 50 20 C 67 20 78 30 79 44 C 84 66 80 82 71 88 L 50 88 Z"
                    fill={secondary}
                    stroke={INK}
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                )}
                {tech === 'ombreDip' && (
                  <path
                    d="M 20 66 L 80 66 C 79 77 76 84 71 88 L 29 88 C 24 84 21 77 20 66 Z"
                    fill={secondary}
                    opacity="0.92"
                  />
                )}

                {/* Pure blank featureless head & neck — NO eyes, NO brows, NO nose, NO lips, NO blush! */}
                {renderBlankHead({ showNeck: true, showShoulders: true, scale: 0.96, translateX: 2, translateY: 3 })}

                {/* Front sculpted hair crown & side-framing bangs */}
                <g stroke={INK} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round">
                  <path
                    d="M 22 48 C 21 20 79 20 78 48 C 77 62 73 71 69 76 C 71 57 69 44 62 39 C 56 44 52 44 50 38 C 48 44 44 44 38 39 C 31 44 29 57 31 76 C 27 71 23 62 22 48 Z"
                    fill={`url(#${uid}_hairGloss)`}
                  />
                  {tech === 'splitDye' && (
                    <path
                      d="M 50 20 C 66 20 78 30 78 48 C 77 62 73 71 69 76 C 71 57 69 44 62 39 C 56 44 52 44 50 38 Z"
                      fill={secondary}
                    />
                  )}
                  {(tech === 'moneyPiece' || tech === 'frostedStreaks' || tech === 'galaxyShimmer') && (
                    <>
                      <path
                        d="M 38 39 C 33 45 31 57 32.5 73 C 29.5 68 28 57 29.5 45 C 31.5 39 35 37 38 39 Z"
                        fill={secondary}
                        stroke="none"
                        opacity="0.92"
                      />
                      <path
                        d="M 62 39 C 67 45 69 57 67.5 73 C 70.5 68 72 57 70.5 45 C 68.5 39 65 37 62 39 Z"
                        fill={secondary}
                        stroke="none"
                        opacity="0.92"
                      />
                    </>
                  )}
                  {tech === 'peekabooUnder' && (
                    <path
                      d="M 27 70 C 31 76 34 81 36 86 L 28 86 C 24 81 23 75 24 68 Z M 73 70 C 69 76 66 81 64 86 L 72 86 C 76 81 77 75 76 68 Z"
                      fill={secondary}
                      stroke="none"
                      opacity="0.92"
                    />
                  )}
                </g>

                {/* Glossy Highrise hair halo highlight */}
                <path
                  d="M 32 32 Q 42 26 49 30 Q 51 27 54 30 Q 60 26 68 32"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  opacity="0.62"
                />
              </g>
            );
          }

          // 7. HIGHRISE BLANK HEAD & SHOULDERS SKIN TONE (100% featureless blank head in that complexion!)
          if (isSkinSwatch) {
            return (
              <g>
                {renderBlankHead({ showNeck: true, showShoulders: true, scale: 1.0, translateX: 0, translateY: -2 })}
              </g>
            );
          }

          // 8. EXPRESSION / FULL BEAUTY PRESET (Blank head with the bundled expression or full glam kit — NO hair!)
          if (isExpressionOrPreset) {
            return (
              <g>
                {renderBlankHead({ showNeck: true, scale: 1.02, translateX: -1, translateY: -2 })}
                {kind === 'preset' && (
                  <>
                    <ellipse cx="34" cy="58" rx="8" ry="4.2" fill={primary} opacity="0.38" />
                    <ellipse cx="66" cy="58" rx="8" ry="4.2" fill={primary} opacity="0.38" />
                  </>
                )}
                {renderFaceEye(36, 48, false, {
                  contact: 'classic',
                  lashMode: kind === 'preset' ? 'flutterWings' : 'natural',
                  showShadow: kind === 'preset',
                  softNeutral: false,
                })}
                {renderFaceEye(64, 48, true, {
                  contact: 'classic',
                  lashMode: kind === 'preset' ? 'flutterWings' : 'natural',
                  showShadow: kind === 'preset',
                  wink: kind === 'expression' && valueKey === 'wink',
                  softNeutral: false,
                })}
                {renderFaceBrow(36, 37.5, -1)}
                {renderFaceBrow(64, 37.5, 1)}
                {kind === 'preset' && (
                  <path d="M 48.2 57.5 Q 50 59.5 51.8 57.5" fill="none" stroke={skinContour} strokeWidth="1.25" strokeLinecap="round" />
                )}
                {renderFaceLips({
                  featured: kind === 'preset',
                  shape: 'classic',
                  expressionMode: kind === 'expression' ? valueKey : undefined,
                })}
              </g>
            );
          }

          return null;
        })()}

        {/* 14. NAILS (Highrise-Style Sculpted 3-Nail Manicure Fan — No Blocky Hand) */}
        {isNail && (
          <g transform="translate(0 3) scale(1.06)" style={{ transformOrigin: '50px 55px' }}>
            <ellipse cx="50" cy="84" rx="29" ry="6" fill="#0F172A" opacity="0.16" />

            {[
              { x: 30, y: 69, rot: -18, sc: 0.92, isCenter: false },
              { x: 70, y: 69, rot: 18, sc: 0.92, isCenter: false },
              { x: 50, y: 66, rot: 0, sc: 1.1, isCenter: true },
            ].map((n, idx) => {
              const nailPath =
                valueKey === 'gothCoffin'
                  ? 'M -10 10 L -11 -14 L -6.8 -36 Q 0 -38 6.8 -36 L 11 -14 L 10 10 C 6 15 -6 15 -10 10 Z'
                  : valueKey === 'cherryStiletto'
                    ? 'M -10 10 C -11 -8 -7 -26 0 -40 C 7 -26 11 -8 10 10 C 6 15 -6 15 -10 10 Z'
                    : 'M -10.5 10 C -11.5 -10 -7.5 -32 0 -36.5 C 7.5 -32 11.5 -10 10.5 10 C 6.2 15.5 -6.2 15.5 -10.5 10 Z';
              const clipId = `${uid}_nfan_${idx}`;
              const isChrome = valueKey === 'pearlChrome';
              const isAura = valueKey === 'pastelAura';
              const isGoth = valueKey === 'gothCoffin';
              const isBow = valueKey === 'coquetteBows';
              const isNatural = valueKey === 'natural';
              const isFrench = valueKey === 'frenchTip';

              return (
                <g key={idx} transform={`translate(${n.x} ${n.y}) rotate(${n.rot}) scale(${n.sc})`}>
                  <defs>
                    <clipPath id={clipId}>
                      <path d={nailPath} />
                    </clipPath>
                  </defs>

                  <path
                    d={nailPath}
                    fill="#141824"
                    opacity="0.18"
                    transform="translate(1.5 2.5)"
                  />

                  <path
                    d={nailPath}
                    fill={isChrome ? '#F1F5F9' : `url(#${uid}_p)`}
                    stroke={isGoth ? '#52525B' : INK}
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />

                  <g clipPath={`url(#${clipId})`}>
                    <ellipse
                      cx="0"
                      cy="12"
                      rx="7.5"
                      ry="5"
                      fill="#FFFFFF"
                      opacity={isNatural ? 0.5 : 0.22}
                    />

                    {isChrome && (
                      <>
                        <ellipse cx="-4" cy="-12" rx="8" ry="18" fill="#E0F2FE" opacity="0.65" />
                        <ellipse cx="5" cy="-6" rx="7" ry="16" fill="#FCE7F3" opacity="0.55" />
                      </>
                    )}

                    {isAura && (
                      <ellipse cx="0" cy="-12" rx="7.5" ry="12" fill={secondary} opacity="0.72" />
                    )}

                    {(isFrench || isNatural || (swatchSecondary && !isAura && !isChrome && !isGoth)) && (
                      <path
                        d="M -13 -22 Q 0 -16 13 -22 L 13 -42 L -13 -42 Z"
                        fill={isFrench ? '#FFFFFF' : isNatural ? '#FFF9F5' : secondary}
                        opacity={isNatural ? 0.72 : 0.96}
                      />
                    )}

                    {isGoth && n.isCenter && (
                      <g stroke="#E4E4E7" strokeWidth="1.6" strokeLinecap="round">
                        <line x1="0" y1="-22" x2="0" y2="-4" />
                        <line x1="-5" y1="-16" x2="5" y2="-16" />
                      </g>
                    )}

                    {isBow && n.isCenter && (
                      <g transform="translate(0 -9)">
                        <path d="M 0 0 C -6 -4 -6 3 -1 2 Z M 0 0 C 6 -4 6 3 1 2 Z" fill={secondary} stroke={INK} strokeWidth="0.7" />
                        <circle cx="0" cy="0.5" r="1.8" fill="#FFFDF9" />
                      </g>
                    )}

                    <path
                      d="M -5.2 4 Q -4.6 -14 -1.6 -27"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      opacity={isChrome ? 0.92 : 0.76}
                    />
                    <circle cx="3.8" cy="-19" r="1.6" fill="#FFFFFF" opacity="0.82" />
                  </g>
                </g>
              );
            })}
          </g>
        )}
      </svg>
    </div>
  );
};

interface BeautyItemCardProps {
  name: string;
  rarity: Rarity;
  owned: boolean;
  wearing: boolean;
  categoryTag?: string;
  seriesTag?: string;
  metaTag?: string;
  perkHint?: string;
  showName?: boolean;
  count?: number;
  density?: 'lg' | 'md' | 'sm';
  onClick: () => void;
  art: React.ReactNode;
}

/**
 * Shared Boutique Item Card for Hairs, Makeup, Colors & Styles.
 * Matches the exact <FoilCard>, rarity softBg wash, bottom rarity bar,
 * wearing check badge, and tactile hover of clothing item cards!
 */
export const BeautyItemCard: React.FC<BeautyItemCardProps> = ({
  name,
  rarity,
  owned,
  wearing,
  categoryTag,
  seriesTag = 'Salon Glam',
  metaTag,
  perkHint,
  showName = true,
  count = 1,
  density = 'md',
  onClick,
  art,
}) => {
  const meta = RARITY_META[rarity];
  const cleanHint = perkHint ? perkHint.trim().replace(/\.+$/, '') : '';
  const statusLine =
    metaTag || (wearing ? 'Wearing · Owned' : owned ? 'Owned' : 'Locked · Salon Pack');
  const stageHeightClass =
    density === 'lg' ? 'h-28 sm:h-32' : density === 'sm' ? 'h-16 sm:h-18' : 'h-22 sm:h-24';

  const celMaterial = resolveCelMaterial(rarity, owned);
  const celSurface = resolveCelSurface(rarity, celMaterial);

  return (
    <FoilCard
      rarity={rarity}
      owned={owned}
      equipped={wearing}
      compactSlab
      density={density}
      className={`flex flex-col justify-between ${density === 'sm' ? 'p-1.5' : 'p-2.5'}`}
    >
      <button
        type="button"
        title={`${name}${cleanHint ? ` · ${cleanHint}` : ''}`}
        data-info-title={name}
        data-info-badge={`${meta.label}${categoryTag ? ` · ${categoryTag}` : ''}`}
        data-info-series={seriesTag}
        data-info-meta={statusLine}
        data-info-body={cleanHint || (owned ? 'Salon style' : 'Unlock in Salon Packs')}
        onClick={onClick}
        className="flex w-full flex-col items-center text-center cursor-pointer"
      >
        <CelArtWell rarity={rarity} owned={owned} className={stageHeightClass}>
          {wearing && (
            <span
              className="absolute left-1 top-1 z-20 flex h-5 w-5 items-center justify-center rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#15803D] text-white shadow-xs"
              aria-label="Wearing"
            >
              <Check className="h-3 w-3 stroke-[3]" />
            </span>
          )}
          {!owned && (
            <span
              className="absolute right-1 top-1 z-20 flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-[var(--cel-ink)] text-white shadow-xs"
              style={{ backgroundColor: meta.silhouetteStroke }}
            >
              <Lock className="h-2.5 w-2.5" />
            </span>
          )}
          {owned && count > 1 && (
            <span
              aria-label={`${count} owned`}
              title={`${count} owned`}
              className="absolute right-1 top-1 z-20 flex items-center rounded-full border-[1.5px] border-[var(--cel-ink)] bg-[#FAF4E6] px-1.5 py-0.5 shadow-2xs"
            >
              <span className="font-mono-num text-[9px] font-black leading-none text-[#2A1E24]">
                ×{count}
              </span>
            </span>
          )}
          <div
            className={`cel-box-art-stage -mt-2 flex h-full w-full items-center justify-center transition-all ${
              owned ? '' : 'saturate-[0.34] contrast-[0.92] opacity-75'
            }`}
          >
            {art}
          </div>
        </CelArtWell>

        {showName && (
          <p
            className={`font-display mt-2 w-full px-1 font-black leading-tight ${
              density === 'sm' ? 'text-[9.5px]' : 'text-[11px]'
            }`}
            style={{ color: celSurface.titleColor }}
          >
            {name}
          </p>
        )}

        <div className="mt-1.5 flex items-center justify-center gap-1">
          <CelStatPill
            rarity={rarity}
            owned={owned}
            size="xs"
            label={!owned ? meta.label : wearing ? 'Equipped' : categoryTag || meta.label}
          />
        </div>
      </button>
    </FoilCard>
  );
};
