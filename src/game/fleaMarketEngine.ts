import { CATALOG, RARITY_ORDER } from './itemEngine';
import { pickLevelScaledCatalogItem, rollLevelScaledVariant } from './makerSkillsEngine';
import { CardVariant, CatalogItem, ItemCategory, Rarity } from './types';
import type { CharacterId } from '../components/CharacterPortraits';

// ============================================================================
// 1. LAYERED THRIFT BINS (Lv.1+ 3-Layer Dig + Dusty Gem Finds)
// ============================================================================

export interface ThriftBinCard {
  id: string;
  catalogItem: CatalogItem;
  price: number;
  isDusty: boolean;
  needsMending: boolean;
  layer: 1 | 2 | 3;
  claimed: boolean;
}

export function generateThriftBinLayer(
  layer: 1 | 2 | 3,
  boutiqueLevel: number,
  discoveredSet: Set<string>
): ThriftBinCard[] {
  const count = 4;
  const cards: ThriftBinCard[] = [];
  const used = new Set<string>();

  for (let i = 0; i < count; i++) {
    // Deeper layers have better Dusty & Rare+ odds!
    const rarityRoll = Math.random();
    let rarity: Rarity = 'common';
    if (layer === 1) {
      rarity = rarityRoll < 0.08 ? 'rare' : rarityRoll < 0.42 ? 'uncommon' : 'common';
    } else if (layer === 2) {
      rarity =
        rarityRoll < 0.05
          ? 'epic'
          : rarityRoll < 0.28
            ? 'rare'
            : rarityRoll < 0.68
              ? 'uncommon'
              : 'common';
    } else {
      rarity =
        rarityRoll < 0.05 && boutiqueLevel >= 3
          ? 'mythic'
          : rarityRoll < 0.22
            ? 'epic'
            : rarityRoll < 0.58
              ? 'rare'
              : 'uncommon';
    }

    const item = pickLevelScaledCatalogItem(boutiqueLevel, {
      rarity,
      excludeIds: used.size > 0 ? used : discoveredSet,
    });
    used.add(item.catalogId);

    const dustyChance = layer === 1 ? 0.25 : layer === 2 ? 0.45 : 0.65;
    const isDusty = Math.random() < dustyChance;
    const needsMending = !isDusty && boutiqueLevel >= 2 && Math.random() < 0.3;

    const basePrice = Math.max(18, Math.round(item.baseValue * (layer === 3 ? 0.72 : 0.65)));
    const price = needsMending ? Math.max(12, Math.round(basePrice * 0.5)) : basePrice;

    cards.push({
      id: `bin_L${layer}_${i}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      catalogItem: item,
      price,
      isDusty,
      needsMending,
      layer,
      claimed: false,
    });
  }

  return cards;
}

// ============================================================================
// 2. DUST-OFF REVEAL UPGRADE ROLLER
// ============================================================================

export function resolveDustOffReveal(
  baseItem: CatalogItem,
  boutiqueLevel: number
): {
  revealedItem: CatalogItem;
  variant: CardVariant;
  upgradedRarity: boolean;
  threadBonus: number;
  diyXp: number;
} {
  // 42% chance brushing away the dust reveals a 1-tier higher rarity gem!
  const idx = RARITY_ORDER.indexOf(baseItem.rarity);
  const canUpgrade = idx >= 0 && idx < RARITY_ORDER.length - 1;
  const didUpgrade = canUpgrade && Math.random() < (boutiqueLevel >= 3 ? 0.48 : 0.36);

  let revealedItem = baseItem;
  if (didUpgrade) {
    const nextRarity = RARITY_ORDER[idx + 1];
    revealedItem = pickLevelScaledCatalogItem(boutiqueLevel, {
      rarity: nextRarity,
      category: baseItem.category,
    });
  }

  const variant = rollLevelScaledVariant(boutiqueLevel, didUpgrade ? 0.14 : 0.06);

  return {
    revealedItem,
    variant,
    upgradedRarity: didUpgrade,
    threadBonus: didUpgrade ? 3 : 2,
    diyXp: didUpgrade ? 24 : 16,
  };
}

// ============================================================================
// 3. FOUR THEMED WEEKEND STALLS (Lv.2+ with Bundle 15% & Fixer-Uppers)
// ============================================================================

export interface FleaStallDef {
  id: string;
  name: string;
  shortName: string;
  vendorName: string;
  character: CharacterId;
  accentColor: string;
  categories: ItemCategory[];
  tagline: string;
}

export const WEEKEND_STALLS: FleaStallDef[] = [
  {
    id: 'coquette_couture',
    name: 'Velvet & Lace Rack',
    shortName: 'Velvet Lace',
    vendorName: 'Baroness Couture',
    character: 'baronessVinyl',
    accentColor: '#C85A82',
    categories: ['fullBody', 'hat', 'bag'],
    tagline: 'Dresses, statement hats & vintage purses',
  },
  {
    id: 'cozy_knits',
    name: 'Sunlit Knit & Sole Booth',
    shortName: 'Knits & Shoes',
    vendorName: 'Chef Cozy',
    character: 'chefTruffle',
    accentColor: '#D97706',
    categories: ['top', 'shoes', 'plushie'],
    tagline: 'Heirloom sweaters, kicks & plush pals',
  },
  {
    id: 'y2k_denim',
    name: '90s Street & Shades',
    shortName: 'Street & Y2K',
    vendorName: 'Dr. Streetwear',
    character: 'drRetro',
    accentColor: '#0EA5E9',
    categories: ['bottom', 'eyewear', 'top'],
    tagline: 'Vintage cargos, shades & deadstock denim',
  },
  {
    id: 'mystic_trinkets',
    name: 'Starlight Jewel Table',
    shortName: 'Jewels & Aura',
    vendorName: 'Countess Velvet',
    character: 'countessCurio',
    accentColor: '#7C3AED',
    categories: ['jewelry', 'aura', 'bag'],
    tagline: 'Heirloom lockets, wings & shimmering halos',
  },
];

export interface StallListing {
  listingId: string;
  stallId: string;
  item: CatalogItem;
  askPrice: number;
  currentPrice: number;
  needsMending: boolean;
  isDusty: boolean;
  offerTried?: boolean;
  offerOutcome?: 'accepted' | 'countered' | 'declined';
  sold: boolean;
}

export function generateStallInventory(
  stall: FleaStallDef,
  boutiqueLevel: number,
  discoveredSet: Set<string>
): StallListing[] {
  const listings: StallListing[] = [];
  const used = new Set<string>();

  for (let i = 0; i < 4; i++) {
    const cat = stall.categories[i % stall.categories.length];
    const rRoll = Math.random();
    const rarity: Rarity =
      rRoll < 0.06 && boutiqueLevel >= 4
        ? 'mythic'
        : rRoll < 0.25 && boutiqueLevel >= 3
          ? 'epic'
          : rRoll < 0.62
            ? 'rare'
            : 'uncommon';

    const item = pickLevelScaledCatalogItem(boutiqueLevel, {
      rarity,
      category: cat,
      excludeIds: used.size > 0 ? used : discoveredSet,
    });
    used.add(item.catalogId);

    // Guarantee at least 1 Fixer-Upper (50% off!) per stall so Sewing ties right in
    const needsMending = i === 1 || (i === 3 && Math.random() < 0.35);
    const isDusty = !needsMending && i === 2 && Math.random() < 0.55;
    const baseAsk = Math.max(32, Math.round(item.baseValue * 1.1));
    const askPrice = needsMending ? Math.max(16, Math.round(baseAsk * 0.5)) : baseAsk;

    listings.push({
      listingId: `${stall.id}_${i}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      stallId: stall.id,
      item,
      askPrice,
      currentPrice: askPrice,
      needsMending,
      isDusty,
      sold: false,
    });
  }
  return listings;
}

