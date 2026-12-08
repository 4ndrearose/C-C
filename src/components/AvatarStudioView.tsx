import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Footprints,
  Gem,
  Glasses,
  Heart,
  Info,
  Layers,
  LayoutGrid,
  List,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  Shirt,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  COLLECTION_SETS,
  getAllEquippedIdSet,
  getCatalogItem,
  getEquippedIdsForSlot,
  isMultiEquipCategory,
  RARITY_META,
} from '../game/itemEngine';
import { DEFAULT_LAYER_ORDER } from '../game/fashionSystems';
import {
  AvatarLook,
  CollectionId,
  EquippedSlots,
  ItemCategory,
  OwnedItem,
  Rarity,
} from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { preGenerateSprites, resetAllSprites } from '../services/spriteGenerator';
import { ItemIllustration } from './ItemIllustration';
import { FoilCard } from './FoilCard';
import {
  CelArtWell,
  CelLedgerRow,
  CelLedgerShell,
  CelStatPill,
  resolveCelMaterial,
  resolveCelSurface,
} from './CelBox';
import { ScrapbookView } from './ScrapbookView';
import { WigSalonPanel } from './WigSalonPanel';
import { useShowItemNames } from '../context/DisplayPrefsContext';
import { GameIcon } from './GameIcon';
import { GridSizeToggle, useGridDensity } from './GridSizeToggle';
import type { AvatarCameraFocus } from './Avatar3DStage';

export type WardrobeSlotFilter = ItemCategory | 'all';

type ClosetSortOption =
  | 'wearing'
  | 'rarity_desc'
  | 'rarity_asc'
  | 'newest'
  | 'style_desc'
  | 'name_asc'
  | 'category'
  | 'count_desc';

type ClosetStatusFilter = 'all' | 'wearing' | 'unworn' | 'duplicates';

const RARITY_FILTER_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'mythic'];

const SORT_OPTIONS: { id: ClosetSortOption; label: string }[] = [
  { id: 'wearing', label: 'Wearing' },
  { id: 'rarity_desc', label: 'Rarity ↓' },
  { id: 'rarity_asc', label: 'Rarity ↑' },
  { id: 'newest', label: 'Newest' },
  { id: 'style_desc', label: 'Style' },
  { id: 'name_asc', label: 'A–Z' },
  { id: 'category', label: 'Type' },
  { id: 'count_desc', label: 'Most' },
];

const renderSlotGlyph = (slot: ItemCategory) => {
  switch (slot) {
    case 'top':
      return <Shirt className="h-3.5 w-3.5 shrink-0" />;
    case 'bottom':
      return <Layers className="h-3.5 w-3.5 shrink-0" />;
    case 'fullBody':
      return <GameIcon name="dress" size={14} />;
    case 'shoes':
      return <Footprints className="h-3.5 w-3.5 shrink-0" />;
    case 'hat':
      return <Crown className="h-3.5 w-3.5 shrink-0" />;
    case 'bag':
      return <ShoppingBag className="h-3.5 w-3.5 shrink-0" />;
    case 'eyewear':
      return <Glasses className="h-3.5 w-3.5 shrink-0" />;
    case 'jewelry':
      return <Gem className="h-3.5 w-3.5 shrink-0" />;
    case 'plushie':
      return <Heart className="h-3.5 w-3.5 shrink-0" />;
    case 'aura':
      return <Sparkles className="h-3.5 w-3.5 shrink-0" />;
    case 'trinket':
      return <Package className="h-3.5 w-3.5 shrink-0" />;
    default:
      return <Sparkles className="h-3.5 w-3.5 shrink-0" />;
  }
};

export type WardrobeSubTab = 'wardrobe' | 'wigs' | 'collection';

interface AvatarStudioViewProps {
  inventory: OwnedItem[];
  discoveredIds: string[];
  equipped: EquippedSlots;
  layerOrder: ItemCategory[];
  isCustomLayerOrder?: boolean;
  wishlistCatalogIds: string[];
  claimedCodexSetIds: string[];
  activeCodexAuraId: string | null;
  claimedMuseumWingMonths: number[];
  curatorFrameUnlocked: boolean;
  ownedWigIds: string[];
  equippedWigId: string;
  avatarLook: AvatarLook;
  ownedSalonItemIds: string[];
  claimedSalonMilestoneIds: string[];
  catalogVersion?: number;
  selectedSlot: WardrobeSlotFilter;
  activeSubTab: WardrobeSubTab;
  onChangeSubTab: (tab: WardrobeSubTab) => void;
  onSelectSlot: (slot: WardrobeSlotFilter) => void;
  onEquipItem: (category: ItemCategory, instanceId: string | null) => void;
  onQuickWearItem: (instanceId: string) => void;
  curioCabinetSlots?: (string | null)[];
  onOpenCabinet?: (focusInstanceId?: string) => void;
  onNavigateToMissions?: () => void;
  openLayersSignal?: number;
  onReorderLayer: (slot: ItemCategory, direction: 'up' | 'down') => void;
  onResetLayerOrder?: () => void;
  onEquipWig: (wigId: string) => void;
  onChangeLook: (next: AvatarLook) => void;
  onClaimSalonMilestone: (milestoneId: string) => void;
  onInspectItem: (item: OwnedItem) => void;
  onToggleWishlist: (catalogId: string) => void;
  onClaimCodexSet: (setId: string) => void;
  onEquipCodexAura: (setId: string | null) => void;
  onClaimMuseumWingReward: (month: number) => void;
  onChangeCameraFocus?: (focus: AvatarCameraFocus) => void;
  onOpenCollectionPage?: (collectionId: CollectionId | 'all' | null) => void;
}

