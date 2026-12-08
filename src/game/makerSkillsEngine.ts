import { CATALOG, getCatalogItem } from './itemEngine';
import {
  CardVariant,
  CatalogItem,
  CollectionId,
  CraftTrimId,
  ItemCategory,
  MakerSkillId,
  MakerSkillsState,
  OwnedItem,
  Rarity,
} from './types';

// ============================================================================
// 1. FOUR MAKER SKILLS (Sewing, DIY Upcycling, Dye & Print, Creative Styling)
// ============================================================================

export interface MakerSkillDef {
  id: MakerSkillId;
  label: string;
  shortLabel: string;
  accentColor: string;
  softBg: string;
  summary: string;
  perkPerLevel: string;
  trainTarget: 'workshop' | 'wardrobe' | 'runway' | 'pawn';
}

export const MAKER_SKILLS: MakerSkillDef[] = [
  {
    id: 'sewing',
    label: 'Sewing & Tailoring',
    shortLabel: 'Sewing',
    accentColor: '#C85A82',
    softBg: '#FDF2F7',
    summary: 'Mend thrift fixer-uppers, stitch delicate hems, and tailor bespoke seams.',
    perkPerLevel: '+4% Handmade value & faster stitch mastery per level',
    trainTarget: 'workshop',
  },
  {
    id: 'diy',
    label: 'DIY Upcycling',
    shortLabel: 'DIY Craft',
    accentColor: '#D97706',
    softBg: '#FEF3C7',
    summary: 'Add lace, ribbons, pearl studs & salvage duplicates into Thread & Buttons.',
    perkPerLevel: '+1 bonus Thread salvage & +3% Craft Style per level',
    trainTarget: 'workshop',
  },
  {
    id: 'dyeCraft',
    label: 'Curio Curation',
    shortLabel: 'Curio Craft',
    accentColor: '#7C3AED',
    softBg: '#F3E8FF',
    summary: 'Display rare trinkets, plush companions, and curated atelier finds.',
    perkPerLevel: '+4% Curated Runway score & rare charm bonus per level',
    trainTarget: 'wardrobe',
  },
  {
    id: 'creative',
    label: 'Creative Styling',
    shortLabel: 'Styling',
    accentColor: '#0EA5E9',
    softBg: '#E0F2FE',
    summary: 'Walk the interactive runway, pose for covers, and nail style briefs.',
    perkPerLevel: '+5% Runway Coins & Judge Flair multiplier per level',
    trainTarget: 'runway',
  },
];

export const DEFAULT_MAKER_SKILLS: MakerSkillsState = {
  sewing: 0,
  diy: 0,
  dyeCraft: 0,
  creative: 0,
};

const SKILL_XP_THRESHOLDS = [0, 35, 85, 160, 260, 390, 560, 770, 1020, 1320];

export interface MakerSkillLevelInfo {
  level: number; // 1..10
  xp: number;
  currentMin: number;
  nextMin: number | null;
  progressRatio: number; // 0..1
  xpToNext: number;
  tierLabel: string;
}

export function getMakerSkillLevel(xp: number): MakerSkillLevelInfo {
  const safeXp = Math.max(0, Math.floor(xp || 0));
  let level = 1;
  for (let i = 0; i < SKILL_XP_THRESHOLDS.length; i++) {
    if (safeXp >= SKILL_XP_THRESHOLDS[i]) {
      level = i + 1;
    }
  }
  const currentMin = SKILL_XP_THRESHOLDS[level - 1] ?? 0;
  const nextMin = SKILL_XP_THRESHOLDS[level] ?? null;
  const progressRatio =
    nextMin === null
      ? 1
      : Math.max(0, Math.min(1, (safeXp - currentMin) / Math.max(1, nextMin - currentMin)));
  const tierLabel =
    level >= 9
      ? 'Grand Artisan'
      : level >= 7
        ? 'Couturier'
        : level >= 5
          ? 'Master Maker'
          : level >= 3
            ? 'Atelier Crafter'
            : 'Apprentice';

  return {
    level,
    xp: safeXp,
    currentMin,
    nextMin,
    progressRatio,
    xpToNext: nextMin === null ? 0 : Math.max(0, nextMin - safeXp),
    tierLabel,
  };
}

