import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Compass,
  Gift,
  Lock,
  Palette,
  RefreshCw,
  Shirt,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  computePlayerLuckInfo,
  computeStudioLevelInfo,
  getActiveCurationChallenge,
  getActiveStylingBrief,
  getHobbyMissionMetricValue,
  getLevelUnlockHighlights,
  isStudioFeatureUnlocked,
  MILESTONE_MISSIONS,
  MISSION_TIER_META,
  MISSION_TIER_UNLOCK_LEVEL,
  MissionCategory,
  MissionRewardPackSpec,
  MissionTier,
  STUDIO_FEATURE_UNLOCKS,
  STUDIO_LEVELS,
} from '../game/missionsEngine';
import {
  HOBBY_UNLOCK_MISSIONS,
  HobbyUnlockMission,
  HobbyUnlockTier,
} from '../game/hobbySeriesKit';
import { SERIES_CATALOG } from '../game/itemEngine';
import { soundEngine } from '../game/soundEngine';
import { SaveState } from '../game/types';
import { BoutiqueLuckyWheel, WheelPackReward } from './BoutiqueLuckyWheel';
import { CelBox, CelLedgerRow, CelLedgerShell } from './CelBox';
import { GameIcon, GameIconName, RARITY_GAME_ICON } from './GameIcon';
import {
  COMPANION_CAPSULE_SERIES,
  FoilBoosterPackThumb,
  LevelGoalItemsShowcase,
  SALON_CAPSULE_SERIES,
  SeriesPackShowcaseShelf,
  SpinTokenCoinBadge,
} from './FoilSeriesPackVisual';

const POOL_VISUAL_META: Record<
  MissionRewardPackSpec['pool'],
  { icon: GameIconName; from: string; to: string; border: string }
> = {
  fashion: { icon: 'dress', from: '#0F766E', to: '#4F46E5', border: '#99F6E4' },
  accessories: { icon: 'ribbon', from: '#F59E0B', to: '#EA580C', border: '#FDE68A' },
  salon: { icon: 'salon', from: '#6366F1', to: '#0D9488', border: '#C7D2FE' },
  petsAndCurios: { icon: 'plush', from: '#10B981', to: '#0D9488', border: '#A7F3D0' },
  mixed: { icon: 'sparkle', from: '#3B82F6', to: '#7C3AED', border: '#BFDBFE' },
  collection: { icon: 'crown', from: '#EAB308', to: '#D97706', border: '#FEF08A' },
};

/**
 * Hand-inked dark-tracked segmented progress bar matching CelSeriesTray
 * so Studio XP, Hobby Boosters, Goals, and Collector Luck share one tactile visual rhythm.
 */
const CelSegmentedBar: React.FC<{
  pct: number;
  segments?: number;
  label?: React.ReactNode;
  variant?: 'teal-gold' | 'emerald' | 'gold' | 'custom';
  customColors?: readonly string[];
  compact?: boolean;
  className?: string;
}> = ({
  pct,
  segments = 8,
  label,
  variant = 'teal-gold',
  customColors,
  compact = false,
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(100, pct));
  const filled = clamped <= 0 ? 0 : Math.max(1, Math.round((clamped / 100) * segments));

  const getSegColor = (idx: number): string => {
    if (variant === 'emerald') {
      return idx >= segments - 2 ? '#F2C14E' : '#34C98B';
    }
    if (variant === 'gold') {
      return '#F4C549';
    }
    if (variant === 'custom' && customColors?.[0]) {
      return idx >= segments - 2 && customColors[1] ? customColors[1] : customColors[0];
    }
    return idx >= segments - 2 ? '#F2C14E' : '#57B8CC';
  };

  return (
    <div
      className={`flex items-center gap-2 rounded-xl border-2 border-[var(--cel-ink)] bg-[#2B2127] ${
        compact ? 'px-1.5 py-1' : 'px-2 py-1.5'
      } ${className}`}
      style={{ boxShadow: 'inset 0 2px 0 rgba(0,0,0,0.42)' }}
    >
      <div
        className="grid flex-1 gap-1"
        style={{ gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: segments }).map((_, idx) => {
          const lit = idx < filled;
          return (
            <span
              key={idx}
              className={`${compact ? 'h-2.5' : 'h-3'} rounded-[3.5px] border border-[var(--cel-ink)] transition-colors`}
              style={{
                backgroundColor: lit ? getSegColor(idx) : '#42353D',
                boxShadow: lit ? 'inset 0 1.5px 0 rgba(255,255,255,0.45)' : undefined,
              }}
            />
          );
        })}
      </div>
      {label !== undefined && (
        <span className="shrink-0 font-mono-num text-[10px] font-black tracking-wide text-[#FAF3E2] whitespace-nowrap">
          {label}
        </span>
      )}
    </div>
  );
};

