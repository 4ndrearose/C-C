import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CalendarCheck,
  Check,
  CheckCircle2,
  Coins,
  Gem,
  Gift,
  Hammer,
  Lock,
  PackageOpen,
  Palette,
  Scissors,
  Shirt,
  Sparkles,
  Star,
  Target,
  Ticket,
  Trophy,
} from 'lucide-react';
import {
  ClientOrder,
  ClientOrderRequirement,
  PITY_STAMPS_MAX,
  STYLE_RANKS,
  StyleRankInfo,
} from '../game/incentivesEngine';
import {
  ACHIEVEMENT_TROPHIES,
  CODEX_FASHION_SETS,
  DAILY_STAMP_REWARDS,
} from '../game/fashionSystems';
import {
  getLevelStyleTier,
  getMakerSkillLevel,
  MAKER_SKILLS,
  pickLevelUpShowcaseItem,
} from '../game/makerSkillsEngine';
import { getCatalogItem, RARITY_META } from '../game/itemEngine';
import { CollectionId, MakerSkillsState } from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { FoilCard } from './FoilCard';
import {
  GUIDE_QUESTS,
  GuideQuestDefinition,
  GuideQuestProgressInput,
} from './GuidedIncentivesBar';
import { ItemIllustration } from './ItemIllustration';
import { DailySpinWheel, DailyWheelSlice } from './DailySpinWheel';

type ActionsFilter = 'all' | 'missions' | 'sets' | 'daily';

interface ActionsHubViewProps {
  rankInfo: StyleRankInfo;
  discoveredIds: string[];
  guideProgress: GuideQuestProgressInput;
  claimedGuideQuestIds: string[];
  freeBinReady: boolean;
  freeBinWaitText: string;
  pityStamps: number;
  dailyCheckInDay: number;
  lastCheckInDate: string;
  lastDailySpinDate: string;
  activeClientOrder: ClientOrder;
  clientOrderRequirements: ClientOrderRequirement[];
  clientOrderAllMet: boolean;
  clientStreak: number;
  claimedCodexSetIds: string[];
  activeCodexAuraId: string | null;
  claimedAchievementIds: string[];
  makerSkills: MakerSkillsState;
  achievementStats: {
    discoveredCount: number;
    boxesOpened: number;
    fleaAndVipDeals: number;
    duelsWon: number;
    cabinetDisplayedCount: number;
    coversSaved: number;
  };
  onClaimGuideQuest: (quest: GuideQuestDefinition) => void;
  onGuideAction: (actionKey: GuideQuestDefinition['actionKey']) => void;
  onDigFreeBin: () => void;
  onClaimDailyStamp: (dayIndex: number) => void;
  onClaimDailySpin: (slice: DailyWheelSlice) => void;
  onDeliverClientOrder: () => void;
  onClaimCodexSet: (setId: string) => void;
  onEquipCodexAura: (setId: string | null) => void;
  onClaimAchievement: (achievementId: string) => void;
  onOpenLevelRoadmap: (highlightLevel?: number) => void;
  onNavigateTab: (tab: 'thrift' | 'wardrobe' | 'runway' | 'pawn' | 'workshop' | 'collections') => void;
  onJumpToSetHunt: (collectionId: CollectionId) => void;
}

const LEVEL_UNLOCK_ART: Record<number, { imageSrc: string; label: string }> = {
  2: {
    imageSrc: '/src/assets/images/flea_market_stall_1796428026529.jpg',
    label: 'Weekend Stalls & Dye Tool',
  },
  3: {
    imageSrc: '/src/assets/images/atelier_sewing_banner_1796531329015.jpg',
    label: 'Craft Atelier & VIP Pawn',
  },
  4: {
    imageSrc: '/src/assets/images/trunk_velvet_1796531331348.jpg',
    label: 'Estate Trunks & Designer',
  },
  5: {
    imageSrc: '/src/assets/images/storage_auction_locker_1796426405425.jpg',
    label: 'Storage Auctions & Offers',
  },
  6: {
    imageSrc: '/src/assets/images/col_banner_grand_couture.jpg',
    label: 'Grand Couture Series 03',
  },
  7: {
    imageSrc: '/src/assets/images/frost_velvet_banner_1796528170611.jpg',
    label: 'Mythic Celestial Atelier',
  },
};

const QUEST_VISUALS: Record<
  string,
  { imageSrc: string; targetCount: number; getCurrent: (p: GuideQuestProgressInput) => number }
