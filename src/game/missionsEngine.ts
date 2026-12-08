import {
  ALL_CATALOG_ITEMS,
  COLLECTION_SETS,
  createOwnedItem,
  getAllEquippedIdSet,
  getCatalogItem,
  RARITY_META,
  SERIES_CATALOG,
  SERIES_GRAND_PRIZE_ID,
} from './itemEngine';
import {
  HOBBY_UNLOCK_MISSIONS,
  HobbyUnlockMission,
  isHobbySeries,
} from './hobbySeriesKit';
import {
  AvatarPoseId,
  CatalogItem,
  CollectionId,
  CuratedDisplayCollection,
  EquippedSlots,
  ItemCategory,
  OwnedItem,
  Rarity,
  SaveState,
} from './types';

export interface AvatarPoseDef {
  id: AvatarPoseId;
  label: string;
  shortLabel: string;
  unlockLevel: number;
  description: string;
}

export const AVATAR_POSE_CATALOG: AvatarPoseDef[] = [
  {
    id: 'classic',
    label: 'Classic Stand',
    shortLabel: 'Classic',
    unlockLevel: 0,
    description: 'Poised signature boutique stance with balanced silhouette.',
  },
  {
    id: 'cuteTilt',
    label: 'Sweet Tilt',
    shortLabel: 'Tilt',
    unlockLevel: 0,
    description: 'Playful head tilt with soft lean — perfect for close-up portraits.',
  },
  {
    id: 'wave',
    label: 'Friendly Wave',
    shortLabel: 'Wave',
    unlockLevel: 0,
    description: 'Cheerful greeting stance with an airy raised wave.',
  },
  {
    id: 'runway',
    label: 'Runway Strut',
    shortLabel: 'Runway',
    unlockLevel: 3,
    description: 'Editorial contrapposto lean unlocked at Studio Lv.3.',
  },
  {
    id: 'handOnHip',
    label: 'Sassy Hip',
    shortLabel: 'Sassy',
    unlockLevel: 6,
    description: 'Confident hip-pop lookbook pose unlocked at Studio Lv.6.',
  },
  {
    id: 'dreamyFloat',
    label: 'Dreamy Float',
    shortLabel: 'Float',
    unlockLevel: 8,
    description: 'Ethereal levitating aura pose unlocked at Studio Lv.8.',
  },
];

export function isPoseUnlocked(poseId: AvatarPoseId, studioLevel: number): boolean {
  const def = AVATAR_POSE_CATALOG.find((p) => p.id === poseId);
  return !def || studioLevel >= def.unlockLevel;
}

export const MAX_CURATED_COLLECTIONS = 8;

/** Multi-duplicate trade meter targets (harder, slow-burn economy) */
export const DUP_TOKEN_TARGET = 8; // 8 common duplicates -> 1 Arcade Token
export const DUP_SWAP_TARGET = 5; // 5 common duplicates -> 1 Guaranteed Missing Piece Swap
export const DUP_TICKET_TARGET = 4; // 4 common duplicates -> 1 Raffle Ticket

export function getDuplicateShardValue(rarity: Rarity): number {
  switch (rarity) {
    case 'mythic':
      return 4;
    case 'epic':
      return 3;
    case 'rare':
      return 2;
    case 'uncommon':
    case 'common':
    default:
      return 1;
  }
}

const RARITY_RANK: Record<Rarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  mythic: 4,
};

// ============================================================================
// 0. PROGRESSIVE LEVEL REVEAL SYSTEM (Slow One-Feature-Per-Level Rollout Lv.0-10)
// ============================================================================

export const COLLECTION_UNLOCK_LEVEL: Record<CollectionId, number> = {
  everydayBasics: 0,
  loungeIntimates: 1,
  cozyCafe: 2,
  fairycoreMushroom: 3,
  nostalgia90s: 4,
  kawaiiStreet: 5,
  spaceAge: 6,
  witchyThrift: 7,
  grandCouture: 9,
  thriftVault: 1,
};

/**
 * Series Completion Pack Gating:
 * Higher-tier series packs remain LOCKED until you collect 100% of their prerequisite series!
 * Completing a series awards its exclusive Mythic Grand Prize AND unlocks the next pack(s).
 */
export const SERIES_PREREQUISITE: Partial<Record<CollectionId, CollectionId>> = {
  loungeIntimates: 'everydayBasics',
  cozyCafe: 'everydayBasics',
  fairycoreMushroom: 'loungeIntimates',
  nostalgia90s: 'cozyCafe',
  kawaiiStreet: 'fairycoreMushroom',
  spaceAge: 'nostalgia90s',
  witchyThrift: 'kawaiiStreet',
  grandCouture: 'witchyThrift',
};

export interface SeriesCompletionInfo {
  collectionId: CollectionId;
  regularItems: CatalogItem[];
  foundCount: number;
  totalCount: number;
  pct: number;
  isComplete: boolean;
  grandPrizeItem: CatalogItem | null;
  isGrandPrizeClaimed: boolean;
  prerequisiteId: CollectionId | null;
  prerequisiteName: string | null;
  prerequisiteFoundCount: number;
  prerequisiteTotalCount: number;
  isPrerequisiteComplete: boolean;
  isUnlocked: boolean;
}

export function getSeriesRegularItems(seriesOrCollectionId: string): CatalogItem[] {
  const seriesBucket = SERIES_CATALOG.bySeriesId.get(seriesOrCollectionId);
  if (seriesBucket) {
    return seriesBucket.items.map((it) => getCatalogItem(it.catalogId));
  }
  return ALL_CATALOG_ITEMS.filter(
    (it) =>
      it.collectionId === seriesOrCollectionId &&
      !it.vaultMonth &&
      !it.isSeriesGrandPrize &&
      !it.catalogId.startsWith('atelier_') &&
      !(it.seriesId && isHobbySeries(it.seriesId))
  );
}

export function getSeriesGrandPrizeItem(seriesOrCollectionId: string): CatalogItem | null {
  const seriesBucket = SERIES_CATALOG.bySeriesId.get(seriesOrCollectionId);
  if (seriesBucket?.grandPrize) {
    return getCatalogItem(seriesBucket.grandPrize.catalogId);
  }
  const prizeId = SERIES_GRAND_PRIZE_ID[seriesOrCollectionId as CollectionId];
  if (!prizeId) return null;
  const match = ALL_CATALOG_ITEMS.find((it) => it.catalogId === prizeId);
  return match ?? getCatalogItem(prizeId);
}

export function isSeriesCompleted(
  seriesOrCollectionId: string,
  discoveredSet: Set<string>
): boolean {
  const regular = getSeriesRegularItems(seriesOrCollectionId);
  if (regular.length === 0) return false;
  return regular.every((it) => discoveredSet.has(it.catalogId));
}

export function getSeriesCompletionInfo(
  seriesOrCollectionId: string,
  discoveredSet: Set<string>,
  claimedGrandPrizeIds: string[] = []
): SeriesCompletionInfo {
  const regularItems = getSeriesRegularItems(seriesOrCollectionId);
  const foundCount = regularItems.reduce(
    (acc, it) => acc + (discoveredSet.has(it.catalogId) ? 1 : 0),
    0
  );
  const totalCount = regularItems.length;
  const pct = totalCount > 0 ? Math.round((foundCount / totalCount) * 100) : 0;
  const isComplete = totalCount > 0 && foundCount >= totalCount;

  const grandPrizeItem = getSeriesGrandPrizeItem(seriesOrCollectionId);
  const isGrandPrizeClaimed =
    claimedGrandPrizeIds.includes(seriesOrCollectionId) ||
    Boolean(grandPrizeItem && discoveredSet.has(grandPrizeItem.catalogId));

  const prerequisiteId = SERIES_PREREQUISITE[seriesOrCollectionId as CollectionId] ?? null;
  let prerequisiteName: string | null = null;
  let prerequisiteFoundCount = 0;
  let prerequisiteTotalCount = 0;
  let isPrerequisiteComplete = true;

  if (prerequisiteId) {
    prerequisiteName =
      COLLECTION_SETS.find((c) => c.id === prerequisiteId)?.name ?? prerequisiteId;
    const prereqItems = getSeriesRegularItems(prerequisiteId);
    prerequisiteTotalCount = prereqItems.length;
    prerequisiteFoundCount = prereqItems.reduce(
      (acc, it) => acc + (discoveredSet.has(it.catalogId) ? 1 : 0),
      0
    );
    isPrerequisiteComplete =
      prerequisiteTotalCount > 0 && prerequisiteFoundCount >= prerequisiteTotalCount;
  }

  const resolvedCollectionId =
    (SERIES_CATALOG.bySeriesId.get(seriesOrCollectionId)?.collectionId as CollectionId | undefined) ??
    (seriesOrCollectionId as CollectionId);

  return {
    collectionId: resolvedCollectionId,
    regularItems,
    foundCount,
    totalCount,
    pct,
    isComplete,
    grandPrizeItem,
    isGrandPrizeClaimed,
    prerequisiteId,
    prerequisiteName,
    prerequisiteFoundCount,
    prerequisiteTotalCount,
    isPrerequisiteComplete,
    isUnlocked: isPrerequisiteComplete,
  };
}

/**
 * Mission Type -> Signature Series Pack Routing:
 * Each mission category specializes in distinct series packs!
 */
export const MISSION_TYPE_SERIES_LINEUP: Record<
  'style' | 'curate' | 'design' | 'duplicates',
  CollectionId[]
> = {
  style: ['everydayBasics', 'cozyCafe', 'nostalgia90s', 'grandCouture'],
  curate: ['loungeIntimates', 'fairycoreMushroom', 'witchyThrift'],
  design: ['kawaiiStreet', 'spaceAge', 'grandCouture'],
  duplicates: ['cozyCafe', 'nostalgia90s', 'kawaiiStreet', 'spaceAge', 'witchyThrift', 'grandCouture'],
};

export function resolveMissionRewardCollection(
  missionType: 'style' | 'curate' | 'design' | 'duplicates',
  discoveredSet: Set<string>,
  studioLevel: number
): CollectionId {
  const lineup = MISSION_TYPE_SERIES_LINEUP[missionType] ?? ['everydayBasics'];
  const unlockedInLineup = lineup.filter((id) =>
    isCollectionUnlocked(id, studioLevel, discoveredSet)
  );
  // Prefer the newest unlocked INCOMPLETE series in this mission category's lineup
  const incompleteInLineup = [...unlockedInLineup]
    .reverse()
    .find((id) => !isSeriesCompleted(id, discoveredSet));
  if (incompleteInLineup) return incompleteInLineup;

  // Otherwise help complete the prerequisite series that unlocks the first locked pack in this category!
  const firstLocked = lineup.find((id) => !isCollectionUnlocked(id, studioLevel, discoveredSet));
  if (firstLocked) {
    let cursor: CollectionId | undefined = SERIES_PREREQUISITE[firstLocked];
    let guard = 0;
    while (cursor && guard < 10) {
      if (isCollectionUnlocked(cursor, studioLevel, discoveredSet) && !isSeriesCompleted(cursor, discoveredSet)) {
        return cursor;
      }
      cursor = SERIES_PREREQUISITE[cursor];
      guard += 1;
    }
  }

  // Fallback to any unlocked incomplete series, or first unlocked in lineup
  const anyUnlockedIncomplete = COLLECTION_SETS.find(
    (c) =>
      isCollectionUnlocked(c.id, studioLevel, discoveredSet) &&
      !isSeriesCompleted(c.id, discoveredSet)
  );
  if (anyUnlockedIncomplete) return anyUnlockedIncomplete.id;
  return unlockedInLineup[unlockedInLineup.length - 1] ?? 'everydayBasics';
}

export const STUDIO_FEATURE_UNLOCKS = {
  huntTab: 1,
  curateTab: 2,
  salonPacks: 2,
  storyMap: 3,
  dollhouse: 4,
  miniPacks: 4,
  luckyWheel: 5,
  petsAndCuriosPacks: 5,
  designTab: 6,
  museumAndCodex: 6,
  clawMachine: 7,
  epicDrops: 7,
  bingoRaffle: 8,
  customDesigner: 9,
  mythicDrops: 10,
} as const;

export type StudioFeatureKey = keyof typeof STUDIO_FEATURE_UNLOCKS;

export const MISSION_TIER_UNLOCK_LEVEL: Record<MissionTier, number> = {
  1: 0,
  2: 2,
  3: 5,
  4: 8,
};

export function isStudioFeatureUnlocked(feature: StudioFeatureKey, studioLevel: number): boolean {
  return studioLevel >= STUDIO_FEATURE_UNLOCKS[feature];
}

export function getCollectionUnlockLevel(collectionId: CollectionId): number {
  return COLLECTION_UNLOCK_LEVEL[collectionId] ?? 0;
}

export function isCollectionUnlocked(
  collectionId: CollectionId,
  studioLevel: number,
  discoveredSet?: Set<string>
): boolean {
  const prereq = SERIES_PREREQUISITE[collectionId];
  if (!prereq) return true;
  if (discoveredSet) {
    return isSeriesCompleted(prereq, discoveredSet);
  }
  return studioLevel >= getCollectionUnlockLevel(collectionId);
}

