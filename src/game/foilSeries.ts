import { BlindBoxTier, CatalogItem, CollectionId, Rarity } from './types';

export type FoilPatternKind =
  | 'botanical'
  | 'plaid'
  | 'arcade'
  | 'ribbons'
  | 'orbit'
  | 'celestial'
  | 'brocade'
  | 'porcelain'
  | 'mosaic'
  | 'vanity';

export interface DeterministicFoilSeries {
  id: string;
  seriesCode: string;
  seriesTitle: string;
  editionTag: string;
  chaseOddsLabel: string;
  /** Primary metallic foil gradient for the pouch wrapper & card back */
  wrapperGradient: string;
  /** Foil edge rim gradient */
  rimGradient: string;
  /** Heat-seal crimp ridge background */
  crimpBg: string;
  /** Primary highlight accent hex */
  accentHex: string;
  /** Secondary foil accent hex */
  secondaryHex: string;
  /** Ink/contrast text color on light badges */
  inkHex: string;
  /** Graphic foil texture pattern */
  patternKind: FoilPatternKind;
  /** Simple iconic emblem SVG motif key */
  crestKind:
    | 'hanger'
    | 'mushroom'
    | 'teacup'
    | 'bolt'
    | 'bow'
    | 'planet'
    | 'moon'
    | 'crown'
    | 'blossom'
    | 'vase'
    | 'diamond'
    | 'mirror';
  /** Optional subtle photographic foil texture base (blended softly with series foil) */
  textureSrc?: string;
}

