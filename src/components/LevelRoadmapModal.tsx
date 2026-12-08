import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Coins,
  Gift,
  Lock,
  Shirt,
  Sparkles,
  Star,
  Ticket,
  X,
} from 'lucide-react';
import {
  LevelUnlockTarget,
  STYLE_RANKS,
  StyleRankDef,
  StyleRankInfo,
} from '../game/incentivesEngine';
import { getLevelStyleTier, pickLevelUpShowcaseItem } from '../game/makerSkillsEngine';
import { RARITY_META } from '../game/itemEngine';
import { CardVariant, CatalogItem } from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { ConfettiBurst } from './ConfettiBurst';
import { ItemIllustration } from './ItemIllustration';
import { FoilCard } from './FoilCard';
import { LevelGoalItemsShowcase } from './FoilSeriesPackVisual';
import { useDisplayPrefs } from '../context/DisplayPrefsContext';

interface LevelRoadmapModalProps {
  mode: 'roadmap' | 'celebration';
  rankInfo: StyleRankInfo;
  celebratedLevel?: StyleRankDef | null;
  highlightedLevel?: number | null;
  discoveredIds?: string[];
  onClose: () => void;
  onNavigateTarget: (target: LevelUnlockTarget) => void;
  onClaimLevelGift?: (payload: {
    item: CatalogItem;
    variant: CardVariant;
    rewardThread: number;
    rewardVouchers: number;
    wearNow: boolean;
  }) => void;
}

const XP_SOURCES = [
  { label: 'Unbox', xp: '+15 XP' },
  { label: 'Walk Runway', xp: '+28 XP' },
  { label: 'Mend / Craft', xp: '+25 XP' },
  { label: 'Style Brief', xp: '+50 XP' },
  { label: 'Flea / VIP', xp: '+20 XP' },
];