export function getUnlockedCollections(
  studioLevel: number,
  discoveredSet?: Set<string>
): CollectionId[] {
  return COLLECTION_SETS.filter((c) =>
    isCollectionUnlocked(c.id, studioLevel, discoveredSet)
  ).map((c) => c.id);
}

export function getMaxRarityForStudioLevel(studioLevel: number): Rarity {
  if (studioLevel >= STUDIO_FEATURE_UNLOCKS.mythicDrops) return 'mythic';
  if (studioLevel >= STUDIO_FEATURE_UNLOCKS.epicDrops) return 'epic';
  if (studioLevel >= 3) return 'rare';
  if (studioLevel >= 1) return 'uncommon';
  return 'common';
}

export function getLevelUnlockHighlights(level: number): string[] {
  switch (level) {
    case 0:
      return ['Dress Studio & Starter Closet', 'Everyday Basics Series', 'Starter Missions & Catalog'];
    case 1:
      return ['Hunt Tab: Clara’s Thrift Bins', 'Uncommon Rarity Drops'];
    case 2:
      return ['Curio Tab: Display Galleries', 'Salon Packs & Tier II Missions'];
    case 3:
      return ['Story Tab: Clara’s 6-Chapter Map', 'Duplicate Alchemy & Rare Drops', 'Runway Strut Pose'];
    case 4:
      return ['Dollhouse Tab: Starter Loft', 'Mini Series Foil Packs (Hunt)'];
    case 5:
      return ['Boutique Lucky Wheel', 'Pets & Curios Packs', 'Tier III Missions'];
    case 6:
      return ['Design Tab: Dye & Trim Atelier', 'Museum Wing, Codex & Sassy Pose'];
    case 7:
      return ['Arcade Claw Machine (Hunt)', 'Epic Rarity Drops'];
    case 8:
      return ['Collector Bingo & Raffle Drum', 'Dreamy Float Pose & Tier IV'];
    case 9:
      return ['Custom Garment Designer', 'Grand Couture Series'];
    case 10:
    default:
      return ['Mythic Rarity & 24K Foil Chases', 'Grand Archivist Chests'];
  }
}

const RARITY_CURATION_POINTS: Record<Rarity, number> = {
  common: 12,
  uncommon: 24,
  rare: 42,
  epic: 78,
  mythic: 145,
};

// ============================================================================
// 1. PURE COLLECTION CURATION ANALYZER (Zero Economy / Currency)
// ============================================================================

export interface CuratedCollectionAnalysis {
  itemCount: number;
  uniqueCount: number;
  wearableCount: number;
  accessoryCount: number;
  petCount: number;
  trinketCount: number;
  salonCount: number;
  dominantCollectionId: CollectionId | null;
  dominantCollectionName: string | null;
  dominantCount: number;
  coherencePct: number; // 0..100 aesthetic alignment
  categoryCount: number;
  paletteSwatches: string[]; // up to 6 dominant hex colors
  hasMuse: boolean;
  curatorScore: number;
  curatorRank: string;
  curationBadges: string[];
  rarityBreakdown: Record<Rarity, number>;
}

export function analyzeCuratedCollection(
  display: CuratedDisplayCollection | null | undefined,
  inventory: OwnedItem[]
): CuratedCollectionAnalysis {
  const emptyRarity: Record<Rarity, number> = {
    common: 0,
    uncommon: 0,
    rare: 0,
    epic: 0,
    mythic: 0,
  };

  if (!display) {
    return {
      itemCount: 0,
      uniqueCount: 0,
      wearableCount: 0,
      accessoryCount: 0,
      petCount: 0,
      trinketCount: 0,
      salonCount: 0,
      dominantCollectionId: null,
      dominantCollectionName: null,
      dominantCount: 0,
      coherencePct: 0,
      categoryCount: 0,
      paletteSwatches: [],
      hasMuse: false,
      curatorScore: 0,
      curatorRank: 'Empty Gallery',
      curationBadges: [],
      rarityBreakdown: emptyRarity,
    };
  }

  const byId = new Map<string, OwnedItem>();
  for (const it of inventory) byId.set(it.instanceId, it);

  const seenCatalogIds = new Set<string>();
  const categories = new Set<ItemCategory>();
  const collectionCounts = new Map<CollectionId, number>();
  const swatches: string[] = [];
  const rarityBreakdown: Record<Rarity, number> = { ...emptyRarity };

  let itemCount = 0;
  let wearableCount = 0;
  let accessoryCount = 0;
  let petCount = 0;
  let trinketCount = 0;
  let salonCount = 0;
  let baseScore = 0;

  for (const instId of display.slots) {
    if (!instId) continue;
    const owned = byId.get(instId);
    if (!owned) continue;
    const cat = getCatalogItem(owned.catalogId);
    itemCount += 1;
    const isDuplicate = seenCatalogIds.has(cat.catalogId);
    seenCatalogIds.add(cat.catalogId);
    categories.add(cat.category);
    rarityBreakdown[cat.rarity] += 1;

    collectionCounts.set(cat.collectionId, (collectionCounts.get(cat.collectionId) ?? 0) + 1);

    if (cat.category === 'trinket' || cat.isDisplayOnly) {
      trinketCount += 1;
    } else if (cat.category === 'plushie') {
      petCount += 1;
    } else if (cat.category === 'hair' || cat.category === 'beauty') {
      salonCount += 1;
    } else if (
      cat.category === 'top' ||
      cat.category === 'bottom' ||
      cat.category === 'fullBody' ||
      cat.category === 'shoes'
    ) {
      wearableCount += 1;
    } else {
      accessoryCount += 1;
    }

    const swatchHex = owned.customDyeHex || cat.palette?.primary;
    if (swatchHex && !swatches.includes(swatchHex) && swatches.length < 6) {
      swatches.push(swatchHex);
    }

    const uniqueMult = isDuplicate ? 0.45 : 1;
    const customMult =
      owned.customDyeHex ||
      (owned.fabricStamp && owned.fabricStamp !== 'none') ||
      (owned.craftTrim && owned.craftTrim !== 'none') ||
      owned.catalogId.startsWith('atelier_')
        ? 1.2
        : 1;

    baseScore += Math.round(RARITY_CURATION_POINTS[cat.rarity] * uniqueMult * customMult);
  }

  let dominantCollectionId: CollectionId | null = null;
  let dominantCount = 0;
  collectionCounts.forEach((count, cid) => {
    if (count > dominantCount) {
      dominantCount = count;
      dominantCollectionId = cid;
    }
  });

  const dominantMeta = dominantCollectionId
    ? COLLECTION_SETS.find((c) => c.id === dominantCollectionId) ?? null
    : null;

  const coherencePct = itemCount > 0 ? Math.round((dominantCount / itemCount) * 100) : 0;
  const hasMuse = Boolean(display.museSnapshot);

  // Harmony & completeness bonuses
  let bonusMultiplier = 1;
  if (itemCount >= 3 && coherencePct >= 65) bonusMultiplier += 0.2;
  if (itemCount >= 6 && categories.size >= 4) bonusMultiplier += 0.15;
  if (hasMuse) bonusMultiplier += 0.15;

  const curatorScore = Math.round(baseScore * bonusMultiplier);

  const curationBadges: string[] = [];
  if (itemCount >= 3 && coherencePct >= 75 && dominantMeta) {
    curationBadges.push(`${dominantMeta.name} Cohesive`);
  }
  if (wearableCount >= 2 && accessoryCount >= 1) {
    curationBadges.push('Complete Capsule');
  }
  if (hasMuse) {
    curationBadges.push('Muse Featured');
  }
  if (petCount >= 1 && trinketCount >= 1) {
    curationBadges.push('Curio & Companion');
  }
  if (rarityBreakdown.epic + rarityBreakdown.mythic >= 2) {
    curationBadges.push('Grail Showcase');
  }

  const curatorRank =
    itemCount === 0
      ? 'Empty Gallery'
      : curatorScore >= 700
        ? 'Grand Archivist'
        : curatorScore >= 420
          ? 'Museum Director'
          : curatorScore >= 220
            ? 'Editorial Curator'
            : curatorScore >= 95
              ? 'Style Tastemaker'
              : 'Gallery Debut';

  return {
    itemCount,
    uniqueCount: seenCatalogIds.size,
    wearableCount,
    accessoryCount,
    petCount,
    trinketCount,
    salonCount,
    dominantCollectionId,
    dominantCollectionName: dominantMeta?.name ?? null,
    dominantCount,
    coherencePct,
    categoryCount: categories.size,
    paletteSwatches: swatches,
    hasMuse,
    curatorScore,
    curatorRank,
    curationBadges,
    rarityBreakdown,
  };
}

// ============================================================================
// 2. REWARD PACK SPEC & SMART UNOWNED COLLECTIBLE ROLLER
// ============================================================================

export type MissionRewardPool =
  | 'fashion'
  | 'accessories'
  | 'salon'
  | 'petsAndCurios'
  | 'mixed'
  | 'collection';

export interface MissionRewardPackSpec {
  packTitle: string;
  packSubtitle: string;
  count: number; // 2..4 items
  pool: MissionRewardPool;
  minRarity?: Rarity;
  collectionId?: CollectionId;
  /** Optional per-slot category guarantees (e.g. [['top', 'fullBody'], ['bottom', 'shoes']]) */
  guaranteedCategories?: ItemCategory[][];
  /** Starter pack rule: strictly Commons only, with a ~35% chance for at most 1 Rare on the final card */
  starterCommonsWithRareChance?: boolean;
}

const WEARABLE_CATEGORIES: ItemCategory[] = [
  'top',
  'bottom',
  'fullBody',
  'shoes',
  'hat',
  'eyewear',
  'bag',
  'jewelry',
  'aura',
];

const ACCESSORY_CATEGORIES: ItemCategory[] = [
  'hat',
  'eyewear',
  'bag',
  'jewelry',
  'aura',
  'plushie',
];

export interface PlayerLuckInfo {
  /** Combined luck percentage (0.0 to 50.0), grows with level, play, series & foil upgrades */
  totalLuckPct: number;
  /** Maximum Luck cap */
  maxLuckPct: number;
  /** Portion contributed by Studio Level (0 to 22) */
  levelBonusPct: number;
  /** Portion contributed by playing (packs, missions, discoveries; 0 to 15) */
  playBonusPct: number;
  /** Portion contributed by completed Series Collections (+2% each, up to +10%) */
  seriesBonusPct: number;
  /** Portion contributed by equipped Foil/Holo/Rare gear & Duplicate Fusions (up to +8%) */
  styleAndFoilBonusPct: number;
  /** Concrete gameplay effect: +% extra chance for Rare/Epic/Mythic pulls */
  rareOddsBoostPct: number;
  /** Concrete gameplay effect: -% reduced duplicate chance in packs */
  dupReductionPct: number;
  /** Concrete gameplay effect: % chance for pulled cards to sparkle with Foil/Holo finish */
  foilChancePct: number;
  /** Normalized 0..1 factor for smooth weight interpolation */
  luckFactor: number;
  /** Progress 0..100 toward max luck cap */
  luckBarPct: number;
  /** Compact tier badge */
  tierLabel: string;
}

const LEVEL_LUCK_PCT: Record<number, number> = {
  0: 0,
  1: 1,
  2: 2.5,
  3: 4.5,
  4: 7,
  5: 10,
  6: 13,
  7: 16,
  8: 19,
  9: 21,
  10: 24,
};

export function computePlayerLuckInfo(save: SaveState): PlayerLuckInfo {
  const levelInfo = computeStudioLevelInfo(save);
  const levelBonusPct = LEVEL_LUCK_PCT[levelInfo.level] ?? 22;

  const playActions =
    (save.stats?.boxesOpened ?? 0) +
    (save.completedStylingBriefs ?? 0) * 2 +
    (save.completedCurationChallenges ?? 0) * 2 +
    (save.claimedMissionIds ?? []).length * 2 +
    Math.floor((save.discoveredIds?.length ?? 0) * 0.25);

  const rawPlayBonus = playActions > 0 ? Math.pow(playActions, 0.5) * 0.75 : 0;
  const playBonusPct = Math.min(15, Math.round(rawPlayBonus * 10) / 10);

  const discoveredSet = new Set(save.discoveredIds ?? []);
  const completedSeriesCount = COLLECTION_SETS.filter((c) =>
    isSeriesCompleted(c.id, discoveredSet)
  ).length;
  const seriesBonusPct = Math.min(10, completedSeriesCount * 2);

  const equippedIds = getAllEquippedIdSet(save.equipped);
  let equippedFoilOrHigh = 0;
  for (const it of save.inventory) {
    if (!equippedIds.has(it.instanceId)) continue;
    if (it.cardVariant && it.cardVariant !== 'standard') equippedFoilOrHigh += 1;
    else if (it.catalogId && ['rare', 'epic', 'mythic'].includes(getCatalogItem(it.catalogId).rarity)) {
      equippedFoilOrHigh += 0.5;
    }
  }
  const fusionBonus = (save.duplicateFusionsCount ?? 0) * 0.5;
  const styleAndFoilBonusPct = Math.min(
    8,
    Math.round((equippedFoilOrHigh * 0.6 + fusionBonus) * 10) / 10
  );

  const maxLuckPct = 50;
  const totalLuckPct = Math.min(
    maxLuckPct,
    Math.round((levelBonusPct + playBonusPct + seriesBonusPct + styleAndFoilBonusPct) * 10) / 10
  );
  const luckFactor = Math.max(0, Math.min(1, totalLuckPct / maxLuckPct));
  const luckBarPct = Math.round(luckFactor * 100);

  const rareOddsBoostPct = Math.round(luckFactor * 42);
  const dupReductionPct = Math.round(luckFactor * 18);
  const foilChancePct = Math.round(6 + luckFactor * 28);

  const tierLabel =
    totalLuckPct >= 40
      ? 'Radiant'
      : totalLuckPct >= 28
        ? 'Prism'
        : totalLuckPct >= 18
          ? 'Gilded'
          : totalLuckPct >= 9
            ? 'Charmed'
            : totalLuckPct >= 2
              ? 'Spark'
              : 'Fresh';

  return {
    totalLuckPct,
    maxLuckPct,
    levelBonusPct,
    playBonusPct,
    seriesBonusPct,
    styleAndFoilBonusPct,
    rareOddsBoostPct,
    dupReductionPct,
    foilChancePct,
    luckFactor,
    luckBarPct,
    tierLabel,
  };
}

