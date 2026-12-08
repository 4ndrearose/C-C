import { CatalogItem, CollectionId, OwnedItem, Rarity } from './types';

export type SeriesCatalogItem = CatalogItem;

export interface SeriesDefinition {
  seriesId: string;
  seriesName: string;
  seriesNumber: number;
  collectionId: CollectionId;
  unlockMissionId?: string;
  unlockTier?: 'starter' | 'mid' | 'collector';
  themeColors?: [string, string] | string[];
  grandPrizeCatalogId?: string;
  itemIds?: string[];
  items: CatalogItem[];
  grandPrize: CatalogItem;
}

export interface RawSeriesEntry {
  seriesId: string;
  seriesName: string;
  seriesNumber: number;
  collectionId: CollectionId;
  unlockMissionId?: string;
  unlockTier?: 'starter' | 'mid' | 'collector';
  themeColors?: [string, string] | string[];
  grandPrizeCatalogId?: string;
  itemIds?: string[];
  items?: CatalogItem[];
  grandPrize?: CatalogItem;
}

export interface SeriesCatalogPayload {
  version?: number;
  schema_version?: string;
  series: RawSeriesEntry[];
  items?: CatalogItem[];
}

export interface SeriesCatalogIndex {
  version: number;
  seriesList: SeriesDefinition[];
  bySeriesId: Map<string, SeriesDefinition>;
  byCatalogId: Map<string, CatalogItem>;
  items: CatalogItem[];
}

export interface SeriesProgress {
  seriesId: string;
  seriesName: string;
  seriesNumber: number;
  collectionId: CollectionId;
  unlockMissionId?: string;
  unlockTier?: 'starter' | 'mid' | 'collector';
  themeColors?: [string, string] | string[];
  collectedCount: number;
  requiredCount: number;
  progressRatio: number; // 0..1
  missingCatalogIds: string[];
  items: CatalogItem[];
  grandPrizeItem: CatalogItem;
  isClaimed: boolean;
  canClaimGrandPrize: boolean;
}

/**
 * Creates an indexed lookup from the raw series catalog JSON payload.
 * Supports both v9 flat `{ series (with itemIds & grandPrizeCatalogId), items }`
 * and legacy nested `{ series: [{ items, grandPrize }] }` schemas.
 */
export function createSeriesCatalogIndex(payload: SeriesCatalogPayload): SeriesCatalogIndex {
  const byCatalogId = new Map<string, CatalogItem>();
  const bySeriesId = new Map<string, SeriesDefinition>();
  const allItems: CatalogItem[] = [];

  if (Array.isArray(payload.items)) {
    for (const item of payload.items) {
      if (!byCatalogId.has(item.catalogId)) {
        byCatalogId.set(item.catalogId, item);
        allItems.push(item);
      }
    }
  }

  const seriesList: SeriesDefinition[] = [];
  for (const raw of payload.series || []) {
    const resolvedItems: CatalogItem[] = [];
    if (Array.isArray(raw.items) && raw.items.length > 0) {
      for (const item of raw.items) {
        if (!byCatalogId.has(item.catalogId)) {
          byCatalogId.set(item.catalogId, item);
          allItems.push(item);
        }
        resolvedItems.push(byCatalogId.get(item.catalogId)!);
      }
    } else if (Array.isArray(raw.itemIds)) {
      for (const cid of raw.itemIds) {
        const found = byCatalogId.get(cid);
        if (found) resolvedItems.push(found);
      }
    }

    let grandPrize =
      raw.grandPrize ??
      (raw.grandPrizeCatalogId ? byCatalogId.get(raw.grandPrizeCatalogId) : undefined) ??
      resolvedItems.find((i) => i.isSeriesGrandPrize) ??
      resolvedItems.find((i) => i.rarity === 'mythic') ??
      resolvedItems[0];

    if (grandPrize && !byCatalogId.has(grandPrize.catalogId)) {
      byCatalogId.set(grandPrize.catalogId, grandPrize);
      allItems.push(grandPrize);
    }

    // Regular items in the completion checklist exclude the Grand Prize item itself unless it's the only item
    const checklistItems = resolvedItems.filter(
      (it) => !it.isSeriesGrandPrize && (!grandPrize || it.catalogId !== grandPrize.catalogId)
    );
    const seriesItems = checklistItems.length > 0 ? checklistItems : resolvedItems;

    const def: SeriesDefinition = {
      seriesId: raw.seriesId,
      seriesName: raw.seriesName,
      seriesNumber: raw.seriesNumber,
      collectionId: raw.collectionId,
      unlockMissionId: raw.unlockMissionId,
      unlockTier: raw.unlockTier,
      themeColors: raw.themeColors,
      grandPrizeCatalogId: grandPrize?.catalogId ?? raw.grandPrizeCatalogId,
      itemIds: raw.itemIds ?? resolvedItems.map((i) => i.catalogId),
      items: seriesItems,
      grandPrize,
    };

    seriesList.push(def);
    bySeriesId.set(def.seriesId, def);
  }

  return {
    version: payload.version || 9,
    seriesList,
    bySeriesId,
    byCatalogId,
    items: allItems,
  };
}

/**
 * Computes progress for a single series given discovered/owned item IDs and claimed grand prizes.
 */
