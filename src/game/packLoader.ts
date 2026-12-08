import { registerExternalCatalogItems } from './itemEngine';
import {
  CatalogItem,
  ColorPalette,
  ItemCategory,
  ItemStats,
  PatternType,
  Rarity,
  ShaderEffect,
  SourceItemDomain,
  SourceItemRarity,
  StickerType,
} from './types';

export const FAIRYCORE_PACK_URL =
  '/assets/aistudio/pack_fairycore_mushroom_1200_b2f492ae.json';

interface RawPackItem {
  item_id: string;
  item_name: string;
  theme_pack?: string;
  domain: SourceItemDomain;
  category: string;
  rarity: SourceItemRarity;
  is_tradable?: boolean;
  layer_order?: number;
  overrides_categories?: string[];
  color_palettes?: string[];
  asset_path?: string;
}

interface RawPackFile {
  pack: string;
  count: number;
  items: RawPackItem[];
}

const WOODLAND_FALLBACK_PALETTES: ColorPalette[] = [
  {
    id: 'fc_toadstool',
    name: 'Toadstool',
    primary: '#BC4749',
    secondary: '#F2E8CF',
    accent: '#386641',
    highlight: '#FFFBF0',
  },
  {
    id: 'fc_moss',
    name: 'Mossy Sage',
    primary: '#588157',
    secondary: '#DAD7CD',
    accent: '#344E41',
    highlight: '#F6FAF4',
  },
  {
    id: 'fc_honey',
    name: 'Honey Spore',
    primary: '#DDA15E',
    secondary: '#FEFAE0',
    accent: '#606C38',
    highlight: '#FFFDF2',
  },
  {
    id: 'fc_dewdrop',
    name: 'Dewdrop Lilac',
    primary: '#8D7BB8',
    secondary: '#E8E0F8',
    accent: '#3E2F5B',
    highlight: '#FAF7FF',
  },
  {
    id: 'fc_fern',
    name: 'Forest Fern',
    primary: '#6A994E',
    secondary: '#E9F5DB',
    accent: '#283618',
    highlight: '#F7FCF1',
  },
  {
    id: 'fc_petal',
    name: 'Woodland Rose',
    primary: '#D47B8B',
    secondary: '#F9E6EA',
    accent: '#592E3A',
    highlight: '#FFF6F8',
  },
  {
    id: 'fc_amber',
    name: 'Chanterelle',
    primary: '#C98A3B',
    secondary: '#F8ECD4',
    accent: '#4F3518',
    highlight: '#FFF9EC',
  },
  {
    id: 'fc_lichen',
    name: 'Lichen Mist',
    primary: '#5E8B82',
    secondary: '#D8EBE6',
    accent: '#23423C',
    highlight: '#F4FBF9',
  },
];

const PATTERNS: PatternType[] = [
  'botanical',
  'dots',
  'swirl',
  'stars',
  'solid',
  'stripes',
  'checker',
];

const STICKERS: StickerType[] = ['none', 'none', 'star', 'heart', 'paw', 'none', 'star'];

const SOURCE_CATEGORY_LABELS: Record<string, string> = {
  top: 'Top',
  bottom: 'Bottom',
  full_body: 'Full Outfit',
  shoes: 'Footwear',
  headwear: 'Headwear',
  hair_front: 'Front Hair',
  hair_back: 'Back Hair',
  eyes: 'Eyes',
  eyebrows: 'Eyebrows',
  nose: 'Nose',
  mouth: 'Lips',
  blush: 'Blush',
  bag: 'Bag',
  jewelry: 'Jewelry',
  piercing: 'Piercing',
  tattoo: 'Tattoo',
  handheld: 'Handheld & Plush',
  aura: 'Aura',
  emote_action: 'Emote',
  furniture_floor: 'Floor Decor',
  furniture_wall: 'Wall Decor',
};