// ============================================================================
// DUPLICATE GAMEPLAY ENGINE (Fuse 2 -> Foil Upgrade & Swap 3 -> Missing Card)
// ============================================================================

export type CardVariant = 'standard' | 'reverseFoil' | 'holo' | 'goldPlated';

export const NEXT_VARIANT_TIER: Record<CardVariant, CardVariant | null> = {
  standard: 'reverseFoil',
  reverseFoil: 'holo',
  holo: 'goldPlated',
  goldPlated: null,
};

export interface DuplicateGroup {
  catalogId: string;
  item: CatalogItem;
  totalCount: number;
  spareInstances: OwnedItem[];
  primaryInstance: OwnedItem;
  canFuse: boolean;
  nextVariant: CardVariant | null;
}

export interface DuplicateSummary {
  groups: DuplicateGroup[];
  totalSpareDuplicates: number;
  fusableGroups: DuplicateGroup[];
  canSwapForMissing: boolean;
  hasMissingUnlockedItem: boolean;
  foilOwnedCount: number;
}

export function getDuplicateSummary(
  inventory: OwnedItem[],
  equipped: EquippedSlots,
  discoveredIds: string[] = [],
  studioLevel = 0
): DuplicateSummary {
  const equippedSet = getAllEquippedIdSet(equipped);
  const byCatalog = new Map<string, OwnedItem[]>();
  let foilOwnedCount = 0;

  for (const owned of inventory) {
    if (owned.cardVariant && owned.cardVariant !== 'standard') foilOwnedCount += 1;
    const list = byCatalog.get(owned.catalogId) ?? [];
    list.push(owned);
    byCatalog.set(owned.catalogId, list);
  }

  const variantRank: Record<CardVariant, number> = {
    standard: 0,
    reverseFoil: 1,
    holo: 2,
    goldPlated: 3,
  };

  const groups: DuplicateGroup[] = [];
  let totalSpareDuplicates = 0;

  for (const [catalogId, list] of byCatalog.entries()) {
    if (list.length < 2) continue;
    // Pick best copy (equipped first, then highest variant/grade) as primary to keep/upgrade
    const sorted = [...list].sort((a, b) => {
      const aEq = equippedSet.has(a.instanceId) ? 1 : 0;
      const bEq = equippedSet.has(b.instanceId) ? 1 : 0;
      if (aEq !== bEq) return bEq - aEq;
      const aVar = variantRank[(a.cardVariant ?? 'standard') as CardVariant] ?? 0;
      const bVar = variantRank[(b.cardVariant ?? 'standard') as CardVariant] ?? 0;
      if (aVar !== bVar) return bVar - aVar;
      return (b.slabGrade ?? 0) - (a.slabGrade ?? 0);
    });
    const primaryInstance = sorted[0];
    const spareInstances = sorted.slice(1).filter((it) => !equippedSet.has(it.instanceId));
    if (spareInstances.length === 0) continue;

    const currentVariant = (primaryInstance.cardVariant ?? 'standard') as CardVariant;
    const nextVariant = NEXT_VARIANT_TIER[currentVariant];
    const canFuse = Boolean(nextVariant) && spareInstances.length >= 1;

    totalSpareDuplicates += spareInstances.length;
    groups.push({
      catalogId,
      item: getCatalogItem(catalogId),
      totalCount: list.length,
      spareInstances,
      primaryInstance,
      canFuse,
      nextVariant,
    });
  }

  groups.sort((a, b) => {
    if (a.canFuse !== b.canFuse) return a.canFuse ? -1 : 1;
    return b.spareInstances.length - a.spareInstances.length;
  });

  const discoveredSet = new Set(discoveredIds);
  const hasMissingUnlockedItem = COLLECTION_SETS.some((col) => {
    if (!isCollectionUnlocked(col.id, studioLevel, discoveredSet)) return false;
    return getSeriesRegularItems(col.id).some((it) => !discoveredSet.has(it.catalogId));
  });

  return {
    groups,
    totalSpareDuplicates,
    fusableGroups: groups.filter((g) => g.canFuse),
    canSwapForMissing: totalSpareDuplicates >= DUP_SWAP_TARGET && hasMissingUnlockedItem,
    hasMissingUnlockedItem,
    foilOwnedCount,
  };
}

export function rollMissingItemFromUnlockedSeries(
  discoveredIds: string[],
  studioLevel: number
): OwnedItem | null {
  const discoveredSet = new Set(discoveredIds);
  // Prefer the earliest unlocked incomplete series so swaps directly help unlock the next pack!
  for (const col of COLLECTION_SETS) {
    if (!isCollectionUnlocked(col.id, studioLevel, discoveredSet)) continue;
    const missing = getSeriesRegularItems(col.id).filter(
      (it) => !discoveredSet.has(it.catalogId)
    );
    if (missing.length > 0) {
      const picked = missing[Math.floor(Math.random() * missing.length)];
      return createOwnedItem(picked.catalogId, 'Duplicate Swap');
    }
  }
  return null;
}

export function rollMissionRewardPack(
  spec: MissionRewardPackSpec,
  discoveredIds: string[],
  luckInfo?: PlayerLuckInfo,
  studioLevel = 0
): OwnedItem[] {
  const discovered = new Set(discoveredIds);
  const maxLevelRarity = getMaxRarityForStudioLevel(studioLevel);
  const maxRankForLevel = RARITY_RANK[maxLevelRarity];
  const requestedMinRank = spec.minRarity ? RARITY_RANK[spec.minRarity] : 0;
  const effectiveMinRank = Math.min(requestedMinRank, maxRankForLevel);
  const luck = luckInfo?.luckFactor ?? 0;

  const filterPool = (
    strictCollection: boolean,
    strictLevelUnlock: boolean,
    strictRarity: boolean
  ): CatalogItem[] => {
    return ALL_CATALOG_ITEMS.filter((item) => {
      if (item.catalogId.startsWith('atelier_')) return false;
      // Exclusive Series Mythic Grand Prizes NEVER drop randomly from packs!
      if (item.isSeriesGrandPrize) return false;
      // Hobby mini-series items only drop from their dedicated milestone boosters & unlocked blind boxes
      if (item.seriesId && isHobbySeries(item.seriesId)) return false;
      if (item.vaultMonth && studioLevel < STUDIO_FEATURE_UNLOCKS.museumAndCodex) return false;
      if (strictLevelUnlock && !isCollectionUnlocked(item.collectionId, studioLevel, discovered)) {
        return false;
      }
      const itemRank = RARITY_RANK[item.rarity];
      if (strictLevelUnlock && itemRank > maxRankForLevel) return false;
      if (strictRarity && itemRank < effectiveMinRank) return false;
      if (strictCollection && spec.collectionId && item.collectionId !== spec.collectionId) {
        return false;
      }

      switch (spec.pool) {
        case 'fashion':
          return WEARABLE_CATEGORIES.includes(item.category);
        case 'accessories':
          return ACCESSORY_CATEGORIES.includes(item.category);
        case 'salon':
          return Boolean(item.salonRef) || item.category === 'hair' || item.category === 'beauty';
        case 'petsAndCurios':
          return item.category === 'plushie' || item.category === 'trinket' || Boolean(item.isDisplayOnly);
        case 'collection':
          return true;
        case 'mixed':
        default:
          return true;
      }
    });
  };

  let candidates = filterPool(true, true, true);
  if (candidates.length < spec.count) candidates = filterPool(true, true, false);
  if (candidates.length < spec.count) candidates = filterPool(false, true, true);
  if (candidates.length < spec.count) candidates = filterPool(false, true, false);
  if (candidates.length < spec.count) candidates = filterPool(true, false, false);
  if (candidates.length === 0) {
    candidates = ALL_CATALOG_ITEMS.filter(
      (it) => !it.isSeriesGrandPrize && !(it.seriesId && isHobbySeries(it.seriesId))
    );
  }

  const unowned = candidates.filter((c) => !discovered.has(c.catalogId));
  const alreadyOwned = candidates.filter((c) => discovered.has(c.catalogId));
  const chosenIds = new Set<string>();
  const results: OwnedItem[] = [];

  // Slower, harder rarity curve: Commons & Uncommons carry early packs so Rare/Epic/Mythic hits feel earned
  const baseWeightsByRank: Record<number, number> = {
    0: 3.5 - 1.3 * luck, // Common dominates early
    1: 1.45 - 0.3 * luck, // Uncommon
    2: 0.32 + 0.92 * luck, // Rare
    3: 0.08 + 0.62 * luck, // Epic
    4: 0.02 + 0.28 * luck, // Mythic
  };

  // Real duplicate pull rate so Duplicate Trade Meters (8->Token, 5->Swap) matter!
  const baseDupChance =
    studioLevel === 0
      ? alreadyOwned.length >= 2
        ? 0.62
        : alreadyOwned.length === 1
          ? 0.42
          : 0
      : studioLevel <= 2
        ? 0.5
        : studioLevel <= 4
          ? 0.4
          : studioLevel <= 6
            ? 0.3
            : 0.22;
  const effectiveDupChance = Math.max(0.1, baseDupChance - luck * 0.14);

  const starterRareSlot =
    spec.starterCommonsWithRareChance && studioLevel >= 3 && Math.random() < 0.2
      ? spec.count - 1
      : -1;

  for (let i = 0; i < spec.count; i++) {
    const slotCategories = spec.guaranteedCategories?.[i];
    const matchesSlot = (c: CatalogItem) =>
      !slotCategories || slotCategories.length === 0 || slotCategories.includes(c.category);

    const targetStarterRarity: Rarity | null = spec.starterCommonsWithRareChance
      ? i === starterRareSlot
        ? 'rare'
        : studioLevel === 0
          ? 'common'
          : null
      : null;

    const matchesRarity = (c: CatalogItem) =>
      targetStarterRarity === null || c.rarity === targetStarterRarity;

    const ownedSlotPool = alreadyOwned.filter(
      (c) => !chosenIds.has(c.catalogId) && matchesSlot(c) && matchesRarity(c)
    );
    const ownedAnyPool = alreadyOwned.filter(
      (c) => !chosenIds.has(c.catalogId) && matchesRarity(c)
    );
    const freshSlotPool = unowned.filter(
      (c) => !chosenIds.has(c.catalogId) && matchesSlot(c) && matchesRarity(c)
    );
    const fallbackSlotPool = candidates.filter(
      (c) => !chosenIds.has(c.catalogId) && matchesSlot(c) && matchesRarity(c)
    );
    const freshRarityPool = unowned.filter(
      (c) => !chosenIds.has(c.catalogId) && matchesRarity(c)
    );
    const fallbackRarityPool = candidates.filter(
      (c) => !chosenIds.has(c.catalogId) && matchesRarity(c)
    );
    const freshPool = unowned.filter((c) => !chosenIds.has(c.catalogId));
    const fallbackPool = candidates.filter((c) => !chosenIds.has(c.catalogId));

    // Decide naturally whether this slot yields a duplicate (never roll duplicates on starter packs
    // or during the player's first 4 discoveries so early mission slots are always achievable)
    const allowDuplicateRoll = !spec.starterCommonsWithRareChance && discovered.size >= 4;
    const shouldRollDuplicate =
      allowDuplicateRoll &&
      discovered.size > 0 &&
      (ownedSlotPool.length > 0 || ownedAnyPool.length > 0) &&
      Math.random() < effectiveDupChance;

    let activePool: CatalogItem[];
    if (shouldRollDuplicate) {
      activePool = ownedSlotPool.length > 0 ? ownedSlotPool : ownedAnyPool;
    } else {
      activePool =
        freshSlotPool.length > 0
          ? freshSlotPool
          : fallbackSlotPool.length > 0
            ? fallbackSlotPool
            : freshRarityPool.length > 0
              ? freshRarityPool
              : fallbackRarityPool.length > 0
                ? fallbackRarityPool
                : freshPool.length > 0
                  ? freshPool
                  : fallbackPool.length > 0
                    ? fallbackPool
                    : candidates;
    }

    const isFinalHitSlot = i === spec.count - 1 && spec.count >= 2;
    const weighted = activePool.map((item) => {
      const rank = RARITY_RANK[item.rarity];
      let w = baseWeightsByRank[rank] ?? 1;
      if (isFinalHitSlot && !spec.starterCommonsWithRareChance) {
        if (rank >= 3) {
          w *= 1.25 + 0.8 * luck;
        } else if (rank === 2) {
          w *= 1.2 + 0.4 * luck;
        } else if (rank === 0) {
          w *= 0.78 - 0.2 * luck;
        }
      }
      return { item, w: Math.max(0.02, w) };
    });

    const totalWeight = weighted.reduce((sum, entry) => sum + entry.w, 0);
    let r = Math.random() * totalWeight;
    let picked = weighted[0].item;
    for (const entry of weighted) {
      r -= entry.w;
      if (r <= 0) {
        picked = entry.item;
        break;
      }
    }

    chosenIds.add(picked.catalogId);
    const owned = createOwnedItem(picked.catalogId, spec.packTitle);

    // Card foil finishes also reveal progressively (Reverse-Foil Lv.3+, Holo Lv.4+, Gold Lv.6+)
    if (
      !spec.starterCommonsWithRareChance &&
      studioLevel >= 3 &&
      (!owned.cardVariant || owned.cardVariant === 'standard')
    ) {
      const finishRoll = Math.random();
      if (studioLevel >= 6 && finishRoll < 0.015 + 0.05 * luck * luck) {
        owned.cardVariant = 'goldPlated';
      } else if (studioLevel >= 4 && finishRoll < 0.035 + 0.12 * luck) {
        owned.cardVariant = 'holo';
      } else if (finishRoll < 0.07 + 0.18 * luck) {
        owned.cardVariant = 'reverseFoil';
      }
    }

    owned.provenance = {
      acquiredDate: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      acquisitionSource: 'Vault Archive',
      pricePaid: 'Earned Reward',
      note: `Earned from ${spec.packTitle}`,
    };
    results.push(owned);
  }

  return results;
}