export function computeSeriesProgress(
  catalogIndex: SeriesCatalogIndex,
  seriesId: string,
  discoveredIds: Iterable<string> | OwnedItem[],
  claimedSeriesGrandPrizeIds: string[] = []
): SeriesProgress | null {
  const series = catalogIndex.bySeriesId.get(seriesId);
  if (!series) return null;

  const discoveredSet = new Set<string>();
  for (const entry of discoveredIds as Iterable<string | OwnedItem>) {
    discoveredSet.add(typeof entry === 'string' ? entry : entry.catalogId);
  }
  const claimedSet = new Set<string>(claimedSeriesGrandPrizeIds || []);

  const seriesItems = series.items || [];
  const requiredCount = seriesItems.length;
  let collectedCount = 0;
  const missingCatalogIds: string[] = [];

  for (const item of seriesItems) {
    if (discoveredSet.has(item.catalogId)) {
      collectedCount++;
    } else {
      missingCatalogIds.push(item.catalogId);
    }
  }

  const progressRatio = requiredCount > 0 ? collectedCount / requiredCount : 0;
  const isClaimed = claimedSet.has(series.seriesId);
  const canClaimGrandPrize = requiredCount > 0 && collectedCount >= requiredCount && !isClaimed;

  return {
    seriesId: series.seriesId,
    seriesName: series.seriesName,
    seriesNumber: series.seriesNumber,
    collectionId: series.collectionId,
    unlockMissionId: series.unlockMissionId,
    unlockTier: series.unlockTier,
    themeColors: series.themeColors,
    collectedCount,
    requiredCount,
    progressRatio,
    missingCatalogIds,
    items: seriesItems,
    grandPrizeItem: series.grandPrize,
    isClaimed,
    canClaimGrandPrize,
  };
}

/**
 * Computes progress across all sub-series given discovered item IDs and claimed grand prizes.
 */
export function getAllSeriesProgress(
  catalogIndex: SeriesCatalogIndex,
  discoveredIds: string[] | OwnedItem[],
  claimedSeriesGrandPrizeIds: string[],
  collectionIdFilter?: CollectionId
): SeriesProgress[] {
  const results: SeriesProgress[] = [];

  for (const series of catalogIndex.seriesList) {
    if (collectionIdFilter && series.collectionId !== collectionIdFilter) {
      continue;
    }
    const progress = computeSeriesProgress(
      catalogIndex,
      series.seriesId,
      discoveredIds,
      claimedSeriesGrandPrizeIds
    );
    if (progress) results.push(progress);
  }

  return results;
}

export interface BlindBoxPoolOptions {
  seriesIds?: string[];
  unlockedSeriesIds?: Iterable<string>;
  includeGrandPrizes?: boolean;
}

/**
 * Builds a filtered blind box / booster item pool across selected or unlocked series.
 */
export function buildSeriesBlindBoxPool(
  catalogIndex: SeriesCatalogIndex,
  options: BlindBoxPoolOptions = {}
): SeriesCatalogItem[] {
  const { seriesIds, unlockedSeriesIds, includeGrandPrizes = false } = options;
  const filterSet = seriesIds && seriesIds.length > 0 ? new Set(seriesIds) : null;
  const unlockedSet = unlockedSeriesIds ? new Set(unlockedSeriesIds) : null;

  const pool: SeriesCatalogItem[] = [];
  for (const series of catalogIndex.seriesList) {
    if (filterSet && !filterSet.has(series.seriesId)) continue;
    if (unlockedSet && series.seriesId.startsWith('series_hobby_') && !unlockedSet.has(series.seriesId)) {
      continue;
    }
    for (const item of series.items) {
      if (!includeGrandPrizes && item.isSeriesGrandPrize) continue;
      pool.push(item);
    }
    if (includeGrandPrizes && series.grandPrize && !series.items.some((i) => i.catalogId === series.grandPrize.catalogId)) {
      pool.push(series.grandPrize);
    }
  }
  return pool;
}

export interface RollSeriesOptions {
  tier: { rates: Record<Rarity, number> };
  isChaseRadar?: boolean;
}

/**
 * Rolls one item from a blind box pool weighted by tier rarity rates (with Chase Radar Mythic/Epic bias).
 */
export function rollSeriesBlindBoxItem(
  pool: SeriesCatalogItem[],
  options: RollSeriesOptions
): SeriesCatalogItem | null {
  if (!pool || pool.length === 0) return null;

  const { tier, isChaseRadar = false } = options;
  const baseRates = tier.rates || { common: 0.45, uncommon: 0.3, rare: 0.17, epic: 0.06, mythic: 0.02 };

  const effectiveRates: Record<Rarity, number> = isChaseRadar
    ? { common: 0, uncommon: 0, rare: 0, epic: 0.55, mythic: 0.45 }
    : baseRates;

  const rarities: Rarity[] = ['mythic', 'epic', 'rare', 'uncommon', 'common'];
  const totalWeight = rarities.reduce((acc, r) => acc + Math.max(0, effectiveRates[r] ?? 0), 0);
  let roll = Math.random() * (totalWeight > 0 ? totalWeight : 1);
  let targetRarity: Rarity = 'common';

  for (const r of rarities) {
    const w = Math.max(0, effectiveRates[r] ?? 0);
    if (roll < w) {
      targetRarity = r;
      break;
    }
    roll -= w;
  }

  let candidates = pool.filter((item) => item.rarity === targetRarity);
  if (candidates.length === 0) {
    // Fallback toward closest available rarity
    const order: Rarity[] =
      targetRarity === 'mythic' || targetRarity === 'epic'
        ? ['mythic', 'epic', 'rare', 'uncommon', 'common']
        : ['common', 'uncommon', 'rare', 'epic', 'mythic'];
    for (const fallbackRarity of order) {
      candidates = pool.filter((item) => item.rarity === fallbackRarity);
      if (candidates.length > 0) break;
    }
  }

  const finalPool = candidates.length > 0 ? candidates : pool;
  return finalPool[Math.floor(Math.random() * finalPool.length)];
}