export const COLLECTION_SERIES: Record<CollectionId, DeterministicFoilSeries> = {
  everydayBasics: {
    id: 'series_00_basics',
    seriesCode: 'BASICS',
    seriesTitle: 'Everyday Basics',
    editionTag: 'PLAIN ESSENTIALS',
    chaseOddsLabel: 'COMMON + RARE',
    wrapperGradient: 'linear-gradient(150deg, #4E4742 0%, #7A7068 46%, #453F3A 82%, #2B2724 100%)',
    rimGradient: 'linear-gradient(135deg, #F7F3ED 0%, #CFC4B6 50%, #9E9184 100%)',
    crimpBg:
      'repeating-linear-gradient(90deg, rgba(247,243,237,0.45) 0px, rgba(247,243,237,0.45) 2px, rgba(69,63,58,0.58) 2px, rgba(69,63,58,0.58) 5px)',
    accentHex: '#E5DCCF',
    secondaryHex: '#FAF6F0',
    inkHex: '#2B2724',
    patternKind: 'plaid',
    crestKind: 'hanger',
  },
  loungeIntimates: {
    id: 'series_intimates',
    seriesCode: 'INTIMATES',
    seriesTitle: 'Underwear & Lounge',
    editionTag: 'SILK LACE FOIL',
    chaseOddsLabel: '1:16 SILK CHASE',
    wrapperGradient: 'linear-gradient(150deg, #5C283F 0%, #B45A7E 45%, #6A2E4B 80%, #331624 100%)',
    rimGradient: 'linear-gradient(135deg, #FFF3F7 0%, #F2B1C8 48%, #EAD4B3 100%)',
    crimpBg:
      'repeating-linear-gradient(90deg, rgba(255,243,247,0.5) 0px, rgba(255,243,247,0.5) 2px, rgba(92,40,63,0.58) 2px, rgba(92,40,63,0.58) 5px)',
    accentHex: '#F7C2D5',
    secondaryHex: '#FFF4F7',
    inkHex: '#3A1727',
    patternKind: 'ribbons',
    crestKind: 'bow',
  },
  fairycoreMushroom: {
    id: 'series_01_woodland',
    seriesCode: 'SERIES 01',
    seriesTitle: 'Fairycore Woodland',
    editionTag: 'BOTANICAL FOIL',
    chaseOddsLabel: '1:18 SECRET',
    wrapperGradient: 'linear-gradient(150deg, #214034 0%, #34634D 44%, #1A2F27 78%, #3B2835 100%)',
    rimGradient: 'linear-gradient(135deg, #D9F2E1 0%, #52B788 45%, #E8A5B8 100%)',
    crimpBg:
      'repeating-linear-gradient(90deg, rgba(217,242,225,0.45) 0px, rgba(217,242,225,0.45) 2px, rgba(20,44,34,0.58) 2px, rgba(20,44,34,0.58) 5px)',
    accentHex: '#6EC9A1',
    secondaryHex: '#F0B6C8',
    inkHex: '#182C23',
    patternKind: 'botanical',
    crestKind: 'mushroom',
  },
  cozyCafe: {
    id: 'series_02_cafe',
    seriesCode: 'SERIES 02',
    seriesTitle: 'Cozy Café',
    editionTag: 'SATIN ESPRESSO',
    chaseOddsLabel: '1:15 SECRET',
    wrapperGradient: 'linear-gradient(150deg, #4B2E26 0%, #824B3B 46%, #3A221C 82%, #261613 100%)',
    rimGradient: 'linear-gradient(135deg, #FCEAD4 0%, #DF946D 48%, #C87B55 100%)',
    crimpBg:
      'repeating-linear-gradient(90deg, rgba(252,234,212,0.45) 0px, rgba(252,234,212,0.45) 2px, rgba(58,34,28,0.6) 2px, rgba(58,34,28,0.6) 5px)',
    accentHex: '#E8A87C',
    secondaryHex: '#FCE8D5',
    inkHex: '#2C1914',
    patternKind: 'plaid',
    crestKind: 'teacup',
  },
  nostalgia90s: {
    id: 'series_03_90s',
    seriesCode: 'SERIES 03',
    seriesTitle: '90s Street Mix',
    editionTag: 'RETRO CHROME',
    chaseOddsLabel: '1:15 SECRET',
    wrapperGradient: 'linear-gradient(150deg, #163A47 0%, #236E7A 44%, #2B244C 82%, #191830 100%)',
    rimGradient: 'linear-gradient(135deg, #C7F5F2 0%, #3FC1B5 48%, #E485B1 100%)',
    crimpBg:
      'repeating-linear-gradient(90deg, rgba(199,245,242,0.45) 0px, rgba(199,245,242,0.45) 2px, rgba(22,58,71,0.6) 2px, rgba(22,58,71,0.6) 5px)',
    accentHex: '#4FD1C5',
    secondaryHex: '#F39CC3',
    inkHex: '#102B33',
    patternKind: 'arcade',
    crestKind: 'bolt',
  },
  kawaiiStreet: {
    id: 'series_04_harajuku',
    seriesCode: 'SERIES 04',
    seriesTitle: 'Kawaii Harajuku',
    editionTag: 'PORCELAIN ROSE',
    chaseOddsLabel: '1:15 SECRET',
    wrapperGradient: 'linear-gradient(150deg, #5A223D 0%, #A93E6C 45%, #5C2847 80%, #2E1424 100%)',
    rimGradient: 'linear-gradient(135deg, #FFE6F0 0%, #EC8CB4 48%, #F2C96B 100%)',
    crimpBg:
      'repeating-linear-gradient(90deg, rgba(255,230,240,0.48) 0px, rgba(255,230,240,0.48) 2px, rgba(90,34,61,0.58) 2px, rgba(90,34,61,0.58) 5px)',
    accentHex: '#F29CC0',
    secondaryHex: '#F7D98C',
    inkHex: '#3A1527',
    patternKind: 'ribbons',
    crestKind: 'bow',
  },
  spaceAge: {
    id: 'series_05_orbit',
    seriesCode: 'SERIES 05',
    seriesTitle: 'Space Age Pop',
    editionTag: 'ORBIT HOLO',
    chaseOddsLabel: '1:12 SECRET',
    wrapperGradient: 'linear-gradient(150deg, #17274E 0%, #2E5299 45%, #2B2560 80%, #121833 100%)',
    rimGradient: 'linear-gradient(135deg, #DDEEFF 0%, #6FA2EE 48%, #B998F2 100%)',
    crimpBg:
      'repeating-linear-gradient(90deg, rgba(221,238,255,0.45) 0px, rgba(221,238,255,0.45) 2px, rgba(23,39,78,0.6) 2px, rgba(23,39,78,0.6) 5px)',
    accentHex: '#7EB2F5',
    secondaryHex: '#D0B7FA',
    inkHex: '#132040',
    patternKind: 'orbit',
    crestKind: 'planet',
  },
  witchyThrift: {
    id: 'series_06_twilight',
    seriesCode: 'SERIES 06',
    seriesTitle: 'Witchy Twilight',
    editionTag: 'VELVET ORCHID',
    chaseOddsLabel: '1:12 SECRET',
    wrapperGradient: 'linear-gradient(150deg, #2A1940 0%, #593285 45%, #2C1842 80%, #160D24 100%)',
    rimGradient: 'linear-gradient(135deg, #EFE2FF 0%, #B67CE2 48%, #E5B44B 100%)',
    crimpBg:
      'repeating-linear-gradient(90deg, rgba(239,226,255,0.45) 0px, rgba(239,226,255,0.45) 2px, rgba(42,25,64,0.62) 2px, rgba(42,25,64,0.62) 5px)',
    accentHex: '#C898F2',
    secondaryHex: '#F0CE7D',
    inkHex: '#231336',
    patternKind: 'celestial',
    crestKind: 'moon',
  },
  grandCouture: {
    id: 'series_07_couture',
    seriesCode: 'SERIES 07',
    seriesTitle: 'Grand Couture',
    editionTag: 'HEIRLOOM GOLD',
    chaseOddsLabel: '1:10 SECRET',
    wrapperGradient: 'linear-gradient(150deg, #3C2812 0%, #8C601D 44%, #4D3414 78%, #211509 100%)',
    rimGradient: 'linear-gradient(135deg, #FFF6D6 0%, #E5B44B 48%, #E598B8 100%)',
    crimpBg:
      'repeating-linear-gradient(90deg, rgba(255,246,214,0.5) 0px, rgba(255,246,214,0.5) 2px, rgba(60,40,18,0.62) 2px, rgba(60,40,18,0.62) 5px)',
    accentHex: '#F2C96B',
    secondaryHex: '#F7D2E0',
    inkHex: '#2C1D0B',
    patternKind: 'brocade',
    crestKind: 'crown',
  },
  thriftVault: {
    id: 'series_vault_exclusive',
    seriesCode: 'VAULT',
    seriesTitle: 'Thrift Vault',
    editionTag: 'WAX-SEAL EXCLUSIVE',
    chaseOddsLabel: 'HUNT ONLY',
    wrapperGradient: 'linear-gradient(150deg, #471420 0%, #8C253B 45%, #4A1B27 80%, #230A11 100%)',
    rimGradient: 'linear-gradient(135deg, #FFF1D6 0%, #E5B44B 46%, #D9778A 100%)',
    crimpBg:
      'repeating-linear-gradient(90deg, rgba(255,241,214,0.5) 0px, rgba(255,241,214,0.5) 2px, rgba(71,20,32,0.62) 2px, rgba(71,20,32,0.62) 5px)',
    accentHex: '#F4C97A',
    secondaryHex: '#FBE4EA',
    inkHex: '#300D16',
    patternKind: 'brocade',
    crestKind: 'diamond',
  },
};

