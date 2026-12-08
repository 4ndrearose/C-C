import {
  CATEGORY_LABELS,
  COLLECTION_SETS,
  computeAvatarOutfitStats,
  computeOutfitSynergy,
  getAllEquippedIdSet,
  getCatalogItem,
  getEquippedIdsForSlot,
} from './itemEngine';
import { CollectionId, EquippedSlots, ItemCategory, OwnedItem, Rarity } from './types';

// ============================================================================
// 1. FITTING ROOM & BOUTIQUE DECOR UPGRADES (Visibly appear in Fitting Room!)
// ============================================================================

export interface DecorUpgradeDef {
  id: string;
  name: string;
  cost: number;
  perkLabel: string;
  accentColor: string;
  description: string;
  bonuses: {
    runwayBonusPct?: number;
    luckBonusPct?: number;
    coinBonusPct?: number;
    haggleBonusPct?: number;
    boxDiscountPct?: number;
    peekBonus?: number;
  };
}

export const DECOR_UPGRADES: DecorUpgradeDef[] = [
  {
    id: 'neon_open_sign',
    name: 'Neon "OPEN" Sign',
    cost: 160,
    perkLabel: '+15% Runway Snap Coins',
    accentColor: '#F43F5E',
    description: 'Warm pink-amber neon tubing glowing above your mirror.',
    bonuses: { runwayBonusPct: 15 },
  },
  {
    id: 'vintage_boombox',
    name: '90s Chrome Boombox',
    cost: 220,
    perkLabel: '+8% Haggle Charm',
    accentColor: '#F97316',
    description: 'Pumps lo-fi beats on the floor, putting VIP buyers in a great mood.',
    bonuses: { haggleBonusPct: 8 },
  },
  {
    id: 'wall_skate_decks',
    name: 'Wall Skate Deck Trio',
    cost: 300,
    perkLabel: '+6% Rare & Mythic Luck',
    accentColor: '#A855F7',
    description: 'Three hand-painted graphic decks mounted on the cedar slat wall.',
    bonuses: { luckBonusPct: 6 },
  },
  {
    id: 'studio_spotlight',
    name: 'Overhead Studio Rig',
    cost: 380,
    perkLabel: '+20% Runway Coins · +1 Peek',
    accentColor: '#38BDF8',
    description: 'Crisp boutique spotlight beam that reveals hidden storage details.',
    bonuses: { runwayBonusPct: 20, peekBonus: 1 },
  },
  {
    id: 'gilded_mirror',
    name: 'Gilded Brass Mirror Trim',
    cost: 490,
    perkLabel: '+12% All Coin Sales',
    accentColor: '#EAB308',
    description: 'Art-deco brass rivets & warm vanity bulbs around your tall mirror.',
    bonuses: { coinBonusPct: 12 },
  },
  {
    id: 'mini_arcade',
    name: 'CRT Mini Arcade Cab',
    cost: 640,
    perkLabel: '-10% Blind Box Cost · +8% Luck',
    accentColor: '#10B981',
    description: 'Corner retro arcade cabinet glowing with pixel attract-mode light.',
    bonuses: { boxDiscountPct: 10, luckBonusPct: 8 },
  },
];

export interface AggregatedDecorBonuses {
  runwayBonusPct: number;
  luckBonusPct: number;
  coinBonusPct: number;
  haggleBonusPct: number;
  boxDiscountPct: number;
  peekBonus: number;
}

export function computeDecorBonuses(decorUnlocked: string[]): AggregatedDecorBonuses {
  const out: AggregatedDecorBonuses = {
    runwayBonusPct: 0,
    luckBonusPct: 0,
    coinBonusPct: 0,
    haggleBonusPct: 0,
    boxDiscountPct: 0,
    peekBonus: 0,
  };
  for (const id of decorUnlocked) {
    const def = DECOR_UPGRADES.find((d) => d.id === id);
    if (!def) continue;
    out.runwayBonusPct += def.bonuses.runwayBonusPct ?? 0;
    out.luckBonusPct += def.bonuses.luckBonusPct ?? 0;
    out.coinBonusPct += def.bonuses.coinBonusPct ?? 0;
    out.haggleBonusPct += def.bonuses.haggleBonusPct ?? 0;
    out.boxDiscountPct += def.bonuses.boxDiscountPct ?? 0;
    out.peekBonus += def.bonuses.peekBonus ?? 0;
  }
  return out;
}

// ============================================================================
// 2. BOUTIQUE LEVEL & UNLOCK PROGRESSION (7 Clear Guided Levels!)
// ============================================================================

export type LevelUnlockTarget =
  | 'thrift'
  | 'wardrobe'
  | 'wigs'
  | 'collection'
  | 'pawn'
  | 'workshop'
  | 'auctions'
  | 'fittingRoom';

export interface LevelUnlockFeature {
  title: string;
  description: string;
  targetTab?: LevelUnlockTarget;
  ctaLabel?: string;
}

