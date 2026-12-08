import { ALL_CATALOG_ITEMS, getAllEquippedIdSet, getCatalogItem } from './itemEngine';
import {
  getMiniatureItem,
  MINIATURE_CATALOG,
} from './miniaturesCatalog';
import {
  getThriftProvenanceForItem,
  getThriftVaultRegularIds,
} from './thriftVaultCatalog';
import { DUP_TOKEN_TARGET, getDuplicateShardValue } from './missionsEngine';
import {
  BingoCardState,
  BingoGoalKind,
  BingoTile,
  CatalogItem,
  DollhouseRoomId,
  EquippedSlots,
  OwnedItem,
  OwnedMiniature,
  Rarity,
  SaveState,
  StoryChapterId,
  ThriftBinSpot,
  ThriftTagTier,
} from './types';

// ============================================================================
// 1. RUMMAGE THRIFT BIN ENGINE
// ============================================================================

const BIN_FABRIC_SWATCHES = [
  { bg: '#8B3A4C', accent: '#E8C589' },
  { bg: '#3B666B', accent: '#D8EBE9' },
  { bg: '#6E5A4B', accent: '#E5CFAF' },
  { bg: '#4E6B4F', accent: '#DCEBD8' },
  { bg: '#5B4978', accent: '#E3D5F5' },
  { bg: '#A65B3A', accent: '#F5DEC6' },
  { bg: '#2F4668', accent: '#C6D9F2' },
  { bg: '#9B7A54', accent: '#F5E7CE' },
];