export function resolveDeterministicFoilSeries(
  catalog: CatalogItem,
  boxTier?: BlindBoxTier | null,
  packUpgradeTier: 'standard' | 'epic' | 'mythic' = 'standard'
): DeterministicFoilSeries {
  // 1. Upgraded Prestige Foils preserve series name while elevating the wrapper finish
  const baseSeries = resolveBaseSetSeries(catalog, boxTier);

  if (packUpgradeTier === 'mythic') {
    return {
      ...baseSeries,
      id: `${baseSeries.id}_24k`,
      editionTag: '24K MYTHIC FOIL',
      chaseOddsLabel: 'GUARANTEED CHASE',
      wrapperGradient:
        'linear-gradient(148deg, #4B3110 0%, #B57F22 36%, #7E4816 68%, #2D1B0B 100%)',
      rimGradient: 'linear-gradient(135deg, #FFF8DC 0%, #F2C96B 36%, #5EEAD4 70%, #8AB4F0 100%)',
      crimpBg:
        'repeating-linear-gradient(90deg, rgba(255,248,220,0.56) 0px, rgba(255,248,220,0.56) 2px, rgba(90,56,14,0.6) 2px, rgba(90,56,14,0.6) 5px)',
      accentHex: '#F6D379',
      secondaryHex: '#A7F3D0',
      textureSrc: '/src/assets/images/foil_pack_mythic_gold_1796584160905.jpg',
    };
  }

  if (packUpgradeTier === 'epic') {
    return {
      ...baseSeries,
      id: `${baseSeries.id}_prism`,
      editionTag: 'PRISM EPIC FOIL',
      chaseOddsLabel: 'BOOSTED EPIC+',
      wrapperGradient:
        'linear-gradient(148deg, #1E1B4B 0%, #4338CA 42%, #0F766E 78%, #0F172A 100%)',
      rimGradient: 'linear-gradient(135deg, #E0E7FF 0%, #818CF8 46%, #5EEAD4 100%)',
      crimpBg:
        'repeating-linear-gradient(90deg, rgba(224,231,255,0.48) 0px, rgba(224,231,255,0.48) 2px, rgba(30,27,75,0.6) 2px, rgba(30,27,75,0.6) 5px)',
      accentHex: '#A5B4FC',
      secondaryHex: '#5EEAD4',
      textureSrc: '/src/assets/images/foil_pack_epic_prism_1796584160777.jpg',
    };
  }

  return baseSeries;
}

