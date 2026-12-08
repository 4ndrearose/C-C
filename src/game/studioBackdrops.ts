import { RoomThemeId, StudioLightingRig, StudioStageEffect } from './types';

export interface StudioBackdropDef {
  id: RoomThemeId;
  label: string;
  group: 'pastel' | 'dark' | 'scenic';
  unlockLevel: number;
  buyCost?: number; // If defined, can be purchased with coins (or bought once level is reached)
  requiresPurchase?: boolean; // True for coin-exclusive boutique backdrops
  isDark?: boolean;
  /** CSS gradient background for Lv.1 Pastels or layered art-directed backdrops */
  cssBackground?: string;
  /** Optional illustrated image path */
  imageSrc?: string;
  imageFilter?: string;
  swatchColor: string;
  subtitle: string;
}

export const STUDIO_FEATURE_LEVELS = {
  autoSpin: 3,
  lightingRigs: 5,
  stageParticles: 9,
  lookbookSnapshot: 12,
} as const;

export const STUDIO_BACKDROPS: StudioBackdropDef[] = [
  // =========================================================================
  // LEVEL 1: 6 SOFT PASTEL STUDIO GRADIENT BACKDROPS (FREE AT START!)
  // =========================================================================
  {
    id: 'color_cream',
    label: 'Alabaster Studio',
    group: 'pastel',
    unlockLevel: 0,
    swatchColor: '#E2E8F0',
    subtitle: 'Neutral alabaster & cool slate studio sweep',
    cssBackground:
      'radial-gradient(ellipse 85% 68% at 50% 34%, #FFFFFF 0%, #EEF2F6 54%, #D8E0EA 100%)',
  },
  {
    id: 'color_lavender',
    label: 'Lavender Milk',
    group: 'pastel',
    unlockLevel: 0,
    swatchColor: '#E5DCFA',
    subtitle: 'Soft lilac studio cyclorama',
    cssBackground:
      'radial-gradient(ellipse 85% 68% at 50% 34%, #FAF8FF 0%, #ECE5FC 54%, #D9CCF4 100%)',
  },
  {
    id: 'color_sage',
    label: 'Matcha Mist',
    group: 'pastel',
    unlockLevel: 0,
    swatchColor: '#DCECE2',
    subtitle: 'Botanical celadon studio wash',
    cssBackground:
      'radial-gradient(ellipse 85% 68% at 50% 34%, #F7FCF8 0%, #E3F0E7 54%, #CBE0D2 100%)',
  },
  {
    id: 'color_peach',
    label: 'Peach Sorbet',
    group: 'pastel',
    unlockLevel: 0,
    swatchColor: '#FDE2D2',
    subtitle: 'Apricot glow dressing wall',
    cssBackground:
      'radial-gradient(ellipse 85% 68% at 50% 34%, #FFFBF7 0%, #FDE9DC 54%, #F4CEB8 100%)',
  },
  {
    id: 'color_sky',
    label: 'Sky Cloud',
    group: 'pastel',
    unlockLevel: 0,
    swatchColor: '#D9ECFA',
    subtitle: 'Airy porcelain daylight blue',
    cssBackground:
      'radial-gradient(ellipse 85% 68% at 50% 34%, #F8FCFF 0%, #E1F0FB 54%, #C5DEF5 100%)',
  },
  {
    id: 'color_rose',
    label: 'Cool Mist',
    group: 'pastel',
    unlockLevel: 0,
    swatchColor: '#CBD5E1',
    subtitle: 'Crisp mineral slate studio backdrop',
    cssBackground:
      'radial-gradient(ellipse 85% 68% at 50% 34%, #F8FAFC 0%, #E2E8F0 54%, #CBD5E1 100%)',
  },

  // =========================================================================
  // LEVEL 1: 6 RICH DARK STUDIO VELVET BACKDROPS (FREE AT START!)
  // =========================================================================
  {
    id: 'color_obsidian',
    label: 'Obsidian Velvet',
    group: 'dark',
    unlockLevel: 0,
    isDark: true,
    swatchColor: '#262330',
    subtitle: 'Smoky charcoal editorial cyclorama',
    cssBackground:
      'radial-gradient(ellipse 85% 68% at 50% 34%, #3A3547 0%, #23202C 54%, #13111A 100%)',
  },
  {
    id: 'color_midnight',
    label: 'Midnight Indigo',
    group: 'dark',
    unlockLevel: 0,
    isDark: true,
    swatchColor: '#1E2A4A',
    subtitle: 'Deep sapphire & twilight runway sweep',
    cssBackground:
      'radial-gradient(ellipse 85% 68% at 50% 34%, #2F4070 0%, #1B2545 54%, #0E1429 100%)',
  },
  {
    id: 'color_plum',
    label: 'Noir Plum',
    group: 'dark',
    unlockLevel: 0,
    isDark: true,
    swatchColor: '#3B1F3F',
    subtitle: 'Sumptuous aubergine velvet wall',
    cssBackground:
      'radial-gradient(ellipse 85% 68% at 50% 34%, #532B59 0%, #311936 54%, #1B0D1F 100%)',
  },
  {
    id: 'color_emerald',
    label: 'Deep Emerald',
    group: 'dark',
    unlockLevel: 0,
    isDark: true,
    swatchColor: '#153830',
    subtitle: 'Moody botanical jade studio backdrop',
    cssBackground:
      'radial-gradient(ellipse 85% 68% at 50% 34%, #225448 0%, #14362E 54%, #0B1F1A 100%)',
  },
  {
    id: 'color_espresso',
    label: 'Espresso Silk',
    group: 'dark',
    unlockLevel: 0,
    isDark: true,
    swatchColor: '#38251E',
    subtitle: 'Warm dark cocoa & bronze studio',
    cssBackground:
      'radial-gradient(ellipse 85% 68% at 50% 34%, #52382E 0%, #32211B 54%, #1C120F 100%)',
  },
  {
    id: 'color_crimson',
    label: 'Velvet Ruby',
    group: 'dark',
    unlockLevel: 0,
    isDark: true,
    swatchColor: '#451A28',
    subtitle: 'Couture oxblood & burgundy sweep',
    cssBackground:
      'radial-gradient(ellipse 85% 68% at 50% 34%, #632639 0%, #3D1623 54%, #220B13 100%)',
  },

  // =========================================================================
  // PROGRESSIVE LEVEL-UNLOCKED & COIN-BUYABLE SCENIC BACKDROPS
  // =========================================================================
  {
    id: 'sunlitOak',
    label: 'Boutique Studio',
    group: 'scenic',
    unlockLevel: 2,
    buyCost: 120,
    swatchColor: '#E9D5C3',
    subtitle: 'Sunlit oak atelier & brass racks',
    imageSrc: '/src/assets/images/boutique_studio_stage_1796429000684.jpg',
  },
  {
    id: 'sakuraTerrace',
    label: 'Sakura Terrace',
    group: 'scenic',
    unlockLevel: 3,
    buyCost: 180,
    swatchColor: '#F9C6D6',
    subtitle: 'Blossom balcony in spring light',
    imageSrc: '/src/assets/images/avatar_bg_sakura_terrace_1796430320020.jpg',
  },
  {
    id: 'parisianLoft',
    label: 'Parisian Loft',
    group: 'scenic',
    unlockLevel: 5,
    buyCost: 260,
    swatchColor: '#DFD2C8',
    subtitle: 'Haussmann tall windows & herringbone',
    imageSrc: '/src/assets/images/avatar_bg_parisian_loft_1796430320325.jpg',
  },
  {
    id: 'zenBambooGarden',
    label: 'Zen Bamboo Garden',
    group: 'scenic',
    unlockLevel: 7,
    buyCost: 320,
    requiresPurchase: true,
    swatchColor: '#6EA482',
    subtitle: 'Misty jade veranda & bamboo grove',
    imageSrc: '/src/assets/images/avatar_bg_zen_bamboo.jpg',
  },
  {
    id: 'goldenSkyline',
    label: 'Golden Skyline',
    group: 'scenic',
    unlockLevel: 7,
    buyCost: 360,
    requiresPurchase: true,
    swatchColor: '#F59E0B',
    subtitle: 'Amber sunset penthouse panorama',
    imageSrc: '/src/assets/images/avatar_bg_golden_skyline.jpg',
  },
  {
    id: 'cozyBedroom',
    label: 'Canopy Bedroom',
    group: 'scenic',
    unlockLevel: 9,
    buyCost: 420,
    swatchColor: '#EBD3E6',
    subtitle: 'Silk sheer drapes & vanity lamps',
    imageSrc: '/src/assets/images/avatar_bg_cozy_bedroom_1796430322003.jpg',
  },
  {
    id: 'dreamyRooftop',
    label: 'Twilight Rooftop',
    group: 'scenic',
    unlockLevel: 12,
    buyCost: 520,
    isDark: true,
    swatchColor: '#4338CA',
    subtitle: 'Indigo evening lanterns & skyline',
    imageSrc: '/src/assets/images/avatar_bg_dreamy_rooftop_1796430321278.jpg',
  },
  {
    id: 'midnightStudy',
    label: 'Midnight Velvet',
    group: 'scenic',
    unlockLevel: 15,
    buyCost: 640,
    isDark: true,
    swatchColor: '#312E59',
    subtitle: 'Velvet salon & candlelight glow',
    imageSrc: '/src/assets/images/fitting_room_night_bg_1796426401548.jpg',
  },
  {
    id: 'starlightObservatory',
    label: 'Starlight Observatory',
    group: 'scenic',
    unlockLevel: 18,
    buyCost: 780,
    requiresPurchase: true,
    isDark: true,
    swatchColor: '#1E1B4B',
    subtitle: 'Celestial brass dome & nebula sky',
    cssBackground:
      'radial-gradient(circle at 50% 24%, #3B2F70 0%, #1C173B 46%, #0D0B1F 100%)',
  },
];