> = {
  unbox_first: {
    imageSrc: '/src/assets/images/unbox_sealed_crate_1796426402195.jpg',
    targetCount: 1,
    getCurrent: (p) => Math.min(1, p.boxesOpened),
  },
  style_avatar: {
    imageSrc: '/src/assets/images/boutique_studio_stage_1796429000684.jpg',
    targetCount: 3,
    getCurrent: (p) => Math.min(3, p.equippedCount),
  },
  curio_display: {
    imageSrc: '/src/assets/images/curio_cabinet_showcase_1796584158273.jpg',
    targetCount: 1,
    getCurrent: (p) => Math.min(1, p.cabinetDisplayedCount),
  },
  salon_makeover: {
    imageSrc: '/src/assets/images/wig_salon_banner_1796428025238.jpg',
    targetCount: 1,
    getCurrent: (p) => (p.ownedWigCount >= 2 || p.ownedSalonCount >= 1 ? 1 : 0),
  },
  appraise_market: {
    imageSrc: '/src/assets/images/pawn_vip_counter_1796428026862.jpg',
    targetCount: 1,
    getCurrent: (p) => Math.min(1, p.marketActions),
  },
  stage_decor: {
    imageSrc: '/src/assets/images/avatar_bg_parisian_loft_1796430320325.jpg',
    targetCount: 1,
    getCurrent: (p) => Math.min(1, p.stageUpgrades),
  },
};