function resolveBaseSetSeries(
  catalog: CatalogItem,
  boxTier?: BlindBoxTier | null
): DeterministicFoilSeries {
  // 14 Individual Hobby Mini-Series Foil Wrappers
  if (catalog.seriesId && catalog.seriesId.startsWith('series_hobby_')) {
    const primary = catalog.themeColors?.[0] || catalog.palette.primary || '#0F766E';
    const secondary = catalog.themeColors?.[1] || catalog.palette.accent || '#D97706';
    const label = (catalog.seriesName || 'Hobby Mini-Series').replace(/^Hobby \d+:\s*/i, '');
    return {
      id: catalog.seriesId,
      seriesCode: `HOBBY · #${catalog.seriesNumber ?? 65}`,
      seriesTitle: label,
      editionTag: 'HOBBY BOOSTER FOIL',
      chaseOddsLabel: 'RARE+ GUARANTEED',
      wrapperGradient: `linear-gradient(150deg, #0F172A 0%, ${primary} 48%, ${secondary} 82%, #1E293B 100%)`,
      rimGradient: `linear-gradient(135deg, #F8FAFC 0%, ${secondary} 50%, ${primary} 100%)`,
      crimpBg:
        'repeating-linear-gradient(90deg, rgba(248,250,252,0.46) 0px, rgba(248,250,252,0.46) 2px, rgba(15,23,42,0.62) 2px, rgba(15,23,42,0.62) 5px)',
      accentHex: secondary,
      secondaryHex: '#F8FAFC',
      inkHex: '#0F172A',
      patternKind: 'mosaic',
      crestKind: 'diamond',
    };
  }

  // Salon / Beauty Vanity Capsules
  if (catalog.salonRef || catalog.category === 'hair' || catalog.category === 'beauty') {
    return {
      id: 'series_salon_vanity',
      seriesCode: 'VANITY ED.',
      seriesTitle: 'Salon Glam Capsule',
      editionTag: 'ROSE MIRROR FOIL',
      chaseOddsLabel: '1:12 GLAM CHASE',
      wrapperGradient: 'linear-gradient(150deg, #4B1D36 0%, #9E3A67 45%, #5C2345 80%, #27101F 100%)',
      rimGradient: 'linear-gradient(135deg, #FFF0F6 0%, #E888B0 50%, #F2C96B 100%)',
      crimpBg:
        'repeating-linear-gradient(90deg, rgba(255,240,246,0.48) 0px, rgba(255,240,246,0.48) 2px, rgba(75,29,54,0.6) 2px, rgba(75,29,54,0.6) 5px)',
      accentHex: '#F4A3C4',
      secondaryHex: '#F7D98C',
      inkHex: '#351325',
      patternKind: 'vanity',
      crestKind: 'mirror',
    };
  }

  // Monthly Vault Archive Editions
  if (catalog.vaultMonth) {
    const m = String(catalog.vaultMonth).padStart(2, '0');
    return {
      id: `series_vault_m${m}`,
      seriesCode: `VAULT · M${m}`,
      seriesTitle: 'Monthly Archive',
      editionTag: 'LIMITED VAULT',
      chaseOddsLabel: 'ARCHIVAL DROP',
      wrapperGradient: 'linear-gradient(150deg, #1B1E3C 0%, #37417A 45%, #2B204A 80%, #121226 100%)',
      rimGradient: 'linear-gradient(135deg, #E8F4FF 0%, #9BB8F5 50%, #F2C96B 100%)',
      crimpBg:
        'repeating-linear-gradient(90deg, rgba(232,244,255,0.46) 0px, rgba(232,244,255,0.46) 2px, rgba(27,30,60,0.62) 2px, rgba(27,30,60,0.62) 5px)',
      accentHex: '#A7C4F8',
      secondaryHex: '#F2C96B',
      inkHex: '#151833',
      patternKind: 'celestial',
      crestKind: 'crown',
    };
  }

  // Named Special Blind Box Editions
  if (boxTier?.id === 'sakura') {
    return {
      id: 'special_sakura',
      seriesCode: 'SP · SAKURA',
      seriesTitle: 'Sakura Tea House',
      editionTag: 'SILK BLOSSOM',
      chaseOddsLabel: '1:14 SECRET',
      wrapperGradient: 'linear-gradient(150deg, #622243 0%, #C75285 46%, #7C2B54 80%, #381427 100%)',
      rimGradient: 'linear-gradient(135deg, #FFF1F7 0%, #F39AC0 50%, #F2C96B 100%)',
      crimpBg:
        'repeating-linear-gradient(90deg, rgba(255,241,247,0.5) 0px, rgba(255,241,247,0.5) 2px, rgba(98,34,67,0.55) 2px, rgba(98,34,67,0.55) 5px)',
      accentHex: '#F6A7C9',
      secondaryHex: '#F7D98C',
      inkHex: '#3F142B',
      patternKind: 'ribbons',
      crestKind: 'blossom',
      textureSrc: '/src/assets/images/foil_pack_sakura_silk_1796584160496.jpg',
    };
  }

  if (boxTier?.id === 'porcelain') {
    return {
      id: 'special_ming',
      seriesCode: 'SP · MING',
      seriesTitle: 'Blue & White China',
      editionTag: 'KILN GLAZE FOIL',
      chaseOddsLabel: '1:12 SECRET',
      wrapperGradient: 'linear-gradient(150deg, #172B5E 0%, #2E5AA8 44%, #1C356E 80%, #101D40 100%)',
      rimGradient: 'linear-gradient(135deg, #F8FAFC 0%, #7BA7E8 50%, #2A549E 100%)',
      crimpBg:
        'repeating-linear-gradient(90deg, rgba(248,250,252,0.52) 0px, rgba(248,250,252,0.52) 2px, rgba(23,43,94,0.58) 2px, rgba(23,43,94,0.58) 5px)',
      accentHex: '#8FB9F5',
      secondaryHex: '#F8FAFC',
      inkHex: '#13234B',
      patternKind: 'porcelain',
      crestKind: 'vase',
    };
  }

  if (boxTier?.id === 'stainedGlass') {
    return {
      id: 'special_tiffany',
      seriesCode: 'SP · MOSAIC',
      seriesTitle: 'Tiffany Jewel Glass',
      editionTag: 'PRISM LEADED',
      chaseOddsLabel: '1:12 SECRET',
      wrapperGradient: 'linear-gradient(150deg, #113B33 0%, #1E7560 44%, #1C4372 80%, #10242B 100%)',
      rimGradient: 'linear-gradient(135deg, #D9F7EA 0%, #4FB892 48%, #E5B44B 100%)',
      crimpBg:
        'repeating-linear-gradient(90deg, rgba(217,247,234,0.48) 0px, rgba(217,247,234,0.48) 2px, rgba(17,59,51,0.6) 2px, rgba(17,59,51,0.6) 5px)',
      accentHex: '#5EC9A0',
      secondaryHex: '#F2C96B',
      inkHex: '#0F2E27',
      patternKind: 'mosaic',
      crestKind: 'diamond',
    };
  }

  if (boxTier?.id === 'victorianLace') {
    return {
      id: 'special_herbarium',
      seriesCode: 'SP · LACE',
      seriesTitle: 'Herbarium Lace',
      editionTag: 'PRESSED BOTANICAL',
      chaseOddsLabel: '1:14 SECRET',
      wrapperGradient: 'linear-gradient(150deg, #2D3D22 0%, #526E3B 46%, #3A4B2B 80%, #1F2A18 100%)',
      rimGradient: 'linear-gradient(135deg, #FBF6E8 0%, #A9BE88 50%, #D8BA82 100%)',
      crimpBg:
        'repeating-linear-gradient(90deg, rgba(251,246,232,0.5) 0px, rgba(251,246,232,0.5) 2px, rgba(45,61,34,0.6) 2px, rgba(45,61,34,0.6) 5px)',
      accentHex: '#B9CE96',
      secondaryHex: '#FBF6E8',
      inkHex: '#24301B',
      patternKind: 'botanical',
      crestKind: 'mushroom',
    };
  }

  // Deterministic Collection Series Mapping (Every set has its own unmistakable foil!)
  return COLLECTION_SERIES[catalog.collectionId] ?? COLLECTION_SERIES.kawaiiStreet;
}

