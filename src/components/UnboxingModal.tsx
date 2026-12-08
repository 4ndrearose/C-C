import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  ArrowLeftRight,
  Check,
  ChevronRight,
  Coins,
  FastForward,
  Lock,
  Maximize2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Shirt,
  Sparkles,
  Ticket,
  Unlock,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CARD_VARIANT_META,
  COLLECTION_SETS,
  getAllCatalogItems,
  getCatalogItem,
  RARITY_META,
  toggleEquippedSlot,
} from '../game/itemEngine';
import { getWigById } from '../game/incentivesEngine';
import {
  DUP_SWAP_TARGET,
  DUP_TICKET_TARGET,
  DUP_TOKEN_TARGET,
  getDuplicateShardValue,
} from '../game/missionsEngine';
import { resolveDeterministicFoilSeries } from '../game/foilSeries';
import {
  AvatarLook,
  BlindBoxTier,
  EquippedSlots,
  ItemCategory,
  OwnedItem,
  Rarity,
} from '../game/types';
import { soundEngine } from '../game/soundEngine';
import {
  checkExistingSpriteViews,
  getAllSpriteViewsFromMemory,
  getOrGenerateItemSpriteViews,
  getSpriteKey,
  getStaticManifestViewsSync,
  preGenerateSprites,
  SPRITE_ANGLES,
  SpriteAngle,
  SpriteViewMap,
  subscribeSpriteViewsReady,
} from '../services/spriteGenerator';
import type { HighriseAngle } from '../services/avatarArtService';
import { ItemIllustration } from './ItemIllustration';
import { ConfettiBurst } from './ConfettiBurst';
import { FoilCard } from './FoilCard';
import { FoilCrestGlyph, FoilPackRipStage, PackUpgradeTier } from './FoilPackRipStage';
import { MythicStarburstSeal, NewStarburstBadge } from './RarityHangTag';
import { HighrisePaperDoll } from './HighrisePaperDoll';
import { GameIcon, RARITY_GAME_ICON } from './GameIcon';

interface UnboxingModalProps {
  ownedItem: OwnedItem;
  extraCaseItems?: OwnedItem[];
  packTitle?: string;
  claimedSummaryNote?: string;
  initialStage?: 'foil' | 'summary';
  newlyDiscoveredIds?: string[];
  isNew: boolean;
  boxTier?: BlindBoxTier | null;
  packUpgradeTier?: PackUpgradeTier;
  isChaseRadar?: boolean;
  luckyBoost?: {
    headline: string;
    detail: string;
    luckPct: number;
    bonusSpinToken?: boolean;
  } | null;
  skipShake?: boolean;
  isEquipped?: boolean;
  isDisplayedInCabinet?: boolean;
  equippedIdSet?: Set<string>;
  displayedIdSet?: Set<string>;
  inventory?: OwnedItem[];
  avatarLook?: AvatarLook;
  equipped?: EquippedSlots;
  equippedWigId?: string;
  layerOrder?: ItemCategory[];
  catalogVersion?: number;
  onClose: () => void;
  onGoToWardrobe?: () => void;
  onPlaceInCabinet?: (instanceId: string) => void;
  onToggleLock: (instanceId: string) => void;
  onEquipNow?: (instanceId: string) => void;
  dupMeters?: {
    tokenShards: number;
    swapShards: number;
    ticketShards: number;
  };
  onTradeDuplicate?: (
    instanceId: string,
    option: 'swap' | 'tokens' | 'tickets'
  ) => {
    ok: boolean;
    label: string;
    swappedItem?: OwnedItem;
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
  rare: 360,
  epic: 640,
  mythic: 940,
};

const TRY_ON_ANGLES: HighriseAngle[] = ['threeQuarter', 'front', 'side', 'back'];

const DUP_TRADE_TOKENS: Record<Rarity, number> = {
  common: 1,
  uncommon: 1,
  rare: 2,
  epic: 3,
  mythic: 4,
};

const DUP_TRADE_TICKETS: Record<Rarity, number> = {
  common: 1,
  uncommon: 1,
  rare: 2,
  epic: 2,
  mythic: 3,
};

const EMPTY_EXTRA_ITEMS: OwnedItem[] = [];

function getCardEffectiveRarity(item: OwnedItem): Rarity {
  const cat = getCatalogItem(item.catalogId);
  if (item.cardVariant === 'goldPlated') return 'mythic';
  return cat.rarity;
}

function getCardSortScore(item: OwnedItem): number {
  const cat = getCatalogItem(item.catalogId);
  const base = RARITY_ORDER[cat.rarity] * 10;
  const variantBonus =
    item.cardVariant === 'goldPlated'
      ? 14
      : item.cardVariant === 'holo'
        ? 4
        : item.cardVariant === 'reverseFoil'
          ? 2
          : 0;
  return base + variantBonus;
}

export const UnboxingModal: React.FC<UnboxingModalProps> = ({
  ownedItem,
  extraCaseItems = EMPTY_EXTRA_ITEMS,
  packTitle,
  claimedSummaryNote,
  initialStage,
  newlyDiscoveredIds,
  isNew,
  boxTier,
  packUpgradeTier = 'standard',
  isChaseRadar = false,
  luckyBoost = null,
  skipShake = false,
  isEquipped = false,
  isDisplayedInCabinet = false,
  equippedIdSet,
  displayedIdSet,
  inventory,
  avatarLook,
  equipped,
  equippedWigId,
  layerOrder,
  catalogVersion = 0,
  onClose,
  onGoToWardrobe,
  onPlaceInCabinet,
  onToggleLock,
  onEquipNow,
  dupMeters = { tokenShards: 0, swapShards: 0, ticketShards: 0 },
  onTradeDuplicate,
}) => {
  const [swappedOverrides, setSwappedOverrides] = useState<Record<string, OwnedItem>>({});
  const [tradedLog, setTradedLog] = useState<
    Record<string, { option: 'swap' | 'tokens' | 'tickets'; label: string }>
  >({});

  // Keep live inventory lookup so lock/state changes reflect immediately across every card in a multi-pack
  const liveById = useMemo(() => {
    const map = new Map<string, OwnedItem>();
    if (inventory) {
      for (const item of inventory) {
        map.set(item.instanceId, item);
      }
    }
    map.set(ownedItem.instanceId, ownedItem);
    for (const extra of extraCaseItems) {
      if (!map.has(extra.instanceId)) {
        map.set(extra.instanceId, extra);
      }
    }
    return map;
  }, [inventory, ownedItem, extraCaseItems]);

  // Order cards ascending by rarity ("hit in the back"!) unless inspecting a single item
  const packCards = useMemo(() => {
    const raw = skipShake ? [ownedItem] : [ownedItem, ...extraCaseItems];
    const seen = new Set<string>();
    const unique: OwnedItem[] = [];
    for (const entry of raw) {
      if (seen.has(entry.instanceId)) continue;
      seen.add(entry.instanceId);
      const override = swappedOverrides[entry.instanceId];
      unique.push(override ?? liveById.get(entry.instanceId) ?? entry);
    }
    if (skipShake || unique.length <= 1) return unique;
    return [...unique].sort((a, b) => getCardSortScore(a) - getCardSortScore(b));
  }, [ownedItem, extraCaseItems, skipShake, liveById, swappedOverrides]);

  const isMultiPack = packCards.length > 1;

  // Determine the peak rarity across the whole pack for foil suspense telegraph
  const topCard = packCards[packCards.length - 1] ?? ownedItem;
  const topCatalog = useMemo(() => getCatalogItem(topCard.catalogId), [topCard.catalogId]);
  const topRarity = useMemo(() => getCardEffectiveRarity(topCard), [topCard]);
  const topGlowHex = RARITY_GLOW_HEX[topRarity];

  const resolvedInitialStage: UnboxStage =
    initialStage === 'summary'
      ? 'summary'
      : skipShake
        ? 'card_revealed'
        : 'foil';

  const [stage, setStage] = useState<UnboxStage>(resolvedInitialStage);
  const [cardIndex, setCardIndex] = useState(0);
  const [revealSeq, setRevealSeq] = useState(0);
  const [confettiActive, setConfettiActive] = useState(
    skipShake || initialStage === 'summary'
  );
  const [showTryOn, setShowTryOn] = useState(false);
  const [tryOnAngleIdx, setTryOnAngleIdx] = useState(0);
  const [tryOnZoom, setTryOnZoom] = useState(1);
  const [tryOnPan, setTryOnPan] = useState({ x: 0, y: 0 });
  const [tryOnExpanded, setTryOnExpanded] = useState(false);
  const tryOnDragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);
  const [showDetailLoupe, setShowDetailLoupe] = useState(false);
  const [loupeBackdrop, setLoupeBackdrop] = useState<'porcelain' | 'velvet' | 'grid'>('porcelain');
  const [loupeAngle, setLoupeAngle] = useState<SpriteAngle>('front');
  const [cardBackTilt, setCardBackTilt] = useState({ rx: 0, ry: 0, sx: 50, sy: 50 });

