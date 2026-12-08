import type {
  SeriesCatalogIndex,
  SeriesCatalogItem,
  SeriesProgress,
} from './seriesCatalog';
import {
  buildSeriesBlindBoxPool,
  computeSeriesProgress,
  rollSeriesBlindBoxItem,
} from './seriesCatalog';

export type HobbyUnlockTier = 'starter' | 'mid' | 'collector';

export interface HobbyUnlockMission {
  missionId: string;
  seriesId: string;
  title: string;
  description: string;
  tier: HobbyUnlockTier;
  themeColors: [string, string];
  boosterPackTitle: string;
  boosterCardCount: number;
  checkMetric:
    | 'equippedCount'
    | 'packsOpened'
    | 'itemsCraftedOrMended'
    | 'styleDuelOrAuction'
    | 'curioDisplaysCount'
    | 'discoveredCount';
  targetValue: number;
}

/**
 * Tiered milestone pacing for the 14 Hobby Mini-Series:
 * - Starter (5 series): unlock in the first few minutes of play
 * - Mid (5 series): unlock via crafting, mending, or duel/auction actions
 * - Collector (4 series): unlock via Curio Cabinet & discovery milestones
 */
export const HOBBY_UNLOCK_MISSIONS: HobbyUnlockMission[] = [
  // STARTER HOBBIES
  {
    missionId: 'mission_hobby_pizza',
    seriesId: 'series_hobby_pizza',
    title: 'Midnight Slice Run',
    description: 'Open 2 Blind Boxes or Booster Packs.',
    tier: 'starter',
    themeColors: ['#DC2626', '#F59E0B'],
    boosterPackTitle: 'Pizza! Pizza! Pizza! Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'packsOpened',
    targetValue: 2,
  },
  {
    missionId: 'mission_hobby_music',
    seriesId: 'series_hobby_music',
    title: 'Soundcheck Ready',
    description: 'Equip 3 wearables on your paperdoll.',
    tier: 'starter',
    themeColors: ['#7C3AED', '#F59E0B'],
    boosterPackTitle: 'Music & Vinyl Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'equippedCount',
    targetValue: 3,
  },
  {
    missionId: 'mission_hobby_books',
    seriesId: 'series_hobby_books',
    title: 'Quiet Reading Corner',
    description: 'Discover 10 unique items in your catalog.',
    tier: 'starter',
    themeColors: ['#78350F', '#0F766E'],
    boosterPackTitle: 'Archivist & Bookshop Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'discoveredCount',
    targetValue: 10,
  },
  {
    missionId: 'mission_hobby_camping',
    seriesId: 'series_hobby_camping',
    title: 'First Campfire',
    description: 'Discover 15 unique items in your catalog.',
    tier: 'starter',
    themeColors: ['#B45309', '#1E3A8A'],
    boosterPackTitle: 'Campfire & Lantern Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'discoveredCount',
    targetValue: 15,
  },
  {
    missionId: 'mission_hobby_school',
    seriesId: 'series_hobby_school',
    title: 'Study Session',
    description: 'Equip 4 wearables on your paperdoll.',
    tier: 'starter',
    themeColors: ['#1E40AF', '#15803D'],
    boosterPackTitle: 'Campus & Study Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'equippedCount',
    targetValue: 4,
  },

  // MID-TIER HOBBIES
  {
    missionId: 'mission_hobby_warhammer',
    seriesId: 'series_hobby_warhammer',
    title: 'Primer & Brush',
    description: 'Craft, trim, or mend 1 item in the Atelier.',
    tier: 'mid',
    themeColors: ['#1D4ED8', '#EAB308'],
    boosterPackTitle: 'Miniature Painting Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'itemsCraftedOrMended',
    targetValue: 1,
  },
  {
    missionId: 'mission_hobby_mtg',
    seriesId: 'series_hobby_mtg',
    title: 'Tap for Mana',
    description: 'Complete 1 Style Duel or Storage Auction.',
    tier: 'mid',
    themeColors: ['#4C1D95', '#F59E0B'],
    boosterPackTitle: 'Magic: The Gathering Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'styleDuelOrAuction',
    targetValue: 1,
  },
  {
    missionId: 'mission_hobby_bass',
    seriesId: 'series_hobby_bass',
    title: 'Low-End Groove',
    description: 'Complete 2 Style Duels or Storage Auctions.',
    tier: 'mid',
    themeColors: ['#991B1B', '#F59E0B'],
    boosterPackTitle: 'Bass Guitar Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'styleDuelOrAuction',
    targetValue: 2,
  },
  {
    missionId: 'mission_hobby_cooking',
    seriesId: 'series_hobby_cooking',
    title: 'Bistro Prep',
    description: 'Craft, trim, or mend 2 items in the Atelier.',
    tier: 'mid',
    themeColors: ['#DC2626', '#334155'],
    boosterPackTitle: 'Bistro Chef Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'itemsCraftedOrMended',
    targetValue: 2,
  },
  {
    missionId: 'mission_hobby_hiking',
    seriesId: 'series_hobby_hiking',
    title: 'Ridge Trailhead',
    description: 'Open 6 Blind Boxes or Booster Packs.',
    tier: 'mid',
    themeColors: ['#4D7C0F', '#92400E'],
    boosterPackTitle: 'Hiking Trail Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'packsOpened',
    targetValue: 6,
  },

  // COLLECTOR HOBBIES
  {
    missionId: 'mission_hobby_crystals',
    seriesId: 'series_hobby_crystals',
    title: 'Specimen Shelf',
    description: 'Place 2 curios in your Curio Cabinet or Displays.',
    tier: 'collector',
    themeColors: ['#7E22CE', '#14B8A6'],
    boosterPackTitle: 'Crystals & Geodes Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'curioDisplaysCount',
    targetValue: 2,
  },
  {
    missionId: 'mission_hobby_motorcycle',
    seriesId: 'series_hobby_motorcycle',
    title: 'Cafe Racer Run',
    description: 'Discover 35 unique items in your catalog.',
    tier: 'collector',
    themeColors: ['#18181B', '#DC2626'],
    boosterPackTitle: 'Motorcycle & Moto Gear Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'discoveredCount',
    targetValue: 35,
  },
  {
    missionId: 'mission_hobby_travel',
    seriesId: 'series_hobby_travel',
    title: 'Passport Stamped',
    description: 'Place 4 curios in your Curio Cabinet or Displays.',
    tier: 'collector',
    themeColors: ['#0284C7', '#F59E0B'],
    boosterPackTitle: 'Travel & Jetsetter Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'curioDisplaysCount',
    targetValue: 4,
  },
  {
    missionId: 'mission_hobby_backpacking',
    seriesId: 'series_hobby_backpacking',
    title: 'Alpine Basecamp',
    description: 'Discover 50 unique items in your catalog.',
    tier: 'collector',
    themeColors: ['#2D5A27', '#D97706'],
    boosterPackTitle: 'Backpacking Expedition Foil Booster',
    boosterCardCount: 4,
    checkMetric: 'discoveredCount',
    targetValue: 50,
  },
];

