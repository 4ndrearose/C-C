import React, { useState } from 'react';
import { ArrowLeft, Check, Scissors, Shirt, Sparkles, X } from 'lucide-react';
import { getCatalogItem, RARITY_META } from '../game/itemEngine';
import { OwnedItem } from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { ItemIllustration } from './ItemIllustration';
import { useDisplayPrefs } from '../context/DisplayPrefsContext';

interface QuickStitchMendModalProps {
  owned: OwnedItem;
  onComplete: (result: {
    instanceId: string;
    sewingXp: number;
    threadBonus: number;
    wearNow: boolean;
  }) => void;
  onClose: () => void;
}

export const QuickStitchMendModal: React.FC<QuickStitchMendModalProps> = ({
  owned,
  onComplete,
  onClose,
}) => {
  const { showDetailText } = useDisplayPrefs();
  const [stitchesDone, setStitchesDone] = useState(0); // 0..3
  const cat = getCatalogItem(owned.catalogId);
  const rarityMeta = RARITY_META[cat.rarity];
  const isRestored = stitchesDone >= 3;

  const handleTapStitch = () => {
    if (isRestored) return;
    const next = stitchesDone + 1;
    setStitchesDone(next);
    if (next >= 3) {
      soundEngine.playForge();
    } else {
      soundEngine.playPop();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Quick-Stitch Mending Mat"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-2xl">
        {/* Header */}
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
            {isRestored ? 'Restored & Handmade!' : 'Quick-Stitch Mat'}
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
          {/* Quilted Linen Sewing Mat */}
          <div
            onClick={handleTapStitch}
            className="relative mx-auto flex h-56 w-56 cursor-pointer select-none items-center justify-center overflow-hidden rounded-3xl border border-[var(--border-hairline)]"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, #FFF9F5 0%, #F4E9DF 70%, #E7D5C7 100%)',
            }}
          >
            <ItemIllustration
              item={cat}
              size={158}
              owned={isRestored ? { ...owned, needsMending: false, isHandcrafted: true } : owned}
              priority
            />

            {/* Interactive Rose Seam Overlay */}
            {!isRestored && (
              <svg
                viewBox="0 0 200 200"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <path
                  d="M44 138 Q100 112 156 138"
                  fill="none"
                  stroke="#C85A82"
                  strokeWidth="3.5"
                  strokeDasharray="8 6"
                  strokeLinecap="round"
                />
                {[0, 1, 2].map((idx) => {
                  const cx = 62 + idx * 38;
                  const cy = idx === 1 ? 124 : 132;
                  const done = idx < stitchesDone;
                  return (
                    <g key={idx}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={done ? 9 : 11}
                        fill={done ? '#2E7D5E' : '#FFFDFB'}
                        stroke={done ? '#1F523B' : '#C85A82'}
                        strokeWidth="2.5"
                      />
                      {done && (
                        <path
                          d={`M${cx - 4} ${cy} l3 3 5 -6`}
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                    </g>
                  );
                })}
              </svg>
            )}

            {isRestored && (
              <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm">
                <Sparkles className="h-3 w-3" />
                <span>Handmade +20%</span>
              </span>
            )}
          </div>

          {/* 3-Stitch Progress Pips */}
          <div className="mx-auto mt-4 flex w-48 items-center justify-center gap-2">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className={`h-2.5 flex-1 rounded-full transition-colors ${
                  idx < stitchesDone ? 'bg-[var(--accent)]' : 'bg-[var(--bg-soft)]'
                }`}
              />
            ))}
          </div>

          {!isRestored ? (
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={handleTapStitch}
                className="btn-boutique-primary w-full py-2.5 text-sm"
              >
                <Scissors className="h-4 w-4" />
                <span>Stitch Seam ({stitchesDone}/3)</span>
              </button>
              {showDetailText && (
                <p className="text-xs text-[var(--text-muted)]">
                  Tap 3 times to restore this Fixer-Upper into a Handmade Original (+25 Sewing XP &amp; +20% Runway Value).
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
                  {rarityMeta.label} · Handmade
                </span>
                <h3 className="mt-1.5 font-display text-lg font-bold text-[var(--text-ink)]">
                  {cat.name}
                </h3>
                <p className="mt-0.5 font-mono-num text-xs font-semibold text-[var(--accent)]">
                  +25 Sewing XP · +2 🧵 Thread
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onComplete({
                      instanceId: owned.instanceId,
                      sewingXp: 25,
                      threadBonus: 2,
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
                      instanceId: owned.instanceId,
                      sewingXp: 25,
                      threadBonus: 2,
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