export const AvatarStudioView: React.FC<AvatarStudioViewProps> = ({
  inventory,
  discoveredIds,
  equipped,
  layerOrder = DEFAULT_LAYER_ORDER,
  isCustomLayerOrder = false,
  wishlistCatalogIds,
  claimedCodexSetIds,
  activeCodexAuraId,
  claimedMuseumWingMonths,
  curatorFrameUnlocked,
  ownedWigIds,
  equippedWigId,
  avatarLook,
  ownedSalonItemIds,
  claimedSalonMilestoneIds,
  catalogVersion = 0,
  selectedSlot,
  activeSubTab,
  onChangeSubTab,
  onSelectSlot,
  onEquipItem,
  onQuickWearItem,
  onOpenCabinet,
  onNavigateToMissions,
  openLayersSignal = 0,
  onReorderLayer,
  onResetLayerOrder,
  onEquipWig,
  onChangeLook,
  onClaimSalonMilestone,
  onInspectItem,
  onToggleWishlist,
  onClaimCodexSet,
  onEquipCodexAura,
  onClaimMuseumWingReward,
  onChangeCameraFocus,
  onOpenCollectionPage,
}) => {
  const { showItemNames } = useShowItemNames();

  const byId = useMemo(() => {
    const map: Record<string, OwnedItem> = {};
    for (const it of inventory) map[it.instanceId] = it;
    return map;
  }, [inventory]);

  const [isGeneratingEquipped, setIsGeneratingEquipped] = useState(false);
  const [isResettingAllArt, setIsResettingAllArt] = useState(false);
  const [showLayerPanel, setShowLayerPanel] = useState(false);
  const [showFilterShelf, setShowFilterShelf] = useState(false);
  const [gridDensity, setGridDensity] = useGridDensity('cc_closet_density', 'md');
  const [controlsCollapsed, setControlsCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('cc_wardrobe_controls_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const toggleControlsCollapsed = () => {
    soundEngine.playClick();
    setControlsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('cc_wardrobe_controls_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

  useEffect(() => {
    if (openLayersSignal > 0) {
      setControlsCollapsed(false);
      setShowLayerPanel(true);
    }
  }, [openLayersSignal]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<ClosetSortOption>('wearing');
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'all'>('all');
  const [collectionFilter, setCollectionFilter] = useState<CollectionId | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<ClosetStatusFilter>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'ledger'>('cards');

  const equippedIdSet = useMemo(() => getAllEquippedIdSet(equipped), [equipped]);

  const handleGenerateAllEquipped = async () => {
    if (isGeneratingEquipped) return;
    const entries: { item: ReturnType<typeof getCatalogItem>; owned: OwnedItem }[] = [];
    equippedIdSet.forEach((instId) => {
      const owned = byId[instId];
      if (owned) {
        entries.push({ item: getCatalogItem(owned.catalogId), owned });
      }
    });
    if (entries.length === 0) return;
    setIsGeneratingEquipped(true);
    try {
      await preGenerateSprites(entries);
    } finally {
      setIsGeneratingEquipped(false);
    }
  };

  const handleResetAllArt = async () => {
    if (isResettingAllArt) return;
    setIsResettingAllArt(true);
    try {
      await resetAllSprites();
    } finally {
      setIsResettingAllArt(false);
    }
  };

  const activeIdsForSelected = useMemo(
    () => (selectedSlot === 'all' ? Array.from(equippedIdSet) : getEquippedIdsForSlot(equipped, selectedSlot)),
    [equipped, selectedSlot, equippedIdSet]
  );

  // Unique item counts per category for clean badges on category chips
  const uniqueCountsByCategory = useMemo(() => {
    const sets: Record<ItemCategory, Set<string>> = {
      hat: new Set(),
      eyewear: new Set(),
      top: new Set(),
      bottom: new Set(),
      fullBody: new Set(),
      shoes: new Set(),
      bag: new Set(),
      jewelry: new Set(),
      plushie: new Set(),
      aura: new Set(),
      hair: new Set(),
      beauty: new Set(),
      trinket: new Set(),
    };
    const allSet = new Set<string>();
    for (const it of inventory) {
      const cat = getCatalogItem(it.catalogId);
      sets[cat.category].add(it.catalogId);
      allSet.add(it.catalogId);
    }
    const counts: Record<ItemCategory | 'all', number> = {
      all: allSet.size,
      hat: sets.hat.size,
      eyewear: sets.eyewear.size,
      top: sets.top.size,
      bottom: sets.bottom.size,
      fullBody: sets.fullBody.size,
      shoes: sets.shoes.size,
      bag: sets.bag.size,
      jewelry: sets.jewelry.size,
      plushie: sets.plushie.size,
      aura: sets.aura.size,
      hair: sets.hair.size,
      beauty: sets.beauty.size,
      trinket: sets.trinket.size,
    };
    return counts;
  }, [inventory]);

  const activeFilterCount =
    (rarityFilter !== 'all' ? 1 : 0) +
    (collectionFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (searchQuery.trim().length > 0 ? 1 : 0);

  const handleResetAllFilters = () => {
    soundEngine.playClick();
    setSearchQuery('');
    setRarityFilter('all');
    setCollectionFilter('all');
    setStatusFilter('all');
    onSelectSlot('all');
  };

  const groupedSlotItems = useMemo(() => {
    const matching =
      selectedSlot === 'all'
        ? inventory
        : inventory.filter((it) => getCatalogItem(it.catalogId).category === selectedSlot);

    const groups = new Map<string, OwnedItem[]>();
    for (const it of matching) {
      const arr = groups.get(it.catalogId) ?? [];
      arr.push(it);
      groups.set(it.catalogId, arr);
    }

    const q = searchQuery.trim().toLowerCase();
    const result: {
      primary: OwnedItem;
      count: number;
      isWearing: boolean;
      latestAcquiredAt: number;
    }[] = [];

    groups.forEach((copies) => {
      const wornCopy = copies.find((c) => equippedIdSet.has(c.instanceId));
      const primary = wornCopy ?? copies[0];
      const cat = getCatalogItem(primary.catalogId);
      let isWearing = Boolean(wornCopy);
      if (!isWearing && cat.salonRef) {
        if (cat.salonRef.kind === 'wig' && cat.salonRef.wigId) {
          isWearing = equippedWigId === cat.salonRef.wigId;
        } else if (cat.salonRef.kind === 'beauty' && cat.salonRef.lookField) {
          isWearing =
            String(avatarLook[cat.salonRef.lookField] ?? '').toLowerCase() ===
            String(cat.salonRef.beautyValue ?? '').toLowerCase();
        }
      }
      const latestAcquiredAt = copies.reduce((max, c) => Math.max(max, c.acquiredAt || 0), 0);

      // Apply filters
      if (rarityFilter !== 'all' && cat.rarity !== rarityFilter) return;
      if (collectionFilter !== 'all' && cat.collectionId !== collectionFilter) return;
      if (statusFilter === 'wearing' && !isWearing) return;
      if (statusFilter === 'unworn' && isWearing) return;
      if (statusFilter === 'duplicates' && copies.length < 2) return;
      if (q) {
        const colName =
          COLLECTION_SETS.find((c) => c.id === cat.collectionId)?.name.toLowerCase() ?? '';
        const slotName = CATEGORY_LABELS[cat.category].toLowerCase();
        const hay = `${cat.name.toLowerCase()} ${cat.rarity} ${colName} ${slotName}`;
        if (!hay.includes(q)) return;
      }

      result.push({
        primary,
        count: copies.length,
        isWearing,
        latestAcquiredAt,
      });
    });

    const catOrderIndex = (c: ItemCategory) => CATEGORIES.indexOf(c);

    return result.sort((a, b) => {
      const catA = getCatalogItem(a.primary.catalogId);
      const catB = getCatalogItem(b.primary.catalogId);
      const styleA = catA.stats.stylePower;
      const styleB = catB.stats.stylePower;

      switch (sortBy) {
        case 'wearing':
          if (a.isWearing !== b.isWearing) return a.isWearing ? -1 : 1;
          if (catB.rarityIndex !== catA.rarityIndex) return catB.rarityIndex - catA.rarityIndex;
          return catA.name.localeCompare(catB.name);
        case 'rarity_desc':
          if (catB.rarityIndex !== catA.rarityIndex) return catB.rarityIndex - catA.rarityIndex;
          return styleB - styleA;
        case 'rarity_asc':
          if (catA.rarityIndex !== catB.rarityIndex) return catA.rarityIndex - catB.rarityIndex;
          return catA.name.localeCompare(catB.name);
        case 'newest':
          if (b.latestAcquiredAt !== a.latestAcquiredAt) return b.latestAcquiredAt - a.latestAcquiredAt;
          return catB.rarityIndex - catA.rarityIndex;
        case 'style_desc':
          if (styleB !== styleA) return styleB - styleA;
          return catB.rarityIndex - catA.rarityIndex;
        case 'name_asc':
          return catA.name.localeCompare(catB.name);
        case 'category': {
          const diff = catOrderIndex(catA.category) - catOrderIndex(catB.category);
          if (diff !== 0) return diff;
          if (a.isWearing !== b.isWearing) return a.isWearing ? -1 : 1;
          return catB.rarityIndex - catA.rarityIndex;
        }
        case 'count_desc':
          if (b.count !== a.count) return b.count - a.count;
          return catB.rarityIndex - catA.rarityIndex;
        default:
          return 0;
      }
    });
  }, [
    inventory,
    selectedSlot,
    equippedIdSet,
    searchQuery,
    rarityFilter,
    collectionFilter,
    statusFilter,
    sortBy,
    equippedWigId,
    avatarLook,
  ]);

  return (
    <div className="space-y-2.5">
      {/* Collapsible Header Bar: Folds away Tabs + Categories + Search/Sort/Filter/Layers */}
      {controlsCollapsed ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]/90 px-2.5 py-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <GameIcon
              name={
                activeSubTab === 'wardrobe'
                  ? 'dress'
                  : activeSubTab === 'wigs'
                    ? 'salon'
                    : 'sparkle'
              }
              size={18}
            />
            <span className="whitespace-nowrap text-[11px] font-bold text-[var(--text-ink)]">
              {activeSubTab === 'wardrobe'
                ? selectedSlot === 'all'
                  ? `Clothes (${uniqueCountsByCategory.all})`
                  : `${CATEGORY_LABELS[selectedSlot]} (${uniqueCountsByCategory[selectedSlot]})`
                : activeSubTab === 'wigs'
                  ? 'Salon'
                  : `Sets (${discoveredIds.length})`}
            </span>
            {activeFilterCount > 0 && activeSubTab === 'wardrobe' && (
              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent)] px-1 font-mono-num text-[9px] font-black text-[var(--accent-contrast)]">
                {activeFilterCount}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={toggleControlsCollapsed}
            aria-label="Show wardrobe controls"
            title="Show controls"
            data-info-title="Show Closet Controls"
            data-info-body="Expand category tabs, search bar, filters, and smart layer order controls."
            className="flex h-7 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] px-2 text-[11px] font-bold text-[var(--text-ink)] transition-colors hover:border-[var(--accent)] cursor-pointer"
          >
            <SlidersHorizontal className="h-3 w-3 text-[var(--accent)]" />
            <span>Controls</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-4 border-b border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onChangeSubTab('wardrobe');
            }}
            className={`flex items-center gap-1.5 pb-2 text-xs font-bold transition-colors whitespace-nowrap -mb-px cursor-pointer ${
              activeSubTab === 'wardrobe'
                ? 'border-b-2 border-[var(--accent)] text-[var(--text-ink)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <GameIcon name="dress" size={17} />
            <span>Clothes</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onChangeSubTab('wigs');
            }}
            title="Hair & Makeup Salon"
            className={`flex items-center gap-1.5 pb-2 text-xs font-bold transition-colors whitespace-nowrap -mb-px cursor-pointer ${
              activeSubTab === 'wigs'
                ? 'border-b-2 border-[var(--accent)] text-[var(--text-ink)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <GameIcon name="salon" size={17} />
            <span>Salon</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onChangeSubTab('collection');
            }}
            className={`flex items-center gap-1.5 pb-2 text-xs font-bold transition-colors whitespace-nowrap -mb-px cursor-pointer ${
              activeSubTab === 'collection'
                ? 'border-b-2 border-[var(--accent)] text-[var(--text-ink)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <GameIcon name="sparkle" size={17} />
            <span>Sets</span>
            <span className="font-mono-num text-[10px] opacity-70">{discoveredIds.length}</span>
          </button>

          <button
            type="button"
            onClick={toggleControlsCollapsed}
            aria-label="Hide wardrobe controls"
            title="Hide controls"
            data-info-title="Hide Closet Controls"
            data-info-body="Fold away category tabs and search filters to see more clothes at once."
            className="ml-auto mb-1.5 flex h-7 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 text-[10px] font-bold text-[var(--text-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-ink)] cursor-pointer"
          >
            <span>Hide</span>
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {activeSubTab === 'collection' ? (
        <ScrapbookView
          inventory={inventory}
          discoveredIds={discoveredIds}
          roomSlotIds={equippedIdSet}
          catalogVersion={catalogVersion}
          wishlistCatalogIds={wishlistCatalogIds}
          claimedCodexSetIds={claimedCodexSetIds}
          activeCodexAuraId={activeCodexAuraId}
          claimedMuseumWingMonths={claimedMuseumWingMonths}
          curatorFrameUnlocked={curatorFrameUnlocked}
          onInspectItem={onInspectItem}
          onQuickWearItem={onQuickWearItem}
          onToggleWishlist={onToggleWishlist}
          onClaimCodexSet={onClaimCodexSet}
          onEquipCodexAura={onEquipCodexAura}
          onClaimMuseumWingReward={onClaimMuseumWingReward}
          onOpenCollectionPage={onOpenCollectionPage}
          onNavigateToMissions={onNavigateToMissions}
        />
      ) : activeSubTab === 'wigs' ? (
        <WigSalonPanel
          avatarLook={avatarLook}
          ownedWigIds={ownedWigIds}
          equippedWigId={equippedWigId}
          ownedSalonItemIds={ownedSalonItemIds}
          claimedSalonMilestoneIds={claimedSalonMilestoneIds}
          controlsCollapsed={controlsCollapsed}
          onEquipWig={onEquipWig}
          onChangeLook={onChangeLook}
          onClaimSalonMilestone={onClaimSalonMilestone}
          onChangeCameraFocus={onChangeCameraFocus}
          onNavigateToMissions={onNavigateToMissions}
        />
      ) : (
        <div className="space-y-2.5">
          {!controlsCollapsed && (
            <>
          {/* Zero-Scroll Wrapping Category Grid (All slots immediately tappable with ZERO horizontal scroll!) */}
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onSelectSlot('all');
              }}
              className={`play-chip relative flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2 text-left ${
                selectedSlot === 'all'
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-ink)] hover:border-[var(--accent)]/60'
              }`}
            >
              <LayoutGrid className="h-3 w-3 shrink-0" />
              <span className="text-[10.5px] font-bold whitespace-nowrap">All</span>
              <span className="font-mono-num text-[9.5px] font-bold opacity-80">
                {uniqueCountsByCategory.all}
              </span>
            </button>

            {CATEGORIES.map((slot) => {
              const wornIds = getEquippedIdsForSlot(equipped, slot);
              const primaryInstId = wornIds.length > 0 ? wornIds[wornIds.length - 1] : null;
              const owned = primaryInstId ? byId[primaryInstId] : null;
              const cat = owned ? getCatalogItem(owned.catalogId) : null;
              const active = selectedSlot === slot;
              const slotCount = uniqueCountsByCategory[slot];
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSelectSlot(slot);
                  }}
                  title={CATEGORY_LABELS[slot]}
                  className={`play-chip relative flex h-7 shrink-0 items-center gap-1 rounded-lg border px-1.5 text-left ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-ink)] hover:border-[var(--accent)]/60'
                  }`}
                >
                  {cat ? (
                    <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[var(--bg-soft)]">
                      <ItemIllustration item={cat} size={15} owned={owned ?? undefined} />
                    </div>
                  ) : (
                    renderSlotGlyph(slot)
                  )}
                  <span className="text-[10.5px] font-bold whitespace-nowrap">
                    {CATEGORY_LABELS[slot]}
                  </span>
                  {slotCount > 0 && wornIds.length <= 1 && (
                    <span className="font-mono-num text-[9.5px] font-semibold opacity-70">
                      {slotCount}
                    </span>
                  )}
                  {wornIds.length > 1 && (
                    <span className="font-mono-num text-[9px] font-black opacity-85">
                      ×{wornIds.length}
                    </span>
                  )}
                  {wornIds.length > 0 && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        soundEngine.playClick();
                        onEquipItem(slot, null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.stopPropagation();
                          onEquipItem(slot, null);
                        }
                      }}
                      title="Remove"
                      aria-label={`Remove ${CATEGORY_LABELS[slot]}`}
                      className={`flex h-3.5 w-3.5 items-center justify-center rounded-full transition-colors ${
                        active
                          ? 'bg-black/15 hover:bg-black/30'
                          : 'bg-[var(--bg-soft)] text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-[var(--danger)]'
                      }`}
                    >
                      <X className="h-2.5 w-2.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Search, Sort & Filter Bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Search Input */}
            <div className="relative min-w-[130px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                aria-label="Search wardrobe"
                className="h-8 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] pl-8 pr-7 text-[11px] font-semibold text-[var(--text-ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-ink)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Sort Selector */}
            <label className="relative flex h-8 shrink-0 items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 text-[11px] font-bold text-[var(--text-ink)] focus-within:border-[var(--accent)]">
              <ArrowUpDown className="mr-1 h-3 w-3 shrink-0 text-[var(--accent)]" />
              <select
                value={sortBy}
                onChange={(e) => {
                  soundEngine.playClick();
                  setSortBy(e.target.value as ClosetSortOption);
                }}
                aria-label="Sort"
                className="cursor-pointer bg-transparent pr-0.5 text-[11px] font-bold text-[var(--text-ink)] focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option
                    key={opt.id}
                    value={opt.id}
                    className="bg-[var(--bg-card)] text-[var(--text-ink)]"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Icon-Forward Filter Toggle */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowFilterShelf((v) => !v);
              }}
              aria-expanded={showFilterShelf}
              aria-label="Filter items"
              title="Filter"
              className={`play-chip flex h-8 shrink-0 items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-bold ${
                showFilterShelf || activeFilterCount > 0
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-ink)] hover:border-[var(--accent)]/60'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {activeFilterCount > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-black/20 px-1 font-mono-num text-[10px] font-black">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Icon-Forward Layers Button */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowLayerPanel((v) => !v);
              }}
              title="Layer order"
              aria-label="Layer order"
              className={`play-chip flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                showLayerPanel
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-ink)] hover:border-[var(--accent)]/60'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
            </button>

            {/* Cards / Closet Ledger View Toggle (Matches Sample Image 3) */}
            <div className="inline-flex h-8 shrink-0 overflow-hidden rounded-xl border-2 border-[var(--cel-ink)] bg-[var(--cel-paper)]">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setViewMode('cards');
                }}
                title="Collector Cards View"
                aria-label="Collector Cards View"
                className={`flex items-center gap-1 px-2 text-[10px] font-black transition-colors cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-[var(--cel-ink)] text-[#FAF4E6]'
                    : 'text-[var(--text-ink)] hover:bg-black/5'
                }`}
              >
                <LayoutGrid className="h-3 w-3" />
                <span className="hidden sm:inline">Cards</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setViewMode('ledger');
                }}
                title="Closet & Stats Ledger View"
                aria-label="Closet & Stats Ledger View"
                className={`flex items-center gap-1 border-l-2 border-[var(--cel-ink)] px-2 text-[10px] font-black transition-colors cursor-pointer ${
                  viewMode === 'ledger'
                    ? 'bg-[var(--cel-ink)] text-[#FAF4E6]'
                    : 'text-[var(--text-ink)] hover:bg-black/5'
                }`}
              >
                <List className="h-3 w-3" />
                <span className="hidden sm:inline">Ledger</span>
              </button>
            </div>

            {/* Grid Size / Density Toggle */}
            {viewMode === 'cards' && (
              <GridSizeToggle value={gridDensity} onChange={setGridDensity} />
            )}
          </div>
            </>
          )}

          {/* Expandable Filter Shelf (Status + Rarity + Collection) */}
          {!controlsCollapsed && showFilterShelf && (
            <div className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2.5">
              {/* Status Quick Filters */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Show
                </span>
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'wearing', label: 'Wearing' },
                    { id: 'unworn', label: 'Unworn' },
                    { id: 'duplicates', label: 'Duplicates ×2+' },
                  ] as { id: ClosetStatusFilter; label: string }[]
                ).map((st) => {
                  const active = statusFilter === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setStatusFilter(st.id);
                      }}
                      className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-ink)] hover:border-[var(--accent)]/60'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>

              {/* Rarity Filter */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Rarity
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setRarityFilter('all');
                  }}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors ${
                    rarityFilter === 'all'
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-ink)] hover:border-[var(--accent)]/60'
                  }`}
                >
                  Any
                </button>
                {RARITY_FILTER_ORDER.map((r) => {
                  const meta = RARITY_META[r];
                  const active = rarityFilter === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setRarityFilter(r);
                      }}
                      className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-ink)] hover:border-[var(--accent)]/60'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: active ? 'currentColor' : meta.color }}
                      />
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Collection Filter + Reset */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <label className="flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-muted)]">
                  <span className="uppercase tracking-wider">Set</span>
                  <select
                    value={collectionFilter}
                    onChange={(e) => {
                      soundEngine.playClick();
                      setCollectionFilter(e.target.value as CollectionId | 'all');
                    }}
                    aria-label="Filter by collection"
                    className="h-7 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] px-2 text-[11px] font-bold text-[var(--text-ink)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option value="all" className="bg-[var(--bg-card)] text-[var(--text-ink)]">
                      All Collections
                    </option>
                    {COLLECTION_SETS.map((col) => (
                      <option
                        key={col.id}
                        value={col.id}
                        className="bg-[var(--bg-card)] text-[var(--text-ink)]"
                      >
                        {col.name}
                      </option>
                    ))}
                  </select>
                </label>

                {(activeFilterCount > 0 || selectedSlot !== 'all') && (
                  <button
                    type="button"
                    onClick={handleResetAllFilters}
                    className="text-[11px] font-bold text-[var(--accent)] hover:underline"
                  >
                    Reset all filters
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Active Summary Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-display text-xs font-extrabold text-[var(--text-ink)]">
                {selectedSlot === 'all' ? 'All Clothes' : CATEGORY_LABELS[selectedSlot]}
              </span>
              <span className="font-mono-num text-[11px] font-semibold text-[var(--text-muted)]">
                {groupedSlotItems.length}
                {selectedSlot !== 'all' &&
                isMultiEquipCategory(selectedSlot) &&
                activeIdsForSelected.length > 0
                  ? ` · ${activeIdsForSelected.length}/4 worn`
                  : selectedSlot === 'all' && equippedIdSet.size > 0
                    ? ` · ${equippedIdSet.size} worn`
                    : ''}
              </span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="text-[10px] font-bold text-[var(--accent)] hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>

            {selectedSlot !== 'all' &&
              isMultiEquipCategory(selectedSlot) &&
              activeIdsForSelected.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onEquipItem(selectedSlot, null);
                  }}
                  className="rounded-lg bg-[var(--bg-soft)] px-2 py-1 text-[10px] font-bold text-[var(--text-muted)] hover:text-[#DC2626]"
                >
                  Clear slot
                </button>
              )}
          </div>

          {/* Optional Layer Reordering & Art Panel (Smart Auto-Layered by default!) */}
          {showLayerPanel && (
            <div className="cartoon-card-sm space-y-2.5 p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-ink)]">
                    Layer Order (Top = In Front)
                  </p>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                      isCustomLayerOrder
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'bg-[var(--success-soft)] text-[var(--success)]'
                    }`}
                  >
                    {isCustomLayerOrder ? 'Custom' : 'Smart Auto'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {isCustomLayerOrder && onResetLayerOrder && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        onResetLayerOrder();
                      }}
                      className="play-chip flex items-center gap-1 rounded-lg bg-[var(--bg-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-ink)]"
                    >
                      <RotateCcw className="h-3 w-3 text-[var(--accent)]" />
                      <span>Smart Auto</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setShowLayerPanel(false);
                    }}
                    aria-label="Close layers panel"
                    className="play-icon-btn rounded-md p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-ink)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                {[...layerOrder].reverse().map((slot, revIdx) => {
                  const realIdx = layerOrder.length - 1 - revIdx;
                  const isActive = getEquippedIdsForSlot(equipped, slot).length > 0;
                  return (
                    <div
                      key={slot}
                      className={`flex items-center justify-between rounded-lg border px-2 py-1 text-[11px] font-bold ${
                        isActive
                          ? 'border-[var(--accent)]/45 bg-[var(--bg-card)] text-[var(--text-ink)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)]'
                      }`}
                    >
                      <span className="leading-tight">
                        {revIdx + 1}. {CATEGORY_LABELS[slot]}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={realIdx === layerOrder.length - 1}
                          onClick={() => {
                            soundEngine.playClick();
                            onReorderLayer(slot, 'up');
                          }}
                          aria-label="Move layer up"
                          className="rounded p-0.5 hover:bg-[var(--bg-soft)] disabled:opacity-30"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={realIdx === 0}
                          onClick={() => {
                            soundEngine.playClick();
                            onReorderLayer(slot, 'down');
                          }}
                          aria-label="Move layer down"
                          className="rounded p-0.5 hover:bg-[var(--bg-soft)] disabled:opacity-30"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Compact Art Refresh Utilities */}
              <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-[var(--border-hairline)] pt-2">
                <button
                  type="button"
                  disabled={isGeneratingEquipped || isResettingAllArt || equippedIdSet.size === 0}
                  onClick={() => {
                    soundEngine.playClick();
                    void handleGenerateAllEquipped();
                  }}
                  title="Generate 4-angle paper-doll artwork for worn items"
                  className="flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] px-2 py-1 text-[10px] font-bold text-[var(--text-ink)] hover:border-[var(--accent)] disabled:opacity-45 whitespace-nowrap"
                >
                  {isGeneratingEquipped ? (
                    <RefreshCw className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  <span>{isGeneratingEquipped ? 'Painting…' : 'Paint Worn Art'}</span>
                </button>
                <button
                  type="button"
                  disabled={isResettingAllArt}
                  onClick={() => {
                    soundEngine.playClick();
                    void handleResetAllArt();
                  }}
                  title="Reset saved artwork"
                  className="flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] px-2 py-1 text-[10px] font-bold text-[var(--text-muted)] hover:text-[var(--text-ink)] disabled:opacity-45 whitespace-nowrap"
                >
                  {isResettingAllArt ? (
                    <RefreshCw className="h-3 w-3 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3 w-3" />
                  )}
                  <span>{isResettingAllArt ? 'Resetting…' : 'Reset Art'}</span>
                </button>
              </div>
            </div>
          )}


          {/* Direct-on-Canvas Visual Closet Grid (Zero Redundancy) */}
          {groupedSlotItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-soft)] px-4 py-8 text-center">
              <p className="font-display text-xs font-bold text-[var(--text-ink)]">
                {activeFilterCount > 0
                  ? 'No matching clothes'
                  : selectedSlot === 'all'
                    ? 'Closet is empty'
                    : `No ${CATEGORY_LABELS[selectedSlot]} yet`}
              </p>
              {activeFilterCount > 0 || selectedSlot !== 'all' ? (
                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="play-chip mt-3 inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-[11px] font-extrabold text-[var(--accent-contrast)]"
                >
                  Show All Clothes
                </button>
              ) : onNavigateToMissions ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    onNavigateToMissions();
                  }}
                  className="play-chip mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-extrabold text-[var(--accent-contrast)] shadow-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Open Missions &amp; Briefs</span>
                </button>
              ) : null}
            </div>
          ) : viewMode === 'ledger' ? (
            /* PERFORATED CLOSET & STATS LEDGER (Exact Sample Image 3 Binder View) */
            <CelLedgerShell
              title="Closet & Stats Ledger"
              rightMeta={`${groupedSlotItems.length} pieces · ${equippedIdSet.size} worn`}
            >
              <div className="space-y-2.5">
                {groupedSlotItems.map(({ primary, count, isWearing }) => {
                  const cat = getCatalogItem(primary.catalogId);
                  const rarity = RARITY_META[cat.rarity];
                  const surface = resolveCelSurface(
                    cat.rarity,
                    resolveCelMaterial(cat.rarity, true, cat.shader, primary.cardVariant),
                    cat.themeColors
                  );
                  return (
                    <CelLedgerRow
                      key={primary.catalogId}
                      spineColor={isWearing ? '#E8AF2A' : surface.spineColor}
                      interactive
                      onClick={() => {
                        soundEngine.playPop();
                        if (cat.isDisplayOnly || cat.category === 'trinket') {
                          if (onOpenCabinet) {
                            onOpenCabinet(primary.instanceId);
                          } else {
                            onInspectItem(primary);
                          }
                          return;
                        }
                        onEquipItem(cat.category, primary.instanceId);
                      }}
                      leftThumb={
                        <div
                          className="flex h-12 w-12 items-center justify-center rounded-lg border-2 border-[var(--cel-ink)]"
                          style={{ backgroundColor: surface.wellBg }}
                        >
                          <ItemIllustration item={cat} size={42} owned={primary} />
                        </div>
                      }
                      title={cat.name}
                      subtitle={
                        <span>
                          {rarity.label} · {CATEGORY_LABELS[cat.category]}
                          {count > 1 ? ` · ×${count} owned` : ''}
                        </span>
                      }
                      statsSlot={
                        <>
                          <span className="rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#E8DEC6] px-2.5 py-0.5 font-mono-num text-[10px] font-black text-[#2A1E24]">
                            +{cat.stats.stylePower} Style
                          </span>
                          {cat.stats.luckBonus > 0 && (
                            <span className="rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#B7E4ED] px-2.5 py-0.5 font-mono-num text-[10px] font-black text-[#1C3540]">
                              +{cat.stats.luckBonus}% Luck
                            </span>
                          )}
                        </>
                      }
                      statusSlot={
                        <div className="flex items-center gap-1.5">
                          {isWearing ? (
                            <span className="rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#F4C549] px-2.5 py-0.5 font-mono-num text-[10px] font-black uppercase text-[#2A1E24]">
                              Equipped
                            </span>
                          ) : (
                            <span className="rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[var(--cel-paper)] px-2.5 py-0.5 text-[10px] font-black uppercase text-[var(--text-ink)]">
                              Wear
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              soundEngine.playClick();
                              onInspectItem(primary);
                            }}
                            aria-label={`Details for ${cat.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border-[1.75px] border-[var(--cel-ink)] bg-[var(--cel-paper)] text-[var(--text-ink)] hover:bg-[var(--cel-paper-trim)] cursor-pointer"
                          >
                            <Info className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      }
                    />
                  );
                })}
              </div>
            </CelLedgerShell>
          ) : (
            <div
              data-tutorial-target="wardrobe-grid"
              className={
                gridDensity === 'lg'
                  ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'
                  : gridDensity === 'sm'
                    ? 'grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-6'
                    : 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4'
              }
            >
              {groupedSlotItems.map(({ primary, count, isWearing }, itemIdx) => {
                const cat = getCatalogItem(primary.catalogId);
                const rarity = RARITY_META[cat.rarity];
                const seriesName =
                  COLLECTION_SETS.find((c) => c.id === cat.collectionId)?.name ?? 'Studio Series';
                const fitLabel =
                  cat.styleFit === 'masc'
                    ? 'Masc'
                    : cat.styleFit === 'femme'
                      ? 'Femme'
                      : cat.styleFit === 'unisex'
                        ? 'Unisex'
                        : null;
                const itemMetaParts = [`+${cat.stats.stylePower} Style`];
                if (fitLabel) itemMetaParts.push(fitLabel);
                if (cat.stats.luckBonus > 0) itemMetaParts.push(`+${cat.stats.luckBonus}% Luck`);
                if (count > 1) itemMetaParts.push(`×${count} Owned`);
                if (isWearing) itemMetaParts.push('Wearing');

                const celMaterial = resolveCelMaterial(cat.rarity, true, cat.shader, primary.cardVariant);
                const celSurface = resolveCelSurface(cat.rarity, celMaterial, cat.themeColors);

                return (
                  <FoilCard
                    key={primary.catalogId}
                    rarity={cat.rarity}
                    owned
                    equipped={isWearing}
                    shader={cat.shader}
                    cardVariant={primary.cardVariant}
                    slabGrade={primary.slabGrade}
                    serialNumber={primary.serialNumber}
                    compactSlab
                    density={gridDensity}
                    accentTheme={cat.themeColors}
                    className={`flex flex-col justify-between ${gridDensity === 'sm' ? 'p-1.5' : 'p-2.5'}`}
                  >
                    {/* Tap Tile Directly to Wear / Take Off (Matches Sample Image 1 & 2 Collector Cards) */}
                    <button
                      type="button"
                      data-tutorial-target={itemIdx === 0 ? 'first-garment' : undefined}
                      data-info-title={cat.name}
                      data-info-badge={`${rarity.label} · ${CATEGORY_LABELS[cat.category]}`}
                      data-info-series={seriesName}
                      data-info-meta={itemMetaParts.join(' · ')}
                      data-info-body={cat.flavorNote}
                      title={
                        cat.isDisplayOnly || cat.category === 'trinket'
                          ? `Display ${cat.name} in Curio Cabinet`
                          : isWearing
                            ? `Take off ${cat.name}`
                            : `Wear ${cat.name}`
                      }
                      onClick={() => {
                        soundEngine.playPop();
                        if (cat.isDisplayOnly || cat.category === 'trinket') {
                          if (onOpenCabinet) {
                            onOpenCabinet(primary.instanceId);
                          } else {
                            onInspectItem(primary);
                          }
                          return;
                        }
                        onEquipItem(cat.category, primary.instanceId);
                      }}
                      className="flex w-full flex-col items-center text-center"
                    >
                      <CelArtWell
                        rarity={cat.rarity}
                        owned
                        shader={cat.shader}
                        cardVariant={primary.cardVariant}
                        accentTheme={cat.themeColors}
                        className={
                          gridDensity === 'lg'
                            ? 'h-28 sm:h-32'
                            : gridDensity === 'sm'
                              ? 'h-16 sm:h-18'
                              : 'h-22 sm:h-24'
                        }
                      >
                        {isWearing && (
                          <span
                            className="absolute left-1 top-1 z-20 flex h-5 w-5 items-center justify-center rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#15803D] text-white shadow-xs"
                            aria-label="Wearing"
                          >
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                        )}
                        {(cat.isDisplayOnly || cat.category === 'trinket') && (
                          <span className="absolute left-1 top-1 z-20 rounded-md border-[1.5px] border-[var(--cel-ink)] bg-[#2A1E24] px-1.5 py-0.5 text-[8px] font-black uppercase text-[#FCE08B]">
                            Curio
                          </span>
                        )}
                        {count > 1 && (
                          <span
                            aria-label={`${count} owned`}
                            title={`${count} owned`}
                            className="absolute right-1 top-1 z-20 flex items-center rounded-full border-[1.5px] border-[var(--cel-ink)] bg-[#FAF4E6] px-1.5 py-0.5 shadow-2xs"
                          >
                            <span className="font-mono-num text-[9px] font-black leading-none text-[#2A1E24]">
                              ×{count}
                            </span>
                          </span>
                        )}
                        <div className="cel-box-art-stage -mt-2 flex h-full w-full items-center justify-center">
                          <ItemIllustration
                            item={cat}
                            size={gridDensity === 'lg' ? 108 : gridDensity === 'sm' ? 56 : 86}
                            className="max-h-full max-w-full"
                            owned={primary}
                            showGenerateButton
                          />
                        </div>
                      </CelArtWell>

                      {showItemNames && (
                        <p
                          className={`font-display mt-2 w-full px-1 text-center font-black leading-tight ${
                            gridDensity === 'sm' ? 'text-[9.5px]' : 'text-[11.5px]'
                          }`}
                          style={{ color: celSurface.titleColor }}
                        >
                          {cat.name}
                        </p>
                      )}
                    </button>

                    {/* Centered Outlined +Style Pill + Compact Info Button (Matches Sample Image 1 & 2) */}
                    <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                      <CelStatPill
                        rarity={cat.rarity}
                        owned
                        shader={cat.shader}
                        cardVariant={primary.cardVariant}
                        accentTheme={cat.themeColors}
                        size={gridDensity === 'sm' ? 'xs' : 'sm'}
                        label={
                          gridDensity === 'sm'
                            ? `+${cat.stats.stylePower}`
                            : `+${cat.stats.stylePower} Style`
                        }
                      />

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          soundEngine.playClick();
                          onInspectItem(primary);
                        }}
                        title="Details"
                        aria-label={`Details for ${cat.name}`}
                        className={`play-icon-btn flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-[1.75px] border-[var(--cel-ink)] ${
                          celSurface.isDarkWell
                            ? 'bg-[#261B36] text-[#FBE39A] hover:bg-[#3A2A52]'
                            : 'bg-[#FAF4E6] text-[#2A1E24] hover:bg-[#EDE2CB]'
                        }`}
                      >
                        <Info className="h-3 w-3" />
                      </button>
                    </div>
                  </FoilCard>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
