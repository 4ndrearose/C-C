import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Shirt, Sparkles, Wind, X } from 'lucide-react';
import { RARITY_META } from '../game/itemEngine';
import { resolveDustOffReveal } from '../game/fleaMarketEngine';
import { CardVariant, CatalogItem } from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { ItemIllustration } from './ItemIllustration';
import { FoilCard } from './FoilCard';
import { useDisplayPrefs } from '../context/DisplayPrefsContext';

interface DustOffRevealModalProps {
  baseItem: CatalogItem;
  boutiqueLevel: number;
  onComplete: (result: {
    item: CatalogItem;
    variant: CardVariant;
    threadBonus: number;
    diyXp: number;
    wearNow: boolean;
  }) => void;
  onClose: () => void;
}

export const DustOffRevealModal: React.FC<DustOffRevealModalProps> = ({
  baseItem,
  boutiqueLevel,
  onComplete,
  onClose,
}) => {
  const { showDetailText } = useDisplayPrefs();
  const reveal = useMemo(
    () => resolveDustOffReveal(baseItem, boutiqueLevel),
    [baseItem, boutiqueLevel]
  );

  // 0..100 dust cleaning progress (0 -> 33 -> 66 -> 100)
  const [cleanPct, setCleanPct] = useState(0);
  const lastSwipeAtRef = useRef(0);
  const isClean = cleanPct >= 100;

  const advanceClean = (delta: number) => {
    if (isClean) return;
    setCleanPct((prev) => {
      const next = Math.min(100, prev + delta);
      if (next >= 100 && prev < 100) {
        soundEngine.playReveal(reveal.revealedItem.rarity);
      } else {
        soundEngine.playPop();
      }
      return next;
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (isClean) return;
    if (e.buttons === 0 && e.pointerType === 'mouse') return;
    const now = performance.now();
    if (now - lastSwipeAtRef.current < 160) return;
    lastSwipeAtRef.current = now;
    advanceClean(18);
  };

  const rarityMeta = RARITY_META[reveal.revealedItem.rarity];
  const dustOpacity = Math.max(0, 1 - cleanPct / 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Dust-Off Reveal Mat"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-2xl">
        {/* Top bar with ← Back */}
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-panel)] px-4 py-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="btn-boutique-secondary px-2.5 py-1 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
          <span className="font-display text-sm font-bold text-[var(--text-ink)]">
            {isClean ? 'Gem Uncovered!' : 'Dust-Off Mat'}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 text-center">
          {/* Interactive Velvet Dusting Pad */}
          <div
            onPointerMove={handlePointerMove}
            onClick={() => advanceClean(34)}
            className="relative mx-auto flex h-56 w-56 cursor-pointer select-none items-center justify-center overflow-hidden rounded-3xl border border-[var(--border-hairline)] shadow-inner"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, #F6EFE9 0%, #E7D9CF 65%, #D8C5B8 100%)',
            }}
          >
            <FoilCard
              rarity={isClean ? reveal.revealedItem.rarity : 'common'}
              shader={isClean ? reveal.revealedItem.shader : 'none'}
              cardVariant={isClean ? reveal.variant : 'standard'}
              enableTilt={isClean}
              className="flex h-44 w-44 items-center justify-center rounded-2xl"
            >
              <ItemIllustration
                item={isClean ? reveal.revealedItem : baseItem}
                size={156}
                priority
              />
            </FoilCard>

            {/* Tactile Vintage Dust Veil that dissolves as player brushes */}
            {!isClean && (
              <div
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center transition-opacity duration-200"
                style={{
                  opacity: dustOpacity,
                  background:
                    'radial-gradient(circle, rgba(164,148,132,0.88) 0%, rgba(122,107,96,0.94) 100%)',
                }}
              >
                <Wind className="h-8 w-8 animate-pulse text-[#FFF8F0]" />
                <span className="mt-1.5 rounded-full bg-black/30 px-3 py-1 text-[11px] font-bold text-[#FFFDFB]">
                  Brush or Tap ({Math.round(cleanPct)}%)
                </span>
              </div>
            )}

            {/* Sparkle Burst on 100% */}
            {isClean && (
              <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)]/95 px-2.5 py-1 text-[10px] font-black text-[var(--accent-ink)] shadow-sm">
                <Sparkles className="h-3 w-3" />
                <span>{reveal.upgradedRarity ? 'Upgraded!' : 'Clean!'}</span>
              </div>
            )}
          </div>

          {/* Progress bar */}
          <div className="mx-auto mt-4 h-2 w-56 overflow-hidden rounded-full bg-[var(--bg-soft)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-200"
              style={{ width: `${cleanPct}%` }}
            />
          </div>

          {!isClean ? (
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => advanceClean(34)}
                className="btn-boutique-primary w-full py-2.5 text-sm"
              >
                <Sparkles className="h-4 w-4" />
                <span>Brush Clean ({Math.round(cleanPct)}%)</span>
              </button>
              {showDetailText && (
                <p className="text-xs text-[var(--text-muted)]">
                  Swipe across the mat or tap to dust off this vintage find for a chance at a rarity upgrade!
                </p>
              )}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div>
                <span
                  className="inline-block rounded-md px-2.5 py-0.5 text-[11px] font-bold uppercase"
                  style={{
                    backgroundColor: rarityMeta.softBg,
                    color: rarityMeta.color,
                  }}
                >
                  {rarityMeta.label}
                  {reveal.variant !== 'standard' ? ` · ${reveal.variant}` : ''}
                </span>
                <h3 className="mt-1.5 font-display text-lg font-bold text-[var(--text-ink)]">
                  {reveal.revealedItem.name}
                </h3>
                <p className="mt-0.5 font-mono-num text-xs font-semibold text-[var(--accent)]">
                  +{reveal.diyXp} DIY XP · +{reveal.threadBonus} 🧵 Thread
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onComplete({
                      item: reveal.revealedItem,
                      variant: reveal.variant,
                      threadBonus: reveal.threadBonus,
                      diyXp: reveal.diyXp,
                      wearNow: false,
                    })
                  }
                  className="btn-boutique-secondary py-2.5 text-xs"
                >
                  <Check className="h-4 w-4" />
                  <span>Keep</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onComplete({
                      item: reveal.revealedItem,
                      variant: reveal.variant,
                      threadBonus: reveal.threadBonus,
                      diyXp: reveal.diyXp,
                      wearNow: true,
                    })
                  }
                  className="btn-boutique-primary py-2.5 text-xs"
                >
                  <Shirt className="h-4 w-4" />
                  <span>Wear Now</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
