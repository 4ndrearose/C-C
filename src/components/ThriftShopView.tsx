import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Crown,
  Gavel,
  Gem,
  PackageOpen,
  Radar,
  RefreshCw,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import {
  ALL_CATALOG_ITEMS,
  BLIND_BOX_TIERS,
  CATEGORY_LABELS,
  getCatalogItem,
  RARITY_META,
} from '../game/itemEngine';
import {
  FEATURE_UNLOCK_LEVEL,
  PITY_STAMPS_MAX,
} from '../game/incentivesEngine';
import {
  getActiveMonthlyCapsule,
  getMonthEndCountdown,
  getNextSundayCountdown,
  isSundayTimeCapsuleOpen,
  MONTHLY_DROP_RATES,
  rollRetiredVaultItem,
} from '../game/monthlyVault';
import { BlindBoxTier, CatalogItem, Rarity, ShelfOffer, VaultAcquisitionSource } from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { preGenerateSprites } from '../services/spriteGenerator';
import { ItemIllustration } from './ItemIllustration';
import { FoilCard } from './FoilCard';
import { CelArtWell, CelStatPill, resolveCelMaterial, resolveCelSurface } from './CelBox';
import { useShowItemNames } from '../context/DisplayPrefsContext';

export interface MidnightFlashFind {
  id: string;
  item: CatalogItem;
  coinPrice: number;
  gemPrice: number;
  sold: boolean;
}

interface ThriftShopViewProps {
  coins: number;
  prismGems: number;
  currentLevel: number;
  discoveredSet: Set<string>;
  wishlistCatalogIds: string[];
  shelfOffers: ShelfOffer[];
  shelfCountdown: number;
  freeBinReady: boolean;
  freeBinWaitText: string;
  isEmergencyFreeBin: boolean;
  boxDiscountPct?: number;
  totalLuckBonusPct?: number;
  pityStamps: number;
  nowMs: number;
  midnightFlashFind: MidnightFlashFind | null;
  getEffectiveRates?: (rates: Record<Rarity, number>) => Record<Rarity, number>;
  onDigFreeBin: () => void;
  onBuyBox: (tier: BlindBoxTier) => CatalogItem | null;
  onBuyFullCase: (tier: BlindBoxTier, boxCount: number) => CatalogItem[];
  onBuyShelfOffer: (offer: ShelfOffer, discountedPrice: number) => void;
  onForceRestockShelf: () => void;
  onPullMonthlyCapsule: (count: number, coinCost: number) => void;
  onBuyMidnightFlash: (find: MidnightFlashFind, useGems: boolean) => void;
  onWinLiveThriftAuction: (
    item: CatalogItem,
    winningBidCoins: number,
    source: VaultAcquisitionSource
  ) => void;
  onPullTimeCapsule: (useGems: boolean, cost: number) => void;
  onOpenLevelRoadmap: (highlightLevel?: number) => void;
  onOpenAuctions?: () => void;
  onToggleWishlist?: (catalogId: string) => void;
}

const RARITY_STARS: Record<Rarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  mythic: 5,
};

const SERIES_META: Record<
  BlindBoxTier['id'],
  {
    code: string;
    title: string;
    badge: string;
    doodle: string;
    swatch: string;
    trayBg: string;
    trayBorder: string;
    boxGradient: string;
    ribbonBg: string;
    textColor: string;
  }
> = {
  cardboard: {
    code: 'SERIES 01',
    title: '90S THRIFT ESSENTIALS',
    badge: '90s',
    doodle: '90s',
    swatch: '#D49E62',
    trayBg: '#E8DFCE',
    trayBorder: '#1E1A1D',
    boxGradient: 'linear-gradient(180deg, #E7C291 0%, #C69C6D 55%, #AC7F4E 100%)',
    ribbonBg: '#EFE1C2',
    textColor: '#1E1A1D',
  },
  sakura: {
    code: 'SERIES 04',
    title: 'SAKURA TEA HOUSE',
    badge: 'Sakura',
    doodle: 'SAKURA',
    swatch: '#EC4899',
    trayBg: '#FDF2F8',
    trayBorder: '#9D174D',
    boxGradient: 'linear-gradient(180deg, #FFF5F8 0%, #FBCFE8 65%, #F9A8D4 100%)',
    ribbonBg: '#F472B6',
    textColor: '#831843',
  },
  porcelain: {
    code: 'CHINA EDITION',
    title: 'BLUE & WHITE PORCELAIN',
    badge: 'China',
    doodle: 'MING',
    swatch: '#1E40AF',
    trayBg: '#EFF6FF',
    trayBorder: '#1E3A8A',
    boxGradient: 'linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 65%, #DBEAFE 100%)',
    ribbonBg: '#1D4ED8',
    textColor: '#1E3A8A',
  },
  estate: {
    code: 'SERIES 02',
    title: 'Y2K STREETWEAR',
    badge: 'Y2K',
    doodle: 'Y2K',
    swatch: '#3E6B5C',
    trayBg: '#ECFDF5',
    trayBorder: '#1F3A30',
    boxGradient: 'linear-gradient(180deg, #6EA893 0%, #4D806F 60%, #376152 100%)',
    ribbonBg: '#D1FAE5',
    textColor: '#FAF8F5',
  },
  victorianLace: {
    code: 'SERIES 05',
    title: 'HERBARIUM & LACE',
    badge: 'Lace',
    doodle: 'FLORA',
    swatch: '#4D7C0F',
    trayBg: '#F7F5EB',
    trayBorder: '#3F6212',
    boxGradient: 'linear-gradient(180deg, #FFFDF7 0%, #F3EED9 68%, #E4DEC3 100%)',
    ribbonBg: '#65A30D',
    textColor: '#365314',
  },
  stainedGlass: {
    code: 'SERIES 06',
    title: 'TIFFANY STAINED GLASS',
    badge: 'Glass',
    doodle: 'TIFFANY',
    swatch: '#059669',
    trayBg: '#ECFDF5',
    trayBorder: '#064E3B',
    boxGradient: 'linear-gradient(135deg, #D1FAE5 0%, #FEF3C7 50%, #DBEAFE 100%)',
    ribbonBg: '#047857',
    textColor: '#064E3B',
  },
  astroHolo: {
    code: 'SERIES 07',
    title: 'ASTRO COSMIC CHROME',
    badge: 'Astro',
    doodle: 'ASTRO',
    swatch: '#4F46E5',
    trayBg: '#EEF2FF',
    trayBorder: '#312E81',
    boxGradient: 'linear-gradient(145deg, #1E1B4B 0%, #312E81 55%, #4338CA 100%)',
    ribbonBg: '#06B6D4',
    textColor: '#F8FAFC',
  },
  velvet: {
    code: 'SERIES 03',
    title: 'GRAND COUTURE ARCHIVE',
    badge: 'VIP',
    doodle: 'LUX',
    swatch: '#7C3AED',
    trayBg: '#F5F3FF',
    trayBorder: '#3B0764',
    boxGradient: 'linear-gradient(180deg, #7C3AED 0%, #5B21B6 65%, #3B0764 100%)',
    ribbonBg: '#FBBF24',
    textColor: '#FAF8F5',
  },
};