// ============================================================================
// 3. ZERO-CURRENCY STUDIO LEVELS & CURATOR PROGRESSION (Starts at 0 Clothes!)
// ============================================================================

export interface StudioLevelDef {
  level: number;
  title: string;
  chapterLabel: string;
  subtitle: string;
  minPoints: number;
  accentColor: string;
  reward?: MissionRewardPackSpec;
}

export const STUDIO_LEVELS: StudioLevelDef[] = [
  {
    level: 0,
    title: 'Blank Canvas',
    chapterLabel: 'Lv.0',
    subtitle: 'Style your doll and finish starter tasks to begin your Everyday Basics collection.',
    minPoints: 0,
    accentColor: '#475569',
  },
  {
    level: 1,
    title: 'Thrift Scout',
    chapterLabel: 'Lv.1',
    subtitle: 'Unlocks the Hunt tab with Clara’s Thrift Bins and Uncommon drops.',
    minPoints: 55,
    accentColor: '#0F766E',
    reward: {
      packTitle: 'Lv.1 Thrift Scout Pack',
      packSubtitle: '1 Uncommon-eligible pull',
      count: 1,
      pool: 'fashion',
      collectionId: 'everydayBasics',
    },
  },
  {
    level: 2,
    title: 'Curio Keeper',
    chapterLabel: 'Lv.2',
    subtitle: 'Unlocks the Curio Display Gallery tab, Salon Packs, and Tier II Missions.',
    minPoints: 145,
    accentColor: '#4F46E5',
    reward: {
      packTitle: 'Lv.2 Curio Pack',
      packSubtitle: '1 salon or fashion pull',
      count: 1,
      pool: 'salon',
      minRarity: 'uncommon',
    },
  },
  {
    level: 3,
    title: 'Archive Seeker',
    chapterLabel: 'Lv.3',
    subtitle: 'Unlocks Grandma Clara’s Story Map, Duplicate Alchemy, Rare drops & Runway pose.',
    minPoints: 285,
    accentColor: '#9333EA',
    reward: {
      packTitle: 'Lv.3 Story Archive Pack',
      packSubtitle: '1 Uncommon+ fashion pull',
      count: 1,
      pool: 'fashion',
      minRarity: 'uncommon',
    },
  },
  {
    level: 4,
    title: 'Dollhouse Keeper',
    chapterLabel: 'Lv.4',
    subtitle: 'Unlocks the Dollhouse tab and Mini Series Foil Packs in Hunt.',
    minPoints: 480,
    accentColor: '#26676C',
    reward: {
      packTitle: 'Lv.4 Loft Warmup Pack',
      packSubtitle: '1 Rare-eligible pull',
      count: 1,
      pool: 'mixed',
      minRarity: 'uncommon',
    },
  },
  {
    level: 5,
    title: 'Wheel Stylist',
    chapterLabel: 'Lv.5',
    subtitle: 'Unlocks the Boutique Lucky Wheel, Pets & Curios packs, and Tier III Missions.',
    minPoints: 740,
    accentColor: '#0EA5E9',
    reward: {
      packTitle: 'Lv.5 Curio & Pet Pack',
      packSubtitle: '2 fashion & curio pulls',
      count: 2,
      pool: 'mixed',
      minRarity: 'uncommon',
      guaranteedCategories: [
        ['top', 'fullBody', 'shoes'],
        ['plushie', 'trinket'],
      ],
    },
  },
  {
    level: 6,
    title: 'Atelier Crafter',
    chapterLabel: 'Lv.6',
    subtitle: 'Unlocks the Design tab (Dye & Trim Atelier), Museum Wing, Codex & Sassy pose.',
    minPoints: 1080,
    accentColor: '#7C3AED',
    reward: {
      packTitle: 'Lv.6 Atelier Pack',
      packSubtitle: '2 Rare-eligible pulls',
      count: 2,
      pool: 'fashion',
      minRarity: 'rare',
    },
  },
  {
    level: 7,
    title: 'Arcade Hunter',
    chapterLabel: 'Lv.7',
    subtitle: 'Unlocks the Arcade Claw Machine in Hunt and Epic rarity drops.',
    minPoints: 1520,
    accentColor: '#D97706',
    reward: {
      packTitle: 'Lv.7 Arcade Prize Pack',
      packSubtitle: '2 Rare+ pulls',
      count: 2,
      pool: 'mixed',
      minRarity: 'rare',
    },
  },
  {
    level: 8,
    title: 'Bingo Curator',
    chapterLabel: 'Lv.8',
    subtitle: 'Unlocks Collector Bingo, the Lucky Raffle Drum, Float pose & Tier IV Missions.',
    minPoints: 2080,
    accentColor: '#059669',
    reward: {
      packTitle: 'Lv.8 Curator Salon Pack',
      packSubtitle: '2 Rare+ salon pulls',
      count: 2,
      pool: 'salon',
      minRarity: 'rare',
    },
  },
  {
    level: 9,
    title: 'Couture Designer',
    chapterLabel: 'Lv.9',
    subtitle: 'Unlocks the Custom Garment Designer & Grand Couture Series.',
    minPoints: 2780,
    accentColor: '#B45309',
    reward: {
      packTitle: 'Lv.9 Couture Pack',
      packSubtitle: '2 Epic-eligible couture pulls',
      count: 2,
      pool: 'fashion',
      minRarity: 'epic',
    },
  },
  {
    level: 10,
    title: 'Grand Archivist',
    chapterLabel: 'Lv.10',
    subtitle: 'Unlocks Mythic rarity, 24K Foil Chases & 3-item Archivist Chests.',
    minPoints: 3650,
    accentColor: '#B45309',
    reward: {
      packTitle: 'Grand Archivist Chest',
      packSubtitle: '3 Epic+ Mythic-chance pulls',
      count: 3,
      pool: 'mixed',
      minRarity: 'epic',
    },
  },
];

export interface StudioLevelInfo {
  points: number;
  level: number;
  currentDef: StudioLevelDef;
  nextDef: StudioLevelDef | null;
  pointsInLevel: number;
  pointsNeededForNext: number;
  progressPct: number;
  unclaimedLevelRewards: StudioLevelDef[];
}

export function computeStudioLevelInfo(save: SaveState): StudioLevelInfo {
  const uniqueDisplayedIds = new Set<string>();
  let museCount = 0;
  for (const disp of save.curatedDisplays ?? []) {
    if (disp.museSnapshot) museCount += 1;
    for (const id of disp.slots) {
      if (id) uniqueDisplayedIds.add(id);
    }
  }

  const savedLooksCount =
    (save.outfitPresets ?? []).filter(Boolean).length + (save.savedLooks ?? []).length;
  const customOwned = save.inventory.filter((it) => it.catalogId.startsWith('atelier_')).length;
  const customDesigns = Math.max(save.customDesignsCount ?? 0, customOwned);
  const restyles = Math.max(
    save.customRestylesCount ?? 0,
    save.inventory.filter(
      (it) =>
        Boolean(it.customDyeHex) ||
        (it.fabricStamp && it.fabricStamp !== 'none') ||
        (it.craftTrim && it.craftTrim !== 'none')
    ).length
  );

  const duplicateFusionXp = (save.duplicateFusionsCount ?? 0) * 8;
  const duplicateSwapXp = (save.duplicateSwapsCount ?? 0) * 10;
  const grandPrizeXp =
    ((save.claimedSeriesGrandPrizeIds ?? []).length +
      (save.claimedMiniSeriesGrandPrizeIds ?? []).length) *
    30;

  // Measured slow-burn progression so each Studio Level unlock feels earned
  const points =
    Math.floor(save.discoveredIds.length * 1.5) +
    Math.floor((save.discoveredMiniatureIds?.length ?? 0) * 1.5) +
    Math.min(180, Math.floor((save.stats?.boxesOpened ?? 0) * 0.75)) +
    (save.completedStylingBriefs ?? 0) * 6 +
    (save.completedCurationChallenges ?? 0) * 8 +
    (save.claimedMissionIds ?? []).length * 6 +
    uniqueDisplayedIds.size * 2 +
    museCount * 5 +
    savedLooksCount * 4 +
    restyles * 6 +
    customDesigns * 14 +
    duplicateFusionXp +
    duplicateSwapXp +
    grandPrizeXp;

  let currentDef = STUDIO_LEVELS[0];
  for (const def of STUDIO_LEVELS) {
    if (points >= def.minPoints) {
      currentDef = def;
    } else {
      break;
    }
  }

  const nextDef = STUDIO_LEVELS.find((d) => d.level === currentDef.level + 1) ?? null;
  const pointsInLevel = Math.max(0, points - currentDef.minPoints);
  const pointsNeededForNext = nextDef ? Math.max(1, nextDef.minPoints - currentDef.minPoints) : 1;
  const progressPct = nextDef
    ? Math.min(100, Math.round((pointsInLevel / pointsNeededForNext) * 100))
    : 100;

  const claimedLevels = new Set(save.claimedStudioLevels ?? []);
  const unclaimedLevelRewards = STUDIO_LEVELS.filter(
    (def) => def.level <= currentDef.level && Boolean(def.reward) && !claimedLevels.has(def.level)
  );

  return {
    points,
    level: currentDef.level,
    currentDef,
    nextDef,
    pointsInLevel,
    pointsNeededForNext,
    progressPct,
    unclaimedLevelRewards,
  };
}

// ============================================================================
// 4. PROGRESSIVE STYLING BRIEFS (Empty-Closet Starter Sequence -> Editorial)
// ============================================================================

export interface MissionRequirementCheck {
  label: string;
  met: boolean;
  progressText?: string;
}

export interface StylingBrief {
  id: string;
  title: string;
  clientName: string;
  moodLine: string;
  accentColor: string;
  isStarter?: boolean;
  reward: MissionRewardPackSpec;
  evaluate: (
    equippedItems: CatalogItem[],
    equipped: EquippedSlots,
    save?: SaveState
  ) => MissionRequirementCheck[];
}

function getEquippedCatalogItems(equipped: EquippedSlots, inventory: OwnedItem[]): CatalogItem[] {
  const idSet = getAllEquippedIdSet(equipped);
  const items: CatalogItem[] = [];
  for (const instId of idSet) {
    const owned = inventory.find((it) => it.instanceId === instId);
    if (owned) items.push(getCatalogItem(owned.catalogId));
  }
  return items;
}

function hasPersonalizedAvatar(save?: SaveState): boolean {
  if (!save) return false;
  const look = save.avatarLook;
  return (
    look.skinTone !== '#F7D9C4' ||
    look.hairColor !== '#3A2820' ||
    look.eyeColor !== '#3B3638' ||
    (Boolean(look.makeupStyle) && look.makeupStyle !== 'natural') ||
    (Boolean(look.lashStyle) && look.lashStyle !== 'none') ||
    (Boolean(look.expression) && look.expression !== 'smirk') ||
    (Boolean(look.blushStyle) && look.blushStyle !== 'clean') ||
    (Boolean(look.lipBase) && look.lipBase !== 'bare') ||
    (Boolean(look.lipOverlay) && look.lipOverlay !== 'none') ||
    (Boolean(look.faceAccent) && look.faceAccent !== 'none') ||
    (Boolean(look.nailStyle) && look.nailStyle !== 'natural') ||
    (Boolean(look.nailShape) && look.nailShape !== 'short' && look.nailShape !== 'almond') ||
    (Boolean(look.pose) && look.pose !== 'classic') ||
    save.roomTheme !== 'color_cream' ||
    save.equippedWigId !== 'eboy_curtain' ||
    save.ownedWigIds.length > 6
  );
}

