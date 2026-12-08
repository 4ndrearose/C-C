import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight,
  Check,
  ChevronRight,
  Coins,
  FastForward,
  Home,
  RefreshCw,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import { COLLECTION_SERIES } from '../game/foilSeries';
import { CARD_VARIANT_META, RARITY_META } from '../game/itemEngine';
import {
  getMiniatureItem,
  getMiniatureCardVariant,
  getMiniatureSerial,
  getMiniSeriesCompletion,
  MINIATURE_CATEGORY_META,
  miniatureToFoilCatalogAdapter,
} from '../game/miniaturesCatalog';
import {
  DUP_SWAP_TARGET,
  DUP_TICKET_TARGET,
  DUP_TOKEN_TARGET,
  getDuplicateShardValue,
} from '../game/missionsEngine';
import { soundEngine } from '../game/soundEngine';
import { OwnedMiniature, Rarity } from '../game/types';
import { ConfettiBurst } from './ConfettiBurst';
import { FoilCard } from './FoilCard';
import { FoilCrestGlyph, FoilPackRipStage, PackUpgradeTier } from './FoilPackRipStage';
import { GameIcon, RARITY_GAME_ICON } from './GameIcon';
import { MiniatureArtwork } from './MiniatureArtwork';
import { MythicStarburstSeal, NewStarburstBadge } from './RarityHangTag';

export interface MiniaturePackRevealModalProps {
  minis: OwnedMiniature[];
  packTitle?: string;
  packUpgradeTier?: PackUpgradeTier;
  newlyDiscoveredMiniIds?: string[];
  discoveredMiniSet: Set<string>;
  ownedMiniatures: OwnedMiniature[];
  skipShake?: boolean;
  dupMeters?: {
    tokenShards: number;
    swapShards: number;
    ticketShards: number;
  };
  onClose: () => void;
  onPlaceInDollhouse?: (mini: OwnedMiniature) => void;
  onGoToDollhouse?: () => void;
  onPopAnother?: () => void;
  onTradeDuplicateMini?: (
    instanceId: string,
    option: 'swap' | 'tokens' | 'tickets'
  ) => {
    ok: boolean;
    label: string;
    swappedMini?: OwnedMiniature;
  } | null;
}

type UnboxStage = 'foil' | 'card_ready' | 'card_flipping' | 'card_revealed' | 'summary';

const RARITY_ORDER: Record<Rarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  mythic: 4,
};

const RARITY_GLOW_HEX: Record<Rarity, string> = {
  common: '#8B7F8C',
  uncommon: '#3D9E7A',
  rare: '#4A86D9',
  epic: '#A864D8',
  mythic: '#E5B44B',
};

const RARITY_STARS: Record<Rarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  mythic: 5,
};

const FLIP_SUSPENSE_MS: Record<Rarity, number> = {
  common: 180,
  uncommon: 230,
  rare: 340,
  epic: 540,
  mythic: 760,
};

function getMiniEffectiveRarity(owned: OwnedMiniature): Rarity {
  const cat = getMiniatureItem(owned.miniId);
  const variant = getMiniatureCardVariant(owned);
  if (variant === 'goldPlated') return 'mythic';
  return cat?.rarity ?? 'common';
}

function getMiniSortScore(owned: OwnedMiniature): number {
  const cat = getMiniatureItem(owned.miniId);
  const base = RARITY_ORDER[cat?.rarity ?? 'common'] * 10;
  const variant = getMiniatureCardVariant(owned);
  const variantBonus =
    variant === 'goldPlated'
      ? 14
      : variant === 'holo'
        ? 4
        : variant === 'reverseFoil'
          ? 2
          : 0;
  return base + variantBonus;
}

const MINI_TRADE_TOKENS: Record<Rarity, number> = {
  common: 1,
  uncommon: 1,
  rare: 2,
  epic: 3,
  mythic: 4,
};

const MINI_TRADE_TICKETS: Record<Rarity, number> = {
  common: 1,
  uncommon: 1,
  rare: 2,
  epic: 2,
  mythic: 3,
};