export function evaluatePoliteOffer(
  discountPct: 10 | 20 | 30,
  charmBonusPct: number
): { accepted: boolean; appliedDiscountPct: number; reply: string } {
  const baseChance = discountPct === 10 ? 0.88 : discountPct === 20 ? 0.62 : 0.36;
  const finalChance = Math.min(0.96, baseChance + charmBonusPct * 0.01);
  const roll = Math.random();

  if (roll <= finalChance) {
    return {
      accepted: true,
      appliedDiscountPct: discountPct,
      reply: `Deal! Taking ${discountPct}% off just for you.`,
    };
  }
  if (discountPct > 10 && roll <= finalChance + 0.24) {
    const meetHalf = Math.round(discountPct / 2);
    return {
      accepted: true,
      appliedDiscountPct: meetHalf,
      reply: `Meet me halfway at -${meetHalf}% off?`,
    };
  }
  return {
    accepted: false,
    appliedDiscountPct: 0,
    reply: 'Lowest I can go is the sticker price today!',
  };
}

// ============================================================================
// 4. THREE ILLUSTRATED ESTATE SALE TRUNKS & SUITCASES (Lv.4+)
// ============================================================================

export interface EstateTrunkDef {
  id: 'hatbox' | 'cedar' | 'velvet';
  name: string;
  shortName: string;
  imageUrl: string;
  cost: number;
  itemCount: number;
  threadRange: [number, number];
  guaranteedMinRarity: Rarity;
  accentColor: string;
  description: string;
}