const STARTER_STYLING_BRIEFS: Omit<StylingBrief, 'id'>[] = [
  {
    title: 'Prep Your Muse',
    clientName: 'Starter 1/4',
    moodLine: 'Style your avatar in Dress → Salon (hair, makeup, nails, pose, or backdrop) to earn your very first piece!',
    accentColor: '#0F766E',
    isStarter: true,
    reward: {
      packTitle: 'Everyday Basics Pack',
      packSubtitle: '1 starter top',
      count: 1,
      pool: 'fashion',
      collectionId: 'everydayBasics',
      starterCommonsWithRareChance: true,
      guaranteedCategories: [['top']],
    },
    evaluate: (_items, _eq, save) => {
      const done = hasPersonalizedAvatar(save);
      return [
        {
          label: 'Customize hair, makeup, nails, pose, or backdrop',
          met: done,
          progressText: done ? '1/1' : '0/1',
        },
      ];
    },
  },
  {
    title: 'First Look',
    clientName: 'Starter 2/4',
    moodLine: 'Slip on your first earned piece in Dress Studio.',
    accentColor: '#4F46E5',
    isStarter: true,
    reward: {
      packTitle: 'Everyday Basics Pack',
      packSubtitle: '1 starter bottom',
      count: 1,
      pool: 'fashion',
      collectionId: 'everydayBasics',
      starterCommonsWithRareChance: true,
      guaranteedCategories: [['bottom']],
    },
    evaluate: (items) => [
      {
        label: 'Wear 1 item',
        met: items.length >= 1,
        progressText: `${Math.min(1, items.length)}/1`,
      },
    ],
  },
  {
    title: 'Two-Piece Fit',
    clientName: 'Starter 3/4',
    moodLine: 'Combine 2 earned pieces together on your avatar.',
    accentColor: '#E11D48',
    isStarter: true,
    reward: {
      packTitle: 'Basics Footwear Pack',
      packSubtitle: '1 pair of shoes',
      count: 1,
      pool: 'fashion',
      collectionId: 'everydayBasics',
      starterCommonsWithRareChance: true,
      guaranteedCategories: [['shoes']],
    },
    evaluate: (items) => [
      {
        label: 'Wear 2 items',
        met: items.length >= 2,
        progressText: `${Math.min(2, items.length)}/2`,
      },
    ],
  },
  {
    title: 'Signature Finishing Touch',
    clientName: 'Starter 4/4',
    moodLine:
      'Pair a top or one-piece with shoes or a finishing accessory to graduate to Editorial Briefs.',
    accentColor: '#7C3AED',
    isStarter: true,
    reward: {
      packTitle: 'Capsule Graduation Pack',
      packSubtitle: '1 finishing accessory',
      count: 1,
      pool: 'fashion',
      collectionId: 'everydayBasics',
      starterCommonsWithRareChance: true,
      guaranteedCategories: [['bag', 'jewelry', 'hat', 'eyewear']],
    },
    evaluate: (_items, eq) => {
      const hasBody = Boolean(eq.fullBody || eq.top);
      const hasFinish = Boolean(
        eq.shoes || eq.hat || eq.eyewear || eq.bag || eq.jewelry || eq.plushie || eq.aura
      );
      return [
        { label: 'Wear a top or full-body outfit', met: hasBody },
        { label: 'Add shoes or any accessory', met: hasFinish },
      ];
    },
  },
];

interface BriefAvailabilityContext {
  studioLevel: number;
  availableCategories: Set<ItemCategory>;
  maxSimultaneousEquipSlots: number;
  availableAccessoryCategoryCount: number;
  availableDetailItemCount: number;
  availableHighRarityCount: number;
}

function computeBriefAvailabilityContext(
  inventory: OwnedItem[],
  save?: SaveState
): BriefAvailabilityContext {
  const studioLevel = save ? computeStudioLevelInfo(save).level : 0;
  const discoveredSet = new Set(save?.discoveredIds ?? inventory.map((it) => it.catalogId));
  const maxRankForLevel = RARITY_RANK[getMaxRarityForStudioLevel(studioLevel)];
  const availableCategories = new Set<ItemCategory>();
  const detailCatalogIds = new Set<string>();
  const highRarityCatalogIds = new Set<string>();

  const recordItem = (item: CatalogItem) => {
    availableCategories.add(item.category);
    if (
      item.category === 'hat' ||
      item.category === 'eyewear' ||
      item.category === 'bag' ||
      item.category === 'jewelry' ||
      item.category === 'plushie' ||
      item.category === 'aura' ||
      item.category === 'trinket'
    ) {
      detailCatalogIds.add(item.catalogId);
    }
    if (RARITY_RANK[item.rarity] >= RARITY_RANK.rare) {
      highRarityCatalogIds.add(item.catalogId);
    }
  };

  for (const owned of inventory) {
    recordItem(getCatalogItem(owned.catalogId));
  }

  for (const item of ALL_CATALOG_ITEMS) {
    if (item.catalogId.startsWith('atelier_') || item.isSeriesGrandPrize) continue;
    if (item.vaultMonth && studioLevel < STUDIO_FEATURE_UNLOCKS.museumAndCodex) continue;
    if (!isCollectionUnlocked(item.collectionId, studioLevel, discoveredSet)) continue;
    if (RARITY_RANK[item.rarity] > maxRankForLevel) continue;
    recordItem(item);
  }

  const hasTop = availableCategories.has('top');
  const hasBottom = availableCategories.has('bottom');
  const hasFullBody = availableCategories.has('fullBody');
  const bodySlots = hasTop && hasBottom ? 2 : hasTop || hasBottom || hasFullBody ? 1 : 0;
  const singleSlots: ItemCategory[] = ['shoes', 'hat', 'eyewear', 'bag', 'jewelry', 'plushie', 'aura'];
  const extraSlots = singleSlots.reduce(
    (sum, cat) => sum + (availableCategories.has(cat) ? 1 : 0),
    0
  );
  const accessorySlots: ItemCategory[] = ['hat', 'eyewear', 'bag', 'jewelry', 'plushie', 'aura'];
  const availableAccessoryCategoryCount = accessorySlots.reduce(
    (sum, cat) => sum + (availableCategories.has(cat) ? 1 : 0),
    0
  );

  return {
    studioLevel,
    availableCategories,
    maxSimultaneousEquipSlots: bodySlots + extraSlots,
    availableAccessoryCategoryCount,
    availableDetailItemCount: detailCatalogIds.size,
    availableHighRarityCount: highRarityCatalogIds.size,
  };
}

interface RotatingStylingBriefTemplate extends Omit<StylingBrief, 'id'> {
  isAchievable?: (ctx: BriefAvailabilityContext) => boolean;
}

const STYLING_BRIEF_TEMPLATES: RotatingStylingBriefTemplate[] = [
  {
    title: 'Everyday Atelier Edit',
    clientName: 'Lookbook Brief',
    moodLine: 'Put together a complete head-to-toe outfit with shoes and a statement finishing piece.',
    accentColor: '#0F766E',
    isAchievable: (ctx) =>
      (ctx.availableCategories.has('fullBody') ||
        (ctx.availableCategories.has('top') && ctx.availableCategories.has('bottom'))) &&
      ctx.availableCategories.has('shoes') &&
      ctx.availableAccessoryCategoryCount >= 1,
    reward: {
      packTitle: 'Boutique Wardrobe Pack',
      packSubtitle: '1 fashion collectible',
      count: 1,
      pool: 'fashion',
    },
    evaluate: (_items, eq) => {
      const hasBody = Boolean(eq.fullBody || (eq.top && eq.bottom));
      const hasShoes = Boolean(eq.shoes);
      const hasAccessory = Boolean(eq.hat || eq.eyewear || eq.bag || eq.jewelry || eq.aura);
      return [
        { label: 'Wear a dress/full outfit OR top + bottom', met: hasBody },
        { label: 'Equip a pair of shoes', met: hasShoes },
        { label: 'Add any accessory (hat, bag, eyewear, jewelry, or aura)', met: hasAccessory },
      ];
    },
  },
  {
    title: 'Botanical Stroll',
    clientName: 'Editorial Brief',
    moodLine: 'Build a 3-piece layered look with headwear, a bag, companion, or glowing aura.',
    accentColor: '#3D8B68',
    isAchievable: (ctx) =>
      ctx.maxSimultaneousEquipSlots >= 3 &&
      (ctx.availableCategories.has('hat') ||
        ctx.availableCategories.has('bag') ||
        ctx.availableCategories.has('aura') ||
        ctx.availableCategories.has('plushie')),
    reward: {
      packTitle: 'Editorial Style Pack',
      packSubtitle: '1 collectible drop',
      count: 1,
      pool: 'fashion',
      minRarity: 'uncommon',
    },
    evaluate: (items, eq) => {
      const pieceCount = items.length;
      const hasCharm = Boolean(eq.plushie || eq.aura || eq.hat || eq.bag);
      return [
        {
          label: 'Wear at least 3 pieces total',
          met: pieceCount >= 3,
          progressText: `${Math.min(3, pieceCount)}/3`,
        },
        {
          label: 'Include a Hat, Bag, Aura, or Plushie',
          met: hasCharm,
        },
      ];
    },
  },
  {
    title: 'Cozy Café Morning',
    clientName: 'Patisserie Moodboard',
    moodLine: 'Style a warm layered look with a bag or plushie buddy ready for iced matcha.',
    accentColor: '#D97706',
    isAchievable: (ctx) =>
      ctx.studioLevel >= STUDIO_FEATURE_UNLOCKS.petsAndCuriosPacks &&
      ctx.maxSimultaneousEquipSlots >= 4 &&
      (ctx.availableCategories.has('top') || ctx.availableCategories.has('fullBody')) &&
      (ctx.availableCategories.has('bag') || ctx.availableCategories.has('plushie')),
    reward: {
      packTitle: 'Cozy Companion Pack',
      packSubtitle: '1 cute pet or curio',
      count: 1,
      pool: 'petsAndCurios',
    },
    evaluate: (items, eq) => {
      const hasOutfit = Boolean(eq.fullBody || eq.top);
      const hasBagOrPet = Boolean(eq.bag || eq.plushie);
      const hasExtra = items.length >= 4;
      return [
        { label: 'Wear a top or full-body look', met: hasOutfit },
        { label: 'Carry a bag or bring a plushie companion', met: hasBagOrPet },
        {
          label: 'Layer at least 4 equipped pieces',
          met: hasExtra,
          progressText: `${Math.min(4, items.length)}/4`,
        },
      ];
    },
  },
  {
    title: 'Accessory Maximalist',
    clientName: 'Street Style Feature',
    moodLine: 'Pile on the details — hats, eyewear, bags, jewelry, plushies, and auras steal the frame.',
    accentColor: '#7C3AED',
    isAchievable: (ctx) =>
      (ctx.availableCategories.has('top') || ctx.availableCategories.has('fullBody')) &&
      ctx.availableAccessoryCategoryCount >= 3,
    reward: {
      packTitle: 'Statement Accessory Pack',
      packSubtitle: '1 accessory drop',
      count: 1,
      pool: 'accessories',
      minRarity: 'uncommon',
    },
    evaluate: (_items, eq) => {
      const accCount = [eq.hat, eq.eyewear, eq.bag, eq.jewelry, eq.plushie, eq.aura].filter(Boolean).length;
      const hasBody = Boolean(eq.fullBody || eq.top);
      return [
        { label: 'Wear a base outfit (top or dress)', met: hasBody },
        {
          label: 'Equip 3+ accessories / companions / auras',
          met: accCount >= 3,
          progressText: `${Math.min(3, accCount)}/3`,
        },
      ];
    },
  },
  {
    title: 'Starlight Salon Showcase',
    clientName: 'Beauty Spotlight',
    moodLine: 'Dress up in your sharpest pieces with a jewelry, eyewear, or aura accent.',
    accentColor: '#0EA5E9',
    isAchievable: (ctx) =>
      ctx.studioLevel >= STUDIO_FEATURE_UNLOCKS.salonPacks &&
      ctx.maxSimultaneousEquipSlots >= 4 &&
      (ctx.availableCategories.has('aura') ||
        ctx.availableCategories.has('jewelry') ||
        ctx.availableCategories.has('eyewear')),
    reward: {
      packTitle: 'Hair & Beauty Salon Pack',
      packSubtitle: '1 salon glam drop',
      count: 1,
      pool: 'salon',
    },
    evaluate: (items, eq) => {
      const hasSparkle = Boolean(eq.aura || eq.jewelry || eq.eyewear);
      return [
        { label: 'Equip an Aura, Eyewear, or Jewelry piece', met: hasSparkle },
        {
          label: 'Wear 4+ items total',
          met: items.length >= 4,
          progressText: `${Math.min(4, items.length)}/4`,
        },
      ];
    },
  },
  {
    title: 'Full-Look Editorial',
    clientName: 'Runway Capsule',
    moodLine: 'Build a rich 5-piece silhouette balancing clothing, footwear, and finishing touches.',
    accentColor: '#4F46E5',
    isAchievable: (ctx) =>
      (ctx.availableCategories.has('fullBody') ||
        (ctx.availableCategories.has('top') && ctx.availableCategories.has('bottom'))) &&
      ctx.availableCategories.has('shoes') &&
      ctx.maxSimultaneousEquipSlots >= 5,
    reward: {
      packTitle: 'Runway Collector Pack',
      packSubtitle: '1 Rare-eligible fashion drop',
      count: 1,
      pool: 'fashion',
      minRarity: 'rare',
    },
    evaluate: (items, eq) => {
      const hasMain = Boolean(eq.fullBody || (eq.top && eq.bottom));
      const hasShoes = Boolean(eq.shoes);
      return [
        { label: 'Wear a complete outfit (dress OR top + bottom)', met: hasMain },
        { label: 'Equip shoes', met: hasShoes },
        {
          label: 'Style at least 5 equipped pieces',
          met: items.length >= 5,
          progressText: `${Math.min(5, items.length)}/5`,
        },
      ];
    },
  },
  {
    title: 'Matching Collection Harmony',
    clientName: 'Capsule Stylist',
    moodLine: 'Coordinate at least two items from the same fashion collection for cohesive styling.',
    accentColor: '#059669',
    isAchievable: (ctx) => ctx.maxSimultaneousEquipSlots >= 4,
    reward: {
      packTitle: 'Curator Mystery Pack',
      packSubtitle: '1 mixed collectible',
      count: 1,
      pool: 'mixed',
      minRarity: 'rare',
    },
    evaluate: (items) => {
      const counts = new Map<CollectionId, number>();
      for (const it of items) {
        counts.set(it.collectionId, (counts.get(it.collectionId) ?? 0) + 1);
      }
      let bestMatch = 0;
      counts.forEach((c) => {
        if (c > bestMatch) bestMatch = c;
      });
      return [
        {
          label: 'Wear 2+ pieces from the same Collection',
          met: bestMatch >= 2,
          progressText: `${Math.min(2, bestMatch)}/2`,
        },
        {
          label: 'Wear 4+ pieces total',
          met: items.length >= 4,
          progressText: `${Math.min(4, items.length)}/4`,
        },
      ];
    },
  },
];

