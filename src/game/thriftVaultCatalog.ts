import { registerExternalCatalogItems } from './itemEngine';
import { CatalogItem, ItemCategory, PatternType, Rarity, ShaderEffect } from './types';

interface ThriftVaultSpec {
  id: string;
  name: string;
  category: ItemCategory;
  silhouetteIndex: number;
  silhouetteName: string;
  rarity: Rarity;
  primary: string;
  secondary: string;
  accent: string;
  highlight: string;
  pattern: PatternType;
  shader?: ShaderEffect;
  flavorNote: string;
  provenanceYear: string;
  isGrandPrize?: boolean;
}

const THRIFT_VAULT_SPECS: ThriftVaultSpec[] = [
  {
    id: 'tv_hat_velvet_beret',
    name: 'Clara’s Crimson Velvet Beret',
    category: 'hat',
    silhouetteIndex: 1,
    silhouetteName: 'tv_velvet_beret',
    rarity: 'common',
    primary: '#8B2635',
    secondary: '#5E1823',
    accent: '#E2B459',
    highlight: '#D97B89',
    pattern: 'solid',
    flavorNote: '1986 Paris Flea · Brass Pin',
    provenanceYear: '1986',
  },
  {
    id: 'tv_hat_lace_pillbox',
    name: 'Heirloom Pearl Pillbox',
    category: 'hat',
    silhouetteIndex: 4,
    silhouetteName: 'tv_pearl_pillbox',
    rarity: 'rare',
    primary: '#F3E9DD',
    secondary: '#D6C2AA',
    accent: '#C9973A',
    highlight: '#FFFFFF',
    pattern: 'dots',
    flavorNote: '1964 Estate Hatbox',
    provenanceYear: '1964',
  },
  {
    id: 'tv_eye_tortoise_cat',
    name: 'Amber Tortoise Cat-Eyes',
    category: 'eyewear',
    silhouetteIndex: 2,
    silhouetteName: 'tv_tortoise_cat',
    rarity: 'common',
    primary: '#6B3E26',
    secondary: '#A66A3E',
    accent: '#E6BD68',
    highlight: '#F6DFB0',
    pattern: 'swirl',
    flavorNote: '1972 Milan Trunk',
    provenanceYear: '1972',
  },
  {
    id: 'tv_eye_brass_opera',
    name: 'Gilded Monocle Specs',
    category: 'eyewear',
    silhouetteIndex: 4,
    silhouetteName: 'tv_brass_opera',
    rarity: 'epic',
    primary: '#C9963A',
    secondary: '#7B5416',
    accent: '#FFF2C6',
    highlight: '#FFFFFF',
    pattern: 'solid',
    shader: 'goldLeaf',
    flavorNote: '1958 Vienna Opera Find',
    provenanceYear: '1958',
  },
  {
    id: 'tv_top_tapestry_vest',
    name: 'Rose Tapestry Vest',
    category: 'top',
    silhouetteIndex: 1,
    silhouetteName: 'tv_tapestry_vest',
    rarity: 'common',
    primary: '#6E2D3D',
    secondary: '#3F5D4A',
    accent: '#E2BA74',
    highlight: '#F2D6B0',
    pattern: 'botanical',
    flavorNote: '1991 Kyoto Vintage Rack',
    provenanceYear: '1991',
  },
  {
    id: 'tv_top_cashmere_twin',
    name: 'Pistachio Cashmere Cardigan',
    category: 'top',
    silhouetteIndex: 0,
    silhouetteName: 'tv_cashmere_cardigan',
    rarity: 'common',
    primary: '#8DA98B',
    secondary: '#5B765A',
    accent: '#F5E8D0',
    highlight: '#C5DBC2',
    pattern: 'solid',
    flavorNote: '1984 Scottish Mill Tag',
    provenanceYear: '1984',
  },
  {
    id: 'tv_top_silk_blouse',
    name: 'Champagne Bow Silk Blouse',
    category: 'top',
    silhouetteIndex: 2,
    silhouetteName: 'tv_champagne_blouse',
    rarity: 'uncommon',
    primary: '#F2DFC4',
    secondary: '#CFAF84',
    accent: '#8E3245',
    highlight: '#FFFBF2',
    pattern: 'solid',
    shader: 'gloss',
    flavorNote: '1978 Lyon Silk Label',
    provenanceYear: '1978',
  },
  {
    id: 'tv_top_brocade_bolero',
    name: 'Midnight Brocade Bolero',
    category: 'top',
    silhouetteIndex: 4,
    silhouetteName: 'tv_brocade_bolero',
    rarity: 'rare',
    primary: '#232F4D',
    secondary: '#141C30',
    accent: '#E2B459',
    highlight: '#6479B0',
    pattern: 'stars',
    shader: 'goldLeaf',
    flavorNote: '1989 Velvet Attic Crate',
    provenanceYear: '1989',
  },
  {
    id: 'tv_bot_tweed_pleat',
    name: 'Herringbone Tweed Skirt',
    category: 'bottom',
    silhouetteIndex: 0,
    silhouetteName: 'tv_tweed_pleat',
    rarity: 'common',
    primary: '#735F50',
    secondary: '#4E3F34',
    accent: '#C9985A',
    highlight: '#A6907E',
    pattern: 'stripes',
    flavorNote: '1982 London Portobello',
    provenanceYear: '1982',
  },
  {
    id: 'tv_bot_corduroy_flare',
    name: 'Rust Velveteen Flares',
    category: 'bottom',
    silhouetteIndex: 2,
    silhouetteName: 'tv_corduroy_flare',
    rarity: 'uncommon',
    primary: '#A3472B',
    secondary: '#6B2B18',
    accent: '#E5B96F',
    highlight: '#D67B5A',
    pattern: 'stripes',
    flavorNote: '1976 Sunday Market Bin',
    provenanceYear: '1976',
  },
  {
    id: 'tv_bot_satin_midi',
    name: 'Teal Jacquard Midi',
    category: 'bottom',
    silhouetteIndex: 3,
    silhouetteName: 'tv_jacquard_midi',
    rarity: 'rare',
    primary: '#235E63',
    secondary: '#153C40',
    accent: '#E6C27A',
    highlight: '#67A8AE',
    pattern: 'botanical',
    shader: 'gloss',
    flavorNote: '1993 Antique Cedar Chest',
    provenanceYear: '1993',
  },
  {
    id: 'tv_full_tea_dress',
    name: 'Pressed-Rose Tea Dress',
    category: 'fullBody',
    silhouetteIndex: 0,
    silhouetteName: 'tv_tea_dress',
    rarity: 'uncommon',
    primary: '#C97B84',
    secondary: '#8F4C54',
    accent: '#F7E7CE',
    highlight: '#F0B6BE',
    pattern: 'botanical',
    flavorNote: '1954 Grandma’s Attic Trunk',
    provenanceYear: '1954',
  },
  {
    id: 'tv_full_trench_plaid',
    name: 'Clara’s Belted Atelier Trench',
    category: 'fullBody',
    silhouetteIndex: 4,
    silhouetteName: 'tv_atelier_trench',
    rarity: 'rare',
    primary: '#B79369',
    secondary: '#7C5D3B',
    accent: '#7D2433',
    highlight: '#E2C9A6',
    pattern: 'checker',
    flavorNote: '1974 Heritage Boutiques',
    provenanceYear: '1974',
  },
  {
    id: 'tv_full_opera_velvet',
    name: 'Garnet Opera Velvet Gown',
    category: 'fullBody',
    silhouetteIndex: 1,
    silhouetteName: 'tv_opera_velvet',
    rarity: 'epic',
    primary: '#6A192B',
    secondary: '#3D0C17',
    accent: '#E9BE66',
    highlight: '#B4455E',
    pattern: 'stars',
    shader: 'goldLeaf',
    flavorNote: '1961 Wax-Sealed Garment Bag',
    provenanceYear: '1961',
  },
  {
    id: 'tv_shoes_mary_jane',
    name: 'Oxblood Buckled Mary Janes',
    category: 'shoes',
    silhouetteIndex: 1,
    silhouetteName: 'tv_oxblood_mj',
    rarity: 'common',
    primary: '#661F2A',
    secondary: '#3E1118',
    accent: '#E2B459',
    highlight: '#A84B59',
    pattern: 'solid',
    shader: 'gloss',
    flavorNote: '1988 Cobbler Box Find',
    provenanceYear: '1988',
  },
  {
    id: 'tv_shoes_lace_boots',
    name: 'Victorian Lace-Up Ankle Boots',
    category: 'shoes',
    silhouetteIndex: 3,
    silhouetteName: 'tv_lace_boots',
    rarity: 'uncommon',
    primary: '#4D372B',
    secondary: '#2E2018',
    accent: '#D9AE6C',
    highlight: '#876856',
    pattern: 'solid',
    flavorNote: '1979 Estate Closet',
    provenanceYear: '1979',
  },
  {
    id: 'tv_shoes_gold_heels',
    name: 'Gilded Ribbon Ballroom Heels',
    category: 'shoes',
    silhouetteIndex: 4,
    silhouetteName: 'tv_gold_heels',
    rarity: 'epic',
    primary: '#D4A13E',
    secondary: '#8F6418',
    accent: '#FFF3CC',
    highlight: '#FBE4A4',
    pattern: 'stars',
    shader: 'goldLeaf',
    flavorNote: '1966 Satin Shoe Bag',
    provenanceYear: '1966',
  },
  {
    id: 'tv_bag_kisslock_frame',
    name: 'Brass Kiss-Lock Tapestry Purse',
    category: 'bag',
    silhouetteIndex: 0,
    silhouetteName: 'tv_kisslock_purse',
    rarity: 'common',
    primary: '#7D3545',
    secondary: '#4C1D28',
    accent: '#E2B459',
    highlight: '#C27484',
    pattern: 'botanical',
    flavorNote: '1968 Antique Stall #4',
    provenanceYear: '1968',
  },
  {
    id: 'tv_bag_hatbox_case',
    name: 'Clara’s Monogram Hatbox',
    category: 'bag',
    silhouetteIndex: 2,
    silhouetteName: 'tv_monogram_hatbox',
    rarity: 'rare',
    primary: '#3C5B5A',
    secondary: '#223837',
    accent: '#E5BD72',
    highlight: '#79A09F',
    pattern: 'stripes',
    flavorNote: '1962 Boutique Grand Opening',
    provenanceYear: '1962',
  },
  {
    id: 'tv_jewel_locket_key',
    name: 'Attic Key Heart Locket',
    category: 'jewelry',
    silhouetteIndex: 1,
    silhouetteName: 'tv_key_locket',
    rarity: 'uncommon',
    primary: '#D8A33E',
    secondary: '#8F6318',
    accent: '#A12A3E',
    highlight: '#FFF2C2',
    pattern: 'solid',
    shader: 'goldLeaf',
    flavorNote: '1959 Wax-Sealed Velvet Box',
    provenanceYear: '1959',
  },
  {
    id: 'tv_jewel_cameo_brooch',
    name: 'Porcelain Cameo Choker',
    category: 'jewelry',
    silhouetteIndex: 3,
    silhouetteName: 'tv_cameo_choker',
    rarity: 'rare',
    primary: '#301E28',
    secondary: '#1B1016',
    accent: '#F5DFD0',
    highlight: '#E5B459',
    pattern: 'solid',
    flavorNote: '1967 Estate Jewelry Tray',
    provenanceYear: '1967',
  },
  {
    id: 'tv_plush_pip_cat',
    name: 'Pip the Vintage Arcade Cat',
    category: 'plushie',
    silhouetteIndex: 2,
    silhouetteName: 'tv_pip_arcade_cat',
    rarity: 'epic',
    primary: '#D98E4E',
    secondary: '#9E5B26',
    accent: '#2D6A68',
    highlight: '#FCE2C2',
    pattern: 'dots',
    flavorNote: '1992 Claw Machine Mascot',
    provenanceYear: '1992',
  },
  {
    id: 'tv_plush_patch_bear',
    name: 'Heirloom Patchwork Teddy',
    category: 'plushie',
    silhouetteIndex: 0,
    silhouetteName: 'tv_patchwork_teddy',
    rarity: 'uncommon',
    primary: '#A67856',
    secondary: '#6B4930',
    accent: '#A83246',
    highlight: '#DBC0A8',
    pattern: 'checker',
    flavorNote: '1975 Stitched Button Eyes',
    provenanceYear: '1975',
  },
  {
    id: 'tv_aura_golden_motes',
    name: 'Attic Sunbeam Dust Motes',
    category: 'aura',
    silhouetteIndex: 3,
    silhouetteName: 'tv_attic_sunbeams',
    rarity: 'epic',
    primary: '#F3C86A',
    secondary: '#C98A2B',
    accent: '#FFF7DB',
    highlight: '#FFFFFF',
    pattern: 'stars',
    shader: 'goldLeaf',
    flavorNote: 'Clara’s Golden Hour Window',
    provenanceYear: '1962',
  },
  {
    id: 'prize_mythic_thriftVault',
    name: 'Clara’s Heirloom Crown Gown',
    category: 'fullBody',
    silhouetteIndex: 2,
    silhouetteName: 'tv_clara_heirloom_gown',
    rarity: 'mythic',
    primary: '#7D1D33',
    secondary: '#3E0D19',
    accent: '#F3C96B',
    highlight: '#FFF4D4',
    pattern: 'stars',
    shader: 'goldLeaf',
    flavorNote: 'Thrift Vault 100% Mythic Grand Prize',
    provenanceYear: '1952',
    isGrandPrize: true,
  },
];

