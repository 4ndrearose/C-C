import {
  CardVariant,
  CatalogItem,
  CollectionId,
  DollhouseLighting,
  DollhouseRoomId,
  DollhouseRoomState,
  DollhouseState,
  MiniatureCatalogItem,
  MiniatureCategory,
  MiniatureFinish,
  OwnedItem,
  OwnedMiniature,
  Rarity,
} from './types';

export const MINIATURE_CATEGORY_META: Record<
  MiniatureCategory,
  { label: string; accent: string }
> = {
  furniture: { label: 'Furniture', accent: '#B45309' },
  tinyBrands: { label: 'Mini Brands', accent: '#BE185D' },
  botanical: { label: 'Botanicals', accent: '#15803D' },
  lighting: { label: 'Lighting', accent: '#CA8A04' },
  boutique: { label: 'Boutique', accent: '#7C3AED' },
  vintageTech: { label: 'Retro Tech', accent: '#0F766E' },
};

export const MINIATURE_FINISH_META: Record<
  MiniatureFinish,
  { label: string; shortLabel: string; accent: string; bonusPts: number }
> = {
  standard: { label: 'Classic', shortLabel: 'Classic', accent: '#64748B', bonusPts: 0 },
  flocked: { label: 'Flocked Velvet', shortLabel: 'Flocked', accent: '#DB2777', bonusPts: 12 },
  glow: { label: 'Glow-in-Dark', shortLabel: 'Glow', accent: '#059669', bonusPts: 18 },
  gold: { label: '24k Gold Chase', shortLabel: 'Gold', accent: '#D97706', bonusPts: 30 },
};

export interface DollhouseRoomDef {
  id: DollhouseRoomId;
  name: string;
  shortName: string;
  floorLevel: number; // 0 = bottom, 1 = middle, 2 = top
  colIndex: number; // 0 = left, 1 = right
  defaultWallpaper: string;
  defaultFloor: string;
  defaultLighting: DollhouseLighting;
  unlockMinisRequired: number;
  unlockBingoLinesRequired: number;
  storyChapterHint: string;
  accentHex: string;
  windowStyle: 'arch' | 'bay' | 'atelier' | 'greenhouse' | 'round' | 'terrace';
}

export const DOLLHOUSE_ROOMS: DollhouseRoomDef[] = [
  {
    id: 'starterLoft',
    name: 'Starter Loft',
    shortName: 'Loft',
    floorLevel: 0,
    colIndex: 0,
    defaultWallpaper: 'creamStripe',
    defaultFloor: 'warmOak',
    defaultLighting: 'morning',
    unlockMinisRequired: 0,
    unlockBingoLinesRequired: 0,
    storyChapterHint: 'Ch. 1',
    accentHex: '#26676C',
    windowStyle: 'arch',
  },
  {
    id: 'patisserieKitchen',
    name: 'Patisserie Kitchen',
    shortName: 'Kitchen',
    floorLevel: 0,
    colIndex: 1,
    defaultWallpaper: 'mintTile',
    defaultFloor: 'checkerMarble',
    defaultLighting: 'morning',
    unlockMinisRequired: 6,
    unlockBingoLinesRequired: 1,
    storyChapterHint: 'Ch. 2',
    accentHex: '#C2410C',
    windowStyle: 'bay',
  },
  {
    id: 'boutiqueCloset',
    name: 'Boutique Closet',
    shortName: 'Closet',
    floorLevel: 1,
    colIndex: 0,
    defaultWallpaper: 'blushDamask',
    defaultFloor: 'herringbone',
    defaultLighting: 'golden',
    unlockMinisRequired: 14,
    unlockBingoLinesRequired: 2,
    storyChapterHint: 'Ch. 3',
    accentHex: '#BE185D',
    windowStyle: 'atelier',
  },
  {
    id: 'botanicalConservatory',
    name: 'Conservatory',
    shortName: 'Garden',
    floorLevel: 1,
    colIndex: 1,
    defaultWallpaper: 'sageBotanical',
    defaultFloor: 'terracottaTile',
    defaultLighting: 'morning',
    unlockMinisRequired: 22,
    unlockBingoLinesRequired: 3,
    storyChapterHint: 'Ch. 4',
    accentHex: '#15803D',
    windowStyle: 'greenhouse',
  },
  {
    id: 'vinylLounge',
    name: 'Vinyl & Café Lounge',
    shortName: 'Lounge',
    floorLevel: 2,
    colIndex: 0,
    defaultWallpaper: 'midnightVelvet',
    defaultFloor: 'walnutPlank',
    defaultLighting: 'cozyLamp',
    unlockMinisRequired: 32,
    unlockBingoLinesRequired: 4,
    storyChapterHint: 'Ch. 5',
    accentHex: '#7C3AED',
    windowStyle: 'round',
  },
  {
    id: 'rooftopTerrace',
    name: 'Starlight Terrace',
    shortName: 'Rooftop',
    floorLevel: 2,
    colIndex: 1,
    defaultWallpaper: 'twilightSky',
    defaultFloor: 'slateDeck',
    defaultLighting: 'starlight',
    unlockMinisRequired: 42,
    unlockBingoLinesRequired: 6,
    storyChapterHint: 'Ch. 6',
    accentHex: '#D97706',
    windowStyle: 'terrace',
  },
];

export interface SwatchDef {
  id: string;
  label: string;
  bgCss: string;
  previewHex: string;
}

