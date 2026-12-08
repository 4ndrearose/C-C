import React, { useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Gift,
  Handshake,
  Layers,
  Package,
  Percent,
  RefreshCw,
  Scissors,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  getCatalogItem,
  getItemSellValue,
  RARITY_META,
} from '../game/itemEngine';
import {
  ESTATE_TRUNKS,
  EstateTrunkDef,
  evaluatePoliteOffer,
  generateStallInventory,
  generateThriftBinLayer,
  pickMysteryDustyCatalogItem,
  StallListing,
  ThriftBinCard,
  unpackEstateTrunk,
  WEEKEND_STALLS,
} from '../game/fleaMarketEngine';
import { getItemCraftBonus, getUnlockedUiCapabilities } from '../game/makerSkillsEngine';
import { CardVariant, CatalogItem, ItemCategory, OwnedItem } from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { CharacterId, CharacterPortrait } from './CharacterPortraits';
import { ItemIllustration } from './ItemIllustration';
import { FoilCard } from './FoilCard';
import { useDisplayPrefs } from '../context/DisplayPrefsContext';

interface PawnAndFleaViewProps {
  coins: number;
  coinMultiplier: number;
  haggleBoostPct: number;
  boutiqueLevel?: number;
  fleaLoyaltyStamps?: number;
  inventory: OwnedItem[];
  roomSlotIds: Set<string>;
  discoveredSet: Set<string>;
  onCompleteVipSale: (instanceId: string, payout: number, wasVipMatch: boolean) => void;
  onBuyFleaItem: (
    catalogId: string,
    price: number,
    options?: { needsMending?: boolean; variant?: CardVariant; stampDelta?: number }
  ) => void;
  onStartDustOff?: (baseItem: CatalogItem, price: number) => void;
  onClaimLoyaltyDusty?: (baseItem: CatalogItem) => void;
  onUnpackEstateTrunk?: (
    trunk: EstateTrunkDef,
    items: { item: CatalogItem; variant: CardVariant; needsMending: boolean }[],
    threadBonus: number
  ) => void;
}

interface VipCollector {
  id: string;
  name: string;
  title: string;
  character: CharacterId;
  preferredCategories: ItemCategory[];
  bonusMultiplier: number;
  greeting: string;
  matchLine: string;
}

const VIP_COLLECTORS: VipCollector[] = [
  {
    id: 'baroness',
    name: 'Baroness Von Couture',
    title: 'Hats & Bags Patron',
    character: 'baronessVinyl',
    preferredCategories: ['hat', 'bag'],
    bonusMultiplier: 1.85,
    greeting: 'Bringing statement hats or boutique bags today?',
    matchLine: 'Exquisite silhouette — I must have it!',
  },
  {
    id: 'chef',
    name: 'Chef Cozy',
    title: 'Knitwear & Footwear',
    character: 'chefTruffle',
    preferredCategories: ['top', 'shoes'],
    bonusMultiplier: 1.85,
    greeting: 'Looking for heirloom knits and standout shoes!',
    matchLine: 'Magnifique! That belongs in my gallery!',
  },
  {
    id: 'retro',
    name: 'Dr. Streetwear',
    title: 'Eyewear & Denim',
    character: 'drRetro',
    preferredCategories: ['eyewear', 'bottom'],
    bonusMultiplier: 1.9,
    greeting: 'Scouting 90s shades, cargos & crisp vintage denim.',
    matchLine: 'Deadstock treasure — top offer coming up!',
  },
  {
    id: 'countess',
    name: 'Countess Velvet',
    title: 'Jewelry & Auras',
    character: 'countessCurio',
    preferredCategories: ['jewelry', 'aura'],
    bonusMultiplier: 2.0,
    greeting: 'I pay top coin for lockets, wings & handmade gems.',
    matchLine: 'Enchanting craftsmanship — name your price!',
  },
  {
    id: 'stardust',
    name: 'Prof. Starlight',
    title: 'Avant-Garde Curator',
    character: 'profStardust',
    preferredCategories: ['aura', 'eyewear', 'hat'],
    bonusMultiplier: 1.95,
    greeting: 'Seeking celestial halos and sculptural headwear.',
    matchLine: 'Stellar couture — an iconic piece!',
  },
];

