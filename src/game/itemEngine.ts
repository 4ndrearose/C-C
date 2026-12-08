import {
  BlindBoxTier,
  CatalogItem,
  CollectionId,
  CollectionSet,
  ColorPalette,
  EquippedSlots,
  ItemCategory,
  ItemSecondaryTrait,
  ItemStats,
  OwnedItem,
  PatternType,
  Rarity,
  ShaderEffect,
  StickerType,
} from './types';

export const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'mythic'];

export const RARITY_META: Record<
  Rarity,
  {
    label: string;
    color: string;
    softBg: string;
    borderColor: string;
    glowColor: string;
    glowHex: string;
    /** Cohesive greyed-out version of this tier's signature color for locked / unowned items */
    mutedColor: string;
    mutedBg: string;
    mutedBorder: string;
    silhouetteStroke: string;
    silhouettePrimary: string;
    silhouetteSecondary: string;
    silhouetteAccent: string;
    silhouetteHighlight: string;
    baseMultiplier: number;
    statScale: number;
  }
> = {
  common: {
    label: 'Common',
    color: 'var(--rarity-common)',
    softBg: 'var(--rarity-common-bg)',
    borderColor: '#7E7886',
    glowColor: 'rgba(126, 120, 134, 0.3)',
    glowHex: '#A8A2B0',
    mutedColor: 'var(--rarity-common-muted)',
    mutedBg: 'var(--rarity-common-muted-bg)',
    mutedBorder: '#C7C1CD',
    silhouetteStroke: '#8A8391',
    silhouettePrimary: '#D2CDD6',
    silhouetteSecondary: '#E0DCE4',
    silhouetteAccent: '#B7B0BE',
    silhouetteHighlight: '#ECE8EF',
    baseMultiplier: 1,
    statScale: 1,
  },
  uncommon: {
    label: 'Uncommon',
    color: 'var(--rarity-uncommon)',
    softBg: 'var(--rarity-uncommon-bg)',
    borderColor: '#2F7D5C',
    glowColor: 'rgba(47, 125, 92, 0.36)',
    glowHex: '#52B788',
    mutedColor: 'var(--rarity-uncommon-muted)',
    mutedBg: 'var(--rarity-uncommon-muted-bg)',
    mutedBorder: '#B1C5BB',
    silhouetteStroke: '#6D8377',
    silhouettePrimary: '#C4D2CB',
    silhouetteSecondary: '#D6E1DB',
    silhouetteAccent: '#A4B8AE',
    silhouetteHighlight: '#E6EEEA',
    baseMultiplier: 1.9,
    statScale: 1.8,
  },
  rare: {
    label: 'Rare',
    color: 'var(--rarity-rare)',
    softBg: 'var(--rarity-rare-bg)',
    borderColor: '#3A6AB5',
    glowColor: 'rgba(58, 106, 181, 0.42)',
    glowHex: '#6394E0',
    mutedColor: 'var(--rarity-rare-muted)',
    mutedBg: 'var(--rarity-rare-muted-bg)',
    mutedBorder: '#B0BFD6',
    silhouetteStroke: '#687A94',
    silhouettePrimary: '#C2CDD9',
    silhouetteSecondary: '#D5DEE8',
    silhouetteAccent: '#A2B3C8',
    silhouetteHighlight: '#E6ECF3',
    baseMultiplier: 3.8,
    statScale: 3.1,
  },
  epic: {
    label: 'Epic',
    color: 'var(--rarity-epic)',
    softBg: 'var(--rarity-epic-bg)',
    borderColor: '#8548B0',
    glowColor: 'rgba(133, 72, 176, 0.48)',
    glowHex: '#B67CE2',
    mutedColor: 'var(--rarity-epic-muted)',
    mutedBg: 'var(--rarity-epic-muted-bg)',
    mutedBorder: '#C4B3D1',
    silhouetteStroke: '#7B698A',
    silhouettePrimary: '#CEC2D7',
    silhouetteSecondary: '#DFD6E6',
    silhouetteAccent: '#B2A1C1',
    silhouetteHighlight: '#EDE7F2',
    baseMultiplier: 8.5,
    statScale: 5.2,
  },
  mythic: {
    label: 'Mythic',
    color: 'var(--rarity-mythic)',
    softBg: 'var(--rarity-mythic-bg)',
    borderColor: '#C0821E',
    glowColor: 'rgba(218, 160, 56, 0.58)',
    glowHex: '#E5B44B',
    mutedColor: 'var(--rarity-mythic-muted)',
    mutedBg: 'var(--rarity-mythic-muted-bg)',
    mutedBorder: '#D2C2A6',
    silhouetteStroke: '#8A795D',
    silhouettePrimary: '#D8CEBC',
    silhouetteSecondary: '#E6DFD2',
    silhouetteAccent: '#C0B197',
    silhouetteHighlight: '#F1ECE2',
    baseMultiplier: 22,
    statScale: 9.0,
  },
};

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  hat: 'Hats',
  eyewear: 'Eyewear',
  top: 'Tops',
  bottom: 'Bottoms',
  fullBody: 'Full-Body',
  shoes: 'Shoes',
  bag: 'Bags',
  jewelry: 'Jewelry',
  plushie: 'Pets & Plush',
  aura: 'Auras',
  hair: 'Hair',
  beauty: 'Beauty',
  trinket: 'Trinkets',
};

export const CATEGORIES: ItemCategory[] = [
  'hat',
  'eyewear',
  'top',
  'bottom',
  'fullBody',
  'shoes',
  'bag',
  'jewelry',
  'plushie',
  'aura',
  'hair',
  'beauty',
  'trinket',
];

export function isWearableCategory(category: ItemCategory): boolean {
  return category !== 'trinket';
}

const PROCEDURAL_CATEGORIES = [
  'hat',
  'eyewear',
  'top',
  'bottom',
  'fullBody',
  'shoes',
  'bag',
  'jewelry',
  'plushie',
  'aura',
] as const;

/**
 * Highrise-style multi-equip layering categories: players can stack multiple
 * different accessories, stuffed animals, and auras at the same time!
 */
export const MULTI_EQUIP_CATEGORIES = new Set<ItemCategory>([
  'hat',
  'eyewear',
  'bag',
  'jewelry',
  'plushie',
  'aura',
  'beauty',
]);

export function isMultiEquipCategory(category: ItemCategory): boolean {
  return MULTI_EQUIP_CATEGORIES.has(category);
}

export function getEquippedIdsForSlot(equipped: EquippedSlots, slot: ItemCategory): string[] {
  const raw = equipped[slot];
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter((id): id is string => Boolean(id));
  return [raw];
}

export function getAllEquippedIdSet(equipped: EquippedSlots): Set<string> {
  const ids = new Set<string>();
  for (const cat of CATEGORIES) {
    for (const id of getEquippedIdsForSlot(equipped, cat)) {
      ids.add(id);
    }
  }
  return ids;
}

export function toggleEquippedSlot(
  equipped: EquippedSlots,
  category: ItemCategory,
  instanceId: string | null,
  forceReplace = false
): EquippedSlots {
  if (instanceId === null) {
    return { ...equipped, [category]: null };
  }
  if (!isMultiEquipCategory(category) || forceReplace) {
    const cur = getEquippedIdsForSlot(equipped, category);
    if (cur.includes(instanceId) && !forceReplace) {
      return { ...equipped, [category]: null };
    }
    const next: EquippedSlots = { ...equipped, [category]: instanceId };
    // Highrise-style full-body override: wearing a dress/overalls replaces separates, and vice versa
    if (category === 'fullBody') {
      next.top = null;
      next.bottom = null;
    } else if (category === 'top' || category === 'bottom') {
      next.fullBody = null;
    }
    return next;
  }
  // Multi-equip toggle: add/remove individual accessories, plushies, auras, or beauty traits
  const existing = getEquippedIdsForSlot(equipped, category);
  if (existing.includes(instanceId)) {
    const remaining = existing.filter((id) => id !== instanceId);
    return { ...equipped, [category]: remaining.length > 0 ? remaining : null };
  }
  const maxStacked = category === 'beauty' ? 14 : 4;
  const nextList = [...existing, instanceId].slice(-maxStacked);
  return { ...equipped, [category]: nextList };
}

export const SILHOUETTES: Record<ItemCategory, string[]> = {
  hat: ['Artist Beret', 'Frog Bucket Hat', 'Cat-Ear Beanie', 'Rodeo Hat', 'Velvet Crown', 'Bow Headband'],
  eyewear: ['Heart Shades', 'Star Specs', 'Round Glasses', 'Cyber Visor', 'Gold Monocle', 'Cat-Eye Frames'],
  top: ['Cozy Sweater', 'Varsity Jacket', 'Cropped Cardigan', 'Graphic Tee', 'Velvet Trench', 'Puff Blouse'],
  bottom: ['Pleated Skirt', 'Cargo Pants', 'Denim Jeans', 'Checkered Shorts', 'Flare Pants', 'Ruffle Skirt'],
  fullBody: ['Cottagecore Dress', 'Denim Overalls', 'Velvet Slip Dress', 'Cargo Jumpsuit', 'Coquette Pinafore', 'Runway Silk Gown'],
  shoes: ['Platform Boots', 'Hi-Top Sneakers', 'Mary Janes', 'Cowboy Boots', 'Bunny Slippers', 'Chunky Loafers'],
  bag: ['Bear Backpack', 'Heart Crossbody', 'Mini Trunk Bag', 'Canvas Tote', 'Star Ita-Bag', 'Moon Satchel'],
  jewelry: ['Pearl Choker', 'Gold Chain', 'Crystal Pendant', 'Bow Ribbon', 'Star Locket', 'Charm Pins'],
  plushie: ['Teddy Bear', 'Lop Bunny', 'Sleepy Kitty', 'Pastel Frog', 'Strawberry Cow', 'Cloud Lamb'],
  aura: ['Floating Hearts', 'Fairy Wings', 'Sakura Petals', 'Starlight Orbit', 'Butterflies', 'Moonlit Mist'],
  hair: [],
  beauty: [],
  trinket: ['Glass Terrarium', 'Crystal Bottle', 'Trinket Box', 'Lantern Curio', 'Porcelain Teacup', 'Music Box'],
};

export const SECONDARY_TRAITS_POOL: ItemSecondaryTrait[] = [
  {
    id: 'vintage',
    name: 'Vintage',
    description: 'Aged with authentic retro patina and warm sepia undertones.',
    statBonus: { stylePower: 8, luckBonus: 0.5, charmBonus: 3, coinBonus: 10 },
    visualMod: { badgeLabel: 'Vintage Patina', accentColor: '#D97706' },
  },
  {
    id: 'handStitched',
    name: 'Hand-Stitched',
    description: 'Imperfect artisan embroidery with visible warm contrast thread.',
    statBonus: { stylePower: 6, luckBonus: 0.3, charmBonus: 5, coinBonus: 8 },
    visualMod: { pattern: 'checker', badgeLabel: 'Hand-Stitched', accentColor: '#E07A5F' },
  },
  {
    id: 'rarePattern',
    name: 'Rare Pattern',
    description: 'Limited run archival textile print with crisp geometric geometry.',
    statBonus: { stylePower: 12, luckBonus: 1.2, charmBonus: 4, coinBonus: 15 },
    visualMod: { pattern: 'stars', badgeLabel: 'Rare Pattern', accentColor: '#2563EB' },
  },
  {
    id: 'gildedTrim',
    name: 'Gilded Trim',
    description: 'Accented with shimmering 24k gold leaf thread along seams.',
    statBonus: { stylePower: 18, luckBonus: 1.8, charmBonus: 8, coinBonus: 28 },
    visualMod: { shader: 'goldLeaf', badgeLabel: 'Gilded Trim', accentColor: '#F59E0B' },
  },
  {
    id: 'holographicWeave',
    name: 'Holographic Weave',
    description: 'Futuristic prism thread that shifts color under direct light.',
    statBonus: { stylePower: 22, luckBonus: 2.2, charmBonus: 6, coinBonus: 35 },
    visualMod: { shader: 'holographic', badgeLabel: 'Holo Weave', accentColor: '#9333EA' },
  },
  {
    id: 'distressedWash',
    name: 'Distressed Wash',
    description: 'Softly faded stonewashed denim texture with lived-in softness.',
    statBonus: { stylePower: 7, luckBonus: 0.4, charmBonus: 6, coinBonus: 6 },
    visualMod: { pattern: 'dots', badgeLabel: 'Distressed', accentColor: '#6B7280' },
  },
  {
    id: 'embroideredFloral',
    name: 'Embroidered Floral',
    description: 'Delicate botanical threadwork blooming across the lapels.',
    statBonus: { stylePower: 10, luckBonus: 0.8, charmBonus: 7, coinBonus: 12 },
    visualMod: { pattern: 'botanical', badgeLabel: 'Floral Stitch', accentColor: '#10B981' },
  },
  {
    id: 'spellboundGlow',
    name: 'Spellbound Glow',
    description: 'Infused with faint stardust particles and ethereal twilight mist.',
    statBonus: { stylePower: 25, luckBonus: 2.5, charmBonus: 10, coinBonus: 40 },
    visualMod: { shader: 'spookyMist', badgeLabel: 'Spellbound', accentColor: '#8E6CEF' },
  },
];