export const DOLLHOUSE_WALLPAPERS: SwatchDef[] = [
  {
    id: 'creamStripe',
    label: 'Linen Stripe',
    previewHex: '#F3E9DC',
    bgCss:
      'repeating-linear-gradient(90deg, #F6EFE6 0px, #F6EFE6 18px, #EADFD0 18px, #EADFD0 36px)',
  },
  {
    id: 'mintTile',
    label: 'Mint Café',
    previewHex: '#D7EFE8',
    bgCss:
      'linear-gradient(180deg, #E2F4EE 0%, #CEEBE2 65%, #B8DDD2 100%)',
  },
  {
    id: 'blushDamask',
    label: 'Rose Satin',
    previewHex: '#F7DFE8',
    bgCss:
      'radial-gradient(circle at 20% 25%, rgba(255,255,255,0.45) 0%, transparent 40%), linear-gradient(180deg, #F9E5EC 0%, #EFCAD8 100%)',
  },
  {
    id: 'sageBotanical',
    label: 'Sage Leaf',
    previewHex: '#D8E7D6',
    bgCss:
      'linear-gradient(180deg, #E5F0E3 0%, #CBDDC9 100%)',
  },
  {
    id: 'midnightVelvet',
    label: 'Indigo Velvet',
    previewHex: '#25324C',
    bgCss:
      'linear-gradient(180deg, #1E2840 0%, #2C3B5C 68%, #212C45 100%)',
  },
  {
    id: 'twilightSky',
    label: 'Starlight Sky',
    previewHex: '#19223B',
    bgCss:
      'radial-gradient(circle at 75% 22%, rgba(253,230,138,0.28) 0%, transparent 32%), linear-gradient(180deg, #111930 0%, #23325A 65%, #37436E 100%)',
  },
];

export const DOLLHOUSE_FLOORS: SwatchDef[] = [
  {
    id: 'warmOak',
    label: 'Warm Oak',
    previewHex: '#C59A6C',
    bgCss:
      'repeating-linear-gradient(90deg, #C89B6E 0px, #C89B6E 28px, #B48658 28px, #B48658 30px)',
  },
  {
    id: 'checkerMarble',
    label: 'Bistro Tile',
    previewHex: '#E5E7EB',
    bgCss:
      'repeating-conic-gradient(#F8FAFC 0% 25%, #CBD5E1 0% 50%) 0 0 / 22px 22px',
  },
  {
    id: 'herringbone',
    label: 'Honey Parquet',
    previewHex: '#D4A973',
    bgCss:
      'repeating-linear-gradient(45deg, #D9AF7C 0px, #D9AF7C 14px, #C49660 14px, #C49660 28px)',
  },
  {
    id: 'terracottaTile',
    label: 'Terracotta',
    previewHex: '#C27457',
    bgCss:
      'repeating-linear-gradient(90deg, #C4765A 0px, #C4765A 24px, #A85E44 24px, #A85E44 26px)',
  },
  {
    id: 'walnutPlank',
    label: 'Dark Walnut',
    previewHex: '#5C4030',
    bgCss:
      'repeating-linear-gradient(90deg, #634636 0px, #634636 30px, #4B3326 30px, #4B3326 32px)',
  },
  {
    id: 'slateDeck',
    label: 'Slate Patio',
    previewHex: '#64748B',
    bgCss:
      'repeating-linear-gradient(90deg, #6B7B8F 0px, #6B7B8F 26px, #526174 26px, #526174 28px)',
  },
];

export const DOLLHOUSE_LIGHTING_META: Record<
  DollhouseLighting,
  { label: string; overlayCss: string }
> = {
  morning: {
    label: 'Morning',
    overlayCss: 'radial-gradient(circle at 25% 15%, rgba(255,255,255,0.22), transparent 60%)',
  },
  golden: {
    label: 'Golden',
    overlayCss: 'radial-gradient(circle at 80% 18%, rgba(251,191,36,0.24), rgba(217,119,6,0.06) 65%)',
  },
  cozyLamp: {
    label: 'Lamp',
    overlayCss: 'radial-gradient(circle at 50% 45%, rgba(253,224,71,0.16), rgba(15,23,42,0.28) 85%)',
  },
  starlight: {
    label: 'Starlight',
    overlayCss: 'radial-gradient(circle at 60% 20%, rgba(165,180,252,0.2), rgba(15,23,42,0.38) 85%)',
  },
};

export const MINIATURE_SERIES_ORDER: CollectionId[] = [
  'cozyCafe',
  'fairycoreMushroom',
  'kawaiiStreet',
  'nostalgia90s',
  'grandCouture',
  'spaceAge',
];

export function miniFinishToCardVariant(finish: MiniatureFinish): CardVariant {
  switch (finish) {
    case 'flocked':
      return 'reverseFoil';
    case 'glow':
      return 'holo';
    case 'gold':
      return 'goldPlated';
    default:
      return 'standard';
  }
}

export function cardVariantToMiniFinish(variant: CardVariant): MiniatureFinish {
  switch (variant) {
    case 'reverseFoil':
      return 'flocked';
    case 'holo':
      return 'glow';
    case 'goldPlated':
      return 'gold';
    default:
      return 'standard';
  }
}

export function getMiniatureCardVariant(owned: Pick<OwnedMiniature, 'finish' | 'cardVariant'>): CardVariant {
  return owned.cardVariant ?? miniFinishToCardVariant(owned.finish);
}

export function getMiniatureSerial(owned: Pick<OwnedMiniature, 'instanceId' | 'serialNumber'>): number {
  if (typeof owned.serialNumber === 'number' && owned.serialNumber > 0) return owned.serialNumber;
  let hash = 0;
  for (let i = 0; i < owned.instanceId.length; i++) {
    hash = (hash * 31 + owned.instanceId.charCodeAt(i)) % 999;
  }
  return Math.max(1, hash);
}