export interface StyleRankDef {
  rank: number; // Boutique Level 1..7
  title: string;
  minXp: number;
  rewardCoins: number;
  color: string;
  softBg: string;
  unlockLabel: string;
  learnGoal: string;
  coinBonusPct: number;
  luckBonusPct: number;
  unlocksPremiumHair: boolean;
  unlocksNightLoft: boolean;
  unlocksClientOrders: boolean;
  unlocksWigSalon: boolean;
  unlocksSeries2: boolean;
  unlocksPawnMarket: boolean;
  unlocksWorkshop: boolean;
  unlocksAuctions: boolean;
  unlocksSeries3: boolean;
  features: LevelUnlockFeature[];
}

const PRESTIGE_TITLES: [number, string, string, string][] = [
  [10, 'Streetwear Icon', '#3B82F6', '#EFF6FF'],
  [20, 'Boutique Maven', '#6366F1', '#EEF2FF'],
  [30, 'Vintage Connoisseur', '#EC4899', '#FCE7F3'],
  [40, 'Runway Director', '#8B5CF6', '#F5F3FF'],
  [50, 'Runway Legend', '#F59E0B', '#FEF3C7'],
  [60, 'Couture Master', '#10B981', '#ECFDF5'],
  [70, 'Celestial Stylist', '#06B6D4', '#CFFAFE'],
  [80, 'Grandmaster Curio', '#3B82F6', '#DBEAFE'],
  [90, 'Mythic Icon', '#8B5CF6', '#EDE9FE'],
  [100, 'Grand Couture Emperor', '#D97706', '#FEF08A'],
];