export function rollSecondaryTraits(rarity: Rarity): ItemSecondaryTrait[] {
  const count =
    rarity === 'mythic' ? 2 :
    rarity === 'epic' ? 2 :
    rarity === 'rare' ? (Math.random() < 0.7 ? 2 : 1) :
    rarity === 'uncommon' ? 1 :
    (Math.random() < 0.45 ? 1 : 0);

  if (count <= 0) return [];

  const shuffled = [...SECONDARY_TRAITS_POOL].sort(() => Math.random() - 0.5);
  const picked: ItemSecondaryTrait[] = [];
  for (const trait of shuffled) {
    if (picked.length >= count) break;
    if ((trait.id === 'gildedTrim' || trait.id === 'holographicWeave' || trait.id === 'spellboundGlow') && rarity === 'common') {
      continue;
    }
    picked.push(trait);
  }
  if (picked.length === 0 && SECONDARY_TRAITS_POOL.length > 0) {
    picked.push(SECONDARY_TRAITS_POOL[0]);
  }
  return picked;
}

interface PrefixDef {
  id: string;
  name: string;
  rarity: Rarity;
  shader: ShaderEffect;
  valueBonus: number;
  flavor: string;
}

export const PREFIXES: PrefixDef[] = [
  { id: 'thrifted', name: 'Thrifted', rarity: 'common', shader: 'none', valueBonus: 0, flavor: 'Fresh off the neighborhood thrift rack.' },
  { id: 'patchwork', name: 'Patchwork', rarity: 'common', shader: 'none', valueBonus: 2, flavor: 'Hand-stitched with cozy mismatched thread.' },
  { id: 'faded', name: 'Faded', rarity: 'common', shader: 'none', valueBonus: 4, flavor: 'Softly worn-in like a favorite weekend staple.' },
  { id: 'cozy', name: 'Cozy', rarity: 'uncommon', shader: 'gloss', valueBonus: 8, flavor: 'Warm cafe vibes with boutique stitching.' },
  { id: '90s', name: '90s', rarity: 'uncommon', shader: 'gloss', valueBonus: 12, flavor: 'Pure 1995 mall-kiosk streetwear energy.' },
  { id: 'pastel', name: 'Pastel', rarity: 'uncommon', shader: 'gloss', valueBonus: 10, flavor: 'Dreamy sugar-glazed color palette.' },
  { id: 'atomic', name: 'Atomic', rarity: 'rare', shader: 'gloss', valueBonus: 22, flavor: 'Retro-futuristic runway silhouette.' },
  { id: 'vintage', name: 'Vintage', rarity: 'rare', shader: 'gloss', valueBonus: 26, flavor: 'Authentic 1970s boutique label stitched inside.' },
  { id: 'haunted', name: 'Witchy', rarity: 'epic', shader: 'spookyMist', valueBonus: 55, flavor: 'Trails faint violet stardust when you walk.' },
  { id: 'holographic', name: 'Holo', rarity: 'epic', shader: 'holographic', valueBonus: 65, flavor: 'Shimmers with rainbow prism foil under any light.' },
  { id: 'gilded', name: 'Gilded', rarity: 'mythic', shader: 'goldLeaf', valueBonus: 180, flavor: 'Runway couture woven with 24k estate gold thread.' },
  { id: 'celestial', name: 'Celestial', rarity: 'mythic', shader: 'holographic', valueBonus: 220, flavor: 'Legendary one-of-one couture whispered about at auctions.' },
];

export const PALETTES: ColorPalette[] = [
  { id: 'terracotta', name: 'Terracotta', primary: '#E07A5F', secondary: '#F2CC8F', accent: '#3D405B', highlight: '#F4F1DE' },
  { id: 'sage', name: 'Sage', primary: '#6B9080', secondary: '#CCE3DE', accent: '#2D4739', highlight: '#F6FFF8' },
  { id: 'cobalt', name: 'Cobalt', primary: '#3A86FF', secondary: '#A2D2FF', accent: '#1D3557', highlight: '#FFFFFF' },
  { id: 'mustard', name: 'Honey', primary: '#E9B44C', secondary: '#FBE8A6', accent: '#6B4226', highlight: '#FFF9E6' },
  { id: 'berry', name: 'Berry', primary: '#D95D79', secondary: '#FBC3BC', accent: '#5A1836', highlight: '#FFF0F3' },
  { id: 'lavender', name: 'Plum', primary: '#8E6CEF', secondary: '#D8CCFF', accent: '#3B1E7A', highlight: '#F7F3FF' },
  { id: 'mint', name: 'Teal', primary: '#2EC4B6', secondary: '#CBF3F0', accent: '#114B5F', highlight: '#F0FFFD' },
  { id: 'cherry', name: 'Cherry', primary: '#E63946', secondary: '#FFB5A7', accent: '#660708', highlight: '#FFF5F5' },
  { id: 'espresso', name: 'Cocoa', primary: '#8D5B4C', secondary: '#DFC3B4', accent: '#3E2723', highlight: '#FAF3EE' },
  { id: 'gold', name: 'Gold', primary: '#E6A817', secondary: '#FFF1B8', accent: '#6E4500', highlight: '#FFFDF0' },
  { id: 'midnight', name: 'Starlight', primary: '#3B429F', secondary: '#AA7DCE', accent: '#16193B', highlight: '#E5E7FF' },
  { id: 'peach', name: 'Peach', primary: '#F4845F', secondary: '#FFD6BA', accent: '#7F2F1D', highlight: '#FFF6F0' },
];

const PATTERNS: PatternType[] = ['solid', 'dots', 'stripes', 'checker', 'stars', 'swirl', 'botanical'];
const STICKERS: StickerType[] = ['none', 'priceTag', 'star', 'smiley', 'heart', 'bolt', 'paw'];

const CATEGORY_BASE_VALUES: Record<ItemCategory, number> = {
  hat: 20,
  eyewear: 22,
  top: 26,
  bottom: 24,
  fullBody: 34,
  shoes: 24,
  bag: 28,
  jewelry: 30,
  plushie: 28,
  aura: 36,
  hair: 34,
  beauty: 26,
  trinket: 32,
};

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Strict 1-to-1 Series Ownership Bijection:
 * Every (category, silhouetteIndex) belongs EXCLUSIVELY to ONE procedural series.
 * Zero styles, silhouettes, or base sprite images ever cross series!
 */
const SILHOUETTE_SERIES_OWNER: Record<
  (typeof PROCEDURAL_CATEGORIES)[number],
  [CollectionId, CollectionId, CollectionId, CollectionId, CollectionId, CollectionId]
> = {
  hat: ['cozyCafe', 'spaceAge', 'witchyThrift', 'nostalgia90s', 'grandCouture', 'kawaiiStreet'],
  eyewear: ['nostalgia90s', 'witchyThrift', 'cozyCafe', 'spaceAge', 'grandCouture', 'kawaiiStreet'],
  top: ['cozyCafe', 'nostalgia90s', 'kawaiiStreet', 'spaceAge', 'grandCouture', 'witchyThrift'],
  bottom: ['cozyCafe', 'nostalgia90s', 'grandCouture', 'spaceAge', 'witchyThrift', 'kawaiiStreet'],
  fullBody: ['cozyCafe', 'nostalgia90s', 'witchyThrift', 'spaceAge', 'kawaiiStreet', 'grandCouture'],
  shoes: ['spaceAge', 'nostalgia90s', 'witchyThrift', 'grandCouture', 'kawaiiStreet', 'cozyCafe'],
  bag: ['nostalgia90s', 'kawaiiStreet', 'grandCouture', 'cozyCafe', 'spaceAge', 'witchyThrift'],
  jewelry: ['grandCouture', 'nostalgia90s', 'witchyThrift', 'kawaiiStreet', 'spaceAge', 'cozyCafe'],
  plushie: ['cozyCafe', 'kawaiiStreet', 'witchyThrift', 'nostalgia90s', 'spaceAge', 'grandCouture'],
  aura: ['nostalgia90s', 'grandCouture', 'kawaiiStreet', 'spaceAge', 'cozyCafe', 'witchyThrift'],
};

/**
 * Ramping regular-item targets per series (excl. the 1 exclusive Mythic Grand Prize):
 * Starts compact for Basics (16) so new players unlock their first Grand Prize & next pack fast,
 * then ramps smoothly over gameplay up to 40 items max per series.
 */
export const SERIES_TARGET_REGULAR_COUNT: Record<CollectionId, number> = {
  everydayBasics: 16,
  loungeIntimates: 20,
  cozyCafe: 24,
  fairycoreMushroom: 28,
  nostalgia90s: 32,
  kawaiiStreet: 36,
  spaceAge: 40,
  witchyThrift: 40,
  grandCouture: 40,
  thriftVault: 24,
};

/**
 * Canonical Exclusive Mythic Grand Prize Catalog ID for every series.
 * Excluded from regular pack pulls — ONLY awarded upon completing 100% of that series!
 */
export const SERIES_GRAND_PRIZE_ID: Record<CollectionId, string> = {
  everydayBasics: 'prize_mythic_everydayBasics',
  loungeIntimates: 'prize_mythic_loungeIntimates',
  cozyCafe: 'fullBody_0_holographic',
  fairycoreMushroom: 'salon_wig_honeysuckle_floor_silk',
  nostalgia90s: 'fullBody_1_celestial',
  kawaiiStreet: 'aura_sakura_swirl',
  spaceAge: 'aura_astro_nebula',
  witchyThrift: 'aura_5_holographic',
  grandCouture: 'fullBody_china_gown',
  thriftVault: 'prize_mythic_thriftVault',
};

const SERIES_GRAND_PRIZE_SET = new Set<string>(Object.values(SERIES_GRAND_PRIZE_ID));

/**
 * Curated active procedural prefixes per (category, silhouetteIndex):
 * Prioritizes pre-baked painted sprites in manifest.json and keeps ALL active items strictly
 * inside their single owning series (zero cross-series styles or images).
 */
const ACTIVE_PREFIXES_BY_SERIES: Record<CollectionId, string[]> = {
  everydayBasics: [],
  loungeIntimates: [],
  fairycoreMushroom: [],
  cozyCafe: ['cozy'],
  nostalgia90s: ['90s', 'faded'],
  kawaiiStreet: ['pastel'],
  spaceAge: ['atomic', 'holographic'],
  witchyThrift: ['haunted', 'patchwork'],
  grandCouture: ['vintage', 'gilded'],
  thriftVault: [],
};