export function getTotalMakerLevel(skills?: Partial<MakerSkillsState>): number {
  const s = { ...DEFAULT_MAKER_SKILLS, ...(skills ?? {}) };
  return (
    getMakerSkillLevel(s.sewing).level +
    getMakerSkillLevel(s.diy).level +
    getMakerSkillLevel(s.dyeCraft).level +
    getMakerSkillLevel(s.creative).level
  );
}

// ============================================================================
// 2. DIY CRAFT TRIMS (Applied on the Mend & DIY Bench using Thread & Buttons)
// ============================================================================

export interface CraftTrimDef {
  id: Exclude<CraftTrimId, 'none'>;
  name: string;
  shortLabel: string;
  threadCost: number;
  styleBonus: number;
  coinBonusPct: number;
  diyXp: number;
  accentColor: string;
  description: string;
}

export const CRAFT_TRIMS: CraftTrimDef[] = [
  {
    id: 'lace',
    name: 'Scalloped Ivory Lace',
    shortLabel: 'Lace Trim',
    threadCost: 3,
    styleBonus: 12,
    coinBonusPct: 12,
    diyXp: 20,
    accentColor: '#E8D5C8',
    description: 'Delicate French scalloped lace hem hand-basted along the edge.',
  },
  {
    id: 'ribbon',
    name: 'Satin Rose Ribbon',
    shortLabel: 'Ribbon Bow',
    threadCost: 4,
    styleBonus: 16,
    coinBonusPct: 15,
    diyXp: 24,
    accentColor: '#E17A9B',
    description: 'Silk coquette ribbon bow stitched with hidden pearl tacking.',
  },
  {
    id: 'patchwork',
    name: 'Artisan Patchwork Stitch',
    shortLabel: 'Patchwork',
    threadCost: 4,
    styleBonus: 18,
    coinBonusPct: 16,
    diyXp: 28,
    accentColor: '#3D8B68',
    description: 'Cozy contrast whip-stitching & heirloom embroidery accents.',
  },
  {
    id: 'pearlStuds',
    name: 'Freshwater Pearl Studs',
    shortLabel: 'Pearl Studs',
    threadCost: 6,
    styleBonus: 24,
    coinBonusPct: 20,
    diyXp: 32,
    accentColor: '#94A3B8',
    description: 'Luminous mother-of-pearl cabochons hand-set along the trim.',
  },
  {
    id: 'goldPiping',
    name: 'Gilded Gold Piping',
    shortLabel: 'Gold Piping',
    threadCost: 8,
    styleBonus: 32,
    coinBonusPct: 26,
    diyXp: 40,
    accentColor: '#D4A853',
    description: 'Couture metallic gold braid edging that gleams under runway lights.',
  },
];

export function getCraftTrimDef(trim?: CraftTrimId): CraftTrimDef | null {
  if (!trim || trim === 'none') return null;
  return CRAFT_TRIMS.find((t) => t.id === trim) ?? null;
}

export function getItemCraftBonus(owned?: OwnedItem | null): {
  styleBonus: number;
  coinMultiplier: number;
  runwayBonusPct: number;
  vipPawnBonusPct: number;
  isArtisanal: boolean;
} {
  if (!owned) {
    return {
      styleBonus: 0,
      coinMultiplier: 1,
      runwayBonusPct: 0,
      vipPawnBonusPct: 0,
      isArtisanal: false,
    };
  }
  const trimDef = getCraftTrimDef(owned.craftTrim);
  const isArtisanal = Boolean(
    owned.isHandcrafted || trimDef || owned.makerSigned || owned.customDyeHex || (owned.fabricStamp && owned.fabricStamp !== 'none')
  );
  let styleBonus = 0;
  let coinBonusPct = 0;

  if (owned.isHandcrafted) {
    styleBonus += 10;
    coinBonusPct += 15;
  }
  if (trimDef) {
    styleBonus += trimDef.styleBonus;
    coinBonusPct += trimDef.coinBonusPct;
  }
  if (owned.makerSigned) {
    styleBonus += 12;
    coinBonusPct += 10;
  }
  if (owned.needsMending) {
    styleBonus = Math.max(0, styleBonus - 6);
    coinBonusPct -= 15;
  }

  return {
    styleBonus,
    coinMultiplier: Math.max(0.75, 1 + coinBonusPct / 100),
    runwayBonusPct: isArtisanal ? 20 : 0,
    vipPawnBonusPct: isArtisanal ? 25 : 0,
    isArtisanal,
  };
}