export const MINIATURE_CATALOG: MiniatureCatalogItem[] = [
  // FURNITURE (12)
  { id: 'mini_velvet_armchair', name: 'Velvet Armchair', category: 'furniture', seriesId: 'cozyCafe', rarity: 'common', surface: 'floor', accentHex: '#2A6F73', secondaryHex: '#C59A6C', cozyPoints: 14, iconKind: 'armchair', roomAffinity: 'starterLoft' },
  { id: 'mini_tufted_sofa', name: 'Tufted Loveseat', category: 'furniture', seriesId: 'nostalgia90s', rarity: 'uncommon', surface: 'floor', accentHex: '#C4647B', secondaryHex: '#8E4355', cozyPoints: 20, iconKind: 'sofa', roomAffinity: 'vinylLounge' },
  { id: 'mini_canopy_daybed', name: 'Linen Daybed', category: 'furniture', seriesId: 'grandCouture', rarity: 'rare', surface: 'floor', accentHex: '#E5D5C0', secondaryHex: '#A67C52', cozyPoints: 28, iconKind: 'daybed', roomAffinity: 'starterLoft' },
  { id: 'mini_oak_bookshelf', name: 'Curio Bookshelf', category: 'furniture', seriesId: 'spaceAge', rarity: 'common', surface: 'floor', accentHex: '#9C6F44', secondaryHex: '#E2B459', cozyPoints: 16, iconKind: 'bookshelf', roomAffinity: 'starterLoft' },
  { id: 'mini_bistro_table', name: 'Marble Bistro Table', category: 'furniture', seriesId: 'cozyCafe', rarity: 'common', surface: 'floor', accentHex: '#F3F4F6', secondaryHex: '#B48341', cozyPoints: 14, iconKind: 'bistroTable', roomAffinity: 'patisserieKitchen' },
  { id: 'mini_bakery_counter', name: 'Patisserie Display Case', category: 'furniture', seriesId: 'spaceAge', rarity: 'rare', surface: 'floor', accentHex: '#E8B4A0', secondaryHex: '#FFF6EB', cozyPoints: 30, iconKind: 'bakeryCase', roomAffinity: 'patisserieKitchen' },
  { id: 'mini_vanity_mirror', name: 'Brass Vanity Desk', category: 'furniture', seriesId: 'kawaiiStreet', rarity: 'rare', surface: 'floor', accentHex: '#E5B459', secondaryHex: '#F9E5EC', cozyPoints: 28, iconKind: 'vanity', roomAffinity: 'boutiqueCloset' },
  { id: 'mini_clothing_rack', name: 'Boutique Brass Rack', category: 'furniture', seriesId: 'kawaiiStreet', rarity: 'uncommon', surface: 'floor', accentHex: '#D49F45', secondaryHex: '#8B2635', cozyPoints: 22, iconKind: 'garmentRack', roomAffinity: 'boutiqueCloset' },
  { id: 'mini_wicker_bench', name: 'Rattan Garden Bench', category: 'furniture', seriesId: 'spaceAge', rarity: 'uncommon', surface: 'floor', accentHex: '#C79B63', secondaryHex: '#528A5B', cozyPoints: 20, iconKind: 'bench', roomAffinity: 'botanicalConservatory' },
  { id: 'mini_vinyl_cabinet', name: 'Walnut Vinyl Credenza', category: 'furniture', seriesId: 'nostalgia90s', rarity: 'rare', surface: 'floor', accentHex: '#6B442E', secondaryHex: '#E2A84B', cozyPoints: 28, iconKind: 'credenza', roomAffinity: 'vinylLounge' },
  { id: 'mini_persian_rug', name: 'Woven Heirloom Rug', category: 'furniture', seriesId: 'grandCouture', rarity: 'common', surface: 'floor', accentHex: '#9F2B40', secondaryHex: '#E8C47C', cozyPoints: 14, iconKind: 'rug', roomAffinity: 'starterLoft' },
  { id: 'mini_porch_swing', name: 'Starlight Canopy Swing', category: 'furniture', seriesId: 'spaceAge', rarity: 'epic', surface: 'floor', accentHex: '#3B4D7A', secondaryHex: '#F3C86A', cozyPoints: 40, iconKind: 'swing', roomAffinity: 'rooftopTerrace' },

  // TINY BRANDS & FOOD (12)
  { id: 'mini_macaron_tower', name: 'Mini Macaron Tower', category: 'tinyBrands', seriesId: 'cozyCafe', rarity: 'common', surface: 'table', accentHex: '#F48FB1', secondaryHex: '#A5D6A7', cozyPoints: 12, iconKind: 'macarons', roomAffinity: 'patisserieKitchen' },
  { id: 'mini_espresso_maker', name: 'Mini Retro Espresso', category: 'tinyBrands', seriesId: 'cozyCafe', rarity: 'uncommon', surface: 'table', accentHex: '#3D8E88', secondaryHex: '#E2E8F0', cozyPoints: 20, iconKind: 'espresso', roomAffinity: 'patisserieKitchen' },
  { id: 'mini_strawberry_cake', name: 'Tiny Shortcake Cloche', category: 'tinyBrands', seriesId: 'cozyCafe', rarity: 'rare', surface: 'table', accentHex: '#F9A8D4', secondaryHex: '#FFFBEB', cozyPoints: 26, iconKind: 'cakeCloche', roomAffinity: 'patisserieKitchen' },
  { id: 'mini_matcha_tin', name: 'Kyoto Matcha Tea Set', category: 'tinyBrands', seriesId: 'cozyCafe', rarity: 'common', surface: 'table', accentHex: '#5B9A68', secondaryHex: '#F5EFE2', cozyPoints: 12, iconKind: 'teaSet', roomAffinity: 'patisserieKitchen' },
  { id: 'mini_croissant_basket', name: 'Mini Croissant Basket', category: 'tinyBrands', seriesId: 'cozyCafe', rarity: 'common', surface: 'table', accentHex: '#D98E45', secondaryHex: '#F3DFC1', cozyPoints: 12, iconKind: 'croissant', roomAffinity: 'patisserieKitchen' },
  { id: 'mini_boba_cup', name: 'Mini Pearl Milk Tea', category: 'tinyBrands', seriesId: 'kawaiiStreet', rarity: 'common', surface: 'table', accentHex: '#D6A276', secondaryHex: '#4E342E', cozyPoints: 12, iconKind: 'boba', roomAffinity: 'vinylLounge' },
  { id: 'mini_stand_mixer', name: 'Pastel Mini Mixer', category: 'tinyBrands', seriesId: 'cozyCafe', rarity: 'uncommon', surface: 'table', accentHex: '#F472B6', secondaryHex: '#E2E8F0', cozyPoints: 20, iconKind: 'mixer', roomAffinity: 'patisserieKitchen' },
  { id: 'mini_jam_jars', name: 'Berry Jam Trio', category: 'tinyBrands', seriesId: 'cozyCafe', rarity: 'common', surface: 'shelf', accentHex: '#C53054', secondaryHex: '#FBD38D', cozyPoints: 12, iconKind: 'jamJars', roomAffinity: 'patisserieKitchen' },
  { id: 'mini_ramen_bowl', name: 'Tiny Ramen Ceramic Bowl', category: 'tinyBrands', seriesId: 'nostalgia90s', rarity: 'uncommon', surface: 'table', accentHex: '#2B5B84', secondaryHex: '#F6AD55', cozyPoints: 18, iconKind: 'ramen', roomAffinity: 'starterLoft' },
  { id: 'mini_cereal_box', name: 'Retro Starlight Cereal', category: 'tinyBrands', seriesId: 'spaceAge', rarity: 'common', surface: 'shelf', accentHex: '#3B82F6', secondaryHex: '#FBBF24', cozyPoints: 12, iconKind: 'cerealBox', roomAffinity: 'patisserieKitchen' },
  { id: 'mini_champagne_bucket', name: 'Gilded Mini Patisserie Tray', category: 'tinyBrands', seriesId: 'grandCouture', rarity: 'epic', surface: 'table', accentHex: '#E5B459', secondaryHex: '#FDE68A', cozyPoints: 38, iconKind: 'goldTray', roomAffinity: 'rooftopTerrace' },
  { id: 'mini_espresso_cart', name: 'Tiny Gelato Sundae Cup', category: 'tinyBrands', seriesId: 'cozyCafe', rarity: 'rare', surface: 'table', accentHex: '#F472B6', secondaryHex: '#6EE7B7', cozyPoints: 26, iconKind: 'sundae', roomAffinity: 'rooftopTerrace' },

  // BOTANICALS (10)
  { id: 'mini_monstera_pot', name: 'Potted Monstera', category: 'botanical', seriesId: 'fairycoreMushroom', rarity: 'common', surface: 'floor', accentHex: '#2F7D57', secondaryHex: '#C4765A', cozyPoints: 14, iconKind: 'monstera', roomAffinity: 'botanicalConservatory' },
  { id: 'mini_bonsai_tree', name: 'Mini Sakura Bonsai', category: 'botanical', seriesId: 'fairycoreMushroom', rarity: 'rare', surface: 'table', accentHex: '#F48FB1', secondaryHex: '#6B4930', cozyPoints: 28, iconKind: 'bonsai', roomAffinity: 'botanicalConservatory' },
  { id: 'mini_terrarium_dome', name: 'Glass Moss Terrarium', category: 'botanical', seriesId: 'fairycoreMushroom', rarity: 'uncommon', surface: 'table', accentHex: '#489F72', secondaryHex: '#CBD5E1', cozyPoints: 20, iconKind: 'terrarium', roomAffinity: 'botanicalConservatory' },
  { id: 'mini_hanging_ivy', name: 'Hanging String of Pearls', category: 'botanical', seriesId: 'fairycoreMushroom', rarity: 'common', surface: 'wall', accentHex: '#3F8E62', secondaryHex: '#E2C9A6', cozyPoints: 14, iconKind: 'hangingPlant', roomAffinity: 'botanicalConservatory' },
  { id: 'mini_tulip_vase', name: 'Porcelain Tulip Vase', category: 'botanical', seriesId: 'spaceAge', rarity: 'common', surface: 'table', accentHex: '#2E62A6', secondaryHex: '#F472B6', cozyPoints: 14, iconKind: 'tulipVase', roomAffinity: 'starterLoft' },
  { id: 'mini_mushroom_planter', name: 'Toadstool Pot Trio', category: 'botanical', seriesId: 'fairycoreMushroom', rarity: 'uncommon', surface: 'shelf', accentHex: '#C83E4D', secondaryHex: '#F6EEDF', cozyPoints: 20, iconKind: 'mushroomPot', roomAffinity: 'botanicalConservatory' },
  { id: 'mini_olive_tree', name: 'Mini Olive Tree Urn', category: 'botanical', seriesId: 'fairycoreMushroom', rarity: 'rare', surface: 'floor', accentHex: '#6A8B5E', secondaryHex: '#D8C5AE', cozyPoints: 28, iconKind: 'oliveTree', roomAffinity: 'rooftopTerrace' },
  { id: 'mini_cactus_pair', name: 'Desert Cactus Twins', category: 'botanical', seriesId: 'fairycoreMushroom', rarity: 'common', surface: 'shelf', accentHex: '#3A8B5F', secondaryHex: '#E07A5F', cozyPoints: 12, iconKind: 'cactus', roomAffinity: 'starterLoft' },
  { id: 'mini_watering_can', name: 'Copper Watering Can', category: 'botanical', seriesId: 'fairycoreMushroom', rarity: 'uncommon', surface: 'floor', accentHex: '#C97B4B', secondaryHex: '#F3C98B', cozyPoints: 18, iconKind: 'wateringCan', roomAffinity: 'botanicalConservatory' },
  { id: 'mini_moon_orchid', name: 'Moonlight Crystal Orchid', category: 'botanical', seriesId: 'fairycoreMushroom', rarity: 'epic', surface: 'table', accentHex: '#A78BFA', secondaryHex: '#EDE9FE', cozyPoints: 38, iconKind: 'orchid', roomAffinity: 'botanicalConservatory' },

  // LIGHTING (8)
  { id: 'mini_mushroom_lamp', name: 'Glass Mushroom Lamp', category: 'lighting', seriesId: 'fairycoreMushroom', rarity: 'uncommon', surface: 'table', accentHex: '#E07A5F', secondaryHex: '#FFF4D4', cozyPoints: 22, iconKind: 'mushroomLamp', roomAffinity: 'starterLoft' },
  { id: 'mini_stained_lamp', name: 'Tiffany Stained Lamp', category: 'lighting', seriesId: 'grandCouture', rarity: 'rare', surface: 'table', accentHex: '#2B8A7E', secondaryHex: '#F4B942', cozyPoints: 28, iconKind: 'tiffanyLamp', roomAffinity: 'vinylLounge' },
  { id: 'mini_fairy_lights', name: 'Star String Garland', category: 'lighting', seriesId: 'spaceAge', rarity: 'common', surface: 'wall', accentHex: '#F5C451', secondaryHex: '#FFF8DC', cozyPoints: 16, iconKind: 'fairyLights', roomAffinity: 'rooftopTerrace' },
  { id: 'mini_brass_floor_lamp', name: 'Arched Brass Lamp', category: 'lighting', seriesId: 'grandCouture', rarity: 'uncommon', surface: 'floor', accentHex: '#D6A13C', secondaryHex: '#FEF3C7', cozyPoints: 20, iconKind: 'floorLamp', roomAffinity: 'vinylLounge' },
  { id: 'mini_candle_trio', name: 'Taper Brass Candelabra', category: 'lighting', seriesId: 'grandCouture', rarity: 'common', surface: 'table', accentHex: '#C9963A', secondaryHex: '#FDE68A', cozyPoints: 14, iconKind: 'candles', roomAffinity: 'boutiqueCloset' },
  { id: 'mini_neon_heart', name: 'Boutique Glow Sign', category: 'lighting', seriesId: 'nostalgia90s', rarity: 'rare', surface: 'wall', accentHex: '#EC4899', secondaryHex: '#FDE047', cozyPoints: 26, iconKind: 'glowSign', roomAffinity: 'vinylLounge' },
  { id: 'mini_paper_lantern', name: 'Paper Moon Lantern', category: 'lighting', seriesId: 'spaceAge', rarity: 'common', surface: 'wall', accentHex: '#F6E8CF', secondaryHex: '#D97706', cozyPoints: 14, iconKind: 'lantern', roomAffinity: 'rooftopTerrace' },
  { id: 'mini_chandelier', name: 'Crystal Mini Chandelier', category: 'lighting', seriesId: 'grandCouture', rarity: 'mythic', surface: 'wall', accentHex: '#F3C96B', secondaryHex: '#E0F2FE', cozyPoints: 50, iconKind: 'chandelier', roomAffinity: 'boutiqueCloset' },

  // BOUTIQUE & COLLECTIBLES (10)
  { id: 'mini_hatbox_stack', name: 'Stacked Ribbon Hatboxes', category: 'boutique', seriesId: 'kawaiiStreet', rarity: 'common', surface: 'floor', accentHex: '#BE185D', secondaryHex: '#F9E5EC', cozyPoints: 14, iconKind: 'hatboxStack', roomAffinity: 'boutiqueCloset' },
  { id: 'mini_dress_form', name: 'Tailor Dress Form', category: 'boutique', seriesId: 'kawaiiStreet', rarity: 'uncommon', surface: 'floor', accentHex: '#E5D3B8', secondaryHex: '#8B2635', cozyPoints: 22, iconKind: 'dressForm', roomAffinity: 'boutiqueCloset' },
  { id: 'mini_perfume_tray', name: 'Mini Perfume Bottles', category: 'boutique', seriesId: 'kawaiiStreet', rarity: 'common', surface: 'shelf', accentHex: '#EC4899', secondaryHex: '#FCD34D', cozyPoints: 14, iconKind: 'perfume', roomAffinity: 'boutiqueCloset' },
  { id: 'mini_designer_handbag', name: 'Micro Quilt Handbag', category: 'boutique', seriesId: 'kawaiiStreet', rarity: 'rare', surface: 'shelf', accentHex: '#8B2635', secondaryHex: '#E5B459', cozyPoints: 28, iconKind: 'microBag', roomAffinity: 'boutiqueCloset' },
  { id: 'mini_sneaker_box', name: 'Mini Collector Sneakers', category: 'boutique', seriesId: 'kawaiiStreet', rarity: 'uncommon', surface: 'floor', accentHex: '#2EC4B6', secondaryHex: '#F472B6', cozyPoints: 18, iconKind: 'miniSneaker', roomAffinity: 'boutiqueCloset' },
  { id: 'mini_sewing_machine', name: 'Clara’s Brass Sewing Rig', category: 'boutique', seriesId: 'grandCouture', rarity: 'epic', surface: 'table', accentHex: '#1E293B', secondaryHex: '#E5B459', cozyPoints: 40, iconKind: 'sewingMachine', roomAffinity: 'boutiqueCloset' },
  { id: 'mini_framed_art', name: 'Gold-Framed Cat Portrait', category: 'boutique', seriesId: 'grandCouture', rarity: 'common', surface: 'wall', accentHex: '#C9963A', secondaryHex: '#D98E4E', cozyPoints: 14, iconKind: 'framedArt', roomAffinity: 'starterLoft' },
  { id: 'mini_snow_globe', name: 'Boutique Snow Globe', category: 'boutique', seriesId: 'grandCouture', rarity: 'rare', surface: 'shelf', accentHex: '#60A5FA', secondaryHex: '#E5B459', cozyPoints: 26, iconKind: 'snowGlobe', roomAffinity: 'starterLoft' },
  { id: 'mini_jewel_bust', name: 'Velvet Necklace Bust', category: 'boutique', seriesId: 'kawaiiStreet', rarity: 'uncommon', surface: 'shelf', accentHex: '#4C1D4B', secondaryHex: '#F3C96B', cozyPoints: 20, iconKind: 'jewelBust', roomAffinity: 'boutiqueCloset' },
  { id: 'mini_clara_dollhouse', name: 'Tiny Dollhouse Inside Dollhouse', category: 'boutique', seriesId: 'spaceAge', rarity: 'mythic', surface: 'table', accentHex: '#9F2B40', secondaryHex: '#F3C96B', cozyPoints: 55, iconKind: 'miniDollhouse', roomAffinity: 'rooftopTerrace' },

  // VINTAGE TECH & HOBBY (8)
  { id: 'mini_record_player', name: 'Suitcase Turntable', category: 'vintageTech', seriesId: 'nostalgia90s', rarity: 'uncommon', surface: 'table', accentHex: '#26676C', secondaryHex: '#1E293B', cozyPoints: 22, iconKind: 'turntable', roomAffinity: 'vinylLounge' },
  { id: 'mini_vinyl_crate', name: 'Milk Crate of Records', category: 'vintageTech', seriesId: 'nostalgia90s', rarity: 'common', surface: 'floor', accentHex: '#D97706', secondaryHex: '#334155', cozyPoints: 14, iconKind: 'vinylCrate', roomAffinity: 'vinylLounge' },
  { id: 'mini_polaroid_cam', name: 'Instant Pastel Camera', category: 'vintageTech', seriesId: 'kawaiiStreet', rarity: 'common', surface: 'shelf', accentHex: '#E07A6B', secondaryHex: '#F8FAFC', cozyPoints: 14, iconKind: 'camera', roomAffinity: 'starterLoft' },
  { id: 'mini_typewriter', name: 'Mint Vintage Typewriter', category: 'vintageTech', seriesId: 'nostalgia90s', rarity: 'rare', surface: 'table', accentHex: '#4FA89B', secondaryHex: '#E2E8F0', cozyPoints: 28, iconKind: 'typewriter', roomAffinity: 'starterLoft' },
  { id: 'mini_retro_tv', name: 'Mini Rabbit-Ear TV', category: 'vintageTech', seriesId: 'nostalgia90s', rarity: 'uncommon', surface: 'table', accentHex: '#A66A3E', secondaryHex: '#94A3B8', cozyPoints: 20, iconKind: 'retroTv', roomAffinity: 'vinylLounge' },
  { id: 'mini_brass_telescope', name: 'Brass Stargazer Scope', category: 'vintageTech', seriesId: 'spaceAge', rarity: 'epic', surface: 'floor', accentHex: '#D49E3B', secondaryHex: '#1E3A5F', cozyPoints: 40, iconKind: 'telescope', roomAffinity: 'rooftopTerrace' },
  { id: 'mini_gumball_mini', name: 'Desktop Mini Gumball', category: 'vintageTech', seriesId: 'nostalgia90s', rarity: 'rare', surface: 'table', accentHex: '#DC2626', secondaryHex: '#FDE68A', cozyPoints: 28, iconKind: 'miniGumball', roomAffinity: 'vinylLounge' },
  { id: 'mini_arcade_cab', name: 'Tabletop Retro Arcade', category: 'vintageTech', seriesId: 'nostalgia90s', rarity: 'epic', surface: 'floor', accentHex: '#4F46E5', secondaryHex: '#F59E0B', cozyPoints: 40, iconKind: 'miniArcade', roomAffinity: 'vinylLounge' },
];