// Preferred pre-baked prefix overrides so every silhouette's flagship piece uses crisp manifest art
const FLAGSHIP_PREFIX_OVERRIDE: Partial<Record<string, string>> = {
  'hat_0': 'cozy',
  'hat_1': 'cozy',
  'hat_2': 'haunted',
  'hat_3': '90s',
  'hat_4': 'vintage',
  'hat_5': 'cozy',
  'eyewear_0': '90s',
  'eyewear_1': 'haunted',
  'eyewear_2': 'cozy',
  'eyewear_3': 'celestial',
  'eyewear_4': 'gilded',
  'eyewear_5': 'atomic',
  'top_0': 'cozy',
  'top_1': 'cozy',
  'top_2': 'pastel',
  'top_3': '90s',
  'top_4': 'gilded',
  'top_5': '90s',
  'bottom_0': 'cozy',
  'bottom_1': '90s',
  'bottom_2': 'thrifted',
  'bottom_3': 'celestial',
  'bottom_4': 'haunted',
  'bottom_5': 'pastel',
  'fullBody_0': 'pastel',
  'fullBody_1': 'pastel',
  'fullBody_2': 'atomic',
  'fullBody_3': 'holographic',
  'fullBody_4': 'cozy',
  'fullBody_5': 'cozy',
  'shoes_0': 'holographic',
  'shoes_1': 'cozy',
  'shoes_2': 'holographic',
  'shoes_3': 'vintage',
  'shoes_4': 'faded',
  'shoes_5': 'faded',
  'bag_0': 'atomic',
  'bag_1': 'pastel',
  'bag_2': 'pastel',
  'bag_3': 'cozy',
  'bag_4': 'atomic',
  'bag_5': 'haunted',
  'jewelry_0': 'pastel',
  'jewelry_1': 'vintage',
  'jewelry_2': 'haunted',
  'jewelry_3': 'pastel',
  'jewelry_4': 'haunted',
  'jewelry_5': 'cozy',
  'plushie_0': 'cozy',
  'plushie_1': '90s',
  'plushie_2': 'haunted',
  'plushie_3': 'pastel',
  'plushie_4': 'haunted',
  'plushie_5': 'gilded',
  'aura_0': 'pastel',
  'aura_1': 'pastel',
  'aura_2': 'atomic',
  'aura_3': 'holographic',
  'aura_4': 'cozy',
  'aura_5': 'pastel',
};

function assignCollection(category: ItemCategory, _prefixId: string, silhouetteIndex: number): CollectionId {
  const owners = SILHOUETTE_SERIES_OWNER[category as (typeof PROCEDURAL_CATEGORIES)[number]];
  if (owners) return owners[silhouetteIndex % 6];
  return 'grandCouture';
}

function computeBaseStats(category: ItemCategory, rarity: Rarity, silhouetteIndex: number): ItemStats {
  const scale = RARITY_META[rarity].statScale;
  const stylePower = Math.round((12 + silhouetteIndex * 2) * scale);

  let luckBonus = 0;
  let charmBonus = 0;
  let coinBonus = 0;
  let peekBonus = 0;

  if (category === 'hat' || category === 'bag') {
    luckBonus = Number((scale * 1.1).toFixed(1));
  } else if (category === 'eyewear') {
    peekBonus = rarity === 'mythic' ? 2 : rarity === 'epic' || rarity === 'rare' ? 1 : 0;
    luckBonus = Number((scale * 0.5).toFixed(1));
  } else if (category === 'fullBody') {
    charmBonus = Math.round(scale * 1.6);
    coinBonus = Math.round(scale * 2.2);
    luckBonus = Number((scale * 0.4).toFixed(1));
  } else if (category === 'top' || category === 'jewelry' || category === 'plushie') {
    charmBonus = Math.round(scale * 1.4);
    coinBonus = Math.round(scale * 1.2);
  } else if (category === 'bottom' || category === 'shoes') {
    coinBonus = Math.round(scale * 2.0);
  } else if (category === 'aura') {
    luckBonus = Number((scale * 0.9).toFixed(1));
    charmBonus = Math.round(scale * 1.2);
    coinBonus = Math.round(scale * 1.6);
    peekBonus = rarity === 'mythic' ? 1 : 0;
  } else if (category === 'hair' || category === 'beauty') {
    luckBonus = Number((scale * 0.8).toFixed(1));
    charmBonus = Math.round(scale * 1.1);
    coinBonus = Math.round(scale * 1.1);
  } else if (category === 'trinket') {
    luckBonus = Number((scale * 1.4).toFixed(1));
    coinBonus = Math.round(scale * 2.4);
    charmBonus = Math.round(scale * 1.2);
    return { stylePower: 0, luckBonus, charmBonus, coinBonus, peekBonus };
  }

  return { stylePower, luckBonus, charmBonus, coinBonus, peekBonus };
}

// Build complete deterministic procedural wearable catalog
// All legacy catalogIds stay in CATALOG_MAP for save safety, while CATALOG_LIST only holds
// non-overlapping series-exclusive pieces (zero cross-series styles or images).
const CATALOG_LIST: CatalogItem[] = [];
const CATALOG_MAP: Record<string, CatalogItem> = {};

for (const category of PROCEDURAL_CATEGORIES) {
  const silhouettes = SILHOUETTES[category];
  silhouettes.forEach((silhouetteName, silhouetteIndex) => {
    const ownerSeries = assignCollection(category, '', silhouetteIndex);
    const silKey = `${category}_${silhouetteIndex}`;
    const flagshipPrefix = FLAGSHIP_PREFIX_OVERRIDE[silKey];
    const allowedSeriesPrefixes = new Set<string>(ACTIVE_PREFIXES_BY_SERIES[ownerSeries] ?? []);
    if (flagshipPrefix) allowedSeriesPrefixes.add(flagshipPrefix);

    // Keep at most 1 active colorway per silhouette for compact early series (cozyCafe),
    // and up to 2 distinct colorways WITHIN the same owning series for deeper series.
    const maxActivePerSil = ownerSeries === 'cozyCafe' ? 1 : ownerSeries === 'nostalgia90s' || ownerSeries === 'kawaiiStreet' ? 1 : 2;
    let activeAddedForSil = 0;

    // Sort prefixes so the flagship manifest-backed prefix is always picked first
    const orderedPrefixes = [...PREFIXES].sort((a, b) => {
      if (a.id === flagshipPrefix) return -1;
      if (b.id === flagshipPrefix) return 1;
      const aMatch = allowedSeriesPrefixes.has(a.id) ? 0 : 1;
      const bMatch = allowedSeriesPrefixes.has(b.id) ? 0 : 1;
      return aMatch - bMatch;
    });

    for (const prefix of orderedPrefixes) {
      const catalogId = `${category}_${silhouetteIndex}_${prefix.id}`;
      const isGrandPrize = SERIES_GRAND_PRIZE_SET.has(catalogId);
      const effectiveRarity: Rarity = isGrandPrize ? 'mythic' : prefix.rarity;
      const seed = hashString(catalogId);

      let palette = PALETTES[seed % PALETTES.length];
      if (prefix.id === 'gilded') palette = PALETTES[9];
      else if (prefix.id === 'haunted') palette = PALETTES[5];
      else if (prefix.id === 'celestial') palette = PALETTES[10];
      else if (prefix.id === '90s') palette = PALETTES[6];

      const pattern = PATTERNS[(seed >> 3) % PATTERNS.length];
      const sticker =
        effectiveRarity === 'common' && seed % 2 === 0
          ? 'priceTag'
          : STICKERS[(seed >> 6) % STICKERS.length];

      const rawBase = CATEGORY_BASE_VALUES[category] + silhouetteIndex * 2;
      const baseValue = Math.round(
        rawBase * RARITY_META[effectiveRarity].baseMultiplier + prefix.valueBonus + (isGrandPrize ? 120 : 0)
      );

      const rarityIndex =
        effectiveRarity === 'common'
          ? 35 + (seed % 35)
          : effectiveRarity === 'uncommon'
            ? 70 + (seed % 15)
            : effectiveRarity === 'rare'
              ? 85 + (seed % 9)
              : effectiveRarity === 'epic'
                ? 94 + (seed % 5)
                : 99 + (seed % 3);

      const weightLbs = Number((0.2 + ((seed >> 4) % 24) * 0.15).toFixed(1));

      const item: CatalogItem = {
        catalogId,
        name: isGrandPrize && catalogId === 'fullBody_0_holographic'
          ? 'Starlit Cottagecore Gown'
          : isGrandPrize && catalogId === 'aura_5_holographic'
            ? 'Astral Moonlit Mist'
            : `${prefix.name} ${silhouetteName}`,
        category,
        silhouetteIndex,
        silhouetteName,
        prefixId: prefix.id,
        prefixName: prefix.name,
        rarity: effectiveRarity,
        rarityIndex,
        weightLbs,
        baseValue,
        palette,
        pattern,
        sticker,
        shader: isGrandPrize ? 'holographic' : prefix.shader,
        collectionId: ownerSeries,
        flavorNote: isGrandPrize
          ? `Exclusive Mythic Grand Prize awarded upon completing 100% of this series.`
          : prefix.flavor,
        stats: computeBaseStats(category, effectiveRarity, silhouetteIndex),
        isSeriesGrandPrize: isGrandPrize || undefined,
      };

      CATALOG_MAP[catalogId] = item;
      if (isGrandPrize) {
        CATALOG_LIST.push(item);
      } else if (allowedSeriesPrefixes.has(prefix.id) && activeAddedForSil < maxActivePerSil) {
        CATALOG_LIST.push(item);
        activeAddedForSil++;
      }
    }
  });
}

// Exclusive Mythic Grand Prizes for Starter Basics & Underwear & Lounge
const STARTER_GRAND_PRIZE_ITEMS: CatalogItem[] = [
  {
    catalogId: 'prize_mythic_everydayBasics',
    name: 'Atelier Founder Golden Halo',
    category: 'aura',
    silhouetteIndex: 4,
    silhouetteName: 'Founder Golden Halo',
    prefixId: 'basic',
    prefixName: 'Founder',
    rarity: 'mythic',
    rarityIndex: 101,
    weightLbs: 0.2,
    baseValue: 480,
    palette: {
      id: 'founderGold',
      name: 'Atelier Gold',
      primary: '#F59E0B',
      secondary: '#FEF3C7',
      accent: '#B45309',
      highlight: '#FFFBEB',
    },
    pattern: 'stars',
    sticker: 'star',
    shader: 'goldLeaf',
    collectionId: 'everydayBasics',
    flavorNote: 'Exclusive Mythic Grand Prize for completing Everyday Basics.',
    stats: computeBaseStats('aura', 'mythic', 4),
    isSeriesGrandPrize: true,
    styleFit: 'unisex',
  },
  {
    catalogId: 'prize_mythic_loungeIntimates',
    name: 'Starlight Silk Lounge Gown',
    category: 'fullBody',
    silhouetteIndex: 2,
    silhouetteName: 'Starlight Silk Gown',
    prefixId: 'intimate',
    prefixName: 'Starlight',
    rarity: 'mythic',
    rarityIndex: 101,
    weightLbs: 0.5,
    baseValue: 520,
    palette: {
      id: 'starlightSilk',
      name: 'Pearl Satin',
      primary: '#F472B6',
      secondary: '#FDF2F8',
      accent: '#9D174D',
      highlight: '#FFFFFF',
    },
    pattern: 'stars',
    sticker: 'none',
    shader: 'holographic',
    collectionId: 'loungeIntimates',
    flavorNote: 'Exclusive Mythic Grand Prize for completing Underwear & Lounge.',
    stats: computeBaseStats('fullBody', 'mythic', 2),
    isSeriesGrandPrize: true,
    styleFit: 'femme',
  },
];

for (const gp of STARTER_GRAND_PRIZE_ITEMS) {
  CATALOG_LIST.push(gp);
  CATALOG_MAP[gp.catalogId] = gp;
}

// Signature Blue & White China Plate (Ming Porcelain) blind box exclusives
const CHINA_PALETTE: ColorPalette = {
  id: 'chinaBlueWhite',
  name: 'Ming Cobalt & White',
  primary: '#1E40AF',
  secondary: '#F8FAFC',
  accent: '#60A5FA',
  highlight: '#EFF6FF',
};

