import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Coins,
  Crown,
  Eye,
  Gift,
  Grid2x2,
  Home,
  Lock,
  PackageOpen,
  Recycle,
  RefreshCw,
  Sparkles,
  Tag,
  Ticket,
} from 'lucide-react';
import { COLLECTION_SERIES } from '../game/foilSeries';
import { CARD_VARIANT_META, getCatalogItem, RARITY_META, SERIES_CATALOG } from '../game/itemEngine';
import { getAllSeriesProgress } from '../game/seriesCatalog';
import {
  HOBBY_UNLOCK_MISSIONS,
  isHobbySeries,
  isHobbySeriesUnlocked,
} from '../game/hobbySeriesKit';
import {
  CapsuleSphereRoll,
  getMiniatureCardVariant,
  getMiniatureItem,
  getMiniatureSerial,
  getMiniSeriesCompletion,
  getMiniSeriesUnlockLevel,
  isMiniSeriesUnlocked,
  MINIATURE_SERIES_ORDER,
} from '../game/miniaturesCatalog';
import {
  DUP_SWAP_TARGET,
  DUP_TICKET_TARGET,
  DUP_TOKEN_TARGET,
  getDuplicateShardValue,
  isStudioFeatureUnlocked,
  STUDIO_FEATURE_UNLOCKS,
} from '../game/missionsEngine';
import { soundEngine } from '../game/soundEngine';
import {
  BINGO_LINES,
  evaluateBingoCard,
  RafflePrizeResult,
  UnifiedDuplicateSummary,
} from '../game/treasureStoryEngine';
import {
  BingoCardState,
  BingoGoalKind,
  CatalogItem,
  CollectionId,
  OwnedMiniature,
  ThriftBinSpot,
} from '../game/types';
import { FoilCard } from './FoilCard';
import { FoilBoosterPackThumb } from './FoilSeriesPackVisual';
import { ItemIllustration } from './ItemIllustration';
import { MiniatureArtwork } from './MiniatureArtwork';

export type HuntSubTab = 'thrift' | 'capsules' | 'claw' | 'bingo';

interface HuntArcadeHubViewProps {
  activeSubTab: HuntSubTab;
  onChangeSubTab: (sub: HuntSubTab) => void;
  arcadeTokens: number;
  raffleTickets: number;
  bingoWildStamps: number;
  luckBonusPct: number;
  discoveredSet: Set<string>;
  discoveredMiniSet: Set<string>;
  thriftBin: ThriftBinSpot[];
  freeThriftRestockAvailable: boolean;
  freeCapsuleCrankAvailable: boolean;
  clawPityCount: number;
  bingoCard: BingoCardState;
  duplicateSummary: UnifiedDuplicateSummary;
  onBrushThriftSpot: (spotId: string) => void;
  onRestoreThriftSpot: (spot: ThriftBinSpot) => {
    item: CatalogItem;
    instanceId?: string;
    isNew: boolean;
    isVault: boolean;
  } | null;
  onTradeDuplicateItem?: (
    instanceId: string,
    option: 'swap' | 'tokens' | 'tickets'
  ) => {
    ok: boolean;
    label: string;
    swappedItem?: { catalogId: string; instanceId: string };
  } | null;
  onRestockThriftBin: (useFree: boolean) => void;
  onCrankCapsuleMachine: (
    useFree: boolean,
    targetSeriesId?: CollectionId | 'any'
  ) => CapsuleSphereRoll | null;
  onFinishClawGrab: (outcome: {
    won: boolean;
    prizeKind?: 'vault' | 'mini' | 'plush';
    catalogId?: string;
    mini?: OwnedMiniature;
  }) => void;
  onSpendClawToken: () => boolean;
  onRollClawPrize: (kind: 'vault' | 'mini' | 'plush') => {
    catalogId?: string;
    mini?: OwnedMiniature;
  };
  onStampBingoTile: (tileId: string) => void;
  onUseWildStampOnTile: (tileId: string) => void;
  onClaimBingoLine: (lineId: string) => void;
  onClaimBingoBlackout: () => { catalogId: string } | null;
  onSpinRaffle: (count: 1 | 5) => RafflePrizeResult[];
  onRecycleAllToTokens: () => void;
  onCraftWildStamp: () => void;
  onJumpToDollhouse: () => void;
  onQuickWearItem: (catalogId: string) => void;
  studioLevel?: number;
  dupMeters?: {
    tokenShards: number;
    swapShards: number;
    ticketShards: number;
  };
  claimedMiniSeriesGrandPrizeIds?: CollectionId[];
  onClaimMiniSeriesGrandPrize?: (seriesId: CollectionId) => void;
  unlockedHobbySeriesIds?: string[];
  claimedSeriesGrandPrizeIds?: string[];
  onOpenHobbyBlindBox?: (seriesId: string, useChaseRadar?: boolean) => void;
  onClaimSeriesGrandPrize?: (seriesId: string) => void;
  onPreviewSeries?: (kind: 'clothing' | 'miniature', seriesId: string) => void;
  onInspectMiniature?: (mini: OwnedMiniature) => void;
  onNavigateToMissions?: () => void;
}

interface ClawCabinetTarget {
  id: string;
  xPct: number;
  yPct: number;
  kind: 'vault' | 'mini' | 'plush';
  color: string;
  accent: string;
  label: string;
}

const CLAW_TARGETS: ClawCabinetTarget[] = [
  { id: 'ct1', xPct: 16, yPct: 74, kind: 'plush', color: '#D98E4E', accent: '#FCE2C2', label: 'Plush' },
  { id: 'ct2', xPct: 32, yPct: 78, kind: 'mini', color: '#42A89F', accent: '#CCFBF1', label: 'Mini' },
  { id: 'ct3', xPct: 48, yPct: 73, kind: 'vault', color: '#9F2B40', accent: '#F3C96B', label: 'Vault' },
  { id: 'ct4', xPct: 65, yPct: 77, kind: 'mini', color: '#E5B44B', accent: '#FFF3C4', label: 'Gold' },
  { id: 'ct5', xPct: 82, yPct: 74, kind: 'plush', color: '#3B82F6', accent: '#DBEAFE', label: 'Plush' },
];

const BINGO_ICON_COLORS: Record<BingoGoalKind, string> = {
  thriftDig: '#B45309',
  capsulePop: '#0F766E',
  clawPlay: '#0F766E',
  dollhousePlace: '#26676C',
  recycleDup: '#15803D',
  vaultFind: '#9F2B40',
  saveLook: '#6D28D9',
  raffleSpin: '#CA8A04',
};