const BASE_RANKS: StyleRankDef[] = [
  {
    rank: 1,
    title: 'Thrift Rookie',
    minXp: 0,
    rewardCoins: 0,
    color: '#64748B',
    softBg: '#F1F5F9',
    unlockLabel: 'Shop, Closet, Thrift Bins & Live Runway',
    learnGoal: 'Dig through Thrift Bins, unbox Series 01, style your doll, and walk the Runway!',
    coinBonusPct: 0,
    luckBonusPct: 0,
    unlocksPremiumHair: false,
    unlocksNightLoft: false,
    unlocksClientOrders: false,
    unlocksWigSalon: true,
    unlocksSeries2: false,
    unlocksPawnMarket: true,
    unlocksWorkshop: false,
    unlocksAuctions: false,
    unlocksSeries3: false,
    features: [
      {
        title: 'Thrift Bins & Dust-Off Finds',
        description: 'Dig 3-layer bargain bins and brush clean Dusty Gems to uncover hidden rarities.',
        targetTab: 'pawn',
        ctaLabel: 'Dig Bins',
      },
      {
        title: 'Closet & Interactive Runway',
        description: 'Style outfits and glide down the catwalk to earn coins and Creative Styling XP.',
        targetTab: 'wardrobe',
        ctaLabel: 'Open Closet',
      },
    ],
  },
  {
    rank: 2,
    title: 'Weekend Scout',
    minXp: 100,
    rewardCoins: 45,
    color: '#2E7D5E',
    softBg: '#DCFCE7',
    unlockLabel: 'Weekend Stalls, Quick-Stitch Sewing, Beauty Salon & Style Briefs',
    learnGoal: 'Browse the 4 themed Weekend Stalls, mend a 50%-off Fixer-Upper, and complete a Style Brief!',
    coinBonusPct: 3,
    luckBonusPct: 3,
    unlocksPremiumHair: false,
    unlocksNightLoft: false,
    unlocksClientOrders: true,
    unlocksWigSalon: true,
    unlocksSeries2: true,
    unlocksPawnMarket: true,
    unlocksWorkshop: false,
    unlocksAuctions: false,
    unlocksSeries3: false,
    features: [
      {
        title: '4 Themed Weekend Stalls & Fixer-Uppers',
        description: 'Shop curated stalls, Bundle 2+ to Save 15%, and rescue 50%-off mended bargains.',
        targetTab: 'pawn',
        ctaLabel: 'Visit Stalls',
      },
      {
        title: 'Quick-Stitch Sewing & Y2K Tier II Drops',
        description: 'Mend seams for Sewing XP + Handmade status and unlock Y2K & Vintage silhouettes.',
        targetTab: 'wardrobe',
        ctaLabel: 'Open Closet',
      },
      {
        title: 'Client Styling Requests',
        description: 'Match outfit briefs in your Closet for coin & XP payouts plus a free box every 3rd.',
        targetTab: 'fittingRoom',
        ctaLabel: 'View Brief',
      },
    ],
  },
  {
    rank: 3,
    title: 'Atelier Crafter',
    minXp: 260,
    rewardCoins: 65,
    color: '#0284C7',
    softBg: '#E0F2FE',
    unlockLabel: 'Craft & DIY Atelier, VIP Pawn (+25% Handmade) & Fairycore Tier III',
    learnGoal: 'Trim garments with lace or pearls in the Craft Studio, then pitch handmade gems to VIP Collectors!',
    coinBonusPct: 6,
    luckBonusPct: 6,
    unlocksPremiumHair: true,
    unlocksNightLoft: false,
    unlocksClientOrders: true,
    unlocksWigSalon: true,
    unlocksSeries2: true,
    unlocksPawnMarket: true,
    unlocksWorkshop: true,
    unlocksAuctions: false,
    unlocksSeries3: false,
    features: [
      {
        title: 'Craft & DIY Atelier',
        description: 'Salvage duplicates for Thread & Buttons, stitch couture trims, and track 4 Maker Skills.',
        targetTab: 'workshop',
        ctaLabel: 'Open Craft',
      },
      {
        title: 'VIP Collector Counter (+25% Handmade)',
        description: 'Pitch mended & trimmed handmade pieces to bespoke VIP Collectors for artisanal premiums.',
        targetTab: 'pawn',
        ctaLabel: 'Meet VIPs',
      },
      {
        title: 'Fairycore Lace & Reverse-Foil Tier III',
        description: 'Embroidered dresses, pearl chokers, plush buddies & shimmering Reverse-Foil drops.',
        targetTab: 'thrift',
        ctaLabel: 'Shop Tier III',
      },
    ],
  },
  {
    rank: 4,
    title: 'Estate Curator',
    minXp: 500,
    rewardCoins: 90,
    color: '#7C3AED',
    softBg: '#EDE9FE',
    unlockLabel: 'Estate Sale Trunks, Custom Blueprint Designer & Holo Velvet Tier IV',
    learnGoal: 'Unpack Vintage Estate Trunks or design your own custom 4-angle wearable in the Atelier!',
    coinBonusPct: 9,
    luckBonusPct: 9,
    unlocksPremiumHair: true,
    unlocksNightLoft: false,
    unlocksClientOrders: true,
    unlocksWigSalon: true,
    unlocksSeries2: true,
    unlocksPawnMarket: true,
    unlocksWorkshop: true,
    unlocksAuctions: false,
    unlocksSeries3: false,
    features: [
      {
        title: 'Vintage Estate Trunks & Suitcases',
        description: 'Unpack Attic Hatboxes, Cedar Trunks & Velvet Suitcases loaded with rare finds.',
        targetTab: 'pawn',
        ctaLabel: 'Open Trunks',
      },
      {
        title: 'Custom Garment Blueprint Designer',
        description: 'Sketch any fashion idea into a custom 4-view wearable inside Craft Studio.',
        targetTab: 'workshop',
        ctaLabel: 'Design Piece',
      },
      {
        title: 'Porcelain Velvet & Holo Tier IV Drops',
        description: 'Holographic sheen finishes and sculptural velvet pieces join the drop pool.',
      },
    ],
  },
  {
    rank: 5,
    title: 'Savvy Negotiator',
    minXp: 850,
    rewardCoins: 120,
    color: '#D97706',
    softBg: '#FEF3C7',
    unlockLabel: 'Storage Auctions, Polite Make-an-Offer & Mystic Gold-Leaf Tier V',
    learnGoal: 'Bid on sealed Storage Lockers and try optional counter-offers at Weekend Stalls!',
    coinBonusPct: 12,
    luckBonusPct: 12,
    unlocksPremiumHair: true,
    unlocksNightLoft: true,
    unlocksClientOrders: true,
    unlocksWigSalon: true,
    unlocksSeries2: true,
    unlocksPawnMarket: true,
    unlocksWorkshop: true,
    unlocksAuctions: true,
    unlocksSeries3: false,
    features: [
      {
        title: 'Storage Locker Auctions',
        description: 'Peek inside sealed lockers and outbid rivals for multi-item vintage hauls.',
        targetTab: 'auctions',
        ctaLabel: 'Enter Auctions',
      },
      {
        title: 'Optional "Make an Offer" Negotiations',
        description: 'Politely counter-offer at Flea Stalls (-10% to -30%) whenever you want a deal.',
        targetTab: 'pawn',
        ctaLabel: 'Visit Market',
      },
      {
        title: 'Midnight Mystic & Gold-Leaf Tier V',
        description: 'Moonlit silhouettes, enchanted wings & Gold-Plated collector drops unlocked.',
      },
    ],
  },
  {
    rank: 6,
    title: 'Couture Director',
    minXp: 1350,
    rewardCoins: 160,
    color: '#C85A82',
    softBg: '#FCE7F3',
    unlockLabel: 'Grand Couture Series 03 & Runway Spotlight Multipliers (+16% Coins)',
    learnGoal: 'Hunt Grand Couture chases in Series 03 and command the Runway with handmade looks!',
    coinBonusPct: 16,
    luckBonusPct: 16,
    unlocksPremiumHair: true,
    unlocksNightLoft: true,
    unlocksClientOrders: true,
    unlocksWigSalon: true,
    unlocksSeries2: true,
    unlocksPawnMarket: true,
    unlocksWorkshop: true,
    unlocksAuctions: true,
    unlocksSeries3: true,
    features: [
      {
        title: 'Series 03: Grand Couture Archive',
        description: 'Premier blind boxes with elevated Epic, Mythic & Gold-Plated runway odds.',
        targetTab: 'thrift',
        ctaLabel: 'Open Series 03',
      },
      {
        title: '+16% All Coins · +16% Rare Luck',
        description: 'Boutique prestige multipliers boost every sale, brief, and runway show.',
      },
    ],
  },
  {
    rank: 7,
    title: 'Runway Icon',
    minXp: 2000,
    rewardCoins: 220,
    color: '#B45309',
    softBg: '#FEF08A',
    unlockLabel: 'Mythic Celestial Atelier · +22% Coins · +20% Luck',
    learnGoal: 'Every boutique craft & runway feature is yours! Collect Mythic Celestial gowns & halos.',
    coinBonusPct: 22,
    luckBonusPct: 20,
    unlocksPremiumHair: true,
    unlocksNightLoft: true,
    unlocksClientOrders: true,
    unlocksWigSalon: true,
    unlocksSeries2: true,
    unlocksPawnMarket: true,
    unlocksWorkshop: true,
    unlocksAuctions: true,
    unlocksSeries3: true,
    features: [
      {
        title: 'Mythic Celestial Atelier Tier VII',
        description: 'Celestial gowns, orbiting starlight halos & peak Gold-Plated chase rates.',
        targetTab: 'collection',
        ctaLabel: 'View Archive',
      },
    ],
  },
];