const CHINA_SIGNATURE_DEFS: {
  catalogId: string;
  name: string;
  category: ItemCategory;
  silhouetteIndex: number;
  silhouetteName: string;
  rarity: Rarity;
  pattern: PatternType;
  shader: ShaderEffect;
  flavorNote: string;
}[] = [
  {
    catalogId: 'shoes_china_maryjanes',
    name: 'Porcelain Mary Janes',
    category: 'shoes',
    silhouetteIndex: 2,
    silhouetteName: 'Porcelain Flats',
    rarity: 'common',
    pattern: 'botanical',
    shader: 'gloss',
    flavorNote: 'Crisp glazed white flats hand-painted with cobalt willow blooms.',
  },
  {
    catalogId: 'bottom_china_skirt',
    name: 'China Plate Ruffle Skirt',
    category: 'bottom',
    silhouetteIndex: 5,
    silhouetteName: 'Porcelain Tier Skirt',
    rarity: 'uncommon',
    pattern: 'swirl',
    shader: 'gloss',
    flavorNote: 'Scalloped porcelain-white tiers trimmed in Ming cobalt scrollwork.',
  },
  {
    catalogId: 'jewelry_china_choker',
    name: 'Cobalt Cameo Choker',
    category: 'jewelry',
    silhouetteIndex: 0,
    silhouetteName: 'Porcelain Cameo Choker',
    rarity: 'uncommon',
    pattern: 'botanical',
    shader: 'gloss',
    flavorNote: 'Kiln-fired blue-and-white cameo pendant strung on ivory silk.',
  },
  {
    catalogId: 'top_china_blouse',
    name: 'Willow China Blouse',
    category: 'top',
    silhouetteIndex: 5,
    silhouetteName: 'Porcelain Willow Blouse',
    rarity: 'rare',
    pattern: 'botanical',
    shader: 'gloss',
    flavorNote: 'Delicate china-blue floral puff sleeves with glossy ceramic buttons.',
  },
  {
    catalogId: 'bag_china_satchel',
    name: 'Blue Plate Satchel',
    category: 'bag',
    silhouetteIndex: 2,
    silhouetteName: 'Porcelain Plate Trunk',
    rarity: 'rare',
    pattern: 'swirl',
    shader: 'gloss',
    flavorNote: 'Framed like an antique blue-and-white willowware collector plate.',
  },
  {
    catalogId: 'hat_china_crown',
    name: 'Ming Porcelain Crown',
    category: 'hat',
    silhouetteIndex: 4,
    silhouetteName: 'Porcelain Filigree Crown',
    rarity: 'epic',
    pattern: 'botanical',
    shader: 'goldLeaf',
    flavorNote: 'Scalloped porcelain filigree coronet glazed in royal cobalt blue.',
  },
  {
    catalogId: 'fullBody_china_gown',
    name: 'Dynasty Porcelain Gown',
    category: 'fullBody',
    silhouetteIndex: 5,
    silhouetteName: 'Dynasty Porcelain Gown',
    rarity: 'mythic',
    pattern: 'botanical',
    shader: 'goldLeaf',
    flavorNote: 'Exclusive Mythic Grand Prize painted in timeless blue-and-white Ming motifs.',
  },
  {
    catalogId: 'aura_china_plates',
    name: 'Willow Plate Halo',
    category: 'aura',
    silhouetteIndex: 3,
    silhouetteName: 'Porcelain Plate Halo',
    rarity: 'mythic',
    pattern: 'swirl',
    shader: 'holographic',
    flavorNote: 'Orbiting hand-painted blue-and-white China medallions & cobalt petals.',
  },
];

for (const def of CHINA_SIGNATURE_DEFS) {
  const rawBase = CATEGORY_BASE_VALUES[def.category] + def.silhouetteIndex * 2 + 12;
  const baseValue = Math.round(rawBase * RARITY_META[def.rarity].baseMultiplier + 24);
  const rarityIndex =
    def.rarity === 'common'
      ? 62
      : def.rarity === 'uncommon'
        ? 82
        : def.rarity === 'rare'
          ? 91
          : def.rarity === 'epic'
            ? 97
            : 101;
  const item: CatalogItem = {
    catalogId: def.catalogId,
    name: def.name,
    category: def.category,
    silhouetteIndex: def.silhouetteIndex,
    silhouetteName: def.silhouetteName,
    prefixId: 'porcelain',
    prefixName: 'Porcelain',
    rarity: def.rarity,
    rarityIndex,
    weightLbs: 1.2,
    baseValue,
    palette: CHINA_PALETTE,
    pattern: def.pattern,
    sticker: 'none',
    shader: def.shader,
    collectionId: 'grandCouture',
    flavorNote: def.flavorNote,
    stats: computeBaseStats(def.category, def.rarity, def.silhouetteIndex),
    isSeriesGrandPrize: SERIES_GRAND_PRIZE_SET.has(def.catalogId) || undefined,
  };
  CATALOG_LIST.push(item);
  CATALOG_MAP[def.catalogId] = item;
}

// Additional Signature Exclusives for Sakura Tea House, Tiffany Stained Glass, Herbarium Lace & Astro Cosmic Chrome
const EXTRA_STYLE_PALETTES: Record<'sakura' | 'stainedGlass' | 'victorianLace' | 'astroHolo', ColorPalette> = {
  sakura: {
    id: 'sakuraBlossom',
    name: 'Sakura Blossom',
    primary: '#EC4899',
    secondary: '#FCE7F3',
    accent: '#9D174D',
    highlight: '#FFF5F8',
  },
  stainedGlass: {
    id: 'tiffanyMosaic',
    name: 'Tiffany Jewel Glass',
    primary: '#059669',
    secondary: '#FEF3C7',
    accent: '#1D4ED8',
    highlight: '#ECFDF5',
  },
  victorianLace: {
    id: 'herbariumLace',
    name: 'Pressed Herbarium',
    primary: '#4D7C0F',
    secondary: '#FAF3E8',
    accent: '#78350F',
    highlight: '#FFFDF7',
  },
  astroHolo: {
    id: 'astroChrome',
    name: 'Astro Nebula Chrome',
    primary: '#6366F1',
    secondary: '#E0E7FF',
    accent: '#06B6D4',
    highlight: '#F5F3FF',
  },
};

const EXTRA_STYLE_DEFS: {
  styleKey: 'sakura' | 'stainedGlass' | 'victorianLace' | 'astroHolo';
  prefixName: string;
  collectionId: CollectionId;
  catalogId: string;
  name: string;
  category: ItemCategory;
  silhouetteIndex: number;
  silhouetteName: string;
  rarity: Rarity;
  pattern: PatternType;
  shader: ShaderEffect;
  flavorNote: string;
}[] = [
  // Sakura Tea House (exclusive to Kawaii Harajuku)
  {
    styleKey: 'sakura',
    prefixName: 'Sakura',
    collectionId: 'kawaiiStreet',
    catalogId: 'hat_sakura_beret',
    name: 'Sakura Petal Beret',
    category: 'hat',
    silhouetteIndex: 5,
    silhouetteName: 'Sakura Blossom Beret',
    rarity: 'uncommon',
    pattern: 'botanical',
    shader: 'gloss',
    flavorNote: 'Blush-pink wool beret pinned with hand-felted cherry blossoms.',
  },
  {
    styleKey: 'sakura',
    prefixName: 'Sakura',
    collectionId: 'kawaiiStreet',
    catalogId: 'fullBody_sakura_dress',
    name: 'Tea House Kimono Dress',
    category: 'fullBody',
    silhouetteIndex: 4,
    silhouetteName: 'Sakura Kimono Dress',
    rarity: 'epic',
    pattern: 'botanical',
    shader: 'gloss',
    flavorNote: 'Layered blossom-silk wrap dress tied with a satin obi ribbon.',
  },
  {
    styleKey: 'sakura',
    prefixName: 'Sakura',
    collectionId: 'kawaiiStreet',
    catalogId: 'bag_sakura_tote',
    name: 'Matcha Mochi Crossbody',
    category: 'bag',
    silhouetteIndex: 1,
    silhouetteName: 'Sakura Mochi Bag',
    rarity: 'rare',
    pattern: 'dots',
    shader: 'gloss',
    flavorNote: 'Dainty pastel tea-house purse stitched with gold petal charms.',
  },
  {
    styleKey: 'sakura',
    prefixName: 'Sakura',
    collectionId: 'kawaiiStreet',
    catalogId: 'aura_sakura_swirl',
    name: 'Kyoto Blossom Breeze',
    category: 'aura',
    silhouetteIndex: 2,
    silhouetteName: 'Sakura Blossom Breeze',
    rarity: 'mythic',
    pattern: 'swirl',
    shader: 'holographic',
    flavorNote: 'Exclusive Mythic Grand Prize: swirling pink cherry blossoms in lantern glow.',
  },

  // Tiffany Stained Glass (exclusive to Grand Couture)
  {
    styleKey: 'stainedGlass',
    prefixName: 'Stained Glass',
    collectionId: 'grandCouture',
    catalogId: 'eyewear_glass_shades',
    name: 'Cathedral Prism Shades',
    category: 'eyewear',
    silhouetteIndex: 4,
    silhouetteName: 'Cathedral Mosaic Shades',
    rarity: 'rare',
    pattern: 'checker',
    shader: 'holographic',
    flavorNote: 'Emerald and amber beveled mosaic lenses framed in dark bronze.',
  },
  {
    styleKey: 'stainedGlass',
    prefixName: 'Stained Glass',
    collectionId: 'grandCouture',
    catalogId: 'fullBody_glass_gown',
    name: 'Tiffany Mosaic Gown',
    category: 'fullBody',
    silhouetteIndex: 5,
    silhouetteName: 'Stained Glass Gown',
    rarity: 'epic',
    pattern: 'checker',
    shader: 'goldLeaf',
    flavorNote: 'Luminous emerald, cobalt, and amber stained-glass couture panels.',
  },
  {
    styleKey: 'stainedGlass',
    prefixName: 'Stained Glass',
    collectionId: 'grandCouture',
    catalogId: 'bag_glass_lantern',
    name: 'Jewel Mosaic Trunk',
    category: 'bag',
    silhouetteIndex: 2,
    silhouetteName: 'Stained Glass Clutch',
    rarity: 'epic',
    pattern: 'checker',
    shader: 'goldLeaf',
    flavorNote: 'Hand-leaded jewel glass clutch shimmering like a sunlit rose window.',
  },

  // Woodland Herbarium & Fairycore Mushroom Wearables (exclusive to Fairycore Mushroom)
  {
    styleKey: 'victorianLace',
    prefixName: 'Herbarium',
    collectionId: 'fairycoreMushroom',
    catalogId: 'top_lace_blouse',
    name: 'Pressed Fern Lace Blouse',
    category: 'top',
    silhouetteIndex: 5,
    silhouetteName: 'Herbarium Fern Blouse',
    rarity: 'rare',
    pattern: 'botanical',
    shader: 'none',
    flavorNote: 'Ivory Victorian eyelet blouse embroidered with pressed sage ferns.',
  },
  {
    styleKey: 'victorianLace',
    prefixName: 'Herbarium',
    collectionId: 'fairycoreMushroom',
    catalogId: 'hat_lace_boater',
    name: 'Botanical Ribbon Boater',
    category: 'hat',
    silhouetteIndex: 5,
    silhouetteName: 'Herbarium Boater Hat',
    rarity: 'uncommon',
    pattern: 'botanical',
    shader: 'none',
    flavorNote: 'Dried chamomile and olive ribbon woven through cream linen lace.',
  },
  {
    styleKey: 'victorianLace',
    prefixName: 'Herbarium',
    collectionId: 'fairycoreMushroom',
    catalogId: 'fullBody_lace_pinafore',
    name: 'Conservatory Linen Dress',
    category: 'fullBody',
    silhouetteIndex: 0,
    silhouetteName: 'Herbarium Linen Gown',
    rarity: 'epic',
    pattern: 'botanical',
    shader: 'goldLeaf',
    flavorNote: 'Heirloom lace corset gown inspired by botanical field journals.',
  },
  {
    styleKey: 'victorianLace',
    prefixName: 'Woodland',
    collectionId: 'fairycoreMushroom',
    catalogId: 'hat_fc_toadstool_cap',
    name: 'Spotted Toadstool Cap',
    category: 'hat',
    silhouetteIndex: 1,
    silhouetteName: 'Toadstool Cap',
    rarity: 'common',
    pattern: 'dots',
    shader: 'none',
    flavorNote: 'Felted woodland mushroom beret dotted with cream moss spots.',
  },
  {
    styleKey: 'victorianLace',
    prefixName: 'Woodland',
    collectionId: 'fairycoreMushroom',
    catalogId: 'top_fc_moss_cardigan',
    name: 'Forest Moss Cardigan',
    category: 'top',
    silhouetteIndex: 2,
    silhouetteName: 'Woodland Moss Cardigan',
    rarity: 'common',
    pattern: 'botanical',
    shader: 'none',
    flavorNote: 'Chunky sage-green knit stitched with tiny embroidered clover leaves.',
  },
  {
    styleKey: 'victorianLace',
    prefixName: 'Woodland',
    collectionId: 'fairycoreMushroom',
    catalogId: 'bottom_fc_fern_skirt',
    name: 'Meadow Fern Midi Skirt',
    category: 'bottom',
    silhouetteIndex: 0,
    silhouetteName: 'Woodland Fern Skirt',
    rarity: 'common',
    pattern: 'botanical',
    shader: 'none',
    flavorNote: 'Flowy linen skirt dyed in wild fern green with pressed-petal hem.',
  },
  {
    styleKey: 'victorianLace',
    prefixName: 'Woodland',
    collectionId: 'fairycoreMushroom',
    catalogId: 'bottom_fc_acorn_trousers',
    name: 'Forager Corduroy Trousers',
    category: 'bottom',
    silhouetteIndex: 1,
    silhouetteName: 'Forager Corduroy Pants',
    rarity: 'uncommon',
    pattern: 'solid',
    shader: 'none',
    flavorNote: 'Warm chestnut corduroy field pants built for woodland walks.',
  },
  {
    styleKey: 'victorianLace',
    prefixName: 'Woodland',
    collectionId: 'fairycoreMushroom',
    catalogId: 'shoes_fc_moss_clogs',
    name: 'Dewdrop Woodland Clogs',
    category: 'shoes',
    silhouetteIndex: 5,
    silhouetteName: 'Woodland Moss Clogs',
    rarity: 'uncommon',
    pattern: 'botanical',
    shader: 'none',
    flavorNote: 'Carved birch-sole clogs trimmed with soft forest suede.',
  },
  {
    styleKey: 'victorianLace',
    prefixName: 'Woodland',
    collectionId: 'fairycoreMushroom',
    catalogId: 'bag_fc_wicker_basket',
    name: 'Forager Wicker Basket',
    category: 'bag',
    silhouetteIndex: 3,
    silhouetteName: 'Woodland Wicker Basket',
    rarity: 'rare',
    pattern: 'botanical',
    shader: 'none',
    flavorNote: 'Hand-woven willow basket tucked with wildflowers and chanterelles.',
  },
  {
    styleKey: 'victorianLace',
    prefixName: 'Woodland',
    collectionId: 'fairycoreMushroom',
    catalogId: 'jewelry_fc_amber_pendant',
    name: 'Chanterelle Amber Locket',
    category: 'jewelry',
    silhouetteIndex: 2,
    silhouetteName: 'Woodland Amber Locket',
    rarity: 'rare',
    pattern: 'botanical',
    shader: 'gloss',
    flavorNote: 'Warm honey-amber charm preserving a tiny silver fern frond.',
  },
  {
    styleKey: 'victorianLace',
    prefixName: 'Woodland',
    collectionId: 'fairycoreMushroom',
    catalogId: 'aura_fc_firefly_spores',
    name: 'Lantern Firefly Spores',
    category: 'aura',
    silhouetteIndex: 4,
    silhouetteName: 'Woodland Firefly Aura',
    rarity: 'epic',
    pattern: 'dots',
    shader: 'gloss',
    flavorNote: 'Soft golden forest fireflies and drifting moss sparkles.',
  },

  // Astro Cosmic Chrome (exclusive to Space Age Pop)
  {
    styleKey: 'astroHolo',
    prefixName: 'Astro',
    collectionId: 'spaceAge',
    catalogId: 'eyewear_astro_visor',
    name: 'Orbit Starlight Visor',
    category: 'eyewear',
    silhouetteIndex: 3,
    silhouetteName: 'Orbit Starlight Visor',
    rarity: 'rare',
    pattern: 'stars',
    shader: 'holographic',
    flavorNote: 'Reflective cosmic visor catching neon cyan and nebula violet.',
  },
  {
    styleKey: 'astroHolo',
    prefixName: 'Astro',
    collectionId: 'spaceAge',
    catalogId: 'shoes_astro_boots',
    name: 'Chrome Moon Platforms',
    category: 'shoes',
    silhouetteIndex: 0,
    silhouetteName: 'Chrome Moon Platforms',
    rarity: 'epic',
    pattern: 'stars',
    shader: 'holographic',
    flavorNote: 'Iridescent zero-gravity platforms stamped with twin comet buckles.',
  },
  {
    styleKey: 'astroHolo',
    prefixName: 'Astro',
    collectionId: 'spaceAge',
    catalogId: 'aura_astro_nebula',
    name: 'Cosmic Ring Constellation',
    category: 'aura',
    silhouetteIndex: 3,
    silhouetteName: 'Cosmic Ring Aura',
    rarity: 'mythic',
    pattern: 'stars',
    shader: 'holographic',
    flavorNote: 'Exclusive Mythic Grand Prize: spinning holo moons and stardust rings.',
  },
];