export interface EvaluatedStylingBrief {
  brief: StylingBrief;
  checks: MissionRequirementCheck[];
  isComplete: boolean;
  metCount: number;
}

export function getActiveStylingBrief(
  seed: number,
  equipped: EquippedSlots,
  inventory: OwnedItem[],
  save?: SaveState
): EvaluatedStylingBrief {
  const safeSeed = Math.max(0, Math.floor(seed || 0));
  let tpl: Omit<StylingBrief, 'id'>;
  let idSuffix: string;

  if (safeSeed < STARTER_STYLING_BRIEFS.length) {
    tpl = STARTER_STYLING_BRIEFS[safeSeed];
    idSuffix = `starter_${safeSeed}`;
  } else {
    const availability = computeBriefAvailabilityContext(inventory, save);
    const achievable = STYLING_BRIEF_TEMPLATES.filter(
      (candidate) => !candidate.isAchievable || candidate.isAchievable(availability)
    );
    const activePool = achievable.length > 0 ? achievable : STYLING_BRIEF_TEMPLATES;
    const rotIdx = (safeSeed - STARTER_STYLING_BRIEFS.length) % activePool.length;
    tpl = activePool[rotIdx];
    idSuffix = `rot_${rotIdx}`;
  }

  const brief: StylingBrief = {
    ...tpl,
    id: `styling_brief_${safeSeed}_${idSuffix}`,
  };
  const equippedItems = getEquippedCatalogItems(equipped, inventory);
  const checks = brief.evaluate(equippedItems, equipped, save);
  const metCount = checks.filter((c) => c.met).length;
  return {
    brief,
    checks,
    isComplete: checks.every((c) => c.met),
    metCount,
  };
}

// ============================================================================
// 5. PROGRESSIVE CURATION CHALLENGES (Empty-Closet Starter -> Full Galleries)
// ============================================================================

export interface CurationChallenge {
  id: string;
  title: string;
  curatorPrompt: string;
  accentColor: string;
  isStarter?: boolean;
  reward: MissionRewardPackSpec;
  evaluate: (
    displays: CuratedDisplayCollection[],
    inventory: OwnedItem[]
  ) => MissionRequirementCheck[];
}

const STARTER_CURATION_CHALLENGES: Omit<CurationChallenge, 'id'>[] = [
  {
    title: 'Open Your First Gallery',
    curatorPrompt:
      'Give your collection a custom title and place your first collectible on a pedestal.',
    accentColor: '#7C3AED',
    isStarter: true,
    reward: {
      packTitle: 'Gallery Opening Pack',
      packSubtitle: '1 collectible drop',
      count: 1,
      pool: 'fashion',
    },
    evaluate: (displays, inv) => {
      const maxItems = Math.max(
        0,
        ...displays.map((d) => analyzeCuratedCollection(d, inv).itemCount)
      );
      const hasCustomTitle = displays.some(
        (d) =>
          d.title.trim().length > 0 &&
          d.title !== 'Signature Curio Showcase' &&
          d.title !== 'My First Collection'
      );
      return [
        {
          label: 'Rename your collection OR place 1+ piece on display',
          met: hasCustomTitle || maxItems >= 1,
        },
      ];
    },
  },
  {
    title: 'First Duo Display',
    curatorPrompt: 'Arrange 2 unique pieces side by side in your curated collection showcase.',
    accentColor: '#0EA5E9',
    isStarter: true,
    reward: {
      packTitle: 'Curator Essentials Pack',
      packSubtitle: '1 wearable collectible',
      count: 1,
      pool: 'fashion',
      minRarity: 'uncommon',
    },
    evaluate: (displays, inv) => {
      const maxUnique = Math.max(
        0,
        ...displays.map((d) => analyzeCuratedCollection(d, inv).uniqueCount)
      );
      return [
        {
          label: 'Display 2+ unique pieces in one collection',
          met: maxUnique >= 2,
          progressText: `${Math.min(2, maxUnique)}/2`,
        },
      ];
    },
  },
  {
    title: 'Spotlight Your Collection Muse',
    curatorPrompt:
      'Save your avatar as a Collection Muse alongside at least 2 displayed collectibles.',
    accentColor: '#0F766E',
    isStarter: true,
    reward: {
      packTitle: 'Muse Salon Debut Pack',
      packSubtitle: '1 salon glam drop',
      count: 1,
      pool: 'salon',
    },
    evaluate: (displays, inv) => {
      const anyMuse = displays.some((d) => Boolean(d.museSnapshot));
      const maxItems = Math.max(
        0,
        ...displays.map((d) => analyzeCuratedCollection(d, inv).itemCount)
      );
      return [
        { label: 'Save your avatar as a Collection Muse', met: anyMuse },
        {
          label: 'Display 2+ pieces in a collection',
          met: maxItems >= 2,
          progressText: `${Math.min(2, maxItems)}/2`,
        },
      ];
    },
  },
];

interface RotatingCurationChallengeTemplate extends Omit<CurationChallenge, 'id'> {
  isAchievable?: (ctx: BriefAvailabilityContext) => boolean;
}

const CURATION_CHALLENGE_TEMPLATES: RotatingCurationChallengeTemplate[] = [
  {
    title: 'Curate a 4-Piece Mini Capsule',
    curatorPrompt: 'Arrange 4 distinct pieces in any curated collection display to form a visual story.',
    accentColor: '#7C3AED',
    reward: {
      packTitle: 'Curator Gallery Pack',
      packSubtitle: '1 collectible drop',
      count: 1,
      pool: 'mixed',
      minRarity: 'uncommon',
    },
    evaluate: (displays, inv) => {
      const analyses = displays.map((d) => analyzeCuratedCollection(d, inv));
      const maxUnique = Math.max(0, ...analyses.map((a) => a.uniqueCount));
      const maxCats = Math.max(0, ...analyses.map((a) => a.categoryCount));
      return [
        {
          label: 'Display 4+ unique pieces in one collection',
          met: maxUnique >= 4,
          progressText: `${Math.min(4, maxUnique)}/4`,
        },
        {
          label: 'Include 2+ different categories (e.g. outfits, bags, pets, trinkets)',
          met: maxCats >= 2,
          progressText: `${Math.min(2, maxCats)}/2`,
        },
      ];
    },
  },
  {
    title: 'Muse & Capsule Pairing',
    curatorPrompt: 'Pair a curated collection of 3+ pieces with your dressed avatar as its featured Muse.',
    accentColor: '#4F46E5',
    reward: {
      packTitle: 'Muse Couture Pack',
      packSubtitle: '1 Rare-eligible fashion piece',
      count: 1,
      pool: 'fashion',
      minRarity: 'rare',
    },
    evaluate: (displays, inv) => {
      const best = displays
        .map((d) => analyzeCuratedCollection(d, inv))
        .find((a) => a.hasMuse && a.itemCount >= 3);
      const anyMuse = displays.some((d) => Boolean(d.museSnapshot));
      const maxItems = Math.max(0, ...displays.map((d) => analyzeCuratedCollection(d, inv).itemCount));
      return [
        { label: 'Attach your current outfit as a Collection Muse', met: anyMuse },
        {
          label: 'Curate 3+ pieces in that Muse collection',
          met: Boolean(best) || (anyMuse && maxItems >= 3),
          progressText: `${Math.min(3, maxItems)}/3`,
        },
      ];
    },
  },
  {
    title: 'Theme Harmony Exhibition',
    curatorPrompt: 'Curate a cohesive collection of 3+ pieces where at least 60% share the same fashion collection aesthetic.',
    accentColor: '#059669',
    reward: {
      packTitle: 'Harmony Archive Pack',
      packSubtitle: '1 themed collectible',
      count: 1,
      pool: 'mixed',
      minRarity: 'rare',
    },
    evaluate: (displays, inv) => {
      const analyses = displays.map((d) => analyzeCuratedCollection(d, inv));
      const qualified = analyses.filter((a) => a.itemCount >= 3);
      const bestCoherence = Math.max(0, ...qualified.map((a) => a.coherencePct));
      const maxItems = Math.max(0, ...analyses.map((a) => a.itemCount));
      return [
        {
          label: 'Place 3+ pieces in one curated collection',
          met: maxItems >= 3,
          progressText: `${Math.min(3, maxItems)}/3`,
        },
        {
          label: 'Reach 60%+ Aesthetic Coherence on that collection',
          met: bestCoherence >= 60,
          progressText: `${bestCoherence}%/60%`,
        },
      ];
    },
  },
  {
    title: 'Curios, Pets & Accessories Shelf',
    curatorPrompt: 'Spotlight your charming details by displaying at least 3 accessories, plushie companions, or curio trinkets together.',
    accentColor: '#D97706',
    isAchievable: (ctx) =>
      ctx.availableDetailItemCount >= 3 &&
      ctx.studioLevel >= STUDIO_FEATURE_UNLOCKS.petsAndCuriosPacks,
    reward: {
      packTitle: 'Pets & Trinkets Pack',
      packSubtitle: '1 adorable pet or curio',
      count: 1,
      pool: 'petsAndCurios',
    },
    evaluate: (displays, inv) => {
      const analyses = displays.map((d) => analyzeCuratedCollection(d, inv));
      const maxDetailCount = Math.max(
        0,
        ...analyses.map((a) => a.accessoryCount + a.petCount + a.trinketCount)
      );
      return [
        {
          label: 'Display 3+ accessories, plushies, or trinkets in one collection',
          met: maxDetailCount >= 3,
          progressText: `${Math.min(3, maxDetailCount)}/3`,
        },
      ];
    },
  },
  {
    title: 'Gallery Wall Showcase',
    curatorPrompt: 'Switch a collection to Gallery Wall or Pedestal Spotlight layout and curate 5+ unique pieces.',
    accentColor: '#0EA5E9',
    reward: {
      packTitle: 'Exhibition Salon Pack',
      packSubtitle: '1 Salon & Hair drop',
      count: 1,
      pool: 'salon',
      minRarity: 'rare',
    },
    evaluate: (displays, inv) => {
      const hasSpecialLayout = displays.some(
        (d) => d.layout === 'galleryWall' || d.layout === 'pedestalSpotlight'
      );
      const maxUnique = Math.max(
        0,
        ...displays.map((d) => analyzeCuratedCollection(d, inv).uniqueCount)
      );
      return [
        { label: 'Use Gallery Wall or Pedestal Spotlight layout on a collection', met: hasSpecialLayout },
        {
          label: 'Curate 5+ unique pieces in a collection',
          met: maxUnique >= 5,
          progressText: `${Math.min(5, maxUnique)}/5`,
        },
      ];
    },
  },
  {
    title: 'High-Rarity Vault Edit',
    curatorPrompt: 'Build a prestige showcase featuring at least 2 Rare, Epic, or Mythic pieces.',
    accentColor: '#B45309',
    isAchievable: (ctx) => ctx.availableHighRarityCount >= 2,
    reward: {
      packTitle: 'Vault Prestige Pack',
      packSubtitle: '2 high-tier collectibles',
      count: 2,
      pool: 'mixed',
      minRarity: 'rare',
    },
    evaluate: (displays, inv) => {
      const analyses = displays.map((d) => analyzeCuratedCollection(d, inv));
      const maxHighRarity = Math.max(
        0,
        ...analyses.map((a) => a.rarityBreakdown.rare + a.rarityBreakdown.epic + a.rarityBreakdown.mythic)
      );
      return [
        {
          label: 'Feature 2+ Rare, Epic, or Mythic items in one collection',
          met: maxHighRarity >= 2,
          progressText: `${Math.min(2, maxHighRarity)}/2`,
        },
      ];
    },
  },
];

