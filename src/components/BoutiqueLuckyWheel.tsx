import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Gift, Lock, RotateCw, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { COLLECTION_SETS, RARITY_META } from '../game/itemEngine';
import {
  getCollectionUnlockLevel,
  isCollectionUnlocked,
  isStudioFeatureUnlocked,
  MissionRewardPackSpec,
  MissionRewardPool,
} from '../game/missionsEngine';
import { soundEngine } from '../game/soundEngine';
import { CollectionId, Rarity } from '../game/types';
import { PackUpgradeTier } from './FoilPackRipStage';
import { GameIcon } from './GameIcon';

export interface WheelPackReward {
  spec: MissionRewardPackSpec;
  packUpgradeTier: PackUpgradeTier;
  isChaseRadar?: boolean;
}

interface BoutiqueLuckyWheelProps {
  studioLevel: number;
  discoveredSet?: Set<string>;
  bonusSpins: number;
  feverPips: number;
  lastFreeSpinAt: number;
  wheelBonusLuckPct: number;
  onConsumeSpin: (usedBonusToken: boolean, nextFeverPips: number) => void;
  onGrantBonusLuck: (deltaPct: number, grantSpinTokens?: boolean | number) => void;
  onClaimWheelPack: (reward: WheelPackReward) => void;
}

interface WheelWedge {
  id: string;
  label: string;
  shortLabel: string;
  icon: string;
  color: string;
  accent: string;
  textColor: string;
  weight: number;
  feverWeight: number;
  kind: 'pack' | 'respin';
  pool?: MissionRewardPool;
  count?: number;
  minRarity?: Rarity;
  packUpgradeTier?: PackUpgradeTier;
  riskTargetLabel?: string;
}

const FEVER_MAX_PIPS = 5;

function buildWheelWedges(studioLevel: number): WheelWedge[] {
  const epicUnlocked = isStudioFeatureUnlocked('epicDrops', studioLevel);
  const mythicUnlocked = isStudioFeatureUnlocked('mythicDrops', studioLevel);

  return [
    {
      id: 'wardrobe',
      label: 'Wardrobe Foil',
      shortLabel: 'WARDROBE',
      icon: '👗',
      color: '#F5E1EA',
      accent: '#C95A82',
      textColor: '#261923',
      weight: 28,
      feverWeight: 10,
      kind: 'pack',
      pool: 'fashion',
      count: 1,
      packUpgradeTier: 'standard',
      riskTargetLabel: epicUnlocked ? 'Prism Epic Foil' : undefined,
    },
    {
      id: 'rare_sapphire',
      label: 'Sapphire Rare+ Foil',
      shortLabel: 'RARE+',
      icon: '💎',
      color: '#DCEBFC',
      accent: '#356EC4',
      textColor: '#172847',
      weight: 14,
      feverWeight: 22,
      kind: 'pack',
      pool: 'mixed',
      count: 1,
      minRarity: 'rare',
      packUpgradeTier: 'standard',
      riskTargetLabel: epicUnlocked ? 'Prism Epic Foil' : undefined,
    },
    {
      id: 'salon_glam',
      label: 'Salon Glam Capsule',
      shortLabel: 'SALON',
      icon: '💄',
      color: '#FBE6EE',
      accent: '#C95A82',
      textColor: '#3A1828',
      weight: 16,
      feverWeight: 10,
      kind: 'pack',
      pool: 'salon',
      count: 1,
      packUpgradeTier: 'standard',
      riskTargetLabel: epicUnlocked ? 'Prism Epic Foil' : undefined,
    },
    {
      id: 'double_series',
      label: studioLevel >= 4 ? '2× Series Foil' : 'Uncommon+ Foil',
      shortLabel: studioLevel >= 4 ? '2× PACK' : 'UNCOM+',
      icon: '🎁',
      color: '#DFF3EA',
      accent: '#2D8A68',
      textColor: '#143328',
      weight: 14,
      feverWeight: 18,
      kind: 'pack',
      pool: 'fashion',
      count: studioLevel >= 4 ? 2 : 1,
      minRarity: 'uncommon',
      packUpgradeTier: 'standard',
      riskTargetLabel: epicUnlocked ? 'Prism Epic Foil' : undefined,
    },
    {
      id: 'lucky_respin',
      label: 'Clover Surge! +2% Luck & +2 Spin Tokens!',
      shortLabel: '🍀 +2 TOKENS',
      icon: '🍀',
      color: '#D5F5E3',
      accent: '#10B981',
      textColor: '#064E3B',
      weight: 12,
      feverWeight: 10,
      kind: 'respin',
    },
    {
      id: 'pets_curios',
      label: 'Pets & Curios Foil',
      shortLabel: 'CURIOS',
      icon: '🐾',
      color: '#EFE6F8',
      accent: '#8B45C4',
      textColor: '#2B1640',
      weight: 11,
      feverWeight: 10,
      kind: 'pack',
      pool: 'petsAndCurios',
      count: 1,
      packUpgradeTier: 'standard',
      riskTargetLabel: epicUnlocked ? 'Prism Epic Foil' : undefined,
    },
    epicUnlocked
      ? {
          id: 'epic_prism',
          label: 'Prism Epic Foil',
          shortLabel: 'EPIC ✦',
          icon: '🔮',
          color: '#8B45C4',
          accent: '#EBD5FA',
          textColor: '#FAF6F8',
          weight: 5,
          feverWeight: 16,
          kind: 'pack',
          pool: 'mixed',
          count: 1,
          minRarity: 'epic',
          packUpgradeTier: 'epic',
          riskTargetLabel: mythicUnlocked ? '★ 24K MYTHIC CHASE' : undefined,
        }
      : {
          id: 'rare_style',
          label: 'Boutique Rare Foil',
          shortLabel: 'RARE ✦',
          icon: '✨',
          color: '#7C6FB0',
          accent: '#EBD5FA',
          textColor: '#FAF6F8',
          weight: 5,
          feverWeight: 14,
          kind: 'pack',
          pool: 'fashion',
          count: 1,
          minRarity: 'rare',
          packUpgradeTier: 'standard',
        },
    mythicUnlocked
      ? {
          id: 'mythic_24k',
          label: '★ 24K MYTHIC CHASE',
          shortLabel: '24K ★',
          icon: '👑',
          color: '#C9962B',
          accent: '#FFF4CC',
          textColor: '#261923',
          weight: 2,
          feverWeight: 10,
          kind: 'pack',
          pool: 'mixed',
          count: 2,
          minRarity: 'mythic',
          packUpgradeTier: 'mythic',
        }
      : {
          id: 'curio_treasure',
          label: 'Rare Accessory Foil',
          shortLabel: 'GLAM ★',
          icon: '🎀',
          color: '#D4A853',
          accent: '#FFF4CC',
          textColor: '#261923',
          weight: 3,
          feverWeight: 10,
          kind: 'pack',
          pool: 'accessories',
          count: 1,
          minRarity: 'rare',
          packUpgradeTier: 'standard',
        },
  ];
}