for (const def of EXTRA_STYLE_DEFS) {
  const rawBase = CATEGORY_BASE_VALUES[def.category] + def.silhouetteIndex * 2 + 10;
  const baseValue = Math.round(rawBase * RARITY_META[def.rarity].baseMultiplier + 20);
  const rarityIndex =
    def.rarity === 'common'
      ? 60
      : def.rarity === 'uncommon'
        ? 80
        : def.rarity === 'rare'
          ? 90
          : def.rarity === 'epic'
            ? 96
            : 101;
  const item: CatalogItem = {
    catalogId: def.catalogId,
    name: def.name,
    category: def.category,
    silhouetteIndex: def.silhouetteIndex,
    silhouetteName: def.silhouetteName,
    prefixId: def.styleKey,
    prefixName: def.prefixName,
    rarity: def.rarity,
    rarityIndex,
    weightLbs: 1.1,
    baseValue,
    palette: EXTRA_STYLE_PALETTES[def.styleKey],
    pattern: def.pattern,
    sticker: 'none',
    shader: def.shader,
    collectionId: def.collectionId,
    flavorNote: def.flavorNote,
    stats: computeBaseStats(def.category, def.rarity, def.silhouetteIndex),
    isSeriesGrandPrize: SERIES_GRAND_PRIZE_SET.has(def.catalogId) || undefined,
  };
  CATALOG_LIST.push(item);
  CATALOG_MAP[def.catalogId] = item;
}

export const ALL_CATALOG_ITEMS: CatalogItem[] = CATALOG_LIST;
export const TOTAL_CATALOG_COUNT = CATALOG_LIST.length;

export const CATALOG: CatalogItem[] = CATALOG_LIST;

export function getAllCatalogItems(): CatalogItem[] {
  return CATALOG_LIST;
}

export function getTotalCatalogCount(): number {
  return CATALOG_LIST.length;
}

export function registerLegacyCatalogItems(items: CatalogItem[]): void {
  for (const item of items) {
    if (!CATALOG_MAP[item.catalogId]) {
      CATALOG_MAP[item.catalogId] = item;
    }
  }
}

export function registerExternalCatalogItems(items: CatalogItem[]): number {
  let added = 0;
  const touchedCollections = new Set<CollectionId>();
  const newlyAddedNonVault: CatalogItem[] = [];

  for (const item of items) {
    const isGrandPrize =
      item.isSeriesGrandPrize || SERIES_GRAND_PRIZE_SET.has(item.catalogId);
    const enriched: CatalogItem = isGrandPrize
      ? {
          ...item,
          rarity: 'mythic',
          isSeriesGrandPrize: true,
        }
      : item;

    if (!CATALOG_MAP[enriched.catalogId]) {
      CATALOG_MAP[enriched.catalogId] = enriched;
    } else {
      continue;
    }

    CATALOG_LIST.push(enriched);
    touchedCollections.add(enriched.collectionId);
    added++;
    if (
      !enriched.vaultMonth &&
      !isGrandPrize &&
      !enriched.seriesId &&
      !enriched.catalogId.startsWith('atelier_') &&
      !enriched.catalogId.startsWith('custom_') &&
      !enriched.catalogId.startsWith('ugc_')
    ) {
      newlyAddedNonVault.push(enriched);
    }
  }

  if (newlyAddedNonVault.length > 0 && SERIES_CATALOG) {
    assignOrphanItemsToCollectionSeries(newlyAddedNonVault);
  }

  if (added > 0) {
    for (const col of COLLECTION_SETS) {
      if (touchedCollections.has(col.id) || col.targetCatalogIds.length === 0) {
        col.targetCatalogIds = pickSignatureIds(col.id, 12);
      }
    }
  }
  return added;
}

export function isCatalogItemLoaded(catalogId: string): boolean {
  return Boolean(CATALOG_MAP[catalogId]);
}

function inferCategoryFromCatalogId(catalogId: string): {
  category: ItemCategory;
  silhouetteName: string;
} {
  const id = catalogId.toLowerCase();
  if (id.startsWith('salon_wig_')) {
    return { category: 'hair', silhouetteName: 'Hairstyle' };
  }
  if (id.startsWith('salon_beauty_')) {
    return { category: 'beauty', silhouetteName: 'Beauty' };
  }
  if (id.startsWith('shoes-') || id.startsWith('shoes_')) {
    return { category: 'shoes', silhouetteName: 'Footwear' };
  }
  if (id.startsWith('bottom-') || id.startsWith('bottom_')) {
    return { category: 'bottom', silhouetteName: 'Bottom' };
  }
  if (id.startsWith('full_body-') || id.startsWith('fullbody_')) {
    return { category: 'fullBody', silhouetteName: 'Full-Body Outfit' };
  }
  if (id.startsWith('top-') || id.startsWith('top_')) {
    return { category: 'top', silhouetteName: 'Top' };
  }
  if (id.startsWith('bag-') || id.startsWith('bag_')) {
    return { category: 'bag', silhouetteName: 'Bag' };
  }
  if (
    id.startsWith('jewelry-') ||
    id.startsWith('jewelry_') ||
    id.startsWith('piercing-') ||
    id.startsWith('tattoo-')
  ) {
    return { category: 'jewelry', silhouetteName: 'Jewelry' };
  }
  if (id.startsWith('trinket_')) {
    return { category: 'trinket', silhouetteName: 'Curio Trinket' };
  }
  if (id.startsWith('pet_') || id.startsWith('handheld-') || id.startsWith('plushie-') || id.startsWith('plushie_')) {
    return { category: 'plushie', silhouetteName: id.startsWith('pet_') ? 'Cute Pet' : 'Handheld & Plush' };
  }
  if (
    id.startsWith('aura-') ||
    id.startsWith('aura_') ||
    id.startsWith('emote_action-') ||
    id.startsWith('furniture_floor-') ||
    id.startsWith('furniture_wall-')
  ) {
    return { category: 'aura', silhouetteName: 'Aura' };
  }
  if (
    id.startsWith('eyewear-') ||
    id.startsWith('eyewear_') ||
    id.startsWith('eyes-') ||
    id.startsWith('eyebrows-') ||
    id.startsWith('nose-') ||
    id.startsWith('mouth-') ||
    id.startsWith('blush-')
  ) {
    return { category: 'eyewear', silhouetteName: 'Eyewear' };
  }
  if (id.startsWith('hair_front-')) {
    return { category: 'hat', silhouetteName: 'Front Hair' };
  }
  if (id.startsWith('hair_back-')) {
    return { category: 'hat', silhouetteName: 'Back Hair' };
  }
  return { category: 'hat', silhouetteName: 'Headwear' };
}

export function getCatalogItem(catalogId: string): CatalogItem {
  if (CATALOG_MAP[catalogId]) return CATALOG_MAP[catalogId];
  // Safe graceful fallback while an async external pack is still resolving on initial mount:
  // ALWAYS infer the true category & silhouette from the catalogId prefix so shoes/tops/auras NEVER become hats!
  const inferred = inferCategoryFromCatalogId(catalogId);
  const categorySample =
    CATALOG_LIST.find((c) => c.category === inferred.category) ?? CATALOG_LIST[0];

  if (catalogId.includes('fairycore_mushroom')) {
    const sourceCat = catalogId.split('-')[0] || inferred.category;
    return {
      ...categorySample,
      catalogId,
      category: inferred.category,
      silhouetteName: inferred.silhouetteName,
      sourceCategory: sourceCat,
      name: catalogId
        .split('-')
        .slice(1)
        .join(' ')
        .replace(/^fairycore_mushroom_/, '')
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase()),
      collectionId: 'fairycoreMushroom',
    };
  }
  return categorySample;
}