const MINI_BY_ID = new Map<string, MiniatureCatalogItem>(
  MINIATURE_CATALOG.map((m) => [m.id, m])
);

export function getMiniatureItem(miniId: string): MiniatureCatalogItem | undefined {
  return MINI_BY_ID.get(miniId);
}

export const MINI_SERIES_GRAND_PRIZE_ID: Partial<Record<CollectionId, string>> = {
  cozyCafe: 'mini_strawberry_cake',
  fairycoreMushroom: 'mini_moon_orchid',
  kawaiiStreet: 'mini_designer_handbag',
  nostalgia90s: 'mini_arcade_cab',
  grandCouture: 'mini_chandelier',
  spaceAge: 'mini_clara_dollhouse',
};

const MINI_GRAND_PRIZE_SET = new Set<string>(
  Object.values(MINI_SERIES_GRAND_PRIZE_ID).filter((v): v is string => Boolean(v))
);

export function isMiniSeriesGrandPrize(miniId: string): boolean {
  return MINI_GRAND_PRIZE_SET.has(miniId);
}

export function getMiniSeriesItems(seriesId: CollectionId): MiniatureCatalogItem[] {
  return MINIATURE_CATALOG.filter((m) => m.seriesId === seriesId);
}

export function getMiniSeriesRegularItems(seriesId: CollectionId): MiniatureCatalogItem[] {
  return MINIATURE_CATALOG.filter(
    (m) => m.seriesId === seriesId && !MINI_GRAND_PRIZE_SET.has(m.id)
  );
}