export const STYLE_RANKS: StyleRankDef[] = [...BASE_RANKS];

for (let r = 8; r <= 100; r++) {
  const isMilestone = r % 10 === 0;
  const prestigeEntry = PRESTIGE_TITLES.find(([lvl]) => lvl === r);
  const title = prestigeEntry
    ? prestigeEntry[1]
    : r > 90
      ? `Mythic Tier ${r}`
      : r > 75
        ? `Grandmaster ${r}`
        : r > 50
          ? `Master Stylist ${r}`
          : r > 25
            ? `Elite Curator ${r}`
            : `Pro Stylist ${r}`;

  const color = prestigeEntry ? prestigeEntry[2] : r % 2 === 0 ? '#3B82F6' : '#8B5CF6';
  const softBg = prestigeEntry ? prestigeEntry[3] : r % 2 === 0 ? '#EFF6FF' : '#F5F3FF';
  const minXp = 2000 + Math.round(950 * Math.pow(r - 7, 1.32));
  const rewardCoins = 180 + (r - 7) * 35;
  const coinBonusPct = Math.min(120, 22 + Math.round((r - 7) * 1.2));
  const luckBonusPct = Math.min(45, 20 + Math.round((r - 7) * 0.3 * 10) / 10);

  STYLE_RANKS.push({
    rank: r,
    title,
    minXp,
    rewardCoins,
    color,
    softBg,
    unlockLabel: `Prestige Level ${r} · +${coinBonusPct}% Coins · +${luckBonusPct}% Luck`,
    learnGoal: `Reach Level ${r} for higher Mythic & Gold-Plated odds and prestige milestone rewards!`,
    coinBonusPct,
    luckBonusPct,
    unlocksPremiumHair: true,
    unlocksNightLoft: true,
    unlocksClientOrders: true,
    unlocksWigSalon: true,
    unlocksSeries2: true,
    unlocksPawnMarket: true,
    unlocksWorkshop: true,
    unlocksAuctions: true,
    unlocksSeries3: true,
    features: [
      {
        title: isMilestone ? `★ Milestone Prestige Level ${r}` : `Boutique Prestige Rank ${r}`,
        description: `Permanently boosts coins by +${coinBonusPct}% and Rare/Mythic luck by +${luckBonusPct}%.`,
        targetTab: 'thrift',
        ctaLabel: 'Shop Crates',
      },
    ],
  });
}

export const FEATURE_UNLOCK_LEVEL = {
  fleaBins: 1,
  wigSalon: 1,
  weekendStalls: 2,
  sewing: 2,
  clientOrders: 2,
  series2: 2,
  workshop: 3,
  vipPawn: 3,
  pawnMarket: 1,
  neonDyes: 3,
  estateTrunks: 4,
  atelierDesigner: 4,
  haggling: 5,
  auctions: 5,
  nightLoft: 5,
  series3: 6,
} as const;

export interface StyleRankInfo {
  current: StyleRankDef;
  next: StyleRankDef | null;
  xp: number;
  progressRatio: number; // 0..1
  xpToNext: number;
}