// ============================================================================
// 3. PROGRESSIVE VISUAL DISCLOSURE (Clean & Calm at Lv.1 -> Rich by Lv.7)
// ============================================================================

export interface UiCapabilities {
  level: number;
  // Top-level screens
  canAccessFleaMarket: boolean; // Lv.1 (Thrift Bins & Dust-Off)
  canAccessWeekendStalls: boolean; // Lv.2 (4 Themed Stalls + Fixer-Uppers + Bundle)
  canAccessSewingBench: boolean; // Lv.2 (Quick-Stitch Mending)
  canAccessClientOrders: boolean; // Lv.2
  canAccessWorkshop: boolean; // Lv.3 (Craft & DIY Atelier)
  canAccessVipPawn: boolean; // Lv.3 (VIP Pawn Counter +25% handmade)
  canAccessEstateTrunks: boolean; // Lv.4 (Hatbox, Cedar Trunk, Velvet Suitcase)
  canAccessAtelierDesigner: boolean; // Lv.4 (Custom Blueprint Designer)
  canAccessHaggling: boolean; // Lv.5 (Optional Make-an-Offer counter)
  canAccessAuctions: boolean; // Lv.5 (Storage Lockers)
  canAccessSeries3: boolean; // Lv.6 (Grand Couture Archive)
  canAccessMythicSpotlight: boolean; // Lv.7+
  // Fitting Room & Closet toolbar calm disclosure
  showDyeTool: boolean; // Lv.2+
  showLayerReorder: boolean; // Lv.3+
  showAdvancedStudio: boolean; // Lv.3+
  nextUnlockTeaser: { label: string; level: number } | null;
}

export function getUnlockedUiCapabilities(level: number): UiCapabilities {
  const lv = Math.max(1, Math.floor(level || 1));
  const nextUnlockTeaser =
    lv < 2
      ? { label: 'Weekend Stalls & Sewing', level: 2 }
      : lv < 3
        ? { label: 'Craft Atelier & VIP Pawn', level: 3 }
        : lv < 4
          ? { label: 'Estate Trunks & Designer', level: 4 }
          : lv < 5
            ? { label: 'Storage Auctions & Offers', level: 5 }
            : lv < 6
              ? { label: 'Grand Couture Series', level: 6 }
              : lv < 7
                ? { label: 'Mythic Celestial Tier', level: 7 }
                : null;

  return {
    level: lv,
    canAccessFleaMarket: true,
    canAccessWeekendStalls: lv >= 2,
    canAccessSewingBench: lv >= 2,
    canAccessClientOrders: lv >= 2,
    canAccessWorkshop: lv >= 3,
    canAccessVipPawn: lv >= 3,
    canAccessEstateTrunks: lv >= 4,
    canAccessAtelierDesigner: lv >= 4,
    canAccessHaggling: lv >= 5,
    canAccessAuctions: lv >= 5,
    canAccessSeries3: lv >= 6,
    canAccessMythicSpotlight: lv >= 7,
    showDyeTool: lv >= 2,
    showLayerReorder: lv >= 3,
    showAdvancedStudio: lv >= 3,
    nextUnlockTeaser,
  };
}

// ============================================================================
// 4. ESCALATING FASHION TIERS BY LEVEL (Items Get Cooler Every Level!)
// ============================================================================

export interface LevelStyleTier {
  level: number;
  name: string;
  badge: string;
  accentColor: string;
  preferredCollections: CollectionId[];
  preferredCategories: ItemCategory[];
  minRarityForShowcase: Rarity;
  variantWeights: Record<CardVariant, number>;
  newDropHighlights: string;
}

