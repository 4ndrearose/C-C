import { WIG_CATALOG, WigDef } from './incentivesEngine';
import { registerExternalCatalogItems } from './itemEngine';
import {
  SALON_BLUSH_STYLES,
  SALON_BROWS,
  SALON_CONTACT_LENSES,
  SALON_EYE_COLORS,
  SALON_EYE_MAKEUP,
  SALON_FACE_ART,
  SALON_HAIR_DYES,
  SALON_HAIR_TECHNIQUES,
  SALON_LASHES,
  SALON_LIP_OVERLAYS,
  SALON_LIP_SHADES,
  SALON_LIP_SHAPES,
  SALON_NAILS,
  SALON_NOSES,
  SalonOptionDef,
} from './salonCatalog';
import {
  AvatarLook,
  CatalogItem,
  CollectionId,
  ColorPalette,
  Rarity,
  ShaderEffect,
} from './types';

const ALL_COLLECTIONS: CollectionId[] = [
  'fairycoreMushroom',
  'cozyCafe',
  'nostalgia90s',
  'kawaiiStreet',
  'spaceAge',
  'witchyThrift',
  'grandCouture',
];

function hashText(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function rarityToIndex(rarity: Rarity, seed: number): number {
  if (rarity === 'common') return 42 + (seed % 25);
  if (rarity === 'uncommon') return 72 + (seed % 12);
  if (rarity === 'rare') return 86 + (seed % 8);
  if (rarity === 'epic') return 94 + (seed % 5);
  return 99 + (seed % 3);
}

function rarityToShader(rarity: Rarity): ShaderEffect {
  if (rarity === 'mythic') return 'holographic';
  if (rarity === 'epic') return 'goldLeaf';
  if (rarity === 'rare' || rarity === 'uncommon') return 'gloss';
  return 'none';
}

function makePalette(id: string, name: string, primary?: string, secondary?: string): ColorPalette {
  const p = primary || '#D95D87';
  const s = secondary || '#FCE7F3';
  return {
    id,
    name,
    primary: p,
    secondary: s,
    accent: '#2B1C26',
    highlight: '#FFF8FB',
  };
}

interface ThemeAssignment {
  collectionId: CollectionId;
  prefixId: string;
  prefixName: string;
}

const WIG_THEME_MAP: Record<string, ThemeAssignment> = {
  woodland_curtain_waves: {
    collectionId: 'fairycoreMushroom',
    prefixId: 'victorianLace',
    prefixName: 'Woodland',
  },
  honeysuckle_floor_silk: {
    collectionId: 'fairycoreMushroom',
    prefixId: 'victorianLace',
    prefixName: 'Fairycore',
  },
  twin_braids: {
    collectionId: 'fairycoreMushroom',
    prefixId: 'victorianLace',
    prefixName: 'Boho',
  },
  french_claw_updo: {
    collectionId: 'cozyCafe',
    prefixId: 'cozy',
    prefixName: 'Café',
  },
  butterfly_wolf_cut: {
    collectionId: 'cozyCafe',
    prefixId: 'cozy',
    prefixName: 'Salon',
  },
  y2k_split_bob: {
    collectionId: 'nostalgia90s',
    prefixId: '90s',
    prefixName: 'Y2K',
  },
  y2k_spiky_buns: {
    collectionId: 'nostalgia90s',
    prefixId: '90s',
    prefixName: 'Y2K',
  },
  space_puffs: {
    collectionId: 'nostalgia90s',
    prefixId: '90s',
    prefixName: 'Retro',
  },
  sakura_hime_twin_buns: {
    collectionId: 'kawaiiStreet',
    prefixId: 'sakura',
    prefixName: 'Sakura',
  },
  coquette_half_up: {
    collectionId: 'kawaiiStreet',
    prefixId: 'sakura',
    prefixName: 'Coquette',
  },
  hime_cut: {
    collectionId: 'kawaiiStreet',
    prefixId: 'sakura',
    prefixName: 'Harajuku',
  },
  high_ponytail: {
    collectionId: 'kawaiiStreet',
    prefixId: 'pastel',
    prefixName: 'Glam',
  },
  prism_crimp: {
    collectionId: 'spaceAge',
    prefixId: 'astroHolo',
    prefixName: 'Prism',
  },
  starlight_celestial_cascade: {
    collectionId: 'spaceAge',
    prefixId: 'astroHolo',
    prefixName: 'Celestial',
  },
  victorian_ringlets: {
    collectionId: 'witchyThrift',
    prefixId: 'victorianLace',
    prefixName: 'Victorian',
  },
  goddess_box_braids: {
    collectionId: 'witchyThrift',
    prefixId: 'haunted',
    prefixName: 'Couture',
  },
  porcelain_ribbon_twin_braids: {
    collectionId: 'grandCouture',
    prefixId: 'porcelain',
    prefixName: 'Porcelain',
  },
  frost_velvet_glacier_waves: {
    collectionId: 'grandCouture',
    prefixId: 'stainedGlass',
    prefixName: 'Glacier',
  },
  mermaid_waves: {
    collectionId: 'grandCouture',
    prefixId: 'gilded',
    prefixName: 'Runway',
  },
  curly_taper: {
    collectionId: 'cozyCafe',
    prefixId: 'cozy',
    prefixName: 'Studio',
  },
  skater_shag: {
    collectionId: 'nostalgia90s',
    prefixId: '90s',
    prefixName: 'Skater',
  },
  styled_quiff: {
    collectionId: 'grandCouture',
    prefixId: 'vintage',
    prefixName: 'Editorial',
  },
  short_twist_locs: {
    collectionId: 'nostalgia90s',
    prefixId: '90s',
    prefixName: 'Street',
  },
  spiky_street_crop: {
    collectionId: 'spaceAge',
    prefixId: 'atomic',
    prefixName: 'Cyber',
  },
};

function assignBeautyTheme(opt: SalonOptionDef): ThemeAssignment {
  const text = `${opt.unlockId} ${opt.label} ${opt.description}`.toLowerCase();

  if (text.includes('porcelain') || text.includes('cobalt') || text.includes('china')) {
    return { collectionId: 'grandCouture', prefixId: 'porcelain', prefixName: 'Porcelain' };
  }
  if (
    text.includes('sakura') ||
    text.includes('coquette') ||
    text.includes('doll') ||
    text.includes('harajuku') ||
    text.includes('k-beauty') ||
    text.includes('igari') ||
    text.includes('manga') ||
    text.includes('heart') ||
    text.includes('pastel') ||
    text.includes('bubblegum') ||
    text.includes('peach') ||
    text.includes('rose quartz')
  ) {
    return { collectionId: 'kawaiiStreet', prefixId: 'sakura', prefixName: 'Sakura' };
  }
  if (
    text.includes('fairy') ||
    text.includes('woodland') ||
    text.includes('moss') ||
    text.includes('wildflower') ||
    text.includes('freckle') ||
    text.includes('butterfly') ||
    text.includes('pixie') ||
    text.includes('matcha') ||
    text.includes('buttercup')
  ) {
    return { collectionId: 'fairycoreMushroom', prefixId: 'victorianLace', prefixName: 'Woodland' };
  }
  if (
    text.includes('cyber') ||
    text.includes('holo') ||
    text.includes('galaxy') ||
    text.includes('starlight') ||
    text.includes('star') ||
    text.includes('celestial') ||
    text.includes('aurora') ||
    text.includes('glacier') ||
    text.includes('sky ice') ||
    text.includes('silver') ||
    text.includes('moonstone') ||
    text.includes('chrome') ||
    text.includes('ringlight')
  ) {
    return { collectionId: 'spaceAge', prefixId: 'astroHolo', prefixName: 'Cosmic' };
  }
  if (
    text.includes('tiffany') ||
    text.includes('emerald') ||
    text.includes('ruby') ||
    text.includes('garnet') ||
    text.includes('amethyst')
  ) {
    return { collectionId: 'witchyThrift', prefixId: 'stainedGlass', prefixName: 'Jewel' };
  }
  if (
    text.includes('vamp') ||
    text.includes('goth') ||
    text.includes('noir') ||
    text.includes('fang') ||
    text.includes('cat-slit') ||
    text.includes('midnight') ||
    text.includes('burgundy') ||
    text.includes('black cherry') ||
    text.includes('smoky') ||
    text.includes('septum') ||
    text.includes('pierc')
  ) {
    return { collectionId: 'witchyThrift', prefixId: 'haunted', prefixName: 'Nocturne' };
  }
  if (
    text.includes('90s') ||
    text.includes('y2k') ||
    text.includes('slit') ||
    text.includes('split') ||
    text.includes('money-piece') ||
    text.includes('frost') ||
    text.includes('juicy') ||
    text.includes('dermal')
  ) {
    return { collectionId: 'nostalgia90s', prefixId: '90s', prefixName: '90s' };
  }
  if (
    text.includes('copper') ||
    text.includes('cocoa') ||
    text.includes('mocha') ||
    text.includes('terracotta') ||
    text.includes('fox') ||
    text.includes('sun-kissed') ||
    text.includes('french') ||
    text.includes('beauty mark') ||
    text.includes('cherry')
  ) {
    return { collectionId: 'cozyCafe', prefixId: 'cozy', prefixName: 'Atelier' };
  }
  if (
    text.includes('gold') ||
    text.includes('pearl') ||
    text.includes('champagne') ||
    text.includes('platinum') ||
    text.includes('runway') ||
    text.includes('couture') ||
    text.includes('editorial') ||
    text.includes('crimson') ||
    text.includes('snatched')
  ) {
    return { collectionId: 'grandCouture', prefixId: 'gilded', prefixName: 'Couture' };
  }

  const fallbackCol = ALL_COLLECTIONS[hashText(opt.unlockId) % ALL_COLLECTIONS.length];
  return { collectionId: fallbackCol, prefixId: 'salon', prefixName: 'Salon' };
}

export function getSalonCatalogIdForWig(wigId: string): string {
  return `salon_wig_${wigId}`;
}

export function getSalonCatalogIdForBeauty(unlockId: string): string {
  return `salon_beauty_${unlockId}`;
}

function wigToCatalogItem(wig: WigDef): CatalogItem {
  const catalogId = getSalonCatalogIdForWig(wig.id);
  const seed = hashText(catalogId);
  const theme = WIG_THEME_MAP[wig.id] ?? {
    collectionId: ALL_COLLECTIONS[seed % ALL_COLLECTIONS.length],
    prefixId: 'salon',
    prefixName: 'Salon',
  };

  return {
    catalogId,
    name: wig.name,
    category: 'hair',
    silhouetteIndex: wig.styleIndex % 6,
    silhouetteName: 'Salon Hairstyle',
    prefixId: theme.prefixId,
    prefixName: theme.prefixName,
    rarity: wig.rarity,
    rarityIndex: rarityToIndex(wig.rarity, seed),
    weightLbs: 0.4,
    baseValue: Math.max(45, Math.round(wig.cost * 0.85)),
    palette: makePalette(`wig_${wig.id}`, wig.name, wig.signatureColor, wig.secondaryColor),
    pattern: 'solid',
    sticker: 'none',
    shader: rarityToShader(wig.rarity),
    collectionId: theme.collectionId,
    flavorNote: `${wig.description} Unlocks permanently in your Hair Salon!`,
    stats: {
      stylePower: Math.max(10, wig.styleBonus),
      luckBonus: wig.luckBonus,
      charmBonus: wig.haggleBonus,
      coinBonus: wig.coinBonus,
      peekBonus: wig.rarity === 'mythic' ? 1 : 0,
    },
    salonRef: {
      kind: 'wig',
      wigId: wig.id,
      swatch: wig.signatureColor,
      swatchSecondary: wig.secondaryColor,
    },
  };
}

interface BeautyGroupConfig {
  beautyKind: string;
  silhouetteName: string;
  lookField: keyof AvatarLook;
  items: SalonOptionDef[];
}

const BEAUTY_GROUPS: BeautyGroupConfig[] = [
  { beautyKind: 'hairDye', silhouetteName: 'Hair Dye Elixir', lookField: 'hairColor', items: SALON_HAIR_DYES },
  { beautyKind: 'hairTechnique', silhouetteName: 'Hair Finish', lookField: 'hairTechnique', items: SALON_HAIR_TECHNIQUES },
  { beautyKind: 'eyeColor', silhouetteName: 'Iris Shade', lookField: 'eyeColor', items: SALON_EYE_COLORS },
  { beautyKind: 'contactLens', silhouetteName: 'Contact Lenses', lookField: 'contactStyle', items: SALON_CONTACT_LENSES },
  { beautyKind: 'eyeMakeup', silhouetteName: 'Eye Palette', lookField: 'makeupStyle', items: SALON_EYE_MAKEUP },
  { beautyKind: 'lash', silhouetteName: 'Boutique Lashes', lookField: 'lashStyle', items: SALON_LASHES },
  { beautyKind: 'brow', silhouetteName: 'Brow Sculpt', lookField: 'browStyle', items: SALON_BROWS },
  { beautyKind: 'nose', silhouetteName: 'Nose Styling', lookField: 'noseStyle', items: SALON_NOSES },
  { beautyKind: 'lipShape', silhouetteName: 'Lip Contour', lookField: 'lipShape', items: SALON_LIP_SHAPES },
  { beautyKind: 'lipBase', silhouetteName: 'Lip Shade', lookField: 'lipBase', items: SALON_LIP_SHADES },
  { beautyKind: 'lipOverlay', silhouetteName: 'Lip Gloss', lookField: 'lipOverlay', items: SALON_LIP_OVERLAYS },
  { beautyKind: 'blush', silhouetteName: 'Blush Compact', lookField: 'blushStyle', items: SALON_BLUSH_STYLES },
  { beautyKind: 'faceArt', silhouetteName: 'Face Art & Gems', lookField: 'faceAccent', items: SALON_FACE_ART },
  { beautyKind: 'nail', silhouetteName: 'Nail Set', lookField: 'nailStyle', items: SALON_NAILS },
];

function beautyToCatalogItem(opt: SalonOptionDef, group: BeautyGroupConfig): CatalogItem {
  const catalogId = getSalonCatalogIdForBeauty(opt.unlockId);
  const seed = hashText(catalogId);
  const theme = assignBeautyTheme(opt);

  return {
    catalogId,
    name: opt.label,
    category: 'beauty',
    silhouetteIndex: seed % 6,
    silhouetteName: group.silhouetteName,
    prefixId: theme.prefixId,
    prefixName: theme.prefixName,
    rarity: opt.rarity,
    rarityIndex: rarityToIndex(opt.rarity, seed),
    weightLbs: 0.2,
    baseValue: Math.max(30, Math.round(opt.cost * 0.8)),
    palette: makePalette(`beauty_${opt.unlockId}`, opt.label, opt.swatch, opt.swatchSecondary),
    pattern: 'solid',
    sticker: 'none',
    shader: rarityToShader(opt.rarity),
    collectionId: theme.collectionId,
    flavorNote: `${opt.description} Unlocks permanently in your Beauty Salon!`,
    stats: {
      stylePower: Math.max(5, opt.styleBonus),
      luckBonus: opt.luckBonus,
      charmBonus: opt.haggleBonus,
      coinBonus: opt.coinBonus,
      peekBonus: 0,
    },
    salonRef: {
      kind: 'beauty',
      beautyUnlockId: opt.unlockId,
      beautyKind: group.beautyKind,
      beautyValue: opt.value,
      lookField: group.lookField,
      swatch: opt.swatch,
      swatchSecondary: opt.swatchSecondary,
    },
  };
}

let isRegistered = false;
let cachedSalonCatalogItems: CatalogItem[] = [];

export function getAllSalonCatalogItems(): CatalogItem[] {
  ensureSalonCatalogRegistered();
  return cachedSalonCatalogItems;
}

/**
 * Registers all unlockable Salon hairstyles & beauty/makeup items into the main
 * Catalog and themed Collections so they drop naturally from Mystery Boxes,
 * Collection Grabs, Thrift Shelves, Auctions, Flea Market, and Daily Spins.
 */
export function ensureSalonCatalogRegistered(): number {
  if (isRegistered) return 0;
  isRegistered = true;

  const items: CatalogItem[] = [];

  for (const wig of WIG_CATALOG) {
    if (wig.cost <= 0) continue; // Skip starter default wig so every box pull is an exciting unlock
    items.push(wigToCatalogItem(wig));
  }

  for (const group of BEAUTY_GROUPS) {
    for (const opt of group.items) {
      if (opt.cost <= 0) continue; // Skip free starter defaults
      items.push(beautyToCatalogItem(opt, group));
    }
  }

  cachedSalonCatalogItems = items;
  return registerExternalCatalogItems(items);
}
