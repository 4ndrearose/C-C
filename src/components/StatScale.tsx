import React from 'react';
import { Rarity } from '../game/types';

export interface VisualTier {
  level: 1 | 2 | 3 | 4 | 5;
  label: string;
  color: string;
  bgSoft: string;
}

export const TIER_COLORS: Record<1 | 2 | 3 | 4 | 5, { color: string; bgSoft: string }> = {
  1: { color: '#8C97A4', bgSoft: '#F1F5F9' },
  2: { color: '#22C55E', bgSoft: '#ECFDF5' },
  3: { color: '#3B82F6', bgSoft: '#EFF6FF' },
  4: { color: '#A855F7', bgSoft: '#FAF5FF' },
  5: { color: '#F59E0B', bgSoft: '#FFFBEB' },
};

const RARITY_LADDER: { id: Rarity; short: string; color: string }[] = [
  { id: 'common', short: 'Common', color: '#8C97A4' },
  { id: 'uncommon', short: 'Uncommon', color: '#34D399' },
  { id: 'rare', short: 'Rare', color: '#38BDF8' },
  { id: 'epic', short: 'Epic', color: '#C084FC' },
  { id: 'mythic', short: 'Mythic', color: '#FBBF24' },
];

/** Map single-item Style Power (roughly 12..200) onto a clear 5-step color scale */
export function getItemStyleTier(stylePower: number): VisualTier {
  if (stylePower >= 120) return { level: 5, label: 'Iconic', ...TIER_COLORS[5] };
  if (stylePower >= 70) return { level: 4, label: 'Runway', ...TIER_COLORS[4] };
  if (stylePower >= 40) return { level: 3, label: 'Stylish', ...TIER_COLORS[3] };
  if (stylePower >= 22) return { level: 2, label: 'Cozy', ...TIER_COLORS[2] };
  return { level: 1, label: 'Basic', ...TIER_COLORS[1] };
}

/** Map full Avatar Outfit Style Power (roughly 0..400+) onto a clear 5-step color scale */
export function getOutfitStyleTier(totalStylePower: number): VisualTier {
  if (totalStylePower >= 300) return { level: 5, label: 'Runway Icon', ...TIER_COLORS[5] };
  if (totalStylePower >= 190) return { level: 4, label: 'Trendsetter', ...TIER_COLORS[4] };
  if (totalStylePower >= 105) return { level: 3, label: 'Boutique Fit', ...TIER_COLORS[3] };
  if (totalStylePower >= 45) return { level: 2, label: 'Thrift Chic', ...TIER_COLORS[2] };
  return { level: 1, label: 'Starter Fit', ...TIER_COLORS[1] };
}

/**
 * Compact 5-segment color-coded Style Bar (Slate -> Mint -> Cobalt -> Violet -> Gold)
 * Replaces opaque raw "+42 SP" numbers with an instant visual strength gauge!
 */
export const StylePowerPips: React.FC<{
  stylePower: number;
  isTotalOutfit?: boolean;
  showText?: boolean;
  compact?: boolean;
}> = ({ stylePower, isTotalOutfit = false, showText = true, compact = false }) => {
  const tier = isTotalOutfit
    ? getOutfitStyleTier(stylePower)
    : getItemStyleTier(stylePower);

  return (
    <div
      className="inline-flex items-center gap-1.5"
      title={`Style Power ${stylePower} (${tier.label} — ${tier.level}/5)`}
    >
      <div className="flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((seg) => {
          const filled = seg <= tier.level;
          return (
            <span
              key={seg}
              className={`rounded-[2px] border border-[var(--border-strong)] ${
                compact ? 'h-2 w-2.5' : 'h-2.5 w-3.5'
              }`}
              style={{
                backgroundColor: filled ? tier.color : 'var(--bg-soft)',
              }}
            />
          );
        })}
      </div>
      {showText && (
        <span
          className="text-[10px] font-extrabold leading-none whitespace-nowrap"
          style={{ color: tier.level === 1 ? 'var(--text-muted)' : tier.color }}
        >
          {tier.label}
        </span>
      )}
    </div>
  );
};

/**
 * 5-step Rarity Ladder Strip showing clearly where an item sits from Common to Mythic
 */
export const RarityScaleStrip: React.FC<{ rarity: Rarity; dark?: boolean }> = ({
  rarity,
  dark = false,
}) => {
  const activeIdx = RARITY_LADDER.findIndex((r) => r.id === rarity);

  return (
    <div className="w-full" aria-label={`Rarity tier: ${rarity} (${activeIdx + 1} of 5)`}>
      <div className="grid grid-cols-5 gap-1">
        {RARITY_LADDER.map((step, idx) => {
          const isCurrent = idx === activeIdx;
          const isPassed = idx <= activeIdx;
          return (
            <div key={step.id} className="flex flex-col items-center gap-0.5">
              <div
                className={`h-2.5 w-full rounded-sm border transition-all ${
                  dark ? 'border-[#1E1A1D]' : 'border-[var(--border-strong)]'
                } ${
                  isCurrent ? 'scale-y-125 ring-2 ring-[var(--text-ink)]' : ''
                }`}
                style={{
                  backgroundColor: isPassed ? step.color : dark ? '#2A324B' : 'var(--bg-soft)',
                  opacity: isPassed ? 1 : 0.45,
                }}
              />
              <span
                className={`text-[9px] font-extrabold uppercase tracking-tight ${
                  isCurrent
                    ? dark
                      ? 'text-[#FAF8F5]'
                      : 'text-[var(--text-ink)]'
                    : dark
                      ? 'text-[#CBD5E1]'
                      : 'text-[var(--text-muted)]'
                }`}
              >
                {step.short}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Clear horizontal visual meter with plain-English label, explanation, and color-coded fill bar.
 */
export const StatMeterRow: React.FC<{
  label: string;
  hint?: string;
  valueText: string;
  ratio: number; // 0..1
  color: string;
  dark?: boolean;
}> = ({ label, hint, valueText, ratio, color, dark = false }) => {
  const pct = Math.max(6, Math.min(100, Math.round(ratio * 100)));

  return (
    <div className="space-y-1 text-left">
      <div className="flex items-baseline justify-between gap-2 text-[11px]">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className={`font-extrabold ${dark ? 'text-[#FAF8F5]' : 'text-[var(--text-ink)]'}`}>
            {label}
          </span>
          {hint && (
            <span className={`truncate text-[10px] font-semibold ${dark ? 'text-[#CBD5E1]' : 'text-[var(--text-muted)]'}`}>
              {hint}
            </span>
          )}
        </div>
        <span
          className="font-mono-num shrink-0 font-black"
          style={{ color: dark ? color : 'var(--text-ink)' }}
        >
          {valueText}
        </span>
      </div>

      <div
        className={`h-2.5 w-full overflow-hidden rounded-full border ${
          dark ? 'border-[#1E1A1D] bg-[#0F131F]' : 'border-[var(--border-strong)] bg-[var(--bg-soft)]'
        }`}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
};