function pickSignatureIds(collectionId: CollectionId, count = 12): string[] {
  const candidates = CATALOG_LIST.filter(
    (item) => item.collectionId === collectionId && !item.vaultMonth && !item.isSeriesGrandPrize
  );
  const picked: string[] = [];
  const used = new Set<string>();

  // Guarantee up to 2 hairstyles, 1 beauty item, 1 cute pet, and 1 collectible trinket in each collection showcase
  const hairCandidates = candidates.filter((c) => c.category === 'hair');
  for (const h of hairCandidates.slice(0, 2)) {
    picked.push(h.catalogId);
    used.add(h.catalogId);
  }
  const beautyCandidate = candidates.find((c) => c.category === 'beauty' && !used.has(c.catalogId));
  if (beautyCandidate) {
    picked.push(beautyCandidate.catalogId);
    used.add(beautyCandidate.catalogId);
  }
  const petCandidate = candidates.find((c) => c.catalogId.startsWith('pet_') && !used.has(c.catalogId));
  if (petCandidate) {
    picked.push(petCandidate.catalogId);
    used.add(petCandidate.catalogId);
  }
  const trinketCandidate = candidates.find((c) => c.category === 'trinket' && !used.has(c.catalogId));
  if (trinketCandidate) {
    picked.push(trinketCandidate.catalogId);
    used.add(trinketCandidate.catalogId);
  }

  const desired: Rarity[] = [
    'common',
    'common',
    'uncommon',
    'uncommon',
    'uncommon',
    'rare',
    'rare',
    'epic',
    'epic',
    'mythic',
    'mythic',
  ];

  for (const r of desired) {
    if (picked.length >= count) break;
    const match = candidates.find((c) => c.rarity === r && !used.has(c.catalogId));
    if (match) {
      picked.push(match.catalogId);
      used.add(match.catalogId);
    }
  }
  for (const c of candidates) {
    if (picked.length >= count) break;
    if (!used.has(c.catalogId)) {
      picked.push(c.catalogId);
      used.add(c.catalogId);
    }
  }
  return picked;
}

export const COLLECTION_SETS: CollectionSet[] = [
  {
    id: 'everydayBasics',
    name: 'Everyday Basics',
    description: '16 starter solid essentials — tees, denim, knits & flats.',
    bonusMultiplier: 0.1,
    trophyName: 'Minimalist Hanger',
    accentColor: '#8B7E74',
    targetCatalogIds: [],
  },
  {
    id: 'loungeIntimates',
    name: 'Underwear & Lounge',
    description: '20 cozy sleepwear, lounge sets, satin slips & plush slippers.',
    bonusMultiplier: 0.15,
    trophyName: 'Silk Ribbon Bow',
    accentColor: '#D67B9C',
    targetCatalogIds: [],
  },
  {
    id: 'fairycoreMushroom',
    name: 'Fairycore Mushroom',
    description: 'Woodland lace, toadstool hats, mossy knits & forest companions.',
    bonusMultiplier: 0.25,
    trophyName: 'Toadstool Crown',
    accentColor: '#588157',
    targetCatalogIds: [],
  },
  {
    id: 'cozyCafe',
    name: 'Cozy Café',
    description: 'Oversized sweaters, chunky loafers, and Sunday thrift layers.',
    bonusMultiplier: 0.15,
    trophyName: 'Golden Hanger',
    accentColor: '#E07A5F',
    targetCatalogIds: pickSignatureIds('cozyCafe', 12),
  },
  {
    id: 'nostalgia90s',
    name: '90s Streetwear',
    description: 'Cargo pants, varsity jackets, denim overalls, and retro sneakers.',
    bonusMultiplier: 0.15,
    trophyName: 'Platinum Sneaker',
    accentColor: '#2EC4B6',
    targetCatalogIds: pickSignatureIds('nostalgia90s', 12),
  },
  {
    id: 'kawaiiStreet',
    name: 'Kawaii Harajuku',
    description: 'Frog bucket hats, bear backpacks, heart bags, and pastel bows.',
    bonusMultiplier: 0.15,
    trophyName: 'Ribbon Crown',
    accentColor: '#D95D79',
    targetCatalogIds: pickSignatureIds('kawaiiStreet', 12),
  },
  {
    id: 'spaceAge',
    name: 'Space Age Pop',
    description: 'Cyber visors, atomic shades, star specs, and chrome accents.',
    bonusMultiplier: 0.2,
    trophyName: 'Orbit Visor',
    accentColor: '#3A86FF',
    targetCatalogIds: pickSignatureIds('spaceAge', 12),
  },
  {
    id: 'witchyThrift',
    name: 'Witchy Twilight',
    description: 'Fairy wings, sparkle halos, velvet trenches, and moon satchels.',
    bonusMultiplier: 0.2,
    trophyName: 'Moonstone Brooch',
    accentColor: '#8E6CEF',
    targetCatalogIds: pickSignatureIds('witchyThrift', 12),
  },
  {
    id: 'grandCouture',
    name: 'Grand Couture',
    description: '24k gilded crowns, celestial wings, and museum runway icons.',
    bonusMultiplier: 0.3,
    trophyName: 'Royal Runway Tiara',
    accentColor: '#D97706',
    targetCatalogIds: pickSignatureIds('grandCouture', 12),
  },
  {
    id: 'thriftVault',
    name: 'Thrift Vault',
    description: '24 exclusive wax-sealed vintage finds hunted only in Thrift Bins, Claw & Raffle.',
    bonusMultiplier: 0.35,
    trophyName: 'Clara Heirloom Key',
    accentColor: '#9F2B40',
    targetCatalogIds: [],
  },
];

export const BLIND_BOX_TIERS: BlindBoxTier[] = [
  {
    id: 'cardboard',
    name: 'Thrift Clothes Box',
    subtitle: 'Everyday fits & cozy finds',
    cost: 45,
    accentColor: '#C98B4B',
    boxColor: '#E5B982',
    lidColor: '#D49E62',
    rates: { common: 0.52, uncommon: 0.3, rare: 0.13, epic: 0.04, mythic: 0.01 },
  },
  {
    id: 'sakura',
    name: 'Sakura Tea House Box',
    subtitle: 'Cherry blossom lacquer & pastel ribbons',
    cost: 95,
    accentColor: '#DB2777',
    boxColor: '#FCE7F3',
    lidColor: '#F472B6',
    rates: { common: 0.34, uncommon: 0.36, rare: 0.21, epic: 0.07, mythic: 0.02 },
  },
  {
    id: 'porcelain',
    name: 'Blue & White China Crate',
    subtitle: 'Ming cobalt plate glaze & botanical couture',
    cost: 220,
    accentColor: '#1E40AF',
    boxColor: '#F8FAFC',
    lidColor: '#1D4ED8',
    rates: { common: 0.1, uncommon: 0.28, rare: 0.35, epic: 0.2, mythic: 0.07 },
  },
  {
    id: 'estate',
    name: 'Vintage Wardrobe Trunk',
    subtitle: 'Boutique pieces & boosted rares',
    cost: 140,
    accentColor: '#3E6B5C',
    boxColor: '#5B8E7D',
    lidColor: '#3F6F5F',
    rates: { common: 0.18, uncommon: 0.34, rare: 0.3, epic: 0.14, mythic: 0.04 },
  },
  {
    id: 'victorianLace',
    name: 'Herbarium Lace Trunk',
    subtitle: 'Pressed ferns, ivory linen & cottage finery',
    cost: 165,
    accentColor: '#4D7C0F',
    boxColor: '#FAF3E8',
    lidColor: '#65A30D',
    rates: { common: 0.14, uncommon: 0.32, rare: 0.33, epic: 0.16, mythic: 0.05 },
  },
  {
    id: 'stainedGlass',
    name: 'Tiffany Stained Glass Box',
    subtitle: 'Emerald, amber & sapphire mosaic jewels',
    cost: 190,
    accentColor: '#059669',
    boxColor: '#ECFDF5',
    lidColor: '#047857',
    rates: { common: 0.12, uncommon: 0.28, rare: 0.35, epic: 0.19, mythic: 0.06 },
  },
  {
    id: 'astroHolo',
    name: 'Astro Cosmic Chrome Box',
    subtitle: 'Holographic visors, moon boots & nebula rings',
    cost: 280,
    accentColor: '#4F46E5',
    boxColor: '#EEF2FF',
    lidColor: '#3730A3',
    rates: { common: 0.04, uncommon: 0.2, rare: 0.36, epic: 0.29, mythic: 0.11 },
  },
  {
    id: 'velvet',
    name: 'Velvet Couture Case',
    subtitle: 'Runway Epic & Mythic odds',
    cost: 360,
    accentColor: '#7C3AED',
    boxColor: '#6D28D9',
    lidColor: '#4C1D95',
    rates: { common: 0.0, uncommon: 0.16, rare: 0.36, epic: 0.32, mythic: 0.16 },
  },
];

export const CARD_VARIANT_META: Record<
  'standard' | 'reverseFoil' | 'holo' | 'goldPlated',
  { label: string; valueMult: number; color: string }
> = {
  standard: { label: 'Standard', valueMult: 1, color: '#5C544D' },
  reverseFoil: { label: 'Shimmer Trim', valueMult: 1.35, color: '#2563EB' },
  holo: { label: 'Holo Prism', valueMult: 1.75, color: '#9333EA' },
  goldPlated: { label: 'Gold Couture', valueMult: 2.35, color: '#B45309' },
};

export function getSlabGradeMeta(grade: number): {
  label: string;
  shortLabel: string;
  headerBg: string;
  valueMult: number;
} {
  if (grade >= 10) {
    return { label: 'GEM MT 10', shortLabel: 'GEM 10', headerBg: '#D97706', valueMult: 2.0 };
  }
  if (grade >= 9.5) {
    return { label: 'MINT+ 9.5', shortLabel: 'MT 9.5', headerBg: '#7E22CE', valueMult: 1.6 };
  }
  if (grade >= 9) {
    return { label: 'MINT 9', shortLabel: 'MT 9', headerBg: '#15803D', valueMult: 1.35 };
  }
  if (grade >= 8) {
    return { label: 'NM-MT 8', shortLabel: 'NM 8', headerBg: '#1D4ED8', valueMult: 1.18 };
  }
  return { label: 'EX-NM 7', shortLabel: 'EX 7', headerBg: '#52525B', valueMult: 1.08 };
}

export interface MasterworkRecipe {
  id: string;
  name: string;
  powerLabel: string;
  slotA: ItemCategory;
  slotB: ItemCategory;
  rewardCatalogId: string;
  accentColor: string;
}

export const MASTERWORK_RECIPES: MasterworkRecipe[] = [
  {
    id: 'starlight_wings',
    name: 'Celestial Fairy Wings',
    powerLabel: '+10% Mythic & Epic Luck',
    slotA: 'aura',
    slotB: 'jewelry',
    rewardCatalogId: 'aura_1_celestial',
    accentColor: '#8E6CEF',
  },
  {
    id: 'golden_visor',
    name: 'Gilded Star Specs',
    powerLabel: '+1 Auction Peek Silhouette',
    slotA: 'eyewear',
    slotB: 'hat',
    rewardCatalogId: 'eyewear_1_gilded',
    accentColor: '#2EC4B6',
  },
  {
    id: 'royal_trench',
    name: 'Couture Velvet Trench',
    powerLabel: '+15% Sell & VIP Value',
    slotA: 'top',
    slotB: 'bottom',
    rewardCatalogId: 'top_4_gilded',
    accentColor: '#E07A5F',
  },
  {
    id: 'star_itabag',
    name: 'Celestial Star Ita-Bag',
    powerLabel: '-12% Blind Box Cost',
    slotA: 'bag',
    slotB: 'shoes',
    rewardCatalogId: 'bag_4_celestial',
    accentColor: '#D97706',
  },
];

export interface GearDef {
  id: 'flashlight' | 'magnet' | 'cloth' | 'pin';
  name: string;
  effectShort: string;
  costs: [number, number, number, number];
  accentColor: string;
}

export const GEAR_DEFINITIONS: GearDef[] = [
  {
    id: 'flashlight',
    name: 'Auction Flashlight',
    effectShort: '+1 Locker Silhouette Peek per lvl',
    costs: [120, 260, 480, 820],
    accentColor: '#2563EB',
  },
  {
    id: 'magnet',
    name: 'Couture Magnet',
    effectShort: 'Boosts Epic & Mythic drop odds',
    costs: [140, 300, 560, 960],
    accentColor: '#9333EA',
  },
  {
    id: 'cloth',
    name: 'Steam & Polish Kit',
    effectShort: 'Higher GEM 10 & polish value',
    costs: [110, 240, 440, 760],
    accentColor: '#15803D',
  },
  {
    id: 'pin',
    name: 'VIP Stylist Pin',
    effectShort: 'Wider Haggle Sweet Spot & Bullseye',
    costs: [130, 270, 500, 850],
    accentColor: '#D97706',
  },
];

