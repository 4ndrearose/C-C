import React, { useMemo, useState } from 'react';
import { ArrowRight, Gift, HelpCircle, X } from 'lucide-react';
import { soundEngine } from '../game/soundEngine';

export interface GuideQuestReward {
  coins: number;
  xp: number;
  vouchers?: number;
}

export interface GuideQuestDefinition {
  id: string;
  title: string;
  shortLabel: string;
  summary: string;
  howToTitle: string;
  howToSteps: string[];
  reward: GuideQuestReward;
  ctaLabel: string;
  actionKey:
    | 'shop'
    | 'closet'
    | 'cabinet'
    | 'market'
    | 'salon'
    | 'stage';
}

export const GUIDE_QUESTS: GuideQuestDefinition[] = [
  {
    id: 'unbox_first',
    title: 'Unbox Your First Mystery Crate',
    shortLabel: 'Unbox a Crate',
    summary: 'Open a Mystery Box or Free Booster Pack to discover new fashion pieces, pets, and trinkets.',
    howToTitle: 'How to unbox items',
    howToSteps: [
      'Open the Shop tab.',
      'Tap your Free Booster Pack or pick any sealed "?" slot on the 6-box Blind Box Tray.',
      'Swipe or tap to rip open the foil pouch and reveal your new piece!',
    ],
    reward: { coins: 30, xp: 12 },
    ctaLabel: 'Go to Shop',
    actionKey: 'shop',
  },
  {
    id: 'style_avatar',
    title: 'Style a Complete Outfit',
    shortLabel: 'Wear 3+ Pieces',
    summary: 'Dress your avatar in at least 3 wardrobe items to raise your Style Power.',
    howToTitle: 'How to dress your avatar',
    howToSteps: [
      'Open the Closet tab and browse All Clothes or filter by category.',
      'Tap any item card to equip it directly onto your live avatar.',
      'Equip at least 3 pieces together to build a higher Style Power bonus!',
    ],
    reward: { coins: 25, xp: 12 },
    ctaLabel: 'Open Closet',
    actionKey: 'closet',
  },
  {
    id: 'curio_display',
    title: 'Display a Keepsake in Curio Cabinet',
    shortLabel: 'Curio Cabinet',
    summary: 'Place any collectible trinket, cute pet, or favorite piece on your glass cabinet shelves for passive Luck & Coin boosts.',
    howToTitle: 'How to decorate your Curio Cabinet',
    howToSteps: [
      'Open the Curio Cabinet from Home or the Settings menu.',
      'Tap any empty velvet pedestal slot (or tap Auto-Curate Best).',
      'Displayed curios grant permanent +Rare Luck % and +Coin % bonuses!',
    ],
    reward: { coins: 40, xp: 15, vouchers: 1 },
    ctaLabel: 'Open Cabinet',
    actionKey: 'cabinet',
  },
  {
    id: 'salon_makeover',
    title: 'Collect a Hair or Beauty Item',
    shortLabel: 'Beauty Salon',
    summary: 'Unlock a new hairstyle, makeup palette, lipstick, or color vial for permanent Style Power.',
    howToTitle: 'How to upgrade hair & makeup',
    howToSteps: [
      'Open Closet → Salon (or pull hair & beauty drops from mystery crates!).',
      'Unlock a new hairstyle or makeup item with coins.',
      'Collected beauty items grant permanent Style Power bonuses to every outfit!',
    ],
    reward: { coins: 45, xp: 15 },
    ctaLabel: 'Beauty Salon',
    actionKey: 'salon',
  },
  {
    id: 'appraise_market',
    title: 'Appraise or Sell at the Market',
    shortLabel: 'Market Appraisal',
    summary: 'Appraise vintage finds for hidden value bonuses or pitch spares to VIP buyers.',
    howToTitle: 'How to appraise & profit in Market',
    howToSteps: [
      'Open the Market tab.',
      'Appraise an item to reveal its hidden condition & boost resale value.',
      'Or pitch duplicate items to VIP buyers and negotiate for bonus coins!',
    ],
    reward: { coins: 50, xp: 18 },
    ctaLabel: 'Open Market',
    actionKey: 'market',
  },
  {
    id: 'stage_decor',
    title: 'Upgrade Your Boutique Stage',
    shortLabel: 'Stage & Decor',
    summary: 'Unlock a scenic backdrop or Boutique Decor upgrade for permanent luck & coin boosts.',
    howToTitle: 'How to upgrade your boutique',
    howToSteps: [
      'Open Stage settings on your avatar to unlock scenic studio backdrops.',
      'Or open Craft → Decor to buy lighting, mirrors, and luck upgrades.',
      'Boutique upgrades permanently raise your coin payouts and rare drop rates!',
    ],
    reward: { coins: 60, xp: 20 },
    ctaLabel: 'Upgrade Stage',
    actionKey: 'stage',
  },
];