export const LevelRoadmapModal: React.FC<LevelRoadmapModalProps> = ({
  mode,
  rankInfo,
  celebratedLevel,
  highlightedLevel,
  discoveredIds = [],
  onClose,
  onNavigateTarget,
  onClaimLevelGift,
}) => {
  const { showDetailText } = useDisplayPrefs();
  const isCelebration = mode === 'celebration' && Boolean(celebratedLevel);
  const focusLevel = isCelebration ? celebratedLevel! : rankInfo.current;
  const focusTier = getLevelStyleTier(focusLevel.rank);

  const giftBundle = useMemo(() => {
    if (!isCelebration || !celebratedLevel) return null;
    return pickLevelUpShowcaseItem(celebratedLevel.rank, discoveredIds);
  }, [isCelebration, celebratedLevel, discoveredIds]);

  const [bundleUnwrapped, setBundleUnwrapped] = useState(false);
  const [giftClaimed, setGiftClaimed] = useState(false);

  // Clean Roadmap: show Levels 1..7 + next Prestige milestone if Lv.7+
  const visibleRoadmapLevels = useMemo(() => {
    const core = STYLE_RANKS.slice(0, 7);
    if (rankInfo.current.rank >= 7) {
      const nextPrestige = STYLE_RANKS.find((r) => r.rank === rankInfo.current.rank + 1);
      if (nextPrestige) return [...core, nextPrestige];
    }
    return core;
  }, [rankInfo.current.rank]);

  const handleUnwrapGift = () => {
    if (bundleUnwrapped) return;
    soundEngine.playReveal(giftBundle?.item.rarity ?? 'epic');
    setBundleUnwrapped(true);
  };

  const handleAcceptGift = (wearNow: boolean) => {
    if (!giftBundle || giftClaimed) return;
    soundEngine.playCoin();
    setGiftClaimed(true);
    onClaimLevelGift?.({
      item: giftBundle.item,
      variant: giftBundle.variant,
      rewardThread: giftBundle.rewardThread,
      rewardVouchers: giftBundle.rewardVouchers,
      wearNow,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="level-modal-title"
    >
      <div className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-2xl">
        <ConfettiBurst active={isCelebration} rarity="mythic" />

        {/* Editorial Spotlight Header with ← Back */}
        <div
          className="relative flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3 sm:px-5"
          style={{
            background: isCelebration
              ? 'linear-gradient(135deg, var(--accent-soft) 0%, var(--bg-panel) 100%)'
              : 'var(--bg-panel)',
          }}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="btn-boutique-secondary px-2.5 py-1.5 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>

            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
              style={{ backgroundColor: focusLevel.color }}
            >
              {isCelebration ? <Sparkles className="h-5 w-5" /> : <Award className="h-5 w-5" />}
            </span>

            <div>
              <span className="inline-block rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase text-[var(--accent)]">
                {isCelebration
                  ? `Level ${focusLevel.rank} · ${focusTier.badge}`
                  : `Level ${rankInfo.current.rank} · ${focusTier.badge}`}
              </span>
              <h2
                id="level-modal-title"
                className="font-display text-lg sm:text-xl font-bold text-[var(--text-ink)]"
              >
                {isCelebration ? focusLevel.title : 'Boutique Levels & Style Tiers'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto space-y-3.5 p-4 sm:p-5">
          {isCelebration && celebratedLevel && giftBundle ? (
            <>
              {/* Interactive Unwrap Level-Up Gift Bundle */}
              <div className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--bg-panel)] p-4 text-center">
                {!bundleUnwrapped ? (
                  <div className="space-y-3 py-2">
                    <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] shadow-inner animate-float-gentle">
                      <Gift className="h-10 w-10" />
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold text-[var(--text-ink)]">
                        Level {celebratedLevel.rank} Couture Gift Bundle
                      </h3>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        +{celebratedLevel.rewardCoins}c · +{giftBundle.rewardVouchers} Vouchers · +{giftBundle.rewardThread}🧵 + New Tier Showcase Piece!
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleUnwrapGift}
                      className="btn-boutique-primary px-6 py-2.5 text-sm"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Unwrap Reward Bundle</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-center gap-2 font-mono-num text-xs font-bold">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-amber-600 dark:text-amber-300">
                        <Coins className="h-3.5 w-3.5" />+{celebratedLevel.rewardCoins}c
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-[var(--accent)]">
                        <Ticket className="h-3.5 w-3.5" />+{giftBundle.rewardVouchers}V
                      </span>
                      <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[var(--success)]">
                        +{giftBundle.rewardThread} 🧵 Thread
                      </span>
                    </div>

                    <div className="mx-auto flex flex-col items-center">
                      <FoilCard
                        rarity={giftBundle.item.rarity}
                        shader={giftBundle.item.shader}
                        cardVariant={giftBundle.variant}
                        className="boutique-pedestal flex h-36 w-36 items-center justify-center rounded-2xl border border-[var(--border-hairline)] p-2"
                      >
                        <ItemIllustration item={giftBundle.item} size={118} priority />
                      </FoilCard>
                      <span
                        className="mt-2 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase"
                        style={{
                          backgroundColor: RARITY_META[giftBundle.item.rarity].softBg,
                          color: RARITY_META[giftBundle.item.rarity].color,
                        }}
                      >
                        {RARITY_META[giftBundle.item.rarity].label} · {focusTier.name}
                      </span>
                      <h4 className="mt-1 font-display text-base font-bold text-[var(--text-ink)]">
                        {giftBundle.item.name}
                      </h4>
                    </div>

                    {!giftClaimed ? (
                      <div className="mx-auto grid max-w-xs grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleAcceptGift(false)}
                          className="btn-boutique-secondary py-2 text-xs"
                        >
                          Keep in Closet
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAcceptGift(true)}
                          className="btn-boutique-primary py-2 text-xs"
                        >
                          <Shirt className="h-3.5 w-3.5" />
                          <span>Wear Now</span>
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs font-bold text-[var(--success)]">
                        Added to your Closet! ✓
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Newly Unlocked Features */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Unlocked at Level {celebratedLevel.rank}
                </p>
                {celebratedLevel.features.map((feat) => (
                  <div
                    key={feat.title}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-sm font-bold text-[var(--text-ink)]">
                        {feat.title}
                      </h3>
                      {showDetailText && (
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {feat.description}
                        </p>
                      )}
                    </div>
                    {feat.targetTab && feat.ctaLabel && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!giftClaimed && bundleUnwrapped) handleAcceptGift(false);
                          soundEngine.playPop();
                          onNavigateTarget(feat.targetTab!);
                          onClose();
                        }}
                        className="btn-boutique-ink px-3 py-1.5 text-xs"
                      >
                        <span>{feat.ctaLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!giftClaimed) handleAcceptGift(false);
                  soundEngine.playPop();
                  onClose();
                }}
                className="btn-boutique-primary w-full py-2.5 text-sm"
              >
                Continue Styling
              </button>
            </>
          ) : (
            <>
              {/* Current XP Progress */}
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-display text-base font-bold text-[var(--text-ink)]">
                      Lv.{rankInfo.current.rank} · {rankInfo.current.title}
                    </p>
                    <p className="text-xs text-[var(--accent)] font-semibold">
                      Active Drop Pool: {focusTier.name}
                    </p>
                  </div>
                  <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1 font-mono-num text-xs font-bold text-[var(--text-ink)]">
                    {rankInfo.next
                      ? `${rankInfo.xp} / ${rankInfo.next.minXp} XP`
                      : `${rankInfo.xp} XP`}
                  </span>
                </div>

                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(5, Math.round(rankInfo.progressRatio * 100))}%`,
                      backgroundColor: rankInfo.current.color,
                    }}
                  />
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {XP_SOURCES.map((src) => (
                    <span
                      key={src.label}
                      className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-ink)]"
                    >
                      {src.label} <span className="text-[var(--success)]">{src.xp}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Clean Levels 1-7 Roadmap */}
              <div className="space-y-2.5">
                {visibleRoadmapLevels.map((lvl) => {
                  const unlocked = rankInfo.current.rank >= lvl.rank;
                  const isCurrent = rankInfo.current.rank === lvl.rank;
                  const isHighlighted = highlightedLevel === lvl.rank;
                  const xpRemaining = Math.max(0, lvl.minXp - rankInfo.xp);
                  const tier = getLevelStyleTier(lvl.rank);

                  return (
                    <div
                      key={lvl.rank}
                      className={`rounded-2xl border p-3.5 transition-all ${
                        isHighlighted || isCurrent
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : unlocked
                            ? 'border-[var(--border-hairline)] bg-[var(--bg-card)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-panel)] opacity-80'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex h-7 w-7 items-center justify-center rounded-lg font-display text-xs font-bold text-white"
                            style={{ backgroundColor: lvl.color }}
                          >
                            {lvl.rank}
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="font-display text-sm font-bold text-[var(--text-ink)]">
                                {lvl.title}
                              </h3>
                              <span className="rounded bg-[var(--bg-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                                {tier.name}
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {lvl.unlockLabel}
                            </p>
                          </div>
                        </div>

                        {unlocked ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-[var(--success)]">
                            {isCurrent ? <Star className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                            <span>{isCurrent ? 'Current' : 'Unlocked'}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-soft)] px-2 py-0.5 font-mono-num text-[10px] font-bold text-[var(--text-muted)]">
                            <Lock className="h-3 w-3" />
                            <span>{xpRemaining} XP</span>
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5">
                        <LevelGoalItemsShowcase
                          targetLevel={Math.min(10, Math.max(0, lvl.rank))}
                          currentLevel={rankInfo.current.rank}
                          discoveredSet={new Set(discoveredIds)}
                          compact
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