export function getEffectiveItemStats(item: CatalogItem, owned?: OwnedItem): ItemStats {
  let stylePower = item.stats.stylePower;
  let luckBonus = item.stats.luckBonus;
  let charmBonus = item.stats.charmBonus;
  let coinBonus = item.stats.coinBonus;
  let peekBonus = item.stats.peekBonus;

  if (owned?.secondaryTraits) {
    for (const t of owned.secondaryTraits) {
      stylePower += t.statBonus.stylePower;
      luckBonus += t.statBonus.luckBonus;
      charmBonus += t.statBonus.charmBonus;
      coinBonus += t.statBonus.coinBonus;
    }
  }
  return { stylePower, luckBonus, charmBonus, coinBonus, peekBonus };
}

// Compute total live Skyrim-style RPG fashion stats from everything your Avatar is wearing!
export function computeAvatarOutfitStats(
  equipped: EquippedSlots,
  inventory: OwnedItem[]
): ItemStats {
  const byId: Record<string, OwnedItem> = {};
  for (const it of inventory) byId[it.instanceId] = it;

  let stylePower = 0;
  let luckBonus = 0;
  let charmBonus = 0;
  let coinBonus = 0;
  let peekBonus = 0;

  for (const cat of CATEGORIES) {
    const instIds = getEquippedIdsForSlot(equipped, cat);
    for (const instId of instIds) {
      const owned = byId[instId];
      if (!owned) continue;
      const item = getCatalogItem(owned.catalogId);
      const variantBoost = CARD_VARIANT_META[owned.cardVariant ?? 'standard'].valueMult;
      const slabBoost = owned.slabGrade ? getSlabGradeMeta(owned.slabGrade).valueMult : 1;
      const polishBoost = owned.polished ? 1.15 : 1;
      const mult = Math.min(3.5, 1 + (variantBoost - 1) * 0.5 + (slabBoost - 1) * 0.5 + (polishBoost - 1));

      const eff = getEffectiveItemStats(item, owned);

      stylePower += Math.round(eff.stylePower * mult);
      luckBonus += eff.luckBonus * mult;
      charmBonus += Math.round(eff.charmBonus * mult);
      coinBonus += Math.round(eff.coinBonus * mult);
      peekBonus += eff.peekBonus;
    }
  }

  return {
    stylePower,
    luckBonus: Number(Math.min(35, luckBonus).toFixed(1)),
    charmBonus: Math.min(28, charmBonus),
    coinBonus: Math.min(80, coinBonus),
    peekBonus: Math.min(3, peekBonus),
  };
}

export function applyLuckToRates(
  baseRates: Record<Rarity, number>,
  magnetLevel: number,
  hasStarlightRelic: boolean,
  outfitLuckPct = 0
): Record<Rarity, number> {
  const luckBoost = magnetLevel * 0.035 + (hasStarlightRelic ? 0.05 : 0) + outfitLuckPct / 220;
  if (luckBoost <= 0) return baseRates;

  const next = { ...baseRates };
  const takeCommon = Math.min(next.common * 0.72, luckBoost * 1.4);
  next.common = Math.max(0, next.common - takeCommon);
  const takeUncommon = Math.min(
    next.uncommon * 0.45,
    Math.max(0, luckBoost * 0.7 - takeCommon * 0.3)
  );
  next.uncommon = Math.max(0, next.uncommon - takeUncommon);

  const gained = takeCommon + takeUncommon;
  next.rare += gained * 0.42;
  next.epic += gained * 0.36;
  next.mythic += gained * 0.22;
  return next;
}

export function rollSlabGrade(polished?: boolean, clothLevel = 0): number {
  const r = Math.random();
  const gemChance = (polished ? 0.32 : 0.14) + clothLevel * 0.08;
  const mintPlusChance = gemChance + 0.28;
  const mintChance = mintPlusChance + 0.26;
  if (r < gemChance) return 10;
  if (r < mintPlusChance) return 9.5;
  if (r < mintChance) return 9;
  return 8;
}

export function rollRarity(rates: Record<Rarity, number>): Rarity {
  const r = Math.random();
  let acc = 0;
  for (const tier of RARITY_ORDER) {
    acc += rates[tier] ?? 0;
    if (r <= acc) return tier;
  }
  return 'common';
}

export function rollCatalogItemByRarity(
  rarity: Rarity,
  preferredCategories?: ItemCategory[],
  preferredBoxId?: BlindBoxTier['id']
): CatalogItem {
  let pool = CATALOG_LIST.filter((i) => i.rarity === rarity && !i.vaultMonth);
  if (pool.length === 0) {
    pool = CATALOG_LIST.filter((i) => !i.vaultMonth);
  }
  if (preferredCategories && preferredCategories.length > 0) {
    const filtered = pool.filter((i) => preferredCategories.includes(i.category));
    if (filtered.length > 0) pool = filtered;
  }
  if (preferredBoxId === 'porcelain') {
    const porcelainExact = pool.filter((i) => i.prefixId === 'porcelain');
    if (porcelainExact.length > 0 && Math.random() < 0.65) {
      return porcelainExact[Math.floor(Math.random() * porcelainExact.length)];
    }
    const cobaltMatched = pool.filter(
      (i) =>
        i.palette.id === 'chinaBlueWhite' ||
        i.palette.id === 'cobalt' ||
        i.palette.id === 'midnight' ||
        i.pattern === 'botanical'
    );
    if (cobaltMatched.length > 0 && Math.random() < 0.8) {
      return cobaltMatched[Math.floor(Math.random() * cobaltMatched.length)];
    }
  } else if (preferredBoxId === 'sakura') {
    const sakuraExact = pool.filter((i) => i.prefixId === 'sakura');
    if (sakuraExact.length > 0 && Math.random() < 0.65) {
      return sakuraExact[Math.floor(Math.random() * sakuraExact.length)];
    }
    const pastelMatched = pool.filter(
      (i) =>
        i.palette.id === 'sakuraBlossom' ||
        i.palette.id === 'berry' ||
        i.palette.id === 'peach' ||
        i.collectionId === 'kawaiiStreet'
    );
    if (pastelMatched.length > 0 && Math.random() < 0.75) {
      return pastelMatched[Math.floor(Math.random() * pastelMatched.length)];
    }
  } else if (preferredBoxId === 'stainedGlass') {
    const glassExact = pool.filter((i) => i.prefixId === 'stainedGlass');
    if (glassExact.length > 0 && Math.random() < 0.65) {
      return glassExact[Math.floor(Math.random() * glassExact.length)];
    }
    const jewelMatched = pool.filter(
      (i) =>
        i.palette.id === 'tiffanyMosaic' ||
        i.palette.id === 'sage' ||
        i.palette.id === 'cobalt' ||
        i.palette.id === 'gold' ||
        i.pattern === 'checker'
    );
    if (jewelMatched.length > 0 && Math.random() < 0.75) {
      return jewelMatched[Math.floor(Math.random() * jewelMatched.length)];
    }
  } else if (preferredBoxId === 'victorianLace') {
    const laceExact = pool.filter((i) => i.prefixId === 'victorianLace');
    if (laceExact.length > 0 && Math.random() < 0.65) {
      return laceExact[Math.floor(Math.random() * laceExact.length)];
    }
    const botMatched = pool.filter(
      (i) =>
        i.palette.id === 'herbariumLace' ||
        i.palette.id === 'sage' ||
        i.palette.id === 'espresso' ||
        i.pattern === 'botanical'
    );
    if (botMatched.length > 0 && Math.random() < 0.75) {
      return botMatched[Math.floor(Math.random() * botMatched.length)];
    }
  } else if (preferredBoxId === 'astroHolo') {
    const astroExact = pool.filter((i) => i.prefixId === 'astroHolo');
    if (astroExact.length > 0 && Math.random() < 0.65) {
      return astroExact[Math.floor(Math.random() * astroExact.length)];
    }
    const spaceMatched = pool.filter(
      (i) =>
        i.palette.id === 'astroChrome' ||
        i.collectionId === 'spaceAge' ||
        i.pattern === 'stars' ||
        i.shader === 'holographic'
    );
    if (spaceMatched.length > 0 && Math.random() < 0.78) {
      return spaceMatched[Math.floor(Math.random() * spaceMatched.length)];
    }
  }
  // Give salon items (~18%), cute animal pets (~14%), and cabinet trinkets (~14%) lively slices on unrestricted boxes
  if (!preferredCategories || preferredCategories.length === 0) {
    const sliceRoll = Math.random();
    if (sliceRoll < 0.18) {
      const salonPool = pool.filter((i) => i.category === 'hair' || i.category === 'beauty');
      if (salonPool.length > 0) {
        const hairSub = salonPool.filter((i) => i.category === 'hair');
        if (hairSub.length > 0 && Math.random() < 0.45) {
          return hairSub[Math.floor(Math.random() * hairSub.length)];
        }
        return salonPool[Math.floor(Math.random() * salonPool.length)];
      }
    } else if (sliceRoll < 0.32) {
      const petPool = pool.filter((i) => i.catalogId.startsWith('pet_') || i.category === 'plushie');
      if (petPool.length > 0) {
        const truePets = petPool.filter((i) => i.catalogId.startsWith('pet_'));
        const pickFrom = truePets.length > 0 ? truePets : petPool;
        return pickFrom[Math.floor(Math.random() * pickFrom.length)];
      }
    } else if (sliceRoll < 0.46) {
      const trinketPool = pool.filter((i) => i.category === 'trinket');
      if (trinketPool.length > 0) {
        return trinketPool[Math.floor(Math.random() * trinketPool.length)];
      }
    }
  }

  return pool[Math.floor(Math.random() * pool.length)];
}

export function rollFromRates(
  rates: Record<Rarity, number>,
  preferredCategories?: ItemCategory[],
  preferredBoxId?: BlindBoxTier['id']
): CatalogItem {
  const rarity = rollRarity(rates);
  return rollCatalogItemByRarity(rarity, preferredCategories, preferredBoxId);
}

export const COLLECTION_GRAB_COST: Record<CollectionId, number> = {
  everydayBasics: 20,
  loungeIntimates: 35,
  fairycoreMushroom: 35,
  cozyCafe: 55,
  nostalgia90s: 55,
  kawaiiStreet: 55,
  spaceAge: 65,
  witchyThrift: 85,
  grandCouture: 260,
  thriftVault: 180,
};

/**
 * Pulls a mystery item specifically from a themed Collection's item pool,
 * normalizing grab-bag rarity odds across the rarities present in that collection
 * so common pieces accumulate naturally (x5, x15, x20) while rares & mythics stay exciting chases.
 */
export function rollFromCollection(
  collectionId: CollectionId,
  rates: Record<Rarity, number>
): CatalogItem {
  const colPool = CATALOG_LIST.filter((i) => i.collectionId === collectionId && !i.vaultMonth);
  if (colPool.length === 0) return rollFromRates(rates);

  const byRarity: Partial<Record<Rarity, CatalogItem[]>> = {};
  for (const item of colPool) {
    if (!byRarity[item.rarity]) byRarity[item.rarity] = [];
    byRarity[item.rarity]!.push(item);
  }

  const presentRarities = RARITY_ORDER.filter((r) => (byRarity[r]?.length ?? 0) > 0);
  const totalWeight = presentRarities.reduce((sum, r) => sum + Math.max(0.01, rates[r] ?? 0.05), 0);
  let roll = Math.random() * totalWeight;
  let chosenRarity = presentRarities[0];

  for (const r of presentRarities) {
    roll -= Math.max(0.01, rates[r] ?? 0.05);
    if (roll <= 0) {
      chosenRarity = r;
      break;
    }
  }

  const bucket = byRarity[chosenRarity] ?? colPool;
  // Ensure salon items, cute animal pets, and cabinet trinkets surface cleanly even in huge collections
  const colSliceRoll = Math.random();
  if (colSliceRoll < 0.18) {
    const salonInBucket = bucket.filter((i) => i.category === 'hair' || i.category === 'beauty');
    if (salonInBucket.length > 0) {
      const hairInBucket = salonInBucket.filter((i) => i.category === 'hair');
      if (hairInBucket.length > 0 && Math.random() < 0.45) {
        return hairInBucket[Math.floor(Math.random() * hairInBucket.length)];
      }
      return salonInBucket[Math.floor(Math.random() * salonInBucket.length)];
    }
  } else if (colSliceRoll < 0.32) {
    const petsInBucket = bucket.filter((i) => i.catalogId.startsWith('pet_'));
    if (petsInBucket.length > 0) {
      return petsInBucket[Math.floor(Math.random() * petsInBucket.length)];
    }
  } else if (colSliceRoll < 0.45) {
    const trinketsInBucket = bucket.filter((i) => i.category === 'trinket');
    if (trinketsInBucket.length > 0) {
      return trinketsInBucket[Math.floor(Math.random() * trinketsInBucket.length)];
    }
  }
  return bucket[Math.floor(Math.random() * bucket.length)];
}

