import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDashed,
  Crown,
  Eye,
  Gift,
  Heart,
  Home,
  Info,
  Landmark,
  Layers,
  LayoutGrid,
  Lock,
  Package,
  Plus,
  Search,
  Sparkles,
  Star,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  CARD_VARIANT_META,
  CATEGORIES,
  CATEGORY_LABELS,
  COLLECTION_SETS,
  getAllCatalogItems,
  getCatalogItem,
  RARITY_META,
  RARITY_ORDER,
  SERIES_CATALOG,
} from '../game/itemEngine';
import { getAllSeriesProgress, SeriesProgress } from '../game/seriesCatalog';
import {
  HOBBY_UNLOCK_MISSIONS,
  isHobbySeries,
  isHobbySeriesUnlocked,
} from '../game/hobbySeriesKit';
import { COLLECTION_SERIES } from '../game/foilSeries';
import {
  getCollectionUnlockLevel,
  getSeriesCompletionInfo,
  isCollectionUnlocked,
  isStudioFeatureUnlocked,
  STUDIO_FEATURE_UNLOCKS,
} from '../game/missionsEngine';
import {
  getMiniatureCardVariant,
  getMiniatureSerial,
  getMiniSeriesCompletion,
  getMiniSeriesUnlockLevel,
  isMiniSeriesUnlocked,
  MINIATURE_CATALOG,
  MINIATURE_CATEGORY_META,
  MINIATURE_SERIES_ORDER,
} from '../game/miniaturesCatalog';
import { CODEX_FASHION_SETS } from '../game/fashionSystems';
import { formatSourceCategory } from '../game/packLoader';
import {
  CollectionId,
  ItemCategory,
  MiniatureCategory,
  OutfitPreset,
  OwnedItem,
  OwnedMiniature,
  Rarity,
  SourceItemDomain,
} from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { ItemIllustration } from './ItemIllustration';
import { FoilCard } from './FoilCard';
import {
  CelLedgerRow,
  CelLedgerShell,
  CelSeriesTray,
  CelStatPill,
  resolveCelMaterial,
  resolveCelSurface,
} from './CelBox';
import { VaultedMuseumWing } from './VaultedMuseumWing';
import { HighrisePaperDoll } from './HighrisePaperDoll';
import { MiniatureArtwork } from './MiniatureArtwork';
import { useShowItemNames } from '../context/DisplayPrefsContext';
import { GridSizeToggle, useGridDensity } from './GridSizeToggle';
import {
  FoilBoosterPackThumb,
  SeriesItemsTeaserStrip,
  SeriesPackShowcaseShelf,
} from './FoilSeriesPackVisual';

interface ScrapbookViewProps {
  inventory: OwnedItem[];
  discoveredIds: string[];
  roomSlotIds: Set<string>;
  studioLevel?: number;
  catalogVersion?: number;
  wishlistCatalogIds?: string[];
  claimedCodexSetIds?: string[];
  activeCodexAuraId?: string | null;
  claimedMuseumWingMonths?: number[];
  curatorFrameUnlocked?: boolean;
  initialCollectionId?: CollectionId | 'all' | null;
  onOpenCollectionPage?: (collectionId: CollectionId | 'all' | null) => void;
  onInspectItem: (item: OwnedItem) => void;
  onQuickWearItem: (instanceId: string) => void;
  onToggleWishlist?: (catalogId: string) => void;
  onClaimCodexSet?: (setId: string) => void;
  onEquipCodexAura?: (setId: string | null) => void;
  onClaimMuseumWingReward?: (month: number) => void;
  onNavigateToMissions?: () => void;
  claimedSeriesGrandPrizeIds?: string[];
  onClaimSeriesGrandPrize?: (colId: string) => void;
  claimedMiniSeriesGrandPrizeIds?: CollectionId[];
  onClaimMiniSeriesGrandPrize?: (seriesId: CollectionId) => void;
  onPreviewSeries?: (kind: 'clothing' | 'miniature', seriesId: string) => void;
  unlockedHobbySeriesIds?: string[];
  onOpenHobbyBlindBox?: (seriesId: string, useChaseRadar?: boolean) => void;
  arcadeTokens?: number;
  discoveredMiniatureIds?: string[];
  ownedMiniatures?: OwnedMiniature[];
  onInspectMiniature?: (mini: OwnedMiniature) => void;
  savedLooks?: OutfitPreset[];
  onSaveCurrentLook?: (name: string, styleTag?: string) => void;
  onApplySavedLook?: (look: OutfitPreset) => void;
  onDeleteSavedLook?: (lookId: string) => void;
  onToggleFavoriteLook?: (lookId: string) => void;
  onJumpToHunt?: () => void;
  onJumpToDollhouse?: () => void;
}

const PAGE_SIZE = 48;

const COLLECTION_BANNER: Record<CollectionId, string> = {
  everydayBasics: '/src/assets/images/col_banner_cozy_1796429024077.jpg',
  loungeIntimates: '/src/assets/images/col_banner_kawaii_1796429002710.jpg',
  fairycoreMushroom: '/src/assets/images/col_banner_fairycore_mushroom.jpg',
  cozyCafe: '/src/assets/images/col_banner_cozy_1796429024077.jpg',
  nostalgia90s: '/src/assets/images/col_banner_nostalgia_1796429004327.jpg',
  kawaiiStreet: '/src/assets/images/col_banner_kawaii_1796429002710.jpg',
  spaceAge: '/src/assets/images/col_banner_space_1796429025569.jpg',
  witchyThrift: '/src/assets/images/col_banner_witchy_twilight.jpg',
  grandCouture: '/src/assets/images/col_banner_grand_couture.jpg',
  thriftVault: '/src/assets/images/col_banner_grand_couture.jpg',
};

const COLLECTION_META_BY_ID: Record<
  CollectionId,
  { name: string; accentColor: string; description: string }
> = COLLECTION_SETS.reduce(
  (acc, col) => {
    acc[col.id] = {
      name: col.name,
      accentColor: col.accentColor,
      description: col.description,
    };
    return acc;
  },
  {} as Record<CollectionId, { name: string; accentColor: string; description: string }>
);

const getShortSeriesLabel = (seriesName: string, collectionName: string): string => {
  const escaped = collectionName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stripped = seriesName
    .replace(new RegExp(`^${escaped}\\s*[-—:·]?\\s*`, 'i'), '')
    .trim();
  return stripped || seriesName;
};