export const HuntArcadeHubView: React.FC<HuntArcadeHubViewProps> = ({
  activeSubTab,
  onChangeSubTab,
  arcadeTokens,
  raffleTickets,
  bingoWildStamps,
  luckBonusPct,
  discoveredSet,
  discoveredMiniSet,
  thriftBin,
  freeThriftRestockAvailable,
  freeCapsuleCrankAvailable,
  clawPityCount,
  bingoCard,
  duplicateSummary,
  onBrushThriftSpot,
  onRestoreThriftSpot,
  onTradeDuplicateItem,
  onRestockThriftBin,
  onCrankCapsuleMachine,
  onFinishClawGrab,
  onSpendClawToken,
  onRollClawPrize,
  onStampBingoTile,
  onUseWildStampOnTile,
  onClaimBingoLine,
  onClaimBingoBlackout,
  onSpinRaffle,
  onRecycleAllToTokens,
  onCraftWildStamp,
  onJumpToDollhouse,
  onQuickWearItem,
  studioLevel = 7,
  dupMeters = { tokenShards: 0, swapShards: 0, ticketShards: 0 },
  claimedMiniSeriesGrandPrizeIds = [],
  onClaimMiniSeriesGrandPrize,
  unlockedHobbySeriesIds = [],
  claimedSeriesGrandPrizeIds = [],
  onOpenHobbyBlindBox,
  onClaimSeriesGrandPrize,
  onPreviewSeries,
  onInspectMiniature,
  onNavigateToMissions,
}) => {
  const miniPacksUnlocked = isStudioFeatureUnlocked('miniPacks', studioLevel);
  const clawUnlocked = isStudioFeatureUnlocked('clawMachine', studioLevel);
  const bingoUnlocked = isStudioFeatureUnlocked('bingoRaffle', studioLevel);

  // --- THRIFT BIN STATE ---
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [restoredReveal, setRestoredReveal] = useState<{
    item: CatalogItem;
    instanceId?: string;
    isNew: boolean;
    isVault: boolean;
    year: string;
    note: string;
    tradedLabel?: string;
  } | null>(null);

  // --- MINI SERIES & HOBBY BLIND BOX STATE ---
  const [cranking, setCranking] = useState(false);
  const [selectedMiniSeries, setSelectedMiniSeries] = useState<CollectionId | 'any'>('any');
  const [lastMiniPackRoll, setLastMiniPackRoll] = useState<CapsuleSphereRoll | null>(null);
  const [selectedHobbySeriesId, setSelectedHobbySeriesId] = useState<string>(
    () => unlockedHobbySeriesIds[0] ?? HOBBY_UNLOCK_MISSIONS[0]?.seriesId ?? 'series_hobby_pizza'
  );

  const hobbySeriesList = useMemo(
    () =>
      getAllSeriesProgress(
        SERIES_CATALOG,
        Array.from(discoveredSet),
        claimedSeriesGrandPrizeIds
      ).filter((p) => isHobbySeries(p.seriesId)),
    [discoveredSet, claimedSeriesGrandPrizeIds]
  );

  useEffect(() => {
    if (
      unlockedHobbySeriesIds.length > 0 &&
      !unlockedHobbySeriesIds.includes(selectedHobbySeriesId)
    ) {
      setSelectedHobbySeriesId(unlockedHobbySeriesIds[0]);
    }
  }, [unlockedHobbySeriesIds, selectedHobbySeriesId]);

  // --- CLAW MACHINE STATE ---
  const [clawX, setClawX] = useState(50);
  const [clawPhase, setClawPhase] = useState<
    'IDLE' | 'DESCENDING' | 'GRABBING' | 'LIFTING' | 'RESOLVED'
  >('IDLE');
  const [clawY, setClawY] = useState(14);
  const [grabbedTarget, setGrabbedTarget] = useState<ClawCabinetTarget | null>(null);
  const [clawOutcome, setClawOutcome] = useState<{
    won: boolean;
    catalogId?: string;
    mini?: OwnedMiniature;
    slipTicket?: boolean;
  } | null>(null);
  const moveDirRef = useRef<-1 | 0 | 1>(0);
  const clawTimersRef = useRef<number[]>([]);

  // --- BINGO & RAFFLE STATE ---
  const [wildMode, setWildMode] = useState(false);
  const [drumSpinning, setDrumSpinning] = useState(false);
  const [raffleResults, setRaffleResults] = useState<RafflePrizeResult[]>([]);
  const [blackoutRewardId, setBlackoutRewardId] = useState<string | null>(null);

  const bingoEval = useMemo(() => evaluateBingoCard(bingoCard), [bingoCard]);
  const selectedSpot = useMemo(
    () => thriftBin.find((s) => s.id === selectedSpotId && !s.excavated) ?? null,
    [thriftBin, selectedSpotId]
  );
  const remainingBinCount = useMemo(
    () => thriftBin.filter((s) => !s.excavated).length,
    [thriftBin]
  );

  // Smooth crane motion loop
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      if (moveDirRef.current !== 0 && clawPhase === 'IDLE') {
        setClawX((prev) => Math.max(12, Math.min(88, prev + moveDirRef.current * 1.15)));
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [clawPhase]);

  // Keyboard support for Claw Machine
  useEffect(() => {
    if (activeSubTab !== 'claw') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') moveDirRef.current = -1;
      if (e.key === 'ArrowRight') moveDirRef.current = 1;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') moveDirRef.current = 0;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      moveDirRef.current = 0;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeSubTab]);

  // Cleanup claw timers on unmount
  useEffect(() => {
    return () => {
      clawTimersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const handleThriftSpotClick = (spot: ThriftBinSpot) => {
    if (spot.excavated) return;
    if (spot.depth > 0) {
      soundEngine.playFabricRustle();
      onBrushThriftSpot(spot.id);
      return;
    }
    soundEngine.playClick();
    setSelectedSpotId(spot.id);
    setRestoredReveal(null);
  };

  const handleRestoreClick = () => {
    if (!selectedSpot) return;
    soundEngine.playRestoreSparkle();
    const res = onRestoreThriftSpot(selectedSpot);
    if (res) {
      setRestoredReveal({
        ...res,
        year: selectedSpot.provenanceYear,
        note: selectedSpot.provenanceNote,
      });
      setSelectedSpotId(null);
    }
  };

  const handleCrankClick = () => {
    if (cranking) return;
    const useFree = freeCapsuleCrankAvailable;
    if (!useFree && arcadeTokens < 3) return;
    soundEngine.playBrassCrank();
    setCranking(true);
    window.setTimeout(() => {
      const roll = onCrankCapsuleMachine(useFree, selectedMiniSeries);
      setCranking(false);
      if (roll) {
        setLastMiniPackRoll(roll);
      }
    }, 280);
  };

  const handleDropClaw = () => {
    if (clawPhase !== 'IDLE') return;
    if (!onSpendClawToken()) return;
    soundEngine.playClawWhir();
    setClawOutcome(null);
    setGrabbedTarget(null);
    setClawPhase('DESCENDING');
    setClawY(66);

    const nearest = CLAW_TARGETS.reduce((best, t) =>
      Math.abs(t.xPct - clawX) < Math.abs(best.xPct - clawX) ? t : best
    );
    const dist = Math.abs(nearest.xPct - clawX);
    const accuracyBonus = Math.max(0, 1 - dist / 18) * 0.42;
    const luckScale = Math.min(0.2, luckBonusPct / 250);
    const guaranteed = clawPityCount >= 4;
    const winChance = guaranteed ? 1 : Math.min(0.92, 0.34 + accuracyBonus + luckScale);
    const won = dist <= 15 && Math.random() < winChance;

    const t1 = window.setTimeout(() => {
      setClawPhase('GRABBING');
      if (dist <= 15) setGrabbedTarget(nearest);
    }, 520);

    const t2 = window.setTimeout(() => {
      setClawPhase('LIFTING');
      setClawY(14);
      if (!won) {
        // Dramatic near-miss slip halfway up!
        const tSlip = window.setTimeout(() => {
          setGrabbedTarget(null);
        }, 280);
        clawTimersRef.current.push(tSlip);
      }
    }, 900);

    const t3 = window.setTimeout(() => {
      setClawPhase('RESOLVED');
      soundEngine.playClawGrab(won);
      if (won) {
        const prize = onRollClawPrize(nearest.kind);
        setClawOutcome({ won: true, ...prize });
        onFinishClawGrab({ won: true, prizeKind: nearest.kind, ...prize });
      } else {
        setClawOutcome({ won: false, slipTicket: true });
        onFinishClawGrab({ won: false });
      }
    }, 1520);

    clawTimersRef.current.push(t1, t2, t3);
  };

  const handleRaffleSpin = (count: 1 | 5) => {
    if (drumSpinning || raffleTickets < count) return;
    soundEngine.playRaffleSpin();
    setDrumSpinning(true);
    setRaffleResults([]);
    window.setTimeout(() => {
      const prizes = onSpinRaffle(count);
      setRaffleResults(prizes);
      setDrumSpinning(false);
    }, 580);
  };

  const bingoAlertCount =
    bingoEval.readyToStampCount +
    bingoEval.claimableLines.length +
    (bingoEval.isBlackoutReady ? 1 : 0);

  return (
    <div className="space-y-4">
      {/* Unified Sub-Bar + Compact Arcade Wallet Strip */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5"
        style={{
          background: 'var(--bg-card)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-soft)',
        }}
      >
        {/* Consistent Icon Sub-Bar with Progressive Studio Level Locks */}
        <div
          className="flex flex-wrap items-center gap-1 rounded-xl p-1"
          style={{ background: 'var(--bg-soft)' }}
        >
          {(
            [
              {
                id: 'thrift',
                label: 'Thrift Bins',
                icon: Tag,
                badge: freeThriftRestockAvailable ? 1 : 0,
                unlocked: true,
                unlockLevel: STUDIO_FEATURE_UNLOCKS.huntTab,
              },
              {
                id: 'capsules',
                label: 'Mini Packs',
                icon: PackageOpen,
                badge: miniPacksUnlocked && freeCapsuleCrankAvailable ? 1 : 0,
                unlocked: miniPacksUnlocked,
                unlockLevel: STUDIO_FEATURE_UNLOCKS.miniPacks,
              },
              {
                id: 'claw',
                label: 'Claw Machine',
                icon: Gift,
                badge: 0,
                unlocked: clawUnlocked,
                unlockLevel: STUDIO_FEATURE_UNLOCKS.clawMachine,
              },
              {
                id: 'bingo',
                label: 'Bingo & Raffle',
                icon: Grid2x2,
                badge: bingoUnlocked ? bingoAlertCount : 0,
                unlocked: bingoUnlocked,
                unlockLevel: STUDIO_FEATURE_UNLOCKS.bingoRaffle,
              },
            ] as const
          ).map((sub) => {
            const Icon = sub.unlocked ? sub.icon : Lock;
            const active = activeSubTab === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onChangeSubTab(sub.id);
                }}
                className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                  !sub.unlocked && !active ? 'opacity-65 hover:opacity-95' : ''
                }`}
                style={{
                  background: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--accent-contrast)' : 'var(--text-ink)',
                }}
              >
                <Icon size={14} />
                <span>{sub.label}</span>
                {!sub.unlocked && (
                  <span
                    className="rounded px-1 py-0.5 font-mono text-[9px] font-black"
                    style={{
                      background: active ? 'rgba(255,255,255,0.2)' : 'var(--bg-card)',
                      color: active ? '#FFFFFF' : 'var(--text-muted)',
                    }}
                  >
                    Lv.{sub.unlockLevel}
                  </span>
                )}
                {sub.unlocked && sub.badge > 0 && (
                  <span
                    className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[10px] font-extrabold tabular-nums"
                    style={{
                      background: active ? '#FEF3C7' : '#D97706',
                      color: active ? '#78350F' : '#FFFFFF',
                    }}
                  >
                    {sub.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Clean Unboxed Resource Strip + 1-Tap Duplicate Recycle */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
          <div className="flex items-center gap-3 font-mono tabular-nums" style={{ color: 'var(--text-ink)' }}>
            <span className="inline-flex items-center gap-1">
              <Coins size={14} className="text-amber-600" />
              {arcadeTokens} <span className="font-sans text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>Tokens</span>
            </span>
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            <span className="inline-flex items-center gap-1">
              <Ticket size={14} className="text-amber-600" />
              {raffleTickets} <span className="font-sans text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>Tickets</span>
            </span>
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            <span className="inline-flex items-center gap-1">
              <Sparkles size={14} className="text-emerald-600" />
              {bingoWildStamps} <span className="font-sans text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>Stamps</span>
            </span>
          </div>

          {duplicateSummary.totalSpareCount > 0 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playCoin();
                onRecycleAllToTokens();
              }}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-transform active:scale-95 cursor-pointer"
              style={{
                background: 'var(--success-soft)',
                borderColor: 'var(--success)',
                color: 'var(--success-text)',
              }}
            >
              <Recycle size={14} />
              <span>
                Recycle {duplicateSummary.totalSpareCount} → +{duplicateSummary.estimatedTokenYield}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: RUMMAGE THRIFT BINS                                        */}
      {/* ===================================================================== */}
      {activeSubTab === 'thrift' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Layered Rummage Crate Canvas */}
          <div
            className="rounded-2xl border-2 p-4 lg:col-span-8"
            style={{
              background: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold" style={{ color: 'var(--text-ink)' }}>
                  Clara’s Rummage Bin
                </h2>
                <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  · {remainingBinCount}/12 left
                </span>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-stone-400" /> Paper
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-500" /> Satin
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-700" /> Wax Vault
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playFabricRustle();
                    onRestockThriftBin(freeThriftRestockAvailable);
                    setSelectedSpotId(null);
                    setRestoredReveal(null);
                  }}
                  disabled={!freeThriftRestockAvailable && arcadeTokens < 2}
                  className="ml-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition-all disabled:opacity-40 cursor-pointer"
                  style={{
                    background: freeThriftRestockAvailable ? 'var(--accent)' : 'var(--bg-soft)',
                    color: freeThriftRestockAvailable ? 'var(--accent-contrast)' : 'var(--text-ink)',
                  }}
                >
                  <RefreshCw size={13} />
                  <span>{freeThriftRestockAvailable ? 'Free Fresh Bin' : 'New Bin · 2 Tokens'}</span>
                </button>
              </div>
            </div>

            {/* Tactile Wooden Bin Arena */}
            <div
              className="relative h-[360px] w-full overflow-hidden rounded-xl border-2 select-none"
              style={{
                background:
                  'radial-gradient(circle at 50% 42%, #8A6242 0%, #63442C 68%, #472F1E 100%)',
                borderColor: '#3B2516',
                boxShadow: 'inset 0 12px 28px rgba(0,0,0,0.38)',
              }}
            >
              {/* Wood slat lines */}
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, transparent 0px, transparent 58px, #24150B 58px, #24150B 60px)',
                }}
              />

              {thriftBin.map((spot) => {
                if (spot.excavated) return null;
                const isSelected = selectedSpotId === spot.id;
                const isUncovered = spot.depth === 0;
                const tagColor =
                  spot.tagTier === 'waxSeal'
                    ? '#9F2B40'
                    : spot.tagTier === 'satin'
                      ? '#D97706'
                      : '#78716C';
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => handleThriftSpotClick(spot)}
                    aria-label={isUncovered ? 'Inspect vintage find' : 'Brush fabric aside'}
                    className="group absolute -translate-x-1/2 -translate-y-1/2 transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer"
                    style={{
                      left: `${spot.xPct}%`,
                      top: `${spot.yPct}%`,
                      zIndex: isSelected ? 30 : 20 - spot.depth * 4,
                      transform: `translate(-50%, -50%) rotate(${spot.rotDeg}deg) scale(${isSelected ? 1.09 : 1})`,
                    }}
                  >
                    {/* Folded garment swatch bundle */}
                    <div
                      className="relative flex h-20 w-24 items-center justify-center rounded-xl border-2 transition-shadow"
                      style={{
                        background:
                          spot.depth > 0
                            ? `linear-gradient(135deg, ${spot.swatchHex}CC 0%, #3E332C 100%)`
                            : `linear-gradient(135deg, ${spot.swatchHex} 0%, ${spot.accentHex}55 100%)`,
                        borderColor: isSelected ? '#FEF08A' : '#1E1A1D',
                        boxShadow: isSelected
                          ? '0 0 0 3px #F59E0B, 0 8px 16px rgba(0,0,0,0.4)'
                          : '0 4px 0 rgba(20,16,12,0.55)',
                      }}
                    >
                      {/* Fabric fold crease lines */}
                      <div
                        className="pointer-events-none absolute inset-x-2 top-3 h-1 rounded-full opacity-35"
                        style={{ background: '#FFFFFF' }}
                      />
                      {spot.depth > 0 ? (
                        <div className="flex flex-col items-center">
                          <span className="rounded-md bg-black/55 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-100">
                            Dig ×{spot.depth}
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-1">
                          <Tag size={18} className="text-white drop-shadow" />
                          <span className="rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            Inspect
                          </span>
                        </div>
                      )}

                      {/* Peeking Hang Tag Clue */}
                      <div
                        className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#1E1A1D] shadow-md"
                        style={{ background: tagColor }}
                      >
                        {spot.tagTier === 'waxSeal' ? (
                          <Crown size={13} className="text-amber-200" />
                        ) : spot.tagTier === 'satin' ? (
                          <Sparkles size={13} className="text-amber-100" />
                        ) : (
                          <Tag size={12} className="text-stone-100" />
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}

              {remainingBinCount === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/45 text-white">
                  <Sparkles size={28} className="text-amber-300" />
                  <p className="font-display text-lg font-bold">Bin Cleared</p>
                  <button
                    type="button"
                    onClick={() => onRestockThriftBin(freeThriftRestockAvailable)}
                    disabled={!freeThriftRestockAvailable && arcadeTokens < 2}
                    className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 disabled:opacity-40 cursor-pointer"
                  >
                    {freeThriftRestockAvailable ? 'Restock Free Bin' : 'Restock · 2 Tokens'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right: Inspection & Restore Bench */}
          <div
            className="flex flex-col justify-between rounded-2xl border-2 p-4 lg:col-span-4"
            style={{
              background: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-base font-bold" style={{ color: 'var(--text-ink)' }}>
                  Restore Bench
                </h3>
                <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Tap bin → Restore
                </span>
              </div>

              {selectedSpot ? (
                <div
                  className="flex flex-col items-center rounded-xl border-2 p-4 text-center"
                  style={{
                    background: 'var(--bg-soft)',
                    borderColor:
                      selectedSpot.tagTier === 'waxSeal' ? '#9F2B40' : 'var(--border-strong)',
                  }}
                >
                  <div
                    className="mb-3 flex h-28 w-28 items-center justify-center rounded-2xl border-2"
                    style={{
                      background: selectedSpot.swatchHex,
                      borderColor: '#1E1A1D',
                    }}
                  >
                    {selectedSpot.tagTier === 'waxSeal' ? (
                      <Crown size={40} className="text-amber-200 drop-shadow" />
                    ) : (
                      <Tag size={38} className="text-white/90 drop-shadow" />
                    )}
                  </div>
                  <div className="font-mono text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                    {selectedSpot.tagTier === 'waxSeal'
                      ? 'Wax-Seal Vault Tag'
                      : selectedSpot.tagTier === 'satin'
                        ? 'Gold Satin Vintage Tag'
                        : 'Craft Thrift Tag'}{' '}
                    · {selectedSpot.provenanceYear}
                  </div>
                  <button
                    type="button"
                    onClick={handleRestoreClick}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition-transform active:scale-95 cursor-pointer"
                    style={{
                      background:
                        selectedSpot.tagTier === 'waxSeal' ? '#9F2B40' : 'var(--accent)',
                      color: '#FFFFFF',
                    }}
                  >
                    <Sparkles size={16} />
                    <span>Steam & Restore</span>
                  </button>
                </div>
              ) : restoredReveal ? (
                <div
                  className="flex flex-col items-center rounded-xl border-2 p-4 text-center"
                  style={{
                    background: 'var(--bg-soft)',
                    borderColor: RARITY_META[restoredReveal.item.rarity].borderColor,
                  }}
                >
                  <div className="mb-1 flex items-center gap-2 text-[11px] font-bold">
                    <span style={{ color: RARITY_META[restoredReveal.item.rarity].color }}>
                      {RARITY_META[restoredReveal.item.rarity].label}
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>·</span>
                    <span style={{ color: restoredReveal.isNew ? '#15803D' : '#B45309' }}>
                      {restoredReveal.isNew ? 'NEW' : 'DUPLICATE'}
                    </span>
                    {restoredReveal.isVault && (
                      <>
                        <span style={{ color: 'var(--text-muted)' }}>·</span>
                        <span className="text-amber-700 dark:text-amber-400">VAULT</span>
                      </>
                    )}
                  </div>

                  <div className="my-2 flex h-28 w-28 items-center justify-center rounded-xl bg-white/80 p-2 dark:bg-slate-900/60">
                    <ItemIllustration item={restoredReveal.item} size={92} />
                  </div>

                  <div className="font-display text-sm font-bold" style={{ color: 'var(--text-ink)' }}>
                    {restoredReveal.item.name}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {restoredReveal.year} · {restoredReveal.note}
                  </div>

                  {restoredReveal.tradedLabel && (
                    <div className="mt-2.5 w-full rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                      ⇄ {restoredReveal.tradedLabel}
                    </div>
                  )}

                  {!restoredReveal.isNew &&
                    !restoredReveal.tradedLabel &&
                    restoredReveal.instanceId &&
                    onTradeDuplicateItem && (() => {
                      const gain = getDuplicateShardValue(restoredReveal.item.rarity);
                      return (
                      <div className="mt-3 w-full space-y-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2">
                        <div className="flex items-center justify-between px-0.5 text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                          <span className="flex items-center gap-1">
                            <ArrowLeftRight size={11} />
                            <span>Trade Dup (+{gain}pt)</span>
                          </span>
                          <span className="font-mono">8pt = 1 Token</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              {
                                id: 'swap',
                                label:
                                  dupMeters.swapShards + gain >= DUP_SWAP_TARGET
                                    ? 'Swap Now!'
                                    : `Swap ${dupMeters.swapShards}/${DUP_SWAP_TARGET}`,
                                bg: '#7C3AED',
                              },
                              {
                                id: 'tokens',
                                label:
                                  dupMeters.tokenShards + gain >= DUP_TOKEN_TARGET
                                    ? '+1 Token!'
                                    : `Tok ${dupMeters.tokenShards}/${DUP_TOKEN_TARGET}`,
                                bg: '#D97706',
                              },
                              {
                                id: 'tickets',
                                label:
                                  dupMeters.ticketShards + gain >= DUP_TICKET_TARGET
                                    ? '+1 Tix!'
                                    : `Tix ${dupMeters.ticketShards}/${DUP_TICKET_TARGET}`,
                                bg: '#0F766E',
                              },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                const res = onTradeDuplicateItem(
                                  restoredReveal.instanceId!,
                                  opt.id
                                );
                                if (!res || !res.ok) return;
                                if (opt.id === 'swap' && res.swappedItem) {
                                  soundEngine.playReveal('rare');
                                  setRestoredReveal({
                                    ...restoredReveal,
                                    item: getCatalogItem(res.swappedItem.catalogId),
                                    instanceId: res.swappedItem.instanceId,
                                    isNew: true,
                                    tradedLabel: res.label,
                                  });
                                } else {
                                  soundEngine.playCoin();
                                  setRestoredReveal({
                                    ...restoredReveal,
                                    tradedLabel: res.label,
                                  });
                                }
                              }}
                              className="rounded-lg px-1 py-1.5 text-[10px] font-extrabold text-white transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                              style={{ background: opt.bg }}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      );
                    })()}

                  <div className="mt-3 flex w-full gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        onQuickWearItem(restoredReveal.item.catalogId);
                      }}
                      className="flex-1 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer"
                      style={{
                        background: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      Wear
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className="flex h-60 flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}
                >
                  <Tag size={28} className="mb-2 opacity-50" />
                  <div className="text-xs font-bold">Dig bundles to expose tags</div>
                  <div className="mt-1 font-mono text-[11px] opacity-80">
                    Crimson wax seals = Thrift Vault
                  </div>
                </div>
              )}
            </div>

            <div
              className="mt-3 flex items-center justify-between border-t pt-2.5 font-mono text-[11px] tabular-nums"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
            >
              <span>Vault Discovered</span>
              <span className="font-bold" style={{ color: 'var(--text-ink)' }}>
                {
                  Array.from(discoveredSet).filter((id) => id.startsWith('tv_')).length
                }
                /24
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: MINI SERIES FOIL PACKS & HOBBY BLIND BOXES                 */}
      {/* ===================================================================== */}
      {activeSubTab === 'capsules' && (
        <div className="space-y-4">
          {/* HOBBY MINI-SERIES BLIND BOXES + CHASE RADAR */}
          {hobbySeriesList.length > 0 && (
            <section
              className="rounded-2xl border-2 p-4 space-y-3"
              style={{
                background: 'var(--bg-card)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold" style={{ color: 'var(--text-ink)' }}>
                    Hobby Mini-Series Blind Boxes
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Rip 3-card Blind Boxes for unlocked hobbies or engage Chase Radar for guaranteed Epic/Mythic hits.
                  </p>
                </div>
                <span className="rounded-lg bg-[var(--bg-soft)] px-2.5 py-1 font-mono text-xs font-bold" style={{ color: 'var(--text-ink)' }}>
                  {unlockedHobbySeriesIds.length}/14 Unlocked
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
                {hobbySeriesList.map((prog) => {
                  const unlocked = isHobbySeriesUnlocked(prog.seriesId, unlockedHobbySeriesIds);
                  const active = selectedHobbySeriesId === prog.seriesId;
                  const [c1, c2] = prog.themeColors ?? ['#0F766E', '#D97706'];
                  return (
                    <button
                      key={prog.seriesId}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedHobbySeriesId(prog.seriesId);
                      }}
                      className={`flex flex-col items-start rounded-xl border-2 p-2 text-left transition-all cursor-pointer ${
                        !unlocked ? 'opacity-70' : ''
                      }`}
                      style={{
                        background: active ? 'var(--bg-soft)' : 'transparent',
                        borderColor: active ? c1 : 'var(--border-hairline)',
                      }}
                    >
                      <div
                        className="mb-1 h-1 w-full rounded-full"
                        style={{ background: `linear-gradient(90deg, ${c1}, ${c2})` }}
                      />
                      <span className="text-[10px] font-extrabold leading-tight" style={{ color: 'var(--text-ink)' }}>
                        {prog.seriesName.replace(/^Hobby \d+:\s*/i, '')}
                      </span>
                      <span className="mt-0.5 font-mono text-[9px] font-bold" style={{ color: unlocked ? '#15803D' : 'var(--text-muted)' }}>
                        {unlocked ? `${prog.collectedCount}/${prog.requiredCount}` : 'Locked'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const activeHobby =
                  hobbySeriesList.find((p) => p.seriesId === selectedHobbySeriesId) ??
                  hobbySeriesList[0];
                if (!activeHobby) return null;
                const unlocked = isHobbySeriesUnlocked(activeHobby.seriesId, unlockedHobbySeriesIds);
                const mission = HOBBY_UNLOCK_MISSIONS.find(
                  (m) => m.seriesId === activeHobby.seriesId
                );
                const [c1, c2] = activeHobby.themeColors ?? ['#0F766E', '#D97706'];
                const mythicItems = activeHobby.items.filter((i) => i.rarity === 'mythic');

                return (
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 p-3.5"
                    style={{
                      background: 'var(--bg-soft)',
                      borderColor: c1,
                    }}
                  >
                    <div className="space-y-1 min-w-[200px] flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded px-2 py-0.5 font-mono text-[10px] font-black text-white"
                          style={{ background: c1 }}
                        >
                          SERIES #{activeHobby.seriesNumber}
                        </span>
                        <span className="font-display text-sm font-extrabold" style={{ color: 'var(--text-ink)' }}>
                          {activeHobby.seriesName.replace(/^Hobby \d+:\s*/i, '')}
                        </span>
                        <span className="font-mono text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                          {activeHobby.collectedCount}/{activeHobby.requiredCount} Found
                        </span>
                      </div>

                      {unlocked ? (
                        <div className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                          Chase Radar Mythics:{' '}
                          <strong style={{ color: c2 === '#EAB308' || c2 === '#F59E0B' ? '#B45309' : c1 }}>
                            {mythicItems.map((m) => m.name).join(' · ') || 'Series Grand Prize'}
                          </strong>
                        </div>
                      ) : (
                        <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                          Unlock in Missions → Hobbies: <strong style={{ color: 'var(--text-ink)' }}>{mission?.title}</strong> ({mission?.description})
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {onPreviewSeries && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onPreviewSeries('clothing', activeHobby.seriesId);
                          }}
                          className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-xs font-extrabold cursor-pointer"
                          style={{ color: 'var(--text-ink)' }}
                        >
                          <Eye size={14} />
                          <span>Preview</span>
                        </button>
                      )}
                      {activeHobby.canClaimGrandPrize && onClaimSeriesGrandPrize && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playReveal('mythic');
                            onClaimSeriesGrandPrize(activeHobby.seriesId);
                          }}
                          className="inline-flex h-9 items-center gap-1 rounded-xl bg-amber-400 px-3 text-xs font-black text-amber-950 shadow cursor-pointer"
                        >
                          <Crown size={14} />
                          <span>Claim Grand Prize</span>
                        </button>
                      )}
                      {unlocked && onOpenHobbyBlindBox ? (
                        <>
                          <button
                            type="button"
                            disabled={arcadeTokens < 2}
                            onClick={() => {
                              soundEngine.playPop();
                              onOpenHobbyBlindBox(activeHobby.seriesId, false);
                            }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-extrabold text-white disabled:opacity-45 cursor-pointer"
                          >
                            <PackageOpen size={14} />
                            <span>Blind Box · 2 Tokens</span>
                          </button>
                          <button
                            type="button"
                            disabled={arcadeTokens < 3}
                            onClick={() => {
                              soundEngine.playPop();
                              onOpenHobbyBlindBox(activeHobby.seriesId, true);
                            }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 text-xs font-extrabold text-white disabled:opacity-45 cursor-pointer"
                          >
                            <Sparkles size={14} />
                            <span>Chase Radar · 3 Tokens</span>
                          </button>
                        </>
                      ) : onNavigateToMissions ? (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onNavigateToMissions();
                          }}
                          className="inline-flex h-9 items-center gap-1 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-extrabold text-white cursor-pointer"
                        >
                          <span>Go to Missions</span>
                          <ArrowRight size={14} />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })()}
            </section>
          )}

          {!miniPacksUnlocked ? (
          <section
            className="rounded-3xl border-2 border-dashed p-8 text-center space-y-3"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
          >
            <span
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
              style={{ background: 'var(--bg-soft)', color: 'var(--accent)' }}
            >
              <Lock size={22} />
            </span>
            <p className="font-mono text-[11px] font-extrabold uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
              Unlocks at Studio Lv.{STUDIO_FEATURE_UNLOCKS.miniPacks}
            </p>
            <h3 className="font-display text-xl font-extrabold" style={{ color: 'var(--text-ink)' }}>
              Dollhouse Mini Series Foil Packs
            </h3>
            <p className="mx-auto max-w-md text-xs" style={{ color: 'var(--text-muted)' }}>
              Rip series-matched booster packs filled with 3–4 collectible miniatures for your Dollhouse.
            </p>
            {onNavigateToMissions && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigateToMissions();
                }}
                className="btn-boutique-primary mx-auto px-4 py-2 text-xs cursor-pointer"
              >
                <span>Level Up in Story</span>
                <ArrowRight size={14} />
              </button>
            )}
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left: Series Foil Booster Pack Showcase & Dispenser */}
            <div
              className="flex flex-col justify-between gap-4 rounded-2xl border-2 p-5 lg:col-span-5"
              style={{
                background: 'var(--bg-card)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold" style={{ color: 'var(--text-ink)' }}>
                  Mini Series Foil Packs
                </h2>
                <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {discoveredMiniSet.size}/60 Minis
                </span>
              </div>

              {/* Compact Series Foil Pack Picker Strip */}
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedMiniSeries('any');
                  }}
                  className="flex flex-col items-center justify-center rounded-xl border-2 p-1.5 text-center transition-all cursor-pointer"
                  style={{
                    background: selectedMiniSeries === 'any' ? 'var(--bg-soft)' : 'transparent',
                    borderColor:
                      selectedMiniSeries === 'any' ? 'var(--accent)' : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex h-[52px] w-10 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 via-amber-400 to-indigo-600 text-white shadow">
                    <Sparkles size={18} />
                  </div>
                  <span className="mt-1 text-[9px] font-extrabold" style={{ color: 'var(--text-ink)' }}>
                    All Mix
                  </span>
                </button>
                {MINIATURE_SERIES_ORDER.map((sId) => {
                  const unlocked = isMiniSeriesUnlocked(sId, studioLevel, discoveredMiniSet);
                  const reqLv = getMiniSeriesUnlockLevel(sId);
                  const series = COLLECTION_SERIES[sId];
                  const comp = getMiniSeriesCompletion(sId, discoveredMiniSet);
                  const active = selectedMiniSeries === sId;
                  return (
                    <button
                      key={sId}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedMiniSeries(sId);
                      }}
                      className={`flex flex-col items-center rounded-xl border-2 p-1.5 text-center transition-all ${
                        unlocked ? 'cursor-pointer' : 'opacity-55 cursor-not-allowed'
                      }`}
                      style={{
                        background: active ? 'var(--bg-soft)' : 'transparent',
                        borderColor: active ? series.accentHex : 'var(--border-hairline)',
                      }}
                    >
                      <FoilBoosterPackThumb collectionId={sId} size="xs" locked={!unlocked} />
                      <span
                        className="mt-1 font-mono text-[9px] font-extrabold"
                        style={{ color: unlocked ? 'var(--text-ink)' : 'var(--text-muted)' }}
                      >
                        {unlocked ? `${comp.found}/10` : `Lv.${reqLv}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Hero Foil Booster Pack Preview + Highlighted Grand Prize Showcase */}
              {(() => {
                const previewSeriesId: CollectionId =
                  selectedMiniSeries === 'any' ? 'cozyCafe' : selectedMiniSeries;
                const activeSeries = COLLECTION_SERIES[previewSeriesId];
                const comp = getMiniSeriesCompletion(
                  previewSeriesId,
                  discoveredMiniSet,
                  claimedMiniSeriesGrandPrizeIds
                );
                return (
                  <div
                    className="relative flex flex-col items-center justify-center rounded-2xl border-2 py-4 px-4 text-center overflow-hidden"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 35%, rgba(255,255,255,0.08), rgba(20,25,40,0.92))',
                      borderColor: activeSeries.accentHex,
                    }}
                  >
                    <div
                      className={`transition-transform duration-300 ${
                        cranking ? 'scale-110 -rotate-3' : 'hover:scale-105'
                      }`}
                    >
                      <FoilBoosterPackThumb
                        collectionId={previewSeriesId}
                        size="md"
                        count={2}
                      />
                    </div>
                    <div className="mt-2 font-display text-sm font-extrabold text-white">
                      {selectedMiniSeries === 'any'
                        ? 'Boutique Mix Mini Pack'
                        : `${activeSeries.seriesTitle} Mini Pack`}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] font-bold text-white/75">
                      2–3 Foil Cards · Reverse Foil, Holo &amp; 24k Gold Chases
                    </div>
                    {comp.grandPrizeItem && (
                      <div className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-xl border border-amber-300/60 bg-gradient-to-r from-[#2E1A06]/95 via-[#4A2B0A]/90 to-[#201307]/95 px-2.5 py-1.5 text-left">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-300 bg-amber-100">
                            <MiniatureArtwork item={comp.grandPrizeItem} finish="gold" size={32} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-amber-300">
                              <Crown size={10} />
                              <span>100% Grand Prize</span>
                            </div>
                            <div className="text-[11px] font-extrabold text-white">
                              {comp.grandPrizeItem.name}
                            </div>
                          </div>
                        </div>
                        {onPreviewSeries && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              onPreviewSeries('miniature', previewSeriesId);
                            }}
                            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-amber-300/50 bg-black/40 px-2.5 text-[10px] font-extrabold text-amber-100 hover:bg-black/60 cursor-pointer whitespace-nowrap"
                          >
                            <Eye size={12} />
                            Preview All
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              <button
                type="button"
                onClick={handleCrankClick}
                disabled={cranking || (!freeCapsuleCrankAvailable && arcadeTokens < 3)}
                className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold transition-transform active:scale-95 disabled:opacity-40 cursor-pointer"
                style={{
                  background: freeCapsuleCrankAvailable ? '#15803D' : 'var(--accent)',
                  color: '#FFFFFF',
                }}
              >
                <PackageOpen size={18} />
                <span>
                  {cranking
                    ? 'Preparing Foil Pack...'
                    : freeCapsuleCrankAvailable
                      ? 'Rip Free Daily Pack'
                      : 'Rip Mini Pack · 3 Tokens'}
                </span>
              </button>
            </div>

            {/* Right: Last Pulled Foil Cards OR Series Completion Shelf */}
            <div
              className="flex flex-col justify-between rounded-2xl border-2 p-5 lg:col-span-7"
              style={{
                background: 'var(--bg-card)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-base font-bold" style={{ color: 'var(--text-ink)' }}>
                  {lastMiniPackRoll ? 'Latest Mini Foil Pulls' : 'Series Progress'}
                </h3>
                {lastMiniPackRoll && (
                  <span className="font-mono text-xs font-bold" style={{ color: 'var(--accent)' }}>
                    {lastMiniPackRoll.sphereTier === 'goldChase'
                      ? '★ Gold Chase Pack'
                      : `${lastMiniPackRoll.minis.length} Foil Cards`}
                  </span>
                )}
              </div>

              {lastMiniPackRoll ? (
                <div className="flex flex-1 flex-col justify-between gap-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {lastMiniPackRoll.minis.map((owned) => {
                      const cat = getMiniatureItem(owned.miniId);
                      if (!cat) return null;
                      const variant = getMiniatureCardVariant(owned);
                      const variantMeta = CARD_VARIANT_META[variant];
                      const series = COLLECTION_SERIES[cat.seriesId];
                      return (
                        <button
                          key={owned.instanceId}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onInspectMiniature?.(owned);
                          }}
                          className="text-left transition-transform hover:-translate-y-0.5 active:scale-95 cursor-pointer"
                        >
                          <FoilCard
                            rarity={cat.rarity}
                            cardVariant={variant}
                            serialNumber={getMiniatureSerial(owned)}
                            compactSlab
                            className="flex flex-col items-center rounded-2xl border-2 p-3 text-center"
                          >
                            <div
                              className="absolute inset-0 -z-10"
                              style={{ background: 'var(--bg-soft)' }}
                            />
                            <span
                              className="mb-1 rounded px-1.5 py-0.5 font-mono text-[8px] font-black uppercase"
                              style={{
                                background: `${series.accentHex}28`,
                                color: series.accentHex,
                              }}
                            >
                              {series.seriesCode}
                            </span>
                            <MiniatureArtwork
                              item={cat}
                              finish={owned.finish}
                              cardVariant={variant}
                              size={68}
                            />
                            <div
                              className="mt-1.5 text-xs font-bold"
                              style={{ color: 'var(--text-ink)' }}
                            >
                              {cat.name}
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] font-bold">
                              <span style={{ color: RARITY_META[cat.rarity].color }}>
                                {RARITY_META[cat.rarity].label}
                              </span>
                              {variant !== 'standard' && (
                                <span style={{ color: variantMeta.color }}>
                                  {' '}· {variantMeta.label}
                                </span>
                              )}
                            </div>
                          </FoilCard>
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onJumpToDollhouse();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer"
                      style={{ background: 'var(--accent)', color: '#FFFFFF' }}
                    >
                      <Home size={14} />
                      <span>Open Dollhouse →</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCrankClick}
                      disabled={!freeCapsuleCrankAvailable && arcadeTokens < 3}
                      className="inline-flex items-center gap-1.5 rounded-xl border-2 px-4 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer"
                      style={{
                        background: 'var(--bg-soft)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-ink)',
                      }}
                    >
                      <PackageOpen size={14} />
                      <span>Rip Another · 3 Tokens</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {MINIATURE_SERIES_ORDER.map((sId) => {
                    const series = COLLECTION_SERIES[sId];
                    const unlocked = isMiniSeriesUnlocked(sId, studioLevel, discoveredMiniSet);
                    const reqLv = getMiniSeriesUnlockLevel(sId);
                    const comp = getMiniSeriesCompletion(
                      sId,
                      discoveredMiniSet,
                      claimedMiniSeriesGrandPrizeIds
                    );
                    const readyToClaim =
                      comp.isComplete &&
                      !comp.isGrandPrizeClaimed &&
                      Boolean(onClaimMiniSeriesGrandPrize);
                    return (
                      <div
                        key={sId}
                        onClick={() => {
                          if (!unlocked) return;
                          soundEngine.playClick();
                          setSelectedMiniSeries(sId);
                        }}
                        className={`flex flex-col items-center rounded-xl border-2 p-2.5 text-center transition-all ${
                          unlocked ? 'cursor-pointer hover:-translate-y-0.5' : 'opacity-75'
                        }`}
                        style={{
                          background: 'var(--bg-soft)',
                          borderColor: readyToClaim
                            ? '#F59E0B'
                            : selectedMiniSeries === sId
                              ? series.accentHex
                              : 'var(--border-hairline)',
                        }}
                      >
                        <FoilBoosterPackThumb collectionId={sId} size="sm" locked={!unlocked} />
                        <div className="mt-1.5 font-display text-xs font-bold" style={{ color: 'var(--text-ink)' }}>
                          {series.seriesTitle}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>
                          {unlocked ? `${comp.found}/${comp.total} Found` : `Unlocks Lv.${reqLv}`}
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/15">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${unlocked ? comp.pct : 0}%`,
                              background: comp.isComplete ? '#F59E0B' : series.accentHex,
                            }}
                          />
                        </div>
                        {comp.grandPrizeItem && (
                          <div className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/12 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-700 dark:text-amber-300">
                            <Crown size={9} className="shrink-0 text-amber-500" />
                            <span>{comp.grandPrizeItem.name}</span>
                          </div>
                        )}
                        <div className="mt-1.5 flex w-full gap-1">
                          {readyToClaim ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                soundEngine.playReveal('mythic');
                                onClaimMiniSeriesGrandPrize?.(sId);
                              }}
                              className="flex h-7 flex-1 items-center justify-center gap-1 rounded-lg bg-amber-400 px-1.5 text-[10px] font-black text-amber-950 shadow animate-pulse cursor-pointer"
                            >
                              <Crown size={11} />
                              Claim
                            </button>
                          ) : onPreviewSeries ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                soundEngine.playClick();
                                onPreviewSeries('miniature', sId);
                              }}
                              className="flex h-7 flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-1.5 text-[10px] font-bold text-[var(--text-ink)] hover:border-[var(--accent)] cursor-pointer"
                            >
                              <Eye size={11} />
                              Preview
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: ARCADE CLAW MACHINE                                        */}
      {/* ===================================================================== */}
      {activeSubTab === 'claw' &&
        (!clawUnlocked ? (
          <section
            className="rounded-3xl border-2 border-dashed p-8 text-center space-y-3"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
          >
            <span
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
              style={{ background: 'var(--bg-soft)', color: 'var(--accent)' }}
            >
              <Lock size={22} />
            </span>
            <p className="font-mono text-[11px] font-extrabold uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
              Unlocks at Studio Lv.{STUDIO_FEATURE_UNLOCKS.clawMachine}
            </p>
            <h3 className="font-display text-xl font-extrabold" style={{ color: 'var(--text-ink)' }}>
              Pip’s Velvet Claw Machine
            </h3>
            <p className="mx-auto max-w-md text-xs" style={{ color: 'var(--text-muted)' }}>
              Steer the arcade gantry to grab plush companions, Thrift Vault pieces, and Gold Chase miniatures.
            </p>
            {onNavigateToMissions && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigateToMissions();
                }}
                className="btn-boutique-primary mx-auto px-4 py-2 text-xs cursor-pointer"
              >
                <span>Level Up in Story</span>
                <ArrowRight size={14} />
              </button>
            )}
          </section>
        ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div
            className="rounded-2xl border-2 p-4 lg:col-span-8"
            style={{
              background: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold" style={{ color: 'var(--text-ink)' }}>
                Pip’s Velvet Claw
              </h2>
              <div className="flex items-center gap-2 font-mono text-xs">
                <span style={{ color: 'var(--text-muted)' }}>Grip Boost</span>
                <div className="flex gap-1">
                  {[0, 1, 2, 3, 4].map((pip) => (
                    <span
                      key={pip}
                      className="inline-block h-2.5 w-2.5 rounded-full border border-[#1E2230]"
                      style={{
                        background: pip < clawPityCount ? '#E5B44B' : 'var(--bg-soft)',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* 2D Glass Arcade Cabinet */}
            <div
              className="relative h-[300px] w-full overflow-hidden rounded-xl border-2 select-none"
              style={{
                background: 'linear-gradient(180deg, #1E293B 0%, #263750 68%, #3A2923 68%, #2B1E19 100%)',
                borderColor: '#1E2230',
              }}
            >
              {/* Top Rail */}
              <div className="absolute inset-x-0 top-3 h-3 bg-amber-400/90 border-y border-[#1E2230]" />

              {/* Aiming Floor Shadow Guide */}
              <div
                className="pointer-events-none absolute bottom-10 h-3 w-12 -translate-x-1/2 rounded-full bg-amber-300/35 blur-[2px]"
                style={{ left: `${clawX}%` }}
              />

              {/* Crane Cable + Prongs */}
              <div
                className="pointer-events-none absolute top-4 -translate-x-1/2"
                style={{ left: `${clawX}%` }}
              >
                <div
                  className="mx-auto w-1 bg-slate-200 transition-all duration-500"
                  style={{ height: `${clawY * 2.4}px` }}
                />
                <div className="relative -mt-1 flex flex-col items-center">
                  <div className="h-4 w-7 rounded-md border-2 border-[#1E2230] bg-amber-400" />
                  <svg viewBox="0 0 44 26" className="h-7 w-11 -mt-1">
                    <path
                      d={
                        clawPhase === 'GRABBING' || clawPhase === 'LIFTING'
                          ? 'M12 2 L10 14 L18 22 M32 2 L34 14 L26 22'
                          : 'M12 2 L4 14 L12 22 M32 2 L40 14 L32 22'
                      }
                      fill="none"
                      stroke="#E2E8F0"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  {/* Grabbed Prize Attached to Claw */}
                  {grabbedTarget && (
                    <div
                      className="-mt-3 flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#1E2230] text-[10px] font-extrabold text-white shadow-lg"
                      style={{ background: grabbedTarget.color }}
                    >
                      {grabbedTarget.label}
                    </div>
                  )}
                </div>
              </div>

              {/* Cabinet Prizes Row */}
              {CLAW_TARGETS.map((t) => {
                const isLifted = grabbedTarget?.id === t.id;
                return (
                  <div
                    key={t.id}
                    className="absolute -translate-x-1/2 -translate-y-1/2 transition-opacity"
                    style={{
                      left: `${t.xPct}%`,
                      top: `${t.yPct}%`,
                      opacity: isLifted ? 0.2 : 1,
                    }}
                  >
                    <div
                      className="flex h-14 w-14 flex-col items-center justify-center rounded-2xl border-2 border-[#1E2230] shadow-md"
                      style={{ background: t.color }}
                    >
                      {t.kind === 'vault' ? (
                        <Crown size={20} className="text-amber-200" />
                      ) : t.kind === 'mini' ? (
                        <PackageOpen size={20} className="text-white" />
                      ) : (
                        <Gift size={20} className="text-white" />
                      )}
                      <span className="mt-0.5 text-[9px] font-extrabold text-white/95">
                        {t.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tactile Arcade Control Bar */}
            <div className="mt-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onPointerDown={() => {
                    moveDirRef.current = -1;
                  }}
                  onPointerUp={() => {
                    moveDirRef.current = 0;
                  }}
                  onPointerLeave={() => {
                    moveDirRef.current = 0;
                  }}
                  disabled={clawPhase !== 'IDLE'}
                  className="flex h-11 w-14 items-center justify-center rounded-xl border-2 font-bold disabled:opacity-40 cursor-pointer"
                  style={{
                    background: 'var(--bg-soft)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-ink)',
                  }}
                  aria-label="Move crane left"
                >
                  <ArrowLeft size={20} />
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    moveDirRef.current = 1;
                  }}
                  onPointerUp={() => {
                    moveDirRef.current = 0;
                  }}
                  onPointerLeave={() => {
                    moveDirRef.current = 0;
                  }}
                  disabled={clawPhase !== 'IDLE'}
                  className="flex h-11 w-14 items-center justify-center rounded-xl border-2 font-bold disabled:opacity-40 cursor-pointer"
                  style={{
                    background: 'var(--bg-soft)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-ink)',
                  }}
                  aria-label="Move crane right"
                >
                  <ArrowRight size={20} />
                </button>
              </div>

              <button
                type="button"
                onClick={
                  clawPhase === 'RESOLVED'
                    ? () => {
                        setClawPhase('IDLE');
                        setGrabbedTarget(null);
                      }
                    : handleDropClaw
                }
                disabled={
                  (clawPhase !== 'IDLE' && clawPhase !== 'RESOLVED') ||
                  (clawPhase === 'IDLE' && arcadeTokens < 3)
                }
                className="flex-1 rounded-xl px-5 py-3 text-sm font-extrabold transition-transform active:scale-95 disabled:opacity-40 cursor-pointer"
                style={{
                  background: clawPhase === 'RESOLVED' ? '#15803D' : '#0F766E',
                  color: '#FFFFFF',
                }}
              >
                {clawPhase === 'RESOLVED'
                  ? 'Reset Crane'
                  : clawPhase !== 'IDLE'
                    ? 'Grabbing...'
                    : 'Drop Claw · 3 Tokens'}
              </button>
            </div>
          </div>

          {/* Right: Prize Chute Result */}
          <div
            className="flex flex-col justify-between rounded-2xl border-2 p-4 lg:col-span-4"
            style={{
              background: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <h3 className="font-display text-base font-bold" style={{ color: 'var(--text-ink)' }}>
              Prize Chute
            </h3>

            {clawOutcome ? (
              clawOutcome.won ? (
                <div
                  className="my-3 flex flex-1 flex-col items-center justify-center rounded-xl border-2 p-4 text-center"
                  style={{ background: 'var(--bg-soft)', borderColor: '#15803D' }}
                >
                  <span className="font-mono text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                    CLEAN GRAB!
                  </span>
                  {clawOutcome.catalogId && (
                    <>
                      <div className="my-3">
                        <ItemIllustration item={getCatalogItem(clawOutcome.catalogId)} size={86} />
                      </div>
                      <div className="font-display text-sm font-bold" style={{ color: 'var(--text-ink)' }}>
                        {getCatalogItem(clawOutcome.catalogId).name}
                      </div>
                      <button
                        type="button"
                        onClick={() => onQuickWearItem(clawOutcome.catalogId!)}
                        className="mt-3 rounded-lg px-4 py-1.5 text-xs font-bold cursor-pointer"
                        style={{ background: 'var(--accent)', color: '#FFFFFF' }}
                      >
                        Wear Now
                      </button>
                    </>
                  )}
                  {clawOutcome.mini && getMiniatureItem(clawOutcome.mini.miniId) && (
                    <>
                      <div className="my-3">
                        <MiniatureArtwork
                          item={getMiniatureItem(clawOutcome.mini.miniId)!}
                          finish={clawOutcome.mini.finish}
                          size={82}
                        />
                      </div>
                      <div className="font-display text-sm font-bold" style={{ color: 'var(--text-ink)' }}>
                        {getMiniatureItem(clawOutcome.mini.miniId)!.name}
                      </div>
                      <button
                        type="button"
                        onClick={onJumpToDollhouse}
                        className="mt-3 rounded-lg px-4 py-1.5 text-xs font-bold cursor-pointer"
                        style={{ background: 'var(--accent)', color: '#FFFFFF' }}
                      >
                        Place in Dollhouse →
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div
                  className="my-3 flex flex-1 flex-col items-center justify-center rounded-xl border-2 p-4 text-center"
                  style={{ background: 'var(--bg-soft)', borderColor: '#D97706' }}
                >
                  <Ticket size={34} className="mb-2 text-amber-600" />
                  <div className="font-display text-sm font-bold" style={{ color: 'var(--text-ink)' }}>
                    So Close!
                  </div>
                  <div className="mt-1 font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                    +1 Raffle Ticket · Grip Boost +1
                  </div>
                </div>
              )
            ) : (
              <div
                className="my-3 flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}
              >
                <Gift size={28} className="mb-2 opacity-50" />
                <div className="text-xs font-bold">Align shadow & drop</div>
                <div className="mt-1 font-mono text-[11px] opacity-80">
                  Every 5th miss guarantees a grab
                </div>
              </div>
            )}

            <div className="font-mono text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
              Plush · Mini Foil Cards · Thrift Vault
            </div>
          </div>
        </div>
        ))}

      {/* ===================================================================== */}
      {/* SUB-TAB 4: 4x4 COLLECTOR BINGO & LUCKY RAFFLE DRUM                    */}
      {/* ===================================================================== */}
      {activeSubTab === 'bingo' &&
        (!bingoUnlocked ? (
          <section
            className="rounded-3xl border-2 border-dashed p-8 text-center space-y-3"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
          >
            <span
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
              style={{ background: 'var(--bg-soft)', color: 'var(--accent)' }}
            >
              <Lock size={22} />
            </span>
            <p className="font-mono text-[11px] font-extrabold uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
              Unlocks at Studio Lv.{STUDIO_FEATURE_UNLOCKS.bingoRaffle}
            </p>
            <h3 className="font-display text-xl font-extrabold" style={{ color: 'var(--text-ink)' }}>
              Collector Bingo & Lucky Raffle Drum
            </h3>
            <p className="mx-auto max-w-md text-xs" style={{ color: 'var(--text-muted)' }}>
              Stamp 4×4 collector goals to unlock new Dollhouse rooms and spin the brass raffle drum for jackpot prizes.
            </p>
            {onNavigateToMissions && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigateToMissions();
                }}
                className="btn-boutique-primary mx-auto px-4 py-2 text-xs cursor-pointer"
              >
                <span>Level Up in Story</span>
                <ArrowRight size={14} />
              </button>
            )}
          </section>
        ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: 4x4 Visual Collector Bingo Card */}
          <div
            className="rounded-2xl border-2 p-4 lg:col-span-7"
            style={{
              background: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold" style={{ color: 'var(--text-ink)' }}>
                  Collector Bingo
                </h2>
                <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  · {bingoEval.stampedCount}/16 Stamped
                </span>
              </div>

              <div className="flex items-center gap-2">
                {bingoWildStamps > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setWildMode((w) => !w);
                    }}
                    className="rounded-lg border-2 px-2.5 py-1 text-xs font-extrabold cursor-pointer"
                    style={{
                      background: wildMode ? '#15803D' : 'var(--bg-soft)',
                      borderColor: wildMode ? '#15803D' : 'var(--border-strong)',
                      color: wildMode ? '#FFFFFF' : 'var(--text-ink)',
                    }}
                  >
                    {wildMode ? 'Tap Any Tile' : `Wild Stamp (${bingoWildStamps})`}
                  </button>
                )}
                {duplicateSummary.totalSpareCount >= 3 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playInkStamp();
                      onCraftWildStamp();
                    }}
                    className="rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer"
                    style={{ background: 'var(--accent)', color: '#FFFFFF' }}
                  >
                    3 Spares → +1 Stamp
                  </button>
                )}
              </div>
            </div>

            {/* 4x4 Tactile Grid */}
            <div className="grid grid-cols-4 gap-2">
              {bingoCard.tiles.map((tile) => {
                const isReady = !tile.stamped && tile.progress >= tile.target;
                const canWild = wildMode && !tile.stamped && bingoWildStamps > 0;
                const accent = BINGO_ICON_COLORS[tile.kind];
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => {
                      if (tile.stamped) return;
                      if (canWild) {
                        soundEngine.playInkStamp();
                        onUseWildStampOnTile(tile.id);
                        setWildMode(false);
                      } else if (isReady) {
                        soundEngine.playInkStamp();
                        onStampBingoTile(tile.id);
                      }
                    }}
                    className="relative flex min-h-[76px] flex-col items-center justify-center rounded-xl border-2 p-2 text-center transition-transform active:scale-95 cursor-pointer"
                    style={{
                      background: tile.stamped
                        ? 'var(--success-soft)'
                        : isReady || canWild
                          ? '#FEF3C7'
                          : 'var(--bg-soft)',
                      borderColor: tile.stamped
                        ? '#15803D'
                        : isReady || canWild
                          ? '#D97706'
                          : 'var(--border-hairline)',
                    }}
                  >
                    <div
                      className="text-[11px] font-bold leading-tight"
                      style={{ color: tile.stamped ? '#14532D' : 'var(--text-ink)' }}
                    >
                      {tile.shortLabel}
                    </div>
                    <div
                      className="mt-1 font-mono text-[11px] font-extrabold tabular-nums"
                      style={{ color: tile.stamped ? '#15803D' : accent }}
                    >
                      {tile.stamped ? 'STAMPED' : `${tile.progress}/${tile.target}`}
                    </div>
                    {tile.stamped && (
                      <div className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
                        <Check size={12} strokeWidth={3} />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Claimable Lines & Blackout Banner */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {bingoEval.claimableLines.map((line) => (
                <button
                  key={line.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playReveal('rare');
                    onClaimBingoLine(line.id);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-extrabold text-slate-950 shadow cursor-pointer"
                >
                  <Sparkles size={14} />
                  <span>
                    Claim {line.label} (+{line.rewardTokens} Tokens · +{line.rewardTickets} Tickets)
                  </span>
                </button>
              ))}

              {bingoEval.isBlackoutReady && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playReveal('mythic');
                    const res = onClaimBingoBlackout();
                    if (res) setBlackoutRewardId(res.catalogId);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-700 px-4 py-2 text-xs font-extrabold text-white shadow cursor-pointer"
                >
                  <Crown size={15} />
                  <span>Claim Blackout → Vault Exclusive + Fresh Card</span>
                </button>
              )}

              {bingoEval.claimableLines.length === 0 && !bingoEval.isBlackoutReady && (
                <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Lines Claimed: {bingoCard.claimedLineIds.length}/{BINGO_LINES.length} · Blackouts: {bingoCard.blackoutsCompleted}
                </span>
              )}
            </div>

            {blackoutRewardId && (
              <div
                className="mt-3 flex items-center gap-3 rounded-xl border-2 p-2.5"
                style={{ background: 'var(--bg-soft)', borderColor: '#9F2B40' }}
              >
                <ItemIllustration item={getCatalogItem(blackoutRewardId)} size={48} />
                <div className="flex-1 text-xs font-bold" style={{ color: 'var(--text-ink)' }}>
                  Blackout Vault Find: {getCatalogItem(blackoutRewardId).name}
                </div>
                <button
                  type="button"
                  onClick={() => setBlackoutRewardId(null)}
                  className="text-xs font-bold underline cursor-pointer"
                >
                  Done
                </button>
              </div>
            )}
          </div>

          {/* Right: Lucky Brass Raffle Drum */}
          <div
            className="flex flex-col justify-between rounded-2xl border-2 p-4 lg:col-span-5"
            style={{
              background: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold" style={{ color: 'var(--text-ink)' }}>
                Lucky Raffle Drum
              </h3>
              <span className="font-mono text-xs font-bold text-amber-600 tabular-nums">
                {raffleTickets} Tickets
              </span>
            </div>

            {/* Animated Brass Drum Visual */}
            <div className="my-4 flex flex-col items-center">
              <div
                className="flex h-36 w-36 items-center justify-center rounded-full border-4 border-[#1E2230]"
                style={{
                  background: 'radial-gradient(circle at 35% 30%, #FEF08A 0%, #D99A32 65%, #92400E 100%)',
                  transform: drumSpinning ? 'rotate(540deg)' : 'rotate(0deg)',
                  transition: 'transform 560ms cubic-bezier(0.16, 1, 0.3, 1)',
                  boxShadow: '0 8px 20px rgba(0,0,0,0.2)',
                }}
              >
                <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full border-2 border-[#1E2230] bg-white/90 text-slate-900">
                  <Ticket size={28} className="text-amber-600" />
                  <span className="mt-1 font-mono text-[10px] font-extrabold">DRAW</span>
                </div>
              </div>
            </div>

            {/* Prize Pool Visual Legend */}
            <div
              className="mb-3 grid grid-cols-2 gap-1.5 rounded-xl p-2.5 text-[11px] font-bold"
              style={{ background: 'var(--bg-soft)', color: 'var(--text-ink)' }}
            >
              <span>👑 Vault Exclusive</span>
              <span>✨ Gold Sphere</span>
              <span>🪙 +3 Tokens</span>
              <span>🎯 Wild Stamp</span>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleRaffleSpin(1)}
                disabled={drumSpinning || raffleTickets < 1}
                className="flex-1 rounded-xl px-3 py-2.5 text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                style={{ background: '#0F766E', color: '#FFFFFF' }}
              >
                Draw 1×
              </button>
              <button
                type="button"
                onClick={() => handleRaffleSpin(5)}
                disabled={drumSpinning || raffleTickets < 5}
                className="flex-1 rounded-xl border-2 px-3 py-2.5 text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                style={{
                  background: 'var(--bg-soft)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-ink)',
                }}
              >
                Draw 5×
              </button>
            </div>

            {raffleResults.length > 0 && (
              <div
                className="mt-3 space-y-1.5 rounded-xl border-2 p-2.5"
                style={{ background: 'var(--bg-soft)', borderColor: '#D97706' }}
              >
                {raffleResults.map((res, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-xs font-bold"
                    style={{ color: 'var(--text-ink)' }}
                  >
                    <span>
                      {res.kind === 'vaultItem' && res.catalogId
                        ? `👑 ${getCatalogItem(res.catalogId).name}`
                        : res.label}
                    </span>
                    <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                      Won
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        ))}
    </div>
  );
};