const RIVAL_BIDDERS = ['Lady Velvet', 'ShibuyaSniper', 'ArchiveKing', 'CoutureFox', 'GrailHunter99'];

export const ThriftShopView: React.FC<ThriftShopViewProps> = ({
  coins,
  prismGems,
  currentLevel,
  discoveredSet,
  wishlistCatalogIds,
  shelfOffers,
  shelfCountdown,
  freeBinReady,
  freeBinWaitText,
  isEmergencyFreeBin,
  boxDiscountPct = 0,
  totalLuckBonusPct = 0,
  pityStamps,
  nowMs,
  midnightFlashFind,
  getEffectiveRates,
  onDigFreeBin,
  onBuyBox,
  onBuyFullCase,
  onBuyShelfOffer,
  onForceRestockShelf,
  onPullMonthlyCapsule,
  onBuyMidnightFlash,
  onWinLiveThriftAuction,
  onPullTimeCapsule,
  onOpenLevelRoadmap,
  onOpenAuctions,
  onToggleWishlist,
}) => {
  const { showItemNames } = useShowItemNames();
  const [shopTab, setShopTab] = useState<'crates' | 'rack' | 'spotlight' | 'vault'>('crates');
  const [selectedTierId, setSelectedTierId] = useState<BlindBoxTier['id']>('cardboard');
  const [openedSlots, setOpenedSlots] = useState<Record<string, (CatalogItem | null)[]>>({});
  const [showAllMonthlyPieces, setShowAllMonthlyPieces] = useState(false);
  const [showMonthlyRates, setShowMonthlyRates] = useState(false);
  const [inspectedMonthlyId, setInspectedMonthlyId] = useState<string | null>(null);

  // 60-Second Live Thrift Auction for Retired Vaulted Items
  const [liveAuction, setLiveAuction] = useState<{
    item: CatalogItem;
    currentBid: number;
    leader: string;
    playerIsLeading: boolean;
    secondsLeft: number;
    status: 'ready' | 'live' | 'won' | 'lost';
    maxRivalBid: number;
  }>(() => {
    const first = rollRetiredVaultItem({ boostRare: true });
    const startBid = Math.max(120, Math.round(first.baseValue * 1.1));
    return {
      item: first,
      currentBid: startBid,
      leader: 'Opening Lot',
      playerIsLeading: false,
      secondsLeft: 60,
      status: 'ready',
      maxRivalBid: startBid + 180 + Math.floor(Math.random() * 240),
    };
  });

  const wishlistSet = useMemo(() => new Set(wishlistCatalogIds), [wishlistCatalogIds]);

  // Tick the 60-second Live Thrift Auction when active
  useEffect(() => {
    if (liveAuction.status !== 'live') return;
    const timer = window.setInterval(() => {
      setLiveAuction((prev) => {
        if (prev.status !== 'live') return prev;
        if (prev.secondsLeft <= 1) {
          if (prev.playerIsLeading) {
            return { ...prev, secondsLeft: 0, status: 'won' };
          }
          return { ...prev, secondsLeft: 0, status: 'lost' };
        }
        const nextSec = prev.secondsLeft - 1;
        if (
          prev.playerIsLeading &&
          prev.currentBid < prev.maxRivalBid &&
          nextSec > 2 &&
          Math.random() < (nextSec < 12 ? 0.34 : 0.16)
        ) {
          const bump = 40 + Math.floor(Math.random() * 4) * 15;
          const rival = RIVAL_BIDDERS[nextSec % RIVAL_BIDDERS.length];
          return {
            ...prev,
            secondsLeft: nextSec,
            currentBid: prev.currentBid + bump,
            leader: rival,
            playerIsLeading: false,
          };
        }
        return { ...prev, secondsLeft: nextSec };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [liveAuction.status]);

  useEffect(() => {
    if (liveAuction.status === 'won') {
      soundEngine.playReveal(liveAuction.item.rarity);
      onWinLiveThriftAuction(liveAuction.item, liveAuction.currentBid, 'Live Thrift Auction');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveAuction.status]);

  const startFreshLiveAuction = () => {
    soundEngine.playPop();
    const nextItem = rollRetiredVaultItem({
      prioritizeGrailIds: wishlistCatalogIds,
      boostRare: true,
    });
    const startBid = Math.max(120, Math.round(nextItem.baseValue * 1.05));
    setLiveAuction({
      item: nextItem,
      currentBid: startBid,
      leader: 'Opening Lot',
      playerIsLeading: false,
      secondsLeft: 60,
      status: 'live',
      maxRivalBid: startBid + 160 + Math.floor(Math.random() * 220),
    });
  };

  const placeLiveBid = (increment: number) => {
    const nextBid = liveAuction.currentBid + increment;
    if (coins < nextBid) return;
    soundEngine.playCoin();
    setLiveAuction((prev) => ({
      ...prev,
      status: 'live',
      currentBid: nextBid,
      leader: 'You',
      playerIsLeading: true,
      secondsLeft: Math.max(prev.secondsLeft, 8),
    }));
  };

  const activeMonthly = useMemo(() => getActiveMonthlyCapsule(nowMs), [nowMs]);
  const monthCountdown = useMemo(() => getMonthEndCountdown(nowMs), [nowMs]);
  const sundayOpen = useMemo(() => isSundayTimeCapsuleOpen(nowMs), [nowMs]);
  const sundayCountdown = useMemo(() => getNextSundayCountdown(nowMs), [nowMs]);

  const monthlySingleCost = 110;
  const monthlyThreeCost = 295;
  const timeCapsuleCoinCost = 240;
  const timeCapsuleGemKeyCost = 18;

  const monthlyFeatured = useMemo(() => {
    const mythic = activeMonthly.items.filter((i) => i.rarity === 'mythic');
    const legends = activeMonthly.items.filter((i) => i.rarity === 'epic');
    return [...mythic, ...legends].slice(0, 4);
  }, [activeMonthly]);

  const monthlyCollectedCount = useMemo(
    () => activeMonthly.items.filter((i) => discoveredSet.has(i.catalogId)).length,
    [activeMonthly, discoveredSet]
  );

  const inspectedMonthlyItem = useMemo(
    () =>
      inspectedMonthlyId
        ? activeMonthly.items.find((i) => i.catalogId === inspectedMonthlyId) ?? null
        : null,
    [activeMonthly, inspectedMonthlyId]
  );

  const activeTier =
    BLIND_BOX_TIERS.find((t) => t.id === selectedTierId) ?? BLIND_BOX_TIERS[0];
  const seriesMeta = SERIES_META[activeTier.id];
  const rates = getEffectiveRates ? getEffectiveRates(activeTier.rates) : activeTier.rates;
  const chaseRadarReady = pityStamps >= PITY_STAMPS_MAX;

  const singleBoxCost = Math.max(
    1,
    Math.round(activeTier.cost * (1 - boxDiscountPct / 100))
  );
  const currentTray = openedSlots[activeTier.id] ?? [null, null, null, null, null, null];
  const remainingCount = currentTray.filter((opened) => !opened).length;
  const fullCaseCost = Math.max(
    singleBoxCost,
    Math.round(singleBoxCost * remainingCount * 0.85)
  );

  const seriesChecklist = useMemo(() => {
    const seedMap: Record<BlindBoxTier['id'], number> = {
      cardboard: 3,
      sakura: 11,
      porcelain: 17,
      estate: 19,
      victorianLace: 29,
      stainedGlass: 31,
      astroHolo: 37,
      velvet: 41,
    };
    const seedBase = seedMap[activeTier.id] ?? 3;
    const pick = (r: Rarity, offset: number) => {
      const styleMatched = ALL_CATALOG_ITEMS.filter(
        (i) => i.rarity === r && !i.vaultMonth && i.prefixId === activeTier.id
      );
      if (styleMatched.length > 0) {
        return styleMatched[offset % styleMatched.length];
      }
      const pool = ALL_CATALOG_ITEMS.filter((i) => i.rarity === r && !i.vaultMonth);
      return pool[(seedBase + offset * 13) % Math.max(1, pool.length)] ?? pool[0];
    };
    return [
      { rarity: 'common' as Rarity, item: pick('common', 1), secret: false },
      { rarity: 'uncommon' as Rarity, item: pick('uncommon', 2), secret: false },
      { rarity: 'rare' as Rarity, item: pick('rare', 3), secret: false },
      { rarity: 'epic' as Rarity, item: pick('epic', 4), secret: false },
      { rarity: 'mythic' as Rarity, item: pick('mythic', 5), secret: true },
    ];
  }, [activeTier.id]);

  const handlePickSlot = (slotIdx: number) => {
    if (currentTray[slotIdx] || coins < singleBoxCost) return;
    const pulled = onBuyBox(activeTier);
    if (!pulled) return;
    setOpenedSlots((prev) => {
      const next = [...(prev[activeTier.id] ?? [null, null, null, null, null, null])];
      next[slotIdx] = pulled;
      return { ...prev, [activeTier.id]: next };
    });
  };

  const handlePickFirstSealed = () => {
    const idx = currentTray.findIndex((opened) => !opened);
    if (idx === -1) {
      resetTray();
      return;
    }
    handlePickSlot(idx);
  };

  const handleBuyWholeCase = () => {
    if (remainingCount === 0 || coins < fullCaseCost) return;
    const pulledItems = onBuyFullCase(activeTier, remainingCount);
    if (pulledItems.length === 0) return;
    setOpenedSlots((prev) => {
      const next = [...(prev[activeTier.id] ?? [null, null, null, null, null, null])];
      let cursor = 0;
      for (let i = 0; i < next.length && cursor < pulledItems.length; i++) {
        if (!next[i]) {
          next[i] = pulledItems[cursor++];
        }
      }
      return { ...prev, [activeTier.id]: next };
    });
  };

  const resetTray = () => {
    soundEngine.playPop();
    setOpenedSlots((prev) => ({
      ...prev,
      [activeTier.id]: [null, null, null, null, null, null],
    }));
  };

  const hangingOffers = shelfOffers.slice(0, 3);
  const auctionIsGrail = wishlistSet.has(liveAuction.item.catalogId);
  const flashActive = Boolean(midnightFlashFind && !midnightFlashFind.sold);
  const flashIsGrail = midnightFlashFind ? wishlistSet.has(midnightFlashFind.item.catalogId) : false;
  const rackHasGrail = hangingOffers.some((o) => !o.sold && wishlistSet.has(o.catalogId));

  useEffect(() => {
    if (shelfOffers.length === 0) return;
    void preGenerateSprites(
      shelfOffers.slice(0, 6).map((offer) => ({ item: getCatalogItem(offer.catalogId) }))
    );
  }, [shelfOffers]);

  const tabs: { id: 'crates' | 'rack' | 'spotlight' | 'vault'; label: string; dot?: boolean }[] = [
    { id: 'crates', label: 'Crates' },
    { id: 'rack', label: 'Rack', dot: rackHasGrail },
    { id: 'spotlight', label: 'Drop' },
    { id: 'vault', label: 'Vault', dot: flashActive || auctionIsGrail || sundayOpen },
  ];

  return (
    <div className="space-y-2.5">
      {/* COMPACT ZERO-SCROLL SHOP BAR: 4 Flat Tabs + Inline Free Pack Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-1.5">
        <div className="flex items-center gap-4">
          {tabs.map((t) => {
            const active = shopTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShopTab(t.id);
                }}
                className={`relative pb-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'text-[var(--text-ink)] border-b-2 border-[var(--accent)] -mb-[7px]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                {t.label}
                {t.dot && (
                  <span
                    className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-[#F59E0B] align-super"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
          {onOpenAuctions && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                if (currentLevel < FEATURE_UNLOCK_LEVEL.auctions) {
                  onOpenLevelRoadmap(FEATURE_UNLOCK_LEVEL.auctions);
                  return;
                }
                onOpenAuctions();
              }}
              title={
                currentLevel < FEATURE_UNLOCK_LEVEL.auctions
                  ? `Storage Bids unlock at Lv.${FEATURE_UNLOCK_LEVEL.auctions}`
                  : 'Storage Bids'
              }
              className="relative pb-1.5 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-ink)] transition-colors whitespace-nowrap"
            >
              {currentLevel < FEATURE_UNLOCK_LEVEL.auctions
                ? `Bids · Lv.${FEATURE_UNLOCK_LEVEL.auctions}`
                : 'Bids'}
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={!freeBinReady}
          onClick={onDigFreeBin}
          title={
            isEmergencyFreeBin
              ? 'Under 45 coins — rip a free rescue pack anytime'
              : freeBinReady
                ? 'Rip complimentary holographic thrift booster'
                : `Free pack ready in ${freeBinWaitText}`
          }
          className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-extrabold whitespace-nowrap ${
            freeBinReady
              ? 'play-btn-pop animate-free-wiggle bg-gradient-to-b from-[#10B981] to-[#059669] text-white'
              : 'border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)] opacity-75'
          }`}
        >
          <PackageOpen className="h-3.5 w-3.5" />
          <span className="font-mono-num">
            {freeBinReady ? (isEmergencyFreeBin ? 'Rescue Pack' : 'Free Pack') : freeBinWaitText}
          </span>
        </button>
      </div>

      {/* GRAIL RADAR INLINE ALERT (Only when a wishlisted piece is live) */}
      {(rackHasGrail || flashIsGrail || auctionIsGrail) && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/45 bg-amber-500/15 px-3 py-1.5 text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <Star className="h-3.5 w-3.5 fill-[#D97706] text-[#D97706]" />
            <span>Grail live in {rackHasGrail ? 'Rack' : 'Vault'}</span>
          </div>
          <button
            type="button"
            onClick={() => setShopTab(rackHasGrail ? 'rack' : 'vault')}
            className="text-[11px] font-extrabold underline underline-offset-2"
          >
            View
          </button>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 1: BLIND BOX CRATES (Fits cleanly on 1 viewport, zero scroll)   */}
      {/* ==================================================================== */}
      {shopTab === 'crates' && (
        <section className="cel-panel-canvas p-3.5">
          {/* Series Picker + Reset Icon */}
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {BLIND_BOX_TIERS.map((t) => {
                const reqLevel =
                  t.id === 'estate' || t.id === 'victorianLace' || t.id === 'stainedGlass'
                    ? FEATURE_UNLOCK_LEVEL.series2
                    : t.id === 'velvet' || t.id === 'astroHolo'
                      ? FEATURE_UNLOCK_LEVEL.series3
                      : 1;
                const locked = currentLevel < reqLevel;
                const active = t.id === selectedTierId && !locked;
                const sm = SERIES_META[t.id];
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      if (locked) {
                        onOpenLevelRoadmap(reqLevel);
                        return;
                      }
                      setSelectedTierId(t.id);
                    }}
                    title={locked ? `Unlocks at Lv.${reqLevel}` : `${sm.title} (${t.cost}c)`}
                    className={`play-chip flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                      locked
                        ? 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)] opacity-70'
                        : active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-ink)] hover:border-[var(--accent)]/60'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: sm.swatch }}
                      aria-hidden="true"
                    />
                    <span>{sm.badge}</span>
                    {locked && (
                      <span className="font-mono-num text-[9px] font-bold opacity-80">
                        Lv.{reqLevel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {remainingCount < 6 && (
              <button
                type="button"
                onClick={resetTray}
                title="Fresh tray"
                aria-label="Fresh tray"
                className="play-icon-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-ink)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Compact 5-Rarity Preview Strip */}
          <div className="mb-2.5 grid grid-cols-5 gap-1.5">
            {seriesChecklist.map((entry) => {
              const rMeta = RARITY_META[entry.rarity];
              const pct = Math.round((rates[entry.rarity] ?? 0) * 100);
              const owned = discoveredSet.has(entry.item.catalogId);
              const isGrail = wishlistSet.has(entry.item.catalogId);

              return (
                <div key={entry.rarity} className="flex flex-col items-center text-center">
                  <div
                    className={`relative flex h-14 w-full items-center justify-center rounded-xl border overflow-hidden p-1 ${
                      isGrail ? 'border-[#D97706] ring-1 ring-[#FBBF24]' : 'border-[var(--border-hairline)]'
                    }`}
                    style={{
                      backgroundColor: entry.secret
                        ? '#1E1A2D'
                        : owned
                          ? rMeta.softBg
                          : 'var(--bg-soft)',
                    }}
                  >
                    {owned && !entry.secret && (
                      <span className="absolute right-1 top-1 z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#15803D] text-white">
                        <Check className="h-2 w-2 stroke-[3]" />
                      </span>
                    )}
                    {entry.secret ? (
                      <span className="font-display text-xl font-black text-[#FBBF24]">?</span>
                    ) : (
                      <ItemIllustration
                        item={entry.item}
                        size={44}
                        silhouetteOnly={!owned}
                      />
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: entry.secret ? '#F59E0B' : rMeta.color }}
                    />
                    <span className="font-mono-num text-[9px] font-bold text-[var(--text-muted)]">
                      {pct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 6-Box Counter Tray */}
          <div className="grid grid-cols-3 gap-2">
            {currentTray.map((openedItem, idx) => {
              const isOpened = Boolean(openedItem);
              const canPick = !isOpened && coins >= singleBoxCost;
              const openedMeta = openedItem ? RARITY_META[openedItem.rarity] : null;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!canPick}
                  onClick={() => handlePickSlot(idx)}
                  title={
                    openedItem && openedMeta
                      ? `${openedItem.name} · ${openedMeta.label}`
                      : `Box #${idx + 1} · ${singleBoxCost}c`
                  }
                  style={
                    openedMeta
                      ? {
                          backgroundColor: openedMeta.softBg,
                          borderColor: openedMeta.borderColor,
                        }
                      : {
                          background: seriesMeta.boxGradient,
                          borderColor: 'var(--border-hairline)',
                        }
                  }
                  className={`group relative flex h-20 sm:h-24 flex-col items-center justify-center overflow-hidden rounded-xl border ${
                    isOpened
                      ? 'cursor-default animate-equip-bounce'
                      : 'play-box-card'
                  }`}
                >
                  {openedItem && openedMeta ? (
                    <>
                      <div className="flex flex-1 items-center justify-center pb-3">
                        <ItemIllustration item={openedItem} size={52} />
                      </div>
                      <span
                        className="absolute inset-x-0 bottom-0 truncate px-1.5 py-0.5 text-center text-[9px] font-bold text-white"
                        style={{ backgroundColor: openedMeta.color }}
                      >
                        {showItemNames ? openedItem.name : openedMeta.label}
                      </span>
                    </>
                  ) : (
                    <>
                      <div
                        className="pointer-events-none absolute inset-y-0 left-1/2 w-3.5 -translate-x-1/2 opacity-55"
                        style={{ backgroundColor: seriesMeta.ribbonBg }}
                      />
                      <span
                        className="font-display relative z-10 text-xl font-black transition-transform duration-150 group-hover:scale-125 group-hover:-rotate-6"
                        style={{ color: seriesMeta.textColor }}
                      >
                        ?
                      </span>
                      <span className="relative z-10 font-mono-num text-[9px] font-bold opacity-85" style={{ color: seriesMeta.textColor }}>
                        #{idx + 1}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {/* Slim Lucky Streak + Level Luck Row */}
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-soft)] px-2.5 py-1.5">
            <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--text-ink)]">
              <span className="flex items-center gap-1">
                <Radar
                  className={`h-3.5 w-3.5 shrink-0 ${
                    chaseRadarReady ? 'text-[#9333EA] animate-spin' : 'text-[var(--accent)]'
                  }`}
                />
                <span>{chaseRadarReady ? 'Golden Pull!' : 'Epic+'}</span>
              </span>
              {totalLuckBonusPct > 0 && (
                <span className="font-mono-num text-[10px] font-bold text-[#9333EA]">
                  +{totalLuckBonusPct}% Luck
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {Array.from({ length: PITY_STAMPS_MAX }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-2 w-2 rounded-full transition-colors ${
                    idx < pityStamps ? 'bg-[var(--accent)]' : 'bg-[var(--border-hairline)]'
                  }`}
                />
              ))}
              <span className="ml-1 font-mono-num text-[10px] font-bold text-[var(--text-muted)]">
                {pityStamps}/{PITY_STAMPS_MAX}
              </span>
            </div>
          </div>

          {/* 2 Crisp Tactile 3D Action Buttons */}
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={remainingCount > 0 && coins < singleBoxCost}
              onClick={handlePickFirstSealed}
              className="btn-boutique-primary w-full py-2 text-xs"
            >
              <Coins className="h-3.5 w-3.5" />
              <span>
                {remainingCount === 0 ? 'Restock' : `Unbox · ${singleBoxCost}c`}
              </span>
            </button>

            <button
              type="button"
              disabled={remainingCount === 0 || coins < fullCaseCost}
              onClick={handleBuyWholeCase}
              className="btn-boutique-secondary w-full py-2 text-xs font-extrabold"
            >
              <span>
                {remainingCount === 0 ? 'Empty' : `Case (${remainingCount}) · ${fullCaseCost}c`}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: STOCK RACK (3 curated pieces, single-screen)                 */}
      {/* ==================================================================== */}
      {shopTab === 'rack' && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-mono-num text-xs font-bold text-[var(--text-muted)]">
              <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
              0:{String(shelfCountdown).padStart(2, '0')}
            </span>

            <button
              type="button"
              onClick={onForceRestockShelf}
              disabled={coins < 25}
              title="Restock rack for 25c (2% chance to trigger Midnight Flash)"
              className="play-chip flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-bold text-[var(--text-ink)] hover:border-[var(--accent)] disabled:opacity-45 whitespace-nowrap"
            >
              <RefreshCw className="h-3 w-3" />
              <span className="font-mono-num">25c</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {hangingOffers.map((offer) => {
              const item = getCatalogItem(offer.catalogId);
              const rarity = RARITY_META[item.rarity];
              const stars = RARITY_STARS[item.rarity];
              const isNew = !discoveredSet.has(item.catalogId);
              const isGrail = wishlistSet.has(item.catalogId);
              const effectivePrice = offer.price;
              const canAfford = coins >= effectivePrice && !offer.sold;

              const celMaterial = resolveCelMaterial(item.rarity, true, item.shader);
              const celSurface = resolveCelSurface(item.rarity, celMaterial, item.themeColors);

              return (
                <FoilCard
                  key={offer.offerId}
                  rarity={item.rarity}
                  shader={item.shader}
                  accentTheme={item.themeColors}
                  className={`relative flex w-full flex-col justify-between p-2.5 ${
                    isGrail ? 'ring-2 ring-[#F4C549]' : ''
                  } ${offer.sold ? 'opacity-50' : ''}`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      {isGrail && !offer.sold && (
                        <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#D97706]" />
                      )}
                      {isNew && !offer.sold && (
                        <span className="rounded-md border border-[var(--cel-ink)] bg-[var(--accent)] px-1.5 py-0.5 text-[9px] font-black text-[var(--accent-contrast)]">
                          NEW
                        </span>
                      )}
                    </div>
                    <span
                      className={`flex items-center gap-0.5 font-mono-num text-[10px] font-black ${
                        celSurface.isDarkWell ? 'text-[#FBE39A]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                      {stars}
                    </span>
                  </div>

                  <CelArtWell
                    rarity={item.rarity}
                    owned
                    shader={item.shader}
                    accentTheme={item.themeColors}
                    className="h-32"
                  >
                    <div className="cel-box-art-stage -mt-2 flex h-full w-full items-center justify-center">
                      <ItemIllustration item={item} size={116} />
                    </div>
                  </CelArtWell>

                  <div className="mt-2 flex flex-col items-center text-center">
                    {showItemNames && (
                      <h3
                        className="font-display text-xs font-black leading-tight"
                        style={{ color: celSurface.titleColor }}
                      >
                        {item.name}
                      </h3>
                    )}
                    <div className="mt-1 flex items-center justify-center gap-1.5">
                      <CelStatPill
                        rarity={item.rarity}
                        owned
                        shader={item.shader}
                        accentTheme={item.themeColors}
                        size="xs"
                        label={`+${item.stats.stylePower} Style`}
                      />
                      <span
                        className="text-[9.5px] font-extrabold uppercase tracking-wide opacity-80"
                        style={{ color: celSurface.isDarkWell ? '#DDD0FA' : rarity.color }}
                      >
                        {CATEGORY_LABELS[item.category]}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyShelfOffer(offer, effectivePrice)}
                    className={`mt-2 flex w-full items-center justify-center gap-1 rounded-xl border-2 border-[var(--cel-ink)] px-2 py-2 text-xs font-black whitespace-nowrap ${
                      offer.sold
                        ? 'bg-[var(--bg-soft)] text-[var(--text-muted)]'
                        : 'play-btn-pop bg-[var(--accent)] text-[var(--accent-contrast)] disabled:opacity-45'
                    }`}
                  >
                    {offer.sold ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <>
                        <Coins className="h-3.5 w-3.5" />
                        <span className="font-mono-num">{effectivePrice}c</span>
                      </>
                    )}
                  </button>
                </FoilCard>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: MONTHLY SPOTLIGHT DROP                                       */}
      {/* ==================================================================== */}
      {shopTab === 'spotlight' && (
        <section
          className="relative overflow-hidden rounded-2xl border border-[#7DD3FC]/35 text-white"
          style={{ background: activeMonthly.bannerGradient }}
        >
          {activeMonthly.bannerImage && (
            <img
              src={activeMonthly.bannerImage}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-45"
            />
          )}
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#060D20]/90 via-[#0F1F4B]/80 to-[#09142E]/88"
            aria-hidden="true"
          />

          <div className="relative z-10 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-mono-num text-[10px] font-bold text-[#BAE6FD]">
                  <span>{activeMonthly.shortMonth} {activeMonthly.year}</span>
                  <span>·</span>
                  <span>{monthCountdown.formatted}</span>
                  <span>·</span>
                  <span>{monthlyCollectedCount}/{activeMonthly.items.length}</span>
                </div>
                <h2 className="font-display mt-0.5 text-lg font-black tracking-tight text-white">
                  {activeMonthly.title}
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={coins < monthlySingleCost}
                  onClick={() => onPullMonthlyCapsule(1, monthlySingleCost)}
                  className="play-btn-pop rounded-xl bg-white px-3.5 py-2 text-xs font-black text-[#0F172A] hover:bg-[#F0F9FF] disabled:opacity-45 whitespace-nowrap"
                >
                  1× · {monthlySingleCost}c
                </button>
                <button
                  type="button"
                  disabled={coins < monthlyThreeCost}
                  onClick={() => onPullMonthlyCapsule(3, monthlyThreeCost)}
                  title="3 pulls with 1 guaranteed Rare+"
                  className="play-btn-pop rounded-xl border border-[#7DD3FC]/55 bg-[#1D4ED8]/80 px-3 py-2 text-xs font-extrabold text-white hover:bg-[#1D4ED8] disabled:opacity-45 whitespace-nowrap"
                >
                  3× · {monthlyThreeCost}c
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {monthlyFeatured.map((feat) => {
                const owned = discoveredSet.has(feat.catalogId);
                const isGrail = wishlistSet.has(feat.catalogId);
                const isSelected = inspectedMonthlyId === feat.catalogId;
                return (
                  <button
                    key={feat.catalogId}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setInspectedMonthlyId((prev) =>
                        prev === feat.catalogId ? null : feat.catalogId
                      );
                    }}
                    className={`group relative flex flex-col items-center rounded-xl border p-2 text-center transition-all ${
                      isSelected
                        ? 'border-[#7DD3FC] bg-[#1E3A8A]/70'
                        : isGrail
                          ? 'border-[#FDE047]/80 bg-[#0F172A]/60'
                          : 'border-white/15 bg-[#091229]/65 hover:border-[#7DD3FC]/45'
                    }`}
                  >
                    {owned && (
                      <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#38BDF8] text-[#082F49]">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                    {isGrail && !owned && (
                      <Star className="absolute right-1.5 top-1.5 h-3.5 w-3.5 fill-[#FDE047] text-[#FDE047]" />
                    )}

                    <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-white/8">
                      <ItemIllustration item={feat} size={50} />
                    </div>
                    <p className="mt-1 w-full truncate font-display text-[11px] font-bold text-white">
                      {feat.name}
                    </p>
                  </button>
                );
              })}
            </div>

            {inspectedMonthlyItem && (
              <div className="mt-2.5 flex items-center justify-between gap-2.5 rounded-xl border border-[#7DD3FC]/35 bg-[#060E24]/85 p-2.5">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-white/10">
                    <ItemIllustration item={inspectedMonthlyItem} size={44} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display truncate text-xs font-black text-white">
                      {inspectedMonthlyItem.name}
                    </p>
                    <p className="text-[10px] text-[#BAE6FD]">
                      {RARITY_META[inspectedMonthlyItem.rarity].label} · {CATEGORY_LABELS[inspectedMonthlyItem.category]}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {onToggleWishlist && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onToggleWishlist(inspectedMonthlyItem.catalogId);
                      }}
                      title={wishlistSet.has(inspectedMonthlyItem.catalogId) ? 'Remove Grail' : 'Star Grail'}
                      aria-label="Toggle Grail"
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                        wishlistSet.has(inspectedMonthlyItem.catalogId)
                          ? 'border-[#FDE047] bg-[#FDE047]/15 text-[#FDE047]'
                          : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          wishlistSet.has(inspectedMonthlyItem.catalogId) ? 'fill-[#FDE047]' : ''
                        }`}
                      />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setInspectedMonthlyId(null)}
                    aria-label="Close"
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white/80 hover:bg-white/20"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/12 pt-2 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowAllMonthlyPieces((v) => !v);
                }}
                className="flex items-center gap-1 font-bold text-[#E0F2FE] hover:text-white"
              >
                <span>All {activeMonthly.items.length}</span>
                {showAllMonthlyPieces ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowMonthlyRates((v) => !v);
                }}
                className="font-semibold text-[#BAE6FD]/85 hover:text-white"
              >
                {showMonthlyRates ? 'Hide Odds' : 'Odds'}
              </button>
            </div>

            {showMonthlyRates && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-[#060E24]/75 px-2.5 py-1.5 font-mono-num text-[10px]">
                <span className="text-[#FDE047]">Mythic {Math.round(MONTHLY_DROP_RATES.mythic * 100)}%</span>
                <span className="text-[#C084FC]">Epic {Math.round(MONTHLY_DROP_RATES.epic * 100)}%</span>
                <span className="text-[#7DD3FC]">Rare {Math.round(MONTHLY_DROP_RATES.rare * 100)}%</span>
                <span className="text-[#6EE7B7]">Uncommon {Math.round(MONTHLY_DROP_RATES.uncommon * 100)}%</span>
                <span className="text-[#CBD5E1]">Common {Math.round(MONTHLY_DROP_RATES.common * 100)}%</span>
              </div>
            )}

            {showAllMonthlyPieces && (
              <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
                {activeMonthly.items.map((piece) => {
                  const owned = discoveredSet.has(piece.catalogId);
                  return (
                    <button
                      key={piece.catalogId}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setInspectedMonthlyId(piece.catalogId);
                      }}
                      className={`flex items-center gap-2 rounded-lg border p-1.5 text-left ${
                        owned
                          ? 'border-[#38BDF8]/40 bg-[#0D1E45]/75'
                          : 'border-white/12 bg-[#071026]/65 hover:border-white/30'
                      }`}
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-white/8">
                        <ItemIllustration item={piece} size={34} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[10px] font-bold text-white">{piece.name}</p>
                        <p className="text-[9px] text-[#BAE6FD]/80">{RARITY_META[piece.rarity].label}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ==================================================================== */}
      {/* TAB 4: VAULT (Midnight Flash + 60s Live Auction + Sunday Capsule)   */}
      {/* ==================================================================== */}
      {shopTab === 'vault' && (
        <div className="space-y-2.5">
          {midnightFlashFind && !midnightFlashFind.sold && (
            <section className="rounded-2xl border border-[#FBBF24] bg-gradient-to-r from-[#140F1C] via-[#221730] to-[#140F1C] p-3 text-white">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#FBBF24]/50 bg-[#2C1E3D]">
                    <ItemIllustration item={midnightFlashFind.item} size={56} />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#FBBF24]">
                      Midnight Flash · 1 Left
                    </span>
                    <h3 className="font-display truncate text-sm font-black text-white">
                      {midnightFlashFind.item.name}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={coins < midnightFlashFind.coinPrice}
                    onClick={() => onBuyMidnightFlash(midnightFlashFind, false)}
                    className="flex items-center gap-1 rounded-xl bg-[#FBBF24] px-3 py-1.5 text-xs font-black text-[#1F1D24] disabled:opacity-45 whitespace-nowrap"
                  >
                    <Coins className="h-3.5 w-3.5" />
                    <span>{midnightFlashFind.coinPrice}c</span>
                  </button>
                  <button
                    type="button"
                    disabled={prismGems < midnightFlashFind.gemPrice}
                    onClick={() => onBuyMidnightFlash(midnightFlashFind, true)}
                    className="flex items-center gap-1 rounded-xl border border-[#C084FC] bg-[#4C1D95] px-3 py-1.5 text-xs font-black text-white disabled:opacity-45 whitespace-nowrap"
                  >
                    <Gem className="h-3.5 w-3.5 text-[#E879F9]" />
                    <span>{midnightFlashFind.gemPrice}</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
            {/* 60-SECOND LIVE THRIFT AUCTION */}
            <section
              className={`flex flex-col justify-between rounded-2xl border p-3.5 text-white ${
                auctionIsGrail
                  ? 'border-[#F59E0B] bg-gradient-to-br from-[#1C1427] to-[#2F1E12]'
                  : 'border-[#2E2538] bg-[#16131E]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-[#FBBF24]">
                    <Gavel className="h-3.5 w-3.5" />
                    Live Auction
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                      liveAuction.status === 'live' && liveAuction.secondsLeft <= 10
                        ? 'bg-[#DC2626] text-white'
                        : 'bg-white/10 text-[#FDE047]'
                    }`}
                  >
                    {liveAuction.status === 'live'
                      ? `0:${String(liveAuction.secondsLeft).padStart(2, '0')}`
                      : liveAuction.status === 'won'
                        ? 'Won'
                        : liveAuction.status === 'lost'
                          ? 'Outbid'
                          : 'Ready'}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center gap-3">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#FBBF24]/35 bg-white/10">
                    <ItemIllustration item={liveAuction.item} size={58} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold text-[#C084FC]">
                      {RARITY_META[liveAuction.item.rarity].label}
                    </span>
                    <h3 className="font-display truncate text-sm font-bold text-white">
                      {liveAuction.item.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#CBD5E1]">
                      <strong className="font-mono-num text-[#FBBF24]">{liveAuction.currentBid}c</strong>{' '}
                      · <span className={liveAuction.playerIsLeading ? 'text-[#34D399] font-bold' : 'text-[#F87171]'}>{liveAuction.leader}</span>
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                {liveAuction.status === 'won' || liveAuction.status === 'lost' ? (
                  <button
                    type="button"
                    onClick={startFreshLiveAuction}
                    className="w-full rounded-xl bg-[#FBBF24] py-2 text-xs font-black text-[#1F1D24]"
                  >
                    Next Lot
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={coins < liveAuction.currentBid + 50}
                      onClick={() => placeLiveBid(50)}
                      className="flex-1 rounded-xl bg-[#FBBF24] py-2 text-xs font-black text-[#1F1D24] disabled:opacity-45 whitespace-nowrap"
                    >
                      Bid {liveAuction.currentBid + 50}c
                    </button>
                    <button
                      type="button"
                      disabled={coins < liveAuction.currentBid + 120}
                      onClick={() => placeLiveBid(120)}
                      className="rounded-xl border border-[#FBBF24]/50 bg-white/10 px-3 py-2 text-xs font-bold text-[#FDE047] hover:bg-white/20 disabled:opacity-45 whitespace-nowrap"
                    >
                      +120c
                    </button>
                  </>
                )}
              </div>
            </section>

            {/* SUNDAY TIME-CAPSULE */}
            <section className="flex flex-col justify-between rounded-2xl border border-[#4C1D95] bg-gradient-to-br from-[#1B1230] via-[#261845] to-[#171126] p-3.5 text-white">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-[#E879F9]">
                    <Crown className="h-3.5 w-3.5 text-[#FBBF24]" />
                    Sunday Capsule
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                      sundayOpen ? 'bg-[#16A34A] text-white' : 'bg-white/10 text-[#C4B5FD]'
                    }`}
                  >
                    {sundayOpen ? 'Open' : sundayCountdown}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#E2E8F0]/85 leading-relaxed">
                  Retired artifacts from past Monthly Drops. Opens Sundays or unlock early with Gems.
                </p>
              </div>

              <div className="mt-3">
                {sundayOpen ? (
                  <button
                    type="button"
                    disabled={coins < timeCapsuleCoinCost}
                    onClick={() => onPullTimeCapsule(false, timeCapsuleCoinCost)}
                    className="w-full rounded-xl bg-gradient-to-r from-[#C084FC] to-[#F472B6] py-2 text-xs font-black text-[#1F1D24] disabled:opacity-45"
                  >
                    Open · {timeCapsuleCoinCost}c
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={prismGems < timeCapsuleGemKeyCost}
                    onClick={() => onPullTimeCapsule(true, timeCapsuleGemKeyCost)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#7C3AED] py-2 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-45"
                  >
                    <Gem className="h-3.5 w-3.5 text-[#FDE047]" />
                    <span>Unlock · {timeCapsuleGemKeyCost} Gems</span>
                  </button>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