let registered = false;

export function ensureThriftVaultCatalogRegistered(): void {
  if (registered) return;
  registered = true;

  const items: CatalogItem[] = THRIFT_VAULT_SPECS.map((spec) => {
    const rarityIndex =
      spec.rarity === 'mythic'
        ? 101
        : spec.rarity === 'epic'
          ? 96
          : spec.rarity === 'rare'
            ? 88
            : spec.rarity === 'uncommon'
              ? 76
              : 62;
    const baseValue =
      spec.rarity === 'mythic'
        ? 1200
        : spec.rarity === 'epic'
          ? 420
          : spec.rarity === 'rare'
            ? 210
            : spec.rarity === 'uncommon'
              ? 110
              : 60;

    return {
      catalogId: spec.id,
      name: spec.name,
      category: spec.category,
      silhouetteIndex: spec.silhouetteIndex,
      silhouetteName: spec.silhouetteName,
      prefixId: 'thriftVault',
      prefixName: 'Vault',
      rarity: spec.rarity,
      rarityIndex,
      weightLbs: 1.2,
      baseValue,
      palette: {
        id: `pal_${spec.id}`,
        name: spec.name,
        primary: spec.primary,
        secondary: spec.secondary,
        accent: spec.accent,
        highlight: spec.highlight,
      },
      pattern: spec.pattern,
      sticker: spec.isGrandPrize ? 'star' : 'priceTag',
      shader: spec.shader ?? 'none',
      collectionId: 'thriftVault',
      flavorNote: spec.flavorNote,
      stats: {
        stylePower:
          spec.rarity === 'mythic'
            ? 55
            : spec.rarity === 'epic'
              ? 36
              : spec.rarity === 'rare'
                ? 24
                : spec.rarity === 'uncommon'
                  ? 16
                  : 10,
        luckBonus: spec.rarity === 'mythic' ? 8 : spec.rarity === 'epic' ? 4 : 2,
        charmBonus: spec.rarity === 'mythic' ? 12 : 5,
        coinBonus: 8,
        peekBonus: 1,
      },
      isSeriesGrandPrize: Boolean(spec.isGrandPrize),
      styleFit: 'unisex',
    };
  });

  registerExternalCatalogItems(items);
}

export function getThriftVaultRegularIds(): string[] {
  return THRIFT_VAULT_SPECS.filter((s) => !s.isGrandPrize).map((s) => s.id);
}

export function getThriftProvenanceForItem(catalogId: string): { year: string; note: string } {
  const found = THRIFT_VAULT_SPECS.find((s) => s.id === catalogId);
  if (found) {
    return { year: found.provenanceYear, note: found.flavorNote };
  }
  const years = ['1978', '1984', '1989', '1993', '1996', '1999', '2002'];
  const spots = [
    'Corner Flea Rack',
    'Estate Cedar Box',
    'Clara’s Back Bin',
    'Sunday Pop-Up Crate',
    'Vintage Tailor Trunk',
  ];
  let hash = 0;
  for (let i = 0; i < catalogId.length; i++) {
    hash = (hash * 31 + catalogId.charCodeAt(i)) % 997;
  }
  return {
    year: years[hash % years.length],
    note: spots[hash % spots.length],
  };
}