export const MiniaturePackRevealModal: React.FC<MiniaturePackRevealModalProps> = ({
  minis,
  packTitle,
  packUpgradeTier = 'standard',
  newlyDiscoveredMiniIds = [],
  discoveredMiniSet,
  ownedMiniatures,
  skipShake = false,
  dupMeters = { tokenShards: 0, swapShards: 0, ticketShards: 0 },
  onClose,
  onPlaceInDollhouse,
  onGoToDollhouse,
  onPopAnother,
  onTradeDuplicateMini,
}) => {
  const [swappedMinis, setSwappedMinis] = useState<Record<string, OwnedMiniature>>({});
  const [tradedMinis, setTradedMinis] = useState<
    Record<string, { option: 'swap' | 'tokens' | 'tickets'; label: string }>
  >({});

  // Order cards ascending by rarity ("hit in the back!") unless inspecting a single miniature
  const packCards = useMemo(() => {
    const resolved = minis.map((m) => swappedMinis[m.instanceId] ?? m);
    if (skipShake || resolved.length <= 1) return resolved;
    return [...resolved].sort((a, b) => getMiniSortScore(a) - getMiniSortScore(b));
  }, [minis, skipShake, swappedMinis]);

  const isMultiPack = packCards.length > 1;
  const topCard = packCards[packCards.length - 1] ?? minis[0];
  const topMiniCat = useMemo(
    () => (topCard ? getMiniatureItem(topCard.miniId) : undefined),
    [topCard]
  );
  const topRarity = useMemo(
    () => (topCard ? getMiniEffectiveRarity(topCard) : 'common'),
    [topCard]
  );
  const topGlowHex = RARITY_GLOW_HEX[topRarity];

  const topAdapted = useMemo(() => {
    if (!topCard || !topMiniCat) return null;
    return miniatureToFoilCatalogAdapter(topMiniCat, topCard);
  }, [topMiniCat, topCard]);

  const [stage, setStage] = useState<UnboxStage>(skipShake ? 'card_revealed' : 'foil');
  const [cardIndex, setCardIndex] = useState(0);
  const [revealSeq, setRevealSeq] = useState(0);
  const [confettiActive, setConfettiActive] = useState(skipShake);
  const [placedIdSet, setPlacedIdSet] = useState<Set<string>>(() => new Set());
  const [cardBackTilt, setCardBackTilt] = useState({ rx: 0, ry: 0, sx: 50, sy: 50 });

  const flipTimerRef = useRef<number | null>(null);
  const confettiTimerRef = useRef<number | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const clearTimers = useCallback(() => {
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
    if (confettiTimerRef.current !== null) {
      window.clearTimeout(confettiTimerRef.current);
      confettiTimerRef.current = null;
    }
  }, []);

  const firstInstanceId = packCards[0]?.instanceId ?? '';
  useEffect(() => {
    clearTimers();
    setCardIndex(0);
    setRevealSeq(0);
    setStage(skipShake ? 'card_revealed' : 'foil');
    setConfettiActive(skipShake);
    setPlacedIdSet(new Set());
    setSwappedMinis({});
    setTradedMinis({});
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstInstanceId, skipShake]);

  const newMiniIdSet = useMemo(() => new Set(newlyDiscoveredMiniIds), [newlyDiscoveredMiniIds]);

  const copiesByMiniId = useMemo(() => {
    const counts: Record<string, number> = {};
    const seen = new Set<string>();
    for (const m of ownedMiniatures) {
      seen.add(m.instanceId);
      counts[m.miniId] = (counts[m.miniId] ?? 0) + 1;
    }
    for (const card of packCards) {
      if (!seen.has(card.instanceId)) {
        counts[card.miniId] = (counts[card.miniId] ?? 0) + 1;
      }
    }
    return counts;
  }, [ownedMiniatures, packCards]);

  const currentCard = packCards[Math.min(cardIndex, packCards.length - 1)] ?? minis[0];
  const currentMiniCat = useMemo(
    () => (currentCard ? getMiniatureItem(currentCard.miniId) : undefined),
    [currentCard]
  );

  const pulseConfetti = useCallback(() => {
    setConfettiActive(false);
    if (confettiTimerRef.current !== null) {
      window.clearTimeout(confettiTimerRef.current);
    }
    confettiTimerRef.current = window.setTimeout(() => {
      confettiTimerRef.current = null;
      setConfettiActive(true);
    }, 20);
  }, []);

  const currentEffectiveRarity: Rarity = currentCard
    ? getMiniEffectiveRarity(currentCard)
    : 'common';
  const currentGlowHex = RARITY_GLOW_HEX[currentEffectiveRarity];

  const finalizeCardReveal = useCallback(() => {
    clearTimers();
    soundEngine.playCardFlip(currentEffectiveRarity);
    setRevealSeq((n) => n + 1);
    setStage('card_revealed');
    pulseConfetti();
  }, [clearTimers, currentEffectiveRarity, pulseConfetti]);

  const handleCompletePull = useCallback(() => {
    clearTimers();
    setCardIndex(0);
    finalizeCardReveal();
  }, [clearTimers, finalizeCardReveal]);

  const handleTriggerFlip = useCallback(() => {
    if (stage !== 'card_ready') return;
    clearTimers();
    setStage('card_flipping');
    soundEngine.playSuspenseRiser(currentEffectiveRarity);
    const dwellMs = Math.min(360, FLIP_SUSPENSE_MS[currentEffectiveRarity]);
    flipTimerRef.current = window.setTimeout(() => {
      flipTimerRef.current = null;
      finalizeCardReveal();
    }, dwellMs);
  }, [stage, clearTimers, currentEffectiveRarity, finalizeCardReveal]);

  const handleAdvanceCard = useCallback(() => {
    clearTimers();
    if (cardIndex < packCards.length - 1) {
      const nextIdx = cardIndex + 1;
      const nextCard = packCards[nextIdx];
      const nextRarity = nextCard ? getMiniEffectiveRarity(nextCard) : currentEffectiveRarity;
      setCardIndex(nextIdx);
      setCardBackTilt({ rx: 0, ry: 0, sx: 50, sy: 50 });
      soundEngine.playCardFlip(nextRarity);
      setRevealSeq((n) => n + 1);
      setStage('card_revealed');
      pulseConfetti();
    } else if (isMultiPack) {
      soundEngine.playPop();
      setStage('summary');
      setConfettiActive(false);
    } else {
      soundEngine.playClick();
      onClose();
    }
  }, [clearTimers, cardIndex, packCards, currentEffectiveRarity, pulseConfetti, isMultiPack, onClose]);

  const handleSkipAll = useCallback(() => {
    clearTimers();
    soundEngine.playReveal(topRarity);
    if (isMultiPack) {
      setCardIndex(packCards.length - 1);
      setStage('summary');
      pulseConfetti();
    } else {
      setCardIndex(0);
      setRevealSeq((n) => n + 1);
      setStage('card_revealed');
      pulseConfetti();
    }
  }, [clearTimers, topRarity, isMultiPack, packCards.length, pulseConfetti]);

  const handleCardBackMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setCardBackTilt({
      rx: (0.5 - py) * 14,
      ry: (px - 0.5) * 16,
      sx: Math.round(px * 100),
      sy: Math.round(py * 100),
    });
  };

  const handleSwipeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleSwipeEnd = (
    e: React.PointerEvent<HTMLDivElement>,
    action: 'flip' | 'next'
  ) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) > 42) {
      if (action === 'flip') handleTriggerFlip();
      else if (dx < -35) handleAdvanceCard();
    }
  };

  if (!currentCard || !currentMiniCat || !topAdapted) return null;

  const currentVariant = getMiniatureCardVariant(currentCard);
  const currentVariantMeta = CARD_VARIANT_META[currentVariant];
  const currentRarityMeta = RARITY_META[currentMiniCat.rarity];
  const currentSeries = COLLECTION_SERIES[currentMiniCat.seriesId];
  const currentSerial = getMiniatureSerial(currentCard);
  const serialLabel = `#${String(currentSerial).padStart(3, '0')}`;
  const isFinalHitCard = isMultiPack && cardIndex === packCards.length - 1;
  const isCardNew = newMiniIdSet.has(currentCard.miniId);
  const copiesOwned = copiesByMiniId[currentCard.miniId] ?? 1;
  const isCurrentPlaced = placedIdSet.has(currentCard.instanceId);

  const mergedDiscovered = new Set(discoveredMiniSet);
  for (const m of packCards) mergedDiscovered.add(m.miniId);
  const seriesProgress = getMiniSeriesCompletion(currentMiniCat.seriesId, mergedDiscovered);
  const catMeta = MINIATURE_CATEGORY_META[currentMiniCat.category];

  const stageModalWidth =
    stage === 'summary' ? 'max-w-[540px]' : 'max-w-[430px]';

  const modalContent = (
    <div
      className="fixed inset-0 z-[125] flex h-[100dvh] items-center justify-center bg-[#0C101C]/82 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={packTitle ?? 'Miniature Foil Pack Reveal'}
    >
      <div
        className={`unbox-stage-bg relative flex w-full ${stageModalWidth} max-h-[92dvh] flex-col overflow-hidden rounded-3xl border border-white/15 text-[#FAF8F5] shadow-[0_24px_70px_rgba(0,0,0,0.68)] transition-[max-width] duration-300`}
      >
        <ConfettiBurst
          key={`${currentCard.instanceId}-${revealSeq}`}
          active={confettiActive && (stage === 'card_revealed' || stage === 'summary')}
          rarity={stage === 'summary' ? topRarity : currentEffectiveRarity}
        />

        {/* Clean Pinned Top Bar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#141928]/90 px-3.5 py-2">
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            <GameIcon
              name={skipShake ? 'loupe' : stage === 'summary' ? 'sparkle' : 'gift'}
              size={22}
            />

            {isMultiPack ? (
              <div
                className="flex items-center gap-1.5 min-w-0"
                aria-label={`${cardIndex + 1} of ${packCards.length}`}
              >
                {packCards.map((card, idx) => {
                  const r = getMiniEffectiveRarity(card);
                  const revealed =
                    stage === 'summary' ||
                    idx < cardIndex ||
                    (idx === cardIndex && stage === 'card_revealed');
                  const active =
                    stage !== 'summary' && stage !== 'foil' && idx === cardIndex;
                  return (
                    <span
                      key={card.instanceId}
                      className={`h-2 shrink-0 rounded-full transition-all duration-300 ${
                        active ? 'w-4' : 'w-2'
                      }`}
                      style={{
                        backgroundColor: revealed
                          ? RARITY_GLOW_HEX[r]
                          : active
                            ? '#FAF8F5'
                            : 'rgba(255,255,255,0.22)',
                        boxShadow:
                          revealed || active ? `0 0 8px ${RARITY_GLOW_HEX[r]}90` : 'none',
                      }}
                    />
                  );
                })}
                <span className="ml-1 shrink-0 font-mono-num text-[11px] font-black text-white/80">
                  {stage === 'summary'
                    ? `${packCards.length}/${packCards.length}`
                    : `${cardIndex + 1}/${packCards.length}`}
                </span>
              </div>
            ) : (
              <span className="font-display text-xs font-extrabold tracking-wide text-white/85">
                {skipShake ? currentMiniCat.name : (packTitle ?? `${currentSeries.seriesTitle} Mini`)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {stage !== 'card_revealed' && stage !== 'summary' ? (
              <button
                type="button"
                onClick={handleSkipAll}
                className="flex h-8 items-center gap-1 rounded-xl bg-white/10 px-2.5 text-[11px] font-extrabold text-white/85 transition-colors hover:bg-white/20 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <FastForward className="h-3.5 w-3.5" />
                {isMultiPack && <span>Grid</span>}
              </button>
            ) : (
              <>
                {isMultiPack && stage === 'card_revealed' && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setStage('summary');
                    }}
                    className="flex h-8 items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-2.5 text-[11px] font-extrabold text-white/90 transition-colors hover:bg-white/20 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#E5B44B]" />
                    <span>Overview</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onClose();
                  }}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-[#FAF8F5] transition-colors hover:bg-white/20 cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {/* STAGE 1: TACTILE 3D FOIL SLICE & CARD PULL (SHARED WITH CLOTHING) */}
          {stage === 'foil' && (
            <FoilPackRipStage
              catalog={topAdapted.catalog}
              ownedItem={topAdapted.ownedItem}
              topRarity={topRarity}
              cardCount={packCards.length}
              packUpgradeTier={packUpgradeTier}
              topGlowHex={topGlowHex}
              onCompletePull={handleCompletePull}
            />
          )}

          {/* STAGE 2: FACE-DOWN SERIES CARD BACK + FLIP */}
          {(stage === 'card_ready' || stage === 'card_flipping') && (
            <div className="flex flex-col items-center py-2 select-none">
              <div
                className="relative flex items-center justify-center py-2"
                style={{ perspective: '1200px' }}
              >
                <div
                  className={`pointer-events-none absolute -inset-6 rounded-full blur-2xl transition-all duration-300 ${
                    stage === 'card_flipping'
                      ? 'opacity-95 scale-115'
                      : currentEffectiveRarity === 'mythic' ||
                          currentEffectiveRarity === 'epic'
                        ? 'opacity-70 scale-105'
                        : 'opacity-45 scale-95'
                  }`}
                  style={{
                    background: `radial-gradient(circle, ${currentGlowHex}95 0%, ${currentGlowHex}30 48%, transparent 72%)`,
                  }}
                />

                {(currentEffectiveRarity === 'mythic' ||
                  (currentEffectiveRarity === 'epic' && stage === 'card_flipping')) && (
                  <div
                    className="animate-mythic-halo pointer-events-none absolute -inset-3 rounded-[26px] opacity-85 blur-[2px]"
                    style={{
                      background:
                        currentEffectiveRarity === 'mythic'
                          ? 'conic-gradient(from 0deg, #FBBF24, #F472B6, #38BDF8, #A855F7, #FDE047, #FBBF24)'
                          : 'conic-gradient(from 0deg, #C084FC, #38BDF8, #F472B6, #C084FC)',
                    }}
                  />
                )}

                {/* Underlying Stack Depth Edges */}
                {packCards.length - 1 - cardIndex > 0 && (
                  <>
                    <div
                      className="pointer-events-none absolute h-[240px] w-[178px] sm:h-[260px] sm:w-[192px] rounded-[20px] border border-white/15 bg-[#1B2236]"
                      style={{ transform: 'translate(6px, 7px) rotate(2.2deg)' }}
                    />
                    {packCards.length - 1 - cardIndex > 1 && (
                      <div
                        className="pointer-events-none absolute h-[240px] w-[178px] sm:h-[260px] sm:w-[192px] rounded-[20px] border border-white/10 bg-[#141A2B]"
                        style={{ transform: 'translate(-5px, 9px) rotate(-2deg)' }}
                      />
                    )}
                  </>
                )}

                <div
                  key={currentCard.instanceId}
                  role="button"
                  tabIndex={0}
                  aria-label="Flip miniature card"
                  onClick={handleTriggerFlip}
                  onPointerMove={stage === 'card_ready' ? handleCardBackMove : undefined}
                  onPointerLeave={() => setCardBackTilt({ rx: 0, ry: 0, sx: 50, sy: 50 })}
                  onPointerDown={handleSwipeStart}
                  onPointerUp={(e) => handleSwipeEnd(e, 'flip')}
                  className={`animate-card-deal relative h-[244px] w-[182px] sm:h-[264px] sm:w-[196px] cursor-pointer overflow-hidden rounded-[20px] border-[2.5px] shadow-[0_18px_36px_rgba(0,0,0,0.65)] transition-transform ${
                    stage === 'card_flipping'
                      ? 'duration-500 ease-in'
                      : 'duration-150 ease-out'
                  } ${
                    stage === 'card_ready' &&
                    (currentEffectiveRarity === 'epic' ||
                      currentEffectiveRarity === 'mythic' ||
                      (isFinalHitCard && currentEffectiveRarity === 'rare'))
                      ? 'animate-card-heartbeat'
                      : ''
                  }`}
                  style={{
                    borderColor: `${currentGlowHex}CC`,
                    background: currentSeries.wrapperGradient,
                    transform:
                      stage === 'card_flipping'
                        ? 'rotateY(88deg) scale(1.07) translateY(-6px)'
                        : `rotateX(${cardBackTilt.rx}deg) rotateY(${cardBackTilt.ry}deg)`,
                    transformStyle: 'preserve-3d',
                    boxShadow: `0 18px 38px rgba(0,0,0,0.62), 0 0 ${
                      stage === 'card_flipping' ? '40px' : '20px'
                    } ${currentGlowHex}65`,
                  }}
                >
                  <div
                    className="pointer-events-none absolute inset-0 opacity-22"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(45deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1px, transparent 1px, transparent 14px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1px, transparent 1px, transparent 14px)',
                    }}
                  />
                  <div
                    className="pointer-events-none absolute inset-0 mix-blend-screen transition-opacity duration-150"
                    style={{
                      background: `radial-gradient(circle 140px at ${cardBackTilt.sx}% ${cardBackTilt.sy}%, rgba(255,255,255,0.34), ${currentGlowHex}28 45%, transparent 72%)`,
                    }}
                  />
                  <div
                    className="animate-foil-idle-sheen pointer-events-none absolute -inset-y-10 -left-1/2 w-[200%] opacity-40"
                    style={{
                      background:
                        'linear-gradient(112deg, transparent 36%, rgba(255,255,255,0.5) 49%, transparent 62%)',
                    }}
                  />

                  <div
                    className="absolute inset-2.5 flex flex-col items-center justify-between rounded-[14px] border p-2.5"
                    style={{ borderColor: `${currentGlowHex}65` }}
                  >
                    <div className="flex w-full items-center justify-between text-xs opacity-90">
                      <span
                        className="font-mono-num text-[8px] font-black tracking-widest uppercase"
                        style={{ color: currentSeries.accentHex }}
                      >
                        {currentSeries.seriesCode} · MINI
                      </span>
                      {isFinalHitCard ? (
                        <span className="rounded-full bg-[#E5B44B] px-1.5 py-0.5 font-mono-num text-[8px] font-black tracking-wider text-[#261923] shadow">
                          ★ HIT
                        </span>
                      ) : (
                        <span className="font-mono-num text-[9px] font-black tracking-widest text-white/80">
                          {isMultiPack ? `${cardIndex + 1}/${packCards.length}` : '✦'}
                        </span>
                      )}
                    </div>

                    <div className="relative flex flex-col items-center gap-1.5">
                      <div className="relative flex h-[74px] w-[74px] items-center justify-center">
                        <div
                          className={`absolute inset-0 rounded-full border-2 transition-transform duration-300 ${
                            stage === 'card_flipping'
                              ? 'scale-125 opacity-100'
                              : 'opacity-80'
                          }`}
                          style={{
                            borderColor: currentGlowHex,
                            background: `radial-gradient(circle, ${currentGlowHex}38 0%, transparent 70%)`,
                          }}
                        />
                        <div
                          className="flex h-[58px] w-[58px] items-center justify-center rounded-full border border-white/25 bg-[#121020]/88 shadow-inner"
                          style={{ boxShadow: `0 0 20px ${currentGlowHex}55` }}
                        >
                          <div
                            className={`transition-transform duration-300 ${
                              stage === 'card_flipping' ? 'scale-125 rotate-12' : ''
                            }`}
                          >
                            <FoilCrestGlyph
                              kind={currentSeries.crestKind}
                              color={currentSeries.accentHex}
                              secondary={currentSeries.secondaryHex}
                              size={32}
                            />
                          </div>
                        </div>
                      </div>
                      <span className="max-w-[144px] font-display text-[11px] font-extrabold text-white/95 drop-shadow">
                        {currentSeries.seriesTitle}
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide"
                      style={{
                        borderColor: `${currentGlowHex}80`,
                        backgroundColor: 'rgba(15,14,26,0.78)',
                        color: '#FAF6F8',
                      }}
                    >
                      <Sparkles className="h-3 w-3" style={{ color: currentGlowHex }} />
                      <span>Tap to Flip</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STAGE 3: SPOTLIGHT FOIL CARD REVEAL */}
          {stage === 'card_revealed' && (
            <div className="space-y-2.5">
              <div
                onPointerDown={handleSwipeStart}
                onPointerUp={(e) => handleSwipeEnd(e, 'next')}
                className="min-w-0"
              >
                <FoilCard
                  rarity={currentMiniCat.rarity}
                  cardVariant={currentVariant}
                  slabGrade={currentCard.slabGrade}
                  serialNumber={currentSerial}
                  enableTilt
                  className="animate-pop-reveal relative overflow-hidden rounded-2xl border-[2.5px] border-[#1E1A1D] bg-[#161B29] shadow-[0_6px_0_#0D101A]"
                >
                  <div className="relative flex flex-col items-center px-3.5 pt-2.5 pb-3 text-center">
                    {/* Ambient Pedestal Stage Backdrop */}
                    <img
                      src="/src/assets/images/unbox_pedestal_stage_1796428025738.jpg"
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top opacity-85"
                    />
                    <div
                      className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#161B29]/25 via-[#161B29]/20 to-[#161B29]/95"
                      aria-hidden="true"
                    />

                    {/* Volumetric Rarity Spotlight Cone */}
                    <div
                      className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-55"
                      style={{
                        background: `radial-gradient(ellipse 58% 72% at 50% 14%, ${currentGlowHex} 0%, transparent 78%)`,
                      }}
                    />

                    {/* NEW! Starburst OR DUPLICATE ×N Badge */}
                    {isCardNew ? (
                      <div className="animate-stamp-bounce absolute right-2 top-2 z-20 rotate-6">
                        <NewStarburstBadge />
                      </div>
                    ) : !skipShake && copiesOwned >= 2 ? (
                      <div className="animate-stamp-bounce absolute right-2 top-2 z-20 rounded-xl border-2 border-[#1E1A1D] bg-[#F59E0B] px-2 py-0.5 font-mono-num text-[10px] font-black uppercase tracking-wide text-[#1E1A1D] shadow-[0_2px_0_#1E1A1D]">
                        DUP · ×{copiesOwned}
                      </div>
                    ) : null}

                    {/* Mythic Collector Seal */}
                    {currentEffectiveRarity === 'mythic' && (
                      <div className="animate-stamp-bounce absolute left-2 top-2 z-20 -rotate-6">
                        <MythicStarburstSeal size={42} />
                      </div>
                    )}

                    {/* Compact Rarity Crest + Serial + Card Variant */}
                    <div
                      className="relative z-10 flex items-center gap-1.5 rounded-lg border-2 border-[#1E1A1D] px-2 py-0.5 font-mono-num text-[10px] font-black uppercase text-[#1E1A1D] shadow-[0_2px_0_#1E1A1D]"
                      style={{ backgroundColor: currentGlowHex }}
                    >
                      <GameIcon
                        name={RARITY_GAME_ICON[currentEffectiveRarity]}
                        size={14}
                      />
                      <span>{serialLabel}</span>
                      {currentCard.isFirstEdition && <span>· 1ST</span>}
                      {currentVariant !== 'standard' && (
                        <span>· ★ {currentVariantMeta.label}</span>
                      )}
                    </div>

                    {/* Hero Miniature Artwork — Sized for Zero-Scroll Fit */}
                    <div className="relative z-10 my-2 flex flex-col items-center">
                      <div className="animate-float-slow drop-shadow-[0_14px_18px_rgba(0,0,0,0.68)]">
                        <MiniatureArtwork
                          item={currentMiniCat}
                          finish={currentCard.finish}
                          cardVariant={currentVariant}
                          size={146}
                          priority
                        />
                      </div>
                    </div>

                    {/* Clean Item Name + Category + Rarity */}
                    <h2 className="relative z-10 font-display text-lg font-extrabold leading-tight text-[#FAF8F5]">
                      {currentMiniCat.name}
                    </h2>

                    {/* Compact Rarity Stars + Category Row */}
                    <div
                      className="relative z-10 mt-1 flex items-center gap-1"
                      aria-label={`${currentRarityMeta.label} rarity`}
                    >
                      <span
                        className="rounded-md px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white/90 mr-1"
                        style={{ backgroundColor: `${catMeta.accent}45` }}
                      >
                        {catMeta.label}
                      </span>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <span
                          key={star}
                          className="text-xs leading-none"
                          style={{
                            color:
                              star <= RARITY_STARS[currentEffectiveRarity]
                                ? currentGlowHex
                                : 'rgba(255,255,255,0.18)',
                            textShadow:
                              star <= RARITY_STARS[currentEffectiveRarity]
                                ? `0 0 8px ${currentGlowHex}95`
                                : 'none',
                          }}
                        >
                          ★
                        </span>
                      ))}
                      <span
                        className="ml-1 rounded-md border px-1.5 py-0.5 font-mono-num text-[9px] font-black uppercase tracking-wider"
                        style={{
                          borderColor: `${currentGlowHex}70`,
                          color: currentGlowHex,
                          backgroundColor: 'rgba(15,14,24,0.6)',
                        }}
                      >
                        {currentEffectiveRarity === 'mythic'
                          ? '★ MYTHIC'
                          : currentRarityMeta.label}
                      </span>
                    </div>

                    {/* Compact Zeigarnik Series Completion Bar */}
                    <div className="relative z-10 mt-2 w-full max-w-[260px] rounded-xl border border-white/12 bg-black/42 px-2.5 py-1.5 backdrop-blur-sm">
                      <div className="flex items-center justify-between text-[10px] font-extrabold">
                        <span className="text-white/85">
                          {currentSeries.seriesCode} · {currentSeries.seriesTitle}
                        </span>
                        <span
                          className="font-mono-num"
                          style={{ color: currentSeries.accentHex }}
                        >
                          {seriesProgress.found}/{seriesProgress.total}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${seriesProgress.pct}%`,
                            background: `linear-gradient(90deg, ${currentSeries.accentHex}, ${currentGlowHex})`,
                            boxShadow: `0 0 8px ${currentGlowHex}`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </FoilCard>
              </div>

              {/* Compact Single-Row Duplicate Trade Meter Bar (8 dups = 1 Token, 5 = Swap, 4 = Ticket) */}
              {(() => {
                const origKey =
                  Object.keys(swappedMinis).find(
                    (k) => swappedMinis[k].instanceId === currentCard.instanceId
                  ) ?? currentCard.instanceId;
                const tradeEntry = tradedMinis[origKey] ?? tradedMinis[currentCard.instanceId];
                const isDup =
                  !skipShake &&
                  !isCardNew &&
                  !(tradeEntry && tradeEntry.option === 'swap') &&
                  copiesOwned >= 2;
                const shardGain = getDuplicateShardValue(currentMiniCat.rarity);
                const nextSwap = dupMeters.swapShards + shardGain;
                const nextTok = dupMeters.tokenShards + shardGain;
                const nextTix = dupMeters.ticketShards + shardGain;

                if (tradeEntry) {
                  return (
                    <div className="animate-pop-reveal flex items-center justify-between gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/18 px-3 py-1.5 text-[11px] font-extrabold text-emerald-200">
                      <span className="flex items-center gap-1.5">
                        <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                        <span>{tradeEntry.label}</span>
                      </span>
                      <span className="rounded-md bg-emerald-400/20 px-1.5 py-0.5 font-mono-num text-[9px] uppercase text-emerald-200 shrink-0">
                        Traded
                      </span>
                    </div>
                  );
                }

                if (!isDup || !onTradeDuplicateMini) return null;

                const triggerMiniTrade = (opt: 'swap' | 'tokens' | 'tickets') => {
                  const res = onTradeDuplicateMini(currentCard.instanceId, opt);
                  if (!res || !res.ok) return;
                  if (opt === 'swap' && res.swappedMini) {
                    soundEngine.playReveal('rare');
                    setSwappedMinis((prev) => ({
                      ...prev,
                      [currentCard.instanceId]: res.swappedMini!,
                    }));
                    setTradedMinis((prev) => ({
                      ...prev,
                      [currentCard.instanceId]: { option: opt, label: res.label },
                    }));
                    pulseConfetti();
                  } else {
                    soundEngine.playCoin();
                    setTradedMinis((prev) => ({
                      ...prev,
                      [currentCard.instanceId]: { option: opt, label: res.label },
                    }));
                  }
                };

                return (
                  <div className="rounded-xl border border-amber-400/40 bg-amber-500/12 p-2 space-y-1.5">
                    <div className="flex items-center justify-between px-0.5 text-[10px] font-black uppercase tracking-wider text-amber-200">
                      <span className="flex items-center gap-1">
                        <ArrowLeftRight className="h-3 w-3 text-amber-300" />
                        <span>Trade Duplicate (+{shardGain}pt)</span>
                      </span>
                      <span className="font-mono-num text-amber-200/80">
                        8pt = 1 Token
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => triggerMiniTrade('swap')}
                        className="flex items-center justify-center gap-1 rounded-xl border border-violet-300/45 bg-violet-500/25 px-2 py-2 text-[10px] font-extrabold text-violet-100 transition-all hover:bg-violet-500/40 active:scale-95 cursor-pointer whitespace-nowrap"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-violet-200" />
                        <span>
                          {nextSwap >= DUP_SWAP_TARGET
                            ? 'Swap Now!'
                            : `Swap ${dupMeters.swapShards}/${DUP_SWAP_TARGET}`}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerMiniTrade('tokens')}
                        className="flex items-center justify-center gap-1 rounded-xl border border-amber-300/45 bg-amber-500/25 px-2 py-2 text-[10px] font-extrabold text-amber-100 transition-all hover:bg-amber-500/40 active:scale-95 cursor-pointer whitespace-nowrap"
                      >
                        <Coins className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <span>
                          {nextTok >= DUP_TOKEN_TARGET
                            ? '+1 Token!'
                            : `Token ${dupMeters.tokenShards}/${DUP_TOKEN_TARGET}`}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerMiniTrade('tickets')}
                        className="flex items-center justify-center gap-1 rounded-xl border border-violet-300/45 bg-violet-500/25 px-2 py-2 text-[10px] font-extrabold text-violet-100 transition-all hover:bg-violet-500/40 active:scale-95 cursor-pointer whitespace-nowrap"
                      >
                        <Ticket className="h-3.5 w-3.5 shrink-0 text-violet-200" />
                        <span>
                          {nextTix >= DUP_TICKET_TARGET
                            ? '+1 Ticket!'
                            : `Ticket ${dupMeters.ticketShards}/${DUP_TICKET_TARGET}`}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Compact Pinned-Feel Action Row */}
              <div className="flex items-center gap-2">
                {onPlaceInDollhouse &&
                  !(
                    tradedMinis[currentCard.instanceId] &&
                    tradedMinis[currentCard.instanceId].option !== 'swap'
                  ) && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPop();
                      onPlaceInDollhouse(currentCard);
                      setPlacedIdSet((prev) => {
                        const next = new Set(prev);
                        next.add(currentCard.instanceId);
                        return next;
                      });
                    }}
                    className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-black transition-all active:scale-95 cursor-pointer ${
                      isCurrentPlaced
                        ? 'border-[#34D399]/60 bg-[#10B981]/22 text-[#6EE7B7]'
                        : 'border-[#34D399]/30 bg-[#10B981] text-white shadow-[0_4px_14px_rgba(16,185,129,0.35)] hover:bg-[#059669]'
                    }`}
                  >
                    {isCurrentPlaced ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>Placed</span>
                      </>
                    ) : (
                      <>
                        <Home className="h-4 w-4" />
                        <span>Place in House</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleAdvanceCard}
                  className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-black text-white shadow-[0_4px_16px_rgba(225,29,72,0.38)] transition-all hover:brightness-110 active:scale-95 cursor-pointer"
                >
                  <span>
                    {cardIndex < packCards.length - 1
                      ? `Next (${cardIndex + 2}/${packCards.length})`
                      : isMultiPack
                        ? 'Pack Overview'
                        : 'Done'}
                  </span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STAGE 4: MULTI-CARD SUMMARY GRID */}
          {stage === 'summary' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#E5B44B]" />
                  <h3 className="font-display text-base font-extrabold text-white">
                    {packTitle ?? 'Mini Series Pack Haul'}
                  </h3>
                </div>
                <span className="rounded-lg bg-white/10 px-2 py-0.5 font-mono-num text-[11px] font-black text-white/85">
                  {packCards.length} Minis
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {packCards.map((card, idx) => {
                  const cat = getMiniatureItem(card.miniId);
                  if (!cat) return null;
                  const variant = getMiniatureCardVariant(card);
                  const effRarity = getMiniEffectiveRarity(card);
                  const glow = RARITY_GLOW_HEX[effRarity];
                  const isNewMini = newMiniIdSet.has(card.miniId);
                  return (
                    <button
                      key={card.instanceId}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setCardIndex(idx);
                        setStage('card_revealed');
                      }}
                      className="text-left transition-transform hover:-translate-y-0.5 active:scale-95 cursor-pointer"
                    >
                      <FoilCard
                        rarity={cat.rarity}
                        cardVariant={variant}
                        serialNumber={getMiniatureSerial(card)}
                        compactSlab
                        className="flex flex-col items-center rounded-2xl border-2 bg-[#161B29] p-2.5 text-center"
                      >
                        <div
                          className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-35"
                          style={{
                            background: `radial-gradient(circle at 50% 0%, ${glow}, transparent 75%)`,
                          }}
                        />
                        {isNewMini && (
                          <span className="absolute right-1.5 top-1.5 z-10 rounded-md bg-[#FBBF24] px-1.5 py-0.5 text-[8px] font-black text-[#1E1A1D]">
                            NEW
                          </span>
                        )}
                        <MiniatureArtwork
                          item={cat}
                          finish={card.finish}
                          cardVariant={variant}
                          size={62}
                        />
                        <p className="mt-1 line-clamp-1 font-display text-[11px] font-extrabold text-white">
                          {cat.name}
                        </p>
                        <span
                          className="mt-0.5 text-[9px] font-black uppercase"
                          style={{ color: glow }}
                        >
                          {variant !== 'standard'
                            ? CARD_VARIANT_META[variant].label
                            : RARITY_META[cat.rarity].label}
                        </span>
                      </FoilCard>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                {onGoToDollhouse && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPop();
                      onClose();
                      onGoToDollhouse();
                    }}
                    className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#10B981] px-3 text-xs font-black text-white shadow-[0_4px_14px_rgba(16,185,129,0.35)] hover:bg-[#059669] cursor-pointer"
                  >
                    <Home className="h-4 w-4" />
                    <span>Open Dollhouse</span>
                  </button>
                )}
                {onPopAnother && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPop();
                      onPopAnother();
                    }}
                    className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 text-xs font-black text-white shadow-[0_4px_16px_rgba(225,29,72,0.38)] hover:brightness-110 cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Rip Another</span>
                  </button>
                )}
                {!onPopAnother && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onClose();
                    }}
                    className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 text-xs font-black text-white hover:brightness-110 cursor-pointer"
                  >
                    <span>Collect All</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