export function getMiniSeriesGrandPrizeItem(seriesId: CollectionId): MiniatureCatalogItem | null {
  const prizeId = MINI_SERIES_GRAND_PRIZE_ID[seriesId];
  return prizeId ? (getMiniatureItem(prizeId) ?? null) : null;
}

export const MINIATURE_SERIES_UNLOCK_LEVEL: Record<CollectionId, number> = {
  everydayBasics: 4,
  loungeIntimates: 4,
  cozyCafe: 4,
  fairycoreMushroom: 5,
  kawaiiStreet: 6,
  nostalgia90s: 7,
  grandCouture: 8,
  spaceAge: 9,
  witchyThrift: 8,
  thriftVault: 7,
};

export function getMiniSeriesUnlockLevel(seriesId: CollectionId): number {
  return MINIATURE_SERIES_UNLOCK_LEVEL[seriesId] ?? 4;
}

export function isMiniSeriesUnlocked(
  seriesId: CollectionId,
  studioLevel: number,
  discoveredMiniSet?: Set<string>
): boolean {
  if (studioLevel >= getMiniSeriesUnlockLevel(seriesId)) return true;
  if (discoveredMiniSet) {
    return getMiniSeriesItems(seriesId).some((m) => discoveredMiniSet.has(m.id));
  }
  return false;
}