export const LEVEL_STYLE_TIERS: LevelStyleTier[] = [
  {
    level: 1,
    name: 'Cozy Thrift Basics',
    badge: 'Tier I · Thrift',
    accentColor: '#6D646B',
    preferredCollections: ['cozyCafe', 'nostalgia90s'],
    preferredCategories: ['top', 'bottom', 'shoes', 'hat', 'bag'],
    minRarityForShowcase: 'uncommon',
    variantWeights: { standard: 0.94, reverseFoil: 0.06, holo: 0, goldPlated: 0 },
    newDropHighlights: 'Cozy knits, canvas sneakers, café berets & classic denim',
  },
  {
    level: 2,
    name: 'Y2K & Tailored Vintage',
    badge: 'Tier II · Vintage',
    accentColor: '#2E7D5E',
    preferredCollections: ['nostalgia90s', 'kawaiiStreet', 'cozyCafe'],
    preferredCategories: ['top', 'bottom', 'eyewear', 'bag', 'hat', 'shoes'],
    minRarityForShowcase: 'rare',
    variantWeights: { standard: 0.84, reverseFoil: 0.14, holo: 0.02, goldPlated: 0 },
    newDropHighlights: 'Pleated skirts, heart shades, statement bags & Y2K streetwear',
  },
  {
    level: 3,
    name: 'Fairycore & Artisan Lace',
    badge: 'Tier III · Artisan',
    accentColor: '#0284C7',
    preferredCollections: ['fairycoreMushroom', 'kawaiiStreet', 'cozyCafe'],
    preferredCategories: ['fullBody', 'top', 'jewelry', 'plushie', 'hat'],
    minRarityForShowcase: 'rare',
    variantWeights: { standard: 0.74, reverseFoil: 0.18, holo: 0.08, goldPlated: 0 },
    newDropHighlights: 'Embroidered dresses, pearl chokers, plush companions & Reverse-Foil gleam',
  },
  {
    level: 4,
    name: 'Porcelain Velvet & Holo',
    badge: 'Tier IV · Velvet',
    accentColor: '#7C3AED',
    preferredCollections: ['fairycoreMushroom', 'witchyThrift', 'grandCouture'],
    preferredCategories: ['fullBody', 'jewelry', 'bag', 'eyewear', 'aura'],
    minRarityForShowcase: 'epic',
    variantWeights: { standard: 0.62, reverseFoil: 0.2, holo: 0.15, goldPlated: 0.03 },
    newDropHighlights: 'Velvet gowns, sculpted heels, estate heirlooms & Holographic finish',
  },
  {
    level: 5,
    name: 'Midnight Mystic & Gold Leaf',
    badge: 'Tier V · Mystic',
    accentColor: '#D97706',
    preferredCollections: ['witchyThrift', 'spaceAge', 'grandCouture'],
    preferredCategories: ['fullBody', 'aura', 'jewelry', 'hat', 'shoes'],
    minRarityForShowcase: 'epic',
    variantWeights: { standard: 0.5, reverseFoil: 0.22, holo: 0.2, goldPlated: 0.08 },
    newDropHighlights: 'Moonlit velvet capes, cyber visors, enchanted wings & Gold-Plated drops',
  },
  {
    level: 6,
    name: 'Grand Runway Couture',
    badge: 'Tier VI · Couture',
    accentColor: '#C85A82',
    preferredCollections: ['grandCouture', 'spaceAge', 'witchyThrift'],
    preferredCategories: ['fullBody', 'aura', 'jewelry', 'hat', 'bag'],
    minRarityForShowcase: 'epic',
    variantWeights: { standard: 0.38, reverseFoil: 0.24, holo: 0.24, goldPlated: 0.14 },
    newDropHighlights: 'Haute couture silhouettes, runway crowns & rare starlight accessories',
  },
  {
    level: 7,
    name: 'Mythic Celestial Atelier',
    badge: 'Tier VII · Mythic',
    accentColor: '#B45309',
    preferredCollections: ['grandCouture', 'spaceAge', 'fairycoreMushroom', 'witchyThrift'],
    preferredCategories: ['aura', 'fullBody', 'jewelry', 'hat', 'plushie'],
    minRarityForShowcase: 'mythic',
    variantWeights: { standard: 0.28, reverseFoil: 0.24, holo: 0.28, goldPlated: 0.2 },
    newDropHighlights: 'Celestial gowns, orbiting starlight halos & collector Gold-Plated chases',
  },
];