export function formatSourceCategory(sourceCategory?: string): string {
  if (!sourceCategory) return '';
  return (
    SOURCE_CATEGORY_LABELS[sourceCategory] ??
    sourceCategory
      .split('_')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
  );
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function mapSourceRarityToEngine(r: SourceItemRarity): Rarity {
  switch (r) {
    case 'common':
      return 'common';
    case 'uncommon':
      return 'uncommon';
    case 'rare':
      return 'rare';
    case 'epic':
    case 'legendary':
      return 'epic';
    case 'mythical':
      return 'mythic';
    default:
      return 'common';
  }
}

export const SALON_ONLY_SOURCE_CATEGORIES = new Set<string>([
  'hair_front',
  'hair_back',
  'eyes',
  'eyebrows',
  'nose',
  'mouth',
  'blush',
]);

export function isSalonOnlyCatalogId(catalogId: string): boolean {
  const id = catalogId.toLowerCase();
  return (
    id.startsWith('hair_front-') ||
    id.startsWith('hair_back-') ||
    id.startsWith('eyes-') ||
    id.startsWith('eyebrows-') ||
    id.startsWith('nose-') ||
    id.startsWith('mouth-') ||
    id.startsWith('blush-')
  );
}

function mapSourceCategoryToSlot(sourceCat: string): ItemCategory {
  switch (sourceCat) {
    case 'headwear':
      return 'hat';
    case 'top':
      return 'top';
    case 'full_body':
      return 'fullBody';
    case 'bottom':
      return 'bottom';
    case 'shoes':
      return 'shoes';
    case 'bag':
      return 'bag';
    case 'jewelry':
    case 'piercing':
    case 'tattoo':
      return 'jewelry';
    case 'handheld':
      return 'plushie';
    case 'aura':
    case 'emote_action':
    case 'furniture_floor':
    case 'furniture_wall':
      return 'aura';
    default:
      return 'jewelry';
  }
}

function pickSilhouetteIndex(slot: ItemCategory, itemName: string, seed: number): number {
  const n = itemName.toLowerCase();
  if (slot === 'hat') {
    if (n.includes('beret') || n.includes('cap') || n.includes('toadstool')) return 0;
    if (n.includes('bucket') || n.includes('frog') || n.includes('mushroom')) return 1;
    if (n.includes('beanie') || n.includes('hood') || n.includes('ear')) return 2;
    if (n.includes('hat') || n.includes('witch') || n.includes('brim')) return 3;
    if (n.includes('crown') || n.includes('tiara') || n.includes('antler') || n.includes('halo')) return 4;
    if (n.includes('bow') || n.includes('ribbon') || n.includes('band') || n.includes('clip')) return 5;
  } else if (slot === 'top') {
    if (n.includes('sweater') || n.includes('knit') || n.includes('pullover')) return 0;
    if (n.includes('jacket') || n.includes('vest') || n.includes('cape')) return 1;
    if (n.includes('cardigan') || n.includes('corset') || n.includes('bodice')) return 2;
    if (n.includes('tee') || n.includes('tunic') || n.includes('top')) return 3;
    if (n.includes('coat') || n.includes('cloak') || n.includes('dress') || n.includes('gown') || n.includes('robe')) return 4;
    if (n.includes('blouse') || n.includes('puff') || n.includes('petal') || n.includes('ruffle')) return 5;
  } else if (slot === 'fullBody') {
    if (n.includes('overall') || n.includes('dungaree') || n.includes('romper')) return 1;
    if (n.includes('slip') || n.includes('velvet')) return 2;
    if (n.includes('jumpsuit') || n.includes('onesie') || n.includes('suit')) return 3;
    if (n.includes('pinafore') || n.includes('apron')) return 4;
    if (n.includes('gown') || n.includes('robe') || n.includes('cloak')) return 5;
    return 0;
  } else if (slot === 'bottom') {
    if (n.includes('pleat') || n.includes('skirt')) return 0;
    if (n.includes('cargo') || n.includes('trouser') || n.includes('pants')) return 1;
    if (n.includes('overall') || n.includes('pinafore')) return 2;
    if (n.includes('short') || n.includes('bloomer')) return 3;
    if (n.includes('flare') || n.includes('legging')) return 4;
    if (n.includes('ruffle') || n.includes('tiered') || n.includes('petal')) return 5;
  } else if (slot === 'shoes') {
    if (n.includes('platform') || n.includes('combat')) return 0;
    if (n.includes('sneaker') || n.includes('runner')) return 1;
    if (n.includes('mary') || n.includes('flat') || n.includes('ballet') || n.includes('sandal')) return 2;
    if (n.includes('boot') || n.includes('lace')) return 3;
    if (n.includes('slipper') || n.includes('clog') || n.includes('moss')) return 4;
    if (n.includes('loafer') || n.includes('heel') || n.includes('clog')) return 5;
  } else if (slot === 'bag') {
    if (n.includes('backpack') || n.includes('pack') || n.includes('basket')) return 0;
    if (n.includes('heart') || n.includes('crossbody') || n.includes('pouch')) return 1;
    if (n.includes('trunk') || n.includes('box') || n.includes('case')) return 2;
    if (n.includes('tote') || n.includes('forage') || n.includes('sling')) return 3;
    if (n.includes('star') || n.includes('ita') || n.includes('mushroom')) return 4;
    if (n.includes('moon') || n.includes('satchel') || n.includes('messenger')) return 5;
  } else if (slot === 'jewelry') {
    if (n.includes('choker') || n.includes('pearl') || n.includes('collar')) return 0;
    if (n.includes('chain') || n.includes('bracelet') || n.includes('ring')) return 1;
    if (n.includes('crystal') || n.includes('pendant') || n.includes('amulet') || n.includes('gem')) return 2;
    if (n.includes('bow') || n.includes('ribbon') || n.includes('vine')) return 3;
    if (n.includes('star') || n.includes('locket') || n.includes('moon')) return 4;
    if (n.includes('pin') || n.includes('brooch') || n.includes('earring') || n.includes('tattoo')) return 5;
  } else if (slot === 'plushie') {
    if (n.includes('bear') || n.includes('teddy') || n.includes('squirrel') || n.includes('fox')) return 0;
    if (n.includes('bunny') || n.includes('rabbit') || n.includes('fawn')) return 1;
    if (n.includes('cat') || n.includes('kitty') || n.includes('moth') || n.includes('owl')) return 2;
    if (n.includes('frog') || n.includes('toad') || n.includes('mushroom') || n.includes('lantern')) return 3;
    if (n.includes('cow') || n.includes('snail') || n.includes('bouquet') || n.includes('parasol')) return 4;
    if (n.includes('lamb') || n.includes('cloud') || n.includes('wand') || n.includes('staff')) return 5;
  } else if (slot === 'aura') {
    if (n.includes('heart') || n.includes('blossom') || n.includes('love')) return 0;
    if (n.includes('wing') || n.includes('fairy') || n.includes('fae')) return 1;
    if (n.includes('petal') || n.includes('spore') || n.includes('pollen') || n.includes('leaf')) return 2;
    if (n.includes('star') || n.includes('orbit') || n.includes('firefl') || n.includes('glow')) return 3;
    if (n.includes('butterfl') || n.includes('moth') || n.includes('dragonfl')) return 4;
    if (n.includes('mist') || n.includes('fog') || n.includes('moon') || n.includes('shadow')) return 5;
  }
  return seed % 6;
}

function buildPalette(rawColors: string[] | undefined, seed: number): ColorPalette {
  if (rawColors && rawColors.length >= 3) {
    return {
      id: `fc_custom_${seed % 9999}`,
      name: 'Woodland',
      primary: rawColors[0],
      secondary: rawColors[1],
      accent: rawColors[2],
      highlight: '#FFFDF7',
    };
  }
  return WOODLAND_FALLBACK_PALETTES[seed % WOODLAND_FALLBACK_PALETTES.length];
}

function computePackStats(
  category: ItemCategory,
  sourceRarity: SourceItemRarity,
  silhouetteIndex: number
): ItemStats {
  const scaleMap: Record<SourceItemRarity, number> = {
    common: 1.0,
    uncommon: 1.8,
    rare: 3.1,
    epic: 5.2,
    legendary: 7.2,
    mythical: 9.4,
  };
  const scale = scaleMap[sourceRarity] ?? 1;
  const stylePower = Math.round((12 + silhouetteIndex * 2) * scale);

  let luckBonus = 0;
  let charmBonus = 0;
  let coinBonus = 0;
  let peekBonus = 0;

  if (category === 'hat' || category === 'bag') {
    luckBonus = Number((scale * 1.1).toFixed(1));
  } else if (category === 'eyewear') {
    peekBonus = sourceRarity === 'mythical' ? 2 : sourceRarity === 'legendary' || sourceRarity === 'epic' || sourceRarity === 'rare' ? 1 : 0;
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
    peekBonus = sourceRarity === 'mythical' ? 1 : 0;
  }

  return { stylePower, luckBonus, charmBonus, coinBonus, peekBonus };
}

function convertRawItem(raw: RawPackItem): CatalogItem {
  const seed = hashString(raw.item_id);
  const category = mapSourceCategoryToSlot(raw.category);
  const silhouetteIndex = pickSilhouetteIndex(category, raw.item_name, seed);
  const rarity = mapSourceRarityToEngine(raw.rarity);
  const palette = buildPalette(raw.color_palettes, seed);

  const shader: ShaderEffect =
    raw.rarity === 'mythical'
      ? 'goldLeaf'
      : raw.rarity === 'legendary'
        ? 'holographic'
        : raw.rarity === 'epic'
          ? 'spookyMist'
          : raw.rarity === 'rare' || raw.rarity === 'uncommon'
            ? 'gloss'
            : 'none';

  const rarityIndexMap: Record<SourceItemRarity, number> = {
    common: 38 + (seed % 30),
    uncommon: 70 + (seed % 14),
    rare: 85 + (seed % 8),
    epic: 94 + (seed % 3),
    legendary: 97 + (seed % 2),
    mythical: 100 + (seed % 2),
  };

  const baseValueMap: Record<SourceItemRarity, number> = {
    common: 24,
    uncommon: 48,
    rare: 105,
    epic: 240,
    legendary: 420,
    mythical: 680,
  };

  const domainLabel =
    raw.domain === 'furniture'
      ? 'Woodland Room Furniture'
      : raw.domain === 'emote'
        ? 'Woodland Emote Action'
        : 'Fairycore Mushroom Couture';

  return {
    catalogId: raw.item_id,
    name: raw.item_name,
    category,
    silhouetteIndex,
    silhouetteName: formatSourceCategory(raw.category),
    prefixId: raw.theme_pack ?? 'fairycore_mushroom',
    prefixName: 'Fairycore',
    rarity,
    rarityIndex: rarityIndexMap[raw.rarity] ?? 50,
    weightLbs: Number((0.2 + ((seed >> 4) % 22) * 0.15).toFixed(1)),
    baseValue: Math.round((baseValueMap[raw.rarity] ?? 24) + (seed % 18)),
    palette,
    pattern: PATTERNS[(seed >> 3) % PATTERNS.length],
    sticker: STICKERS[(seed >> 6) % STICKERS.length],
    shader,
    collectionId: 'fairycoreMushroom',
    flavorNote: `${domainLabel} · ${formatSourceCategory(raw.category)}${
      raw.is_tradable === false ? ' · Account-Bound Relic' : ' · Tradable'
    }.`,
    stats: computePackStats(category, raw.rarity, silhouetteIndex),
    sourcePack: raw.theme_pack ?? 'fairycore_mushroom',
    sourceDomain: raw.domain,
    sourceCategory: raw.category,
    sourceRarity: raw.rarity,
    isTradable: raw.is_tradable ?? true,
    layerOrder: raw.layer_order,
    overridesCategories: raw.overrides_categories ?? [],
    colorSwatches: raw.color_palettes ?? [],
  };
}

let loadPromise: Promise<number> | null = null;
let loadedCount = 0;

export function getFairycoreLoadedCount(): number {
  return loadedCount;
}

export function loadFairycoreMushroomPack(): Promise<number> {
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const response = await fetch(FAIRYCORE_PACK_URL);
      const contentType = response.headers.get('content-type') ?? '';
      if (!response.ok || !contentType.includes('application/json')) return 0;
      const data = (await response.json()) as RawPackFile;
      if (!data || !Array.isArray(data.items)) return 0;

      const clothingOnlyItems = data.items.filter(
        (raw) => !SALON_ONLY_SOURCE_CATEGORIES.has(raw.category)
      );
      const converted = clothingOnlyItems.map(convertRawItem);
      const added = registerExternalCatalogItems(converted);
      loadedCount = converted.length;
      return added;
    } catch {
      return 0;
    }
  })();

  return loadPromise;
}