/**
 * Blind-Box Psychology: tactile sensory weight/rattle hints revealed when shaking the sealed foil pack!
 */
export function getBlindBoxShakeClue(rarity: Rarity, isChaseRadar: boolean): {
  title: string;
  detail: string;
  intensity: 'light' | 'medium' | 'heavy' | 'mythic';
} {
  if (rarity === 'mythic' || isChaseRadar) {
    return {
      title: 'EXTRA HEAVY · GOLDEN HUM!',
      detail: 'Dense collector weight with a warm shimmering rattle inside…',
      intensity: 'mythic',
    };
  }
  if (rarity === 'epic') {
    return {
      title: 'HEAVY VELVET WEIGHT',
      detail: 'Thick structured piece — faint orchid foil resonance!',
      intensity: 'heavy',
    };
  }
  if (rarity === 'rare') {
    return {
      title: 'NOTICEABLE HEFT',
      detail: 'Crisp boutique silhouette shifting inside the mylar pouch.',
      intensity: 'medium',
    };
  }
  if (rarity === 'uncommon') {
    return {
      title: 'SNUG & CRISP RATTLE',
      detail: 'Clean stitched fabric fold tucked neatly in the sleeve.',
      intensity: 'light',
    };
  }
  return {
    title: 'LIGHT & BREEZY',
    detail: 'Soft everyday staple ready to slip out of the foil.',
    intensity: 'light',
  };
}