export interface MiniSeriesCompletionInfo {
  seriesId: CollectionId;
  regularItems: MiniatureCatalogItem[];
  found: number;
  total: number;
  pct: number;
  isComplete: boolean;
  grandPrizeItem: MiniatureCatalogItem | null;
  isGrandPrizeClaimed: boolean;
}

export function getMiniSeriesCompletion(
  seriesId: CollectionId,
  discoveredMiniSet: Set<string>,
  claimedMiniGrandPrizeIds: CollectionId[] = []
): MiniSeriesCompletionInfo {
  const regularItems = getMiniSeriesRegularItems(seriesId);
  const found = regularItems.filter((m) => discoveredMiniSet.has(m.id)).length;
  const total = regularItems.length;
  const pct = total > 0 ? Math.round((found / total) * 100) : 0;
  const isComplete = total > 0 && found >= total;
  const grandPrizeItem = getMiniSeriesGrandPrizeItem(seriesId);
  const isGrandPrizeClaimed =
    claimedMiniGrandPrizeIds.includes(seriesId) ||
    Boolean(grandPrizeItem && discoveredMiniSet.has(grandPrizeItem.id));

  return {
    seriesId,
    regularItems,
    found,
    total,
    pct,
    isComplete,
    grandPrizeItem,
    isGrandPrizeClaimed,
  };
}