export const LIGHTING_RIG_OPTIONS: {
  id: StudioLightingRig;
  label: string;
  swatch: string;
}[] = [
  { id: 'daylight', label: 'Daylight', swatch: '#FFF8EC' },
  { id: 'goldenHour', label: 'Golden Hour', swatch: '#FBBF24' },
  { id: 'runwayRim', label: 'Runway Rim', swatch: '#67E8F9' },
  { id: 'moonlit', label: 'Moonlit', swatch: '#A78BFA' },
];

export const STAGE_EFFECT_OPTIONS: {
  id: StudioStageEffect;
  label: string;
}[] = [
  { id: 'none', label: 'Off' },
  { id: 'petals', label: 'Petals' },
  { id: 'goldDust', label: 'Gold Dust' },
  { id: 'stardust', label: 'Stardust' },
  { id: 'mist', label: 'Soft Mist' },
];

export function getStudioBackdrop(id: RoomThemeId): StudioBackdropDef {
  return STUDIO_BACKDROPS.find((b) => b.id === id) ?? STUDIO_BACKDROPS[0];
}

export function isBackdropUnlocked(
  def: StudioBackdropDef,
  currentLevel: number,
  ownedBackdropIds: RoomThemeId[]
): boolean {
  if (ownedBackdropIds.includes(def.id)) return true;
  if (def.requiresPurchase) return false;
  return currentLevel >= def.unlockLevel;
}

export function canBuyBackdrop(
  def: StudioBackdropDef,
  currentLevel: number,
  ownedBackdropIds: RoomThemeId[]
): boolean {
  if (isBackdropUnlocked(def, currentLevel, ownedBackdropIds)) return false;
  if (!def.buyCost) return false;
  if (def.requiresPurchase) {
    return currentLevel >= def.unlockLevel;
  }
  return true; // Level-unlocked scenic backdrops can also be bought early with coins!
}