export const PawnAndFleaView: React.FC<PawnAndFleaViewProps> = ({
  coins,
  coinMultiplier,
  haggleBoostPct,
  boutiqueLevel = 1,
  fleaLoyaltyStamps = 0,
  inventory,
  roomSlotIds,
  discoveredSet,
  onCompleteVipSale,
  onBuyFleaItem,
  onStartDustOff,
  onClaimLoyaltyDusty,
  onUnpackEstateTrunk,
}) => {
  const { showItemNames, showDetailText, viewMode } = useDisplayPrefs();
  const caps = useMemo(() => getUnlockedUiCapabilities(boutiqueLevel), [boutiqueLevel]);

  const [zone, setZone] = useState<'bins' | 'stalls' | 'pawn' | 'trunks'>('bins');

  // ---- ZONE 1: 3-LAYER THRIFT BINS (Lv.1+) ----
  const [binLayer, setBinLayer] = useState<1 | 2 | 3>(1);
  const [binCards, setBinCards] = useState<ThriftBinCard[]>(() =>
    generateThriftBinLayer(1, boutiqueLevel, discoveredSet)
  );

  // ---- ZONE 2: 4 THEMED WEEKEND STALLS (Lv.2+) ----
  const [activeStallId, setActiveStallId] = useState(WEEKEND_STALLS[0].id);
  const activeStall = WEEKEND_STALLS.find((s) => s.id === activeStallId) ?? WEEKEND_STALLS[0];
  const [stallStockMap, setStallStockMap] = useState<Record<string, StallListing[]>>(() => {
    const initial: Record<string, StallListing[]> = {};
    for (const st of WEEKEND_STALLS) {
      initial[st.id] = generateStallInventory(st, boutiqueLevel, discoveredSet);
    }
    return initial;
  });
  const [bundleIds, setBundleIds] = useState<string[]>([]);
  const [offerListingId, setOfferListingId] = useState<string | null>(null);
  const [stallToast, setStallToast] = useState<string | null>(null);

  // ---- ZONE 3: VIP PAWN COUNTER (Lv.3+) ----
  const [vipIndex, setVipIndex] = useState(0);
  const vip = VIP_COLLECTORS[vipIndex];
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null);
  const [vipToast, setVipToast] = useState<string | null>(null);

  // ---- ZONE 4: ESTATE TRUNKS (Lv.4+) ----
  const [lastTrunkHaul, setLastTrunkHaul] = useState<{
    trunkName: string;
    items: { item: CatalogItem; variant: CardVariant; needsMending: boolean }[];
    threadBonus: number;
  } | null>(null);

  const gridColsClass =
    viewMode === 'compact'
      ? 'grid-cols-2 sm:grid-cols-4'
      : viewMode === 'gallery'
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-4';

  const cardArtSize = viewMode === 'gallery' ? 128 : viewMode === 'compact' ? 76 : 96;

  const flashStallToast = (msg: string) => {
    setStallToast(msg);
    window.setTimeout(() => setStallToast(null), 3200);
  };

  // ---- THRIFT BIN HANDLERS ----
  const handleDigLayer = (nextLayer: 1 | 2 | 3) => {
    soundEngine.playPop();
    setBinLayer(nextLayer);
    setBinCards(generateThriftBinLayer(nextLayer, boutiqueLevel, discoveredSet));
  };

  const handleClaimBinCard = (card: ThriftBinCard) => {
    if (card.claimed || coins < card.price) return;
    setBinCards((prev) =>
      prev.map((c) => (c.id === card.id ? { ...c, claimed: true } : c))
    );
    if (card.isDusty && onStartDustOff) {
      soundEngine.playPop();
      onStartDustOff(card.catalogItem, card.price);
    } else {
      soundEngine.playCoin();
      onBuyFleaItem(card.catalogItem.catalogId, card.price, {
        needsMending: card.needsMending,
        stampDelta: 1,
      });
    }
  };

  // ---- WEEKEND STALL HANDLERS ----
  const currentStallListings = stallStockMap[activeStall.id] ?? [];

  const handleRefreshStall = () => {
    soundEngine.playClick();
    setStallStockMap((prev) => ({
      ...prev,
      [activeStall.id]: generateStallInventory(activeStall, boutiqueLevel, discoveredSet),
    }));
    setBundleIds([]);
    setOfferListingId(null);
  };

  const toggleBundleItem = (listingId: string) => {
    soundEngine.playPop();
    setBundleIds((prev) =>
      prev.includes(listingId) ? prev.filter((id) => id !== listingId) : [...prev, listingId]
    );
  };

  const handleBuySingleListing = (listing: StallListing) => {
    if (listing.sold || coins < listing.currentPrice) return;
    setStallStockMap((prev) => ({
      ...prev,
      [listing.stallId]: (prev[listing.stallId] ?? []).map((l) =>
        l.listingId === listing.listingId ? { ...l, sold: true } : l
      ),
    }));
    setBundleIds((prev) => prev.filter((id) => id !== listing.listingId));
    setOfferListingId(null);

    if (listing.isDusty && onStartDustOff) {
      onStartDustOff(listing.item, listing.currentPrice);
    } else {
      soundEngine.playCoin();
      onBuyFleaItem(listing.item.catalogId, listing.currentPrice, {
        needsMending: listing.needsMending,
        stampDelta: 1,
      });
    }
  };

  const bundledListings = useMemo(() => {
    return currentStallListings.filter((l) => !l.sold && bundleIds.includes(l.listingId));
  }, [currentStallListings, bundleIds]);

  const bundleRawTotal = bundledListings.reduce((sum, l) => sum + l.currentPrice, 0);
  const bundleFinalTotal =
    bundledListings.length >= 2 ? Math.round(bundleRawTotal * 0.85) : bundleRawTotal;

  const handleCheckoutBundle = () => {
    if (bundledListings.length < 2 || coins < bundleFinalTotal) return;
    soundEngine.playCoin();
    const soldSet = new Set(bundledListings.map((l) => l.listingId));
    setStallStockMap((prev) => ({
      ...prev,
      [activeStall.id]: (prev[activeStall.id] ?? []).map((l) =>
        soldSet.has(l.listingId) ? { ...l, sold: true } : l
      ),
    }));
    setBundleIds([]);

    bundledListings.forEach((l, idx) => {
      const discountedPrice =
        idx === bundledListings.length - 1
          ? Math.max(
              1,
              bundleFinalTotal -
                bundledListings
                  .slice(0, -1)
                  .reduce((s, item) => s + Math.round(item.currentPrice * 0.85), 0)
            )
          : Math.round(l.currentPrice * 0.85);
      onBuyFleaItem(l.item.catalogId, discountedPrice, {
        needsMending: l.needsMending,
        stampDelta: 1,
      });
    });
    flashStallToast(`Bundle saved 15%! Grabbed ${bundledListings.length} pieces.`);
  };

  const handleMakePoliteOffer = (listing: StallListing, discountPct: 10 | 20 | 30) => {
    if (listing.offerTried || listing.sold) return;
    const outcome = evaluatePoliteOffer(discountPct, haggleBoostPct);
    const nextPrice =
      outcome.appliedDiscountPct > 0
        ? Math.max(12, Math.round(listing.askPrice * (1 - outcome.appliedDiscountPct / 100)))
        : listing.askPrice;

    if (outcome.accepted) {
      soundEngine.playHaggleHit(discountPct >= 20);
    } else {
      soundEngine.playClick();
    }

    setStallStockMap((prev) => ({
      ...prev,
      [listing.stallId]: (prev[listing.stallId] ?? []).map((l) =>
        l.listingId === listing.listingId
          ? {
              ...l,
              currentPrice: nextPrice,
              offerTried: true,
              offerOutcome: outcome.accepted ? 'accepted' : 'declined',
            }
          : l
      ),
    }));
    setOfferListingId(null);
    flashStallToast(`${activeStall.vendorName}: "${outcome.reply}"`);
  };

  // ---- VIP PAWN SELLABLE STASH (Lv.3+) ----
  const sellableItems = useMemo(() => {
    return inventory
      .filter((it) => !it.locked && !roomSlotIds.has(it.instanceId))
      .sort((a, b) => {
        const catA = getCatalogItem(a.catalogId);
        const catB = getCatalogItem(b.catalogId);
        const matchA = vip.preferredCategories.includes(catA.category) ? 1 : 0;
        const matchB = vip.preferredCategories.includes(catB.category) ? 1 : 0;
        if (matchB !== matchA) return matchB - matchA;
        return getItemSellValue(b, coinMultiplier) - getItemSellValue(a, coinMultiplier);
      });
  }, [inventory, roomSlotIds, vip.preferredCategories, coinMultiplier]);

  const selectedOwned = useMemo(
    () => inventory.find((i) => i.instanceId === selectedInstanceId) ?? null,
    [inventory, selectedInstanceId]
  );

  const selectedVipQuote = useMemo(() => {
    if (!selectedOwned) return null;
    const cat = getCatalogItem(selectedOwned.catalogId);
    const isMatch = vip.preferredCategories.includes(cat.category);
    const craft = getItemCraftBonus(selectedOwned);
    const base = getItemSellValue(selectedOwned, coinMultiplier);
    const matchMult = isMatch ? vip.bonusMultiplier : 1.05;
    const craftMult = craft.isArtisanal ? 1.25 : 1;
    const payout = Math.max(12, Math.round(base * matchMult * craftMult));
    return { cat, isMatch, isArtisanal: craft.isArtisanal, payout };
  }, [selectedOwned, vip, coinMultiplier]);

  const handleConfirmVipSale = () => {
    if (!selectedOwned || !selectedVipQuote) return;
    soundEngine.playCoin();
    onCompleteVipSale(selectedOwned.instanceId, selectedVipQuote.payout, selectedVipQuote.isMatch);
    setVipToast(
      `Sold for +${selectedVipQuote.payout}c${selectedVipQuote.isArtisanal ? ' (+25% Handmade!)' : ''}`
    );
    setSelectedInstanceId(null);
    window.setTimeout(() => setVipToast(null), 3200);
  };

  // ---- ESTATE TRUNKS HANDLER (Lv.4+) ----
  const handleBuyTrunk = (trunk: EstateTrunkDef) => {
    if (coins < trunk.cost) return;
    soundEngine.playReveal(trunk.guaranteedMinRarity);
    const haul = unpackEstateTrunk(trunk, boutiqueLevel, discoveredSet);
    onUnpackEstateTrunk?.(trunk, haul.items, haul.threadBonus);
    setLastTrunkHaul({
      trunkName: trunk.shortName,
      items: haul.items,
      threadBonus: haul.threadBonus,
    });
  };

  const zoneTabs: {
    id: 'bins' | 'stalls' | 'pawn' | 'trunks';
    label: string;
    icon: React.ReactNode;
    visible: boolean;
  }[] = [
    { id: 'bins', label: 'Thrift Bins', icon: <Layers className="h-3.5 w-3.5" />, visible: true },
    {
      id: 'stalls',
      label: 'Stalls',
      icon: <Store className="h-3.5 w-3.5" />,
      visible: caps.canAccessWeekendStalls,
    },
    {
      id: 'pawn',
      label: 'VIP Pawn',
      icon: <Crown className="h-3.5 w-3.5" />,
      visible: caps.canAccessVipPawn,
    },
    {
      id: 'trunks',
      label: 'Trunks',
      icon: <Package className="h-3.5 w-3.5" />,
      visible: caps.canAccessEstateTrunks,
    },
  ];

  const visibleZoneTabs = zoneTabs.filter((t) => t.visible);

  return (
    <div className="space-y-3">
      {/* Compact Flat Header: Underline Zone Tabs + Inline 4-Dot Market Stamps */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-1.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {visibleZoneTabs.map((t) => {
            const active = zone === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setZone(t.id);
                }}
                className={`relative flex items-center gap-1.5 pb-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                  active
                    ? 'text-[var(--text-ink)] border-b-2 border-[var(--accent)] -mb-[7px]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
          {visibleZoneTabs.length === 1 && (
            <span className="pb-1 text-[11px] font-semibold text-[var(--text-subtle)] whitespace-nowrap">
              Stalls · Lv.2
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1" title={`Market Stamps: ${fleaLoyaltyStamps}/4 for a Free Dusty Gem`}>
            <Gift className="h-3.5 w-3.5 text-[var(--accent)]" />
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`h-2 w-2 rounded-full transition-colors ${
                  idx < fleaLoyaltyStamps
                    ? 'bg-[var(--accent)]'
                    : 'bg-[var(--border-strong)]/60'
                }`}
              />
            ))}
          </div>

          {fleaLoyaltyStamps >= 4 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playReveal('rare');
                onClaimLoyaltyDusty?.(pickMysteryDustyCatalogItem(boutiqueLevel));
              }}
              className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-contrast)]"
            >
              <Sparkles className="h-3 w-3" />
              <span>Free Gem</span>
            </button>
          )}
        </div>
      </div>

      {/* ================================================================== */}
      {/* ZONE 1: 3-LAYER THRIFT BINS & DUST-OFF FINDS (Starts at Lv.1)     */}
      {/* ================================================================== */}
      {zone === 'bins' && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {([1, 2, 3] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handleDigLayer(lvl)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                    binLayer === lvl
                      ? 'bg-[var(--text-ink)] text-[var(--bg-card)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  {lvl === 1 ? 'Top' : lvl === 2 ? 'Mid' : 'Deep ✦'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleDigLayer(binLayer)}
              title="Rummage fresh bin"
              aria-label="Rummage fresh bin"
              className="flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-ink)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Dig</span>
            </button>
          </div>

          <div className={`grid gap-2.5 ${gridColsClass}`}>
            {binCards.map((card) => {
              const rMeta = RARITY_META[card.catalogItem.rarity];
              const canAfford = !card.claimed && coins >= card.price;
              const isNew = !discoveredSet.has(card.catalogItem.catalogId);
              return (
                <div
                  key={card.id}
                  className={`flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2.5 transition-all ${
                    card.claimed ? 'opacity-50' : 'hover:border-[var(--accent)]/60'
                  }`}
                >
                  <div>
                    <div className="relative flex h-28 items-center justify-center rounded-lg bg-[var(--bg-soft)] p-2">
                      {card.isDusty ? (
                        <div className="relative flex items-center justify-center">
                          <div className="opacity-70 saturate-50">
                            <ItemIllustration item={card.catalogItem} size={cardArtSize} />
                          </div>
                          <span className="absolute rounded-full bg-amber-900/75 px-2 py-0.5 text-[10px] font-bold text-[#FFF7E6] backdrop-blur-xs">
                            ✦ Dusty
                          </span>
                        </div>
                      ) : (
                        <ItemIllustration
                          item={card.catalogItem}
                          size={cardArtSize}
                          owned={
                            card.needsMending
                              ? {
                                  instanceId: card.id,
                                  catalogId: card.catalogItem.catalogId,
                                  acquiredAt: 0,
                                  source: 'flea',
                                  serialNumber: 1,
                                  needsMending: true,
                                }
                              : undefined
                          }
                        />
                      )}

                      {isNew && !card.claimed && (
                        <span className="absolute right-1.5 top-1.5 rounded bg-[var(--accent)] px-1 py-0.5 text-[9px] font-bold text-[var(--accent-contrast)]">
                          NEW
                        </span>
                      )}
                      {card.needsMending && (
                        <span className="absolute left-1.5 bottom-1.5 rounded bg-emerald-600 px-1 py-0.5 text-[9px] font-bold text-white">
                          -50%
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-1">
                      <span
                        className="text-[10px] font-bold uppercase"
                        style={{ color: card.isDusty ? 'var(--gold)' : rMeta.color }}
                      >
                        {card.isDusty ? 'Dusty' : rMeta.label}
                      </span>
                      {showItemNames && !card.isDusty && (
                        <span className="truncate text-[11px] font-semibold text-[var(--text-ink)]">
                          {card.catalogItem.name}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => handleClaimBinCard(card)}
                    aria-label={card.claimed ? 'Claimed' : `${card.isDusty ? 'Dust' : 'Buy'} for ${card.price} coins`}
                    className={`mt-2 flex w-full items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold transition-colors disabled:opacity-45 ${
                      card.claimed
                        ? 'bg-emerald-500/15 text-[var(--success)]'
                        : 'bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90'
                    }`}
                  >
                    {card.claimed ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : card.isDusty ? (
                      <>
                        <Sparkles className="h-3 w-3" />
                        <span className="font-mono-num">{card.price}c</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-3 w-3" />
                        <span className="font-mono-num">{card.price}c</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================== */}
      {/* ZONE 2: 4 THEMED WEEKEND STALLS + BUNDLE 15% + MAKE OFFER (Lv.2+) */}
      {/* ================================================================== */}
      {zone === 'stalls' && caps.canAccessWeekendStalls && (
        <section className="space-y-4">
          {/* 4 Stall Selector Pills */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {WEEKEND_STALLS.map((st) => {
              const active = st.id === activeStall.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveStallId(st.id);
                    setBundleIds([]);
                    setOfferListingId(null);
                  }}
                  className={`flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition-all ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-xs'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--accent)]/50'
                  }`}
                >
                  <CharacterPortrait character={st.character} size={42} mood={active ? 'excited' : 'neutral'} />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[var(--text-ink)]">
                      {st.shortName}
                    </div>
                    <div className="truncate text-[10px] text-[var(--text-muted)]">
                      {st.vendorName}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {stallToast && (
            <div className="rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-4 py-2 text-xs font-bold text-[var(--accent-ink)]">
              {stallToast}
            </div>
          )}

          {/* Bundle 2+ Save 15% Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Percent className="h-4 w-4 text-[var(--accent)]" />
              <span className="text-xs font-bold text-[var(--text-ink)]">
                Bundle 2+ Save 15%
              </span>
              {bundledListings.length > 0 && (
                <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-mono-num text-[11px] font-bold text-[var(--accent)]">
                  {bundledListings.length} in bag · {bundleFinalTotal}c
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {bundledListings.length >= 2 && (
                <button
                  type="button"
                  disabled={coins < bundleFinalTotal}
                  onClick={handleCheckoutBundle}
                  className="btn-boutique-primary px-3.5 py-1.5 text-xs"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>Buy Bundle · {bundleFinalTotal}c</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleRefreshStall}
                className="btn-boutique-secondary px-3 py-1.5 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Restock</span>
              </button>
            </div>
          </div>

          {/* Stall Merchandise Grid */}
          <div className={`grid gap-3.5 ${gridColsClass}`}>
            {currentStallListings.map((listing) => {
              const rMeta = RARITY_META[listing.item.rarity];
              const inBundle = bundleIds.includes(listing.listingId);
              const showOfferPicker = offerListingId === listing.listingId;
              return (
                <div
                  key={listing.listingId}
                  className={`boutique-sheen-card cartoon-card flex flex-col justify-between p-3.5 ${
                    listing.sold ? 'opacity-50' : ''
                  } ${inBundle ? 'ring-2 ring-[var(--accent)]' : ''}`}
                >
                  <div>
                    <div className="boutique-pedestal relative flex h-32 items-center justify-center rounded-2xl p-2">
                      <ItemIllustration
                        item={listing.item}
                        size={cardArtSize}
                        owned={
                          listing.needsMending
                            ? {
                                instanceId: listing.listingId,
                                catalogId: listing.item.catalogId,
                                acquiredAt: 0,
                                source: 'stall',
                                serialNumber: 1,
                                needsMending: true,
                              }
                            : undefined
                        }
                      />
                      {listing.needsMending && (
                        <span className="absolute left-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          <Scissors className="h-2.5 w-2.5" />
                          -50% Mend
                        </span>
                      )}
                      {listing.isDusty && (
                        <span className="absolute left-2 top-2 rounded-md bg-amber-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          ✦ Dusty
                        </span>
                      )}
                      {!listing.sold && !listing.isDusty && (
                        <button
                          type="button"
                          onClick={() => toggleBundleItem(listing.listingId)}
                          className={`absolute right-2 top-2 rounded-lg px-2 py-0.5 text-[10px] font-bold transition-colors ${
                            inBundle
                              ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                              : 'border border-[var(--border-hairline)] bg-[var(--bg-card)]/95 text-[var(--text-ink)] hover:bg-[var(--bg-soft)]'
                          }`}
                        >
                          {inBundle ? 'In Bag ✓' : '+ Bag'}
                        </button>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-1.5">
                      <span className="text-[10px] font-bold uppercase" style={{ color: rMeta.color }}>
                        {rMeta.label}
                      </span>
                      <div className="flex items-center gap-1 font-mono-num text-xs font-bold text-[var(--text-ink)]">
                        {listing.currentPrice < listing.askPrice && (
                          <span className="text-[10px] line-through text-[var(--text-muted)]">
                            {listing.askPrice}c
                          </span>
                        )}
                        <span>{listing.currentPrice}c</span>
                      </div>
                    </div>
                    {showItemNames && (
                      <p className="mt-0.5 truncate font-display text-xs font-bold text-[var(--text-ink)]">
                        {listing.item.name}
                      </p>
                    )}
                  </div>

                  {/* Level 5+ Optional Polite Counter-Offer Drawer */}
                  {showOfferPicker && !listing.sold && (
                    <div className="mt-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        {([10, 20, 30] as const).map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => handleMakePoliteOffer(listing, pct)}
                            className="btn-boutique-secondary py-1 text-[10px]"
                          >
                            -{pct}%
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={listing.sold || coins < listing.currentPrice}
                      onClick={() => handleBuySingleListing(listing)}
                      className={`flex-1 py-2 text-xs ${
                        listing.sold ? 'btn-boutique-success' : 'btn-boutique-primary'
                      }`}
                    >
                      {listing.sold ? 'Sold ✓' : `Buy · ${listing.currentPrice}c`}
                    </button>

                    {caps.canAccessHaggling && !listing.sold && !listing.offerTried && (
                      <button
                        type="button"
                        onClick={() =>
                          setOfferListingId((cur) =>
                            cur === listing.listingId ? null : listing.listingId
                          )
                        }
                        title="Polite counter-offer"
                        className="btn-boutique-secondary px-2.5 py-2 text-xs"
                      >
                        <Tag className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================== */}
      {/* ZONE 3: VIP PAWN COUNTER (+25% ARTISANAL HANDMADE BONUS, Lv.3+)   */}
      {/* ================================================================== */}
      {zone === 'pawn' && caps.canAccessVipPawn && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: VIP Patron & Velvet Valuation Mat */}
          <div className="lg:col-span-7 space-y-4">
            <div className="cartoon-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
                <div className="flex items-center gap-3">
                  <CharacterPortrait character={vip.character} size={74} mood={selectedVipQuote?.isMatch ? 'excited' : 'neutral'} />
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent)]">
                      <span>{vip.title}</span>
                      <span>·</span>
                      <span className="font-mono-num text-[var(--success)]">
                        {vip.bonusMultiplier}x Match
                      </span>
                    </div>
                    <h2 className="font-display text-xl font-bold text-[var(--text-ink)]">
                      {vip.name}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Loves {vip.preferredCategories.map((c) => CATEGORY_LABELS[c]).join(' & ')} ·{' '}
                      <strong className="text-[var(--accent)]">+25% Handmade</strong>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setVipIndex((i) => (i + 1) % VIP_COLLECTORS.length);
                    setSelectedInstanceId(null);
                  }}
                  className="btn-boutique-secondary px-3 py-1.5 text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Next VIP</span>
                </button>
              </div>

              {vipToast && (
                <div className="mt-3 rounded-xl border border-[var(--success)]/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-[var(--success)]">
                  ✦ {vipToast}
                </div>
              )}

              {selectedOwned && selectedVipQuote ? (
                <div className="mt-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4">
                  <div className="flex flex-col items-center gap-4 sm:flex-row">
                    <FoilCard
                      rarity={selectedVipQuote.cat.rarity}
                      shader={selectedVipQuote.cat.shader}
                      cardVariant={selectedOwned.cardVariant}
                      className="boutique-pedestal flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-hairline)]"
                    >
                      <ItemIllustration item={selectedVipQuote.cat} size={92} owned={selectedOwned} />
                    </FoilCard>

                    <div className="flex-1 text-center sm:text-left">
                      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                        {selectedVipQuote.isMatch && (
                          <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            ★ VIP Match ({vip.bonusMultiplier}x)
                          </span>
                        )}
                        {selectedVipQuote.isArtisanal && (
                          <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                            ✦ Handmade +25%
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 font-display text-lg font-bold text-[var(--text-ink)]">
                        {selectedVipQuote.cat.name}
                      </h3>
                      <p className="mt-1 font-mono-num text-2xl font-extrabold text-[var(--accent)]">
                        {selectedVipQuote.payout}c
                      </p>
                      <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                        <button
                          type="button"
                          onClick={handleConfirmVipSale}
                          className="btn-boutique-success px-5 py-2 text-xs"
                        >
                          <Handshake className="h-4 w-4" />
                          <span>Accept · +{selectedVipQuote.payout}c</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedInstanceId(null)}
                          className="btn-boutique-secondary px-3.5 py-2 text-xs"
                        >
                          Keep
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-panel)] p-7 text-center">
                  <Crown className="mx-auto h-7 w-7 text-[var(--gold)]" />
                  <p className="mt-2 font-display text-base font-bold text-[var(--text-ink)]">
                    Tap a piece to appraise
                  </p>
                  {showDetailText && (
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Mended or trimmed handmade pieces earn an extra +25% Artisanal Premium here!
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Sellable Stash */}
          <div className="lg:col-span-5">
            <div className="cartoon-card p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
                  Your Stash ({sellableItems.length})
                </h3>
              </div>

              {sellableItems.length === 0 ? (
                <div className="mt-4 rounded-xl bg-[var(--bg-panel)] p-6 text-center text-xs text-[var(--text-muted)]">
                  No unlocked spare items available.
                </div>
              ) : (
                <div className="mt-3 grid max-h-[420px] grid-cols-2 gap-2.5 overflow-y-auto pr-1">
                  {sellableItems.map((owned) => {
                    const cat = getCatalogItem(owned.catalogId);
                    const matched = vip.preferredCategories.includes(cat.category);
                    const craft = getItemCraftBonus(owned);
                    const isSelected = owned.instanceId === selectedInstanceId;
                    return (
                      <button
                        key={owned.instanceId}
                        type="button"
                        onClick={() => {
                          soundEngine.playPop();
                          setSelectedInstanceId(owned.instanceId);
                        }}
                        className={`flex flex-col items-center rounded-xl border p-2.5 text-center transition-all ${
                          isSelected
                            ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/35 bg-[var(--accent-soft)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-panel)] hover:border-[var(--accent)]/50'
                        }`}
                      >
                        <div className="boutique-pedestal relative flex h-18 w-full items-center justify-center rounded-lg">
                          {matched && (
                            <span className="absolute left-1 top-1 rounded bg-amber-500 px-1 text-[8px] font-black text-white">
                              VIP
                            </span>
                          )}
                          {craft.isArtisanal && (
                            <span className="absolute right-1 top-1 rounded bg-[var(--accent)] px-1 text-[8px] font-black text-[var(--accent-contrast)]">
                              +25%
                            </span>
                          )}
                          <ItemIllustration item={cat} size={58} owned={owned} />
                        </div>
                        {showItemNames && (
                          <p className="mt-1.5 w-full truncate text-[11px] font-bold text-[var(--text-ink)]">
                            {cat.name}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* ZONE 4: ILLUSTRATED ESTATE SALE TRUNKS & SUITCASES (Lv.4+)        */}
      {/* ================================================================== */}
      {zone === 'trunks' && caps.canAccessEstateTrunks && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {ESTATE_TRUNKS.map((trunk) => {
              const canAfford = coins >= trunk.cost;
              return (
                <div
                  key={trunk.id}
                  className="boutique-sheen-card cartoon-card flex flex-col justify-between overflow-hidden"
                >
                  <div>
                    <div className="relative h-44 w-full overflow-hidden bg-[var(--bg-panel)]">
                      <img
                        src={trunk.imageUrl}
                        alt={trunk.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-center transition-transform duration-300 hover:scale-105"
                      />
                      <span
                        className="absolute right-2.5 top-2.5 rounded-lg px-2 py-0.5 text-[10px] font-bold text-white shadow-xs"
                        style={{ backgroundColor: trunk.accentColor }}
                      >
                        {trunk.itemCount} Pieces · +{trunk.threadRange[0]}-{trunk.threadRange[1]}🧵
                      </span>
                    </div>
                    <div className="p-4">
                      <h3 className="font-display text-lg font-bold text-[var(--text-ink)]">
                        {trunk.shortName}
                      </h3>
                      <p className="mt-0.5 text-xs font-semibold text-[var(--accent)]">
                        Guaranteed {RARITY_META[trunk.guaranteedMinRarity].label}+
                      </p>
                      {showDetailText && (
                        <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                          {trunk.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="px-4 pb-4">
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => handleBuyTrunk(trunk)}
                      className="btn-boutique-primary w-full py-2.5 text-xs"
                    >
                      <Coins className="h-3.5 w-3.5" />
                      <span>Unpack · {trunk.cost}c</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {lastTrunkHaul && (
            <div className="cartoon-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
                  Unpacked {lastTrunkHaul.trunkName} · +{lastTrunkHaul.threadBonus} 🧵 Thread
                </h3>
                <button
                  type="button"
                  onClick={() => setLastTrunkHaul(null)}
                  className="text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-ink)]"
                >
                  Dismiss
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {lastTrunkHaul.items.map((entry, idx) => (
                  <div
                    key={`${entry.item.catalogId}_${idx}`}
                    className="flex flex-col items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-2.5 text-center"
                  >
                    <div className="boutique-pedestal flex h-20 w-full items-center justify-center rounded-lg">
                      <ItemIllustration item={entry.item} size={68} priority />
                    </div>
                    <span
                      className="mt-1.5 text-[10px] font-bold uppercase"
                      style={{ color: RARITY_META[entry.item.rarity].color }}
                    >
                      {RARITY_META[entry.item.rarity].label}
                    </span>
                    {showItemNames && (
                      <p className="w-full truncate text-[11px] font-bold text-[var(--text-ink)]">
                        {entry.item.name}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