/**
 * Lightweight adapter so Dollhouse Miniatures plug natively into the exact same
 * FoilPackRipStage & series foil wrapper renderer used for clothing packs!
 */
export function miniatureToFoilCatalogAdapter(
  mini: MiniatureCatalogItem,
  owned?: OwnedMiniature
): { catalog: CatalogItem; ownedItem: OwnedItem } {
  const cardVariant = owned ? getMiniatureCardVariant(owned) : 'standard';
  const serialNumber = owned ? getMiniatureSerial(owned) : 42;
  const shader: CatalogItem['shader'] =
    cardVariant === 'goldPlated'
      ? 'goldLeaf'
      : cardVariant === 'holo'
        ? 'holographic'
        : cardVariant === 'reverseFoil'
          ? 'gloss'
          : 'none';

  const catalog: CatalogItem = {
    catalogId: mini.id,
    name: mini.name,
    category: 'trinket',
    silhouetteIndex: 0,
    silhouetteName: MINIATURE_CATEGORY_META[mini.category].label,
    prefixId: mini.seriesId,
    prefixName: MINIATURE_CATEGORY_META[mini.category].label,
    rarity: mini.rarity,
    rarityIndex: 60,
    weightLbs: 0.4,
    baseValue: mini.cozyPoints * 4,
    palette: {
      id: mini.id,
      name: mini.name,
      primary: mini.accentHex,
      secondary: mini.secondaryHex,
      accent: mini.accentHex,
      highlight: '#FFF8F0',
    },
    pattern: 'solid',
    sticker: 'none',
    shader,
    collectionId: mini.seriesId,
    flavorNote: `${MINIATURE_CATEGORY_META[mini.category].label} Miniature`,
    stats: {
      stylePower: mini.cozyPoints,
      luckBonus: 0,
      charmBonus: 0,
      coinBonus: 0,
      peekBonus: 0,
    },
    isDisplayOnly: true,
  };

  const ownedItem: OwnedItem = {
    instanceId: owned?.instanceId ?? `mini_preview_${mini.id}`,
    catalogId: mini.id,
    acquiredAt: owned?.acquiredAt ?? Date.now(),
    source: owned?.source ?? 'capsule',
    serialNumber,
    cardVariant,
    isFirstEdition: owned?.isFirstEdition ?? serialNumber <= 15,
    slabGrade: owned?.slabGrade,
  };

  return { catalog, ownedItem };
}