  const adjustTryOnZoom = useCallback((delta: number) => {
    setTryOnZoom((prev) => {
      const next = Math.max(1, Math.min(4, Number((prev + delta).toFixed(2))));
      if (next <= 1.01) setTryOnPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const resetTryOnView = useCallback(() => {
    setTryOnZoom(1);
    setTryOnPan({ x: 0, y: 0 });
  }, []);

  const handleTryOnPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (tryOnZoom <= 1.02) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      tryOnDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        panX: tryOnPan.x,
        panY: tryOnPan.y,
      };
    },
    [tryOnZoom, tryOnPan]
  );

  const handleTryOnPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = tryOnDragRef.current;
      if (!drag) return;
      const limit = (tryOnZoom - 1) * 140;
      const nx = Math.max(-limit, Math.min(limit, drag.panX + (e.clientX - drag.startX)));
      const ny = Math.max(-limit, Math.min(limit, drag.panY + (e.clientY - drag.startY)));
      setTryOnPan({ x: nx, y: ny });
    },
    [tryOnZoom]
  );

  const handleTryOnPointerUp = useCallback(() => {
    tryOnDragRef.current = null;
  }, []);

  const handleTryOnWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      adjustTryOnZoom(e.deltaY < 0 ? 0.35 : -0.35);
    },
    [adjustTryOnZoom]
  );

  const newCatalogSet = useMemo(
    () => new Set(newlyDiscoveredIds ?? []),
    [newlyDiscoveredIds]
  );

  const copiesOwnedByCatalog = useMemo(() => {
    const counts: Record<string, number> = {};
    const seenInstances = new Set<string>();
    if (inventory) {
      for (const item of inventory) {
        seenInstances.add(item.instanceId);
        counts[item.catalogId] = (counts[item.catalogId] ?? 0) + 1;
      }
    }
    for (const card of packCards) {
      if (!seenInstances.has(card.instanceId)) {
        counts[card.catalogId] = (counts[card.catalogId] ?? 0) + 1;
      }
    }
    return counts;
  }, [inventory, packCards]);

  const rarityBreakdown = useMemo(() => {
    const counts: Record<Rarity, number> = {
      mythic: 0,
      epic: 0,
      rare: 0,
      uncommon: 0,
      common: 0,
    };
    for (const c of packCards) {
      counts[getCardEffectiveRarity(c)] += 1;
    }
    return counts;
  }, [packCards]);

  const currentCard = packCards[Math.min(cardIndex, packCards.length - 1)] ?? ownedItem;
  const currentCatalog = useMemo(
    () => getCatalogItem(currentCard.catalogId),
    [currentCard.catalogId]
  );
  const currentEffectiveRarity = getCardEffectiveRarity(currentCard);
  const currentGlowHex = RARITY_GLOW_HEX[currentEffectiveRarity];
  const currentRarityMeta = RARITY_META[currentCatalog.rarity];
  const currentVariantMeta = CARD_VARIANT_META[currentCard.cardVariant ?? 'standard'];
  const currentFoilSeries = useMemo(
    () => resolveDeterministicFoilSeries(currentCatalog, boxTier, packUpgradeTier),
    [currentCatalog, boxTier, packUpgradeTier]
  );
  const isFinalHitCard = isMultiPack && cardIndex === packCards.length - 1;
  const setProgress = useMemo(() => {
    const col = COLLECTION_SETS.find((c) => c.id === currentCatalog.collectionId);
    if (!col) return null;
    const allInSet = getAllCatalogItems().filter((it) => it.collectionId === col.id);
    if (allInSet.length === 0) return null;
    const ownedIds = new Set<string>();
    if (inventory) {
      for (const inv of inventory) ownedIds.add(inv.catalogId);
    }
    ownedIds.add(currentCatalog.catalogId);
    const collected = allInSet.filter((it) => ownedIds.has(it.catalogId)).length;
    return {
      name: col.name,
      collected,
      total: allInSet.length,
      pct: Math.min(100, Math.round((collected / allInSet.length) * 100)),
      accent: col.accentColor,
    };
  }, [currentCatalog.collectionId, currentCatalog.catalogId, inventory]);
  const isCurrentDisplayCurio = Boolean(
    currentCatalog.isDisplayOnly || currentCatalog.category === 'trinket'
  );
  const isCurrentSalonDrop = Boolean(currentCatalog.salonRef);

  const canRenderMiniAvatar = Boolean(
    avatarLook && equipped && inventory && equippedWigId
  );

  const isCardEquipped = useCallback(
    (instanceId: string) => {
      if (equippedIdSet) return equippedIdSet.has(instanceId);
      return instanceId === ownedItem.instanceId ? isEquipped : false;
    },
    [equippedIdSet, ownedItem.instanceId, isEquipped]
  );

  const isCardDisplayed = useCallback(
    (instanceId: string) => {
      if (displayedIdSet) return displayedIdSet.has(instanceId);
      return instanceId === ownedItem.instanceId ? isDisplayedInCabinet : false;
    },
    [displayedIdSet, ownedItem.instanceId, isDisplayedInCabinet]
  );

  const spriteKey = useMemo(
    () => getSpriteKey(currentCatalog, currentCard),
    [currentCatalog, currentCard]
  );
  const [spriteViews, setSpriteViews] = useState<SpriteViewMap | null>(
    () => getAllSpriteViewsFromMemory(spriteKey) ?? getStaticManifestViewsSync(currentCatalog)
  );

  const flipTimerRef = useRef<number | null>(null);
  const artSafetyTimerRef = useRef<number | null>(null);
  const confettiTimerRef = useRef<number | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const clearTimers = useCallback(() => {
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
    if (artSafetyTimerRef.current !== null) {
      window.clearTimeout(artSafetyTimerRef.current);
      artSafetyTimerRef.current = null;
    }
    if (confettiTimerRef.current !== null) {
      window.clearTimeout(confettiTimerRef.current);
      confettiTimerRef.current = null;
    }
  }, []);

  // Reset state only when opening a genuinely different pack/item instance
  useEffect(() => {
    clearTimers();
    setCardIndex(0);
    setRevealSeq(0);
    setStage(
      initialStage === 'summary'
        ? 'summary'
        : skipShake
          ? 'card_revealed'
          : 'foil'
    );
    setConfettiActive(skipShake || initialStage === 'summary');
    setShowTryOn(false);
    setShowDetailLoupe(false);
    setSwappedOverrides({});
    setTradedLog({});

    // Immediately pre-generate real artwork BEFORE the foil pack even opens!
    // Prioritizes card 0 first (then remaining pack cards) so players never see placeholder art.
    const batch = packCards
      .map((card) => ({
        item: getCatalogItem(card.catalogId),
        owned: card,
      }))
      .filter((entry) => !entry.item.salonRef);
    if (batch.length > 0) {
      void getOrGenerateItemSpriteViews(batch[0].item, batch[0].owned, { priority: true });
      if (batch.length > 1) {
        void getOrGenerateItemSpriteViews(batch[1].item, batch[1].owned, { priority: true });
      }
      if (batch.length > 2) {
        void preGenerateSprites(batch.slice(2));
      }
    }

    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownedItem.instanceId]);

  // Sync 4-angle sprite views for the currently active card + pre-warm next card with priority
  useEffect(() => {
    // Look ahead and priority-warm the next card in multi-packs while viewing the current card
    const nextCard = packCards[cardIndex + 1];
    if (nextCard) {
      const nextCat = getCatalogItem(nextCard.catalogId);
      if (!nextCat.salonRef && !getAllSpriteViewsFromMemory(getSpriteKey(nextCat, nextCard))) {
        void getOrGenerateItemSpriteViews(nextCat, nextCard, { priority: true });
      }
    }

    if (isCurrentSalonDrop) {
      setSpriteViews(null);
      return;
    }
    let active = true;
    const mem = getAllSpriteViewsFromMemory(spriteKey);
    setSpriteViews(mem);

    if (!mem) {
      void checkExistingSpriteViews(currentCatalog, currentCard).then((existing) => {
        if (!active) return;
        if (existing) {
          setSpriteViews(existing);
        } else {
          void getOrGenerateItemSpriteViews(currentCatalog, currentCard, { priority: true }).then((generated) => {
            if (active && generated) setSpriteViews(generated);
          });
        }
      });
    }

    const unsub = subscribeSpriteViewsReady((readyKey, views) => {
      if (active && readyKey === spriteKey) {
        setSpriteViews(views);
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, [spriteKey, currentCatalog, currentCard, isCurrentSalonDrop, packCards, cardIndex]);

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

    // Snappy anticipation flip beat only — NEVER stall waiting for image generation!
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
      const nextRarity = nextCard ? getCardEffectiveRarity(nextCard) : currentEffectiveRarity;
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

  const handleWearCard = useCallback(
    (instanceId: string) => {
      if (!onEquipNow) return;
      soundEngine.playPop();
      onEquipNow(instanceId);
      if (canRenderMiniAvatar) {
        setShowTryOn(true);
      }
    },
    [onEquipNow, canRenderMiniAvatar]
  );

  const handleWearAllInPack = useCallback(() => {
    if (!onEquipNow) return;
    let equippedAny = false;
    for (const card of packCards) {
      const cat = getCatalogItem(card.catalogId);
      const isCurio = Boolean(cat.isDisplayOnly || cat.category === 'trinket');
      if (isCurio) continue;
      if (!isCardEquipped(card.instanceId)) {
        onEquipNow(card.instanceId);
        equippedAny = true;
      }
    }
    soundEngine.playReveal(equippedAny ? topRarity : 'uncommon');
    if (canRenderMiniAvatar) {
      setShowTryOn(true);
    }
  }, [onEquipNow, packCards, isCardEquipped, topRarity, canRenderMiniAvatar]);

  // Keyboard shortcuts for snappy desktop play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showDetailLoupe) {
        if (e.key === 'Escape') setShowDetailLoupe(false);
        return;
      }
      if (e.key === 'Escape' && (stage === 'card_revealed' || stage === 'summary')) {
        onClose();
        return;
      }
      if (stage === 'card_ready' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        handleTriggerFlip();
      } else if (stage === 'card_revealed' && (e.key === 'ArrowRight' || e.key === 'Enter')) {
        e.preventDefault();
        handleAdvanceCard();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, showDetailLoupe, onClose, handleTriggerFlip, handleAdvanceCard]);

  // Pointer tilt on the face-down card back
  const handleCardBackMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setCardBackTilt({
      rx: (0.5 - ny) * 14,
      ry: (nx - 0.5) * 16,
      sx: nx * 100,
      sy: ny * 100,
    });
  };

  // Swipe gesture on card back (flip) or revealed card (next card)
  const handleSwipeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleSwipeEnd = (e: React.PointerEvent<HTMLDivElement>, mode: 'flip' | 'next') => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const dist = Math.hypot(dx, dy);
    if (mode === 'flip' && dist > 26) {
      handleTriggerFlip();
    } else if (mode === 'next' && dx < -48 && Math.abs(dx) > Math.abs(dy) && isMultiPack) {
      handleAdvanceCard();
    }
  };

  const serialLabel = `#${String(currentCard.serialNumber).padStart(3, '0')}`;
  const currentEquipped = isCardEquipped(currentCard.instanceId);
  const currentDisplayed = isCardDisplayed(currentCard.instanceId);
  const wearablePackCount = useMemo(
    () =>
      packCards.filter((card) => {
        const cat = getCatalogItem(card.catalogId);
        return !(cat.isDisplayOnly || cat.category === 'trinket');
      }).length,
    [packCards]
  );

  const stageModalWidth =
    (stage === 'card_revealed' || stage === 'summary') && showTryOn && canRenderMiniAvatar
      ? 'max-w-2xl'
      : 'max-w-lg';

  // Live Try-On Preview: whenever inspecting/revealing a single wearable card,
  // temporarily put that exact card onto the preview doll (including wigs & beauty traits!)
  // so the avatar immediately matches the card artwork even before clicking "Wear".
  const tryOnPreview = useMemo(() => {
    if (!avatarLook || !equipped || !inventory || !equippedWigId) return null;
    if (stage !== 'card_revealed' || isCurrentDisplayCurio) {
      return {
        look: avatarLook,
        equipped,
        inventory,
        wigId: equippedWigId,
      };
    }

    const previewInventory = inventory.some((it) => it.instanceId === currentCard.instanceId)
      ? inventory
      : [...inventory, currentCard];

    let previewEquipped: EquippedSlots = equipped;
    if (!isCardEquipped(currentCard.instanceId)) {
      previewEquipped = toggleEquippedSlot(
        equipped,
        currentCatalog.category,
        currentCard.instanceId,
        currentCatalog.category === 'hair'
      );
    }

    let previewWigId = equippedWigId;
    let previewLook: AvatarLook = avatarLook;

    if (currentCatalog.salonRef?.kind === 'wig' && currentCatalog.salonRef.wigId) {
      const targetWig = getWigById(currentCatalog.salonRef.wigId);
      previewWigId = targetWig.id;
      previewEquipped = { ...previewEquipped, hair: currentCard.instanceId };
      previewLook = {
        ...avatarLook,
        hairColor: currentCard.customDyeHex || targetWig.signatureColor,
      };
    } else if (
      currentCatalog.salonRef?.kind === 'beauty' &&
      currentCatalog.salonRef.lookField &&
      currentCatalog.salonRef.beautyValue !== undefined
    ) {
      previewLook = {
        ...avatarLook,
        [currentCatalog.salonRef.lookField]: currentCatalog.salonRef.beautyValue,
      };
    }

    return {
      look: previewLook,
      equipped: previewEquipped,
      inventory: previewInventory,
      wigId: previewWigId,
    };
  }, [
    avatarLook,
    equipped,
    inventory,
    equippedWigId,
    stage,
    isCurrentDisplayCurio,
    currentCard,
    currentCatalog,
    isCardEquipped,
  ]);

  const modalContent = (
    <div
      className="fixed inset-0 z-[120] flex h-[100dvh] items-center justify-center bg-[#0C101C]/82 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={packTitle ?? 'Collectible Pack Unboxing'}
    >
      <div
        className={`unbox-stage-bg relative flex w-full ${stageModalWidth} max-h-[92dvh] flex-col overflow-hidden rounded-3xl border border-white/15 text-[#FAF8F5] shadow-[0_24px_70px_rgba(0,0,0,0.68)] transition-[max-width] duration-300`}
      >
        <ConfettiBurst
          key={`${currentCard.instanceId}-${revealSeq}`}
          active={confettiActive && (stage === 'card_revealed' || stage === 'summary')}
          rarity={stage === 'summary' ? topRarity : currentEffectiveRarity}
        />

        {/* Clean Non-Overlapping Pinned Top Bar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#141928]/90 px-3.5 py-2">
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            <GameIcon
              name={skipShake ? 'loupe' : stage === 'summary' ? 'sparkle' : 'gift'}
              size={22}
            />

            {isMultiPack && packCards.length <= 7 && (
              <div className="flex items-center gap-1.5 min-w-0" aria-label={`${cardIndex + 1} of ${packCards.length}`}>
                {packCards.map((card, idx) => {
                  const r = getCardEffectiveRarity(card);
                  const revealed = stage === 'summary' || idx < cardIndex || (idx === cardIndex && stage === 'card_revealed');
                  const active = stage !== 'summary' && stage !== 'foil' && idx === cardIndex;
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
                        boxShadow: revealed || active ? `0 0 8px ${RARITY_GLOW_HEX[r]}90` : 'none',
                      }}
                    />
                  );
                })}
                <span className="ml-1 shrink-0 font-mono-num text-[11px] font-black text-white/80">
                  {stage === 'summary' ? `${packCards.length}/${packCards.length}` : `${cardIndex + 1}/${packCards.length}`}
                </span>
              </div>
            )}

            {isMultiPack && packCards.length > 7 && (
              <div className="flex items-center gap-2 min-w-0 flex-1 max-w-[150px]" aria-label={`${cardIndex + 1} of ${packCards.length}`}>
                <div className="h-2 flex-1 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.round(((stage === 'summary' ? packCards.length : cardIndex + 1) / packCards.length) * 100)}%`,
                      backgroundColor: RARITY_GLOW_HEX[currentEffectiveRarity],
                    }}
                  />
                </div>
                <span className="shrink-0 font-mono-num text-[11px] font-black text-white/85">
                  {stage === 'summary' ? `${packCards.length}/${packCards.length}` : `${cardIndex + 1}/${packCards.length}`}
                </span>
              </div>
            )}

            {!isMultiPack && (
              <span className="font-display text-xs font-extrabold tracking-wide text-white/85">
                {skipShake ? currentCatalog.name : (packTitle ?? boxTier?.name ?? '✨')}
              </span>
            )}

            {isChaseRadar && (
              <span
                className="shrink-0 rounded-md bg-[#FBBF24] px-1.5 py-0.5 text-[10px] font-black text-[#1E1A1D]"
                title="Lucky Chase"
              >
                ★
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canRenderMiniAvatar && (stage === 'card_revealed' || stage === 'summary') && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowTryOn((prev) => !prev);
                }}
                aria-label="Toggle avatar try-on preview"
                title="Avatar preview"
                className={`flex h-8 items-center gap-1 rounded-xl border px-2 text-xs font-bold transition-colors cursor-pointer ${
                  showTryOn
                    ? 'border-[var(--accent)] bg-[var(--accent)]/25 text-white'
                    : 'border-white/15 bg-white/8 text-white/80 hover:bg-white/15'
                }`}
              >
                <GameIcon name="dress" size={18} />
              </button>
            )}

            {stage !== 'card_revealed' && stage !== 'summary' ? (
              <button
                type="button"
                onClick={handleSkipAll}
                aria-label={isMultiPack ? 'Skip to overview grid' : 'Skip animation'}
                title={isMultiPack ? 'Overview Grid' : 'Skip'}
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
                  title="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-[#FAF8F5] transition-colors hover:bg-white/20 cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {/* ================================================================ */}
          {/* STAGE 1: TACTILE 3D FOIL SLICE & CARD PULL                       */}
          {/* ================================================================ */}
          {stage === 'foil' && (
            <FoilPackRipStage
              catalog={topCatalog}
              ownedItem={topCard}
              topRarity={topRarity}
              cardCount={packCards.length}
              boxTier={boxTier}
              packUpgradeTier={packUpgradeTier}
              isChaseRadar={isChaseRadar}
              topGlowHex={topGlowHex}
              onCompletePull={handleCompletePull}
            />
          )}

          {/* ================================================================ */}
          {/* STAGE 2: FACE-DOWN SUSPENSE CARD BACK + RARITY TELEGRAPH         */}
          {/* ================================================================ */}
          {(stage === 'card_ready' || stage === 'card_flipping') && (
            <div className="flex flex-col items-center py-2 select-none">
              <div
                className="relative flex items-center justify-center py-2"
                style={{ perspective: '1200px' }}
              >
                {/* Rarity Aura Halo Behind Card */}
                <div
                  className={`pointer-events-none absolute -inset-6 rounded-full blur-2xl transition-all duration-300 ${
                    stage === 'card_flipping'
                      ? 'opacity-95 scale-115'
                      : currentEffectiveRarity === 'mythic' || currentEffectiveRarity === 'epic'
                        ? 'opacity-70 scale-105'
                        : 'opacity-45 scale-95'
                  }`}
                  style={{
                    background: `radial-gradient(circle, ${currentGlowHex}95 0%, ${currentGlowHex}30 48%, transparent 72%)`,
                  }}
                />

                {/* Spinning Prismatic Ring for Epic/Mythic Suspense */}
                {(currentEffectiveRarity === 'mythic' ||
                  (currentEffectiveRarity === 'epic' && stage === 'card_flipping')) && (
                  <div
                    className="animate-mythic-halo pointer-events-none absolute -inset-3 rounded-[26px] opacity-85 blur-[2px]"
                    style={{
                      background:
                        currentEffectiveRarity === 'mythic'
                          ? 'conic-gradient(from 0deg, #FBBF24, #2DD4BF, #38BDF8, #A855F7, #FDE047, #FBBF24)'
                          : 'conic-gradient(from 0deg, #C084FC, #38BDF8, #2DD4BF, #C084FC)',
                    }}
                  />
                )}

                {/* Underlying Stack Depth Edges for Remaining Cards */}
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

                {/* Tactile Face-Down Deterministic Series Card */}
                <div
                  key={currentCard.instanceId}
                  role="button"
                  tabIndex={0}
                  aria-label="Flip card"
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
                    background: currentFoilSeries.wrapperGradient,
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
                  {/* Brushed Foil Diamond Pattern */}
                  <div
                    className="pointer-events-none absolute inset-0 opacity-22"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(45deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1px, transparent 1px, transparent 14px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1px, transparent 1px, transparent 14px)',
                    }}
                  />

                  {/* Pointer-reactive Prism Sheen */}
                  <div
                    className="pointer-events-none absolute inset-0 mix-blend-screen transition-opacity duration-150"
                    style={{
                      background: `radial-gradient(circle 140px at ${cardBackTilt.sx}% ${cardBackTilt.sy}%, rgba(255,255,255,0.34), ${currentGlowHex}28 45%, transparent 72%)`,
                    }}
                  />

                  {/* Automatic Idle Sweep Sheen */}
                  <div
                    className="animate-foil-idle-sheen pointer-events-none absolute -inset-y-10 -left-1/2 w-[200%] opacity-40"
                    style={{
                      background:
                        'linear-gradient(112deg, transparent 36%, rgba(255,255,255,0.5) 49%, transparent 62%)',
                    }}
                  />

                  {/* Inner Ornamental Frame */}
                  <div
                    className="absolute inset-2.5 flex flex-col items-center justify-between rounded-[14px] border p-2.5"
                    style={{ borderColor: `${currentGlowHex}65` }}
                  >
                    <div className="flex w-full items-center justify-between text-xs opacity-90">
                      <span className="font-mono-num text-[8px] font-black tracking-widest uppercase" style={{ color: currentFoilSeries.accentHex }}>
                        {currentFoilSeries.seriesCode}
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

                    {/* Central Deterministic Series Medallion */}
                    <div className="relative flex flex-col items-center gap-1.5">
                      <div className="relative flex h-[74px] w-[74px] items-center justify-center">
                        <div
                          className={`absolute inset-0 rounded-full border-2 transition-transform duration-300 ${
                            stage === 'card_flipping' ? 'scale-125 opacity-100' : 'opacity-80'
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
                          <div className={`transition-transform duration-300 ${stage === 'card_flipping' ? 'scale-125 rotate-12' : ''}`}>
                            <FoilCrestGlyph
                              kind={currentFoilSeries.crestKind}
                              color={currentFoilSeries.accentHex}
                              secondary={currentFoilSeries.secondaryHex}
                              size={32}
                            />
                          </div>
                        </div>
                      </div>
                      <span className="max-w-[144px] font-display text-[11px] font-extrabold text-white/95 drop-shadow">
                        {currentFoilSeries.seriesTitle}
                      </span>
                    </div>

                    {/* Interactive Flip Cue */}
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

          {/* ================================================================ */}
          {/* STAGE 3: MINIMAL-TEXT SPOTLIGHT REVEAL + INLINE INSTANT TRY-ON   */}
          {/* ================================================================ */}
          {stage === 'card_revealed' && (
            <div className="space-y-2.5">
              {luckyBoost && !skipShake && (
                <div className="animate-pop-reveal relative overflow-hidden rounded-xl border border-emerald-300/80 bg-gradient-to-r from-emerald-950/95 via-emerald-900/90 to-amber-900/90 px-3 py-1.5 shadow-[0_0_20px_rgba(52,211,153,0.35)]">
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <GameIcon name="clover" size={18} />
                      <p className="font-display text-xs font-black uppercase tracking-wider text-amber-200 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                        <span>{luckyBoost.headline}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="rounded-full bg-emerald-400/25 border border-emerald-300/60 px-2 py-0.5 font-mono text-[10px] font-black text-emerald-200">
                        +{luckyBoost.luckPct.toFixed(1)}%
                      </span>
                      {luckyBoost.bonusSpinToken && (
                        <span className="rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 border border-amber-200 px-2 py-0.5 font-mono text-[10px] font-black text-amber-950 shadow-sm">
                          ✦ +1
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
              <div
                className={`grid gap-2.5 ${
                  showTryOn && canRenderMiniAvatar ? 'sm:grid-cols-[1fr_255px]' : 'grid-cols-1'
                }`}
              >
                {/* Spotlight Foil Card */}
                <div
                  onPointerDown={handleSwipeStart}
                  onPointerUp={(e) => handleSwipeEnd(e, 'next')}
                  className="min-w-0"
                >
                  <FoilCard
                    rarity={currentCatalog.rarity}
                    shader={currentCatalog.shader}
                    cardVariant={currentCard.cardVariant}
                    slabGrade={currentCard.slabGrade}
                    serialNumber={currentCard.serialNumber}
                    accentTheme={currentCatalog.themeColors}
                    enableTilt
                    className="animate-pop-reveal relative overflow-hidden rounded-2xl border-[2.5px] border-[#1E1A1D] bg-[#161B29] shadow-[0_6px_0_#0D101A]"
                  >
                    <div className="relative flex flex-col items-center px-3.5 pt-2.5 pb-3 text-center">
                      {/* Ambient Stage Backdrop */}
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

                      {/* NEW! Starburst Sticker OR DUPLICATE ×N Badge */}
                      {newCatalogSet.has(currentCard.catalogId) ||
                      (isNew && currentCard.instanceId === ownedItem.instanceId) ? (
                        <div className="animate-stamp-bounce absolute right-2 top-2 z-20 rotate-6">
                          <NewStarburstBadge />
                        </div>
                      ) : !skipShake && (copiesOwnedByCatalog[currentCard.catalogId] ?? 1) >= 2 ? (
                        <div className="animate-stamp-bounce absolute right-2 top-2 z-20 rounded-xl border-2 border-[#1E1A1D] bg-[#F59E0B] px-2 py-0.5 font-mono-num text-[10px] font-black uppercase tracking-wide text-[#1E1A1D] shadow-[0_2px_0_#1E1A1D]">
                          DUP · ×{copiesOwnedByCatalog[currentCard.catalogId]}
                        </div>
                      ) : null}

                      {/* Mythic Collector Seal */}
                      {currentEffectiveRarity === 'mythic' && (
                        <div className="animate-stamp-bounce absolute left-2 top-2 z-20 -rotate-6">
                          <MythicStarburstSeal size={42} />
                        </div>
                      )}

                      {/* Compact Rarity Crest + Serial */}
                      <div
                        className="relative z-10 flex items-center gap-1.5 rounded-lg border-2 border-[#1E1A1D] px-2 py-0.5 font-mono-num text-[10px] font-black uppercase text-[#1E1A1D] shadow-[0_2px_0_#1E1A1D]"
                        style={{ backgroundColor: currentGlowHex }}
                      >
                        <GameIcon name={RARITY_GAME_ICON[currentEffectiveRarity]} size={14} />
                        <span>{serialLabel}</span>
                        {currentCard.isFirstEdition && <span>· 1ST</span>}
                        {currentCard.cardVariant && currentCard.cardVariant !== 'standard' && (
                          <span>· ★ {currentVariantMeta.label}</span>
                        )}
                      </div>

                      {/* Hero Item Artwork — Sized for Zero-Scroll Fit */}
                      <div className="relative z-10 my-2 flex flex-col items-center">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setLoupeAngle('front');
                            setShowDetailLoupe(true);
                          }}
                          aria-label="Inspect full detail"
                          title="Inspect 4-angle detail"
                          className="group relative animate-float-slow rounded-2xl p-0.5 transition-transform hover:scale-[1.04] focus:outline-none cursor-pointer"
                        >
                          <div className="drop-shadow-[0_14px_18px_rgba(0,0,0,0.68)]">
                            <ItemIllustration
                              item={currentCatalog}
                              size={148}
                              owned={currentCard}
                            />
                          </div>
                          <span className="absolute right-0.5 bottom-0.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-[#161B29]/85 text-[#FBBF24] shadow-md backdrop-blur-sm transition-transform group-hover:scale-110">
                            <ZoomIn className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      </div>

                      {/* Clean Item Name + Visual Star Pip Row */}
                      <h2 className="relative z-10 font-display text-lg font-extrabold leading-tight text-[#FAF8F5]">
                        {currentCatalog.name}
                      </h2>

                      <div
                        className="relative z-10 mt-1 flex items-center gap-1"
                        aria-label={`${currentRarityMeta.label} rarity`}
                        title={currentRarityMeta.label}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span
                            key={star}
                            className="text-xs leading-none transition-transform"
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

                      {/* Compact Zeigarnik Set Completion Progress Strip */}
                      {setProgress && (
                        <div className="relative z-10 mt-2 w-full max-w-[260px] rounded-xl border border-white/12 bg-black/42 px-2.5 py-1.5 backdrop-blur-sm">
                          <div className="flex items-center justify-between text-[10px] font-extrabold">
                            <span className="text-white/85">
                              {currentFoilSeries.seriesCode} · {setProgress.name}
                            </span>
                            <span className="font-mono-num" style={{ color: currentFoilSeries.accentHex }}>
                              {setProgress.collected}/{setProgress.total}
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                            <div
                              className="h-full rounded-full transition-all duration-700"
                              style={{
                                width: `${setProgress.pct}%`,
                                background: `linear-gradient(90deg, ${currentFoilSeries.accentHex}, ${currentGlowHex})`,
                                boxShadow: `0 0 8px ${currentGlowHex}`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </FoilCard>
                </div>

                {/* Live Interactive Zoomable Avatar Try-On Panel */}
                {showTryOn && canRenderMiniAvatar && avatarLook && equipped && inventory && equippedWigId && (
                  <div className="animate-pop-reveal flex flex-col items-center justify-between rounded-2xl border border-white/15 bg-gradient-to-b from-[#202740] to-[#141827] p-2.5 shadow-inner">
                    <div className="flex w-full items-center justify-between gap-1">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => adjustTryOnZoom(-0.5)}
                          disabled={tryOnZoom <= 1}
                          aria-label="Zoom out avatar"
                          title="Zoom out"
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white/85 hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                        >
                          <ZoomOut className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[34px] text-center font-mono-num text-[10px] font-bold text-white/80">
                          {tryOnZoom.toFixed(1)}×
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustTryOnZoom(0.5)}
                          disabled={tryOnZoom >= 4}
                          aria-label="Zoom in avatar"
                          title="Zoom in"
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white/85 hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                        >
                          <ZoomIn className="h-3.5 w-3.5" />
                        </button>
                        {tryOnZoom > 1.02 && (
                          <button
                            type="button"
                            onClick={resetTryOnView}
                            aria-label="Reset zoom"
                            title="Reset zoom"
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white/85 hover:bg-white/20 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setTryOnAngleIdx((i) => (i + 1) % TRY_ON_ANGLES.length);
                          }}
                          aria-label="Rotate avatar"
                          title="Rotate avatar"
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white/85 hover:bg-white/20 cursor-pointer"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setTryOnExpanded(true);
                          }}
                          aria-label="Expand avatar preview"
                          title="Expand full view"
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white/85 hover:bg-white/20 cursor-pointer"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div
                      onPointerDown={handleTryOnPointerDown}
                      onPointerMove={handleTryOnPointerMove}
                      onPointerUp={handleTryOnPointerUp}
                      onPointerCancel={handleTryOnPointerUp}
                      onWheel={handleTryOnWheel}
                      className={`relative my-1.5 flex h-[290px] sm:h-[315px] w-full items-center justify-center overflow-hidden rounded-xl bg-[radial-gradient(circle_at_50%_45%,rgba(244,114,182,0.16),rgba(15,19,31,0.45))] touch-none ${
                        tryOnZoom > 1.02 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
                      }`}
                      onDoubleClick={() => adjustTryOnZoom(tryOnZoom > 1.5 ? -tryOnZoom + 1 : 1)}
                    >
                      <div
                        className="h-[285px] w-full flex items-center justify-center transition-transform duration-150"
                        style={{
                          transform: `translate(${tryOnPan.x}px, ${tryOnPan.y}px) scale(${tryOnZoom})`,
                        }}
                      >
                        <HighrisePaperDoll
                          look={tryOnPreview?.look ?? avatarLook}
                          equipped={tryOnPreview?.equipped ?? equipped}
                          inventory={tryOnPreview?.inventory ?? inventory}
                          equippedWigId={tryOnPreview?.wigId ?? equippedWigId}
                          angle={TRY_ON_ANGLES[tryOnAngleIdx]}
                          layerOrder={layerOrder}
                          catalogVersion={catalogVersion}
                        />
                      </div>
                    </div>

                    <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-white/55">
                      {TRY_ON_ANGLES[tryOnAngleIdx] === 'threeQuarter'
                        ? '3/4'
                        : TRY_ON_ANGLES[tryOnAngleIdx]}
                      {tryOnZoom > 1.02 ? ' · Drag to pan' : ' · Tap + to zoom'}
                    </span>
                  </div>
                )}
              </div>

              {/* Compact Single-Row Duplicate Trade Meter Bar (8 dups = 1 Token, 5 = Swap, 4 = Ticket) */}
              {(() => {
                const origKey =
                  Object.keys(swappedOverrides).find(
                    (k) => swappedOverrides[k].instanceId === currentCard.instanceId
                  ) ?? currentCard.instanceId;
                const tradeEntry = tradedLog[origKey] ?? tradedLog[currentCard.instanceId];
                const isCardNew =
                  newCatalogSet.has(currentCard.catalogId) ||
                  (isNew && currentCard.instanceId === ownedItem.instanceId) ||
                  Boolean(tradeEntry && tradeEntry.option === 'swap');
                const isDuplicate =
                  !skipShake &&
                  !isCardNew &&
                  (copiesOwnedByCatalog[currentCard.catalogId] ?? 1) >= 2;
                const shardGain = getDuplicateShardValue(currentCatalog.rarity);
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

                if (!isDuplicate || !onTradeDuplicate) return null;

                const triggerTrade = (opt: 'swap' | 'tokens' | 'tickets') => {
                  const res = onTradeDuplicate(currentCard.instanceId, opt);
                  if (!res || !res.ok) return;
                  if (opt === 'swap' && res.swappedItem) {
                    soundEngine.playReveal('rare');
                    setSwappedOverrides((prev) => ({
                      ...prev,
                      [currentCard.instanceId]: res.swappedItem!,
                    }));
                    setTradedLog((prev) => ({
                      ...prev,
                      [currentCard.instanceId]: { option: opt, label: res.label },
                    }));
                    pulseConfetti();
                  } else {
                    soundEngine.playCoin();
                    setTradedLog((prev) => ({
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
                        onClick={() => triggerTrade('swap')}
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
                        onClick={() => triggerTrade('tokens')}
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
                        onClick={() => triggerTrade('tickets')}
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

              {/* Compact Tactile Action Row */}
              <div className="flex items-center gap-2">
                {/* Instant Try-On / Wear */}
                {onEquipNow &&
                  !isCurrentDisplayCurio &&
                  !(
                    tradedLog[currentCard.instanceId] &&
                    tradedLog[currentCard.instanceId].option !== 'swap'
                  ) && (
                  <button
                    type="button"
                    onClick={() => handleWearCard(currentCard.instanceId)}
                    aria-label={currentEquipped ? 'Wearing' : 'Try on'}
                    title={currentEquipped ? 'Wearing' : 'Try on'}
                    className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-black transition-all active:scale-95 cursor-pointer ${
                      currentEquipped
                        ? 'border-[#34D399]/60 bg-[#10B981]/22 text-[#6EE7B7]'
                        : 'border-[#34D399]/30 bg-[#10B981] text-white shadow-[0_4px_14px_rgba(16,185,129,0.35)] hover:bg-[#059669]'
                    }`}
                  >
                    {currentEquipped ? (
                      <>
                        <Check className="h-4 w-4" />
                        <GameIcon name="dress" size={18} />
                      </>
                    ) : (
                      <>
                        <GameIcon name="dress" size={18} />
                        <GameIcon name="sparkle" size={14} />
                      </>
                    )}
                  </button>
                )}

                {/* Curate in Gallery */}
                {onPlaceInCabinet && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPop();
                      onPlaceInCabinet(currentCard.instanceId);
                    }}
                    aria-label={currentDisplayed ? 'Curated' : 'Curate'}
                    title={currentDisplayed ? 'Curated' : 'Curate'}
                    className={`flex h-10 w-11 shrink-0 items-center justify-center rounded-xl border transition-all active:scale-95 cursor-pointer ${
                      currentDisplayed
                        ? 'border-[#FBBF24]/60 bg-[#F59E0B]/22 text-[#FDE047]'
                        : 'border-white/15 bg-white/10 text-[#FDE68A] hover:bg-white/18'
                    }`}
                  >
                    {currentDisplayed ? <Check className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                  </button>
                )}

                {/* Vault Lock */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onToggleLock(currentCard.instanceId);
                  }}
                  aria-label={currentCard.locked ? 'Unlock' : 'Lock'}
                  title={currentCard.locked ? 'Locked' : 'Lock'}
                  className={`flex h-10 w-11 shrink-0 items-center justify-center rounded-xl border transition-all active:scale-95 cursor-pointer ${
                    currentCard.locked
                      ? 'border-[#C084FC]/60 bg-[#7C3AED]/28 text-[#E9D5FF]'
                      : 'border-white/15 bg-white/10 text-white/80 hover:bg-white/18'
                  }`}
                >
                  {currentCard.locked ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    <Unlock className="h-4 w-4" />
                  )}
                </button>

                {/* Primary Next Card / Haul Summary / Done */}
                <button
                  type="button"
                  onClick={handleAdvanceCard}
                  aria-label={
                    cardIndex < packCards.length - 1
                      ? 'Next card'
                      : isMultiPack
                        ? 'View haul'
                        : 'Done'
                  }
                  className="flex h-10 flex-[1.2] items-center justify-center gap-1.5 rounded-xl bg-[#FBBF24] px-4 font-display text-xs font-black text-[#1E1A1D] shadow-[0_4px_16px_rgba(251,191,36,0.35)] transition-all hover:bg-[#F59E0B] active:scale-95 cursor-pointer"
                >
                  {cardIndex < packCards.length - 1 ? (
                    <>
                      <span className="font-mono-num">
                        {cardIndex + 2}/{packCards.length}
                      </span>
                      <ChevronRight className="h-4 w-4" />
                    </>
                  ) : isMultiPack ? (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span className="font-mono-num">{packCards.length}</span>
                    </>
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* STAGE 4: HAUL OVERVIEW GRID + RARITY BREAKDOWN + 1-TAP WEAR ALL  */}
          {/* ================================================================ */}
          {stage === 'summary' && (
            <div className="space-y-3.5">
              {luckyBoost && !skipShake && (
                <div className="relative overflow-hidden rounded-2xl border-2 border-emerald-300/80 bg-gradient-to-r from-emerald-950/90 via-emerald-900/85 to-amber-900/85 px-4 py-2.5 shadow-[0_0_24px_rgba(52,211,153,0.35)]">
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <GameIcon name="clover" size={22} />
                      <p className="font-display text-xs font-black uppercase tracking-wider text-amber-200">
                        {luckyBoost.headline}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="rounded-full bg-emerald-400/25 border border-emerald-300/60 px-2 py-0.5 font-mono text-[10px] font-black text-emerald-200">
                        +{luckyBoost.luckPct.toFixed(1)}%
                      </span>
                      {luckyBoost.bonusSpinToken && (
                        <span className="rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 px-2 py-0.5 font-mono text-[10px] font-black text-amber-950">
                          ✦ +1
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {/* Haul Overview Header & Rarity Breakdown */}
              <div className="rounded-2xl border border-white/12 bg-white/6 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono-num text-[10px] font-black uppercase tracking-[0.16em] text-[#E5B44B]">
                    {claimedSummaryNote ?? 'Haul Overview'}
                  </p>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-white leading-tight">
                    {packTitle ?? `Collected ${packCards.length} Piece${packCards.length === 1 ? '' : 's'}`}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['mythic', 'epic', 'rare', 'uncommon', 'common'] as Rarity[]).map((r) => {
                    const count = rarityBreakdown[r];
                    if (count === 0) return null;
                    return (
                      <span
                        key={r}
                        className="inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono-num text-[10px] font-black"
                        style={{
                          borderColor: `${RARITY_GLOW_HEX[r]}80`,
                          backgroundColor: `${RARITY_GLOW_HEX[r]}22`,
                          color: RARITY_GLOW_HEX[r],
                        }}
                      >
                        <GameIcon name={RARITY_GAME_ICON[r]} size={13} />
                        {count} {RARITY_META[r].label}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div
                className={`grid gap-3 ${
                  showTryOn && canRenderMiniAvatar ? 'sm:grid-cols-[1fr_255px]' : 'grid-cols-1'
                }`}
              >
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {[...packCards].reverse().map((card, revIdx) => {
                    const origIdx = packCards.length - 1 - revIdx;
                    const cat = getCatalogItem(card.catalogId);
                    const effRarity = getCardEffectiveRarity(card);
                    const glow = RARITY_GLOW_HEX[effRarity];
                    const isCurio = Boolean(cat.isDisplayOnly || cat.category === 'trinket');
                    const wearing = isCardEquipped(card.instanceId);
                    const curated = isCardDisplayed(card.instanceId);
                    const isNewlyDiscovered =
                      newCatalogSet.has(card.catalogId) ||
                      (isNew && card.instanceId === ownedItem.instanceId);
                    const copiesOwned = copiesOwnedByCatalog[card.catalogId] ?? 1;
                    const isDuplicatePull = !skipShake && !isNewlyDiscovered && copiesOwned >= 2;

                    return (
                      <div
                        key={card.instanceId}
                        className="animate-card-deal relative flex flex-col items-center rounded-2xl border-2 bg-[#161B29]/95 p-2.5 text-center transition-transform hover:-translate-y-0.5"
                        style={{
                          borderColor: `${glow}88`,
                          boxShadow: `0 6px 18px ${glow}28`,
                          animationDelay: `${revIdx * 35}ms`,
                        }}
                      >
                        {/* Rarity Icon + NEW or DUP Badge */}
                        <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                          <GameIcon name={RARITY_GAME_ICON[effRarity]} size={18} />
                          {isNewlyDiscovered ? (
                            <span className="rounded bg-[#E5B44B] px-1 py-0.2 font-mono-num text-[8px] font-black text-[#261923]">
                              NEW
                            </span>
                          ) : isDuplicatePull ? (
                            <span className="rounded bg-amber-500/90 px-1 py-0.2 font-mono-num text-[8px] font-black text-[#1E1A1D]">
                              DUP ×{copiesOwned}
                            </span>
                          ) : null}
                        </div>

                        {/* 1-Tap Wear or Curate Chip */}
                        {onEquipNow && !isCurio ? (
                          <button
                            type="button"
                            onClick={() => handleWearCard(card.instanceId)}
                            aria-label={wearing ? 'Wearing' : `Wear ${cat.name}`}
                            title={wearing ? 'Wearing' : 'Try on'}
                            className={`absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full border transition-all active:scale-90 cursor-pointer ${
                              wearing
                                ? 'border-[#3D9E7A] bg-[#3D9E7A] text-white'
                                : 'border-white/20 bg-white/10 text-white/85 hover:bg-white/20'
                            }`}
                          >
                            {wearing ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Shirt className="h-3.5 w-3.5" />
                            )}
                          </button>
                        ) : onPlaceInCabinet ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playPop();
                              onPlaceInCabinet(card.instanceId);
                            }}
                            aria-label={curated ? 'Curated' : `Curate ${cat.name}`}
                            title={curated ? 'Curated' : 'Curate in gallery'}
                            className={`absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full border transition-all active:scale-90 cursor-pointer ${
                              curated
                                ? 'border-[#E5B44B] bg-[#E5B44B] text-[#261923]'
                                : 'border-white/20 bg-white/10 text-[#F6D379] hover:bg-white/20'
                            }`}
                          >
                            {curated ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Archive className="h-3.5 w-3.5" />
                            )}
                          </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setCardIndex(origIdx);
                            setStage('card_revealed');
                          }}
                          title={`Inspect ${cat.name}`}
                          className="mt-3 flex flex-col items-center focus:outline-none cursor-pointer w-full"
                        >
                          <ItemIllustration item={cat} size={72} owned={card} />
                          <span className="mt-1 max-w-full font-display text-[11px] font-extrabold text-[#FAF8F5]">
                            {cat.name}
                          </span>
                          <span
                            className="mt-0.5 font-mono-num text-[9px] font-black uppercase tracking-wider"
                            style={{ color: glow }}
                          >
                            {RARITY_META[cat.rarity].label}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Live Zoomable Avatar Preview in Haul Recap */}
                {showTryOn && canRenderMiniAvatar && avatarLook && equipped && inventory && equippedWigId && (
                  <div className="animate-pop-reveal flex flex-col items-center justify-between rounded-2xl border border-white/15 bg-gradient-to-b from-[#202740] to-[#141827] p-2.5">
                    <div className="flex w-full items-center justify-between gap-1">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => adjustTryOnZoom(-0.5)}
                          disabled={tryOnZoom <= 1}
                          aria-label="Zoom out avatar"
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white/85 hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                        >
                          <ZoomOut className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[34px] text-center font-mono-num text-[10px] font-bold text-white/80">
                          {tryOnZoom.toFixed(1)}×
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustTryOnZoom(0.5)}
                          disabled={tryOnZoom >= 4}
                          aria-label="Zoom in avatar"
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white/85 hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                        >
                          <ZoomIn className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setTryOnAngleIdx((i) => (i + 1) % TRY_ON_ANGLES.length);
                          }}
                          aria-label="Rotate avatar"
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white/85 hover:bg-white/20 cursor-pointer"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setTryOnExpanded(true);
                          }}
                          aria-label="Expand avatar preview"
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white/85 hover:bg-white/20 cursor-pointer"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div
                      onPointerDown={handleTryOnPointerDown}
                      onPointerMove={handleTryOnPointerMove}
                      onPointerUp={handleTryOnPointerUp}
                      onPointerCancel={handleTryOnPointerUp}
                      onWheel={handleTryOnWheel}
                      className={`relative my-1.5 flex h-[280px] sm:h-[305px] w-full items-center justify-center overflow-hidden rounded-xl bg-[radial-gradient(circle_at_50%_45%,rgba(244,114,182,0.16),rgba(15,19,31,0.45))] touch-none ${
                        tryOnZoom > 1.02 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
                      }`}
                      onDoubleClick={() => adjustTryOnZoom(tryOnZoom > 1.5 ? -tryOnZoom + 1 : 1)}
                    >
                      <div
                        className="h-[275px] w-full flex items-center justify-center transition-transform duration-150"
                        style={{
                          transform: `translate(${tryOnPan.x}px, ${tryOnPan.y}px) scale(${tryOnZoom})`,
                        }}
                      >
                        <HighrisePaperDoll
                          look={avatarLook}
                          equipped={equipped}
                          inventory={inventory}
                          equippedWigId={equippedWigId}
                          angle={TRY_ON_ANGLES[tryOnAngleIdx]}
                          layerOrder={layerOrder}
                          catalogVersion={catalogVersion}
                        />
                      </div>
                    </div>
                    <span className="font-mono-num text-[10px] font-bold uppercase text-white/50">
                      {TRY_ON_ANGLES[tryOnAngleIdx] === 'threeQuarter'
                        ? '3/4'
                        : TRY_ON_ANGLES[tryOnAngleIdx]}
                    </span>
                  </div>
                )}
              </div>

              {/* Haul Bottom Action Bar */}
              <div className="flex items-center gap-2">
                {onEquipNow && wearablePackCount > 0 && (
                  <button
                    type="button"
                    onClick={handleWearAllInPack}
                    aria-label="Wear all items in haul"
                    title="Wear all"
                    className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#2D8A68] px-4 text-xs font-black text-white shadow-[0_4px_14px_rgba(45,138,104,0.35)] transition-all hover:bg-[#247356] active:scale-95 cursor-pointer"
                  >
                    <Shirt className="h-4 w-4" />
                    <span>Wear All</span>
                  </button>
                )}

                {onGoToWardrobe && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onGoToWardrobe();
                    }}
                    aria-label="Open wardrobe"
                    title="Closet"
                    className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-3.5 text-xs font-extrabold text-white transition-colors hover:bg-white/20 cursor-pointer"
                  >
                    <GameIcon name="dress" size={20} />
                    <span>Closet</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onClose();
                  }}
                  aria-label="Done"
                  title="Done"
                  className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#E5B44B] px-4 text-xs font-black text-[#261923] shadow-[0_4px_14px_rgba(229,180,75,0.35)] transition-all hover:bg-[#D4A13B] active:scale-95 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  <span>Done</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* CLEAN 4-ANGLE ARTWORK ZOOM LOUPE LIGHTBOX */}
      {showDetailLoupe && (
        <div
          className="fixed inset-0 z-[130] flex h-[100dvh] items-center justify-center bg-black/82 p-4 backdrop-blur-md"
          onClick={() => setShowDetailLoupe(false)}
        >
          <div
            className="relative w-full max-w-md rounded-3xl border border-white/15 bg-[#191B26] p-4 text-[#FAF8F5] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <GameIcon name={RARITY_GAME_ICON[currentEffectiveRarity]} size={20} />
                <h3 className="font-display text-base font-extrabold text-white">
                  {currentCatalog.name}
                </h3>
                <span className="font-mono-num text-[11px] font-bold text-white/55">
                  {serialLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowDetailLoupe(false)}
                aria-label="Close zoom"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!isCurrentSalonDrop && (
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 rounded-xl bg-white/10 p-1">
                  {SPRITE_ANGLES.map((ang) => {
                    const label =
                      ang === 'front'
                        ? '0°'
                        : ang === 'threeQuarter'
                          ? '3/4'
                          : ang === 'side'
                            ? '90°'
                            : '180°';
                    return (
                      <button
                        key={ang}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setLoupeAngle(ang);
                        }}
                        className={`rounded-lg px-2.5 py-1 font-mono-num text-[11px] font-extrabold transition-colors cursor-pointer ${
                          loupeAngle === ang
                            ? 'bg-[#FBBF24] text-[#1E1A1D]'
                            : 'text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {/* Minimal Backdrop Swatches */}
                <div className="flex items-center gap-1.5 rounded-xl bg-white/10 p-1">
                  {(
                    [
                      { id: 'porcelain', bg: '#F4EDF2', label: 'Light backdrop' },
                      { id: 'velvet', bg: '#161522', label: 'Dark backdrop' },
                      {
                        id: 'grid',
                        bg: 'repeating-conic-gradient(#CBD5E1 0% 25%, #FFFFFF 0% 50%) 50% / 8px 8px',
                        label: 'Grid backdrop',
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLoupeBackdrop(opt.id)}
                      aria-label={opt.label}
                      title={opt.label}
                      className={`h-6 w-6 rounded-lg border-2 transition-transform cursor-pointer ${
                        loupeBackdrop === opt.id
                          ? 'scale-110 border-[#FBBF24]'
                          : 'border-white/25 opacity-75 hover:opacity-100'
                      }`}
                      style={{ background: opt.bg }}
                    />
                  ))}
                </div>
              </div>
            )}

            <div
              className="relative flex min-h-[300px] sm:min-h-[340px] w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 p-4"
              style={{
                background:
                  loupeBackdrop === 'porcelain'
                    ? 'radial-gradient(circle at 50% 42%, #FFFFFF 0%, #F4EDF2 72%, #E8DCE4 100%)'
                    : loupeBackdrop === 'velvet'
                      ? 'radial-gradient(circle at 50% 42%, #2B2438 0%, #161522 75%, #0D0E16 100%)'
                      : 'repeating-conic-gradient(#E5E7EB 0% 25%, #F9FAFB 0% 50%) 50% / 20px 20px',
              }}
            >
              {!isCurrentSalonDrop && !spriteViews ? (
                <div className="flex flex-col items-center gap-2">
                  <ItemIllustration item={currentCatalog} size={280} owned={currentCard} />
                  <RefreshCw className="h-4 w-4 animate-spin text-[#94A3B8]" />
                </div>
              ) : spriteViews?.[loupeAngle] ? (
                <img
                  src={spriteViews[loupeAngle]}
                  alt={`${currentCatalog.name} (${loupeAngle})`}
                  className="h-[296px] w-[296px] object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.28)]"
                />
              ) : (
                <ItemIllustration item={currentCatalog} size={300} owned={currentCard} />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Zoomable Avatar Try-On Lightbox */}
      {tryOnExpanded && canRenderMiniAvatar && avatarLook && equipped && inventory && equippedWigId && (
        <div
          className="fixed inset-0 z-[125] flex items-center justify-center bg-black/82 p-4 backdrop-blur-md"
          onClick={() => setTryOnExpanded(false)}
        >
          <div
            className="relative flex w-full max-w-md flex-col gap-3 rounded-3xl border border-white/15 bg-[#151928] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => adjustTryOnZoom(-0.5)}
                  disabled={tryOnZoom <= 1}
                  aria-label="Zoom out"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="min-w-[44px] text-center font-mono-num text-xs font-bold text-white">
                  {tryOnZoom.toFixed(1)}×
                </span>
                <button
                  type="button"
                  onClick={() => adjustTryOnZoom(0.5)}
                  disabled={tryOnZoom >= 4}
                  aria-label="Zoom in"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                {tryOnZoom > 1.02 && (
                  <button
                    type="button"
                    onClick={resetTryOnView}
                    aria-label="Reset zoom"
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setTryOnAngleIdx((i) => (i + 1) % TRY_ON_ANGLES.length);
                  }}
                  aria-label="Rotate avatar"
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-white/10 px-2.5 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span className="uppercase">
                    {TRY_ON_ANGLES[tryOnAngleIdx] === 'threeQuarter'
                      ? '3/4'
                      : TRY_ON_ANGLES[tryOnAngleIdx]}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setTryOnExpanded(false)}
                  aria-label="Close fullscreen preview"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              onPointerDown={handleTryOnPointerDown}
              onPointerMove={handleTryOnPointerMove}
              onPointerUp={handleTryOnPointerUp}
              onPointerCancel={handleTryOnPointerUp}
              onWheel={handleTryOnWheel}
              className={`relative flex h-[64dvh] max-h-[540px] min-h-[340px] w-full items-center justify-center overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_50%_45%,rgba(244,114,182,0.2),rgba(13,16,28,0.88))] touch-none ${
                tryOnZoom > 1.02 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
              }`}
              onDoubleClick={() => adjustTryOnZoom(tryOnZoom > 1.5 ? -tryOnZoom + 1 : 1)}
            >
              <div
                className="h-full w-full flex items-center justify-center transition-transform duration-150"
                style={{
                  transform: `translate(${tryOnPan.x}px, ${tryOnPan.y}px) scale(${tryOnZoom})`,
                }}
              >
                <HighrisePaperDoll
                  look={tryOnPreview?.look ?? avatarLook}
                  equipped={tryOnPreview?.equipped ?? equipped}
                  inventory={tryOnPreview?.inventory ?? inventory}
                  equippedWigId={tryOnPreview?.wigId ?? equippedWigId}
                  angle={TRY_ON_ANGLES[tryOnAngleIdx]}
                  layerOrder={layerOrder}
                  catalogVersion={catalogVersion}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