export interface EvaluatedCurationChallenge {
  challenge: CurationChallenge;
  checks: MissionRequirementCheck[];
  isComplete: boolean;
  metCount: number;
}

export function getActiveCurationChallenge(
  seed: number,
  displays: CuratedDisplayCollection[],
  inventory: OwnedItem[],
  save?: SaveState
): EvaluatedCurationChallenge {
  const safeSeed = Math.max(0, Math.floor(seed || 0));
  let tpl: Omit<CurationChallenge, 'id'>;
  let idSuffix: string;

  if (safeSeed < STARTER_CURATION_CHALLENGES.length) {
    tpl = STARTER_CURATION_CHALLENGES[safeSeed];
    idSuffix = `starter_${safeSeed}`;
  } else {
    const availability = computeBriefAvailabilityContext(inventory, save);
    const achievable = CURATION_CHALLENGE_TEMPLATES.filter(
      (candidate) => !candidate.isAchievable || candidate.isAchievable(availability)
    );
    const activePool = achievable.length > 0 ? achievable : CURATION_CHALLENGE_TEMPLATES;
    const rotIdx = (safeSeed - STARTER_CURATION_CHALLENGES.length) % activePool.length;
    tpl = activePool[rotIdx];
    idSuffix = `rot_${rotIdx}`;
  }

  const challenge: CurationChallenge = {
    ...tpl,
    id: `curation_challenge_${safeSeed}_${idSuffix}`,
  };
  const checks = challenge.evaluate(displays, inventory);
  const metCount = checks.filter((c) => c.met).length;
  return {
    challenge,
    checks,
    isComplete: checks.every((c) => c.met),
    metCount,
  };
}

// ============================================================================
// 6. TIERED MILESTONE MISSIONS (Lv.1 Starter -> Lv.2 Capsule -> Lv.3+ -> Lv.5+)
// ============================================================================

export type MissionCategory = 'curate' | 'style' | 'design';
export type MissionTier = 1 | 2 | 3 | 4;

export interface MissionTierMeta {
  tier: MissionTier;
  label: string;
  levelTag: string;
  summary: string;
}

export const MISSION_TIER_META: MissionTierMeta[] = [
  {
    tier: 1,
    label: 'Starter · First Steps',
    levelTag: 'Lv.0+',
    summary: 'Complete real avatar & wardrobe actions to earn your first Everyday Basics.',
  },
  {
    tier: 2,
    label: 'First Capsule',
    levelTag: 'Lv.2+',
    summary: 'Curate your first gallery, save lookbooks, and explore Salon & Cozy Café.',
  },
  {
    tier: 3,
    label: 'Atelier Curator',
    levelTag: 'Lv.5+',
    summary: 'Restyle duplicates in Design Studio, run themed galleries, and hunt rarities.',
  },
  {
    tier: 4,
    label: 'Grand Archivist',
    levelTag: 'Lv.8+',
    summary: 'Fill 12-piece exhibitions, draft custom garments, and build your archive.',
  },
];

export interface MilestoneMissionDef {
  id: string;
  tier: MissionTier;
  category: MissionCategory;
  zeroClothesFriendly?: boolean;
  title: string;
  description: string;
  actionTab: 'dress' | 'curate' | 'design' | 'catalog' | 'missions';
  actionLabel: string;
  reward: MissionRewardPackSpec;
  getProgress: (save: SaveState) => { current: number; target: number };
}