export const ScrapbookView: React.FC<ScrapbookViewProps> = ({
  inventory,
  discoveredIds,
  roomSlotIds,
  studioLevel = 7,
  catalogVersion = 0,
  wishlistCatalogIds = [],
  claimedCodexSetIds = [],
  activeCodexAuraId = null,
  claimedMuseumWingMonths = [],
  curatorFrameUnlocked = false,
  initialCollectionId = null,
  onOpenCollectionPage,
  onInspectItem,
  onQuickWearItem,
  onToggleWishlist,
  onClaimCodexSet,
  onEquipCodexAura,
  onClaimMuseumWingReward,
  onNavigateToMissions,
  claimedSeriesGrandPrizeIds = [],
  onClaimSeriesGrandPrize,
  claimedMiniSeriesGrandPrizeIds = [],
  onClaimMiniSeriesGrandPrize,
  onPreviewSeries,
  unlockedHobbySeriesIds = [],
  onOpenHobbyBlindBox,
  arcadeTokens = 0,
  discoveredMiniatureIds = [],
  ownedMiniatures = [],
  onInspectMiniature,
  savedLooks = [],
  onSaveCurrentLook,
  onApplySavedLook,
  onDeleteSavedLook,
  onToggleFavoriteLook,
  onJumpToHunt,
  onJumpToDollhouse,
}) => {
  const { showItemNames } = useShowItemNames();
  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);
  const unlockedHobbySet = useMemo(() => new Set(unlockedHobbySeriesIds), [unlockedHobbySeriesIds]);
  const discoveredMiniSet = useMemo(
    () => new Set(discoveredMiniatureIds),
    [discoveredMiniatureIds]
  );
  const dollhouseUnlocked = isStudioFeatureUnlocked('dollhouse', studioLevel);
  const museumAndCodexUnlocked = isStudioFeatureUnlocked('museumAndCodex', studioLevel);
  const unlockedCollectionsCount = useMemo(
    () =>
      COLLECTION_SETS.filter((c) => isCollectionUnlocked(c.id, studioLevel, discoveredSet)).length,
    [studioLevel, discoveredSet]
  );
  const [tab, setTab] = useState<'collections' | 'minis' | 'looks' | 'museum' | 'codex' | 'stash'>(
    'collections'
  );
  const [expandedSeriesCols, setExpandedSeriesCols] = useState<Record<string, boolean>>({});
  const [miniSeriesFilter, setMiniSeriesFilter] = useState<CollectionId | 'all'>('all');
  const [miniCatFilter, setMiniCatFilter] = useState<MiniatureCategory | 'all'>('all');
  const [newLookName, setNewLookName] = useState('');
  const [newLookTag, setNewLookTag] = useState('Boutique');
  const [lookFilter, setLookFilter] = useState<'all' | 'fav'>('all');
  const [selectedCollection, setSelectedCollection] = useState<CollectionId | 'all' | null>(() => {
    if (!initialCollectionId || initialCollectionId === 'all') return initialCollectionId;
    return isCollectionUnlocked(initialCollectionId, studioLevel, discoveredSet)
      ? initialCollectionId
      : null;
  });
  const [selectedSeriesId, setSelectedSeriesId] = useState<string | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'have' | 'need'>('all');
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<ItemCategory | 'all'>('all');
  const [domainFilter, setDomainFilter] = useState<SourceItemDomain | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [layoutMode, setLayoutMode] = useState<'grid' | 'table'>('grid');
  const [gridDensity, setGridDensity] = useGridDensity('cc_catalog_density', 'md');
  const [vaultFilter, setVaultFilter] = useState<'all' | 'locked' | 'unlocked'>('all');

  useEffect(() => {
    if (
      initialCollectionId &&
      initialCollectionId !== 'all' &&
      !isCollectionUnlocked(initialCollectionId, studioLevel, discoveredSet)
    ) {
      setSelectedCollection(null);
      setSelectedSeriesId('all');
      return;
    }
    setSelectedCollection(initialCollectionId ?? null);
    setSelectedSeriesId('all');
    if (initialCollectionId) {
      setTab('collections');
    }
  }, [initialCollectionId, studioLevel, discoveredSet]);

  const handleSelectCollectionPage = (
    next: CollectionId | 'all' | null,
    initialSeriesId: string | 'all' = 'all'
  ) => {
    if (next && next !== 'all' && !isCollectionUnlocked(next, studioLevel, discoveredSet)) {
      return;
    }
    setSelectedCollection(next);
    setSelectedSeriesId(next && next !== 'all' ? initialSeriesId : 'all');
    setStatusFilter('all');
    setRarityFilter('all');
    setCategoryFilter('all');
    setDomainFilter('all');
    setSearchQuery('');
    if (onOpenCollectionPage) {
      onOpenCollectionPage(next);
    }
  };

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [
    selectedCollection,
    selectedSeriesId,
    statusFilter,
    rarityFilter,
    categoryFilter,
    domainFilter,
    searchQuery,
  ]);

  const allCatalogItems = useMemo(() => {
    void catalogVersion;
    return getAllCatalogItems().filter((it) => {
      if (it.vaultMonth) return false;
      const isDiscovered = discoveredSet.has(it.catalogId);
      if (it.seriesId && isHobbySeries(it.seriesId)) {
        return unlockedHobbySet.has(it.seriesId) || isDiscovered;
      }
      return isCollectionUnlocked(it.collectionId, studioLevel, discoveredSet) || isDiscovered;
    });
  }, [catalogVersion, studioLevel, discoveredSet, unlockedHobbySet]);

  const allSeriesProgressList = useMemo(() => {
    void catalogVersion;
    return getAllSeriesProgress(SERIES_CATALOG, discoveredIds, claimedSeriesGrandPrizeIds);
  }, [catalogVersion, discoveredIds, claimedSeriesGrandPrizeIds]);

  const hobbySeriesProgressList = useMemo(
    () => allSeriesProgressList.filter((p) => isHobbySeries(p.seriesId)),
    [allSeriesProgressList]
  );

  // Group all 20-50 item sub-series under their parent Collection (Core Volumes first, then Hobby)
  const seriesByCollection = useMemo(() => {
    const grouped = {} as Record<CollectionId, SeriesProgress[]>;
    for (const col of COLLECTION_SETS) {
      grouped[col.id] = [];
    }
    for (const prog of allSeriesProgressList) {
      if (!grouped[prog.collectionId]) grouped[prog.collectionId] = [];
      grouped[prog.collectionId].push(prog);
    }
    for (const key of Object.keys(grouped) as CollectionId[]) {
      grouped[key].sort((a, b) => {
        const aHobby = isHobbySeries(a.seriesId) ? 1 : 0;
        const bHobby = isHobbySeries(b.seriesId) ? 1 : 0;
        if (aHobby !== bHobby) return aHobby - bHobby;
        return a.seriesNumber - b.seriesNumber;
      });
    }
    return grouped;
  }, [allSeriesProgressList]);

  const totalCatalogCount = allCatalogItems.length;

  const wishlistSet = useMemo(() => new Set(wishlistCatalogIds), [wishlistCatalogIds]);

  const categoryProgress = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const pool = allCatalogItems.filter((i) => i.category === cat);
      const owned = pool.filter((i) => discoveredSet.has(i.catalogId)).length;
      return {
        category: cat,
        label: CATEGORY_LABELS[cat],
        owned,
        total: pool.length,
        pct: Math.round((owned / Math.max(1, pool.length)) * 100),
      };
    });
  }, [allCatalogItems, discoveredSet]);

  // Map catalogId -> ALL owned copies in player's inventory (naturally tracks x1, x5, x20 multiples!)
  const ownedByCatalog = useMemo(() => {
    const map: Record<string, OwnedItem[]> = {};
    for (const item of inventory) {
      if (!map[item.catalogId]) map[item.catalogId] = [];
      map[item.catalogId].push(item);
    }
    return map;
  }, [inventory]);

  const totalFound = discoveredIds.length;
  const totalMissing = Math.max(0, totalCatalogCount - totalFound);
  const completionPct = Math.round((totalFound / Math.max(1, totalCatalogCount)) * 100);

  // Selected Collection object (when viewing a dedicated Collection Page)
  const activeCollectionObj = useMemo(
    () =>
      !selectedCollection || selectedCollection === 'all'
        ? null
        : COLLECTION_SETS.find((c) => c.id === selectedCollection) ?? null,
    [selectedCollection]
  );

  // Sub-series inside the active dedicated Collection Page
  const activeCollectionSeriesList = useMemo(
    () => (activeCollectionObj ? seriesByCollection[activeCollectionObj.id] ?? [] : []),
    [activeCollectionObj, seriesByCollection]
  );

  const activeSubSeriesProgress = useMemo(() => {
    if (!activeCollectionObj || selectedSeriesId === 'all') return null;
    return activeCollectionSeriesList.find((s) => s.seriesId === selectedSeriesId) ?? null;
  }, [activeCollectionObj, activeCollectionSeriesList, selectedSeriesId]);

  const activeColStats = useMemo(() => {
    if (!activeCollectionObj) return null;
    const colItems = allCatalogItems.filter((i) => i.collectionId === activeCollectionObj.id);
    const ownedUnique = colItems.filter((i) => discoveredSet.has(i.catalogId)).length;
    const totalCopies = colItems.reduce(
      (sum, i) => sum + (ownedByCatalog[i.catalogId]?.length ?? 0),
      0
    );
    return {
      total: colItems.length,
      ownedUnique,
      totalCopies,
      pct: Math.round((ownedUnique / Math.max(1, colItems.length)) * 100),
    };
  }, [activeCollectionObj, allCatalogItems, discoveredSet, ownedByCatalog]);

  // Filtered catalog items
  const filteredCatalog = useMemo(() => {
    const rarityRank: Record<Rarity, number> = {
      common: 0,
      uncommon: 1,
      rare: 2,
      epic: 3,
      mythic: 4,
    };

    const q = searchQuery.trim().toLowerCase();
    let baseList =
      !selectedCollection || selectedCollection === 'all'
        ? allCatalogItems
        : allCatalogItems.filter((item) => item.collectionId === selectedCollection);

    if (selectedCollection && selectedCollection !== 'all' && selectedSeriesId !== 'all') {
      const gpId = activeSubSeriesProgress?.grandPrizeItem?.catalogId;
      baseList = baseList.filter(
        (item) => item.seriesId === selectedSeriesId || (gpId && item.catalogId === gpId)
      );
    }

    return baseList
      .filter((item) => {
        const have = discoveredSet.has(item.catalogId);
        if (statusFilter === 'have' && !have) return false;
        if (statusFilter === 'need' && have) return false;
        if (rarityFilter !== 'all' && item.rarity !== rarityFilter) return false;
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (domainFilter !== 'all') {
          const itemDomain = item.sourceDomain ?? 'clothing';
          if (itemDomain !== domainFilter) return false;
        }
        if (q) {
          const hay = `${item.name} ${item.sourceCategory ?? ''} ${item.silhouetteName} ${item.sourceRarity ?? item.rarity}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const countA = ownedByCatalog[a.catalogId]?.length ?? 0;
        const countB = ownedByCatalog[b.catalogId]?.length ?? 0;
        const haveA = countA > 0 || discoveredSet.has(a.catalogId) ? 1 : 0;
        const haveB = countB > 0 || discoveredSet.has(b.catalogId) ? 1 : 0;
        if (statusFilter === 'all' && haveB !== haveA) return haveB - haveA;
        if (rarityRank[b.rarity] !== rarityRank[a.rarity]) {
          return rarityRank[b.rarity] - rarityRank[a.rarity];
        }
        return a.name.localeCompare(b.name);
      });
  }, [
    allCatalogItems,
    selectedCollection,
    selectedSeriesId,
    activeSubSeriesProgress,
    statusFilter,
    rarityFilter,
    categoryFilter,
    domainFilter,
    searchQuery,
    discoveredSet,
    ownedByCatalog,
  ]);

  const visibleCatalog = useMemo(
    () => filteredCatalog.slice(0, visibleCount),
    [filteredCatalog, visibleCount]
  );

  const filteredStash = useMemo(() => {
    return inventory
      .filter((owned) => {
        const cat = getCatalogItem(owned.catalogId);
        if (rarityFilter !== 'all' && cat.rarity !== rarityFilter) return false;
        if (categoryFilter !== 'all' && cat.category !== categoryFilter) return false;
        if (vaultFilter === 'locked' && !owned.locked) return false;
        if (vaultFilter === 'unlocked' && owned.locked) return false;
        return true;
      })
      .sort((a, b) => {
        const catA = getCatalogItem(a.catalogId);
        const catB = getCatalogItem(b.catalogId);
        if (catB.rarityIndex !== catA.rarityIndex) return catB.rarityIndex - catA.rarityIndex;
        return b.acquiredAt - a.acquiredAt;
      });
  }, [inventory, rarityFilter, categoryFilter, vaultFilter]);

  const isDedicatedCollectionPage = tab === 'collections' && selectedCollection !== null;

  return (
    <div className="space-y-4">
      {/* Clean Boutique Collections Header (hidden when inside a dedicated Collection Page) */}
      {!isDedicatedCollectionPage && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-3 shadow-sm">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg sm:text-xl font-black text-[var(--text-ink)]">
                Fashion Collections
              </h2>
              <span className="font-mono-num text-xs font-bold text-[var(--accent-ink)]">
                · {totalFound}/{totalCatalogCount} ({completionPct}%)
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {unlockedCollectionsCount} of {COLLECTION_SETS.length} collections revealed · Level up in Missions to unveil more series.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-soft)] p-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab('collections');
              }}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                tab === 'collections'
                  ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Series</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab('minis');
              }}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'minis'
                  ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)] shadow-xs'
                  : !dollhouseUnlocked
                    ? 'text-[var(--text-muted)] opacity-65 hover:opacity-100'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              {dollhouseUnlocked ? <Home className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              <span>{dollhouseUnlocked ? `Minis (${discoveredMiniSet.size}/60)` : 'Minis'}</span>
              {!dollhouseUnlocked && (
                <span className="rounded bg-[var(--bg-card)] px-1 py-0.5 font-mono-num text-[9px] font-black text-[var(--text-muted)]">
                  Lv.{STUDIO_FEATURE_UNLOCKS.dollhouse}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab('looks');
              }}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'looks'
                  ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              <Heart className="h-3.5 w-3.5" />
              <span>Saved Looks ({savedLooks.length})</span>
            </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('museum');
            }}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
              tab === 'museum'
                ? 'bg-gradient-to-r from-[#2D1A45] to-[#1A1128] text-[#FDE047] shadow-xs ring-1 ring-[#D4AF37]'
                : !museumAndCodexUnlocked
                  ? 'text-[var(--text-muted)] opacity-65 hover:opacity-100'
                  : 'text-purple-700 dark:text-purple-300 hover:bg-purple-500/15'
            }`}
          >
            {museumAndCodexUnlocked ? <Landmark className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            <span>Museum</span>
            {!museumAndCodexUnlocked && (
              <span className="rounded bg-[var(--bg-card)] px-1 py-0.5 font-mono-num text-[9px] font-black text-[var(--text-muted)]">
                Lv.{STUDIO_FEATURE_UNLOCKS.museumAndCodex}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('codex');
            }}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
              tab === 'codex'
                ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)] shadow-xs'
                : !museumAndCodexUnlocked
                  ? 'text-[var(--text-muted)] opacity-65 hover:opacity-100'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            {museumAndCodexUnlocked ? <Award className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            <span>Codex</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('stash');
            }}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
              tab === 'stash'
                ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
              <Package className="h-3.5 w-3.5" />
              <span>Closet ({inventory.length})</span>
            </button>
          </div>
        </div>
      )}

      {tab === 'minis' ? (
        !dollhouseUnlocked ? (
          <section className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] p-6 text-center space-y-3">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-soft)] text-[var(--accent)]">
              <Lock className="h-5 w-5" />
            </span>
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[var(--accent)]">
                Reveals at Studio Lv.{STUDIO_FEATURE_UNLOCKS.dollhouse}
              </p>
              <h3 className="font-display text-xl font-black text-[var(--text-ink)]">
                Dollhouse Mini Series Catalog
              </h3>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Reach Studio Lv.{STUDIO_FEATURE_UNLOCKS.dollhouse} to unlock Dollhouse Mini Series foil packs and collect 60 boutique miniatures across 6 matching series.
              </p>
            </div>
            {onNavigateToMissions && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigateToMissions();
                }}
                className="btn-boutique-primary mx-auto px-4 py-2 text-xs"
              >
                <span>Level Up in Story</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </section>
        ) : (
        <div className="space-y-4">
          {/* Dollhouse Series Foil Packs Shelf with Highlighted Grand Prize & Preview All */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {MINIATURE_SERIES_ORDER.map((sId) => {
              const series = COLLECTION_SERIES[sId];
              const unlocked = isMiniSeriesUnlocked(sId, studioLevel, discoveredMiniSet);
              const reqLv = getMiniSeriesUnlockLevel(sId);
              const comp = getMiniSeriesCompletion(sId, discoveredMiniSet, claimedMiniSeriesGrandPrizeIds);
              const active = miniSeriesFilter === sId;
              const readyToClaim = comp.isComplete && !comp.isGrandPrizeClaimed && Boolean(onClaimMiniSeriesGrandPrize);
              return (
                <div
                  key={sId}
                  onClick={() => {
                    if (!unlocked) return;
                    soundEngine.playClick();
                    setMiniSeriesFilter(active ? 'all' : sId);
                  }}
                  className={`flex flex-col items-center rounded-2xl border-2 p-2.5 text-center transition-all ${
                    unlocked ? 'cursor-pointer hover:-translate-y-0.5' : 'opacity-80'
                  }`}
                  style={{
                    background: active ? 'var(--bg-soft)' : 'var(--bg-card)',
                    borderColor: readyToClaim ? '#F59E0B' : active ? series.accentHex : 'var(--border-strong)',
                  }}
                >
                  <FoilBoosterPackThumb
                    collectionId={sId}
                    size="sm"
                    locked={!unlocked}
                  />
                  <div className="mt-1.5 font-display text-xs font-extrabold text-[var(--text-ink)]">
                    {series.seriesTitle}
                  </div>
                  <div className="mt-0.5 font-mono-num text-[10px] font-bold text-[var(--text-muted)]">
                    {unlocked ? `${comp.found}/${comp.total}` : `Lv.${reqLv}`}
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${unlocked ? comp.pct : 0}%`,
                        background: comp.isComplete ? '#F59E0B' : series.accentHex,
                      }}
                    />
                  </div>
                  {comp.grandPrizeItem && (
                    <div className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/12 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-700 dark:text-amber-300">
                      <Crown className="h-2.5 w-2.5 shrink-0 text-amber-500" />
                      <span>{comp.grandPrizeItem.name}</span>
                    </div>
                  )}
                  <div className="mt-1.5 flex w-full items-center gap-1">
                    {readyToClaim ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          soundEngine.playReveal('mythic');
                          onClaimMiniSeriesGrandPrize?.(sId);
                        }}
                        className="flex h-7 flex-1 items-center justify-center gap-1 rounded-lg bg-amber-400 px-1.5 text-[10px] font-black text-amber-950 shadow cursor-pointer animate-pulse"
                      >
                        <Crown className="h-3 w-3" />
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
                        className="flex h-7 flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-soft)] px-1.5 text-[10px] font-bold text-[var(--text-ink)] hover:border-[var(--accent)] cursor-pointer"
                      >
                        <Eye className="h-3 w-3" />
                        Preview
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-card)] p-3.5">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setMiniSeriesFilter('all');
                  setMiniCatFilter('all');
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                  miniCatFilter === 'all' && miniSeriesFilter === 'all'
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-soft)] text-[var(--text-ink)]'
                }`}
              >
                All ({discoveredMiniSet.size}/60)
              </button>
              {(Object.keys(MINIATURE_CATEGORY_META) as MiniatureCategory[]).map((catKey) => (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setMiniCatFilter(miniCatFilter === catKey ? 'all' : catKey)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                    miniCatFilter === catKey
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-soft)] text-[var(--text-ink)]'
                  }`}
                >
                  {MINIATURE_CATEGORY_META[catKey].label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              {onJumpToDollhouse && (
                <button
                  type="button"
                  onClick={onJumpToDollhouse}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span>Dollhouse</span>
                </button>
              )}
              {onJumpToHunt && (
                <button
                  type="button"
                  onClick={onJumpToHunt}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-soft)] px-3 py-1.5 text-xs font-bold text-[var(--text-ink)] cursor-pointer"
                >
                  <Gift className="h-3.5 w-3.5" />
                  <span>Mini Packs</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-6">
            {MINIATURE_CATALOG.filter((m) => {
              if (!isMiniSeriesUnlocked(m.seriesId, studioLevel, discoveredMiniSet)) return false;
              if (miniSeriesFilter !== 'all' && m.seriesId !== miniSeriesFilter) return false;
              if (miniCatFilter !== 'all' && m.category !== miniCatFilter) return false;
              return true;
            }).map((mini) => {
              const found = discoveredMiniSet.has(mini.id);
              const copies = ownedMiniatures.filter((o) => o.miniId === mini.id);
              const bestOwned =
                copies.find((c) => getMiniatureCardVariant(c) === 'goldPlated') ??
                copies.find((c) => getMiniatureCardVariant(c) === 'holo') ??
                copies.find((c) => getMiniatureCardVariant(c) === 'reverseFoil') ??
                copies[0];
              const bestVariant = bestOwned ? getMiniatureCardVariant(bestOwned) : 'standard';
              const miniMat = resolveCelMaterial(mini.rarity, found, 'none', bestVariant);
              const miniSurface = resolveCelSurface(mini.rarity, miniMat);

              return (
                <button
                  key={mini.id}
                  type="button"
                  disabled={!found || !bestOwned || !onInspectMiniature}
                  onClick={() => {
                    if (found && bestOwned && onInspectMiniature) {
                      soundEngine.playClick();
                      onInspectMiniature(bestOwned);
                    }
                  }}
                  className={`text-left ${found && bestOwned && onInspectMiniature ? 'cursor-pointer' : ''}`}
                >
                  <FoilCard
                    rarity={mini.rarity}
                    owned={found}
                    cardVariant={found ? bestVariant : 'standard'}
                    density="sm"
                    interactive={Boolean(found && bestOwned && onInspectMiniature)}
                    className="flex flex-col items-center p-2.5 text-center"
                  >
                    {copies.length > 1 && (
                      <span className="absolute right-2 top-1.5 z-20 font-mono-num text-[9px] font-black opacity-80">
                        ×{copies.length}
                      </span>
                    )}
                    <div className="cel-box-art-stage flex h-16 w-full items-center justify-center">
                      <MiniatureArtwork
                        item={mini}
                        finish={found && bestOwned ? bestOwned.finish : 'standard'}
                        cardVariant={found ? bestVariant : 'standard'}
                        size={56}
                      />
                    </div>
                    <div
                      className="font-display mt-1 text-[11px] font-black leading-tight"
                      style={{ color: miniSurface.titleColor }}
                    >
                      {mini.name}
                    </div>
                    <div className="mt-1">
                      <CelStatPill
                        rarity={mini.rarity}
                        owned={found}
                        cardVariant={found ? bestVariant : 'standard'}
                        size="xs"
                        label={RARITY_META[mini.rarity].label}
                      />
                    </div>
                  </FoilCard>
                </button>
              );
            })}
          </div>
        </div>
        )
      ) : tab === 'looks' ? (
        <div className="space-y-4">
          {/* Save Current Look Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-card)] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setLookFilter('all')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  lookFilter === 'all'
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-soft)] text-[var(--text-ink)]'
                }`}
              >
                All Looks ({savedLooks.length})
              </button>
              <button
                type="button"
                onClick={() => setLookFilter('fav')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  lookFilter === 'fav'
                    ? 'bg-amber-600 text-white'
                    : 'bg-[var(--bg-soft)] text-[var(--text-ink)]'
                }`}
              >
                Favorites ({savedLooks.filter((l) => l.isFavorite).length})
              </button>
            </div>

            {onSaveCurrentLook && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newLookName}
                  onChange={(e) => setNewLookName(e.target.value)}
                  placeholder="Look name..."
                  maxLength={28}
                  className="rounded-lg border-2 border-[var(--border-hairline)] bg-[var(--bg-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] focus:border-[var(--accent)] focus:outline-none"
                />
                <select
                  value={newLookTag}
                  onChange={(e) => setNewLookTag(e.target.value)}
                  className="rounded-lg border-2 border-[var(--border-hairline)] bg-[var(--bg-soft)] px-2.5 py-1.5 text-xs font-bold text-[var(--text-ink)]"
                >
                  <option value="Boutique">Boutique</option>
                  <option value="Thrift">Thrift</option>
                  <option value="Cozy">Cozy</option>
                  <option value="Street">Street</option>
                  <option value="Couture">Couture</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    onSaveCurrentLook(
                      newLookName.trim() || `Look #${savedLooks.length + 1}`,
                      newLookTag
                    );
                    setNewLookName('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Save Current Look</span>
                </button>
              </div>
            )}
          </div>

          {savedLooks.filter((l) => lookFilter === 'all' || l.isFavorite).length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] p-10 text-center text-xs font-bold text-[var(--text-muted)]">
              Save your favorite styled outfits here to build your Lookbook Album.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
              {savedLooks
                .filter((l) => lookFilter === 'all' || l.isFavorite)
                .map((look) => {
                  const pieceCount = Object.values(look.equipped).reduce(
                    (acc, val) => acc + (Array.isArray(val) ? val.length : val ? 1 : 0),
                    0
                  );
                  return (
                    <div
                      key={look.id}
                      className="flex flex-col overflow-hidden rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-card)] shadow-sm"
                    >
                      <div className="relative flex h-56 items-center justify-center bg-[var(--bg-soft)] p-2">
                        <div className="h-52 w-36 flex items-center justify-center">
                          <HighrisePaperDoll
                            equipped={look.equipped}
                            inventory={inventory}
                            look={look.avatarLook}
                            equippedWigId={look.equippedWigId}
                            angle="front"
                            layerOrder={look.layerOrder}
                          />
                        </div>
                        {onToggleFavoriteLook && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              onToggleFavoriteLook(look.id);
                            }}
                            aria-label="Favorite look"
                            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] cursor-pointer"
                          >
                            <Heart
                              className={`h-4 w-4 ${
                                look.isFavorite
                                  ? 'fill-amber-500 text-amber-500'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            />
                          </button>
                        )}
                      </div>
                      <div className="flex flex-col gap-2 p-3">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display text-sm font-bold text-[var(--text-ink)]">
                            {look.name}
                          </span>
                          <span className="font-mono-num text-[10px] font-bold text-[var(--text-muted)]">
                            {look.styleTag ?? 'Style'} · {pieceCount}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {onApplySavedLook && (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playPop();
                                onApplySavedLook(look);
                              }}
                              className="flex-1 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                            >
                              Wear Look
                            </button>
                          )}
                          {onDeleteSavedLook && (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                onDeleteSavedLook(look.id);
                              }}
                              aria-label="Delete look"
                              className="rounded-lg border border-[var(--border-strong)] p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-500/10 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      ) : tab === 'museum' ? (
        museumAndCodexUnlocked ? (
          <VaultedMuseumWing
            inventory={inventory}
            discoveredIds={discoveredIds}
            equippedIdSet={roomSlotIds}
            wishlistCatalogIds={wishlistCatalogIds}
            claimedMuseumWingMonths={claimedMuseumWingMonths}
            curatorFrameUnlocked={curatorFrameUnlocked}
            onToggleWishlist={(cid) => onToggleWishlist?.(cid)}
            onQuickWearItem={onQuickWearItem}
            onClaimMuseumWingReward={(m) => onClaimMuseumWingReward?.(m)}
          />
        ) : (
          <section className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] p-6 text-center space-y-3">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-soft)] text-[var(--accent)]">
              <Lock className="h-5 w-5" />
            </span>
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[var(--accent)]">
                Reveals at Studio Lv.{STUDIO_FEATURE_UNLOCKS.museumAndCodex}
              </p>
              <h3 className="font-display text-xl font-black text-[var(--text-ink)]">
                Vaulted Museum Wing
              </h3>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Reach Studio Lv.{STUDIO_FEATURE_UNLOCKS.museumAndCodex} to unveil the Vaulted Museum archives, monthly couture wings, and curator frame rewards.
              </p>
            </div>
            {onNavigateToMissions && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigateToMissions();
                }}
                className="btn-boutique-primary mx-auto px-4 py-2 text-xs"
              >
                <span>Level Up in Missions</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </section>
        )
      ) : tab === 'codex' ? (
        !museumAndCodexUnlocked ? (
          <section className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] p-6 text-center space-y-3">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-soft)] text-[var(--accent)]">
              <Lock className="h-5 w-5" />
            </span>
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[var(--accent)]">
                Reveals at Studio Lv.{STUDIO_FEATURE_UNLOCKS.museumAndCodex}
              </p>
              <h3 className="font-display text-xl font-black text-[var(--text-ink)]">
                Coordinated Codex Fashion Sets
              </h3>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Reach Studio Lv.{STUDIO_FEATURE_UNLOCKS.museumAndCodex} to reveal 5-piece Fashion Sets, animated set auras, and full category trackers.
              </p>
            </div>
            {onNavigateToMissions && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigateToMissions();
                }}
                className="btn-boutique-primary mx-auto px-4 py-2 text-xs"
              >
                <span>Level Up in Missions</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </section>
        ) : (
        <div className="space-y-4">
          {/* CATEGORY COMPLETION PROGRESS TRACKERS */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-black uppercase tracking-wider text-[var(--text-ink)]">
                Category Progress Trackers
              </h3>
              <span className="text-xs font-bold text-[var(--accent-ink)]">
                Grail Radar: {wishlistCatalogIds.length} starred
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-3 md:grid-cols-5">
              {categoryProgress.map((cp) => (
                <div
                  key={cp.category}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-2.5"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-[var(--text-ink)]">{cp.label}</span>
                    <span className="font-mono-num text-[var(--accent-ink)]">
                      {cp.owned}/{cp.total}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${Math.max(4, cp.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* COORDINATED 5-PIECE CODEX FASHION SETS */}
          <section className="space-y-3">
            <h3 className="font-display text-base font-black text-[var(--text-ink)]">
              Coordinated 5-Piece Fashion Sets (Bonus Animated Auras &amp; Collectible Packs)
            </h3>
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {CODEX_FASHION_SETS.map((set) => {
                const ownedPieces = set.targetCatalogIds.filter((id) => discoveredSet.has(id)).length;
                const totalPieces = set.targetCatalogIds.length;
                const complete = ownedPieces >= totalPieces;
                const claimed = claimedCodexSetIds.includes(set.id);
                const auraEquipped = activeCodexAuraId === set.id;

                return (
                  <div
                    key={set.id}
                    className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 shadow-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span
                            className="inline-block rounded px-2 py-0.5 text-[10px] font-black uppercase text-white"
                            style={{ backgroundColor: set.accentColor }}
                          >
                            {set.themeTag} · {ownedPieces}/{totalPieces}
                          </span>
                          <h4 className="font-display mt-1 text-base font-black text-[var(--text-ink)]">
                            {set.name}
                          </h4>
                          <p className="text-xs text-[var(--text-muted)]">{set.subtitle}</p>
                        </div>
                        <span className="flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2 py-1 text-[10px] font-black text-[var(--accent-ink)]">
                          <Gift className="h-3 w-3" />
                          Bonus Pack
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-5 gap-1.5">
                        {set.targetCatalogIds.map((cid) => {
                          const cat = getCatalogItem(cid);
                          const have = discoveredSet.has(cid);
                          const starred = wishlistSet.has(cid);
                          const rMeta = RARITY_META[cat.rarity];
                          return (
                            <div
                              key={cid}
                              className="relative flex flex-col items-center rounded-xl border p-1.5 text-center"
                              style={{
                                backgroundColor: have ? rMeta.softBg : rMeta.mutedBg,
                                borderColor: have ? rMeta.borderColor : rMeta.mutedBorder,
                              }}
                            >
                              {!have && onToggleWishlist && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playPop();
                                    onToggleWishlist(cid);
                                  }}
                                  title={starred ? 'Remove from Grail Radar' : 'Star as Grail'}
                                  className="absolute right-1 top-1 z-10"
                                >
                                  <Star
                                    className={`h-3 w-3 ${
                                      starred ? 'fill-[#C0821E] text-[#C0821E]' : 'text-[var(--text-subtle)]'
                                    }`}
                                  />
                                </button>
                              )}
                              <ItemIllustration
                                item={cat}
                                size={48}
                                silhouetteOnly={!have}
                              />
                              <span
                                className="mt-1 h-2 w-2 rounded-full"
                                style={{ backgroundColor: have ? rMeta.color : rMeta.mutedColor }}
                                title={`${rMeta.label} · ${CATEGORY_LABELS[cat.category]}`}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                      <span className="text-[11px] font-bold text-[var(--text-muted)]">
                        Aura: <strong className="text-[var(--text-ink)]">{set.auraName}</strong>
                      </span>
                      {claimed ? (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPop();
                            onEquipCodexAura?.(auraEquipped ? null : set.id);
                          }}
                          className={`rounded-lg px-3 py-1.5 text-[11px] font-black whitespace-nowrap ${
                            auraEquipped
                              ? 'bg-[var(--success-soft)] text-[var(--success-text)]'
                              : 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)] hover:bg-[var(--ink-btn-hover)]'
                          }`}
                        >
                          {auraEquipped ? 'Aura Active ✓' : 'Equip Set Aura'}
                        </button>
                      ) : complete ? (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playReveal('epic');
                            onClaimCodexSet?.(set.id);
                          }}
                          className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11px] font-black text-[var(--accent-contrast)] hover:bg-[var(--accent-deep)] whitespace-nowrap"
                        >
                          Claim Bonus Pack &amp; Aura!
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold text-[var(--text-subtle)]">
                          Collect all 5 pieces
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
        )
      ) : tab === 'collections' ? (
        selectedCollection === null ? (
          /* ================================================================ */
          /* COLLECTIONS DIRECTORY (Progressively revealed by Studio Level!)  */
          /* ================================================================ */
          <div className="space-y-4">
            <SeriesPackShowcaseShelf
              studioLevel={studioLevel}
              discoveredSet={discoveredSet}
              onSelectSeries={(colId) => handleSelectCollectionPage(colId)}
              title="Collectible Series Foil Packs"
            />

            {/* 14 HOBBY MINI-SERIES TRACKER & CHASE RADAR */}
            {hobbySeriesProgressList.length > 0 && (
              <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-black text-[var(--text-ink)]">
                      14 Hobby Mini-Series Tracker
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      Unlock hobby mini-series via milestone missions, hunt Mythic Chases, and display curios in your cabinet.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-[var(--bg-soft)] px-2.5 py-1 font-mono-num text-xs font-bold text-[var(--text-ink)]">
                      {hobbySeriesProgressList.filter((p) => isHobbySeriesUnlocked(p.seriesId, unlockedHobbySeriesIds)).length}/14 Unlocked
                    </span>
                    <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 font-mono-num text-xs font-bold text-amber-800 dark:text-amber-300">
                      {arcadeTokens} Arcade Tokens
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {hobbySeriesProgressList.map((prog) => {
                    const unlocked = isHobbySeriesUnlocked(prog.seriesId, unlockedHobbySeriesIds);
                    const mission = HOBBY_UNLOCK_MISSIONS.find((m) => m.seriesId === prog.seriesId);
                    const [c1, c2] = prog.themeColors ?? mission?.themeColors ?? ['#0F766E', '#D97706'];
                    const mythicCount = prog.items.filter((it) => it.rarity === 'mythic').length;
                    const mythicOwned = prog.items.filter(
                      (it) => it.rarity === 'mythic' && discoveredSet.has(it.catalogId)
                    ).length;
                    const previewSlots = prog.items.slice(0, 4);

                    return (
                      <CelSeriesTray
                        key={prog.seriesId}
                        title={prog.seriesName.replace(/^Hobby \d+:\s*/i, '')}
                        seriesBadge={`#${prog.seriesNumber}`}
                        collectedCount={prog.collectedCount}
                        requiredCount={prog.requiredCount}
                        accentTheme={[c1, c2]}
                        locked={!unlocked}
                        grandPrizeName={prog.grandPrizeItem?.name}
                        grandPrizeThumb={
                          prog.grandPrizeItem ? (
                            <ItemIllustration
                              item={prog.grandPrizeItem}
                              size={38}
                              silhouetteOnly={!prog.isClaimed && !prog.canClaimGrandPrize}
                            />
                          ) : undefined
                        }
                        canClaimGrandPrize={prog.canClaimGrandPrize}
                        isGrandPrizeClaimed={prog.isClaimed}
                        onClaimGrandPrize={
                          onClaimSeriesGrandPrize
                            ? () => onClaimSeriesGrandPrize(prog.seriesId)
                            : undefined
                        }
                        footer={
                          <>
                            {onPreviewSeries && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  onPreviewSeries('clothing', prog.seriesId);
                                }}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border-2 border-[var(--cel-ink)] bg-[#FAF4E6] px-2.5 text-[10px] font-black text-[#2A1E24] hover:bg-[#EDE2CB] cursor-pointer"
                              >
                                <Eye className="h-3 w-3" />
                                <span>Preview</span>
                              </button>
                            )}
                            {unlocked && onOpenHobbyBlindBox ? (
                              <>
                                <button
                                  type="button"
                                  disabled={arcadeTokens < 2}
                                  onClick={() => {
                                    soundEngine.playPop();
                                    onOpenHobbyBlindBox(prog.seriesId, false);
                                  }}
                                  className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border-2 border-[var(--cel-ink)] bg-[var(--accent)] px-2 text-[10px] font-black text-white disabled:opacity-45 cursor-pointer"
                                >
                                  <Gift className="h-3 w-3" />
                                  <span>Box · 2 Tok</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={arcadeTokens < 3}
                                  onClick={() => {
                                    soundEngine.playPop();
                                    onOpenHobbyBlindBox(prog.seriesId, true);
                                  }}
                                  className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border-2 border-[var(--cel-ink)] bg-[#E6A826] px-2 text-[10px] font-black text-[#2A1E24] disabled:opacity-45 cursor-pointer"
                                >
                                  <Sparkles className="h-3 w-3" />
                                  <span>Chase · 3</span>
                                </button>
                              </>
                            ) : !unlocked && onNavigateToMissions ? (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  onNavigateToMissions();
                                }}
                                className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border-2 border-[var(--cel-ink)] bg-[#FAF4E6] px-2 text-[10px] font-black text-[#2A1E24] cursor-pointer"
                              >
                                <span>Go to Missions</span>
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            ) : null}
                          </>
                        }
                      >
                        {/* Mini Rarity-Framed Collector Tiles inside Recessed Espresso Channel (Sample Image 1) */}
                        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                          {previewSlots.map((slotItem) => {
                            const hasSlot = discoveredSet.has(slotItem.catalogId);
                            const slotMat = resolveCelMaterial(slotItem.rarity, hasSlot, slotItem.shader);
                            const slotSurf = resolveCelSurface(slotItem.rarity, slotMat);
                            return (
                              <div
                                key={slotItem.catalogId}
                                className="relative flex h-16 flex-col items-center justify-center overflow-hidden rounded-lg p-1"
                                style={
                                  hasSlot
                                    ? {
                                        backgroundColor: slotSurf.frameBg,
                                        border: '2px solid #2A1E24',
                                        boxShadow: `inset 1px 1px 0 ${slotSurf.frameHighlight}, inset -1px -1.5px 0 ${slotSurf.frameShadow}`,
                                      }
                                    : {
                                        backgroundColor: '#66564E',
                                        border: '1.5px dashed #A8988E',
                                      }
                                }
                                title={slotItem.name}
                              >
                                {hasSlot && slotMat === 'shiny' && <span className="cel-static-gloss" />}
                                {hasSlot ? (
                                  <div
                                    className="relative z-10 flex h-full w-full items-center justify-center rounded-[5px]"
                                    style={{ backgroundColor: slotSurf.wellBg }}
                                  >
                                    <ItemIllustration item={slotItem} size={36} />
                                  </div>
                                ) : (
                                  <Lock className="h-4 w-4 text-[#C6B8AF]/80" />
                                )}
                              </div>
                            );
                          })}
                        </div>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[10px] font-bold text-[#E9DFC9]">
                          <span>
                            Chase:{' '}
                            <strong className="font-mono-num text-[#FCE08B]">
                              {mythicOwned}/{mythicCount} Mythic
                            </strong>
                          </span>
                          <span className="font-mono-num">{prog.items.length} items</span>
                        </div>

                        {!unlocked && mission && (
                          <p className="mt-1.5 rounded-lg border border-dashed border-[#A8988E]/70 bg-black/25 px-2 py-1 text-[10.5px] font-semibold text-[#F4EBD7]">
                            Unlock: <strong className="text-[#FCE08B]">{mission.title}</strong> — {mission.description}
                          </p>
                        )}
                      </CelSeriesTray>
                    );
                  })}
                </div>
              </section>
            )}

            {/* COLLECTION DIRECTORY — EACH CARD BOX SHOWS ITS NESTED 20–50 ITEM SERIES & GRAND PRIZES */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {COLLECTION_SETS.map((col) => {
                const colUnlocked = isCollectionUnlocked(col.id, studioLevel, discoveredSet);
                const completionInfo = getSeriesCompletionInfo(
                  col.id,
                  discoveredSet,
                  claimedSeriesGrandPrizeIds
                );
                const unlockLv = getCollectionUnlockLevel(col.id);
                const colItems = allCatalogItems.filter((i) => i.collectionId === col.id);
                const colSeriesList = seriesByCollection[col.id] ?? [];
                const isExpanded = Boolean(expandedSeriesCols[col.id]);
                const defaultVisibleSeries = 3;
                const visibleSeriesList = isExpanded
                  ? colSeriesList
                  : colSeriesList.slice(0, defaultVisibleSeries);
                const hiddenSeriesCount = Math.max(0, colSeriesList.length - visibleSeriesList.length);
                const claimableSubSeriesCount = colSeriesList.filter((s) => s.canClaimGrandPrize).length;
                const found = completionInfo.foundCount;
                const total = Math.max(1, completionInfo.totalCount || colItems.length);
                const pct = completionInfo.pct;
                const isFairycore = col.id === 'fairycoreMushroom';

                const renderNestedSeriesBox = (lockedParent: boolean) => {
                  if (colSeriesList.length === 0) return null;
                  return (
                    <div
                      className="rounded-xl border-2 border-[var(--cel-ink)]/80 bg-[var(--bg-panel)] p-2 space-y-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between gap-1.5 px-0.5">
                        <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[var(--text-ink)]">
                          <Layers className="h-3 w-3 text-[var(--accent)]" />
                          <span>Series Inside ({colSeriesList.length})</span>
                        </div>
                        {claimableSubSeriesCount > 0 ? (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-amber-950">
                            <Crown className="h-2.5 w-2.5" />
                            {claimableSubSeriesCount} Ready
                          </span>
                        ) : (
                          <span className="font-mono-num text-[10px] font-bold text-[var(--text-muted)]">
                            20–50 items ea.
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        {visibleSeriesList.map((prog) => {
                          const subPct = Math.round(prog.progressRatio * 100);
                          const isHobby = isHobbySeries(prog.seriesId);
                          const hobbyLocked =
                            isHobby && !isHobbySeriesUnlocked(prog.seriesId, unlockedHobbySet);
                          const rowLocked = lockedParent || hobbyLocked;
                          const shortLabel = getShortSeriesLabel(prog.seriesName, col.name);

                          return (
                            <div
                              key={prog.seriesId}
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation();
                                soundEngine.playClick();
                                if (rowLocked) {
                                  onPreviewSeries?.('clothing', prog.seriesId);
                                } else {
                                  handleSelectCollectionPage(col.id, prog.seriesId);
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  soundEngine.playClick();
                                  if (rowLocked) {
                                    onPreviewSeries?.('clothing', prog.seriesId);
                                  } else {
                                    handleSelectCollectionPage(col.id, prog.seriesId);
                                  }
                                }
                              }}
                              className={`group/srow rounded-lg border border-[var(--border-strong)]/70 bg-[var(--bg-card)] px-2 py-1.5 transition-colors hover:border-[var(--accent)] cursor-pointer ${
                                prog.canClaimGrandPrize
                                  ? 'border-amber-400 bg-amber-50/40 dark:bg-amber-950/20'
                                  : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  {rowLocked && (
                                    <Lock className="h-3 w-3 shrink-0 text-[var(--text-subtle)]" />
                                  )}
                                  <span className="truncate font-extrabold text-[var(--text-ink)] group-hover/srow:text-[var(--accent)]">
                                    {shortLabel}
                                  </span>
                                </div>
                                <span className="shrink-0 font-mono-num text-[10px] font-bold text-[var(--text-muted)]">
                                  {prog.collectedCount}/{prog.requiredCount}
                                </span>
                              </div>

                              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${Math.max(prog.collectedCount > 0 ? 4 : 0, subPct)}%`,
                                    backgroundColor: prog.canClaimGrandPrize
                                      ? '#F59E0B'
                                      : col.accentColor,
                                  }}
                                />
                              </div>

                              {/* Nested Series Mythic Grand Prize Row */}
                              <div className="mt-1.5 flex items-center justify-between gap-1.5">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-amber-400/70 bg-amber-100/90">
                                    <ItemIllustration item={prog.grandPrizeItem} size={18} />
                                  </div>
                                  <Crown className="h-2.5 w-2.5 shrink-0 text-amber-500" />
                                  <span className="truncate text-[10px] font-bold text-[var(--text-muted)]">
                                    {prog.grandPrizeItem.name}
                                  </span>
                                </div>

                                <div className="flex shrink-0 items-center gap-1">
                                  {prog.canClaimGrandPrize && onClaimSeriesGrandPrize ? (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        soundEngine.playReveal('mythic');
                                        onClaimSeriesGrandPrize(prog.seriesId);
                                      }}
                                      className="inline-flex items-center gap-0.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-amber-950 shadow-xs cursor-pointer"
                                    >
                                      <Crown className="h-2.5 w-2.5" />
                                      Claim
                                    </button>
                                  ) : prog.isClaimed ? (
                                    <span className="text-[9px] font-black text-emerald-700 dark:text-emerald-300">
                                      Claimed
                                    </span>
                                  ) : onPreviewSeries ? (
                                    <button
                                      type="button"
                                      aria-label={`Preview ${prog.seriesName}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        soundEngine.playClick();
                                        onPreviewSeries('clothing', prog.seriesId);
                                      }}
                                      className="inline-flex h-5 w-5 items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-ink)] cursor-pointer"
                                    >
                                      <Eye className="h-2.5 w-2.5" />
                                    </button>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {colSeriesList.length > defaultVisibleSeries && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            soundEngine.playClick();
                            setExpandedSeriesCols((prev) => ({
                              ...prev,
                              [col.id]: !prev[col.id],
                            }));
                          }}
                          className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-soft)]/70 py-1 text-[10px] font-extrabold text-[var(--text-ink)] hover:border-[var(--accent)] cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="h-3 w-3" />
                              <span>Show fewer series</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3 w-3" />
                              <span>Show all {colSeriesList.length} series (+{hiddenSeriesCount} more)</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                };

                if (!colUnlocked) {
                  return (
                    <div
                      key={col.id}
                      className={`relative flex flex-col overflow-hidden rounded-2xl border-2 border-dashed border-[var(--cel-ink)]/70 bg-[var(--bg-card)]/90 text-left ${
                        isFairycore ? 'sm:col-span-2 lg:col-span-3' : ''
                      }`}
                    >
                      <div
                        className={`relative w-full overflow-hidden bg-[#1E1A22] ${
                          isFairycore ? 'h-32 sm:h-36' : 'h-28'
                        }`}
                      >
                        <img
                          src={COLLECTION_BANNER[col.id]}
                          alt={`${col.name} upcoming collection`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover blur-[4px] grayscale opacity-40 scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/35" />
                        <span className="absolute right-3 top-2.5 inline-flex items-center gap-1 rounded-lg bg-black/75 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-300 backdrop-blur-xs">
                          <Lock className="h-3 w-3" />
                          Lv.{unlockLv}
                        </span>
                        <div className="absolute inset-x-3.5 bottom-2.5">
                          <span className="font-display text-base sm:text-lg font-extrabold text-white/95">
                            {col.name}
                          </span>
                          <p className="mt-0.5 text-xs text-white/75">
                            Unlocks at Lv.{unlockLv} · {colSeriesList.length} Series · {total} unique items
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3 text-xs">
                        {completionInfo.grandPrizeItem && (
                          <div className="flex items-center gap-2 rounded-xl border border-amber-400/50 bg-gradient-to-r from-amber-500/15 via-yellow-400/10 to-transparent px-2.5 py-1.5">
                            <Crown className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                            <span className="truncate font-extrabold text-amber-800 dark:text-amber-200">
                              Collection Grand Prize: {completionInfo.grandPrizeItem.name}
                            </span>
                          </div>
                        )}

                        {renderNestedSeriesBox(true)}

                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--text-muted)]">
                            Locked until Lv.{unlockLv}
                          </span>
                          <div className="flex items-center gap-2">
                            {onPreviewSeries && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  onPreviewSeries('clothing', col.id);
                                }}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-soft)] px-2.5 text-[11px] font-extrabold text-[var(--text-ink)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Preview All
                              </button>
                            )}
                            {onNavigateToMissions && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  onNavigateToMissions();
                                }}
                                className="inline-flex items-center gap-1 font-bold text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap"
                              >
                                <span>Missions</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                const readyToClaim =
                  completionInfo.isComplete &&
                  !completionInfo.isGrandPrizeClaimed &&
                  Boolean(onClaimSeriesGrandPrize);

                return (
                  <div
                    key={col.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      soundEngine.playPop();
                      handleSelectCollectionPage(col.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        soundEngine.playPop();
                        handleSelectCollectionPage(col.id);
                      }
                    }}
                    className={`group relative flex flex-col overflow-hidden rounded-2xl border-2 bg-[var(--bg-card)] text-left shadow-[3px_4px_0px_var(--cel-shadow)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_6px_0px_var(--cel-shadow)] cursor-pointer ${
                      readyToClaim
                        ? 'border-amber-400 ring-2 ring-amber-400/35'
                        : 'border-[var(--cel-ink)] hover:border-[var(--accent)]'
                    } ${isFairycore ? 'sm:col-span-2 lg:col-span-3' : ''}`}
                  >
                    {/* Visual Editorial Artwork Banner */}
                    <div
                      className={`relative w-full overflow-hidden bg-[#2A222B] ${
                        isFairycore ? 'h-32 sm:h-36' : 'h-28'
                      }`}
                    >
                      <img
                        src={COLLECTION_BANNER[col.id]}
                        alt={`${col.name} boutique fashion collection`}
                        referrerPolicy="no-referrer"
                        className={`item-true-color h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                          col.id === 'witchyThrift'
                            ? 'hue-rotate-[28deg] saturate-125 brightness-90'
                            : isFairycore
                              ? 'hue-rotate-[70deg] saturate-115 brightness-90'
                              : ''
                        }`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/35 to-transparent" />
                      {/* Perched Series Foil Booster Pack Thumbnail */}
                      <div className="absolute left-3 top-2.5 z-10 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
                        <FoilBoosterPackThumb collectionId={col.id} size="xs" />
                      </div>
                      <span className="absolute right-3 top-2.5 rounded-lg bg-black/75 px-2 py-0.5 font-mono-num text-[11px] font-bold text-white backdrop-blur-xs">
                        {found}/{total}
                      </span>
                      <div className="absolute inset-x-3.5 bottom-2.5 pl-12">
                        <span className="font-display text-base sm:text-lg font-extrabold text-white drop-shadow-xs">
                          {col.name}
                        </span>
                      </div>
                    </div>

                    {/* Collection Grand Prize + Nested Series List + Progress Footer */}
                    <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
                      <div className="space-y-2">
                        {completionInfo.grandPrizeItem && (
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/60 bg-gradient-to-r from-[#2D1A06] via-[#452809] to-[#231507] px-2.5 py-1.5 text-amber-100 shadow-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-300/70 bg-amber-100/95">
                                <ItemIllustration item={completionInfo.grandPrizeItem} size={28} />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-amber-300">
                                  <Crown className="h-2.5 w-2.5 shrink-0" />
                                  <span>Collection Grand Prize</span>
                                </div>
                                <div className="truncate text-[11px] font-extrabold text-white">
                                  {completionInfo.grandPrizeItem.name}
                                </div>
                              </div>
                            </div>
                            {readyToClaim ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  soundEngine.playReveal('mythic');
                                  onClaimSeriesGrandPrize?.(col.id);
                                }}
                                className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 text-[10px] font-black text-amber-950 shadow animate-pulse cursor-pointer"
                              >
                                Claim
                              </button>
                            ) : completionInfo.isGrandPrizeClaimed ? (
                              <span className="shrink-0 rounded-md bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-black text-emerald-200">
                                Claimed
                              </span>
                            ) : null}
                          </div>
                        )}

                        {renderNestedSeriesBox(false)}
                      </div>

                      <div className="space-y-1.5 pt-0.5">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(4, pct)}%`,
                              backgroundColor: completionInfo.isComplete ? '#F59E0B' : col.accentColor,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[var(--text-muted)]">
                            {found >= total ? 'Complete!' : `${pct}% Found`}
                          </span>
                          <div className="flex items-center gap-2">
                            {onPreviewSeries && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  soundEngine.playClick();
                                  onPreviewSeries('clothing', col.id);
                                }}
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-soft)] px-2 text-[11px] font-extrabold text-[var(--text-ink)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap"
                              >
                                <Eye className="h-3 w-3" />
                                Preview All
                              </button>
                            )}
                            <span className="inline-flex items-center gap-1 font-bold text-[var(--accent)] transition-transform group-hover:translate-x-0.5 whitespace-nowrap">
                              <span>Open</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-4 py-3">
              <div>
                <p className="font-display text-sm font-extrabold text-[var(--text-ink)]">
                  Browse Full Master Catalog
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Search and filter across all {totalCatalogCount} pieces at once.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  handleSelectCollectionPage('all');
                }}
                className="btn-boutique-secondary px-3.5 py-2 text-xs whitespace-nowrap"
              >
                <span>All Items</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          /* ================================================================ */
          /* DEDICATED COLLECTION DETAIL PAGE                                 */
          /* ================================================================ */
          <div className="space-y-4">
            {/* Dedicated Page Top Navigation Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  handleSelectCollectionPage(null);
                }}
                className="btn-boutique-secondary px-3 py-1.5 text-xs whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>All Collections</span>
              </button>

              <div className="flex items-center gap-2">
                <label htmlFor="collection-page-switcher" className="sr-only">
                  Switch collection
                </label>
                <select
                  id="collection-page-switcher"
                  value={selectedCollection}
                  onChange={(e) => {
                    soundEngine.playClick();
                    handleSelectCollectionPage(e.target.value as CollectionId | 'all');
                  }}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-bold text-[var(--text-ink)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="all">All Revealed ({totalCatalogCount})</option>
                  {COLLECTION_SETS.filter((col) =>
                    isCollectionUnlocked(col.id, studioLevel, discoveredSet)
                  ).map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* DEDICATED COLLECTION HERO + MYSTERY GRAB PULL BAR */}
            {activeCollectionObj && activeColStats ? (
              <section className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-sm">
                <div className="relative h-36 sm:h-44 w-full overflow-hidden bg-[#241C25]">
                  <img
                    src={COLLECTION_BANNER[activeCollectionObj.id]}
                    alt={`${activeCollectionObj.name} showcase`}
                    referrerPolicy="no-referrer"
                    className={`item-true-color h-full w-full object-cover ${
                      activeCollectionObj.id === 'witchyThrift'
                        ? 'hue-rotate-[28deg] saturate-125 brightness-90'
                        : activeCollectionObj.id === 'fairycoreMushroom'
                          ? 'hue-rotate-[70deg] saturate-115 brightness-90'
                          : ''
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15" />

                  <div className="absolute inset-0 flex flex-col justify-end p-4 sm:p-5 text-white">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white/85">
                      <span className="font-mono-num font-bold text-amber-300">
                        {activeColStats.ownedUnique}/{activeColStats.total} Unique ({activeColStats.pct}%)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeColStats.totalCopies} total owned</span>
                    </div>
                    <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold leading-tight">
                      {activeCollectionObj.name}
                    </h2>
                    <p className="mt-0.5 max-w-2xl text-xs sm:text-sm text-white/85">
                      {activeCollectionObj.description}
                    </p>
                    <div className="mt-2.5 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-white/25">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(4, activeColStats.pct)}%`,
                          backgroundColor: activeCollectionObj.accentColor,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* HIGHLIGHTED GILDED GRAND PRIZE (DYNAMIC FOR SELECTED SUB-SERIES OR FULL COLLECTION) */}
                {(() => {
                  const seriesInfo = getSeriesCompletionInfo(
                    activeCollectionObj.id,
                    discoveredSet,
                    claimedSeriesGrandPrizeIds
                  );
                  const grandPrize = activeSubSeriesProgress
                    ? activeSubSeriesProgress.grandPrizeItem
                    : seriesInfo.grandPrizeItem;
                  const foundCount = activeSubSeriesProgress
                    ? activeSubSeriesProgress.collectedCount
                    : seriesInfo.foundCount;
                  const totalCount = activeSubSeriesProgress
                    ? activeSubSeriesProgress.requiredCount
                    : seriesInfo.totalCount;
                  const canClaim = activeSubSeriesProgress
                    ? activeSubSeriesProgress.canClaimGrandPrize
                    : seriesInfo.isComplete && !seriesInfo.isGrandPrizeClaimed;
                  const isClaimed = activeSubSeriesProgress
                    ? activeSubSeriesProgress.isClaimed
                    : seriesInfo.isGrandPrizeClaimed;
                  const targetPrizeId = activeSubSeriesProgress
                    ? activeSubSeriesProgress.seriesId
                    : activeCollectionObj.id;
                  const prizeEyebrow = activeSubSeriesProgress
                    ? `${activeSubSeriesProgress.seriesName} Grand Prize`
                    : '100% Collection Grand Prize';

                  return (
                    <div
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t-2 border-amber-400/50 text-white"
                      style={{
                        background:
                          'linear-gradient(120deg, #1E1308 0%, #3E2408 45%, #5C3609 70%, #1B1209 100%)',
                      }}
                    >
                      {grandPrize && (
                        <div className="flex items-center gap-3">
                          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border-2 border-amber-300 bg-gradient-to-b from-amber-50 to-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.45)]">
                            <ItemIllustration item={grandPrize} size={46} />
                            <span className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow">
                              <Crown className="h-3 w-3" />
                            </span>
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                              <Sparkles className="h-3 w-3" />
                              <span>{prizeEyebrow}</span>
                              <span className="font-mono-num text-amber-100">
                                · {foundCount}/{totalCount}
                              </span>
                            </div>
                            <div className="font-display text-base font-extrabold text-white">
                              {grandPrize.name}
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {onPreviewSeries && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              onPreviewSeries('clothing', targetPrizeId);
                            }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-300/45 bg-black/35 px-3 text-xs font-extrabold text-amber-100 hover:bg-black/55 cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Preview Grab</span>
                          </button>
                        )}
                        {canClaim && onClaimSeriesGrandPrize ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playReveal('mythic');
                              onClaimSeriesGrandPrize(targetPrizeId);
                            }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 text-xs font-black text-amber-950 shadow-[0_0_18px_rgba(251,191,36,0.5)] animate-pulse cursor-pointer whitespace-nowrap"
                          >
                            <Crown className="h-4 w-4" />
                            <span>Claim Grand Prize</span>
                          </button>
                        ) : isClaimed ? (
                          <span className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 text-xs font-black text-emerald-200 whitespace-nowrap">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Claimed</span>
                          </span>
                        ) : null}

                        {activeCollectionObj.id === 'thriftVault' && onJumpToHunt ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playPop();
                              onJumpToHunt();
                            }}
                            className="btn-boutique-primary px-3.5 py-2 text-xs whitespace-nowrap"
                          >
                            <Gift className="h-3.5 w-3.5" />
                            <span>Hunt in Thrift &amp; Arcade</span>
                          </button>
                        ) : (
                          onNavigateToMissions && (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playPop();
                                onNavigateToMissions();
                              }}
                              className="btn-boutique-primary px-3.5 py-2 text-xs whitespace-nowrap"
                            >
                              <Gift className="h-3.5 w-3.5" />
                              <span>Earn Packs</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* SUB-SERIES SELECTOR BAR INSIDE THIS COLLECTION */}
                {activeCollectionSeriesList.length > 0 && (
                  <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3.5 py-2.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 font-extrabold text-[var(--text-ink)]">
                        <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>Series Inside {activeCollectionObj.name}</span>
                        <span className="font-mono-num text-[var(--text-muted)]">
                          ({activeCollectionSeriesList.length} series · 20–50 items each)
                        </span>
                      </div>
                      {activeSubSeriesProgress && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setSelectedSeriesId('all');
                          }}
                          className="text-[11px] font-bold text-[var(--accent)] hover:underline cursor-pointer"
                        >
                          Back to All Series
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setSelectedSeriesId('all');
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg border-2 px-2.5 py-1 text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                          selectedSeriesId === 'all'
                            ? 'border-[var(--cel-ink)] bg-[var(--accent)] text-white shadow-[2px_2px_0px_var(--cel-shadow)]'
                            : 'border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-ink)] hover:border-[var(--accent)]'
                        }`}
                      >
                        <span>All Series</span>
                        <span className="font-mono-num text-[10px] opacity-85">
                          {activeColStats.ownedUnique}/{activeColStats.total}
                        </span>
                      </button>

                      {activeCollectionSeriesList.map((prog) => {
                        const isHobby = isHobbySeries(prog.seriesId);
                        const hobbyLocked =
                          isHobby && !isHobbySeriesUnlocked(prog.seriesId, unlockedHobbySet);
                        const active = selectedSeriesId === prog.seriesId;
                        const shortLabel = getShortSeriesLabel(
                          prog.seriesName,
                          activeCollectionObj.name
                        );
                        return (
                          <button
                            key={prog.seriesId}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              if (hobbyLocked) {
                                onPreviewSeries?.('clothing', prog.seriesId);
                              } else {
                                setSelectedSeriesId(prog.seriesId);
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-lg border-2 px-2.5 py-1 text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                              active
                                ? 'border-[var(--cel-ink)] bg-[var(--accent)] text-white shadow-[2px_2px_0px_var(--cel-shadow)]'
                                : prog.canClaimGrandPrize
                                  ? 'border-amber-400 bg-amber-50 text-amber-950 dark:bg-amber-950/35 dark:text-amber-200'
                                  : 'border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-ink)] hover:border-[var(--accent)]'
                            }`}
                          >
                            {hobbyLocked && <Lock className="h-3 w-3 opacity-75" />}
                            <span>{shortLabel}</span>
                            <span className="font-mono-num text-[10px] opacity-80">
                              {prog.collectedCount}/{prog.requiredCount}
                            </span>
                            {(prog.canClaimGrandPrize || prog.isClaimed) && (
                              <Crown
                                className={`h-3 w-3 ${
                                  active
                                    ? 'text-amber-200'
                                    : prog.canClaimGrandPrize
                                      ? 'text-amber-500'
                                      : 'text-emerald-500'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            ) : (
              <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-3.5">
                <h2 className="font-display text-xl font-extrabold text-[var(--text-ink)]">
                  Full Master Catalog
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {totalFound} of {totalCatalogCount} unique items discovered ({completionPct}%).
                </p>
              </section>
            )}

          {/* CLEAN VISUAL SEARCH, DOMAIN & FILTER BAR */}
          <div className="space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2.5 shadow-xs">
            {/* Search & Domain Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-subtle)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${filteredCatalog.length} items by name or slot...`}
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] py-1.5 pl-8 pr-7 text-xs font-medium text-[var(--text-ink)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] hover:text-[var(--text-ink)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {(selectedCollection === 'fairycoreMushroom' || selectedCollection === 'all') && (
                <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-panel)] p-0.5">
                  {(
                    [
                      { id: 'all', label: 'All Types' },
                      { id: 'clothing', label: 'Clothing' },
                      { id: 'furniture', label: 'Furniture' },
                      { id: 'emote', label: 'Emotes' },
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setDomainFilter(d.id);
                      }}
                      className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                        domainFilter === d.id
                          ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)] shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  {
                    id: 'have',
                    label: `Have (${activeColStats ? activeColStats.ownedUnique : totalFound})`,
                  },
                  {
                    id: 'need',
                    label: `Need (${
                      activeColStats
                        ? Math.max(0, activeColStats.total - activeColStats.ownedUnique)
                        : totalMissing
                    })`,
                  },
                ] as const
              ).map((chip) => {
                const active = statusFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setStatusFilter(chip.id);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                      active
                        ? chip.id === 'have'
                          ? 'bg-[#15803D] text-white'
                          : chip.id === 'need'
                            ? 'bg-[#64748B] text-white'
                            : 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)]'
                        : 'bg-[var(--bg-panel)] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}

              {/* Visual Rarity Color Dots */}
              <div className="ml-1 flex items-center gap-1 border-l border-[var(--border-hairline)] pl-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setRarityFilter('all');
                  }}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                    rarityFilter === 'all'
                      ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-panel)]'
                  }`}
                >
                  All Tiers
                </button>
                {RARITY_ORDER.map((r) => {
                  const meta = RARITY_META[r];
                  const active = rarityFilter === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      title={meta.label}
                      onClick={() => {
                        soundEngine.playClick();
                        setRarityFilter(active ? 'all' : r);
                      }}
                      className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition-transform ${
                        active ? 'scale-110 border-[var(--border-strong)]' : 'border-transparent hover:scale-105'
                      }`}
                    >
                      <span
                        className="h-4 w-4 rounded-full shadow-xs"
                        style={{ backgroundColor: meta.color }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Filter collection by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as ItemCategory | 'all')}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold text-[var(--text-ink)]"
              >
                <option value="all">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>

              {layoutMode === 'grid' && (
                <GridSizeToggle value={gridDensity} onChange={setGridDensity} />
              )}

              <div className="flex items-center rounded-lg bg-[var(--bg-soft)] p-0.5">
                <button
                  type="button"
                  title="Visual Card Grid (Highrise Style)"
                  onClick={() => {
                    soundEngine.playClick();
                    setLayoutMode('grid');
                  }}
                  className={`rounded-md p-1.5 ${
                    layoutMode === 'grid' ? 'bg-[var(--bg-card)] text-[var(--text-ink)] shadow-xs' : 'text-[var(--text-muted)]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Checklist Table View"
                  onClick={() => {
                    soundEngine.playClick();
                    setLayoutMode('table');
                  }}
                  className={`rounded-md p-1.5 ${
                    layoutMode === 'table' ? 'bg-[var(--bg-card)] text-[var(--text-ink)] shadow-xs' : 'text-[var(--text-muted)]'
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            </div>
          </div>

          {/* VISUAL CATALOG GRID OR CHECKLIST TABLE */}
          {filteredCatalog.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-card)] py-12 text-center">
              <p className="font-display text-base font-bold text-[var(--text-ink)]">
                No items match this filter yet
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Try switching back to &ldquo;All&rdquo; or clearing a search or tier filter.
              </p>
            </div>
          ) : layoutMode === 'grid' ? (
            /* HIGHRISE-STYLE CLEAN VISUAL CATALOG GRID (Paginated for instant 60fps on 1,200+ items!) */
            <div className="space-y-3">
            <div
              className={
                gridDensity === 'lg'
                  ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4'
                  : gridDensity === 'sm'
                    ? 'grid grid-cols-4 gap-2 sm:grid-cols-5 xl:grid-cols-6'
                    : 'grid grid-cols-3 gap-2.5 sm:grid-cols-4 xl:grid-cols-5'
              }
            >
              {visibleCatalog.map((cat) => {
                const copies = ownedByCatalog[cat.catalogId] ?? [];
                const ownedCount = copies.length;
                const have = ownedCount > 0 || discoveredSet.has(cat.catalogId);
                const firstCopy = copies[0] ?? null;
                const isWearing = copies.some((c) => roomSlotIds.has(c.instanceId));
                const rarity = RARITY_META[cat.rarity];
                const isWishlisted = wishlistSet.has(cat.catalogId);

                const celMaterial = resolveCelMaterial(cat.rarity, have, have ? cat.shader : 'none');
                const celSurface = resolveCelSurface(cat.rarity, celMaterial, cat.themeColors);
                const isDarkMetallic = celSurface.isDarkWell;

                return (
                  <FoilCard
                    key={cat.catalogId}
                    rarity={cat.rarity}
                    owned={have}
                    equipped={isWearing}
                    shader={have ? cat.shader : 'none'}
                    density={gridDensity}
                    accentTheme={cat.themeColors}
                    interactive={Boolean(firstCopy)}
                    className="flex flex-col"
                  >
                    <div
                      role={firstCopy ? 'button' : undefined}
                      tabIndex={firstCopy ? 0 : undefined}
                      onClick={() => {
                        if (!firstCopy) return;
                        soundEngine.playPop();
                        onQuickWearItem(firstCopy.instanceId);
                      }}
                      onKeyDown={(e) => {
                        if (firstCopy && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          soundEngine.playPop();
                          onQuickWearItem(firstCopy.instanceId);
                        }
                      }}
                      title={
                        firstCopy
                          ? `${cat.name} — tap to ${isWearing ? 'remove' : 'wear'}`
                          : `${cat.name} (${rarity.label}) — locked`
                      }
                      className={`relative flex flex-1 flex-col items-center justify-between text-center ${
                        firstCopy ? 'cursor-pointer' : ''
                      } ${
                        gridDensity === 'lg'
                          ? 'px-3 pt-3 pb-3 gap-2'
                          : gridDensity === 'sm'
                            ? 'px-1.5 pt-2 pb-2 gap-1'
                            : 'px-2.5 pt-2.5 pb-2.5 gap-1.5'
                      }`}
                    >
                      {/* Top-Left: Minimal Status Indicator (Wearing check, Duplicate count, or subtle Lock) */}
                      <div className="pointer-events-none absolute left-2 top-2 z-20 flex items-center gap-1">
                        {isWearing && (
                          <span className="flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-[var(--cel-ink)] bg-[#15803D] text-white">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                        {have && ownedCount > 1 && (
                          <span className="rounded-full border border-[var(--cel-ink)] bg-[#FAF4E6] px-1.5 py-[1px] font-mono-num text-[8.5px] font-black leading-none text-[#2A1E24]">
                            ×{ownedCount}
                          </span>
                        )}
                        {!have && (
                          <Lock className="h-3 w-3 text-[var(--text-muted)] opacity-60" />
                        )}
                      </div>

                      {/* Top-Right: Single Subtle Corner Control (Details for owned, Star for unowned) */}
                      {firstCopy ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            soundEngine.playClick();
                            onInspectItem(firstCopy);
                          }}
                          aria-label={`Details for ${cat.name}`}
                          title="Item details"
                          className={`absolute right-1.5 top-1.5 z-20 flex h-6 w-6 items-center justify-center rounded-full transition-opacity opacity-65 hover:opacity-100 cursor-pointer ${
                            isDarkMetallic
                              ? 'text-[#FBE39A] hover:bg-white/10'
                              : 'text-[var(--text-ink)] hover:bg-black/8'
                          }`}
                        >
                          <Info className="h-3.5 w-3.5" />
                        </button>
                      ) : onToggleWishlist ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            soundEngine.playPop();
                            onToggleWishlist(cat.catalogId);
                          }}
                          aria-label={isWishlisted ? `Remove ${cat.name} from wishlist` : `Star ${cat.name}`}
                          title={isWishlisted ? 'Wishlisted Grail' : 'Star as Grail'}
                          className={`absolute right-1.5 top-1.5 z-20 flex h-6 w-6 items-center justify-center rounded-full transition-all cursor-pointer ${
                            isWishlisted
                              ? 'text-[#D99B26]'
                              : 'text-[var(--text-muted)] opacity-55 hover:opacity-100'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${isWishlisted ? 'fill-[#F4C549] text-[#2A1E24]' : ''}`} />
                        </button>
                      ) : null}

                      {/* Open Unboxed Item Artwork Stage */}
                      <div
                        className={`cel-box-art-stage flex w-full items-center justify-center ${
                          gridDensity === 'lg'
                            ? 'h-32 sm:h-36 pt-1'
                            : gridDensity === 'sm'
                              ? 'h-14 sm:h-16'
                              : 'h-22 sm:h-24 pt-1'
                        }`}
                      >
                        <ItemIllustration
                          item={cat}
                          size={gridDensity === 'lg' ? 116 : gridDensity === 'sm' ? 50 : 82}
                          owned={firstCopy ?? undefined}
                          silhouetteOnly={!have}
                        />
                      </div>

                      {/* Clean Title + Single Stat Pill */}
                      <div className="flex w-full flex-col items-center gap-1">
                        {showItemNames && (
                          <p
                            className={`font-display w-full px-0.5 font-black leading-tight ${
                              gridDensity === 'lg'
                                ? 'text-sm'
                                : gridDensity === 'sm'
                                  ? 'text-[9.5px]'
                                  : 'text-xs'
                            }`}
                            style={{ color: celSurface.titleColor }}
                          >
                            {cat.name}
                          </p>
                        )}
                        <CelStatPill
                          rarity={cat.rarity}
                          owned={have}
                          shader={have ? cat.shader : 'none'}
                          accentTheme={cat.themeColors}
                          size={gridDensity === 'sm' ? 'xs' : 'sm'}
                          label={
                            gridDensity === 'sm'
                              ? `+${cat.stats.stylePower}`
                              : `+${cat.stats.stylePower} Style`
                          }
                        />
                      </div>
                    </div>
                  </FoilCard>
                );
              })}
            </div>
            {visibleCount < filteredCatalog.length && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setVisibleCount((prev) => prev + PAGE_SIZE);
                  }}
                  className="btn-boutique-secondary text-xs"
                >
                  Show More ({visibleCatalog.length} of {filteredCatalog.length} shown)
                </button>
              </div>
            )}
            </div>
          ) : (
            /* PERFORATED CLOSET & STATS LEDGER VIEW (Subtle Tier + Responsive 2-Line Mobile Stacking) */
            <CelLedgerShell
              title="Closet & Stats Ledger"
              rightMeta={`${visibleCatalog.length} of ${filteredCatalog.length} entries`}
              footer={
                visibleCount < filteredCatalog.length ? (
                  <div className="flex justify-center border-t-2 border-[var(--cel-ink)]/20 bg-[var(--cel-paper)] py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setVisibleCount((prev) => prev + PAGE_SIZE);
                      }}
                      className="btn-boutique-secondary text-xs"
                    >
                      Show More ({visibleCatalog.length} of {filteredCatalog.length} shown)
                    </button>
                  </div>
                ) : undefined
              }
            >
              <div className="max-h-[560px] space-y-2 overflow-y-auto pr-0.5">
                {visibleCatalog.map((cat) => {
                  const copies = ownedByCatalog[cat.catalogId] ?? [];
                  const ownedCount = copies.length;
                  const have = ownedCount > 0 || discoveredSet.has(cat.catalogId);
                  const firstCopy = copies[0] ?? null;
                  const isWearing = copies.some((c) => roomSlotIds.has(c.instanceId));
                  const rarity = RARITY_META[cat.rarity];
                  const colMeta = COLLECTION_META_BY_ID[cat.collectionId];
                  const displayRarityLabel =
                    cat.sourceRarity === 'legendary'
                      ? 'Legendary'
                      : cat.sourceRarity === 'mythical'
                        ? 'Mythical'
                        : rarity.label;
                  const displayRarityColor =
                    cat.sourceRarity === 'legendary' ? '#EA580C' : rarity.color;
                  const displaySlotLabel = cat.sourceCategory
                    ? formatSourceCategory(cat.sourceCategory)
                    : CATEGORY_LABELS[cat.category];
                  const spineSurface = resolveCelSurface(
                    cat.rarity,
                    resolveCelMaterial(cat.rarity, have, cat.shader),
                    cat.themeColors
                  );

                  return (
                    <CelLedgerRow
                      key={cat.catalogId}
                      spineColor={isWearing ? '#E8A825' : spineSurface.spineColor}
                      interactive={Boolean(firstCopy)}
                      dimmed={!have}
                      onClick={() => {
                        if (firstCopy) {
                          soundEngine.playPop();
                          onQuickWearItem(firstCopy.instanceId);
                        }
                      }}
                      leftThumb={
                        <div
                          className="flex h-12 w-12 items-center justify-center rounded-lg border-[1.5px] border-[var(--cel-ink)]/75"
                          style={{
                            backgroundColor: have ? rarity.softBg : 'var(--bg-soft)',
                          }}
                        >
                          <ItemIllustration
                            item={cat}
                            size={44}
                            owned={firstCopy ?? undefined}
                            silhouetteOnly={!have}
                          />
                        </div>
                      }
                      title={showItemNames ? cat.name : displaySlotLabel}
                      subtitle={
                        <span>
                          {colMeta?.name} · {displaySlotLabel}
                        </span>
                      }
                      statsSlot={
                        <>
                          <span className="rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#E8DEC6] px-2.5 py-0.5 font-mono-num text-[10px] font-black text-[#2A1E24]">
                            +{cat.stats.stylePower} Style
                          </span>
                          <span
                            className="rounded-full border-[1.75px] border-[var(--cel-ink)] px-2.5 py-0.5 text-[10px] font-black uppercase"
                            style={{
                              backgroundColor: have ? spineSurface.pillBg : 'var(--bg-soft)',
                              color: have ? spineSurface.pillText : 'var(--text-subtle)',
                            }}
                          >
                            {displayRarityLabel}
                          </span>
                        </>
                      }
                      statusSlot={
                        isWearing ? (
                          <span className="inline-flex items-center gap-1 rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#F4C549] px-2.5 py-0.5 font-mono-num text-[10px] font-black uppercase text-[#2A1E24]">
                            <CheckCircle2 className="h-3 w-3" />
                            Equipped
                          </span>
                        ) : have ? (
                          <span className="inline-flex items-center gap-1 rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#B7E4ED] px-2.5 py-0.5 font-mono-num text-[10px] font-black text-[#1C3540]">
                            <CheckCircle2 className="h-3 w-3" />
                            ×{Math.max(1, ownedCount)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--cel-paper-stitch)] bg-[var(--bg-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--text-subtle)]">
                            <CircleDashed className="h-3 w-3" />
                            Need
                          </span>
                        )
                      }
                    />
                  );
                })}
              </div>
            </CelLedgerShell>
          )}
          </div>
        )
      ) : (
        /* ---------------- MY CLOSET STASH & QUICK-SELL DUPLICATES ---------------- */
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3 shadow-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                aria-label="Filter stash by rarity"
                value={rarityFilter}
                onChange={(e) => setRarityFilter(e.target.value as Rarity | 'all')}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold text-[var(--text-ink)]"
              >
                <option value="all">All Rarities</option>
                {RARITY_ORDER.map((r) => (
                  <option key={r} value={r}>
                    {RARITY_META[r].label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter stash by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as ItemCategory | 'all')}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold text-[var(--text-ink)]"
              >
                <option value="all">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter stash by lock status"
                value={vaultFilter}
                onChange={(e) => setVaultFilter(e.target.value as 'all' | 'locked' | 'unlocked')}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold text-[var(--text-ink)]"
              >
                <option value="all">All Copies</option>
                <option value="locked">Locked Vault</option>
                <option value="unlocked">Unlocked</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono-num text-xs font-semibold text-[var(--text-muted)]">
                {filteredStash.length} pieces in wardrobe
              </span>
              <GridSizeToggle value={gridDensity} onChange={setGridDensity} />
            </div>
          </div>

          {filteredStash.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-card)] py-10 text-center">
              <p className="font-display text-base font-bold text-[var(--text-ink)]">
                No items match this filter
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Complete Styling &amp; Curation Missions or design custom pieces to grow your wardrobe.
              </p>
            </div>
          ) : (
            <div
              className={
                gridDensity === 'lg'
                  ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4'
                  : gridDensity === 'sm'
                    ? 'grid grid-cols-4 gap-1.5 sm:grid-cols-5 md:grid-cols-6'
                    : 'grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5'
              }
            >
              {filteredStash.map((owned) => {
                const cat = getCatalogItem(owned.catalogId);
                const inRoom = roomSlotIds.has(owned.instanceId);

                const celMaterial = resolveCelMaterial(cat.rarity, true, cat.shader, owned.cardVariant);
                const celSurface = resolveCelSurface(cat.rarity, celMaterial, cat.themeColors);

                return (
                  <FoilCard
                    key={owned.instanceId}
                    rarity={cat.rarity}
                    owned
                    equipped={inRoom}
                    shader={cat.shader}
                    cardVariant={owned.cardVariant}
                    density={gridDensity}
                    accentTheme={cat.themeColors}
                    className="flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onInspectItem(owned);
                      }}
                      className={`relative flex flex-1 flex-col items-center justify-between text-center cursor-pointer ${
                        gridDensity === 'sm' ? 'p-1.5 gap-1' : 'p-2.5 gap-1.5'
                      }`}
                    >
                      <div className="pointer-events-none absolute left-2 top-2 z-20 flex items-center gap-1">
                        {inRoom && (
                          <span className="flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-[var(--cel-ink)] bg-[#15803D] text-white">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                        {owned.locked && (
                          <span
                            title="Protected in Vault"
                            className="flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-[var(--cel-ink)] bg-[#FAF4E6] text-purple-700"
                          >
                            <Lock className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>

                      <div
                        className={`cel-box-art-stage flex w-full items-center justify-center ${
                          gridDensity === 'lg'
                            ? 'h-28'
                            : gridDensity === 'sm'
                              ? 'h-14'
                              : 'h-22'
                        }`}
                      >
                        <ItemIllustration
                          item={cat}
                          size={gridDensity === 'lg' ? 96 : gridDensity === 'sm' ? 48 : 76}
                        />
                      </div>

                      <div className="flex w-full flex-col items-center gap-1">
                        {showItemNames && (
                          <h3
                            className={`font-display w-full px-0.5 font-black leading-tight ${
                              gridDensity === 'sm' ? 'text-[9.5px]' : 'text-xs'
                            }`}
                            style={{ color: celSurface.titleColor }}
                          >
                            {cat.name}
                          </h3>
                        )}
                        <CelStatPill
                          rarity={cat.rarity}
                          owned
                          shader={cat.shader}
                          cardVariant={owned.cardVariant}
                          accentTheme={cat.themeColors}
                          size="xs"
                          label={
                            gridDensity === 'sm'
                              ? `+${cat.stats.stylePower}`
                              : `+${cat.stats.stylePower} Style`
                          }
                        />
                      </div>
                    </button>
                  </FoilCard>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