export function getStyleRankInfo(xp: number): StyleRankInfo {
  let current = STYLE_RANKS[0];
  let next: StyleRankDef | null = STYLE_RANKS[1];

  for (let i = 0; i < STYLE_RANKS.length; i++) {
    if (xp >= STYLE_RANKS[i].minXp) {
      current = STYLE_RANKS[i];
      next = STYLE_RANKS[i + 1] ?? null;
    }
  }

  if (!next) {
    return { current, next: null, xp, progressRatio: 1, xpToNext: 0 };
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const ratio = Math.max(0, Math.min(1, (xp - current.minXp) / span));
  return {
    current,
    next,
    xp,
    progressRatio: ratio,
    xpToNext: Math.max(0, next.minXp - xp),
  };
}

// ============================================================================
// 3. BLIND-BOX LUCKY STAMP CARD (6 Stamps -> CHASE RADAR Guaranteed Epic/Mythic)
// ============================================================================

export const PITY_STAMPS_MAX = 6;

export function applyChaseRadarRates(
  _baseRates: Record<Rarity, number>
): Record<Rarity, number> {
  // Guarantees 0% Common/Uncommon/Rare, pushing a massive 72% Epic / 28% Mythic Chase drop!
  return {
    common: 0,
    uncommon: 0,
    rare: 0,
    epic: 0.72,
    mythic: 0.28,
  };
}

// ============================================================================
// 5. CLIENT STYLING ORDERS (Short-Term Missions + Streak Bonus Free Box!)
// ============================================================================

export interface ClientOrderRequirement {
  id: string;
  label: string;
  met: boolean;
}

export interface ClientOrder {
  seed: number;
  clientName: string;
  briefTitle: string;
  rewardCoins: number;
  rewardXp: number;
  requiredCategory: ItemCategory;
  minEquippedCount: number;
  minStylePower: number;
  requiredCollection?: CollectionId;
  requireRareOrAbove?: boolean;
}

const CLIENT_NAMES = [
  'Maya (Indie Zine Editor)',
  'Devon (Skate Shop Owner)',
  'Sora (Vinyl DJ)',
  'Cleo (Vintage Lookbook)',
  'Toby (Street Photographer)',
  'Nadia (Pop-Up Stylist)',
];

const ORDER_TEMPLATES: Omit<ClientOrder, 'seed' | 'clientName'>[] = [
  {
    briefTitle: 'Fresh Streetwear Drop',
    rewardCoins: 45,
    rewardXp: 20,
    requiredCategory: 'top',
    minEquippedCount: 3,
    minStylePower: 55,
  },
  {
    briefTitle: 'Statement Headwear Look',
    rewardCoins: 55,
    rewardXp: 24,
    requiredCategory: 'hat',
    minEquippedCount: 4,
    minStylePower: 75,
  },
  {
    briefTitle: 'Kicks & Cargos Editorial',
    rewardCoins: 65,
    rewardXp: 28,
    requiredCategory: 'shoes',
    minEquippedCount: 4,
    minStylePower: 90,
    requireRareOrAbove: true,
  },
  {
    briefTitle: 'Matched Synergy Fit',
    rewardCoins: 75,
    rewardXp: 34,
    requiredCategory: 'bottom',
    minEquippedCount: 4,
    minStylePower: 105,
    requiredCollection: 'nostalgia90s',
  },
  {
    briefTitle: 'Accessory Glow-Up',
    rewardCoins: 70,
    rewardXp: 30,
    requiredCategory: 'eyewear',
    minEquippedCount: 4,
    minStylePower: 95,
  },
  {
    briefTitle: 'Head-to-Toe Collector Flex',
    rewardCoins: 95,
    rewardXp: 42,
    requiredCategory: 'bag',
    minEquippedCount: 5,
    minStylePower: 130,
    requireRareOrAbove: true,
  },
];

export function generateClientOrder(seed: number, currentStreak: number): ClientOrder {
  const safeSeed = Math.max(0, Math.floor(seed));
  const template = ORDER_TEMPLATES[safeSeed % ORDER_TEMPLATES.length];
  const clientName = CLIENT_NAMES[safeSeed % CLIENT_NAMES.length];
  // Modest streak bonus so streaks feel rewarding without runaway inflation
  const streakScale = 1 + Math.min(0.4, currentStreak * 0.08);
  return {
    seed: safeSeed,
    clientName,
    ...template,
    rewardCoins: Math.round(template.rewardCoins * streakScale),
    rewardXp: template.rewardXp,
  };
}

export function evaluateClientOrder(
  order: ClientOrder,
  equipped: EquippedSlots,
  inventory: OwnedItem[],
  extraStyleBonus = 0
): { requirements: ClientOrderRequirement[]; allMet: boolean } {
  const byId: Record<string, OwnedItem> = {};
  for (const it of inventory) byId[it.instanceId] = it;

  const equippedCatalogs = Array.from(getAllEquippedIdSet(equipped))
    .map((id) => (byId[id] ? getCatalogItem(byId[id].catalogId) : null))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const stats = computeAvatarOutfitStats(equipped, inventory);
  const syn = computeOutfitSynergy(equipped, inventory);
  const effectiveStyle = Math.round((stats.stylePower + extraStyleBonus) * syn.multiplier);

  const hasReqCat = getEquippedIdsForSlot(equipped, order.requiredCategory).length > 0;
  const hasMinPieces = equippedCatalogs.length >= order.minEquippedCount;
  const hasMinStyle = effectiveStyle >= order.minStylePower;

  const reqs: ClientOrderRequirement[] = [
    {
      id: 'cat',
      label: `Wear a ${CATEGORY_LABELS[order.requiredCategory]}`,
      met: hasReqCat,
    },
    {
      id: 'pieces',
      label: `Equip ${order.minEquippedCount}+ pieces (${equippedCatalogs.length}/${order.minEquippedCount})`,
      met: hasMinPieces,
    },
    {
      id: 'style',
      label: `Style ${order.minStylePower}+ (${effectiveStyle})`,
      met: hasMinStyle,
    },
  ];

  if (order.requireRareOrAbove) {
    const hasRare = equippedCatalogs.some(
      (c) => c.rarity === 'rare' || c.rarity === 'epic' || c.rarity === 'mythic'
    );
    reqs.push({
      id: 'rare',
      label: 'Wear 1+ Rare/Epic/Mythic piece',
      met: hasRare,
    });
  }

  if (order.requiredCollection) {
    const colName =
      COLLECTION_SETS.find((c) => c.id === order.requiredCollection)?.name ?? 'Theme';
    const hasMatch =
      equippedCatalogs.filter((c) => c.collectionId === order.requiredCollection).length >= 1;
    reqs.push({
      id: 'col',
      label: `Wear 1+ ${colName} item`,
      met: hasMatch,
    });
  }

  return {
    requirements: reqs,
    allMet: reqs.every((r) => r.met),
  };
}

// ============================================================================
// 6. BOUTIQUE HAIR STUDIO (Inclusive Gender-Neutral, Boy & Femme Hairstyles!)
// ============================================================================

export interface WigDef {
  id: string;
  name: string;
  styleIndex: number; // 0..27 rendered by HighrisePaperDoll & WigItemIllustration
  rarity: Rarity;
  cost: number; // 0 = starter hairstyle
  signatureColor: string;
  secondaryColor?: string;
  perkLabel: string;
  description: string;
  styleBonus: number;
  luckBonus: number;
  coinBonus: number;
  haggleBonus: number;
}

export const WIG_CATALOG: WigDef[] = [
  {
    id: 'classic_lob',
    name: 'Layered Lob',
    styleIndex: 0,
    rarity: 'common',
    cost: 0,
    signatureColor: '#4A2C20',
    perkLabel: 'Starter Hair',
    description: 'Clean shoulder-length layered lob with soft face-framing ends.',
    styleBonus: 0,
    luckBonus: 0,
    coinBonus: 0,
    haggleBonus: 0,
  },
  {
    id: 'textured_crop',
    name: 'Layered Crop',
    styleIndex: 20,
    rarity: 'common',
    cost: 0,
    signatureColor: '#3A2820',
    perkLabel: 'Starter Hair',
    description: 'Clean modern layered short crop with soft textured fringe and tapered sides.',
    styleBonus: 0,
    luckBonus: 0,
    coinBonus: 0,
    haggleBonus: 0,
  },
  {
    id: 'eboy_curtain',
    name: 'Soft Curtain',
    styleIndex: 21,
    rarity: 'common',
    cost: 0,
    signatureColor: '#2E2524',
    perkLabel: 'Starter Hair',
    description: 'Natural center-parted curtain cut with airy layered volume and tapered nape.',
    styleBonus: 0,
    luckBonus: 0,
    coinBonus: 0,
    haggleBonus: 0,
  },
  {
    id: 'clean_buzz',
    name: 'Clean Buzz',
    styleIndex: 22,
    rarity: 'common',
    cost: 0,
    signatureColor: '#2B2420',
    perkLabel: 'Starter Hair',
    description: 'Minimalist close-cropped buzz cut with smooth natural hairline.',
    styleBonus: 0,
    luckBonus: 0,
    coinBonus: 0,
    haggleBonus: 0,
  },
  {
    id: 'curly_taper',
    name: 'Curly Taper',
    styleIndex: 23,
    rarity: 'common',
    cost: 0,
    signatureColor: '#2C1F1A',
    perkLabel: 'Starter Hair',
    description: 'Soft sculpted natural curls on top paired with a clean tapered fade.',
    styleBonus: 0,
    luckBonus: 0,
    coinBonus: 0,
    haggleBonus: 0,
  },
  {
    id: 'skater_shag',
    name: 'Feathered Shag',
    styleIndex: 24,
    rarity: 'common',
    cost: 0,
    signatureColor: '#5B4031',
    perkLabel: 'Starter Hair',
    description: 'Effortless mid-length layered shag with soft sweeping bangs.',
    styleBonus: 0,
    luckBonus: 0,
    coinBonus: 0,
    haggleBonus: 0,
  },
  {
    id: 'styled_quiff',
    name: 'Runway Undercut Quiff',
    styleIndex: 25,
    rarity: 'rare',
    cost: 150,
    signatureColor: '#1E222B',
    secondaryColor: '#94A3B8',
    perkLabel: '+18 Style · +5% Haggle',
    description: 'Swept-back high-fashion undercut quiff with crisp tapered sides.',
    styleBonus: 18,
    luckBonus: 0,
    coinBonus: 3,
    haggleBonus: 5,
  },
  {
    id: 'short_twist_locs',
    name: 'Short Twist Locs',
    styleIndex: 26,
    rarity: 'epic',
    cost: 190,
    signatureColor: '#1F191C',
    secondaryColor: '#D99B26',
    perkLabel: '+26 Style · +6% Luck',
    description: 'Dynamic brow-skimming short locs & twists with sleek streetwear poise.',
    styleBonus: 26,
    luckBonus: 6,
    coinBonus: 4,
    haggleBonus: 2,
  },
  {
    id: 'spiky_street_crop',
    name: 'Spiky Street Crop',
    styleIndex: 27,
    rarity: 'epic',
    cost: 240,
    signatureColor: '#3B4A6B',
    secondaryColor: '#38BDF8',
    perkLabel: '+30 Style · +7% Luck',
    description: 'Sharp star-spiked Harajuku street crop with electric layered tips.',
    styleBonus: 30,
    luckBonus: 7,
    coinBonus: 5,
    haggleBonus: 0,
  },
  {
    id: 'space_puffs',
    name: 'Double Space Buns',
    styleIndex: 1,
    rarity: 'uncommon',
    cost: 75,
    signatureColor: '#2A1D1B',
    perkLabel: '+10 Style · +2% Luck',
    description: 'Playful double-puff buns with curly face-framing tendrils.',
    styleBonus: 10,
    luckBonus: 2,
    coinBonus: 0,
    haggleBonus: 0,
  },
  {
    id: 'y2k_split_bob',
    name: 'Berry-Blonde Split Bob',
    styleIndex: 2,
    rarity: 'rare',
    cost: 120,
    signatureColor: '#DF6D98',
    secondaryColor: '#F2D074',
    perkLabel: '+16 Style · +5% Coins',
    description: 'Iconic half-pink, half-honey-blonde chin-length Y2K bob.',
    styleBonus: 16,
    luckBonus: 0,
    coinBonus: 5,
    haggleBonus: 0,
  },
  {
    id: 'high_ponytail',
    name: 'Sleek Ribbon Ponytail',
    styleIndex: 3,
    rarity: 'rare',
    cost: 155,
    signatureColor: '#7A462B',
    secondaryColor: '#E45B4C',
    perkLabel: '+18 Style · +6% Haggle',
    description: 'Sweeping high glam ponytail tied with a velvet boutique bow.',
    styleBonus: 18,
    luckBonus: 0,
    coinBonus: 0,
    haggleBonus: 6,
  },
  {
    id: 'mermaid_waves',
    name: 'Long Mermaid Waves',
    styleIndex: 4,
    rarity: 'epic',
    cost: 220,
    signatureColor: '#C57B45',
    perkLabel: '+26 Style · +6% Luck',
    description: 'Cascading waist-length soft waves with glossy studio sheen.',
    styleBonus: 26,
    luckBonus: 6,
    coinBonus: 0,
    haggleBonus: 0,
  },
  {
    id: 'twin_braids',
    name: 'Boho Twin Braids',
    styleIndex: 5,
    rarity: 'epic',
    cost: 250,
    signatureColor: '#3B2820',
    secondaryColor: '#F5CF6B',
    perkLabel: '+28 Style · +8% Coins',
    description: 'Thrift-festival twin braids woven with tiny gold hair cuffs.',
    styleBonus: 28,
    luckBonus: 0,
    coinBonus: 8,
    haggleBonus: 4,
  },
  {
    id: 'hime_cut',
    name: 'Tokyo Lavender Hime',
    styleIndex: 6,
    rarity: 'epic',
    cost: 320,
    signatureColor: '#9B72CF',
    secondaryColor: '#D8B4FE',
    perkLabel: '+34 Style · +8% Luck',
    description: 'Razor-sharp cheek-length side locks with sleek long back layers.',
    styleBonus: 34,
    luckBonus: 8,
    coinBonus: 4,
    haggleBonus: 0,
  },
  {
    id: 'prism_crimp',
    name: 'Iridescent Runway Waves',
    styleIndex: 7,
    rarity: 'mythic',
    cost: 480,
    signatureColor: '#C084FC',
    secondaryColor: '#67E8F9',
    perkLabel: '+50 Style · +12% Luck · +12% Coins',
    description: 'Holographic pastel-prism couture waves that shimmer under spotlights.',
    styleBonus: 50,
    luckBonus: 12,
    coinBonus: 12,
    haggleBonus: 6,
  },
  {
    id: 'butterfly_wolf_cut',
    name: 'Butterfly Wolf Cut',
    styleIndex: 8,
    rarity: 'uncommon',
    cost: 95,
    signatureColor: '#3A2521',
    secondaryColor: '#C98A5B',
    perkLabel: '+12 Style · +3% Luck',
    description: 'Feathered face-framing shag layers with airy wispy bangs and flipped ends.',
    styleBonus: 12,
    luckBonus: 3,
    coinBonus: 0,
    haggleBonus: 0,
  },
  {
    id: 'french_claw_updo',
    name: 'French Claw-Clip Updo',
    styleIndex: 9,
    rarity: 'rare',
    cost: 140,
    signatureColor: '#6D432E',
    secondaryColor: '#F3D6B3',
    perkLabel: '+16 Style · +5% Haggle',
    description: 'Effortless Parisian twisted updo secured with a tortoiseshell claw clip and loose tendrils.',
    styleBonus: 16,
    luckBonus: 0,
    coinBonus: 0,
    haggleBonus: 5,
  },
  {
    id: 'coquette_half_up',
    name: 'Coquette Ribbon Half-Up',
    styleIndex: 10,
    rarity: 'rare',
    cost: 175,
    signatureColor: '#D6A468',
    secondaryColor: '#F472B6',
    perkLabel: '+20 Style · +5% Coins',
    description: 'Soft cascading half-up curls finished with dainty satin ballet bows.',
    styleBonus: 20,
    luckBonus: 0,
    coinBonus: 5,
    haggleBonus: 2,
  },
  {
    id: 'woodland_curtain_waves',
    name: 'Woodland Fairy Waves',
    styleIndex: 11,
    rarity: 'epic',
    cost: 260,
    signatureColor: '#A96B42',
    secondaryColor: '#6A994E',
    perkLabel: '+28 Style · +7% Luck',
    description: 'Enchanted cottagecore flowing waves with wispy curtain bangs and mossy shimmer.',
    styleBonus: 28,
    luckBonus: 7,
    coinBonus: 3,
    haggleBonus: 0,
  },
  {
    id: 'goddess_box_braids',
    name: 'Goddess Box Braids',
    styleIndex: 12,
    rarity: 'epic',
    cost: 290,
    signatureColor: '#1E181A',
    secondaryColor: '#E5B95C',
    perkLabel: '+30 Style · +8% Haggle',
    description: 'Waist-length sleek goddess braids with curly boho ends and gold thread cuffs.',
    styleBonus: 30,
    luckBonus: 0,
    coinBonus: 5,
    haggleBonus: 8,
  },
  {
    id: 'y2k_spiky_buns',
    name: 'Y2K Spiky Messy Buns',
    styleIndex: 13,
    rarity: 'epic',
    cost: 310,
    signatureColor: '#1C1926',
    secondaryColor: '#EC4899',
    perkLabel: '+32 Style · +7% Coins',
    description: 'Edgy Y2K twin spiky updo buns with hot-pink face-framing money-piece strands.',
    styleBonus: 32,
    luckBonus: 4,
    coinBonus: 7,
    haggleBonus: 0,
  },
  {
    id: 'victorian_ringlets',
    name: 'Velvet Victorian Ringlets',
    styleIndex: 14,
    rarity: 'epic',
    cost: 360,
    signatureColor: '#5B1F31',
    secondaryColor: '#FDE68A',
    perkLabel: '+38 Style · +9% Luck',
    description: 'Dramatic sculpted spiral ringlets tumbling past the shoulders with gothic gloss.',
    styleBonus: 38,
    luckBonus: 9,
    coinBonus: 4,
    haggleBonus: 4,
  },
  {
    id: 'honeysuckle_floor_silk',
    name: 'Honeysuckle Floor-Length Silk',
    styleIndex: 15,
    rarity: 'mythic',
    cost: 540,
    signatureColor: '#E9C46A',
    secondaryColor: '#FFF3C4',
    perkLabel: '+56 Style · +14% Luck · +12% Coins',
    description: 'Floor-sweeping fairycore liquid-gold silk hair with ethereal heart-shaped bangs.',
    styleBonus: 56,
    luckBonus: 14,
    coinBonus: 12,
    haggleBonus: 6,
  },
  {
    id: 'porcelain_ribbon_twin_braids',
    name: 'China Blue Ribbon Braids',
    styleIndex: 16,
    rarity: 'rare',
    cost: 185,
    signatureColor: '#1E293B',
    secondaryColor: '#2563EB',
    perkLabel: '+22 Style · +5% Luck',
    description: 'Sleek waist-length twin braids woven with cobalt-blue silk ribbons and porcelain bead tips.',
    styleBonus: 22,
    luckBonus: 5,
    coinBonus: 3,
    haggleBonus: 2,
  },
  {
    id: 'sakura_hime_twin_buns',
    name: 'Sakura Blossom Loops',
    styleIndex: 18,
    rarity: 'rare',
    cost: 210,
    signatureColor: '#F472B6',
    secondaryColor: '#FFF1F2',
    perkLabel: '+24 Style · +6% Haggle',
    description: 'Romantic braided halo loops paired with soft petal-pink shoulder locks.',
    styleBonus: 24,
    luckBonus: 3,
    coinBonus: 3,
    haggleBonus: 6,
  },
  {
    id: 'frost_velvet_glacier_waves',
    name: 'Frost & Velvet Glacier Waves',
    styleIndex: 17,
    rarity: 'epic',
    cost: 340,
    signatureColor: '#CBD5E1',
    secondaryColor: '#38BDF8',
    perkLabel: '+36 Style · +8% Luck · +6% Coins',
    description: 'Sculpted Hollywood ice-silver and sapphire couture waves dusted with diamond snow sheen.',
    styleBonus: 36,
    luckBonus: 8,
    coinBonus: 6,
    haggleBonus: 3,
  },
  {
    id: 'starlight_celestial_cascade',
    name: 'Celestial Starlight Cascade',
    styleIndex: 19,
    rarity: 'mythic',
    cost: 580,
    signatureColor: '#312E81',
    secondaryColor: '#C084FC',
    perkLabel: '+60 Style · +15% Luck · +14% Coins',
    description: 'Floor-sweeping midnight aurora couture hair shimmering with woven starlight strands.',
    styleBonus: 60,
    luckBonus: 15,
    coinBonus: 14,
    haggleBonus: 8,
  },
];

export function getWigById(wigId: string): WigDef {
  return WIG_CATALOG.find((w) => w.id === wigId) ?? WIG_CATALOG[0];
}

