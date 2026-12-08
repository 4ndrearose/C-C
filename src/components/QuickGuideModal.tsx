import React from 'react';
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  Gift,
  HelpCircle,
  Paintbrush,
  Scissors,
  Shirt,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/soundEngine';
import { useDisplayPrefs } from '../context/DisplayPrefsContext';

interface QuickGuideModalProps {
  onClose: () => void;
  onJumpToMissions: () => void;
  onJumpToCurate: () => void;
  onJumpToCollection: () => void;
  onJumpToWigs: () => void;
}

const COLOR_TIERS = [
  { name: 'Common', rating: '1/5', color: '#64748B', meaning: 'Basics' },
  { name: 'Uncommon', rating: '2/5', color: '#10B981', meaning: 'Boutique' },
  { name: 'Rare', rating: '3/5', color: '#2563EB', meaning: 'Vintage' },
  { name: 'Epic', rating: '4/5', color: '#9333EA', meaning: 'Runway' },
  { name: 'Mythic', rating: '5/5', color: '#D97706', meaning: 'Celestial' },
];

export const QuickGuideModal: React.FC<QuickGuideModalProps> = ({
  onClose,
  onJumpToMissions,
  onJumpToCurate,
  onJumpToCollection,
  onJumpToWigs,
}) => {
  const { showDetailText } = useDisplayPrefs();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-guide-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="flex h-8 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-bold text-[var(--text-ink)] hover:border-[var(--accent)] shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <HelpCircle className="h-4 w-4" />
            </span>
            <h2
              id="quick-guide-title"
              className="font-display text-lg font-black text-[var(--text-ink)]"
            >
              Studio Guide
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            aria-label="Close guide"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-soft)] text-[var(--text-muted)] hover:text-[var(--text-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4-Step Pure Creative Loop */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-5">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#D97706] font-mono-num text-xs font-black text-white">
                1
              </span>
              <Shirt className="h-4 w-4 text-[#D97706]" />
              <h3 className="font-display text-sm font-black text-[var(--text-ink)]">
                Dress &amp; Beauty Salon
              </h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
              {showDetailText
                ? 'Mix outfits, wigs, heterochromia eyes, blush, and scenic backdrops freely. Save favorite looks to your Lookbook anytime.'
                : 'Style clothes, hair, makeup, and backdrops freely.'}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#7C3AED] font-mono-num text-xs font-black text-white">
                2
              </span>
              <Archive className="h-4 w-4 text-[#7C3AED]" />
              <h3 className="font-display text-sm font-black text-[var(--text-ink)]">
                Curate Collections
              </h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
              {showDetailText
                ? 'Build up to 8 themed displays with custom plaques, palette ribbons, aesthetic coherence scores, and your dressed avatar as the Muse.'
                : 'Arrange themed showcases and attach a Muse look.'}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#059669] font-mono-num text-xs font-black text-white">
                3
              </span>
              <Gift className="h-4 w-4 text-[#059669]" />
              <h3 className="font-display text-sm font-black text-[var(--text-ink)]">
                Complete Missions
              </h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
              {showDetailText
                ? 'Fulfill Styling Briefs, Curation Challenges, and Milestone Quests to unbox foil Collectible Packs packed with new pieces.'
                : 'Finish styling & curation briefs to unbox new collectibles.'}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#2563EB] font-mono-num text-xs font-black text-white">
                4
              </span>
              <Paintbrush className="h-4 w-4 text-[#2563EB]" />
              <h3 className="font-display text-sm font-black text-[var(--text-ink)]">
                Design &amp; Restyle
              </h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
              {showDetailText
                ? 'Re-dye any owned garment with custom swatches, fabric stamps, and lace trims — or sketch bespoke pieces in the Atelier.'
                : 'Custom-dye owned clothes or design new garments.'}
            </p>
          </div>
        </div>

        {/* 5-Tier Rarity Scale */}
        <div className="mt-3.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3">
          <div className="mb-2 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
            <h3 className="font-display text-xs font-black uppercase tracking-wider text-[var(--text-ink)]">
              Rarity Scale
            </h3>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {COLOR_TIERS.map((tier) => (
              <div
                key={tier.name}
                className="flex flex-col items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2 text-center"
              >
                <span
                  className="rounded-md px-1.5 py-0.5 font-display text-[10px] font-black text-white"
                  style={{ backgroundColor: tier.color }}
                >
                  {tier.name}
                </span>
                <span className="mt-1 font-mono-num text-[10px] font-black text-[var(--text-ink)]">
                  {tier.rating}
                </span>
                <span className="mt-0.5 text-[9px] font-semibold text-[var(--text-muted)]">
                  {tier.meaning}
                </span>
              </div>
            ))}
          </div>
        </div>
        </div>

        {/* Quick-Jump Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-panel)] px-4 py-2.5 sm:px-5">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onJumpToMissions();
                onClose();
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-2 text-xs font-extrabold text-[var(--text-ink)] hover:border-[var(--accent)]"
            >
              <Gift className="h-3.5 w-3.5 text-[#059669]" />
              <span>Missions</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onJumpToCurate();
                onClose();
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-2 text-xs font-extrabold text-[var(--text-ink)] hover:border-[var(--accent)]"
            >
              <Archive className="h-3.5 w-3.5 text-[#D97706]" />
              <span>Curate</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onJumpToCollection();
                onClose();
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-2 text-xs font-extrabold text-[var(--text-ink)] hover:border-[var(--accent)]"
            >
              <Table2 className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>Catalog</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onJumpToWigs();
                onClose();
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-2 text-xs font-extrabold text-[var(--text-ink)] hover:border-[var(--accent)]"
            >
              <Scissors className="h-3.5 w-3.5 text-[#7C3AED]" />
              <span>Salon</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              onClose();
            }}
            className="flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-extrabold text-[var(--accent-contrast)] shadow-xs"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Start Styling</span>
          </button>
        </div>
      </div>
    </div>
  );
};