export const ESTATE_TRUNKS: EstateTrunkDef[] = [
  {
    id: 'hatbox',
    name: 'Attic Floral Hatbox',
    shortName: 'Attic Hatbox',
    imageUrl: '/src/assets/images/trunk_hatbox_1796531330602.jpg',
    cost: 110,
    itemCount: 2,
    threadRange: [3, 5],
    guaranteedMinRarity: 'rare',
    accentColor: '#C85A82',
    description: 'Pastel keepsake box with 2 vintage pieces (1+ Rare) & ribbon notions.',
  },
  {
    id: 'cedar',
    name: 'Brass Cedar Estate Trunk',
    shortName: 'Cedar Trunk',
    imageUrl: '/src/assets/images/trunk_cedar_1796531329911.jpg',
    cost: 210,
    itemCount: 3,
    threadRange: [5, 9],
    guaranteedMinRarity: 'epic',
    accentColor: '#B45309',
    description: 'Heirloom cedar chest with 3 curated finds (1+ Epic) & extra Thread.',
  },
  {
    id: 'velvet',
    name: 'Velvet Jet-Set Suitcase',
    shortName: 'Velvet Suitcase',
    imageUrl: '/src/assets/images/trunk_velvet_1796531331348.jpg',
    cost: 360,
    itemCount: 4,
    threadRange: [8, 14],
    guaranteedMinRarity: 'epic',
    accentColor: '#7C3AED',
    description: 'Plum couture travel trunk with 4 luxury pieces, high Mythic & Holo odds.',
  },
];

export function unpackEstateTrunk(
  trunk: EstateTrunkDef,
  boutiqueLevel: number,
  discoveredSet: Set<string>
): {
  items: { item: CatalogItem; variant: CardVariant; needsMending: boolean }[];
  threadBonus: number;
} {
  const results: { item: CatalogItem; variant: CardVariant; needsMending: boolean }[] = [];
  const used = new Set<string>();

  for (let i = 0; i < trunk.itemCount; i++) {
    let rarity: Rarity;
    if (i === 0) {
      rarity =
        trunk.id === 'velvet' && Math.random() < 0.28
          ? 'mythic'
          : trunk.guaranteedMinRarity;
    } else {
      const r = Math.random();
      rarity =
        r < 0.14 && trunk.id !== 'hatbox'
          ? 'mythic'
          : r < 0.44
            ? 'epic'
            : r < 0.8
              ? 'rare'
              : 'uncommon';
    }
    const picked = pickLevelScaledCatalogItem(boutiqueLevel, {
      rarity,
      excludeIds: used.size > 0 ? used : discoveredSet,
    });
    used.add(picked.catalogId);
    results.push({
      item: picked,
      variant: rollLevelScaledVariant(boutiqueLevel, trunk.id === 'velvet' ? 0.22 : 0.1),
      needsMending: i === trunk.itemCount - 1 && Math.random() < 0.35,
    });
  }

  const [minT, maxT] = trunk.threadRange;
  const threadBonus = minT + Math.floor(Math.random() * (maxT - minT + 1));

  return { items: results, threadBonus };
}

export function pickMysteryDustyCatalogItem(boutiqueLevel: number): CatalogItem {
  const r = Math.random();
  const rarity: Rarity = r < 0.18 ? 'epic' : r < 0.65 ? 'rare' : 'uncommon';
  return pickLevelScaledCatalogItem(boutiqueLevel, { rarity }) ?? CATALOG[0];
}