export function createOwnedMiniature(
  miniId: string,
  finish: MiniatureFinish,
  source: OwnedMiniature['source']
): OwnedMiniature {
  const cat = getMiniatureItem(miniId);
  const maxSerial =
    cat?.rarity === 'mythic'
      ? 100
      : cat?.rarity === 'epic'
        ? 250
        : cat?.rarity === 'rare'
          ? 500
          : 999;
  const serialNumber = 1 + Math.floor(Math.random() * maxSerial);
  const cardVariant = miniFinishToCardVariant(finish);
  return {
    instanceId: `mini_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    miniId,
    finish,
    cardVariant,
    serialNumber,
    isFirstEdition: serialNumber <= 15,
    acquiredAt: Date.now(),
    source,
  };
}

export function createStarterMiniatures(): OwnedMiniature[] {
  return [
    createOwnedMiniature('mini_velvet_armchair', 'standard', 'starter'),
    createOwnedMiniature('mini_tulip_vase', 'standard', 'starter'),
    createOwnedMiniature('mini_mushroom_lamp', 'standard', 'starter'),
  ];
}

export function createDefaultDollhouseState(starterMinis?: OwnedMiniature[]): DollhouseState {
  const rooms = {} as Record<DollhouseRoomId, DollhouseRoomState>;
  for (const def of DOLLHOUSE_ROOMS) {
    rooms[def.id] = {
      roomId: def.id,
      wallpaperId: def.defaultWallpaper,
      floorId: def.defaultFloor,
      lighting: def.defaultLighting,
      placed: [],
    };
  }
  if (starterMinis && starterMinis.length >= 2) {
    rooms.starterLoft.placed = [
      {
        instanceId: starterMinis[0].instanceId,
        miniId: starterMinis[0].miniId,
        finish: starterMinis[0].finish,
        xPct: 30,
        yPct: 74,
        scale: 'md',
        zIndex: 2,
      },
      {
        instanceId: starterMinis[1].instanceId,
        miniId: starterMinis[1].miniId,
        finish: starterMinis[1].finish,
        xPct: 72,
        yPct: 72,
        scale: 'md',
        zIndex: 3,
      },
    ];
  }
  return {
    unlockedRoomIds: ['starterLoft'],
    activeRoomId: 'starterLoft',
    rooms,
  };
}

export interface CapsuleSphereRoll {
  sphereTier: 'classic' | 'pastel' | 'goldChase';
  packUpgradeTier: 'standard' | 'epic' | 'mythic';
  seriesId: CollectionId;
  sphereColorHex: string;
  sphereAccentHex: string;
  minis: OwnedMiniature[];
  newlyDiscoveredMiniIds: string[];
}

export function rollCapsuleSphere(
  luckBonusPct: number,
  discoveredMiniIds: Set<string>,
  forceGold = false,
  targetSeriesId: CollectionId | 'any' = 'any'
): CapsuleSphereRoll {
  const luckScale = Math.max(0, Math.min(50, luckBonusPct)) / 100;
  const goldRoll = Math.random();
  const sphereTier: CapsuleSphereRoll['sphereTier'] =
    forceGold || goldRoll < 0.14 + luckScale * 0.32
      ? 'goldChase'
      : goldRoll < 0.52
        ? 'pastel'
        : 'classic';

  const packUpgradeTier: CapsuleSphereRoll['packUpgradeTier'] =
    sphereTier === 'goldChase' ? 'mythic' : sphereTier === 'pastel' ? 'epic' : 'standard';

  const chosenSeriesId: CollectionId =
    targetSeriesId !== 'any' && MINIATURE_SERIES_ORDER.includes(targetSeriesId)
      ? targetSeriesId
      : MINIATURE_SERIES_ORDER[Math.floor(Math.random() * MINIATURE_SERIES_ORDER.length)];

  const seriesScopedCatalog = (
    targetSeriesId !== 'any'
      ? MINIATURE_CATALOG.filter((m) => m.seriesId === chosenSeriesId)
      : MINIATURE_CATALOG
  ).filter((m) => !MINI_GRAND_PRIZE_SET.has(m.id));

  const count = sphereTier === 'goldChase' ? 3 : 2;
  const minis: OwnedMiniature[] = [];
  const newlyDiscoveredMiniIds: string[] = [];
  const sessionSeen = new Set(discoveredMiniIds);

  for (let i = 0; i < count; i++) {
    const rRoll = Math.random() - luckScale * 0.16 - (sphereTier === 'goldChase' ? 0.1 : 0);
    let rarity: Rarity = 'common';
    if (rRoll < 0.03) rarity = 'mythic';
    else if (rRoll < 0.11) rarity = 'epic';
    else if (rRoll < 0.28) rarity = 'rare';
    else if (rRoll < 0.6) rarity = 'uncommon';

    const rarityPool = seriesScopedCatalog.filter((m) => m.rarity === rarity);
    const fallbackPool = rarityPool.length > 0 ? rarityPool : seriesScopedCatalog;
    const missingPool = fallbackPool.filter((m) => !sessionSeen.has(m.id));
    const preferMissing = missingPool.length > 0 && Math.random() < 0.36 + luckScale * 0.4;
    const activePool = preferMissing ? missingPool : fallbackPool;
    const picked = activePool[Math.floor(Math.random() * activePool.length)];

    const fRoll =
      Math.random() -
      luckScale * 0.16 -
      (sphereTier === 'goldChase' && i === count - 1 ? 0.32 : 0);
    let finish: MiniatureFinish = 'standard';
    if (fRoll < 0.06) finish = 'gold';
    else if (fRoll < 0.15) finish = 'glow';
    else if (fRoll < 0.26) finish = 'flocked';

    if (!sessionSeen.has(picked.id)) {
      sessionSeen.add(picked.id);
      newlyDiscoveredMiniIds.push(picked.id);
    }

    minis.push(createOwnedMiniature(picked.id, finish, 'capsule'));
  }

  const palette =
    sphereTier === 'goldChase'
      ? { color: '#E5B44B', accent: '#FFF3C4' }
      : sphereTier === 'pastel'
        ? { color: '#EC8CB4', accent: '#FFE6F0' }
        : { color: '#42A89F', accent: '#CCFBF1' };

  const primarySeriesId =
    targetSeriesId !== 'any'
      ? chosenSeriesId
      : (getMiniatureItem(minis[minis.length - 1]?.miniId)?.seriesId ?? chosenSeriesId);

  return {
    sphereTier,
    packUpgradeTier,
    seriesId: primarySeriesId,
    sphereColorHex: palette.color,
    sphereAccentHex: palette.accent,
    minis,
    newlyDiscoveredMiniIds,
  };
}

export function getRoomUnlockStatus(
  roomDef: DollhouseRoomDef,
  unlockedRoomIds: DollhouseRoomId[],
  discoveredMiniCount: number,
  completedBingoLines: number
): {
  isUnlocked: boolean;
  canUnlockNow: boolean;
  miniProgressPct: number;
} {
  const isUnlocked = unlockedRoomIds.includes(roomDef.id);
  const meetsMinis = discoveredMiniCount >= roomDef.unlockMinisRequired;
  const meetsBingo =
    roomDef.unlockBingoLinesRequired > 0 &&
    completedBingoLines >= roomDef.unlockBingoLinesRequired;
  const canUnlockNow = !isUnlocked && (meetsMinis || meetsBingo);
  const miniProgressPct =
    roomDef.unlockMinisRequired > 0
      ? Math.min(100, Math.round((discoveredMiniCount / roomDef.unlockMinisRequired) * 100))
      : 100;
  return { isUnlocked, canUnlockNow, miniProgressPct };
}

export function computeDollhouseScore(dollhouse: DollhouseState): {
  totalCozyScore: number;
  totalPlacedCount: number;
  decoratedRoomsCount: number;
} {
  let totalCozyScore = 0;
  let totalPlacedCount = 0;
  let decoratedRoomsCount = 0;

  for (const roomId of dollhouse.unlockedRoomIds) {
    const room = dollhouse.rooms[roomId];
    if (!room) continue;
    if (room.placed.length > 0) decoratedRoomsCount += 1;
    totalPlacedCount += room.placed.length;
    const seenKinds = new Set<string>();
    for (const p of room.placed) {
      const cat = getMiniatureItem(p.miniId);
      if (!cat) continue;
      const finishBonus = MINIATURE_FINISH_META[p.finish]?.bonusPts ?? 0;
      const affinityBonus = cat.roomAffinity === roomId ? 6 : 0;
      const varietyBonus = seenKinds.has(cat.id) ? 0 : 4;
      seenKinds.add(cat.id);
      totalCozyScore += cat.cozyPoints + finishBonus + affinityBonus + varietyBonus;
    }
  }

  return { totalCozyScore, totalPlacedCount, decoratedRoomsCount };
}