export function createOwnedItem(
  catalogId: string,
  source: string,
  provenance?: OwnedItem['provenance']
): OwnedItem {
  const cat = getCatalogItem(catalogId);
  const maxSerial =
    cat.rarity === 'mythic'
      ? 100
      : cat.rarity === 'epic'
        ? 250
        : cat.rarity === 'rare'
          ? 500
          : 999;
  const serialNumber = 1 + Math.floor(Math.random() * maxSerial);
  const isFirstEdition = serialNumber <= 15;

  const vRoll = Math.random();
  let cardVariant: 'standard' | 'reverseFoil' | 'holo' | 'goldPlated' = 'standard';
  if (cat.shader === 'goldLeaf' || vRoll < 0.04) {
    cardVariant = 'goldPlated';
  } else if (cat.shader === 'holographic' || vRoll < 0.13) {
    cardVariant = 'holo';
  } else if (vRoll < 0.28) {
    cardVariant = 'reverseFoil';
  }

  const secondaryTraits = rollSecondaryTraits(cat.rarity);

  return {
    instanceId: `itm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    catalogId,
    acquiredAt: Date.now(),
    source,
    serialNumber,
    cardVariant,
    isFirstEdition,
    locked: cat.rarity === 'mythic' || cardVariant === 'goldPlated' || isFirstEdition || Boolean(cat.vaultMonth),
    polished: false,
    secondaryTraits,
    provenance,
  };
}

export interface OutfitSynergy {
  active: boolean;
  collectionName: string | null;
  accentColor: string;
  matchCount: number;
  multiplier: number; // 1.0, 1.25, 1.5, or 2.0
}

export function computeOutfitSynergy(
  equipped: EquippedSlots,
  inventory: OwnedItem[]
): OutfitSynergy {
  const byId: Record<string, OwnedItem> = {};
  for (const it of inventory) byId[it.instanceId] = it;

  const counts: Record<string, number> = {};
  for (const cat of CATEGORIES) {
    for (const instId of getEquippedIdsForSlot(equipped, cat)) {
      if (!byId[instId]) continue;
      const colId = getCatalogItem(byId[instId].catalogId).collectionId;
      counts[colId] = (counts[colId] ?? 0) + 1;
    }
  }

  let bestId: string | null = null;
  let bestCount = 0;
  for (const [colId, cnt] of Object.entries(counts)) {
    if (cnt > bestCount) {
      bestCount = cnt;
      bestId = colId;
    }
  }

  if (!bestId || bestCount < 2) {
    return {
      active: false,
      collectionName: null,
      accentColor: '#5E8B82',
      matchCount: bestCount,
      multiplier: 1,
    };
  }

  const col = COLLECTION_SETS.find((c) => c.id === bestId);
  const multiplier = bestCount >= 4 ? 2.0 : bestCount === 3 ? 1.5 : 1.25;
  return {
    active: true,
    collectionName: col?.name ?? 'Retro',
    accentColor: col?.accentColor ?? '#5E8B82',
    matchCount: bestCount,
    multiplier,
  };
}

export function getCoinMultiplier(
  discoveredIds: string[],
  craftedRecipes: string[] = [],
  outfitCoinBonusPct = 0,
  synergyMultiplier = 1
): number {
  const discoveredSet = new Set(discoveredIds);
  let bonus = outfitCoinBonusPct / 100;
  for (const col of COLLECTION_SETS) {
    const completed =
      col.targetCatalogIds.length > 0 &&
      col.targetCatalogIds.every((id) => discoveredSet.has(id));
    if (completed) {
      bonus += col.bonusMultiplier;
    }
  }
  if (craftedRecipes.includes('royal_trench')) {
    bonus += 0.15;
  }
  return Number(((1 + bonus) * synergyMultiplier).toFixed(2));
}

export function getItemSellValue(item: OwnedItem, coinMultiplier = 1, clothLevel = 0): number {
  const catalog = getCatalogItem(item.catalogId);
  const appraisalMult = item.appraisal?.multiplier ?? 1;
  const polishMult = item.polished ? 1.15 + clothLevel * 0.04 : 1;
  const variantMult = CARD_VARIANT_META[item.cardVariant ?? 'standard'].valueMult;
  const firstEdMult = item.isFirstEdition ? 1.35 : 1;
  const slabMult = item.slabGrade ? getSlabGradeMeta(item.slabGrade).valueMult : 1;

  let traitValueBonus = 0;
  if (item.secondaryTraits) {
    for (const t of item.secondaryTraits) {
      traitValueBonus += t.statBonus.coinBonus * 1.8;
    }
  }

  return Math.max(
    4,
    Math.round(
      (catalog.baseValue + traitValueBonus) *
        0.62 *
        appraisalMult *
        polishMult *
        variantMult *
        firstEdMult *
        slabMult *
        coinMultiplier
    )
  );
}

export function generateShelfOffers(count = 4): {
  offerId: string;
  catalogId: string;
  price: number;
  sold: boolean;
}[] {
  const shelfRates: Record<Rarity, number> = {
    common: 0.28,
    uncommon: 0.34,
    rare: 0.24,
    epic: 0.11,
    mythic: 0.03,
  };
  const used = new Set<string>();
  const offers = [];
  for (let i = 0; i < count; i++) {
    let picked = rollFromRates(shelfRates);
    let safety = 0;
    while (used.has(picked.catalogId) && safety < 15) {
      picked = rollFromRates(shelfRates);
      safety++;
    }
    used.add(picked.catalogId);
    const markup = 1.15 + Math.random() * 0.2;
    offers.push({
      offerId: `shelf_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      catalogId: picked.catalogId,
      price: Math.max(20, Math.round(picked.baseValue * markup)),
      sold: false,
    });
  }
  return offers;
}

import rawSeriesCatalog from '../data/curio_crate_highrise_catalog_v9_14hobby_series.json';
import { createSeriesCatalogIndex, SeriesCatalogPayload, SeriesDefinition } from './seriesCatalog';

export const SERIES_CATALOG = createSeriesCatalogIndex(
  rawSeriesCatalog as unknown as SeriesCatalogPayload
);

/**
 * Ensures every non-vault, non-custom catalog item belongs to one of its collection's
 * 20–50 item sub-series (each with its own Mythic Grand Prize). Balances items across
 * existing core sub-series under the 50-item ceiling, creating a new sub-series if needed.
 */
function assignOrphanItemsToCollectionSeries(orphans: CatalogItem[]): void {
  const byCol = new Map<CollectionId, CatalogItem[]>();
  for (const item of orphans) {
    if (
      item.seriesId ||
      item.vaultMonth ||
      item.isSeriesGrandPrize ||
      item.catalogId.startsWith('atelier_') ||
      item.catalogId.startsWith('custom_') ||
      item.catalogId.startsWith('ugc_')
    ) {
      continue;
    }
    const list = byCol.get(item.collectionId);
    if (list) list.push(item);
    else byCol.set(item.collectionId, [item]);
  }

  for (const [colId, colOrphans] of byCol.entries()) {
    const coreSeries = SERIES_CATALOG.seriesList
      .filter((s) => s.collectionId === colId && !s.seriesId.startsWith('series_hobby_'))
      .sort((a, b) => a.seriesNumber - b.seriesNumber);
    if (coreSeries.length === 0) continue;

    // Total capacity remaining in existing core series while keeping every series <= 50 total items (49 regular + 1 grand prize)
    const MAX_REGULAR_PER_SERIES = 49;
    let remainingOrphans = [...colOrphans];

    // First distribute smoothly across existing core series that have room (smallest first)
    const stillUnplaced: CatalogItem[] = [];
    for (const item of remainingOrphans) {
      let target: SeriesDefinition | null = null;
      let minLen = MAX_REGULAR_PER_SERIES;
      for (const s of coreSeries) {
        if (s.items.length < minLen) {
          minLen = s.items.length;
          target = s;
        }
      }
      if (!target) {
        stillUnplaced.push(item);
        continue;
      }
      item.seriesId = target.seriesId;
      item.seriesName = target.seriesName;
      item.seriesNumber = target.seriesNumber;
      if (!target.items.some((x) => x.catalogId === item.catalogId)) {
        target.items.push(item);
      }
      if (target.itemIds && !target.itemIds.includes(item.catalogId)) {
        target.itemIds.push(item.catalogId);
      }
      if (!SERIES_CATALOG.byCatalogId.has(item.catalogId)) {
        SERIES_CATALOG.byCatalogId.set(item.catalogId, item);
        SERIES_CATALOG.items.push(item);
      }
    }

    // If any collection ever exceeds 49/series across all existing core volumes, spin up balanced 20-50 item volumes
    if (stillUnplaced.length > 0) {
      const colName = COLLECTION_SETS.find((c) => c.id === colId)?.name ?? colId;
      let nextVol = coreSeries.length + 1;
      let nextSeriesNum =
        SERIES_CATALOG.seriesList.reduce((m, s) => Math.max(m, s.seriesNumber), 0) + 1;

      while (stillUnplaced.length > 0) {
        // Ensure every new volume has 20-50 items by borrowing evenly from fuller sibling volumes if needed
        const chunk = stillUnplaced.splice(0, 40);
        while (chunk.length < 24) {
          const donor = coreSeries
            .slice()
            .sort((a, b) => b.items.length - a.items.length)
            .find((s) => s.items.length > 32);
          if (!donor) break;
          const moved = donor.items.pop();
          if (!moved) break;
          if (donor.itemIds) {
            const idx = donor.itemIds.indexOf(moved.catalogId);
            if (idx >= 0) donor.itemIds.splice(idx, 1);
          }
          chunk.push(moved);
        }

        const seriesId = `series_${String(nextSeriesNum).padStart(2, '0')}_${colId}_ext`;
        const seriesName = `Series ${nextSeriesNum}: ${colName} Vol. ${nextVol}`;
        // Pick the highest-rarity item in the chunk as this volume's Mythic Grand Prize
        const rarityOrder: Record<Rarity, number> = {
          mythic: 4,
          epic: 3,
          rare: 2,
          uncommon: 1,
          common: 0,
        };
        const gpCandidate =
          chunk.slice().sort((a, b) => rarityOrder[b.rarity] - rarityOrder[a.rarity])[0] ??
          chunk[0];
        const regularItems = chunk.filter((x) => x.catalogId !== gpCandidate.catalogId);

        gpCandidate.isSeriesGrandPrize = true;
        gpCandidate.rarity = 'mythic';
        gpCandidate.seriesId = seriesId;
        gpCandidate.seriesName = seriesName;
        gpCandidate.seriesNumber = nextSeriesNum;

        for (const it of regularItems) {
          it.seriesId = seriesId;
          it.seriesName = seriesName;
          it.seriesNumber = nextSeriesNum;
          if (!SERIES_CATALOG.byCatalogId.has(it.catalogId)) {
            SERIES_CATALOG.byCatalogId.set(it.catalogId, it);
            SERIES_CATALOG.items.push(it);
          }
        }
        if (!SERIES_CATALOG.byCatalogId.has(gpCandidate.catalogId)) {
          SERIES_CATALOG.byCatalogId.set(gpCandidate.catalogId, gpCandidate);
          SERIES_CATALOG.items.push(gpCandidate);
        }

        const newDef: SeriesDefinition = {
          seriesId,
          seriesName,
          seriesNumber: nextSeriesNum,
          collectionId: colId,
          grandPrizeCatalogId: gpCandidate.catalogId,
          itemIds: chunk.map((i) => i.catalogId),
          items: regularItems,
          grandPrize: gpCandidate,
        };
        SERIES_CATALOG.seriesList.push(newDef);
        SERIES_CATALOG.bySeriesId.set(seriesId, newDef);
        coreSeries.push(newDef);
        nextVol++;
        nextSeriesNum++;
      }
    }
  }
}

registerExternalCatalogItems(SERIES_CATALOG.items);
assignOrphanItemsToCollectionSeries(CATALOG_LIST);