export const MILESTONE_MISSIONS: MilestoneMissionDef[] = [
  // ---- TIER 1: LV.0+ EARNED STARTER ACTIONS (1 BASIC PIECE EACH!) ----
  {
    id: 'starter_personalize_avatar',
    tier: 1,
    category: 'style',
    zeroClothesFriendly: true,
    title: 'Personalize Your Avatar',
    description:
      'Customize your skin tone, hair shade, makeup, nails, or studio backdrop in Dress Studio.',
    actionTab: 'dress',
    actionLabel: 'Customize Look',
    reward: {
      packTitle: 'Everyday Basics Pack',
      packSubtitle: '1 starter top',
      count: 1,
      pool: 'fashion',
      collectionId: 'everydayBasics',
      starterCommonsWithRareChance: true,
      guaranteedCategories: [['top']],
    },
    getProgress: (save) => ({
      current: hasPersonalizedAvatar(save) ? 1 : 0,
      target: 1,
    }),
  },
  {
    id: 'starter_strike_a_pose',
    tier: 1,
    category: 'style',
    zeroClothesFriendly: true,
    title: 'Strike a Signature Pose',
    description:
      'Tap Pose on the Dressing Stage to strike Sweet Tilt or Friendly Wave.',
    actionTab: 'dress',
    actionLabel: 'Try a Pose',
    reward: {
      packTitle: 'Everyday Basics Pack',
      packSubtitle: '1 starter bottom',
      count: 1,
      pool: 'fashion',
      collectionId: 'everydayBasics',
      starterCommonsWithRareChance: true,
      guaranteedCategories: [['bottom']],
    },
    getProgress: (save) => ({
      current: save.avatarLook.pose && save.avatarLook.pose !== 'classic' ? 1 : 0,
      target: 1,
    }),
  },
  {
    id: 'starter_wishlist_first',
    tier: 1,
    category: 'style',
    zeroClothesFriendly: true,
    title: 'Star Your First Dream Piece',
    description:
      'Browse Everyday Basics in the Catalog and star 1 piece for your Wishlist.',
    actionTab: 'catalog',
    actionLabel: 'Browse Catalog',
    reward: {
      packTitle: 'Everyday Basics Pack',
      packSubtitle: '1 pair of shoes',
      count: 1,
      pool: 'fashion',
      collectionId: 'everydayBasics',
      starterCommonsWithRareChance: true,
      guaranteedCategories: [['shoes']],
    },
    getProgress: (save) => {
      const count = (save.wishlistCatalogIds ?? []).length;
      return { current: Math.min(1, count), target: 1 };
    },
  },
  {
    id: 'starter_first_wear',
    tier: 1,
    category: 'style',
    title: 'Put On Your First Piece',
    description: 'Head to Dress Studio and equip your first earned item.',
    actionTab: 'dress',
    actionLabel: 'Dress Avatar',
    reward: {
      packTitle: 'Basics Accessory Pack',
      packSubtitle: '1 starter accessory',
      count: 1,
      pool: 'fashion',
      collectionId: 'everydayBasics',
      starterCommonsWithRareChance: true,
      guaranteedCategories: [['bag', 'jewelry']],
    },
    getProgress: (save) => {
      const equippedCount = getAllEquippedIdSet(save.equipped).size;
      return { current: Math.min(1, equippedCount), target: 1 };
    },
  },
  {
    id: 'salon_manicure_session',
    tier: 1,
    category: 'style',
    zeroClothesFriendly: true,
    title: 'Fresh Manicure Session',
    description:
      'Open Dress → Salon → Nails & Skin and sculpt a nail shape or paint a manicure.',
    actionTab: 'dress',
    actionLabel: 'Visit Nail Studio',
    reward: {
      packTitle: 'Everyday Basics Pack',
      packSubtitle: '1 everyday wearable',
      count: 1,
      pool: 'fashion',
      collectionId: 'everydayBasics',
      starterCommonsWithRareChance: true,
      guaranteedCategories: [['top', 'bottom', 'fullBody']],
    },
    getProgress: (save) => {
      const done =
        (Boolean(save.avatarLook.nailStyle) && save.avatarLook.nailStyle !== 'natural') ||
        (Boolean(save.avatarLook.nailShape) && save.avatarLook.nailShape !== 'almond');
      return { current: done ? 1 : 0, target: 1 };
    },
  },
  {
    id: 'style_save_first_look',
    tier: 1,
    category: 'curate',
    zeroClothesFriendly: true,
    title: 'Save a Styled Look',
    description: 'Snapshot your avatar into your Saved Looks Style Collection.',
    actionTab: 'catalog',
    actionLabel: 'Save Look',
    reward: {
      packTitle: 'Basics Finishing Pack',
      packSubtitle: '1 finishing basic',
      count: 1,
      pool: 'fashion',
      collectionId: 'everydayBasics',
      starterCommonsWithRareChance: true,
      guaranteedCategories: [['bag', 'jewelry', 'shoes']],
    },
    getProgress: (save) => {
      const count =
        (save.savedLooks ?? []).length + (save.outfitPresets ?? []).filter(Boolean).length;
      return { current: Math.min(1, count), target: 1 };
    },
  },
  {
    id: 'dup_first_fusion',
    tier: 1,
    category: 'style',
    title: 'Trade Your First Duplicate',
    description: 'Trade 1 spare duplicate into your Token, Ticket, or Swap meter when unboxing.',
    actionTab: 'missions',
    actionLabel: 'View Packs',
    reward: {
      packTitle: 'Duplicate Bonus Pack',
      packSubtitle: '1 fresh everyday piece',
      count: 1,
      pool: 'fashion',
      collectionId: 'everydayBasics',
    },
    getProgress: (save) => {
      const traded = Math.max(
        save.duplicatesRecycledCount ?? 0,
        save.duplicateSwapsCount ?? 0,
        save.duplicateFusionsCount ?? 0
      );
      return { current: Math.min(1, traded), target: 1 };
    },
  },
  {
    id: 'dup_swap_missing',
    tier: 2,
    category: 'curate',
    title: `Swap ${DUP_SWAP_TARGET} Duplicates → New Piece`,
    description: `Fill the Swap meter (${DUP_SWAP_TARGET} shards) to trade spares for a guaranteed missing piece.`,
    actionTab: 'missions',
    actionLabel: 'Swap Duplicates',
    reward: {
      packTitle: 'Series Completionist Pack',
      packSubtitle: '1 Rare+ drop',
      count: 1,
      pool: 'mixed',
      minRarity: 'rare',
    },
    getProgress: (save) => ({
      current: Math.min(1, save.duplicateSwapsCount ?? 0),
      target: 1,
    }),
  },
  {
    id: 'dup_three_foils',
    tier: 3,
    category: 'design',
    title: 'Foil & Holo Collector (3)',
    description: 'Hold 3 Shimmer, Holo, or Gold Couture pieces in your closet.',
    actionTab: 'missions',
    actionLabel: 'Upgrade Foils',
    reward: {
      packTitle: 'Prism Atelier Pack',
      packSubtitle: '2 Rare+ pieces',
      count: 2,
      pool: 'mixed',
      minRarity: 'rare',
    },
    getProgress: (save) => {
      const count = save.inventory.filter(
        (it) => it.cardVariant && it.cardVariant !== 'standard'
      ).length;
      return { current: Math.min(3, count), target: 3 };
    },
  },

  // ---- TIER 2: FIRST CAPSULE & GALLERY (REVEALS AT LV.1) ----
  {
    id: 'curate_rename_exhibition',
    tier: 2,
    category: 'curate',
    title: 'Title Your First Collection',
    description:
      'Open Curate Studio and give your gallery its own custom title.',
    actionTab: 'curate',
    actionLabel: 'Edit Title',
    reward: {
      packTitle: 'Editorial Accessory Pack',
      packSubtitle: '1 accessory drop',
      count: 1,
      pool: 'accessories',
    },
    getProgress: (save) => {
      const edited = (save.curatedDisplays ?? []).some(
        (d) =>
          d.title.trim().length > 0 &&
          d.title !== 'Signature Curio Showcase' &&
          d.title !== 'My First Collection'
      );
      return { current: edited ? 1 : 0, target: 1 };
    },
  },
  {
    id: 'curate_first_edit',
    tier: 2,
    category: 'curate',
    title: 'First 3-Piece Curated Edit',
    description: 'Place 3 pieces into your curated gallery to launch your showcase.',
    actionTab: 'curate',
    actionLabel: 'Open Curate',
    reward: {
      packTitle: 'Curator Welcome Pack',
      packSubtitle: '1 Uncommon-eligible drop',
      count: 1,
      pool: 'fashion',
      minRarity: 'uncommon',
    },
    getProgress: (save) => {
      const displays = save.curatedDisplays ?? [];
      const best = Math.max(
        0,
        ...displays.map((d) => analyzeCuratedCollection(d, save.inventory).itemCount)
      );
      return { current: Math.min(3, best), target: 3 };
    },
  },
  {
    id: 'curate_attach_muse',
    tier: 2,
    category: 'curate',
    title: 'Crown a Collection Muse',
    description: 'Attach your currently dressed avatar as the featured Muse on your gallery.',
    actionTab: 'curate',
    actionLabel: 'Attach Muse',
    reward: {
      packTitle: 'Muse Salon Pack',
      packSubtitle: '1 collectible wig or beauty drop',
      count: 1,
      pool: 'salon',
    },
    getProgress: (save) => {
      const hasMuse = (save.curatedDisplays ?? []).some((d) => Boolean(d.museSnapshot));
      return { current: hasMuse ? 1 : 0, target: 1 };
    },
  },
  {
    id: 'style_first_lookbook',
    tier: 2,
    category: 'style',
    title: 'Save a Lookbook Preset',
    description: 'Style an outfit in Dress Studio and save it to your Lookbook.',
    actionTab: 'dress',
    actionLabel: 'Open Dress Studio',
    reward: {
      packTitle: 'Lookbook Wardrobe Pack',
      packSubtitle: '1 Uncommon-eligible drop',
      count: 1,
      pool: 'fashion',
      minRarity: 'uncommon',
    },
    getProgress: (save) => {
      const saved =
        (save.outfitPresets ?? []).filter(Boolean).length + (save.savedLooks ?? []).length;
      return { current: Math.min(1, saved), target: 1 };
    },
  },
  {
    id: 'style_collect_10',
    tier: 2,
    category: 'style',
    title: 'Starter Capsule (10 Unique)',
    description: 'Discover 10 unique collectible pieces across your unlocked series.',
    actionTab: 'catalog',
    actionLabel: 'View Catalog',
    reward: {
      packTitle: 'Capsule Milestone Pack',
      packSubtitle: '2 Uncommon+ collectibles',
      count: 2,
      pool: 'mixed',
      minRarity: 'uncommon',
    },
    getProgress: (save) => ({
      current: Math.min(10, save.discoveredIds.length),
      target: 10,
    }),
  },

  // ---- TIER 3: ATELIER CURATOR (REVEALS AT LV.3) ----
  {
    id: 'design_first_restyle',
    tier: 3,
    category: 'design',
    title: 'Custom Dye & Trim Atelier',
    description:
      'Restyle any garment (or transform a duplicate!) with a custom dye, stamp, or trim in Design Studio.',
    actionTab: 'design',
    actionLabel: 'Open Design Studio',
    reward: {
      packTitle: 'Atelier Fashion Pack',
      packSubtitle: '2 wearable pieces',
      count: 2,
      pool: 'fashion',
      minRarity: 'uncommon',
    },
    getProgress: (save) => {
      const restyledCount = Math.max(
        save.customRestylesCount ?? 0,
        save.inventory.filter(
          (it) =>
            Boolean(it.customDyeHex) ||
            (it.fabricStamp && it.fabricStamp !== 'none') ||
            (it.craftTrim && it.craftTrim !== 'none')
        ).length
      );
      return { current: Math.min(1, restyledCount), target: 1 };
    },
  },
  {
    id: 'curate_two_collections',
    tier: 3,
    category: 'curate',
    title: 'Multi-Collection Curator',
    description: 'Create 2 separate themed collections, each with at least 3 curated pieces.',
    actionTab: 'curate',
    actionLabel: 'New Collection',
    reward: {
      packTitle: 'Dual Gallery Pack',
      packSubtitle: '2 Rare+ collectibles',
      count: 2,
      pool: 'mixed',
      minRarity: 'rare',
    },
    getProgress: (save) => {
      const readyCount = (save.curatedDisplays ?? []).filter(
        (d) => analyzeCuratedCollection(d, save.inventory).itemCount >= 3
      ).length;
      return { current: Math.min(2, readyCount), target: 2 };
    },
  },
  {
    id: 'curate_half_cabinet',
    tier: 3,
    category: 'curate',
    title: 'Six-Piece Capsule Showcase',
    description: 'Curate 6 unique pieces in a single collection display.',
    actionTab: 'curate',
    actionLabel: 'Curate Pieces',
    reward: {
      packTitle: 'Capsule Rare Pack',
      packSubtitle: '2 Rare+ fashion drops',
      count: 2,
      pool: 'fashion',
      minRarity: 'rare',
    },
    getProgress: (save) => {
      const best = Math.max(
        0,
        ...(save.curatedDisplays ?? []).map(
          (d) => analyzeCuratedCollection(d, save.inventory).uniqueCount
        )
      );
      return { current: Math.min(6, best), target: 6 };
    },
  },
  {
    id: 'style_three_lookbooks',
    tier: 3,
    category: 'style',
    title: 'Three-Look Capsule Wardrobe',
    description: 'Save 3 distinct signature outfits in your Lookbook.',
    actionTab: 'dress',
    actionLabel: 'Style Looks',
    reward: {
      packTitle: 'Runway Salon Pack',
      packSubtitle: '2 Rare+ Salon wigs & glam',
      count: 2,
      pool: 'salon',
      minRarity: 'rare',
    },
    getProgress: (save) => {
      const saved =
        (save.outfitPresets ?? []).filter(Boolean).length + (save.savedLooks ?? []).length;
      return { current: Math.min(3, saved), target: 3 };
    },
  },
  {
    id: 'style_wishlist_grails',
    tier: 3,
    category: 'style',
    title: 'Curator Wishlist (3 Grails)',
    description: 'Star 3 dream pieces in the Catalog to build your personal Wishlist.',
    actionTab: 'catalog',
    actionLabel: 'Browse Catalog',
    reward: {
      packTitle: 'Grail Seeker Pack',
      packSubtitle: '2 Rare+ mystery finds',
      count: 2,
      pool: 'mixed',
      minRarity: 'rare',
    },
    getProgress: (save) => {
      const count = (save.wishlistCatalogIds ?? []).length;
      return { current: Math.min(3, count), target: 3 };
    },
  },
  {
    id: 'design_three_restyles',
    tier: 3,
    category: 'design',
    title: 'Bespoke Capsule Tailor',
    description: 'Restyle 3 different garments with custom dyes, patterns, or artisan trims.',
    actionTab: 'design',
    actionLabel: 'Restyle Garments',
    reward: {
      packTitle: 'Couture Tailor Pack',
      packSubtitle: '2 Rare+ fashion pieces',
      count: 2,
      pool: 'fashion',
      minRarity: 'rare',
    },
    getProgress: (save) => {
      const restyledCount = Math.max(
        save.customRestylesCount ?? 0,
        save.inventory.filter(
          (it) =>
            Boolean(it.customDyeHex) ||
            (it.fabricStamp && it.fabricStamp !== 'none') ||
            (it.craftTrim && it.craftTrim !== 'none')
        ).length
      );
      return { current: Math.min(3, restyledCount), target: 3 };
    },
  },

  // ---- TIER 4: GRAND ARCHIVIST (REVEALS AT LV.5) ----
  {
    id: 'curate_full_exhibition',
    tier: 4,
    category: 'curate',
    title: 'Grand 12-Piece Exhibition',
    description: 'Fill all 12 pedestals of a curated collection with unique collectibles.',
    actionTab: 'curate',
    actionLabel: 'Fill Gallery',
    reward: {
      packTitle: 'Grand Archivist Pack',
      packSubtitle: '3 Epic+ treasures',
      count: 3,
      pool: 'mixed',
      minRarity: 'epic',
    },
    getProgress: (save) => {
      const best = Math.max(
        0,
        ...(save.curatedDisplays ?? []).map(
          (d) => analyzeCuratedCollection(d, save.inventory).uniqueCount
        )
      );
      return { current: Math.min(12, best), target: 12 };
    },
  },
  {
    id: 'design_custom_garment',
    tier: 4,
    category: 'design',
    title: 'Original Atelier Creation',
    description: 'Draft a one-of-a-kind 4-angle custom garment in the Garment Designer.',
    actionTab: 'design',
    actionLabel: 'Design Garment',
    reward: {
      packTitle: 'Master Designer Pack',
      packSubtitle: '2 Epic+ couture treasures',
      count: 2,
      pool: 'mixed',
      minRarity: 'epic',
    },
    getProgress: (save) => {
      const customOwned = save.inventory.filter((it) => it.catalogId.startsWith('atelier_')).length;
      const count = Math.max(save.customDesignsCount ?? 0, customOwned);
      return { current: Math.min(1, count), target: 1 };
    },
  },
  {
    id: 'style_collect_25',
    tier: 4,
    category: 'style',
    title: 'Growing Closet (25 Unique)',
    description: 'Discover 25 unique collectible pieces across outfits, wigs, pets, and curios.',
    actionTab: 'catalog',
    actionLabel: 'View Catalog',
    reward: {
      packTitle: 'Silver Archivist Pack',
      packSubtitle: '2 Rare+ collectibles',
      count: 2,
      pool: 'mixed',
      minRarity: 'rare',
    },
    getProgress: (save) => ({
      current: Math.min(25, save.discoveredIds.length),
      target: 25,
    }),
  },
  {
    id: 'style_collect_50',
    tier: 4,
    category: 'style',
    title: 'Grand Collector (50 Unique)',
    description: 'Discover 50 unique collectibles across outfits, salon styles, pets, and curios.',
    actionTab: 'catalog',
    actionLabel: 'View Catalog',
    reward: {
      packTitle: 'Grand Collector Chest',
      packSubtitle: '3 Epic+ archive collectibles',
      count: 3,
      pool: 'mixed',
      minRarity: 'epic',
    },
    getProgress: (save) => ({
      current: Math.min(50, save.discoveredIds.length),
      target: 50,
    }),
  },
];

export function getHobbyMissionMetricValue(
  save: SaveState,
  metric: HobbyUnlockMission['checkMetric']
): number {
  switch (metric) {
    case 'equippedCount':
      return getAllEquippedIdSet(save.equipped).size;
    case 'packsOpened':
      return (save.stats?.boxesOpened ?? 0) + (save.capsulesPoppedCount ?? 0);
    case 'itemsCraftedOrMended': {
      const restyledInInv = save.inventory.filter(
        (it) =>
          Boolean(it.customDyeHex) ||
          (it.fabricStamp && it.fabricStamp !== 'none') ||
          (it.craftTrim && it.craftTrim !== 'none') ||
          it.catalogId.startsWith('atelier_')
      ).length;
      return (
        Math.max(save.customRestylesCount ?? 0, restyledInInv) +
        (save.customDesignsCount ?? 0) +
        (save.stats?.itemsEvolved ?? 0)
      );
    }
    case 'styleDuelOrAuction':
      return (
        (save.stats?.duelsWon ?? 0) +
        (save.stats?.auctionsEntered ?? 0) +
        (save.stats?.auctionsWon ?? 0) +
        (save.clawPlaysCount ?? 0) +
        (save.raffleSpinsCount ?? 0) +
        (save.thriftFindsCount ?? 0)
      );
    case 'curioDisplaysCount': {
      const placedIds = new Set<string>();
      for (const disp of save.curatedDisplays ?? []) {
        for (const id of disp.slots ?? []) {
          if (id) placedIds.add(id);
        }
      }
      for (const id of save.curioCabinetSlots ?? []) {
        if (id) placedIds.add(id);
      }
      return placedIds.size;
    }
    case 'discoveredCount':
      return (save.discoveredIds ?? []).length;
    default:
      return 0;
  }
}

export function countReadyMissions(save: SaveState): number {
  const claimed = new Set(save.claimedMissionIds ?? []);
  const unlockedHobbies = new Set(save.unlockedHobbySeriesIds ?? []);
  let ready = 0;

  // Unclaimed Studio Level-Up Packs (earned via Studio Points)
  const levelInfo = computeStudioLevelInfo(save);
  ready += levelInfo.unclaimedLevelRewards.length;

  const activeStyling = getActiveStylingBrief(
    save.stylingBriefSeed ?? 0,
    save.equipped,
    save.inventory,
    save
  );
  if (activeStyling.isComplete) ready += 1;

  // Gallery Curation Challenges only unlock once Curate reveals at Studio Lv.2
  if (isStudioFeatureUnlocked('curateTab', levelInfo.level)) {
    const activeCuration = getActiveCurationChallenge(
      save.curationChallengeSeed ?? 0,
      save.curatedDisplays ?? [],
      save.inventory,
      save
    );
    if (activeCuration.isComplete) ready += 1;
  }

  for (const m of MILESTONE_MISSIONS) {
    if (claimed.has(m.id)) continue;
    if (levelInfo.level < MISSION_TIER_UNLOCK_LEVEL[m.tier]) continue;
    const { current, target } = m.getProgress(save);
    if (current >= target) ready += 1;
  }

  for (const hm of HOBBY_UNLOCK_MISSIONS) {
    if (claimed.has(hm.missionId) || unlockedHobbies.has(hm.seriesId)) continue;
    if (getHobbyMissionMetricValue(save, hm.checkMetric) >= hm.targetValue) {
      ready += 1;
    }
  }

  return ready;
}

export function getRarityLabel(r: Rarity): string {
  return RARITY_META[r]?.label ?? r;
}