export const ActionsHubView: React.FC<ActionsHubViewProps> = ({
  rankInfo,
  discoveredIds,
  guideProgress,
  claimedGuideQuestIds,
  freeBinReady,
  freeBinWaitText,
  pityStamps,
  dailyCheckInDay,
  lastCheckInDate,
  lastDailySpinDate,
  activeClientOrder,
  clientOrderRequirements,
  clientOrderAllMet,
  clientStreak,
  claimedCodexSetIds,
  activeCodexAuraId,
  claimedAchievementIds,
  makerSkills,
  achievementStats,
  onClaimGuideQuest,
  onGuideAction,
  onDigFreeBin,
  onClaimDailyStamp,
  onClaimDailySpin,
  onDeliverClientOrder,
  onClaimCodexSet,
  onEquipCodexAura,
  onClaimAchievement,
  onOpenLevelRoadmap,
  onNavigateTab,
  onJumpToSetHunt,
}) => {
  const [filter, setFilter] = useState<ActionsFilter>('all');
  const [showCompletedMissions, setShowCompletedMissions] = useState(false);

  const currentLevel = rankInfo.current.rank;
  const nextRank = rankInfo.next;
  const targetLevel = nextRank ? nextRank.rank : currentLevel;
  const targetTier = getLevelStyleTier(targetLevel);
  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);
  const claimedQuestSet = useMemo(() => new Set(claimedGuideQuestIds), [claimedGuideQuestIds]);
  const claimedSetIds = useMemo(() => new Set(claimedCodexSetIds), [claimedCodexSetIds]);
  const claimedAchSet = useMemo(() => new Set(claimedAchievementIds), [claimedAchievementIds]);

  // Deterministic visual showcase item preview for the next Level Unlock
  const nextShowcasePreview = useMemo(() => {
    return pickLevelUpShowcaseItem(targetLevel, discoveredIds);
    // Only refresh when targetLevel changes so the preview stays steady
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetLevel]);

  const nextUnlockArt =
    LEVEL_UNLOCK_ART[targetLevel] ?? {
      imageSrc: '/src/assets/images/chase_display_banner_1796426404866.jpg',
      label: targetTier.name,
    };

  // Evaluate Guided Missions
  const evaluatedMissions = useMemo(() => {
    return GUIDE_QUESTS.map((quest) => {
      const meta = QUEST_VISUALS[quest.id];
      const current = meta ? meta.getCurrent(guideProgress) : 0;
      const target = meta ? meta.targetCount : 1;
      const completed = current >= target;
      const claimed = claimedQuestSet.has(quest.id);
      return {
        quest,
        current,
        target,
        completed,
        claimed,
        imageSrc: meta?.imageSrc ?? '/src/assets/images/boutique_counter_tray_1796428024916.jpg',
      };
    }).sort((a, b) => {
      const score = (m: { completed: boolean; claimed: boolean }) =>
        m.completed && !m.claimed ? 0 : !m.claimed ? 1 : 2;
      return score(a) - score(b);
    });
  }, [guideProgress, claimedQuestSet]);

  const claimedMissionCount = evaluatedMissions.filter((m) => m.claimed).length;
  const claimableMissionCount = evaluatedMissions.filter((m) => m.completed && !m.claimed).length;

  // Daily Check-in & Daily Spin evaluation
  const todayStr = new Date().toISOString().slice(0, 10);
  const alreadyCheckedInToday = lastCheckInDate === todayStr;
  const nextDailyIndex = dailyCheckInDay % 7;
  const canClaimDaily = !alreadyCheckedInToday;
  const canSpinToday = lastDailySpinDate !== todayStr;

  // Codex Fashion Set visual progress (sorted closest to completion first)
  const codexSetProgress = useMemo(() => {
    return CODEX_FASHION_SETS.map((set) => {
      const ownedPieces = set.targetCatalogIds.filter((cid) => discoveredSet.has(cid)).length;
      const totalPieces = set.targetCatalogIds.length;
      const completed = ownedPieces >= totalPieces;
      const claimed = claimedSetIds.has(set.id);
      return { set, ownedPieces, totalPieces, completed, claimed };
    }).sort((a, b) => {
      if (a.completed && !a.claimed && !(b.completed && !b.claimed)) return -1;
      if (b.completed && !b.claimed && !(a.completed && !a.claimed)) return 1;
      if (a.claimed !== b.claimed) return a.claimed ? 1 : -1;
      return b.ownedPieces / b.totalPieces - a.ownedPieces / a.totalPieces;
    });
  }, [discoveredSet, claimedSetIds]);

  // Achievements evaluation
  const evaluatedAchievements = useMemo(() => {
    return ACHIEVEMENT_TROPHIES.map((ach) => {
      const current = Math.min(ach.target, ach.getProgress(achievementStats));
      const completed = current >= ach.target;
      const claimed = claimedAchSet.has(ach.id);
      return { ach, current, completed, claimed };
    }).sort((a, b) => {
      const score = (x: { completed: boolean; claimed: boolean }) =>
        x.completed && !x.claimed ? 0 : !x.claimed ? 1 : 2;
      return score(a) - score(b);
    });
  }, [achievementStats, claimedAchSet]);

  const claimableTrophyCount = evaluatedAchievements.filter((a) => a.completed && !a.claimed).length;
  const claimableSetCount = codexSetProgress.filter((s) => s.completed && !s.claimed).length;

  const visibleMissions = showCompletedMissions
    ? evaluatedMissions
    : evaluatedMissions.filter((m) => !m.claimed);

  const visibleRoadmapSteps = STYLE_RANKS.slice(0, 7);

  return (
    <div className="space-y-6">
      {/* Page Title & Clean Segmented Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-xl sm:text-2xl font-extrabold text-[var(--text-ink)]">
            <Target className="h-5 w-5 text-[var(--accent)]" />
            <span>Actions &amp; Visual Goals</span>
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            See what you&apos;re unlocking next, complete missions, and claim rewards.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-soft)] p-1">
          {(
            [
              { id: 'all', label: 'All' },
              {
                id: 'missions',
                label:
                  claimableMissionCount > 0
                    ? `Missions (${claimableMissionCount})`
                    : 'Missions',
              },
              {
                id: 'sets',
                label:
                  claimableSetCount > 0 ? `Sets (${claimableSetCount})` : 'Sets & Skills',
              },
              {
                id: 'daily',
                label:
                  canClaimDaily || canSpinToday || claimableTrophyCount > 0
                    ? `Daily & Trophies (${(canClaimDaily ? 1 : 0) + (canSpinToday ? 1 : 0) + claimableTrophyCount})`
                    : 'Daily & Trophies',
              },
            ] as { id: ActionsFilter; label: string }[]
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setFilter(tab.id);
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--bg-card)] text-[var(--text-ink)] shadow-2xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* 1. VISUAL "WORKING TOWARD" SPOTLIGHT (Next Level Unlock & Prize)  */}
      {/* ================================================================= */}
      {filter === 'all' && (
        <section
          aria-labelledby="working-toward-heading"
          className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-xs"
        >
          <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] items-stretch">
            {/* Left: Progress, Feature Unlock Banner & 7-Level Milestone Track */}
            <div className="flex flex-col justify-between gap-4 p-4 sm:p-5">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                  <span
                    className="font-mono-num font-bold"
                    style={{ color: nextRank?.color ?? rankInfo.current.color }}
                  >
                    {nextRank ? `Next Unlock · Lv.${nextRank.rank}` : `Max Core Tier · Lv.${currentLevel}`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{targetTier.name}</span>
                </div>

                <h2
                  id="working-toward-heading"
                  className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-[var(--text-ink)] [text-wrap:balance]"
                >
                  {nextRank ? nextRank.title : rankInfo.current.title}
                </h2>

                <p className="mt-1 text-xs sm:text-sm text-[var(--text-muted)]">
                  {nextRank ? nextRank.learnGoal : rankInfo.current.learnGoal}
                </p>

                {/* Live XP Bar */}
                <div className="mt-3.5">
                  <div className="flex items-center justify-between text-xs font-mono-num font-bold">
                    <span className="text-[var(--text-ink)]">
                      Lv.{currentLevel} → {nextRank ? `Lv.${nextRank.rank}` : 'Prestige'}
                    </span>
                    <span className="text-[var(--accent)]">
                      {nextRank
                        ? `${rankInfo.xp} / ${nextRank.minXp} XP (${rankInfo.xpToNext} left)`
                        : `${rankInfo.xp} XP`}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(6, Math.round(rankInfo.progressRatio * 100))}%`,
                        backgroundColor: nextRank?.color ?? rankInfo.current.color,
                      }}
                    />
                  </div>
                </div>

                {/* Reward Bundle Summary */}
                {nextRank && (
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-num font-semibold text-[var(--text-ink)]">
                    <span className="inline-flex items-center gap-1">
                      <Coins className="h-3.5 w-3.5 text-[#D97706]" />+{nextRank.rewardCoins}c
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Ticket className="h-3.5 w-3.5 text-[var(--accent)]" />+
                      {nextShowcasePreview.rewardVouchers} Vouchers
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Scissors className="h-3.5 w-3.5 text-emerald-500" />+
                      {nextShowcasePreview.rewardThread} Thread
                    </span>
                    <span className="text-[var(--text-muted)]">
                      +{nextRank.coinBonusPct}% Coins · +{nextRank.luckBonusPct}% Luck
                    </span>
                  </div>
                )}
              </div>

              {/* 7-Level Visual Progression Track */}
              <div className="space-y-2 border-t border-[var(--border-hairline)] pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-ink)]">Boutique Progression</span>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onOpenLevelRoadmap(nextRank?.rank);
                    }}
                    className="inline-flex items-center gap-1 font-bold text-[var(--accent)] hover:underline whitespace-nowrap"
                  >
                    <span>Full Roadmap</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {visibleRoadmapSteps.map((lvl) => {
                    const reached = currentLevel >= lvl.rank;
                    const isNext = nextRank?.rank === lvl.rank;
                    return (
                      <button
                        key={lvl.rank}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onOpenLevelRoadmap(lvl.rank);
                        }}
                        title={`Lv.${lvl.rank}: ${lvl.title} — ${lvl.unlockLabel}`}
                        className={`flex flex-col items-center rounded-xl border py-1.5 px-1 transition-all ${
                          isNext
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : reached
                              ? 'border-[var(--border-hairline)] bg-[var(--bg-panel)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] opacity-60 hover:opacity-100'
                        }`}
                      >
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-lg font-mono-num text-[11px] font-extrabold text-white"
                          style={{ backgroundColor: reached || isNext ? lvl.color : '#64748B' }}
                        >
                          {reached ? <Check className="h-3.5 w-3.5" /> : lvl.rank}
                        </span>
                        <span className="mt-1 w-full truncate text-center text-[10px] font-bold text-[var(--text-ink)]">
                          Lv.{lvl.rank}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: Visual Preview of Next Unlock Location + Guaranteed Gift Piece */}
            <div className="flex flex-col justify-between gap-3 border-t lg:border-t-0 lg:border-l border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4">
              {/* Next Location / Feature Visual Banner */}
              <div className="relative h-28 w-full overflow-hidden rounded-xl border border-[var(--border-hairline)]">
                <img
                  src={nextUnlockArt.imageSrc}
                  alt={nextUnlockArt.label}
                  referrerPolicy="no-referrer"
                  className="item-true-color h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute inset-x-3 bottom-2 z-10">
                  <span className="text-[10px] font-bold text-amber-300">
                    Lv.{targetLevel} Feature Preview
                  </span>
                  <p className="font-display text-sm font-extrabold text-white leading-tight">
                    {nextUnlockArt.label}
                  </p>
                </div>
              </div>

              {/* Visual Preview of Level-Up Showcase Garment */}
              <div className="flex items-center gap-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3">
                <FoilCard
                  rarity={nextShowcasePreview.item.rarity}
                  shader={nextShowcasePreview.item.shader}
                  cardVariant={nextShowcasePreview.variant}
                  className="boutique-pedestal flex h-24 w-24 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] p-1.5"
                >
                  <ItemIllustration item={nextShowcasePreview.item} size={82} />
                </FoilCard>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold">
                    <Sparkles className="h-3 w-3 text-[var(--accent)]" />
                    <span style={{ color: RARITY_META[nextShowcasePreview.item.rarity].color }}>
                      {RARITY_META[nextShowcasePreview.item.rarity].label} Gift Preview
                    </span>
                  </div>
                  <h3 className="mt-0.5 truncate font-display text-sm font-extrabold text-[var(--text-ink)]">
                    {nextShowcasePreview.item.name}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)] line-clamp-2">
                    Unwrapped free in your Lv.{targetLevel} Couture Gift Bundle.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 2. READY-NOW QUICK ACTIONS (Free Pack · Chase Radar · Brief)      */}
      {/* ================================================================= */}
      {(filter === 'all' || filter === 'daily') && (
        <section aria-labelledby="quick-actions-heading" className="space-y-3">
          <h2
            id="quick-actions-heading"
            className="font-display text-base sm:text-lg font-extrabold text-[var(--text-ink)]"
          >
            Ready-Now Loops
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Free Booster Pack Visual Card */}
            <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3.5">
              <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)]">
                <img
                  src="/src/assets/images/unbox_holo_pouch_1796426403887.jpg"
                  alt="Free mystery foil booster pack"
                  referrerPolicy="no-referrer"
                  className="item-true-color h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-extrabold text-[var(--text-ink)]">
                  Free Booster Pack
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {freeBinReady ? 'Ready to rip open (+10 XP)' : `Restocks in ${freeBinWaitText}`}
                </p>
                <div className="mt-2">
                  {freeBinReady ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        onDigFreeBin();
                      }}
                      className="btn-boutique-success px-3 py-1.5 text-xs whitespace-nowrap"
                    >
                      <PackageOpen className="h-3.5 w-3.5" />
                      <span>Open Now</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onNavigateTab('thrift');
                      }}
                      className="btn-boutique-secondary px-3 py-1.5 text-xs whitespace-nowrap"
                    >
                      <span>Visit Shop</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Lucky Chase Radar Visual Meter */}
            <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-sm font-extrabold text-[var(--text-ink)]">
                  Lucky Chase Radar
                </p>
                <span className="font-mono-num text-xs font-bold text-[var(--accent)]">
                  {pityStamps}/{PITY_STAMPS_MAX}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {pityStamps >= PITY_STAMPS_MAX
                  ? 'Active! Next blind box guarantees Epic or Mythic.'
                  : `${PITY_STAMPS_MAX - pityStamps} more crate${PITY_STAMPS_MAX - pityStamps === 1 ? '' : 's'} until guaranteed Epic/Mythic.`}
              </p>
              <div className="mt-2.5 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  {Array.from({ length: PITY_STAMPS_MAX }).map((_, idx) => {
                    const filled = idx < pityStamps;
                    return (
                      <span
                        key={idx}
                        className={`flex h-6 w-6 items-center justify-center rounded-lg border text-[11px] font-bold ${
                          filled
                            ? 'border-amber-500/60 bg-amber-500/20 text-amber-500'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-subtle)]'
                        }`}
                      >
                        <Star className={`h-3.5 w-3.5 ${filled ? 'fill-current' : ''}`} />
                      </span>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onNavigateTab('thrift');
                  }}
                  className="btn-boutique-secondary px-2.5 py-1 text-xs whitespace-nowrap"
                >
                  <span>Crates</span>
                </button>
              </div>
            </div>

            {/* Active Client Style Brief */}
            <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-sm font-extrabold text-[var(--text-ink)] truncate">
                  {rankInfo.current.unlocksClientOrders
                    ? activeClientOrder.briefTitle
                    : 'Client Style Briefs'}
                </p>
                <span className="font-mono-num shrink-0 text-xs font-bold text-[#D97706]">
                  +{activeClientOrder.rewardCoins}c
                </span>
              </div>

              {rankInfo.current.unlocksClientOrders ? (
                <>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)] truncate">
                    {activeClientOrder.clientName} · Streak {clientStreak % 3}/3 for bonus crate
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xs font-bold text-[var(--text-ink)]">
                      {clientOrderRequirements.filter((r) => r.met).length}/
                      {clientOrderRequirements.length} Checks Met
                    </span>
                    {clientOrderAllMet ? (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playCoin();
                          onDeliverClientOrder();
                        }}
                        className="btn-boutique-success px-3 py-1 text-xs whitespace-nowrap"
                      >
                        <Gift className="h-3.5 w-3.5" />
                        <span>Deliver</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onNavigateTab('wardrobe');
                        }}
                        className="btn-boutique-secondary px-3 py-1 text-xs whitespace-nowrap"
                      >
                        <Shirt className="h-3.5 w-3.5" />
                        <span>Style</span>
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                    <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Unlocks at Level 2
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onOpenLevelRoadmap(2);
                    }}
                    className="btn-boutique-secondary px-2.5 py-1 text-xs whitespace-nowrap"
                  >
                    <span>Preview</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Daily Spin Wheel */}
          <DailySpinWheel canSpinToday={canSpinToday} onClaimSpinReward={onClaimDailySpin} />

          {/* 7-Day Daily Stamp Road -> Day 7 Guaranteed Mythical Box */}
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarCheck className="h-4 w-4 text-[var(--accent)]" />
                <div>
                  <h3 className="font-display text-sm font-extrabold text-[var(--text-ink)]">
                    7-Day Check-In Trail
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Check in daily to reach Day 7&apos;s Guaranteed Mythical Box.
                  </p>
                </div>
              </div>

              {canClaimDaily ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playCoin();
                    onClaimDailyStamp(nextDailyIndex);
                  }}
                  className="btn-boutique-success px-3.5 py-1.5 text-xs whitespace-nowrap"
                >
                  <Gift className="h-3.5 w-3.5" />
                  <span>Claim Day {nextDailyIndex + 1}</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--success)]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Today Claimed</span>
                </span>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {DAILY_STAMP_REWARDS.map((reward, idx) => {
                const claimed = idx < dailyCheckInDay;
                const isToday = canClaimDaily && idx === nextDailyIndex;
                const isGrand = Boolean(reward.guaranteedMythicBox);
                return (
                  <button
                    key={reward.day}
                    type="button"
                    disabled={!isToday}
                    onClick={() => {
                      if (!isToday) return;
                      soundEngine.playCoin();
                      onClaimDailyStamp(idx);
                    }}
                    className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition-all ${
                      isToday
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-xs hover:-translate-y-0.5 cursor-pointer'
                        : claimed
                          ? 'border-[var(--border-hairline)] bg-[var(--bg-panel)] opacity-75'
                          : isGrand
                            ? 'border-amber-500/45 bg-amber-500/10'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono-num font-bold">
                      <span className={isGrand ? 'text-amber-500' : 'text-[var(--text-muted)]'}>
                        Day {reward.day}
                      </span>
                      {claimed ? (
                        <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                      ) : isGrand ? (
                        <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-[11px] font-bold leading-snug text-[var(--text-ink)]">
                      {reward.title}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 3. VISUAL MISSION BOARD (Boutique Quests)                         */}
      {/* ================================================================= */}
      {(filter === 'all' || filter === 'missions') && (
        <section aria-labelledby="missions-board-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="missions-board-heading"
                className="font-display text-base sm:text-lg font-extrabold text-[var(--text-ink)]"
              >
                Boutique Missions
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {claimedMissionCount} of {GUIDE_QUESTS.length} completed · Earn fast coins, XP &amp; vouchers.
              </p>
            </div>

            {claimedMissionCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowCompletedMissions((v) => !v);
                }}
                className="text-xs font-bold text-[var(--accent)] hover:underline whitespace-nowrap"
              >
                {showCompletedMissions
                  ? 'Hide Completed'
                  : `Show Completed (${claimedMissionCount})`}
              </button>
            )}
          </div>

          {visibleMissions.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-[var(--success)]" />
              <p className="mt-1.5 font-display text-sm font-extrabold text-[var(--text-ink)]">
                All Boutique Missions Complete!
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Chase 5-piece Fashion Sets, Maker Skills, and Trophies below.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleMissions.map(({ quest, current, target, completed, claimed, imageSrc }) => {
                const isReady = completed && !claimed;
                const pct = Math.round((current / Math.max(1, target)) * 100);
                return (
                  <div
                    key={quest.id}
                    className={`flex items-stretch gap-3 rounded-2xl border p-3 transition-colors ${
                      isReady
                        ? 'border-[var(--success)]/60 bg-[var(--bg-card)] shadow-xs'
                        : claimed
                          ? 'border-[var(--border-hairline)] bg-[var(--bg-panel)] opacity-70'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-card)]'
                    }`}
                  >
                    {/* Visual Mission Art Thumbnail */}
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)]">
                      <img
                        src={imageSrc}
                        alt={quest.title}
                        referrerPolicy="no-referrer"
                        className="item-true-color h-full w-full object-cover"
                      />
                      {claimed && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                          <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                        </div>
                      )}
                    </div>

                    {/* Mission Info + Progress + CTA */}
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-sm font-extrabold leading-tight text-[var(--text-ink)]">
                            {quest.title}
                          </h3>
                          <span className="font-mono-num shrink-0 text-[11px] font-bold text-[var(--text-muted)]">
                            {current}/{target}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)] line-clamp-2">
                          {quest.summary}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(pct, completed ? 100 : 4)}%`,
                              backgroundColor: completed ? 'var(--success)' : 'var(--accent)',
                            }}
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-num text-[11px] font-bold text-[var(--text-muted)]">
                            +{quest.reward.coins}c · +{quest.reward.xp} XP
                            {quest.reward.vouchers ? ` · +${quest.reward.vouchers}V` : ''}
                          </span>

                          {claimed ? (
                            <span className="text-[11px] font-bold text-[var(--success)]">
                              Claimed
                            </span>
                          ) : isReady ? (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playCoin();
                                onClaimGuideQuest(quest);
                              }}
                              className="btn-boutique-success px-3 py-1 text-xs whitespace-nowrap"
                            >
                              <Gift className="h-3.5 w-3.5" />
                              <span>Claim</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                onGuideAction(quest.actionKey);
                              }}
                              className="btn-boutique-primary px-3 py-1 text-xs whitespace-nowrap"
                            >
                              <span>{quest.ctaLabel}</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* 4. VISUAL FASHION SET GOALS & MAKER SKILLS                        */}
      {/* ================================================================= */}
      {(filter === 'all' || filter === 'sets') && (
        <section aria-labelledby="sets-goals-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="sets-goals-heading"
                className="font-display text-base sm:text-lg font-extrabold text-[var(--text-ink)]"
              >
                Fashion Sets You&apos;re Building
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Collect all 5 illustrated pieces of a set to unlock its animated Avatar Aura &amp; Prism Gems.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onNavigateTab('collections');
              }}
              className="text-xs font-bold text-[var(--accent)] hover:underline whitespace-nowrap"
            >
              Open Full Catalog
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {codexSetProgress.map(({ set, ownedPieces, totalPieces, completed, claimed }) => {
              const auraActive = activeCodexAuraId === set.id;
              return (
                <div
                  key={set.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            background: `linear-gradient(135deg, ${set.auraPrimary}, ${set.auraSecondary})`,
                          }}
                        />
                        <span className="font-bold text-[var(--text-muted)]">
                          Reward: {set.auraName}
                        </span>
                      </div>
                      <h3 className="mt-0.5 font-display text-sm sm:text-base font-extrabold text-[var(--text-ink)]">
                        {set.name}
                      </h3>
                    </div>
                    <span className="font-mono-num shrink-0 text-xs font-bold text-[var(--text-ink)]">
                      {ownedPieces}/{totalPieces}
                    </span>
                  </div>

                  {/* Visual 5-Piece Garment Silhouette / Collected Strip */}
                  <div className="grid grid-cols-5 gap-2">
                    {set.targetCatalogIds.map((cid) => {
                      const item = getCatalogItem(cid);
                      const unlocked = discoveredSet.has(cid);
                      return (
                        <div
                          key={cid}
                          title={unlocked ? `${item.name} (Collected)` : `${item.name} (Undiscovered)`}
                          className={`relative flex flex-col items-center justify-center rounded-xl border p-1.5 ${
                            unlocked
                              ? 'border-[var(--border-strong)] bg-[var(--bg-panel)]'
                              : 'border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                          }`}
                        >
                          <div
                            className={
                              unlocked
                                ? 'opacity-100'
                                : 'opacity-40 grayscale brightness-50 contrast-125'
                            }
                          >
                            <ItemIllustration item={item} size={46} />
                          </div>
                          {unlocked && (
                            <span className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--success)] text-white">
                              <Check className="h-2.5 w-2.5" />
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                    <span className="inline-flex items-center gap-2 font-mono-num text-xs font-bold text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1 text-[#9333EA]">
                        <Gem className="h-3.5 w-3.5" />+{set.rewardGems}
                      </span>
                      <span>·</span>
                      <span>+{set.rewardVouchers} Vouchers</span>
                    </span>

                    {completed && !claimed ? (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playReveal('epic');
                          onClaimCodexSet(set.id);
                        }}
                        className="btn-boutique-success px-3 py-1.5 text-xs whitespace-nowrap"
                      >
                        <Gift className="h-3.5 w-3.5" />
                        <span>Claim Aura</span>
                      </button>
                    ) : claimed ? (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onEquipCodexAura(auraActive ? null : set.id);
                        }}
                        className={
                          auraActive
                            ? 'btn-boutique-secondary px-3 py-1.5 text-xs whitespace-nowrap'
                            : 'btn-boutique-primary px-3 py-1.5 text-xs whitespace-nowrap'
                        }
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>{auraActive ? 'Aura On' : 'Equip Aura'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onJumpToSetHunt(set.collectionId);
                        }}
                        className="btn-boutique-secondary px-3 py-1.5 text-xs whitespace-nowrap"
                      >
                        <span>Hunt Pieces</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 4 Maker Skills Visual Progression */}
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[var(--accent)]" />
                <h3 className="font-display text-sm font-extrabold text-[var(--text-ink)]">
                  Maker Skills Progress
                </h3>
              </div>
              <span className="text-xs text-[var(--text-muted)]">
                Level up skills for permanent craft &amp; runway multipliers
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {MAKER_SKILLS.map((skill) => {
                const info = getMakerSkillLevel(makerSkills[skill.id] ?? 0);
                const SkillIcon =
                  skill.id === 'sewing'
                    ? Scissors
                    : skill.id === 'diy'
                      ? Hammer
                      : skill.id === 'dyeCraft'
                        ? Palette
                        : Sparkles;
                return (
                  <div
                    key={skill.id}
                    className="flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold text-[var(--text-ink)]">
                          <SkillIcon className="h-3.5 w-3.5" style={{ color: skill.accentColor }} />
                          <span>{skill.shortLabel}</span>
                        </span>
                        <span className="font-mono-num text-xs font-bold" style={{ color: skill.accentColor }}>
                          Lv.{info.level}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">{info.tierLabel}</p>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(8, Math.round(info.progressRatio * 100))}%`,
                            backgroundColor: skill.accentColor,
                          }}
                        />
                      </div>
                      <p className="mt-1 font-mono-num text-[10px] text-[var(--text-muted)]">
                        {info.nextMin ? `${info.xpToNext} XP to Lv.${info.level + 1}` : 'Mastered'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        if (skill.trainTarget === 'workshop' && currentLevel < 3) {
                          onOpenLevelRoadmap(3);
                        } else {
                          onNavigateTab(skill.trainTarget);
                        }
                      }}
                      className="btn-boutique-secondary w-full py-1.5 text-[11px] whitespace-nowrap"
                    >
                      <span>Train</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 5. ACHIEVEMENT TROPHIES                                           */}
      {/* ================================================================= */}
      {(filter === 'all' || filter === 'daily') && (
        <section aria-labelledby="trophies-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="trophies-heading"
              className="flex items-center gap-2 font-display text-base sm:text-lg font-extrabold text-[var(--text-ink)]"
            >
              <Trophy className="h-4 w-4 text-[#D97706]" />
              <span>Boutique Trophies</span>
            </h2>
            <span className="font-mono-num text-xs font-semibold text-[var(--text-muted)]">
              {evaluatedAchievements.filter((a) => a.claimed).length}/{ACHIEVEMENT_TROPHIES.length} Claimed
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {evaluatedAchievements.map(({ ach, current, completed, claimed }) => {
              const isReady = completed && !claimed;
              const pct = Math.round((current / Math.max(1, ach.target)) * 100);
              return (
                <div
                  key={ach.id}
                  className={`flex flex-col justify-between gap-2.5 rounded-2xl border p-3.5 ${
                    isReady
                      ? 'border-[var(--success)]/60 bg-[var(--bg-card)] shadow-xs'
                      : claimed
                        ? 'border-[var(--border-hairline)] bg-[var(--bg-panel)] opacity-75'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-card)]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-display text-sm font-extrabold text-[var(--text-ink)]">
                        <Trophy className="h-3.5 w-3.5 shrink-0" style={{ color: ach.accentColor }} />
                        <span>{ach.title}</span>
                      </span>
                      <span className="font-mono-num text-xs font-bold text-[var(--text-muted)]">
                        {current}/{ach.target}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">{ach.description}</p>
                  </div>

                  <div className="space-y-2">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(4, pct)}%`,
                          backgroundColor: completed ? 'var(--success)' : ach.accentColor,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] font-bold text-[var(--text-muted)]">
                        +{ach.rewardCoins}c · +{ach.rewardGems}G · +{ach.rewardVouchers}V
                      </span>

                      {claimed ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--success)]">
                          <Check className="h-3 w-3" />
                          <span>Done</span>
                        </span>
                      ) : isReady ? (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playReveal('rare');
                            onClaimAchievement(ach.id);
                          }}
                          className="btn-boutique-success px-3 py-1 text-xs whitespace-nowrap"
                        >
                          <Gift className="h-3.5 w-3.5" />
                          <span>Claim</span>
                        </button>
                      ) : (
                        <span className="font-mono-num text-[11px] font-semibold text-[var(--text-subtle)]">
                          {pct}%
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