export function isHobbySeries(seriesId: string): boolean {
  return seriesId.startsWith('series_hobby_');
}

export function isHobbySeriesUnlocked(
  seriesId: string,
  unlockedHobbySeriesIds: Iterable<string> = []
): boolean {
  if (!isHobbySeries(seriesId)) return true;
  for (const id of unlockedHobbySeriesIds) {
    if (id === seriesId) return true;
  }
  return false;
}

/**
 * Separates shelf/curio collectibles (`isDisplayOnly`) from paperdoll wearables
 * so `SpriteGenerator.ts` skips 4-view mannequin templates for shelf curios.
 */
export function isWearablePaperdollItem(item: Pick<SeriesCatalogItem, 'isDisplayOnly' | 'category'>): boolean {
  if (item.isDisplayOnly) return false;
  return item.category !== 'trinket';
}

/**
 * Generates a guaranteed multi-card Foil Booster Pack for a newly unlocked
 * Hobby Mini-Series (passed straight into `UnboxingModal`).
 */
export function rollHobbyBoosterPack(
  index: SeriesCatalogIndex,
  seriesId: string,
  cardCount = 4
): SeriesCatalogItem[] {
  const pool = buildSeriesBlindBoxPool(index, {
    seriesIds: [seriesId],
    includeGrandPrizes: false,
  });

  const drops: SeriesCatalogItem[] = [];
  for (let i = 0; i < cardCount; i++) {
    // Guarantee at least one Rare+ foil card on the final slot
    const rates =
      i === cardCount - 1
        ? { common: 0, uncommon: 0.15, rare: 0.45, epic: 0.3, mythic: 0.1 }
        : { common: 0.42, uncommon: 0.3, rare: 0.18, epic: 0.08, mythic: 0.02 };

    const picked = rollSeriesBlindBoxItem(pool, { tier: { rates } });
    if (picked) drops.push(picked);
  }
  return drops;
}

/**
 * Evaluates a series Grand Prize claim cleanly using `string[]` seriesId keys.
 */
export function claimSeriesGrandPrize(
  index: SeriesCatalogIndex,
  seriesId: string,
  discoveredOrOwnedIds: Iterable<string>,
  claimedSeriesGrandPrizeIds: string[]
): {
  claimed: boolean;
  grandPrizeItem: SeriesCatalogItem | null;
  nextClaimedIds: string[];
  progress: SeriesProgress | null;
} {
  const progress = computeSeriesProgress(
    index,
    seriesId,
    discoveredOrOwnedIds,
    claimedSeriesGrandPrizeIds
  );
  if (!progress || !progress.canClaimGrandPrize || !progress.grandPrizeItem) {
    return {
      claimed: false,
      grandPrizeItem: null,
      nextClaimedIds: claimedSeriesGrandPrizeIds,
      progress,
    };
  }
  return {
    claimed: true,
    grandPrizeItem: progress.grandPrizeItem,
    nextClaimedIds: [...claimedSeriesGrandPrizeIds, seriesId],
    progress,
  };
}