const VisualRewardPackPreview: React.FC<{
  reward: MissionRewardPackSpec;
  compact?: boolean;
  includesSpinToken?: boolean;
  darkSurface?: boolean;
}> = ({ reward, compact = false, includesSpinToken = false, darkSurface = false }) => {
  const visual = POOL_VISUAL_META[reward.pool] ?? POOL_VISUAL_META.mixed;
  const rarityIcon: GameIconName | null = reward.minRarity
    ? RARITY_GAME_ICON[reward.minRarity]
    : reward.starterCommonsWithRareChance
      ? 'seedling'
      : null;

  const seriesOverride =
    reward.pool === 'salon'
      ? SALON_CAPSULE_SERIES
      : reward.pool === 'petsAndCurios'
        ? COMPANION_CAPSULE_SERIES
        : undefined;

  return (
    <div
      className="inline-flex items-center gap-2.5 select-none"
      title={`${reward.packTitle} (${reward.count} items)`}
      aria-label={`${reward.packTitle}: ${reward.count} items`}
    >
      {/* Tactile Illustrated Foil Booster Pack */}
      <FoilBoosterPackThumb
        collectionId={reward.collectionId ?? (seriesOverride ? undefined : 'kawaiiStreet')}
        seriesOverride={seriesOverride}
        size={compact ? 'xs' : 'sm'}
        count={reward.count}
        minRarity={reward.minRarity}
      />

      {/* Visual Card-Count Stack, Rarity Gem, Series Pick Cue & Spin Token */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center -space-x-1" aria-hidden="true">
            {Array.from({ length: Math.min(4, Math.max(1, reward.count)) }).map((_, idx) => (
              <span
                key={idx}
                className="inline-block w-2.5 h-3.5 rounded-[3px] border-[1.5px] border-[var(--cel-ink)]"
                style={{
                  background: `linear-gradient(160deg, ${visual.border}, ${visual.from})`,
                }}
              />
            ))}
          </div>
          <span
            className={`font-mono-num text-[11px] font-black ${
              darkSurface ? 'text-[#FAF5EA]' : 'text-[var(--text-ink)]'
            }`}
          >
            ×{reward.count}
          </span>
          {rarityIcon && (
            <span className="inline-flex items-center justify-center rounded-md bg-[var(--cel-paper-well)] border-[1.5px] border-[var(--cel-ink)] p-0.5">
              <GameIcon name={rarityIcon} size={13} />
            </span>
          )}
          {includesSpinToken && <SpinTokenCoinBadge count={1} compact />}
        </div>
        {!compact && (
          <div className="flex items-center gap-1">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[var(--cel-paper-well)] border-[1.5px] border-[var(--cel-ink)]">
              <GameIcon name={visual.icon} size={11} />
            </span>
            {reward.guaranteedCategories?.slice(0, 2).map((cats, idx) => {
              const first = cats[0];
              const catIcon: GameIconName =
                first === 'hair' || first === 'beauty'
                  ? 'salon'
                  : first === 'plushie' || first === 'trinket'
                    ? 'plush'
                    : first === 'hat' || first === 'bag' || first === 'jewelry' || first === 'eyewear'
                      ? 'ribbon'
                      : 'dress';
              return (
                <span
                  key={idx}
                  className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[var(--cel-paper-well)] border-[1.5px] border-[var(--cel-ink)]"
                >
                  <GameIcon name={catIcon} size={11} />
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

interface MissionsViewProps {
  save: SaveState;
  onClaimStylingBrief: (reward: MissionRewardPackSpec) => void;
  onSkipStylingBrief: () => void;
  onClaimCurationChallenge: (reward: MissionRewardPackSpec) => void;
  onSkipCurationChallenge: () => void;
  onClaimMilestoneMission: (missionId: string, reward: MissionRewardPackSpec) => void;
  onClaimHobbyMission: (mission: HobbyUnlockMission) => void;
  onClaimStudioLevelReward: (level: number, reward: MissionRewardPackSpec) => void;
  onClaimAllReady: () => void;
  bonusWheelSpins: number;
  wheelFeverPips: number;
  wheelLastFreeSpinAt: number;
  wheelBonusLuckPct: number;
  onConsumeWheelSpin: (usedBonusToken: boolean, nextFeverPips: number) => void;
  onGrantWheelLuck: (deltaPct: number, grantSpinTokens?: boolean | number) => void;
  onClaimWheelPack: (reward: WheelPackReward) => void;
  onNavigateTab: (tab: 'dress' | 'curate' | 'catalog' | 'design' | 'missions') => void;
  onPreviewSeries?: (seriesId: string) => void;
}

const HOBBY_TIER_SECTIONS: {
  tier: HobbyUnlockTier;
  label: string;
  subtitle: string;
}[] = [
  {
    tier: 'starter',
    label: 'Starter Hobby Packs (5)',
    subtitle: 'Unlock right away through opening packs, dressing up, and discovering items.',
  },
  {
    tier: 'mid',
    label: 'Mid-Tier Hobby Packs (5)',
    subtitle: 'Unlock through Atelier crafting, restyling, Arcade runs, and Thrift hunts.',
  },
  {
    tier: 'collector',
    label: 'Collector Hobby Packs (4)',
    subtitle: 'Unlock through Curio Cabinet displays and deeper catalog discovery.',
  },
];

function getHobbyMissionAction(metric: HobbyUnlockMission['checkMetric']): {
  tab: 'dress' | 'curate' | 'catalog' | 'design' | 'missions';
  label: string;
} {
  switch (metric) {
    case 'equippedCount':
      return { tab: 'dress', label: 'Dress Avatar' };
    case 'itemsCraftedOrMended':
      return { tab: 'design', label: 'Open Design' };
    case 'curioDisplaysCount':
      return { tab: 'curate', label: 'Open Curate' };
    case 'discoveredCount':
      return { tab: 'catalog', label: 'View Catalog' };
    case 'packsOpened':
    case 'styleDuelOrAuction':
    default:
      return { tab: 'missions', label: 'Open Briefs' };
  }
}

export const MissionsView: React.FC<MissionsViewProps> = ({
  save,
  onClaimStylingBrief,
  onSkipStylingBrief,
  onClaimCurationChallenge,
  onSkipCurationChallenge,
  onClaimMilestoneMission,
  onClaimHobbyMission,
  onClaimStudioLevelReward,
  onClaimAllReady,
  bonusWheelSpins,
  wheelFeverPips,
  wheelLastFreeSpinAt,
  wheelBonusLuckPct,
  onConsumeWheelSpin,
  onGrantWheelLuck,
  onClaimWheelPack,
  onNavigateTab,
  onPreviewSeries,
}) => {
  const [activeSection, setActiveSection] = useState<'briefs' | 'hobbies' | 'packs' | 'milestones' | 'level'>('briefs');
  const [filter, setFilter] = useState<'all' | MissionCategory>('all');
  const [tierFilter, setTierFilter] = useState<'all' | MissionTier>('all');
  const [inspectedLevel, setInspectedLevel] = useState<number | null>(null);

  const levelInfo = useMemo(() => computeStudioLevelInfo(save), [save]);
  const luckInfo = useMemo(() => computePlayerLuckInfo(save), [save]);
  const claimedLevelsSet = useMemo(
    () => new Set(save.claimedStudioLevels ?? []),
    [save.claimedStudioLevels]
  );
  const claimedSet = useMemo(() => new Set(save.claimedMissionIds ?? []), [save.claimedMissionIds]);
  const unlockedHobbySet = useMemo(
    () => new Set(save.unlockedHobbySeriesIds ?? []),
    [save.unlockedHobbySeriesIds]
  );
  const discoveredSet = useMemo(() => new Set(save.discoveredIds), [save.discoveredIds]);

  const curateUnlocked = isStudioFeatureUnlocked('curateTab', levelInfo.level);
  const wheelUnlocked = isStudioFeatureUnlocked('luckyWheel', levelInfo.level);

  const activeStyling = useMemo(
    () => getActiveStylingBrief(save.stylingBriefSeed ?? 0, save.equipped, save.inventory, save),
    [save]
  );

  const activeCuration = useMemo(
    () =>
      getActiveCurationChallenge(
        save.curationChallengeSeed ?? 0,
        save.curatedDisplays ?? [],
        save.inventory,
        save
      ),
    [save]
  );

  const evaluatedMilestones = useMemo(() => {
    return MILESTONE_MISSIONS.map((mission) => {
      const unlockLv = MISSION_TIER_UNLOCK_LEVEL[mission.tier] ?? 0;
      const isLocked = levelInfo.level < unlockLv;
      const progress = mission.getProgress(save);
      const isClaimed = claimedSet.has(mission.id);
      const isReady = !isLocked && !isClaimed && progress.current >= progress.target;
      return { mission, progress, isClaimed, isReady, isLocked, unlockLv };
    });
  }, [save, claimedSet, levelInfo.level]);

  const evaluatedHobbyMissions = useMemo(() => {
    return HOBBY_UNLOCK_MISSIONS.map((mission) => {
      const currentRaw = getHobbyMissionMetricValue(save, mission.checkMetric);
      const current = Math.min(mission.targetValue, currentRaw);
      const isUnlocked =
        unlockedHobbySet.has(mission.seriesId) || claimedSet.has(mission.missionId);
      const isReady = !isUnlocked && currentRaw >= mission.targetValue;
      const seriesMeta = SERIES_CATALOG.bySeriesId.get(mission.seriesId);
      return {
        mission,
        current,
        target: mission.targetValue,
        isUnlocked,
        isReady,
        seriesName: seriesMeta?.seriesName ?? mission.boosterPackTitle.replace(' Foil Booster', ''),
        totalItems: seriesMeta
          ? seriesMeta.items.length + (seriesMeta.grandPrize ? 1 : 0)
          : 36,
      };
    });
  }, [save, unlockedHobbySet, claimedSet]);

  const filteredMilestones = useMemo(() => {
    const list = evaluatedMilestones.filter((m) => {
      if (m.isLocked) return false;
      if (filter !== 'all' && m.mission.category !== filter) return false;
      if (tierFilter !== 'all' && m.mission.tier !== tierFilter) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (a.isReady !== b.isReady) return a.isReady ? -1 : 1;
      if (a.isClaimed !== b.isClaimed) return a.isClaimed ? 1 : -1;
      if (a.mission.tier !== b.mission.tier) return a.mission.tier - b.mission.tier;
      return 0;
    });
  }, [evaluatedMilestones, filter, tierFilter]);

  const nextLockedTier = useMemo(() => {
    return MISSION_TIER_META.find((tm) => levelInfo.level < (MISSION_TIER_UNLOCK_LEVEL[tm.tier] ?? 0)) ?? null;
  }, [levelInfo.level]);

  const readyBriefsCount =
    (activeStyling.isComplete ? 1 : 0) + (curateUnlocked && activeCuration.isComplete ? 1 : 0);
  const readyHobbiesCount = evaluatedHobbyMissions.filter((h) => h.isReady).length;
  const readyMilestonesCount = evaluatedMilestones.filter((m) => m.isReady).length;
  const readyLevelsCount = levelInfo.unclaimedLevelRewards.length;

  const claimableMissionRewardsCount =
    readyLevelsCount + readyBriefsCount + readyHobbiesCount + readyMilestonesCount;

  const totalCompleted =
    (save.completedStylingBriefs ?? 0) +
    (save.completedCurationChallenges ?? 0) +
    claimedSet.size;

  const previewLevel = inspectedLevel ?? (levelInfo.nextDef?.level ?? levelInfo.level);
  const previewLevelDef = STUDIO_LEVELS.find((l) => l.level === previewLevel) ?? levelInfo.currentDef;
  const previewHighlights = useMemo(() => getLevelUnlockHighlights(previewLevel), [previewLevel]);

  const sectionTabs: {
    id: 'briefs' | 'hobbies' | 'packs' | 'milestones' | 'level';
    label: string;
    badge: number;
    locked?: boolean;
    lockLabel?: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'briefs',
      label: 'Briefs',
      badge: readyBriefsCount,
      icon: <Shirt className="w-3.5 h-3.5" />,
    },
    {
      id: 'hobbies',
      label: 'Hobbies',
      badge: readyHobbiesCount,
      icon: <Compass className="w-3.5 h-3.5" />,
    },
    {
      id: 'packs',
      label: 'Wheel',
      badge: wheelUnlocked ? bonusWheelSpins : 0,
      locked: !wheelUnlocked,
      lockLabel: `Lv.${STUDIO_FEATURE_UNLOCKS.luckyWheel}`,
      icon: wheelUnlocked ? <Gift className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />,
    },
    {
      id: 'milestones',
      label: 'Goals',
      badge: readyMilestonesCount,
      icon: <Wand2 className="w-3.5 h-3.5" />,
    },
    {
      id: 'level',
      label: `Lv.${levelInfo.level}`,
      badge: readyLevelsCount,
      icon: <Award className="w-3.5 h-3.5" />,
    },
  ];

  const unlockedHobbiesCount = evaluatedHobbyMissions.filter((h) => h.isUnlocked).length;

  return (
    <div className="space-y-4 pb-8">
      {/* Top Studio Progress Collector Board + Tab Switcher */}
      <section className="cel-panel-canvas p-4 sm:p-5">
        <div className="relative z-10 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveSection('level');
              }}
              className="flex flex-1 min-w-[220px] items-center gap-3 text-left cursor-pointer group"
            >
              {/* Hand-Inked Enamel Studio Level Crest */}
              <span
                className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl border-[2.5px] border-[var(--cel-ink)] font-mono-num text-xs font-black text-white transition-transform group-hover:-translate-y-0.5"
                style={{
                  backgroundColor: levelInfo.currentDef.accentColor,
                  boxShadow:
                    'inset 2px 2px 0 rgba(255,255,255,0.42), inset -2px -2.5px 0 rgba(0,0,0,0.28), 2.5px 3px 0 0 var(--cel-shadow)',
                }}
              >
                <span className="text-[8px] font-extrabold uppercase tracking-wider opacity-85 leading-none">
                  LV
                </span>
                <span className="text-sm leading-none mt-0.5">{levelInfo.level}</span>
              </span>

              <div className="min-w-0 flex-1 max-w-md space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h1 className="font-display text-base sm:text-lg font-black leading-tight text-[var(--text-ink)] group-hover:text-[var(--accent)] transition-colors">
                    {levelInfo.currentDef.title}
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#D8F3E5] px-2 py-0.5 font-mono-num text-[10px] font-black text-[#14432B] dark:bg-[#194032] dark:text-[#7CE8B9] shrink-0">
                    +{luckInfo.totalLuckPct.toFixed(1)}% Luck
                  </span>
                </div>

                <CelSegmentedBar
                  pct={Math.max(4, levelInfo.progressPct)}
                  segments={8}
                  compact
                  label={
                    levelInfo.nextDef
                      ? `${levelInfo.pointsInLevel}/${levelInfo.pointsNeededForNext} → Lv.${levelInfo.nextDef.level}`
                      : 'MAX LEVEL'
                  }
                />
              </div>
            </button>

            {claimableMissionRewardsCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  onClaimAllReady();
                }}
                className="play-btn-pop inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#F4C549] px-4 py-2 text-xs font-black text-[#2A1E24] shrink-0 whitespace-nowrap cursor-pointer"
                style={{
                  borderWidth: '2.5px',
                  borderColor: 'var(--cel-ink)',
                }}
              >
                <Gift className="h-4 w-4 shrink-0" />
                <span>Claim All ({claimableMissionRewardsCount})</span>
              </button>
            )}
          </div>

          {/* Visual "Work Towards Next Level" Recessed Collector Strip */}
          {levelInfo.nextDef && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                soundEngine.playClick();
                setInspectedLevel(levelInfo.nextDef!.level);
                setActiveSection('level');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setInspectedLevel(levelInfo.nextDef!.level);
                  setActiveSection('level');
                }
              }}
              className="group rounded-2xl border-[2.5px] border-[var(--cel-ink)] bg-[var(--cel-paper-well)] px-3 py-2.5 transition-all cursor-pointer space-y-2 hover:border-[var(--accent)]"
              style={{
                boxShadow:
                  'inset 0 2px 0 rgba(255,255,255,0.35), inset 0 -2px 0 rgba(42,30,36,0.12)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="rounded-lg border-[1.75px] border-[var(--cel-ink)] px-2 py-0.5 font-mono-num text-[10px] font-black text-white shrink-0"
                    style={{
                      backgroundColor: levelInfo.nextDef.accentColor,
                      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.38)',
                    }}
                  >
                    Next · Lv.{levelInfo.nextDef.level}
                  </span>
                  <span className="font-display text-xs font-black text-[var(--text-ink)] truncate">
                    {levelInfo.nextDef.title}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[var(--accent)] shrink-0 whitespace-nowrap">
                  <span>Reveals</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
              <LevelGoalItemsShowcase
                targetLevel={levelInfo.nextDef.level}
                currentLevel={levelInfo.level}
                discoveredSet={discoveredSet}
                compact
              />
            </div>
          )}

          {/* Chunky Cel-Outlined Section Switcher in Dark Espresso Channel */}
          <nav
            aria-label="Missions sections"
            className="flex flex-wrap items-center gap-1.5 rounded-2xl border-[2.5px] border-[var(--cel-ink)] p-1.5"
            style={{
              backgroundColor: 'var(--cel-tray-channel)',
              boxShadow: 'inset 0 2.5px 0 rgba(0,0,0,0.42)',
            }}
          >
            {sectionTabs.map((tab) => {
              const active = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveSection(tab.id);
                  }}
                  className={`relative flex flex-1 min-w-fit min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] sm:text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'border-2 border-[var(--cel-ink)] bg-[var(--cel-paper)] text-[var(--text-ink)]'
                      : tab.locked
                        ? 'border-2 border-transparent text-[#FAF4E8]/60 hover:text-[#FAF4E8] hover:bg-white/5'
                        : 'border-2 border-transparent text-[#FAF4E8]/85 hover:text-white hover:bg-white/10'
                  }`}
                  style={
                    active
                      ? {
                          boxShadow:
                            'inset 1.5px 1.5px 0 var(--cel-bevel-light), 0 2px 0 0 var(--cel-shadow)',
                        }
                      : undefined
                  }
                >
                  <span className={`shrink-0 ${active ? 'text-[var(--accent)]' : 'opacity-80'}`}>
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                  {tab.locked && tab.lockLabel ? (
                    <span className="hidden sm:inline-flex shrink-0 items-center rounded-md border border-white/25 bg-black/25 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-[#FAF4E8]/80">
                      {tab.lockLabel}
                    </span>
                  ) : tab.badge > 0 ? (
                    <span
                      className="inline-flex shrink-0 h-4 min-w-4 items-center justify-center rounded-full border-[1.5px] border-[var(--cel-ink)] bg-[#F4C549] px-1 font-mono-num text-[9px] font-black leading-none text-[#2A1E24]"
                    >
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {/* TAB 1: ACTIVE BRIEFS (Perforated Collector Brief Ledgers) */}
      {activeSection === 'briefs' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Active Styling Brief */}
          <CelLedgerShell
            title={`STYLING BRIEF · ${activeStyling.brief.clientName}`}
            className="flex flex-col"
            rightMeta={
              save.inventory.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSkipStylingBrief();
                  }}
                  title="Swap styling brief"
                  className="inline-flex items-center gap-1 rounded-lg border-[1.75px] border-[var(--cel-ink)] bg-[var(--cel-paper)] px-2 py-1 text-[10px] font-black text-[var(--text-ink)] hover:brightness-105 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Swap</span>
                </button>
              ) : undefined
            }
            footer={
              <div className="border-t-[2px] border-[var(--cel-ink)]/20 bg-[var(--cel-paper)] px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
                <VisualRewardPackPreview reward={activeStyling.brief.reward} />

                {activeStyling.isComplete ? (
                  <button
                    type="button"
                    data-tutorial-target="unbox-pack"
                    onClick={() => {
                      soundEngine.playPop();
                      onClaimStylingBrief(activeStyling.brief.reward);
                    }}
                    className="play-btn-pop inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#F4C549] px-4 py-2 text-xs font-black text-[#2A1E24] whitespace-nowrap cursor-pointer"
                    style={{ borderWidth: '2.5px', borderColor: 'var(--cel-ink)' }}
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>Claim Pack</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-tutorial-target="unbox-pack"
                    onClick={() => {
                      soundEngine.playClick();
                      onNavigateTab('dress');
                    }}
                    className="btn-boutique-primary whitespace-nowrap cursor-pointer"
                  >
                    <span>{save.inventory.length === 0 ? 'Style in Salon' : 'Dress Now'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            }
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--cel-ink)] text-white"
                  style={{
                    backgroundColor: activeStyling.brief.accentColor,
                    boxShadow:
                      'inset 1.5px 1.5px 0 rgba(255,255,255,0.4), 2px 2.5px 0 0 var(--cel-shadow)',
                  }}
                >
                  <Shirt className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-black text-[var(--text-ink)] leading-tight">
                    {activeStyling.brief.title}
                  </h2>
                  <p className="text-xs font-semibold text-[var(--text-muted)]">
                    {activeStyling.checks.filter((c) => c.met).length}/{activeStyling.checks.length} requirements met
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {activeStyling.checks.map((chk, idx) => (
                  <CelLedgerRow
                    key={idx}
                    spineColor={chk.met ? '#2F7D5C' : '#94A0AE'}
                    title={
                      <span className="flex items-center gap-2 text-xs sm:text-[13px] font-bold">
                        <span
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.75px] border-[var(--cel-ink)] ${
                            chk.met
                              ? 'bg-[#2F7D5C] text-white'
                              : 'bg-[var(--cel-paper-well)] text-transparent'
                          }`}
                        >
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </span>
                        <span>{chk.label}</span>
                      </span>
                    }
                    statusSlot={
                      chk.progressText ? (
                        <span
                          className={`inline-flex items-center rounded-full border-[1.75px] border-[var(--cel-ink)] px-2.5 py-0.5 font-mono-num text-[10px] font-black whitespace-nowrap ${
                            chk.met
                              ? 'bg-[#D8F3E5] text-[#14432B] dark:bg-[#194032] dark:text-[#7CE8B9]'
                              : 'bg-[var(--cel-paper-well)] text-[var(--text-ink)]'
                          }`}
                        >
                          {chk.progressText}
                        </span>
                      ) : chk.met ? (
                        <span className="inline-flex items-center rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#D8F3E5] px-2.5 py-0.5 text-[10px] font-black text-[#14432B] dark:bg-[#194032] dark:text-[#7CE8B9]">
                          DONE
                        </span>
                      ) : null
                    }
                  />
                ))}
              </div>
            </div>
          </CelLedgerShell>

          {/* Active Curation Brief (Reveals at Studio Lv.1) */}
          {curateUnlocked ? (
            <CelLedgerShell
              title="GALLERY BRIEF · CURIO CABINET"
              className="flex flex-col"
              rightMeta={
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSkipCurationChallenge();
                  }}
                  title="Swap gallery brief"
                  className="inline-flex items-center gap-1 rounded-lg border-[1.75px] border-[var(--cel-ink)] bg-[var(--cel-paper)] px-2 py-1 text-[10px] font-black text-[var(--text-ink)] hover:brightness-105 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Swap</span>
                </button>
              }
              footer={
                <div className="border-t-[2px] border-[var(--cel-ink)]/20 bg-[var(--cel-paper)] px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
                  <VisualRewardPackPreview reward={activeCuration.challenge.reward} />

                  {activeCuration.isComplete ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        onClaimCurationChallenge(activeCuration.challenge.reward);
                      }}
                      className="play-btn-pop inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#F4C549] px-4 py-2 text-xs font-black text-[#2A1E24] whitespace-nowrap cursor-pointer"
                      style={{ borderWidth: '2.5px', borderColor: 'var(--cel-ink)' }}
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>Claim Pack</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onNavigateTab('curate');
                      }}
                      className="btn-boutique-primary whitespace-nowrap cursor-pointer"
                    >
                      <span>Open Curate</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              }
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--cel-ink)] text-white"
                    style={{
                      backgroundColor: activeCuration.challenge.accentColor,
                      boxShadow:
                        'inset 1.5px 1.5px 0 rgba(255,255,255,0.4), 2px 2.5px 0 0 var(--cel-shadow)',
                    }}
                  >
                    <Archive className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-black text-[var(--text-ink)] leading-tight">
                      {activeCuration.challenge.title}
                    </h2>
                    <p className="text-xs font-semibold text-[var(--text-muted)]">
                      {activeCuration.checks.filter((c) => c.met).length}/{activeCuration.checks.length} requirements met
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {activeCuration.checks.map((chk, idx) => (
                    <CelLedgerRow
                      key={idx}
                      spineColor={chk.met ? '#2F7D5C' : '#94A0AE'}
                      title={
                        <span className="flex items-center gap-2 text-xs sm:text-[13px] font-bold">
                          <span
                            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.75px] border-[var(--cel-ink)] ${
                              chk.met
                                ? 'bg-[#2F7D5C] text-white'
                                : 'bg-[var(--cel-paper-well)] text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3" strokeWidth={3} />
                          </span>
                          <span>{chk.label}</span>
                        </span>
                      }
                      statusSlot={
                        chk.progressText ? (
                          <span
                            className={`inline-flex items-center rounded-full border-[1.75px] border-[var(--cel-ink)] px-2.5 py-0.5 font-mono-num text-[10px] font-black whitespace-nowrap ${
                              chk.met
                                ? 'bg-[#D8F3E5] text-[#14432B] dark:bg-[#194032] dark:text-[#7CE8B9]'
                                : 'bg-[var(--cel-paper-well)] text-[var(--text-ink)]'
                            }`}
                          >
                            {chk.progressText}
                          </span>
                        ) : chk.met ? (
                          <span className="inline-flex items-center rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#D8F3E5] px-2.5 py-0.5 text-[10px] font-black text-[#14432B] dark:bg-[#194032] dark:text-[#7CE8B9]">
                            DONE
                          </span>
                        ) : null
                      }
                    />
                  ))}
                </div>
              </div>
            </CelLedgerShell>
          ) : (
            <div className="cel-panel-canvas p-5 flex flex-col justify-between gap-4">
              <div className="relative z-10 space-y-3">
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[var(--cel-ink)] bg-[var(--cel-paper-well)] text-[var(--text-muted)]"
                    style={{ boxShadow: '2px 2.5px 0 0 var(--cel-shadow)' }}
                  >
                    <Lock className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="font-mono-num text-[11px] font-black text-[var(--accent)]">
                      Unlocks at Studio Lv.{STUDIO_FEATURE_UNLOCKS.curateTab}
                    </p>
                    <h2 className="font-display text-lg font-black text-[var(--text-ink)] leading-tight">
                      Gallery Briefs &amp; Curate
                    </h2>
                  </div>
                </div>
                <p className="text-xs font-medium text-[var(--text-muted)] leading-relaxed">
                  Finish styling briefs and discover items to unlock wooden shadowbox shelves and gallery display briefs.
                </p>
                <CelSegmentedBar
                  pct={Math.round((levelInfo.pointsInLevel / Math.max(1, levelInfo.pointsNeededForNext)) * 100)}
                  segments={6}
                  label={`${levelInfo.pointsInLevel}/${levelInfo.pointsNeededForNext} pts to Lv.1`}
                />
              </div>

              <div className="relative z-10 pt-3 border-t-2 border-dashed border-[var(--cel-paper-stitch)] flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveSection('level');
                  }}
                  className="btn-boutique-secondary whitespace-nowrap cursor-pointer"
                >
                  <span>View Reveals</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 1B: 14 HOBBY MINI-SERIES MILESTONES & BOOSTER PACKS */}
      {activeSection === 'hobbies' && (
        <section className="space-y-5">
          {/* Stitched Collector Summary Placard */}
          <div className="cel-panel-canvas p-4 sm:p-5">
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 max-w-2xl">
                <p className="text-xs font-extrabold text-[var(--accent)]">
                  14 Hobby Mini-Series · Milestone Unlocks
                </p>
                <h2 className="font-display text-lg sm:text-xl font-black text-[var(--text-ink)] leading-tight">
                  Unlock Hobby Foil Boosters &amp; Shelf Curios
                </h2>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Finish milestones to unlock each hobby mini-series in your Catalog &amp; Blind Boxes and rip a guaranteed 4-card Rare+ Foil Booster.
                </p>
              </div>
              <div
                className="inline-flex items-center gap-2 rounded-2xl border-[2.5px] border-[var(--cel-ink)] bg-[var(--cel-paper-well)] px-3.5 py-2 shrink-0"
                style={{ boxShadow: '2.5px 3px 0 0 var(--cel-shadow)' }}
              >
                <Compass className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span className="font-mono-num text-xs font-black text-[var(--text-ink)] whitespace-nowrap">
                  {unlockedHobbiesCount} / 14 Unlocked
                </span>
              </div>
            </div>
          </div>

          {HOBBY_TIER_SECTIONS.map((group) => {
            const items = evaluatedHobbyMissions.filter((h) => h.mission.tier === group.tier);
            return (
              <div key={group.tier} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                  <div>
                    <h3 className="font-display text-base font-black text-[var(--text-ink)]">
                      {group.label}
                    </h3>
                    <p className="text-xs font-medium text-[var(--text-muted)]">{group.subtitle}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {items.map(({ mission, current, target, isUnlocked, isReady, seriesName, totalItems }) => {
                    const pct = Math.min(100, Math.round((current / Math.max(1, target)) * 100));
                    const action = getHobbyMissionAction(mission.checkMetric);
                    const isDarkCard = isReady;

                    return (
                      <CelBox
                        key={mission.missionId}
                        rarity={isReady ? 'mythic' : isUnlocked ? 'uncommon' : 'rare'}
                        materialOverride={isReady ? 'metallic' : isUnlocked ? 'matte' : 'shiny'}
                        accentTheme={mission.themeColors}
                        interactive={false}
                        className="p-3"
                      >
                        <div className="flex flex-1 flex-col justify-between gap-3 p-1.5">
                          <div className="space-y-3">
                            {/* Top Row: Hand-Inked Hobby Foil Pack + Series Info */}
                            <div className="flex items-start gap-3">
                              <FoilBoosterPackThumb
                                seriesId={mission.seriesId}
                                size="xs"
                                count={mission.boosterCardCount}
                                minRarity="rare"
                                locked={!isUnlocked && !isReady}
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`text-[11px] font-extrabold truncate ${
                                      isDarkCard ? 'text-[#FBE39A]' : 'text-[var(--text-muted)]'
                                    }`}
                                  >
                                    {seriesName} · {totalItems} items
                                  </span>
                                  {isUnlocked ? (
                                    <span className="inline-flex items-center gap-1 font-mono-num text-[10px] font-black text-[#1E7B52] dark:text-[#7CE8B9] shrink-0">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      Unlocked
                                    </span>
                                  ) : (
                                    <span
                                      className={`font-mono-num text-[11px] font-black shrink-0 ${
                                        isDarkCard ? 'text-[#FBE39A]' : 'text-[var(--text-ink)]'
                                      }`}
                                    >
                                      {current}/{target}
                                    </span>
                                  )}
                                </div>

                                <h4
                                  className={`font-display text-base font-black leading-snug ${
                                    isDarkCard ? 'text-[#FAF5EA]' : 'text-[var(--text-ink)]'
                                  }`}
                                >
                                  {mission.title}
                                </h4>
                                <p
                                  className={`text-xs leading-relaxed ${
                                    isDarkCard ? 'text-[#FAF5EA]/82' : 'text-[var(--text-muted)]'
                                  }`}
                                >
                                  {mission.description}
                                </p>
                              </div>
                            </div>

                            {/* Segmented Dark-Track Collector Progress Bar */}
                            <CelSegmentedBar
                              pct={isUnlocked ? 100 : pct}
                              segments={6}
                              compact
                              variant={isUnlocked ? 'emerald' : isReady ? 'gold' : 'custom'}
                              customColors={mission.themeColors}
                              label={isUnlocked ? 'UNLOCKED' : isReady ? 'READY!' : `${pct}%`}
                            />
                          </div>

                          {/* Footer Action Row */}
                          <div
                            className={`pt-2.5 border-t-2 border-dashed flex flex-wrap items-center justify-between gap-2 ${
                              isDarkCard ? 'border-[#E6A826]/45' : 'border-[var(--cel-ink)]/20'
                            }`}
                          >
                            <span
                              className={`font-mono-num text-[11px] font-extrabold ${
                                isDarkCard ? 'text-[#FBE39A]' : 'text-[var(--text-ink)]'
                              }`}
                            >
                              {mission.boosterCardCount} Cards · Rare+
                            </span>

                            {isUnlocked ? (
                              onPreviewSeries ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playClick();
                                    onPreviewSeries(mission.seriesId);
                                  }}
                                  className="btn-boutique-secondary min-h-[38px] px-3 py-1.5 text-xs whitespace-nowrap cursor-pointer"
                                >
                                  <span>View Series</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <span className="text-[11px] font-black text-[#1E7B52] dark:text-[#7CE8B9]">
                                  Booster Claimed
                                </span>
                              )
                            ) : isReady ? (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playPop();
                                  onClaimHobbyMission(mission);
                                }}
                                className="play-btn-pop inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#F4C549] px-3.5 py-1.5 text-xs font-black text-[#2A1E24] whitespace-nowrap cursor-pointer"
                                style={{ borderWidth: '2px', borderColor: 'var(--cel-ink)' }}
                              >
                                <Gift className="w-3.5 h-3.5" />
                                <span>Claim Booster Pack</span>
                              </button>
                            ) : action.tab === 'missions' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  setActiveSection('briefs');
                                }}
                                className="btn-boutique-secondary min-h-[38px] px-3 py-1.5 text-xs whitespace-nowrap cursor-pointer"
                              >
                                <span>{action.label}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  onNavigateTab(action.tab);
                                }}
                                className="btn-boutique-secondary min-h-[38px] px-3 py-1.5 text-xs whitespace-nowrap cursor-pointer"
                              >
                                <span>{action.label}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </CelBox>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* TAB 2: EARNED-ONLY LUCKY WHEEL (Reveals at Studio Lv.2) */}
      {activeSection === 'packs' && (
        <div className="space-y-4">
          {wheelUnlocked ? (
            <BoutiqueLuckyWheel
              studioLevel={levelInfo.level}
              discoveredSet={discoveredSet}
              bonusSpins={bonusWheelSpins}
              feverPips={wheelFeverPips}
              lastFreeSpinAt={wheelLastFreeSpinAt}
              wheelBonusLuckPct={wheelBonusLuckPct}
              onConsumeSpin={onConsumeWheelSpin}
              onGrantBonusLuck={onGrantWheelLuck}
              onClaimWheelPack={onClaimWheelPack}
            />
          ) : (
            <section className="cel-panel-canvas p-6 sm:p-8 text-center">
              <div className="relative z-10 space-y-3.5 max-w-md mx-auto">
                <span
                  className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-[2.5px] border-[var(--cel-ink)] bg-[#342646] text-[#FBE39A]"
                  style={{
                    boxShadow:
                      'inset 2px 2px 0 #503D6A, 3px 4px 0 0 var(--cel-shadow)',
                  }}
                >
                  <Lock className="w-6 h-6" />
                </span>
                <div className="space-y-1">
                  <p className="font-mono-num text-xs font-black text-[var(--accent)]">
                    Unlocks at Studio Lv.{STUDIO_FEATURE_UNLOCKS.luckyWheel}
                  </p>
                  <h2 className="font-display text-xl font-black text-[var(--text-ink)]">
                    Lucky Wheel
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Complete styling &amp; gallery briefs to reach Studio Lv.{STUDIO_FEATURE_UNLOCKS.luckyWheel} and spin for rare foil packs.
                  </p>
                  {bonusWheelSpins > 0 && (
                    <div className="pt-1.5 flex items-center justify-center gap-2">
                      <SpinTokenCoinBadge count={bonusWheelSpins} />
                      <span className="text-xs font-black text-[#1E7B52] dark:text-[#7CE8B9]">
                        banked for unlock
                      </span>
                    </div>
                  )}
                </div>
                <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveSection('briefs');
                    }}
                    className="btn-boutique-primary whitespace-nowrap cursor-pointer"
                  >
                    <span>Complete Briefs</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveSection('level');
                    }}
                    className="btn-boutique-secondary whitespace-nowrap cursor-pointer"
                  >
                    <span>See Level Track</span>
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 3: MILESTONES / GOALS */}
      {activeSection === 'milestones' && (
        <section className="space-y-4">
          {/* Tactile Filter Bar */}
          <div className="cel-panel-canvas p-3.5 sm:p-4">
            <div className="relative z-10 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className="inline-flex items-center gap-1 rounded-xl border-2 border-[var(--cel-ink)] p-1"
                  style={{ backgroundColor: 'var(--cel-tray-channel)' }}
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'style', label: 'Style' },
                      { id: 'curate', label: 'Curate' },
                      { id: 'design', label: 'Design' },
                    ] as const
                  ).map((tab) => {
                    const isSelected = filter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setFilter(tab.id);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[1.75px] border-[var(--cel-ink)] bg-[var(--cel-paper)] text-[var(--text-ink)]'
                            : 'border-[1.75px] border-transparent text-[#FAF4E8]/80 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <span className="font-mono-num text-xs font-black text-[var(--text-ink)]">
                  {totalCompleted} completed
                </span>
              </div>

              {/* Tier Filter Strip (Progressive Level Reveals) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setTierFilter('all');
                  }}
                  className={`play-chip shrink-0 px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer ${
                    tierFilter === 'all'
                      ? 'border-[var(--cel-ink)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                      : 'border-[var(--cel-ink)]/65 bg-[var(--cel-paper-well)] text-[var(--text-ink)]'
                  }`}
                >
                  All Revealed
                </button>
                {MISSION_TIER_META.map((tm) => {
                  const unlockLv = MISSION_TIER_UNLOCK_LEVEL[tm.tier] ?? 0;
                  const locked = levelInfo.level < unlockLv;
                  const active = tierFilter === tm.tier;
                  return (
                    <button
                      key={tm.tier}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        soundEngine.playClick();
                        setTierFilter(tm.tier);
                      }}
                      className={`play-chip shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap ${
                        locked
                          ? 'border-[var(--cel-paper-stitch)] bg-[var(--bg-soft)] text-[var(--text-muted)] opacity-60 cursor-not-allowed'
                          : active
                            ? 'border-[var(--cel-ink)] bg-[var(--accent)] text-[var(--accent-contrast)] cursor-pointer'
                            : 'border-[var(--cel-ink)]/65 bg-[var(--cel-paper-well)] text-[var(--text-ink)] cursor-pointer'
                      }`}
                    >
                      {locked && <Lock className="w-3 h-3" />}
                      <span>
                        {tm.levelTag} · {tm.label}
                      </span>
                      {locked && <span className="font-mono-num text-[10px]">(Lv.{unlockLv})</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredMilestones.map(({ mission, progress, isClaimed, isReady }) => {
              const pct = Math.min(100, Math.round((progress.current / Math.max(1, progress.target)) * 100));
              const CatIcon =
                mission.category === 'curate'
                  ? Archive
                  : mission.category === 'design'
                    ? Palette
                    : Wand2;
              const tierMeta = MISSION_TIER_META.find((t) => t.tier === mission.tier);
              const isDarkCard = isReady;

              return (
                <CelBox
                  key={mission.id}
                  rarity={isReady ? 'mythic' : isClaimed ? 'uncommon' : 'common'}
                  materialOverride={isReady ? 'metallic' : 'matte'}
                  interactive={false}
                  className={`p-3.5 ${isClaimed ? 'opacity-85' : ''}`}
                >
                  <div className="flex flex-1 flex-col justify-between gap-3 p-1">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--cel-ink)] ${
                              isDarkCard
                                ? 'bg-[#F4C549] text-[#2A1E24]'
                                : isClaimed
                                  ? 'bg-[#2F7D5C] text-white'
                                  : 'bg-[var(--cel-paper-well)] text-[var(--accent)]'
                            }`}
                          >
                            <CatIcon className="w-4 h-4" />
                          </span>
                          <span
                            className={`text-[11px] font-extrabold capitalize whitespace-nowrap ${
                              isDarkCard ? 'text-[#FBE39A]' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {tierMeta ? `${tierMeta.levelTag} · ` : ''}
                            {mission.category}
                          </span>
                        </div>
                        {isClaimed ? (
                          <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-black text-[#1E7B52] dark:text-[#7CE8B9] shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Done
                          </span>
                        ) : (
                          <span
                            className={`font-mono-num text-xs font-black shrink-0 ${
                              isDarkCard ? 'text-[#FBE39A]' : 'text-[var(--text-ink)]'
                            }`}
                          >
                            {progress.current}/{progress.target}
                          </span>
                        )}
                      </div>

                      <div>
                        <h3
                          className={`font-display text-base font-black leading-snug ${
                            isDarkCard ? 'text-[#FAF5EA]' : 'text-[var(--text-ink)]'
                          }`}
                        >
                          {mission.title}
                        </h3>
                        <p
                          className={`text-xs mt-1 leading-relaxed ${
                            isDarkCard ? 'text-[#FAF5EA]/82' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {mission.description}
                        </p>
                      </div>

                      <CelSegmentedBar
                        pct={isClaimed ? 100 : pct}
                        segments={6}
                        compact
                        variant={isClaimed ? 'emerald' : isReady ? 'gold' : 'teal-gold'}
                        label={isClaimed ? 'DONE' : isReady ? 'CLAIM!' : `${pct}%`}
                      />
                    </div>

                    <div
                      className={`pt-2.5 border-t-2 border-dashed flex items-center justify-between gap-2 ${
                        isDarkCard ? 'border-[#E6A826]/45' : 'border-[var(--cel-ink)]/20'
                      }`}
                    >
                      <VisualRewardPackPreview
                        reward={mission.reward}
                        compact
                        darkSurface={isDarkCard}
                      />

                      {isClaimed ? (
                        <span className="font-mono-num text-[11px] font-black text-[#1E7B52] dark:text-[#7CE8B9] shrink-0">
                          Collected
                        </span>
                      ) : isReady ? (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPop();
                            onClaimMilestoneMission(mission.id, mission.reward);
                          }}
                          className="play-btn-pop inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#F4C549] px-3.5 py-1.5 text-xs font-black text-[#2A1E24] shrink-0 whitespace-nowrap cursor-pointer"
                          style={{ borderWidth: '2px', borderColor: 'var(--cel-ink)' }}
                        >
                          <Gift className="w-3.5 h-3.5" />
                          <span>Claim</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onNavigateTab(mission.actionTab);
                          }}
                          className="btn-boutique-secondary min-h-[38px] px-3 py-1.5 text-xs shrink-0 whitespace-nowrap cursor-pointer"
                        >
                          <span>{mission.actionLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </CelBox>
              );
            })}
          </div>

          {nextLockedTier && (
            <div className="rounded-2xl border-[2.5px] border-dashed border-[var(--cel-ink)]/65 bg-[var(--cel-paper)] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-xs text-[var(--text-muted)]">
                <Lock className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span>
                  <strong className="text-[var(--text-ink)]">
                    {nextLockedTier.levelTag} · {nextLockedTier.label}
                  </strong>{' '}
                  milestones reveal at{' '}
                  <strong className="text-[var(--accent)]">
                    Studio Lv.{MISSION_TIER_UNLOCK_LEVEL[nextLockedTier.tier]}
                  </strong>
                  .
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveSection('level');
                }}
                className="text-xs font-black text-[var(--accent)] hover:underline whitespace-nowrap cursor-pointer"
              >
                View Level Reveals →
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: STUDIO LEVEL TRACK & PROGRESSIVE REVEALS */}
      {activeSection === 'level' && (
        <CelLedgerShell
          title={`STUDIO LEVEL TRACK · LV.${levelInfo.level}`}
          rightMeta={`${levelInfo.points} PTS`}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-black text-[var(--text-ink)]">
                  {levelInfo.currentDef.title}
                </h2>
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  Earn Studio points from briefs, discovery, and goals to unlock new foil packs &amp; features.
                </p>
              </div>
            </div>

            {/* Collector Luck Meter */}
            <div
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border-[2.5px] border-[var(--cel-ink)] bg-[var(--cel-ledger-row)] px-4 py-3"
              style={{ boxShadow: '2.5px 3px 0 0 var(--cel-shadow)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--cel-ink)] bg-[#D8F3E5] dark:bg-[#194032]">
                  <GameIcon name="clover" size={22} />
                </span>
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-display text-sm font-black text-[var(--text-ink)]">
                    Collector Luck
                  </span>
                  <span className="rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#D8F3E5] px-2 py-0.5 font-mono-num text-[10px] font-black text-[#14432B] dark:bg-[#194032] dark:text-[#7CE8B9]">
                    +{luckInfo.totalLuckPct.toFixed(1)}%
                  </span>
                </div>
              </div>
              <div className="w-full sm:w-52 shrink-0">
                <CelSegmentedBar
                  pct={Math.max(4, luckInfo.luckBarPct)}
                  segments={8}
                  compact
                  variant="emerald"
                  label={`${Math.round(luckInfo.luckBarPct)}%`}
                />
              </div>
            </div>

            {/* 8-Level Interactive Enamel Progression Track */}
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {STUDIO_LEVELS.map((def) => {
                const reached = levelInfo.level >= def.level;
                const isCurrent = levelInfo.level === def.level;
                const isSelected = previewLevel === def.level;
                const hasUnclaimed =
                  reached && Boolean(def.reward) && !claimedLevelsSet.has(def.level);
                return (
                  <button
                    key={def.level}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setInspectedLevel(def.level);
                    }}
                    className={`min-h-[44px] rounded-xl border-[2.5px] px-2 py-2 text-center transition-all cursor-pointer ${
                      hasUnclaimed
                        ? 'border-[var(--cel-ink)] bg-[#F4C549] text-[#2A1E24]'
                        : isSelected
                          ? 'border-[var(--cel-ink)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                          : isCurrent
                            ? 'border-[var(--cel-ink)] bg-[var(--cel-paper)] text-[var(--text-ink)]'
                            : reached
                              ? 'border-[var(--cel-ink)] bg-[#D8F3E5] text-[#14432B] dark:bg-[#194032] dark:text-[#7CE8B9]'
                              : 'border-dashed border-[var(--cel-ink)]/55 bg-[var(--cel-paper-well)] text-[var(--text-muted)] hover:border-[var(--cel-ink)]'
                    }`}
                    style={{
                      boxShadow:
                        isSelected || hasUnclaimed || reached
                          ? 'inset 1.5px 1.5px 0 rgba(255,255,255,0.4), 2px 3px 0 0 var(--cel-shadow)'
                          : undefined,
                    }}
                  >
                    <div className="flex items-center justify-center gap-1 text-[11px] font-black whitespace-nowrap">
                      <span className="font-mono-num">Lv.{def.level}</span>
                      {hasUnclaimed ? (
                        <Gift className="w-3.5 h-3.5 shrink-0" />
                      ) : reached ? (
                        <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={3} />
                      ) : (
                        <Lock className="w-2.5 h-2.5 shrink-0 opacity-75" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Progressive Level Reveals Showcase Tray */}
            <div
              className="rounded-2xl border-[2.5px] border-[var(--cel-ink)] bg-[var(--cel-paper-well)] p-4 space-y-3"
              style={{
                boxShadow:
                  'inset 0 2px 0 rgba(255,255,255,0.38), inset 0 -2px 0 rgba(42,30,36,0.12)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="rounded-lg border-2 border-[var(--cel-ink)] px-2 py-0.5 font-mono-num text-[10px] font-black text-white"
                    style={{ backgroundColor: previewLevelDef.accentColor }}
                  >
                    Lv.{previewLevelDef.level}
                  </span>
                  <h3 className="font-display text-sm sm:text-base font-black text-[var(--text-ink)]">
                    {previewLevelDef.title}
                  </h3>
                </div>
                <span className="font-mono-num text-[11px] font-black text-[var(--text-muted)]">
                  {levelInfo.level >= previewLevelDef.level
                    ? 'Unlocked'
                    : `${Math.max(0, previewLevelDef.minPoints - levelInfo.points)} pts to unlock`}
                </span>
              </div>

              <LevelGoalItemsShowcase
                targetLevel={previewLevelDef.level}
                currentLevel={levelInfo.level}
                discoveredSet={discoveredSet}
              />

              <div className="flex flex-wrap gap-1.5">
                {previewHighlights.map((item, idx) => {
                  const unlocked = levelInfo.level >= previewLevelDef.level;
                  return (
                    <span
                      key={idx}
                      className={`inline-flex items-center gap-1.5 rounded-xl border-[1.75px] border-[var(--cel-ink)] px-2.5 py-1 text-[11px] font-extrabold ${
                        unlocked
                          ? 'bg-[#D8F3E5] text-[#14432B] dark:bg-[#194032] dark:text-[#7CE8B9]'
                          : 'bg-[var(--cel-ledger-row)] text-[var(--text-ink)]'
                      }`}
                    >
                      {unlocked ? (
                        <Check className="w-3 h-3 shrink-0" strokeWidth={3} />
                      ) : (
                        <Lock className="w-2.5 h-2.5 text-[var(--text-muted)] shrink-0" />
                      )}
                      <span>{item}</span>
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Upcoming Levels Roadmap */}
            {STUDIO_LEVELS.some((d) => d.level > levelInfo.level) && (
              <div className="space-y-2 pt-1">
                {STUDIO_LEVELS.filter((d) => d.level > levelInfo.level).map((def) => {
                  const isInspected = previewLevel === def.level;
                  return (
                    <button
                      key={def.level}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setInspectedLevel(def.level);
                      }}
                      className={`cel-ledger-row w-full text-left p-3 cursor-pointer space-y-2 ${
                        isInspected ? 'ring-2 ring-[var(--accent)]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-6 px-2 shrink-0 items-center justify-center rounded-lg border-[1.75px] border-[var(--cel-ink)] font-mono-num text-[10px] font-black text-white"
                            style={{ backgroundColor: def.accentColor }}
                          >
                            Lv.{def.level}
                          </span>
                          <span className="font-display text-xs sm:text-sm font-black text-[var(--text-ink)]">
                            {def.title}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-black text-[var(--text-muted)] shrink-0">
                          <Lock className="w-3 h-3" />
                          {Math.max(0, def.minPoints - levelInfo.points)} pts
                        </span>
                      </div>
                      <LevelGoalItemsShowcase
                        targetLevel={def.level}
                        currentLevel={levelInfo.level}
                        discoveredSet={discoveredSet}
                        compact
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Unclaimed Level-Up Packs (Gleaming Brushed-Gold Mythic Banners) */}
            {levelInfo.unclaimedLevelRewards.length > 0 && (
              <div className="pt-3 border-t-2 border-dashed border-[var(--cel-paper-stitch)] space-y-2.5">
                {levelInfo.unclaimedLevelRewards.map((def) =>
                  def.reward ? (
                    <CelBox
                      key={def.level}
                      rarity="mythic"
                      materialOverride="metallic"
                      interactive={false}
                      className="p-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-2 py-1">
                        <div className="flex items-center gap-3">
                          <VisualRewardPackPreview
                            reward={def.reward}
                            compact
                            includesSpinToken
                            darkSurface
                          />
                          <div>
                            <p className="font-mono-num text-[10px] font-black uppercase tracking-wider text-[#FBE39A]">
                              Level-Up Reward Ready
                            </p>
                            <p className="font-display text-sm font-black text-[#FAF5EA]">
                              Lv.{def.level} · {def.title}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPop();
                            onClaimStudioLevelReward(def.level, def.reward!);
                          }}
                          className="play-btn-pop inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#F4C549] px-4 py-2 text-xs font-black text-[#2A1E24] shrink-0 whitespace-nowrap cursor-pointer"
                          style={{ borderWidth: '2px', borderColor: 'var(--cel-ink)' }}
                        >
                          <Gift className="w-3.5 h-3.5" />
                          <span>Claim Lv.{def.level} Pack</span>
                        </button>
                      </div>
                    </CelBox>
                  ) : null
                )}
              </div>
            )}
          </div>
        </CelLedgerShell>
      )}

      {/* Always-visible Series Foil Pack Showcase Shelf to build treasure-hunt familiarity */}
      <SeriesPackShowcaseShelf
        studioLevel={levelInfo.level}
        discoveredSet={discoveredSet}
        claimedGrandPrizeIds={save.claimedSeriesGrandPrizeIds ?? []}
        onSelectSeries={onPreviewSeries}
        title="Series Packs"
      />
    </div>
  );
};