interface PendingWheelOutcome {
  wedge: WheelWedge;
  seriesId: CollectionId | 'any';
  currentTier: PackUpgradeTier;
  currentMinRarity?: Rarity;
  currentCount: number;
  riskStepsTaken: number;
  busted?: boolean;
}

export const BoutiqueLuckyWheel: React.FC<BoutiqueLuckyWheelProps> = ({
  studioLevel,
  discoveredSet,
  bonusSpins,
  feverPips,
  wheelBonusLuckPct,
  onConsumeSpin,
  onGrantBonusLuck,
  onClaimWheelPack,
}) => {
  const [selectedSeries, setSelectedSeries] = useState<CollectionId | 'any'>('any');
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [clackerKick, setClackerKick] = useState(false);
  const [chargePct, setChargePct] = useState(0);
  const [isCharging, setIsCharging] = useState(false);
  const [pending, setPending] = useState<PendingWheelOutcome | null>(null);
  const [riskPhase, setRiskPhase] = useState<'idle' | 'rolling' | 'won' | 'pity'>('idle');
  const [riskNeedlePct, setRiskNeedlePct] = useState(50);
  const [respinToast, setRespinToast] = useState<string | null>(null);

  const rotationRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const chargeRafRef = useRef<number | null>(null);
  const riskRafRef = useRef<number | null>(null);
  const chargeStartRef = useRef(0);

  const wedges = useMemo(() => buildWheelWedges(studioLevel), [studioLevel]);
  const epicUnlocked = isStudioFeatureUnlocked('epicDrops', studioLevel);
  const mythicUnlocked = isStudioFeatureUnlocked('mythicDrops', studioLevel);

  useEffect(() => {
    if (
      selectedSeries !== 'any' &&
      !isCollectionUnlocked(selectedSeries, studioLevel, discoveredSet)
    ) {
      setSelectedSeries('any');
    }
  }, [selectedSeries, studioLevel, discoveredSet]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (chargeRafRef.current !== null) window.cancelAnimationFrame(chargeRafRef.current);
      if (riskRafRef.current !== null) window.cancelAnimationFrame(riskRafRef.current);
    };
  }, []);

  const isFeverActive = feverPips >= FEVER_MAX_PIPS;
  // Earned-only spins: players MUST earn Spin Tokens by completing briefs, challenges, or milestones!
  const canSpin = !isSpinning && !pending && bonusSpins > 0;

  const selectedSeriesName = useMemo(() => {
    if (selectedSeries === 'any') return 'Unlocked Series';
    return COLLECTION_SETS.find((c) => c.id === selectedSeries)?.name ?? 'Unlocked Series';
  }, [selectedSeries]);

  const pickWedge = useCallback((): number => {
    const weights = wedges.map((w) => (isFeverActive ? w.feverWeight : w.weight));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < wedges.length; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return 0;
  }, [isFeverActive, wedges]);

  const launchSpin = useCallback(
    (power01: number) => {
      if (!canSpin) return;
      const nextFever = isFeverActive ? 0 : Math.min(FEVER_MAX_PIPS, feverPips + 1);
      onConsumeSpin(true, nextFever);
      setRespinToast(null);
      setRiskPhase('idle');
      setIsSpinning(true);

      const winnerIdx = pickWedge();
      const wedge = wedges[winnerIdx];
      const sliceAngle = 360 / wedges.length;
      const edgeBias = (Math.random() < 0.65 ? (Math.random() < 0.5 ? -0.34 : 0.34) : (Math.random() - 0.5) * 0.48);
      const wedgeCenter = winnerIdx * sliceAngle + sliceAngle / 2 + edgeBias * sliceAngle;
      const targetMod = (360 - (wedgeCenter % 360) + 360) % 360;
      const currentMod = ((rotationRef.current % 360) + 360) % 360;
      const deltaMod = (targetMod - currentMod + 360) % 360;
      const fullTurns = 5 + Math.round(power01 * 3);
      const startRot = rotationRef.current;
      const totalDelta = fullTurns * 360 + deltaMod;
      const durationMs = 3400 + Math.round(power01 * 800);
      const startTime = performance.now();

      let lastPegIdx = Math.floor(startRot / sliceAngle);

      const animate = (now: number) => {
        const elapsed = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - elapsed, 5);
        const curRot = startRot + totalDelta * eased;
        rotationRef.current = curRot;
        setRotationDeg(curRot);

        const curPegIdx = Math.floor(curRot / sliceAngle);
        if (curPegIdx !== lastPegIdx) {
          lastPegIdx = curPegIdx;
          soundEngine.playClick();
          setClackerKick(true);
          window.setTimeout(() => setClackerKick(false), 65);
        }

        if (elapsed < 1) {
          rafRef.current = window.requestAnimationFrame(animate);
        } else {
          rafRef.current = null;
          setIsSpinning(false);
          if (wedge.kind === 'respin') {
            soundEngine.playReveal('mythic');
            onGrantBonusLuck(2.0, 2);
            setRespinToast('CLOVER LUCK SURGE! +2.0% Collector Luck & +2 Spin Tokens Won!');
          } else {
            soundEngine.playReveal(
              wedge.packUpgradeTier === 'mythic'
                ? 'mythic'
                : wedge.packUpgradeTier === 'epic'
                  ? 'epic'
                  : 'rare'
            );
            setPending({
              wedge,
              seriesId: selectedSeries,
              currentTier: wedge.packUpgradeTier ?? 'standard',
              currentMinRarity: wedge.minRarity,
              currentCount: wedge.count ?? 1,
              riskStepsTaken: 0,
            });
          }
        }
      };

      soundEngine.playPop();
      rafRef.current = window.requestAnimationFrame(animate);
    },
    [
      canSpin,
      isFeverActive,
      feverPips,
      onConsumeSpin,
      pickWedge,
      wedges,
      onGrantBonusLuck,
      selectedSeries,
    ]
  );

  // Hold-to-charge Spin Button handlers
  const handleSpinPressStart = () => {
    if (!canSpin) return;
    setIsCharging(true);
    chargeStartRef.current = performance.now();
    const tickCharge = (now: number) => {
      const elapsed = now - chargeStartRef.current;
      const pct = Math.min(100, Math.round((elapsed / 900) * 100));
      setChargePct(pct);
      if (pct < 100) {
        chargeRafRef.current = window.requestAnimationFrame(tickCharge);
      }
    };
    chargeRafRef.current = window.requestAnimationFrame(tickCharge);
  };

  const handleSpinPressEnd = () => {
    if (!isCharging) return;
    setIsCharging(false);
    if (chargeRafRef.current !== null) {
      window.cancelAnimationFrame(chargeRafRef.current);
      chargeRafRef.current = null;
    }
    const power = Math.max(0.25, chargePct / 100);
    setChargePct(0);
    launchSpin(power);
  };

  // Push-Your-Luck "Risk It! Upgrade Foil" Gamble (Epic unlocks Lv.4, 24K Mythic unlocks Lv.6)
  const winThresholdPct = pending?.currentTier === 'epic' ? 48 : 62;
  const canRiskUpgrade = Boolean(
    pending &&
      !pending.busted &&
      riskPhase !== 'rolling' &&
      ((pending.currentTier === 'standard' && epicUnlocked) ||
        (pending.currentTier === 'epic' && mythicUnlocked))
  );

  const handleRiskIt = () => {
    if (!pending || !canRiskUpgrade) return;
    setRiskPhase('rolling');
    soundEngine.playSuspenseRiser(pending.currentTier === 'epic' ? 'mythic' : 'epic');

    const didWin = Math.random() * 100 < winThresholdPct;
    // Land clearly inside Win zone (0..winThresholdPct) or Pity zone (winThresholdPct..100), teased near border!
    const targetNeedle = didWin
      ? Math.max(8, winThresholdPct - 4 - Math.random() * (winThresholdPct * 0.52))
      : Math.min(94, winThresholdPct + 4 + Math.random() * ((100 - winThresholdPct) * 0.55));

    const startTime = performance.now();
    const durationMs = 1400;
    let lastTick = 0;

    const animateRisk = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const decay = Math.pow(1 - t, 2.2);
      const osc = Math.sin(t * Math.PI * 7.5) * 44 * decay;
      const pos = Math.max(3, Math.min(97, targetNeedle + osc));
      setRiskNeedlePct(pos);

      if (now - lastTick > 75 + t * 140) {
        lastTick = now;
        soundEngine.playClick();
      }

      if (t < 1) {
        riskRafRef.current = window.requestAnimationFrame(animateRisk);
      } else {
        riskRafRef.current = null;
        setRiskNeedlePct(targetNeedle);
        if (didWin) {
          const upgradedTier: PackUpgradeTier =
            pending.currentTier === 'epic' ? 'mythic' : 'epic';
          const upgradedRarity: Rarity = upgradedTier === 'mythic' ? 'mythic' : 'epic';
          soundEngine.playUpgrade();
          soundEngine.playReveal(upgradedRarity);
          setRiskPhase('won');
          setPending((prev) =>
            prev
              ? {
                  ...prev,
                  currentTier: upgradedTier,
                  currentMinRarity: upgradedRarity,
                  riskStepsTaken: prev.riskStepsTaken + 1,
                }
              : null
          );
        } else {
          soundEngine.playHaggleMiss();
          onGrantBonusLuck(1.5, false);
          setRiskPhase('pity');
          setPending((prev) =>
            prev
              ? {
                  ...prev,
                  currentTier: 'standard',
                  currentMinRarity: undefined,
                  currentCount: 1,
                  busted: true,
                }
              : null
          );
        }
      }
    };

    riskRafRef.current = window.requestAnimationFrame(animateRisk);
  };

  const handleKeepAndUnbox = () => {
    if (!pending) return;
    const colId = pending.seriesId === 'any' ? undefined : pending.seriesId;
    const colLabel =
      pending.seriesId === 'any'
        ? ''
        : ` · ${COLLECTION_SETS.find((c) => c.id === pending.seriesId)?.name ?? ''}`;
    const titlePrefix = pending.busted
      ? 'Consolation Mystery Foil'
      : pending.currentTier === 'mythic'
        ? '★ 24K Mythic Chase Foil'
        : pending.currentTier === 'epic'
          ? '✦ Prism Epic Foil'
          : pending.wedge.label;

    const reward: WheelPackReward = {
      spec: {
        packTitle: `${titlePrefix}${colLabel}`,
        packSubtitle: `${pending.currentCount} wheel collectible${pending.currentCount > 1 ? 's' : ''}`,
        count: pending.currentCount,
        pool:
          colId && pending.wedge.pool !== 'salon' && pending.wedge.pool !== 'petsAndCurios'
            ? 'collection'
            : (pending.wedge.pool ?? 'mixed'),
        collectionId: colId,
        minRarity: pending.currentMinRarity,
      },
      packUpgradeTier: pending.currentTier,
      isChaseRadar: pending.currentTier === 'mythic',
    };

    setPending(null);
    setRiskPhase('idle');
    onClaimWheelPack(reward);
  };

  const sliceDeg = 360 / wedges.length;

  return (
    <section
      className={`cel-panel-canvas relative overflow-hidden p-4 sm:p-5 transition-all ${
        isFeverActive ? 'ring-[3px] ring-[#E6A826]' : ''
      }`}
    >
      {/* Header Row: Title + Fever Meter + Earned Spin Tokens */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-2xl border-[2.5px] border-[var(--cel-ink)]"
            style={{
              background: isFeverActive
                ? 'linear-gradient(135deg, #F4C549, #D98926)'
                : 'var(--cel-paper-well)',
              color: isFeverActive ? '#2A1E24' : 'var(--accent)',
              boxShadow: 'inset 1.5px 1.5px 0 rgba(255,255,255,0.45), 2px 3px 0 0 var(--cel-shadow)',
            }}
          >
            <GameIcon name={isFeverActive ? 'crown' : 'gift'} size={24} />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base sm:text-lg font-black text-[var(--text-ink)]">
                Boutique Lucky Wheel
              </h2>
              {isFeverActive && (
                <span className="inline-flex items-center gap-1 rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#F4C549] px-2 py-0.5 font-mono-num text-[10px] font-black text-[#2A1E24]">
                  <Flame className="h-3 w-3" />
                  FEVER!
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-[var(--text-muted)]">
              Earn Spin Tokens by completing Styling Briefs, Gallery Briefs &amp; Milestones.
            </p>
          </div>
        </div>

        {/* 5-Spin Fever Pips + Earned Spin Tokens */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-1.5 rounded-xl border-2 border-[var(--cel-ink)] bg-[var(--cel-paper-well)] px-2.5 py-1.5"
            title="Every 5 earned spins activates Fever with boosted rarity odds!"
          >
            <Flame
              className="h-3.5 w-3.5"
              style={{ color: isFeverActive ? '#C9962B' : 'var(--accent)' }}
            />
            <span className="text-[10px] font-black uppercase tracking-wider text-[var(--text-ink)]">
              Fever
            </span>
            <div className="flex items-center gap-1">
              {Array.from({ length: FEVER_MAX_PIPS }).map((_, idx) => (
                <span
                  key={idx}
                  className="h-2.5 w-2.5 rounded-full border border-[var(--cel-ink)] transition-all"
                  style={{
                    backgroundColor:
                      idx < feverPips
                        ? isFeverActive
                          ? '#F4C549'
                          : 'var(--accent)'
                        : 'var(--bg-panel)',
                  }}
                />
              ))}
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1 rounded-xl border-2 border-[var(--cel-ink)] px-2.5 py-1.5 font-mono-num text-[11px] font-black ${
              bonusSpins > 0
                ? 'bg-[#F4C549] text-[#2A1E24]'
                : 'bg-[var(--cel-paper-well)] text-[var(--text-muted)]'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            {bonusSpins} Spin Token{bonusSpins === 1 ? '' : 's'}
          </span>

          {wheelBonusLuckPct > 0 && (
            <span className="inline-flex items-center gap-1 rounded-xl border-2 border-[var(--cel-ink)] bg-[#D8F3E5] px-2.5 py-1.5 font-mono-num text-[11px] font-black text-[#14432B] dark:bg-[#194032] dark:text-[#7CE8B9]">
              +{wheelBonusLuckPct.toFixed(1)}% Luck
            </span>
          )}
        </div>
      </div>

      {/* Deterministic Series Target Strip (Level-Gated!) */}
      <div className="relative z-10 mb-4 flex flex-wrap items-center gap-1.5">
        <span className="shrink-0 text-[11px] font-black text-[var(--text-muted)] mr-1">
          Foil Series:
        </span>
        <button
          type="button"
          disabled={isSpinning || Boolean(pending)}
          onClick={() => {
            soundEngine.playClick();
            setSelectedSeries('any');
          }}
          className={`play-chip shrink-0 rounded-xl px-2.5 py-1.5 text-[11px] font-black whitespace-nowrap cursor-pointer ${
            selectedSeries === 'any'
              ? 'border-[var(--cel-ink)] bg-[var(--accent)] text-[var(--accent-contrast)]'
              : 'border-[var(--cel-ink)]/65 bg-[var(--cel-paper-well)] text-[var(--text-ink)]'
          }`}
        >
          Unlocked Series
        </button>
        {COLLECTION_SETS.filter((col) => col.id !== 'thriftVault').map((col) => {
          const unlocked = isCollectionUnlocked(col.id, studioLevel, discoveredSet);
          const reqLv = getCollectionUnlockLevel(col.id);
          const active = selectedSeries === col.id;
          return (
            <button
              key={col.id}
              type="button"
              disabled={!unlocked || isSpinning || Boolean(pending)}
              title={unlocked ? col.name : `Unlocks at Studio Lv.${reqLv}`}
              onClick={() => {
                if (!unlocked) return;
                soundEngine.playClick();
                setSelectedSeries(col.id);
              }}
              className={`play-chip shrink-0 inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-black whitespace-nowrap ${
                !unlocked
                  ? 'border-[var(--cel-paper-stitch)] bg-[var(--bg-soft)] text-[var(--text-muted)] opacity-60 cursor-not-allowed'
                  : active
                    ? 'border-[var(--cel-ink)] bg-[var(--accent)] text-[var(--accent-contrast)] cursor-pointer'
                    : 'border-[var(--cel-ink)]/65 bg-[var(--cel-paper-well)] text-[var(--text-ink)] cursor-pointer'
              }`}
            >
              {!unlocked && <Lock className="h-2.5 w-2.5" />}
              <span>{unlocked ? col.name : `Lv.${reqLv}`}</span>
            </button>
          );
        })}
      </div>

      {/* Main Split: Tactile SVG Wheel + Spin / Risk-It Control Deck */}
      <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] items-center gap-5">
        {/* SVG Collector Wheel with Brass Rim, Pegs & Clacker */}
        <div className="relative mx-auto flex h-[248px] w-[248px] items-center justify-center select-none">
          {/* Top Brass Clacker Needle */}
          <div
            className="pointer-events-none absolute -top-2 left-1/2 z-30 -translate-x-1/2 transition-transform duration-75"
            style={{
              transform: `translateX(-50%) rotate(${clackerKick ? -22 : 0}deg)`,
              transformOrigin: '50% 4px',
            }}
          >
            <svg width="28" height="34" viewBox="0 0 28 34" fill="none">
              <path
                d="M14 32L4 9C3.2 5.5 6 2 9.8 2H18.2C22 2 24.8 5.5 24 9L14 32Z"
                fill="#C9962B"
                stroke="#261923"
                strokeWidth="2.2"
              />
              <circle cx="14" cy="9" r="3.5" fill="#FFF4CC" />
            </svg>
          </div>

          {/* Outer Brass & Porcelain Rim */}
          <div
            className="relative h-[236px] w-[236px] rounded-full p-2 shadow-[0_12px_28px_rgba(38,25,35,0.2)]"
            style={{
              background: isFeverActive
                ? 'conic-gradient(from 0deg, #E5B44B, #EC95B6, #A864D8, #4A86D9, #E5B44B)'
                : 'linear-gradient(145deg, #F3D58D 0%, #C9962B 52%, #8F6518 100%)',
            }}
          >
            <svg
              viewBox="0 0 220 220"
              className="h-full w-full rounded-full"
              style={{ transform: `rotate(${rotationDeg}deg)` }}
            >
              {wedges.map((w, i) => {
                const startRad = ((i * sliceDeg - 90) * Math.PI) / 180;
                const endRad = (((i + 1) * sliceDeg - 90) * Math.PI) / 180;
                const midDeg = i * sliceDeg + sliceDeg / 2;
                const x1 = 110 + 106 * Math.cos(startRad);
                const y1 = 110 + 106 * Math.sin(startRad);
                const x2 = 110 + 106 * Math.cos(endRad);
                const y2 = 110 + 106 * Math.sin(endRad);
                const d = `M 110 110 L ${x1.toFixed(2)} ${y1.toFixed(2)} A 106 106 0 0 1 ${x2.toFixed(
                  2
                )} ${y2.toFixed(2)} Z`;

                return (
                  <g key={w.id}>
                    <path d={d} fill={w.color} stroke="#261923" strokeWidth="1.4" />
                    <g transform={`rotate(${midDeg} 110 110)`}>
                      <text
                        x="110"
                        y="35"
                        textAnchor="middle"
                        fontSize="16"
                        aria-hidden="true"
                      >
                        {w.icon}
                      </text>
                      <text
                        x="110"
                        y="51"
                        textAnchor="middle"
                        fill={w.textColor}
                        fontSize="7.8"
                        fontWeight="900"
                        letterSpacing="0.06em"
                      >
                        {w.shortLabel}
                      </text>
                    </g>
                    {/* Rim Brass Peg */}
                    <circle
                      cx={(110 + 101 * Math.cos(startRad)).toFixed(1)}
                      cy={(110 + 101 * Math.sin(startRad)).toFixed(1)}
                      r="3"
                      fill="#FFF4CC"
                      stroke="#261923"
                      strokeWidth="1.1"
                    />
                  </g>
                );
              })}
              {/* Inner Hub Medallion */}
              <circle cx="110" cy="110" r="27" fill="#261923" stroke="#E5B44B" strokeWidth="3" />
              <circle cx="110" cy="110" r="19" fill="#C95A82" />
              <text
                x="110"
                y="114"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="10"
                fontWeight="900"
              >
                {isFeverActive ? 'FEVER' : 'SPIN'}
              </text>
            </svg>
          </div>
        </div>

        {/* Right Side: Interactive Spin Controls OR Push-Your-Luck Risk-It Gamble Deck */}
        <div className="relative z-10 space-y-3">
          {!pending ? (
            <>
              <div
                className="rounded-2xl border-[2.5px] border-[var(--cel-ink)] bg-[var(--cel-ledger-row)] p-4 space-y-3"
                style={{
                  boxShadow:
                    'inset 2px 2px 0 var(--cel-bevel-light), 3px 4px 0 0 var(--cel-shadow)',
                }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-muted)]">Target Series</span>
                  <span className="font-black text-[var(--text-ink)]">
                    {selectedSeriesName}
                  </span>
                </div>

                {/* Power Charge Bar when Holding */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-[var(--text-muted)]">
                    <span>{isCharging ? 'Release to Spin!' : 'Tap or Hold to Charge Spin'}</span>
                    <span className="font-mono-num text-[var(--text-ink)]">
                      {isCharging ? `${chargePct}%` : isFeverActive ? 'FEVER ×2' : 'READY'}
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-lg bg-[#2B2127] border-2 border-[var(--cel-ink)] p-[1.5px]">
                    <div
                      className="h-full rounded-[4px] transition-all duration-75"
                      style={{
                        width: `${isCharging ? Math.max(8, chargePct) : isFeverActive ? 100 : 0}%`,
                        background:
                          'linear-gradient(90deg, #57B8CC 0%, #8B45C4 55%, #F4C549 100%)',
                      }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  data-no-hold-info="true"
                  disabled={!canSpin}
                  onPointerDown={handleSpinPressStart}
                  onPointerUp={handleSpinPressEnd}
                  onPointerLeave={() => {
                    if (isCharging) handleSpinPressEnd();
                  }}
                  onClick={() => {
                    if (!isCharging && canSpin) launchSpin(0.6);
                  }}
                  className={`w-full flex min-h-[44px] items-center justify-center gap-2 rounded-xl py-3 px-4 font-display text-sm font-black transition-all ${
                    canSpin
                      ? isFeverActive
                        ? 'play-btn-pop bg-[#F4C549] text-[#2A1E24] cursor-pointer'
                        : 'btn-boutique-primary cursor-pointer'
                      : 'border-2 border-[var(--cel-ink)]/40 bg-[var(--cel-paper-well)] text-[var(--text-muted)] cursor-not-allowed'
                  }`}
                  style={
                    canSpin && isFeverActive
                      ? { borderWidth: '2.5px', borderColor: 'var(--cel-ink)' }
                      : undefined
                  }
                >
                  <RotateCw className={`h-4 w-4 ${isSpinning ? 'animate-spin' : ''}`} />
                  {isSpinning
                    ? 'Spinning…'
                    : bonusSpins > 0
                      ? isFeverActive
                        ? `SPIN FEVER (${bonusSpins} Token${bonusSpins > 1 ? 's' : ''})`
                        : `Use Spin Token (${bonusSpins})`
                      : 'Earn Spin Tokens in Briefs'}
                </button>
              </div>

              {respinToast && (
                <div
                  className="animate-pop-reveal relative overflow-hidden rounded-2xl border-[2.5px] border-[var(--cel-ink)] bg-[#194032] px-3.5 py-2.5"
                  style={{ boxShadow: '3px 4px 0 0 var(--cel-shadow)' }}
                >
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <GameIcon name="clover" size={22} />
                      <p className="font-display text-xs sm:text-sm font-black uppercase tracking-wider text-[#FBE39A]">
                        Luck Surge!!
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-md border border-[var(--cel-ink)] bg-[#2F7D5C] px-2 py-0.5 font-mono-num text-[10px] font-black text-white">
                        +2.0%
                      </span>
                      <span className="rounded-md border border-[var(--cel-ink)] bg-[#F4C549] px-2 py-0.5 font-mono-num text-[10px] font-black text-[#2A1E24]">
                        ✦ +2
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* PUSH-YOUR-LUCK "RISK IT! UPGRADE FOIL" GAMBLE DECK */
            <div
              className="animate-pop-reveal rounded-2xl border-[2.5px] border-[var(--cel-ink)] bg-[var(--cel-ledger-row)] p-4 space-y-3"
              style={{
                boxShadow:
                  pending.currentTier === 'mythic'
                    ? 'inset 0 0 0 2.5px #E6A826, 3.5px 4.5px 0 0 var(--cel-shadow)'
                    : pending.currentTier === 'epic'
                      ? 'inset 0 0 0 2.5px #7B54BA, 3.5px 4.5px 0 0 var(--cel-shadow)'
                      : 'inset 2px 2px 0 var(--cel-bevel-light), 3px 4px 0 0 var(--cel-shadow)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="inline-block rounded-md border-[1.5px] border-[var(--cel-ink)] px-2 py-0.5 font-mono-num text-[10px] font-black uppercase tracking-wider"
                    style={{
                      backgroundColor:
                        pending.currentTier === 'mythic'
                          ? '#F4C549'
                          : pending.currentTier === 'epic'
                            ? '#7B54BA'
                            : 'var(--accent)',
                      color: pending.currentTier === 'mythic' ? '#2A1E24' : '#FFFFFF',
                    }}
                  >
                    {pending.busted
                      ? 'Consolation Drop + +1.5% Luck!'
                      : riskPhase === 'won'
                        ? '★ FOIL UPGRADED!'
                        : 'Wheel Prize Ready'}
                  </span>
                  <h3 className="mt-1.5 font-display text-base font-black text-[var(--text-ink)]">
                    {pending.busted
                      ? '1× Mystery Foil + +1.5% Collector Luck'
                      : pending.currentTier === 'mythic'
                        ? `★ 24K MYTHIC CHASE (${pending.currentCount}× ${selectedSeriesName})`
                        : pending.currentTier === 'epic'
                          ? `✦ Prism Epic Foil (${pending.currentCount}× ${selectedSeriesName})`
                          : `${pending.wedge.label} (${pending.currentCount}× ${selectedSeriesName})`}
                  </h3>
                </div>
                <span className="text-2xl">{pending.currentTier === 'mythic' ? '👑' : pending.currentTier === 'epic' ? '🔮' : pending.wedge.icon}</span>
              </div>

              {/* Anticipation Fate Dial Bar for Risk-It Gamble */}
              {(canRiskUpgrade || riskPhase === 'rolling' || riskPhase === 'won' || riskPhase === 'pity') && (
                <div className="space-y-1.5 rounded-xl border-2 border-[var(--cel-ink)] bg-[var(--cel-paper-well)] p-2.5">
                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider">
                    <span className="text-[#1E7B52] dark:text-[#7CE8B9]">
                      Upgrade ({winThresholdPct}%) →{' '}
                      {pending.currentTier === 'epic' ? '24K Mythic' : 'Prism Epic'}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      Pity ({100 - winThresholdPct}%): 1× + Luck
                    </span>
                  </div>
                  <div className="relative h-4 w-full overflow-hidden rounded-lg border-2 border-[var(--cel-ink)] bg-[#2B2127]">
                    {/* Win Zone */}
                    <div
                      className="absolute inset-y-0 left-0"
                      style={{
                        width: `${winThresholdPct}%`,
                        background:
                          pending.currentTier === 'epic'
                            ? 'linear-gradient(90deg, #E6A826, #F7D260)'
                            : 'linear-gradient(90deg, #7B54BA, #C95A82)',
                      }}
                    />
                    {/* Animated Anticipation Needle */}
                    <div
                      className="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 rounded-full bg-white ring-2 ring-[#2A1E24]"
                      style={{ left: `${riskNeedlePct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Action Buttons: Keep & Unbox vs Risk It! */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={riskPhase === 'rolling'}
                  onClick={handleKeepAndUnbox}
                  className="play-btn-pop flex-1 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#F4C549] px-4 py-2 text-xs font-black text-[#2A1E24] whitespace-nowrap cursor-pointer"
                  style={{ borderWidth: '2px', borderColor: 'var(--cel-ink)' }}
                >
                  <Gift className="h-3.5 w-3.5" />
                  <span>Keep &amp; Unbox Foil</span>
                </button>

                {canRiskUpgrade && (
                  <button
                    type="button"
                    onClick={handleRiskIt}
                    className="play-btn-pop flex-1 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#734EA8] px-4 py-2 text-xs font-black text-[#FAF5EA] whitespace-nowrap cursor-pointer"
                    style={{ borderWidth: '2px', borderColor: 'var(--cel-ink)' }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      Risk It! ({winThresholdPct}%)
                    </span>
                  </button>
                )}

                {pending.currentTier === 'mythic' && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-[#B87614] dark:text-[#F4C549]">
                    <ShieldCheck className="h-4 w-4" />
                    MAX TIER!
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