export function getLevelStyleTier(level: number): LevelStyleTier {
  const clamped = Math.max(1, Math.min(7, Math.floor(level || 1)));
  return LEVEL_STYLE_TIERS[clamped - 1] ?? LEVEL_STYLE_TIERS[0];
}

export function rollLevelScaledVariant(level: number, bonusHoloChance = 0): CardVariant {
  const tier = getLevelStyleTier(level);
  const w = tier.variantWeights;
  const goldW = w.goldPlated + bonusHoloChance * 0.35;
  const holoW = w.holo + bonusHoloChance * 0.65;
  const revW = w.reverseFoil;
  const roll = Math.random();
  if (roll < goldW) return 'goldPlated';
  if (roll < goldW + holoW) return 'holo';
  if (roll < goldW + holoW + revW) return 'reverseFoil';
  return 'standard';
}

/**
 * Picks a catalog item biased toward the player's current Level Style Tier so
 * higher levels visibly discover cooler, fancier collections & silhouettes!
 */
export function pickLevelScaledCatalogItem(
  level: number,
  options?: {
    rarity?: Rarity;
    category?: ItemCategory;
    excludeIds?: Set<string>;
  }
): CatalogItem {
  const tier = getLevelStyleTier(level);
  const prefCols = new Set(tier.preferredCollections);

  let pool = CATALOG.filter((item) => {
    if (options?.rarity && item.rarity !== options.rarity) return false;
    if (options?.category && item.category !== options.category) return false;
    return true;
  });

  if (pool.length === 0) {
    pool = options?.rarity ? CATALOG.filter((i) => i.rarity === options.rarity) : CATALOG;
  }
  if (pool.length === 0) pool = CATALOG;

  // Prefer the current level tier's signature collections ~75% of the time
  const themedPool = pool.filter((i) => prefCols.has(i.collectionId));
  let candidates = themedPool.length > 0 && Math.random() < 0.78 ? themedPool : pool;

  // Prefer undiscovered items when excludeIds is provided
  if (options?.excludeIds && options.excludeIds.size > 0) {
    const fresh = candidates.filter((i) => !options.excludeIds!.has(i.catalogId));
    if (fresh.length > 0) candidates = fresh;
  }

  return candidates[Math.floor(Math.random() * candidates.length)] ?? CATALOG[0];
}

/**
 * Guaranteed exciting showcase piece awarded inside every Level-Up Gift Bundle!
 */
export function pickLevelUpShowcaseItem(
  newLevel: number,
  discoveredIds: string[]
): { item: CatalogItem; variant: CardVariant; rewardThread: number; rewardVouchers: number } {
  const tier = getLevelStyleTier(newLevel);
  const discoveredSet = new Set(discoveredIds);

  // Pick a signature high-excitement piece from the newly unlocked tier
  const prefCats = new Set(tier.preferredCategories);
  const prefCols = new Set(tier.preferredCollections);
  const targetRarity: Rarity =
    newLevel >= 7 ? 'mythic' : newLevel >= 4 ? 'epic' : newLevel >= 2 ? 'rare' : 'uncommon';

  let pool = CATALOG.filter(
    (c) =>
      c.rarity === targetRarity &&
      prefCols.has(c.collectionId) &&
      prefCats.has(c.category)
  );
  if (pool.length === 0) {
    pool = CATALOG.filter((c) => c.rarity === targetRarity && prefCols.has(c.collectionId));
  }
  if (pool.length === 0) {
    pool = CATALOG.filter((c) => c.rarity === targetRarity);
  }
  if (pool.length === 0) {
    pool = CATALOG;
  }

  const undiscovered = pool.filter((c) => !discoveredSet.has(c.catalogId));
  const pickPool = undiscovered.length > 0 ? undiscovered : pool;
  const chosen = pickPool[Math.floor(Math.random() * pickPool.length)] ?? getCatalogItem(CATALOG[0].catalogId);

  const variant: CardVariant =
    newLevel >= 6 ? 'goldPlated' : newLevel >= 4 ? 'holo' : newLevel >= 3 ? 'reverseFoil' : 'standard';

  return {
    item: chosen,
    variant,
    rewardThread: 4 + newLevel * 2,
    rewardVouchers: newLevel >= 4 ? 3 : 2,
  };
}