export function getLocalDateKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function generateThriftBinPile(
  luckBonusPct: number,
  discoveredSet: Set<string>,
  seedOffset = 0
): ThriftBinSpot[] {
  const vaultIds = getThriftVaultRegularIds();
  const nonVaultPool = ALL_CATALOG_ITEMS.filter(
    (it) =>
      it.collectionId !== 'thriftVault' &&
      !it.isSeriesGrandPrize &&
      !it.vaultMonth &&
      !it.catalogId.startsWith('atelier_')
  );
  const luckScale = Math.max(0, Math.min(50, luckBonusPct)) / 100;

  // 12 tactile overlapping spots arranged cleanly inside the rummage crate (3 rows x 4 cols with jitter)
  const spots: ThriftBinSpot[] = [];
  const vaultSlots = new Set<number>();
  // Always guarantee 2 to 3 wax-sealed Exclusive Thrift Vault finds hidden in every fresh bin!
  const vaultCount = Math.random() < 0.35 + luckScale * 0.5 ? 3 : 2;
  while (vaultSlots.size < vaultCount) {
    vaultSlots.add(Math.floor(Math.random() * 12));
  }

  for (let i = 0; i < 12; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const xPct = 15 + col * 23 + (Math.random() * 6 - 3);
    const yPct = 20 + row * 28 + (Math.random() * 6 - 3);
    const rotDeg = Math.round((Math.random() - 0.5) * 26);

    let item: CatalogItem;
    let tagTier: ThriftTagTier;

    if (vaultSlots.has(i) && vaultIds.length > 0) {
      const missingVault = vaultIds.filter((id) => !discoveredSet.has(id));
      const useMissing = missingVault.length > 0 && Math.random() < 0.65 + luckScale * 0.4;
      const pickId = useMissing
        ? missingVault[Math.floor(Math.random() * missingVault.length)]
        : vaultIds[Math.floor(Math.random() * vaultIds.length)];
      item = getCatalogItem(pickId);
      tagTier = 'waxSeal';
    } else {
      const rareRoll = Math.random() - luckScale * 0.25;
      const isSatin = rareRoll < 0.32;
      tagTier = isSatin ? 'satin' : 'paper';
      const targetRarities: Rarity[] = isSatin ? ['rare', 'epic'] : ['common', 'uncommon'];
      const filtered = nonVaultPool.filter((it) => targetRarities.includes(it.rarity));
      const pool = filtered.length > 0 ? filtered : nonVaultPool;
      item = pool[Math.floor(Math.random() * pool.length)];
    }

    const swatch = BIN_FABRIC_SWATCHES[(i + seedOffset) % BIN_FABRIC_SWATCHES.length];
    const prov = getThriftProvenanceForItem(item.catalogId);
    // Wax-seal pieces sit deeper in the pile (depth 2) so digging feels rewarding!
    const depth = tagTier === 'waxSeal' ? 2 : tagTier === 'satin' ? 1 : i % 3 === 0 ? 0 : 1;

    spots.push({
      id: `bin_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      catalogId: item.catalogId,
      xPct: Math.round(xPct),
      yPct: Math.round(yPct),
      rotDeg,
      depth,
      tagTier,
      swatchHex: item.palette?.primary || swatch.bg,
      accentHex: item.palette?.accent || swatch.accent,
      excavated: false,
      provenanceNote: prov.note,
      provenanceYear: prov.year,
    });
  }

  return spots;
}

// ============================================================================
// 2. 4x4 COLLECTOR BINGO ENGINE
// ============================================================================

interface BingoTemplate {
  kind: BingoGoalKind;
  shortLabel: string;
  target: number;
}

const BINGO_TILE_POOL: BingoTemplate[] = [
  { kind: 'thriftDig', shortLabel: 'Restore 2 Thrift', target: 2 },
  { kind: 'thriftDig', shortLabel: 'Restore 4 Thrift', target: 4 },
  { kind: 'vaultFind', shortLabel: '1 Wax-Seal Gem', target: 1 },
  { kind: 'vaultFind', shortLabel: '2 Wax-Seal Gems', target: 2 },
  { kind: 'capsulePop', shortLabel: 'Pop 1 Capsule', target: 1 },
  { kind: 'capsulePop', shortLabel: 'Pop 2 Capsules', target: 2 },
  { kind: 'clawPlay', shortLabel: 'Drop Claw 1×', target: 1 },
  { kind: 'clawPlay', shortLabel: 'Drop Claw 3×', target: 3 },
  { kind: 'dollhousePlace', shortLabel: 'Place 2 Minis', target: 2 },
  { kind: 'dollhousePlace', shortLabel: 'Place 4 Minis', target: 4 },
  { kind: 'recycleDup', shortLabel: 'Recycle 1 Spare', target: 1 },
  { kind: 'recycleDup', shortLabel: 'Recycle 3 Spares', target: 3 },
  { kind: 'raffleSpin', shortLabel: 'Spin Raffle 1×', target: 1 },
  { kind: 'raffleSpin', shortLabel: 'Spin Raffle 2×', target: 2 },
  { kind: 'saveLook', shortLabel: 'Save 1 Look', target: 1 },
  { kind: 'capsulePop', shortLabel: 'Pop 3 Capsules', target: 3 },
];

export interface BingoLineDef {
  id: string;
  label: string;
  indices: [number, number, number, number];
  rewardTokens: number;
  rewardTickets: number;
}

export const BINGO_LINES: BingoLineDef[] = [
  { id: 'row_0', label: 'Row 1', indices: [0, 1, 2, 3], rewardTokens: 2, rewardTickets: 1 },
  { id: 'row_1', label: 'Row 2', indices: [4, 5, 6, 7], rewardTokens: 2, rewardTickets: 1 },
  { id: 'row_2', label: 'Row 3', indices: [8, 9, 10, 11], rewardTokens: 2, rewardTickets: 1 },
  { id: 'row_3', label: 'Row 4', indices: [12, 13, 14, 15], rewardTokens: 2, rewardTickets: 1 },
  { id: 'col_0', label: 'Col 1', indices: [0, 4, 8, 12], rewardTokens: 2, rewardTickets: 1 },
  { id: 'col_1', label: 'Col 2', indices: [1, 5, 9, 13], rewardTokens: 2, rewardTickets: 1 },
  { id: 'col_2', label: 'Col 3', indices: [2, 6, 10, 14], rewardTokens: 2, rewardTickets: 1 },
  { id: 'col_3', label: 'Col 4', indices: [3, 7, 11, 15], rewardTokens: 2, rewardTickets: 1 },
  { id: 'diag_1', label: 'Diag ↘', indices: [0, 5, 10, 15], rewardTokens: 3, rewardTickets: 2 },
  { id: 'diag_2', label: 'Diag ↙', indices: [3, 6, 9, 12], rewardTokens: 3, rewardTickets: 2 },
];

export function createBingoCard(seed = 1, blackoutsCompleted = 0): BingoCardState {
  // Deterministic shuffle per seed so boards feel varied yet crisp
  const items = [...BINGO_TILE_POOL];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.abs((seed * 73 + i * 37) % (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  const tiles: BingoTile[] = items.slice(0, 16).map((tpl, idx) => ({
    id: `bt_${seed}_${idx}`,
    kind: tpl.kind,
    shortLabel: tpl.shortLabel,
    target: tpl.target,
    progress: 0,
    stamped: false,
  }));

  return {
    seed,
    tiles,
    claimedLineIds: [],
    blackoutClaimed: false,
    blackoutsCompleted,
  };
}

export function advanceBingoProgress(
  card: BingoCardState,
  kind: BingoGoalKind,
  delta = 1
): BingoCardState {
  let changed = false;
  const tiles = card.tiles.map((t) => {
    if (t.kind !== kind || t.stamped) return t;
    const nextProgress = Math.min(t.target, t.progress + delta);
    if (nextProgress !== t.progress) {
      changed = true;
      return { ...t, progress: nextProgress };
    }
    return t;
  });
  return changed ? { ...card, tiles } : card;
}

export function evaluateBingoCard(card: BingoCardState): {
  completedLineIds: string[];
  claimableLines: BingoLineDef[];
  readyToStampCount: number;
  stampedCount: number;
  isBlackoutReady: boolean;
} {
  const completedLineIds: string[] = [];
  for (const line of BINGO_LINES) {
    if (line.indices.every((idx) => card.tiles[idx]?.stamped)) {
      completedLineIds.push(line.id);
    }
  }
  const claimableLines = BINGO_LINES.filter(
    (line) => completedLineIds.includes(line.id) && !card.claimedLineIds.includes(line.id)
  );
  const readyToStampCount = card.tiles.filter((t) => !t.stamped && t.progress >= t.target).length;
  const stampedCount = card.tiles.filter((t) => t.stamped).length;
  const isBlackoutReady = stampedCount === 16 && !card.blackoutClaimed;

  return {
    completedLineIds,
    claimableLines,
    readyToStampCount,
    stampedCount,
    isBlackoutReady,
  };
}

// ============================================================================
// 3. LUCKY RAFFLE DRUM ENGINE
// ============================================================================

export type RafflePrizeKind = 'tokens' | 'goldSphere' | 'vaultItem' | 'wildStamp';

export interface RafflePrizeResult {
  kind: RafflePrizeKind;
  label: string;
  amount: number;
  catalogId?: string;
}

export function rollRafflePrize(
  luckBonusPct: number,
  discoveredSet: Set<string>
): RafflePrizeResult {
  const luckScale = Math.max(0, Math.min(50, luckBonusPct)) / 100;
  const r = Math.random();
  if (r < 0.22 + luckScale * 0.28) {
    const vaultIds = getThriftVaultRegularIds();
    const missing = vaultIds.filter((id) => !discoveredSet.has(id));
    const pool = missing.length > 0 ? missing : vaultIds;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return {
      kind: 'vaultItem',
      label: 'Thrift Vault Find',
      amount: 1,
      catalogId: pick,
    };
  }
  if (r < 0.48 + luckScale * 0.2) {
    return {
      kind: 'goldSphere',
      label: 'Gold Mini Sphere',
      amount: 1,
    };
  }
  if (r < 0.72) {
    return {
      kind: 'wildStamp',
      label: 'Bingo Wild Stamp',
      amount: 1,
    };
  }
  return {
    kind: 'tokens',
    label: '+3 Arcade Tokens',
    amount: 3,
  };
}

// ============================================================================
// 4. UNIFIED DUPLICATE ALCHEMY (FASHION + MINIATURES)
// ============================================================================

export interface UnifiedDuplicateSummary {
  spareFashionInstances: OwnedItem[];
  spareMiniInstances: OwnedMiniature[];
  totalSpareCount: number;
  totalShardValue: number;
  estimatedTokenYield: number;
}

export function getTokenYieldForRarity(rarity: Rarity): number {
  return getDuplicateShardValue(rarity);
}

export function getUnifiedDuplicateSummary(
  inventory: OwnedItem[],
  equipped: EquippedSlots,
  ownedMiniatures: OwnedMiniature[],
  placedMiniInstanceIds: Set<string>
): UnifiedDuplicateSummary {
  const equippedIds = getAllEquippedIdSet(equipped);
  const fashionGroups = new Map<string, OwnedItem[]>();
  for (const item of inventory) {
    const arr = fashionGroups.get(item.catalogId) ?? [];
    arr.push(item);
    fashionGroups.set(item.catalogId, arr);
  }

  const spareFashionInstances: OwnedItem[] = [];
  for (const [, copies] of fashionGroups.entries()) {
    if (copies.length <= 1) continue;
    // Keep highest-grade or equipped copy, mark remaining unequipped copies as spares
    const sorted = [...copies].sort((a, b) => {
      const aEq = equippedIds.has(a.instanceId) ? 1 : 0;
      const bEq = equippedIds.has(b.instanceId) ? 1 : 0;
      if (bEq !== aEq) return bEq - aEq;
      return (b.slabGrade ?? 0) - (a.slabGrade ?? 0);
    });
    for (let i = 1; i < sorted.length; i++) {
      if (!equippedIds.has(sorted[i].instanceId)) {
        spareFashionInstances.push(sorted[i]);
      }
    }
  }

  const miniGroups = new Map<string, OwnedMiniature[]>();
  for (const m of ownedMiniatures) {
    const arr = miniGroups.get(m.miniId) ?? [];
    arr.push(m);
    miniGroups.set(m.miniId, arr);
  }

  const spareMiniInstances: OwnedMiniature[] = [];
  for (const [, copies] of miniGroups.entries()) {
    if (copies.length <= 1) continue;
    const sorted = [...copies].sort((a, b) => {
      const aPl = placedMiniInstanceIds.has(a.instanceId) ? 1 : 0;
      const bPl = placedMiniInstanceIds.has(b.instanceId) ? 1 : 0;
      if (bPl !== aPl) return bPl - aPl;
      return (b.finish === 'gold' ? 3 : b.finish === 'glow' ? 2 : b.finish === 'flocked' ? 1 : 0) -
        (a.finish === 'gold' ? 3 : a.finish === 'glow' ? 2 : a.finish === 'flocked' ? 1 : 0);
    });
    for (let i = 1; i < sorted.length; i++) {
      if (!placedMiniInstanceIds.has(sorted[i].instanceId)) {
        spareMiniInstances.push(sorted[i]);
      }
    }
  }

  let totalShardValue = 0;
  for (const f of spareFashionInstances) {
    const cat = getCatalogItem(f.catalogId);
    totalShardValue += getDuplicateShardValue(cat.rarity);
  }
  for (const m of spareMiniInstances) {
    const cat = getMiniatureItem(m.miniId);
    totalShardValue += getDuplicateShardValue(cat?.rarity ?? 'common');
  }
  const estimatedTokenYield = Math.floor(totalShardValue / DUP_TOKEN_TARGET);

  return {
    spareFashionInstances,
    spareMiniInstances,
    totalSpareCount: spareFashionInstances.length + spareMiniInstances.length,
    totalShardValue,
    estimatedTokenYield,
  };
}

// ============================================================================
// 5. GRANDMA CLARA'S 6-CHAPTER VISUAL STORYLINE
// ============================================================================

export interface StoryGoalCheck {
  id: string;
  label: string;
  current: number;
  target: number;
  icon: 'dress' | 'thrift' | 'capsule' | 'dollhouse' | 'claw' | 'bingo' | 'vault' | 'recycle' | 'raffle' | 'look';
}

export interface StoryChapterDef {
  id: StoryChapterId;
  chapterNum: number;
  title: string;
  postcardCaption: string;
  characterName: string;
  paletteHex: string;
  accentHex: string;
  unlocksRoomId?: DollhouseRoomId;
  rewardTokens: number;
  rewardTickets: number;
  rewardWildStamps: number;
  rewardGoldSphere?: boolean;
  rewardVaultItem?: boolean;
  evaluateGoals: (save: SaveState, ctx: {
    equippedCount: number;
    placedMiniCount: number;
    bingoLinesCount: number;
    hasChaseMini: boolean;
    decoratedRoomsCount: number;
    savedLooksCount: number;
  }) => StoryGoalCheck[];
}

export const STORY_CHAPTERS: StoryChapterDef[] = [
  {
    id: 'ch1_shutters',
    chapterNum: 1,
    title: 'Open the Shutters',
    postcardCaption: 'Clara’s keys still fit the dusty brass lock.',
    characterName: 'Grandma Clara',
    paletteHex: '#26676C',
    accentHex: '#E5B459',
    unlocksRoomId: 'starterLoft',
    rewardTokens: 2,
    rewardTickets: 1,
    rewardWildStamps: 0,
    evaluateGoals: (save, ctx) => [
      { id: 'g1_dress', label: 'Wear 2 pieces', current: Math.min(2, ctx.equippedCount), target: 2, icon: 'dress' },
      { id: 'g1_thrift', label: 'Restore 2 Thrift', current: Math.min(2, save.thriftFindsCount ?? 0), target: 2, icon: 'thrift' },
    ],
  },
  {
    id: 'ch2_crank',
    chapterNum: 2,
    title: 'The Brass Crank',
    postcardCaption: 'One turn drops a tiny world into your palm.',
    characterName: 'Mochi Tinkerer',
    paletteHex: '#C2410C',
    accentHex: '#F3C86A',
    unlocksRoomId: 'patisserieKitchen',
    rewardTokens: 3,
    rewardTickets: 1,
    rewardWildStamps: 1,
    evaluateGoals: (save, ctx) => [
      { id: 'g2_cap', label: 'Pop 1 Capsule', current: Math.min(1, save.capsulesPoppedCount ?? 0), target: 1, icon: 'capsule' },
      { id: 'g2_place', label: 'Place 3 Minis', current: Math.min(3, ctx.placedMiniCount), target: 3, icon: 'dollhouse' },
    ],
  },
  {
    id: 'ch3_claw',
    chapterNum: 3,
    title: 'The Velvet Claw',
    postcardCaption: 'Pip the arcade cat still guards the top shelf.',
    characterName: 'Pip the Cat',
    paletteHex: '#BE185D',
    accentHex: '#F9A8D4',
    unlocksRoomId: 'boutiqueCloset',
    rewardTokens: 3,
    rewardTickets: 2,
    rewardWildStamps: 1,
    evaluateGoals: (save, ctx) => [
      { id: 'g3_claw', label: 'Drop Claw 1×', current: Math.min(1, save.clawPlaysCount ?? 0), target: 1, icon: 'claw' },
      { id: 'g3_look', label: 'Save 1 Look', current: Math.min(1, ctx.savedLooksCount), target: 1, icon: 'look' },
      { id: 'g3_bingo', label: '1 Bingo Line', current: Math.min(1, ctx.bingoLinesCount), target: 1, icon: 'bingo' },
    ],
  },
  {
    id: 'ch4_wax',
    chapterNum: 4,
    title: 'Wax-Sealed Relics',
    postcardCaption: 'Every crimson seal hides a Paris trunk memory.',
    characterName: 'Grandma Clara',
    paletteHex: '#15803D',
    accentHex: '#E5B459',
    unlocksRoomId: 'botanicalConservatory',
    rewardTokens: 4,
    rewardTickets: 2,
    rewardWildStamps: 1,
    rewardVaultItem: true,
    evaluateGoals: (save) => [
      { id: 'g4_vault', label: '3 Vault Gems', current: Math.min(3, save.thriftVaultFindsCount ?? 0), target: 3, icon: 'vault' },
      { id: 'g4_raffle', label: 'Spin Raffle 1×', current: Math.min(1, save.raffleSpinsCount ?? 0), target: 1, icon: 'raffle' },
      { id: 'g4_dup', label: 'Recycle 2 Spares', current: Math.min(2, save.duplicatesRecycledCount ?? 0), target: 2, icon: 'recycle' },
    ],
  },
  {
    id: 'ch5_midnight',
    chapterNum: 5,
    title: 'Midnight Arcade Glow',
    postcardCaption: 'Neon bulbs flicker back to life above the café.',
    characterName: 'Pip & Mochi',
    paletteHex: '#7C3AED',
    accentHex: '#FDE047',
    unlocksRoomId: 'vinylLounge',
    rewardTokens: 4,
    rewardTickets: 3,
    rewardWildStamps: 1,
    rewardGoldSphere: true,
    evaluateGoals: (save, ctx) => [
      { id: 'g5_cap', label: 'Pop 4 Capsules', current: Math.min(4, save.capsulesPoppedCount ?? 0), target: 4, icon: 'capsule' },
      { id: 'g5_chase', label: '1 Chase Mini', current: ctx.hasChaseMini ? 1 : 0, target: 1, icon: 'dollhouse' },
      { id: 'g5_lines', label: '2 Bingo Lines', current: Math.min(2, ctx.bingoLinesCount), target: 2, icon: 'bingo' },
    ],
  },
  {
    id: 'ch6_heirloom',
    chapterNum: 6,
    title: 'The Heirloom Masterpiece',
    postcardCaption: 'Six lit windows glow across Grandma’s attic roof.',
    characterName: 'Grandma Clara',
    paletteHex: '#B45309',
    accentHex: '#FEF08A',
    unlocksRoomId: 'rooftopTerrace',
    rewardTokens: 6,
    rewardTickets: 3,
    rewardWildStamps: 2,
    rewardGoldSphere: true,
    rewardVaultItem: true,
    evaluateGoals: (save, ctx) => [
      { id: 'g6_rooms', label: 'Style 4 Rooms', current: Math.min(4, ctx.decoratedRoomsCount), target: 4, icon: 'dollhouse' },
      { id: 'g6_minis', label: '15 Unique Minis', current: Math.min(15, (save.discoveredMiniatureIds ?? []).length), target: 15, icon: 'capsule' },
      { id: 'g6_vault', label: '6 Vault Gems', current: Math.min(6, save.thriftVaultFindsCount ?? 0), target: 6, icon: 'vault' },
    ],
  },
];

export interface EvaluatedStoryChapter {
  def: StoryChapterDef;
  goals: StoryGoalCheck[];
  isClaimed: boolean;
  isComplete: boolean;
  isUnlocked: boolean;
}

export function evaluateStoryChapters(
  save: SaveState,
  ctx: {
    equippedCount: number;
    placedMiniCount: number;
    bingoLinesCount: number;
    hasChaseMini: boolean;
    decoratedRoomsCount: number;
    savedLooksCount: number;
  }
): EvaluatedStoryChapter[] {
  const claimed = new Set<StoryChapterId>(save.claimedStoryChapterIds ?? []);
  return STORY_CHAPTERS.map((def, idx) => {
    const prevClaimed = idx === 0 || claimed.has(STORY_CHAPTERS[idx - 1].id);
    const goals = def.evaluateGoals(save, ctx);
    const isComplete = goals.every((g) => g.current >= g.target);
    return {
      def,
      goals,
      isClaimed: claimed.has(def.id),
      isComplete,
      isUnlocked: prevClaimed,
    };
  });
}

export function getTotalMiniCatalogCount(): number {
  return MINIATURE_CATALOG.length;
}