export interface GuideQuestProgressInput {
  boxesOpened: number;
  equippedCount: number;
  cabinetDisplayedCount: number;
  runwayShows: number;
  ownedWigCount: number;
  ownedSalonCount: number;
  marketActions: number;
  stageUpgrades: number;
}

export function isGuideQuestCompleted(
  id: string,
  progress: GuideQuestProgressInput
): boolean {
  switch (id) {
    case 'unbox_first':
      return progress.boxesOpened >= 1;
    case 'style_avatar':
      return progress.equippedCount >= 3;
    case 'curio_display':
      return progress.cabinetDisplayedCount >= 1;
    case 'salon_makeover':
      return progress.ownedWigCount >= 2 || progress.ownedSalonCount >= 1;
    case 'appraise_market':
      return progress.marketActions >= 1;
    case 'stage_decor':
      return progress.stageUpgrades >= 1;
    default:
      return false;
  }
}

interface GuidedIncentivesBarProps {
  progress: GuideQuestProgressInput;
  claimedIds: string[];
  onClaimQuest: (quest: GuideQuestDefinition) => void;
  onAction: (actionKey: GuideQuestDefinition['actionKey']) => void;
  onViewAllActions?: () => void;
}

export const GuidedIncentivesBar: React.FC<GuidedIncentivesBarProps> = ({
  progress,
  claimedIds,
  onClaimQuest,
  onAction,
  onViewAllActions,
}) => {
  const [dismissed, setDismissed] = useState(false);
  const [showTip, setShowTip] = useState(false);

  const claimedSet = useMemo(() => new Set(claimedIds), [claimedIds]);

  const evaluated = useMemo(() => {
    return GUIDE_QUESTS.map((quest) => ({
      quest,
      completed: isGuideQuestCompleted(quest.id, progress),
      claimed: claimedSet.has(quest.id),
    }));
  }, [progress, claimedSet]);

  const claimedCount = evaluated.filter((e) => e.claimed).length;
  const readyToClaim = evaluated.filter((e) => e.completed && !e.claimed);
  const featured = readyToClaim[0] ?? evaluated.find((e) => !e.claimed) ?? null;

  if (!featured) return null;
  if (dismissed && readyToClaim.length === 0) return null;

  const isClaimable = featured.completed && !featured.claimed;

  return (
    <div className="cartoon-card-sm mb-2.5 px-2.5 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            if (isClaimable) {
              soundEngine.playCoin();
              onClaimQuest(featured.quest);
              setShowTip(false);
            } else {
              soundEngine.playClick();
              onAction(featured.quest.actionKey);
            }
          }}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className="shrink-0 font-mono-num text-[10px] font-bold text-[var(--accent)]">
            {Math.min(claimedCount + 1, GUIDE_QUESTS.length)}/{GUIDE_QUESTS.length}
          </span>
          <span className="text-xs font-bold text-[var(--text-ink)]">
            {featured.quest.shortLabel}
          </span>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {isClaimable ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playCoin();
                onClaimQuest(featured.quest);
                setShowTip(false);
              }}
              className="play-btn-pop animate-free-wiggle flex items-center gap-1 rounded-xl bg-gradient-to-b from-[#1EA956] to-[#15803D] px-2.5 py-1 text-[11px] font-extrabold text-white whitespace-nowrap"
            >
              <Gift className="h-3 w-3" />
              <span>+{featured.quest.reward.coins}c</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onAction(featured.quest.actionKey);
              }}
              className="play-btn-pop flex items-center gap-0.5 rounded-xl bg-[var(--accent)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--accent-contrast)] whitespace-nowrap"
            >
              <span>Go</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}

          {onViewAllActions && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onViewAllActions();
              }}
              className="play-chip hidden sm:inline-flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] px-2 py-1 text-[10px] font-bold text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-ink)] whitespace-nowrap"
            >
              All Goals
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowTip((v) => !v);
            }}
            aria-label="Step details"
            title="How to complete"
            className={`play-icon-btn flex h-6 w-6 items-center justify-center rounded-md ${
              showTip
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-soft)]'
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>

          {!isClaimable && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setDismissed(true);
              }}
              aria-label="Hide guide"
              title="Hide"
              className="play-icon-btn flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {showTip && (
        <div className="mt-2 border-t border-[var(--border-hairline)] pt-2 text-[11px] text-[var(--text-muted)]">
          <p className="font-semibold text-[var(--text-ink)]">{featured.quest.summary}</p>
          <ol className="mt-1 space-y-0.5 pl-4 list-decimal">
            {featured.quest.howToSteps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
};
