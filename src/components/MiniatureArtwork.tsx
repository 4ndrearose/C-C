import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useDisplayPrefs } from '../context/DisplayPrefsContext';
import { MINIATURE_CATEGORY_META } from '../game/miniaturesCatalog';
import { RARITY_META } from '../game/itemEngine';
import { CardVariant, MiniatureCatalogItem, MiniatureFinish } from '../game/types';
import {
  checkExistingSalonSprite,
  getOrGenerateSalonItemSprite,
  getSalonItemSpriteKey,
  getSalonSpriteFromMemory,
  SalonSpriteSpec,
  subscribeSpriteReady,
  subscribeSpritesReset,
} from '../services/spriteGenerator';

interface MiniatureArtworkProps {
  item: MiniatureCatalogItem;
  finish?: MiniatureFinish;
  cardVariant?: CardVariant;
  size?: number;
  className?: string;
  silhouetteOnly?: boolean;
  priority?: boolean;
}

const INK = '#2A1D2B';

export const MiniatureArtwork: React.FC<MiniatureArtworkProps> = ({
  item,
  finish = 'standard',
  cardVariant,
  size = 64,
  className = '',
  silhouetteOnly = false,
  priority = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const { autoPaintEnabled } = useDisplayPrefs();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const isGold = finish === 'gold' || cardVariant === 'goldPlated';
  const isGlow = finish === 'glow' || cardVariant === 'holo';
  const isFlocked = finish === 'flocked' || cardVariant === 'reverseFoil';

  const spriteSpec = useMemo<SalonSpriteSpec>(
    () => ({
      id: item.id,
      itemName: item.name,
      category: 'dollhouse_mini',
      silhouetteName: `${MINIATURE_CATEGORY_META[item.category]?.label ?? 'Dollhouse Miniature'} (${item.iconKind})`,
      primaryColor: item.accentHex,
      secondaryColor: item.secondaryHex,
      shader: isGold ? 'goldLeaf' : isGlow ? 'holographic' : isFlocked ? 'gloss' : 'none',
      themePack: item.seriesId,
    }),
    [item.id, item.name, item.category, item.iconKind, item.accentHex, item.secondaryHex, item.seriesId, isGold, isGlow, isFlocked]
  );

  const spriteKey = getSalonItemSpriteKey(spriteSpec);
  const [aiSpriteUrl, setAiSpriteUrl] = useState<string | null>(() =>
    getSalonSpriteFromMemory(spriteKey)
  );
  const [isInView, setIsInView] = useState<boolean>(
    () => priority || typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    if (isInView || !autoPaintEnabled) return;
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
  }, [isInView, autoPaintEnabled, spriteKey]);

  useEffect(() => {
    let mounted = true;
    const memHit = getSalonSpriteFromMemory(spriteKey);
    if (memHit) {
      setAiSpriteUrl(memHit);
    } else {
      setAiSpriteUrl(null);
      checkExistingSalonSprite(spriteSpec).then(async (existing) => {
        if (!mounted) return;
        if (existing) {
          setAiSpriteUrl(existing);
        } else if (autoPaintEnabled && isInView) {
          const generated = await getOrGenerateSalonItemSprite(spriteSpec, { priority });
          if (mounted && generated) {
            setAiSpriteUrl(generated);
          }
        }
      });
    }

    const unsubReady = subscribeSpriteReady((readyKey, url) => {
      if (mounted && readyKey === spriteKey) {
        setAiSpriteUrl(url);
      }
    });
    const unsubReset = subscribeSpritesReset(() => {
      if (!mounted) return;
      setAiSpriteUrl(null);
      if (autoPaintEnabled && isInView) {
        void getOrGenerateSalonItemSprite(spriteSpec, { priority }).then((gen) => {
          if (mounted && gen) setAiSpriteUrl(gen);
        });
      }
    });

    return () => {
      mounted = false;
      unsubReady();
      unsubReset();
    };
  }, [spriteKey, spriteSpec, autoPaintEnabled, isInView, priority]);

  const c1 = isGold ? '#EAB84E' : isGlow ? '#34D399' : item.accentHex;
  const c2 = isGold ? '#FFF2BE' : isGlow ? '#A7F3D0' : item.secondaryHex;
  const hi = isGold ? '#FFFBE0' : isGlow ? '#ECFDF5' : '#FFFFFF';
  const shade = isGold ? '#9A6712' : '#2A1D2B';

  const renderShape = () => {
    switch (item.iconKind) {
      case 'armchair':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
            <rect x="14" y="16" width="36" height="24" rx="10" fill={c1} />
            <rect x="10" y="28" width="10" height="18" rx="5" fill={c1} />
            <rect x="44" y="28" width="10" height="18" rx="5" fill={c1} />
            <rect x="16" y="34" width="32" height="12" rx="4" fill={c2} />
            <path d="M18 46 L16 55 M46 46 L48 55" stroke={c2} strokeWidth="3.2" />
            <path d="M22 22 H42" stroke={hi} strokeWidth="2" opacity="0.55" />
          </g>
        );
      case 'sofa':
      case 'bench':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
            <rect x="8" y="20" width="48" height="18" rx="8" fill={c1} />
            <rect x="6" y="32" width="52" height="14" rx="5" fill={c1} />
            <rect x="12" y="34" width="19" height="9" rx="3" fill={c2} />
            <rect x="33" y="34" width="19" height="9" rx="3" fill={c2} />
            <path d="M14 46 V54 M50 46 V54" stroke={shade} strokeWidth="3.2" />
            <circle cx="22" cy="27" r="1.5" fill={hi} stroke="none" />
            <circle cx="32" cy="27" r="1.5" fill={hi} stroke="none" />
            <circle cx="42" cy="27" r="1.5" fill={hi} stroke="none" />
          </g>
        );
      case 'daybed':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
            <path d="M10 14 V52 M54 14 V52 M10 14 H54" fill="none" stroke={c2} strokeWidth="2.8" />
            <rect x="10" y="34" width="44" height="12" rx="4" fill={c1} />
            <ellipse cx="20" cy="31" rx="7" ry="4" fill={hi} />
            <rect x="28" y="33" width="24" height="10" rx="3" fill={c2} opacity="0.85" />
          </g>
        );
      case 'bookshelf':
      case 'credenza':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <rect x="12" y="10" width="40" height="44" rx="4" fill={c1} />
            <rect x="16" y="15" width="32" height="10" rx="2" fill="#FFFDF8" />
            <rect x="16" y="28" width="32" height="10" rx="2" fill="#FFFDF8" />
            <rect x="16" y="41" width="32" height="9" rx="2" fill={c2} />
            <rect x="19" y="17" width="5" height="8" fill="#BE185D" strokeWidth="1.4" />
            <rect x="25" y="18" width="5" height="7" fill="#26676C" strokeWidth="1.4" />
            <rect x="31" y="16" width="6" height="9" fill="#D97706" strokeWidth="1.4" />
            <circle cx="39" cy="33" r="3.5" fill={c2} strokeWidth="1.5" />
          </g>
        );
      case 'bistroTable':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="32" cy="24" rx="22" ry="7" fill={c1} />
            <path d="M32 31 V52 M20 53 Q32 48 44 53" fill="none" stroke={c2} strokeWidth="3.2" />
            <ellipse cx="28" cy="22" rx="7" ry="2" fill={hi} stroke="none" opacity="0.7" />
          </g>
        );
      case 'bakeryCase':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <path d="M10 30 L14 14 H50 L54 30 Z" fill="#E0F2FE" opacity="0.85" />
            <rect x="10" y="30" width="44" height="22" rx="3" fill={c1} />
            <rect x="15" y="35" width="34" height="12" rx="2" fill={c2} />
            <circle cx="23" cy="25" r="4" fill="#F472B6" strokeWidth="1.4" />
            <circle cx="33" cy="25" r="4" fill="#FBBF24" strokeWidth="1.4" />
            <circle cx="43" cy="25" r="4" fill="#86EFAC" strokeWidth="1.4" />
          </g>
        );
      case 'vanity':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <ellipse cx="32" cy="21" rx="12" ry="13" fill={c1} />
            <ellipse cx="32" cy="21" rx="9" ry="10" fill="#E0F2FE" />
            <path d="M27 16 L31 20" stroke={hi} strokeWidth="2" />
            <rect x="12" y="34" width="40" height="10" rx="3" fill={c2} />
            <path d="M16 44 V55 M48 44 V55" stroke={c1} strokeWidth="2.8" />
          </g>
        );
      case 'garmentRack':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
            <path d="M14 52 V16 H50 V52 M10 52 H54" fill="none" stroke={c1} strokeWidth="3" />
            <path d="M21 16 L18 36 H27 L24 16 Z" fill={c2} />
            <path d="M32 16 L28 40 H39 L35 16 Z" fill="#EC8CB4" />
            <path d="M43 16 L40 34 H48 L45 16 Z" fill="#52B788" />
          </g>
        );
      case 'rug':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <ellipse cx="32" cy="36" rx="24" ry="14" fill={c1} />
            <ellipse cx="32" cy="36" rx="18" ry="9" fill={c2} />
            <ellipse cx="32" cy="36" rx="10" ry="5" fill={c1} />
            <circle cx="32" cy="36" r="2.5" fill={hi} stroke="none" />
          </g>
        );
      case 'swing':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
            <path d="M12 12 H52 M16 12 L14 52 M48 12 L50 52" fill="none" stroke={c2} strokeWidth="2.8" />
            <path d="M22 12 V38 M42 12 V38" stroke={INK} strokeWidth="1.7" />
            <rect x="18" y="36" width="28" height="10" rx="4" fill={c1} />
            <path d="M18 12 Q32 6 46 12" fill={c1} />
          </g>
        );
      case 'macarons':
      case 'cakeCloche':
      case 'goldTray':
      case 'sundae':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <ellipse cx="32" cy="48" rx="18" ry="5" fill={c2} />
            <path d="M28 48 V54 H36 V48" fill={c2} />
            <rect x="20" y="34" width="24" height="11" rx="5" fill={c1} />
            <rect x="23" y="23" width="18" height="10" rx="5" fill={c2} />
            <circle cx="32" cy="17" r="5" fill="#F43F5E" />
            <path d="M16 44 Q16 12 32 12 Q48 12 48 44" fill="#E0F2FE" opacity="0.28" stroke={hi} strokeWidth="1.5" />
          </g>
        );
      case 'espresso':
      case 'mixer':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <rect x="16" y="14" width="32" height="36" rx="6" fill={c1} />
            <rect x="22" y="28" width="20" height="16" rx="3" fill={c2} />
            <circle cx="32" cy="21" r="4" fill={hi} />
            <rect x="27" y="35" width="10" height="8" rx="2" fill="#FFFDF8" />
            <path d="M16 46 H48" stroke={INK} strokeWidth="2.1" />
          </g>
        );
      case 'teaSet':
      case 'boba':
      case 'ramen':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
            <path d="M16 28 H48 L44 46 Q32 52 20 46 Z" fill={c1} />
            <ellipse cx="32" cy="28" rx="16" ry="5" fill={c2} />
            <path d="M25 18 Q27 14 25 11 M33 17 Q35 13 33 10 M40 19 Q42 15 40 12" fill="none" stroke={c1} strokeWidth="1.9" />
            <circle cx="28" cy="40" r="2.2" fill={INK} stroke="none" />
            <circle cx="35" cy="42" r="2.2" fill={INK} stroke="none" />
          </g>
        );
      case 'croissant':
      case 'jamJars':
      case 'cerealBox':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <rect x="16" y="14" width="32" height="38" rx="5" fill={c1} />
            <rect x="21" y="20" width="22" height="16" rx="3" fill={c2} />
            <circle cx="32" cy="28" r="5" fill={hi} />
            <path d="M22 43 H42" stroke={hi} strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );
      case 'monstera':
      case 'bonsai':
      case 'oliveTree':
      case 'cactus':
      case 'orchid':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
            <path d="M22 36 H42 L39 54 H25 Z" fill={c2} />
            <path d="M32 36 V18" stroke="#1E4D35" strokeWidth="2.4" />
            <ellipse cx="22" cy="24" rx="9" ry="6" transform="rotate(-24 22 24)" fill={c1} />
            <ellipse cx="42" cy="24" rx="9" ry="6" transform="rotate(24 42 24)" fill={c1} />
            <ellipse cx="32" cy="15" rx="8" ry="6" fill={c1} />
            <circle cx="32" cy="14" r="2.4" fill={hi} stroke="none" opacity="0.7" />
          </g>
        );
      case 'terrarium':
      case 'snowGlobe':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <circle cx="32" cy="29" r="18" fill="#E0F2FE" opacity="0.9" />
            <path d="M18 37 Q32 31 46 37 L42 44 H22 Z" fill={c1} />
            <rect x="20" y="44" width="24" height="9" rx="3" fill={c2} />
            <circle cx="27" cy="23" r="3" fill={hi} stroke="none" opacity="0.8" />
          </g>
        );
      case 'hangingPlant':
      case 'tulipVase':
      case 'mushroomPot':
      case 'wateringCan':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
            <path d="M20 30 Q32 24 44 30 L41 50 Q32 54 23 50 Z" fill={c1} />
            <circle cx="25" cy="22" r="6" fill={c2} />
            <circle cx="39" cy="22" r="6" fill={c2} />
            <circle cx="32" cy="17" r="7" fill={c2} />
            <circle cx="29" cy="39" r="2.2" fill={hi} stroke="none" />
            <circle cx="36" cy="43" r="2" fill={hi} stroke="none" />
          </g>
        );
      case 'mushroomLamp':
      case 'tiffanyLamp':
      case 'floorLamp':
      case 'lantern':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <path d="M14 32 Q14 12 32 12 Q50 12 50 32 Z" fill={c1} />
            <path d="M26 32 H38 L40 52 H24 Z" fill={c2} />
            <ellipse cx="32" cy="32" rx="18" ry="3.5" fill={hi} opacity="0.8" />
            <circle cx="25" cy="21" r="2.8" fill={hi} stroke="none" opacity="0.85" />
            <circle cx="37" cy="24" r="2.2" fill={hi} stroke="none" opacity="0.85" />
          </g>
        );
      case 'fairyLights':
      case 'candles':
      case 'glowSign':
      case 'chandelier':
        return (
          <g stroke={INK} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
            <path d="M10 22 Q32 36 54 22" fill="none" stroke={c1} strokeWidth="2.6" />
            <circle cx="18" cy="29" r="5" fill={c2} />
            <circle cx="32" cy="34" r="6" fill={c1} />
            <circle cx="46" cy="29" r="5" fill={c2} />
            <path d="M32 10 V22" stroke={c1} strokeWidth="2.2" />
            <circle cx="32" cy="34" r="2.2" fill={hi} stroke="none" />
          </g>
        );
      case 'hatboxStack':
      case 'miniSneaker':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <rect x="12" y="34" width="40" height="18" rx="4" fill={c1} />
            <rect x="18" y="18" width="28" height="16" rx="4" fill={c2} />
            <path d="M32 18 V52" stroke={hi} strokeWidth="2.8" />
            <path d="M26 18 Q32 10 38 18" fill="none" stroke={c1} strokeWidth="2.3" />
          </g>
        );
      case 'dressForm':
      case 'jewelBust':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
            <path d="M24 14 H40 L37 26 L42 36 H22 L27 26 Z" fill={c1} />
            <path d="M32 36 V54 M22 54 H42" stroke={c2} strokeWidth="2.8" />
            <path d="M26 24 H38" stroke={c2} strokeWidth="2.2" />
          </g>
        );
      case 'perfume':
      case 'microBag':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <path d="M24 20 Q32 10 40 20" fill="none" stroke={c2} strokeWidth="2.8" />
            <rect x="16" y="20" width="32" height="30" rx="7" fill={c1} />
            <rect x="26" y="28" width="12" height="12" rx="3" fill={c2} />
            <circle cx="32" cy="34" r="2.2" fill={hi} stroke="none" />
          </g>
        );
      case 'sewingMachine':
      case 'typewriter':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <rect x="10" y="38" width="44" height="12" rx="4" fill={c1} />
            <path d="M18 38 V20 H44 V30 H34 V26 H24 V38 Z" fill={c1} />
            <circle cx="44" cy="24" r="5" fill={c2} />
            <rect x="16" y="42" width="32" height="4" rx="2" fill={c2} />
          </g>
        );
      case 'framedArt':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <rect x="13" y="11" width="38" height="42" rx="4" fill={c1} />
            <rect x="19" y="17" width="26" height="30" rx="2" fill="#FFFDF7" />
            <circle cx="32" cy="32" r="8" fill={c2} />
            <path d="M26 25 L24 20 L29 24 M38 25 L40 20 L35 24" fill={c2} />
          </g>
        );
      case 'miniDollhouse':
        return (
          <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
            <path d="M10 26 L32 10 L54 26 Z" fill={c1} />
            <rect x="14" y="26" width="36" height="27" rx="2" fill="#FFFBF2" />
            <line x1="32" y1="26" x2="32" y2="53" />
            <line x1="14" y1="39" x2="50" y2="39" />
            <rect x="18" y="30" width="9" height="6" fill={c2} />
            <rect x="37" y="30" width="9" height="6" fill="#93C5FD" />
            <rect x="18" y="43" width="9" height="7" fill="#F9A8D4" />
            <rect x="37" y="43" width="9" height="7" fill="#86EFAC" />
          </g>
        );
      case 'turntable':
      case 'vinylCrate':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <rect x="10" y="18" width="44" height="32" rx="5" fill={c1} />
            <circle cx="28" cy="34" r="11" fill="#1E293B" />
            <circle cx="28" cy="34" r="4" fill={c2} />
            <path d="M46 24 L42 40" stroke={hi} strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="46" cy="24" r="3" fill={c2} />
          </g>
        );
      case 'camera':
      case 'retroTv':
      case 'miniArcade':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <rect x="11" y="16" width="42" height="34" rx="6" fill={c1} />
            <rect x="16" y="21" width="24" height="20" rx="3" fill={c2} />
            <circle cx="46" cy="26" r="3" fill={hi} />
            <circle cx="46" cy="35" r="3" fill={hi} />
          </g>
        );
      case 'telescope':
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
            <path d="M14 26 L48 16 L51 24 L17 34 Z" fill={c1} />
            <path d="M32 30 L20 54 M32 30 L44 54 M32 30 V52" stroke={c2} strokeWidth="2.8" />
          </g>
        );
      case 'miniGumball':
      default:
        return (
          <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round">
            <circle cx="32" cy="23" r="14" fill="#E0F2FE" />
            <circle cx="27" cy="22" r="4" fill="#F472B6" strokeWidth="1.3" />
            <circle cx="36" cy="20" r="4" fill="#FBBF24" strokeWidth="1.3" />
            <circle cx="32" cy="28" r="4" fill="#34D399" strokeWidth="1.3" />
            <path d="M22 36 H42 L46 53 H18 Z" fill={c1} />
            <circle cx="32" cy="44" r="4" fill={c2} />
          </g>
        );
    }
  };

  const rarityMeta = RARITY_META[item.rarity];
  const dropFilter = silhouetteOnly
    ? `grayscale(0.82) contrast(0.9) opacity(0.45) drop-shadow(0 0 6px ${rarityMeta.mutedBorder})`
    : isGlow
      ? 'drop-shadow(0 0 7px rgba(56, 189, 248, 0.72))'
      : isGold
        ? 'drop-shadow(0 2px 7px rgba(217, 119, 6, 0.55))'
        : 'drop-shadow(0 3px 5px rgba(18, 24, 34, 0.28))';

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    >
      {aiSpriteUrl ? (
        <img
          src={aiSpriteUrl}
          alt={item.name}
          draggable={false}
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain"
          style={{ filter: dropFilter }}
        />
      ) : (
        <svg
          viewBox="0 0 64 64"
          width={size}
          height={size}
          aria-label={item.name}
          className="inline-block shrink-0"
          style={{ filter: dropFilter }}
        >
          <defs>
            {isFlocked && (
              <pattern id={`${uid}_flock`} width="5" height="5" patternUnits="userSpaceOnUse">
                <circle cx="2.5" cy="2.5" r="0.9" fill="#FFFFFF" opacity="0.45" />
              </pattern>
            )}
          </defs>
          {isGlow && !silhouetteOnly && (
            <circle cx="32" cy="34" r="26" fill="#38BDF8" opacity="0.16" />
          )}
          {isGold && !silhouetteOnly && (
            <circle cx="32" cy="34" r="26" fill="#FBBF24" opacity="0.18" />
          )}
          {renderShape()}
          {isFlocked && !silhouetteOnly && (
            <circle cx="32" cy="32" r="24" fill={`url(#${uid}_flock)`} pointerEvents="none" />
          )}
        </svg>
      )}
      {isGold && !silhouetteOnly && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0.5 top-0.5 text-[11px] leading-none text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]"
        >
          ✦
        </span>
      )}
    </div>
  );
};

