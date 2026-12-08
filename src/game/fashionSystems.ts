import {
  ALL_CATALOG_ITEMS,
  getAllEquippedIdSet,
  getCatalogItem,
} from './itemEngine';
import {
  AvatarLook,
  CatalogItem,
  CollectionId,
  EquippedSlots,
  EvolutionTier,
  FabricStampId,
  ItemCategory,
  LipBaseId,
  LipOverlayId,
  OwnedItem,
  Rarity,
} from './types';

// ============================================================================
// 1. CUSTOM FABRIC STAMPER & DYE STUDIO DEFINITIONS
// ============================================================================

export interface FabricStampDef {
  id: FabricStampId;
  name: string;
  description: string;
  voucherCost: number;
  previewCss: string;
  accentColor: string;
}

export const FABRIC_STAMPS: FabricStampDef[] = [
  {
    id: 'plaid',
    name: 'Tartan Plaid',
    description: 'Crisp boutique flannel weave with woven cross-stripes.',
    voucherCost: 1,
    accentColor: '#DC2626',
    previewCss:
      'repeating-linear-gradient(45deg, rgba(220,38,38,0.45) 0 6px, transparent 6px 14px), repeating-linear-gradient(-45deg, rgba(30,27,75,0.45) 0 6px, #FDE8E8 6px 14px)',
  },
  {
    id: 'leopard',
    name: 'Leopard Couture',
    description: 'Editorial faux-fur rosette spots in warm amber & espresso.',
    voucherCost: 1,
    accentColor: '#B45309',
    previewCss:
      'radial-gradient(circle at 25% 30%, #451A03 2px, #D97706 3px 5px, transparent 6px), radial-gradient(circle at 72% 68%, #451A03 2.5px, #B45309 3.5px 6px, transparent 7px), #FDE68A',
  },
  {
    id: 'holoFoil',
    name: 'Holographic Foil',
    description: 'Iridescent prism-sheen foil that catches studio spotlights.',
    voucherCost: 2,
    accentColor: '#06B6D4',
    previewCss:
      'linear-gradient(135deg, #F9A8D4 0%, #C4B5FD 28%, #67E8F9 58%, #FDE047 85%, #F9A8D4 100%)',
  },
  {
    id: 'laceOverlay',
    name: 'Chantilly Lace',
    description: 'Delicate floral eyelet lace filigree over woven fabric.',
    voucherCost: 1,
    accentColor: '#9D174D',
    previewCss:
      'radial-gradient(circle, rgba(255,255,255,0.92) 2px, transparent 3px) 0 0 / 10px 10px, linear-gradient(135deg, #FCE7F3, #E9D5FF)',
  },
  {
    id: 'galaxyPrint',
    name: 'Celestial Galaxy',
    description: 'Deep indigo nebula clouds dusted with constellation stars.',
    voucherCost: 2,
    accentColor: '#6D28D9',
    previewCss:
      'radial-gradient(circle at 25% 35%, rgba(244,114,182,0.55), transparent 55%), radial-gradient(circle at 75% 65%, rgba(56,189,248,0.55), transparent 55%), #1E1B4B',
  },
];

export const CUSTOM_DYE_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Crimson Velvet', hex: '#BE123C' },
  { name: 'Blush Silk', hex: '#F472B6' },
  { name: 'Cyber Mint', hex: '#10B981' },
  { name: 'Cobalt Neon', hex: '#2563EB' },
  { name: 'Royal Plum', hex: '#7E22CE' },
  { name: 'Champagne Gold', hex: '#D97706' },
  { name: 'Obsidian Noir', hex: '#1F1D24' },
  { name: 'Porcelain Pearl', hex: '#F8FAFC' },
  { name: 'Matcha Moss', hex: '#4D7C5D' },
  { name: 'Coral Sunset', hex: '#F97316' },
];

export const EVOLUTION_META: Record<
  EvolutionTier,
  { label: string; badge: string; styleBoostPct: number; voucherCost: number; accentColor: string }
> = {
  0: {
    label: 'Original',
    badge: '',
    styleBoostPct: 0,
    voucherCost: 0,
    accentColor: '#64748B',
  },
  1: {
    label: 'Refined Glow-Up',
    badge: '✦ Refined',
    styleBoostPct: 35,
    voucherCost: 2,
    accentColor: '#A855F7',
  },
  2: {
    label: 'Couture Masterwork',
    badge: '♛ Couture',
    styleBoostPct: 75,
    voucherCost: 4,
    accentColor: '#D97706',
  },
};

// ============================================================================
// 2. CUSTOM LIP & EYE MIXER DEFINITIONS
// ============================================================================

export const LIP_BASES: { id: LipBaseId; label: string; color: string }[] = [
  { id: 'bare', label: 'Bare (No Color)', color: 'transparent' },
  { id: 'roseNude', label: 'Rose Nude', color: '#C86D7C' },
  { id: 'peachSorbet', label: 'Peach Coral', color: '#E07A5F' },
  { id: 'berryTint', label: 'Berry Tint', color: '#9D174D' },
  { id: 'bubblegumPink', label: 'Bubblegum Pink', color: '#F472B6' },
  { id: 'terracottaSuede', label: 'Terracotta Suede', color: '#B85D43' },
  { id: 'crimsonVelvet', label: 'Crimson Velvet', color: '#9F1239' },
  { id: 'cocoaMatte', label: 'Cocoa Velvet', color: '#7C4A3B' },
  { id: 'mochaOmbre', label: 'Mocha Liner Ombré', color: '#8F574A' },
  { id: 'blackCherry', label: 'Black Cherry', color: '#581228' },
  { id: 'vampirePlum', label: 'Vampire Plum', color: '#4C1D4B' },
];

export const LIP_OVERLAYS: {
  id: LipOverlayId;
  label: string;
  tint: string;
  opacity: number;
  shimmer?: boolean;
}[] = [
  { id: 'none', label: 'Soft Matte', tint: 'transparent', opacity: 0 },
  { id: 'crystalClear', label: 'Glass Gloss', tint: '#FFFFFF', opacity: 0.55 },
  { id: 'cherryGloss', label: 'Cherry Lip Oil', tint: '#FB7185', opacity: 0.48 },
  { id: 'juicyOmbre', label: 'Juicy Ombré', tint: '#F43F5E', opacity: 0.52 },
  { id: 'goldShimmer', label: '24K Gold Shimmer', tint: '#FDE047', opacity: 0.45, shimmer: true },
  { id: 'holoGlaze', label: 'Holo Prism Glaze', tint: '#C4B5FD', opacity: 0.5, shimmer: true },
  { id: 'sugarFrost', label: 'Pearl Frost', tint: '#FBCFE8', opacity: 0.45, shimmer: true },
];

export const DEFAULT_LAYER_ORDER: ItemCategory[] = [
  'aura',
  'shoes',
  'bottom',
  'top',
  'fullBody',
  'bag',
  'jewelry',
  'eyewear',
  'hat',
  'plushie',
];

const TUCK_BOTTOM_KEYWORDS =
  /\b(skirt|mini|pleated|tutu|overall|dungaree|pinafore|suspender|corset|high[- ]?waist|sarong|skort)\b/i;
const OUTERWEAR_TOP_KEYWORDS =
  /\b(jacket|coat|cardigan|hoodie|blazer|vest|poncho|cape|kimono|cloak|trench|parka|shrug|bolero|sweater|oversized|pullover|tunic|peplum)\b/i;
const TALL_BOOT_KEYWORDS =
  /\b(boot|boots|bootie|booties|knee|thigh|combat|cowboy|rodeo|wellie|rainboot|greave|stomp)\b/i;
const DRAPE_OVER_SHOE_KEYWORDS =
  /\b(flare|flares|wide|palazzo|bell|maxi|gown|long skirt|culotte|culottes|baggy|cargo|cargos|sweatpant|sweatpants|jeans|denim|trouser|trousers|pants|slacks|chinos|straight|bootcut|jogger|joggers|relaxed|selvedge|linen|flannel|corduroy)\b/i;
const BOOT_TUCK_SLIM_BOTTOM_KEYWORDS =
  /\b(skinny|slim|legging|leggings|tights|stocking|capri|short|shorts|mini|pleated|skort|skirt|bloomer|bloomers|boxer|boxers|briefs)\b/i;

/**
 * Automatically picks the most natural clothing layer order for whatever the avatar
 * is currently wearing so players rarely need to reorder layers manually:
 *  - Fitted tops tuck neatly inside skirts/overalls/high-waisted bottoms (bottom over top)
 *  - Jackets, coats, hoodies, cardigans, and capes drape cleanly over bottoms (top over bottom)
 *  - Full-length pants, jeans, flares, cargos, trousers, and maxi skirts drape cleanly OVER boots & shoes
 *  - Tall boots only layer over slim/tucked bottoms (skinny/leggings/tights/shorts/mini skirts)
 */
export function computeSmartLayerOrder(
  equipped: EquippedSlots,
  inventory: OwnedItem[]
): ItemCategory[] {
  const byId = new Map<string, OwnedItem>();
  for (const it of inventory) byId.set(it.instanceId, it);

  const getItemsForSlot = (slot: ItemCategory) => {
    const raw = equipped[slot];
    const ids = Array.isArray(raw) ? raw : raw ? [raw] : [];
    return ids
      .map((id) => {
        const owned = byId.get(id);
        return owned ? getCatalogItem(owned.catalogId) : null;
      })
      .filter((c): c is ReturnType<typeof getCatalogItem> => Boolean(c));
  };

  const topItems = getItemsForSlot('top');
  const bottomItems = getItemsForSlot('bottom');
  const shoeItems = getItemsForSlot('shoes');

  const topText = topItems.map((c) => `${c.name} ${c.silhouetteName}`).join(' ');
  const bottomText = bottomItems.map((c) => `${c.name} ${c.silhouetteName}`).join(' ');
  const shoesText = shoeItems.map((c) => `${c.name} ${c.silhouetteName}`).join(' ');

  const isOuterwearTop = topText.length > 0 && OUTERWEAR_TOP_KEYWORDS.test(topText);
  const isTuckFriendlyBottom = bottomText.length > 0 && TUCK_BOTTOM_KEYWORDS.test(bottomText);
  const tuckTopIntoBottom = Boolean(topText && bottomText && isTuckFriendlyBottom && !isOuterwearTop);

  const isTallBoot =
    shoeItems.some((c) => c.silhouetteIndex === 0 || c.silhouetteIndex === 3) ||
    (shoesText.length > 0 && TALL_BOOT_KEYWORDS.test(shoesText));

  // Full-length pants/jeans/flares/cargos/trousers (silhouetteIndex 1, 2, 4) ALWAYS drape OVER shoes/boots
  const isFullLengthPantOrMaxi =
    bottomItems.some((c) => c.silhouetteIndex === 1 || c.silhouetteIndex === 2 || c.silhouetteIndex === 4) ||
    (bottomText.length > 0 && DRAPE_OVER_SHOE_KEYWORDS.test(bottomText));
  const isExplicitSlimOrShort =
    bottomText.length > 0 &&
    BOOT_TUCK_SLIM_BOTTOM_KEYWORDS.test(bottomText) &&
    !/\b(maxi|long skirt|culotte|wide|flare|flares|baggy|cargo|straight|relaxed|trouser)\b/i.test(bottomText);

  const bootsOverBottom = Boolean(
    shoeItems.length > 0 &&
      bottomItems.length > 0 &&
      isTallBoot &&
      isExplicitSlimOrShort &&
      !isFullLengthPantOrMaxi
  );

  const order: ItemCategory[] = ['aura'];
  if (bootsOverBottom) {
    if (tuckTopIntoBottom) {
      order.push('top', 'bottom', 'shoes');
    } else {
      order.push('bottom', 'shoes', 'top');
    }
  } else {
    order.push('shoes');
    if (tuckTopIntoBottom) {
      order.push('top', 'bottom');
    } else {
      order.push('bottom', 'top');
    }
  }
  order.push('fullBody', 'bag', 'jewelry', 'eyewear', 'hat', 'plushie');
  return order;
}

// ============================================================================
// 3. COORDINATED 5-PIECE FASHION CODEX SETS (Bonus Animated Aura + Prism Gems!)
// ============================================================================

export interface CodexFashionSet {
  id: string;
  name: string;
  subtitle: string;
  themeTag: string;
  accentColor: string;
  auraName: string;
  auraPrimary: string;
  auraSecondary: string;
  rewardGems: number;
  rewardVouchers: number;
  badgeTitle: string;
  collectionId: CollectionId;
  pieceSlots: ItemCategory[];
  targetCatalogIds: string[];
}

function pickSetPieces(collectionId: CollectionId, slots: ItemCategory[]): string[] {
  const result: string[] = [];
  const used = new Set<string>();
  for (const slot of slots) {
    const match = ALL_CATALOG_ITEMS.find(
      (it) => it.collectionId === collectionId && it.category === slot && !used.has(it.catalogId)
    );
    if (match) {
      result.push(match.catalogId);
      used.add(match.catalogId);
    } else {
      const fallback = ALL_CATALOG_ITEMS.find(
        (it) => it.category === slot && !used.has(it.catalogId)
      );
      if (fallback) {
        result.push(fallback.catalogId);
        used.add(fallback.catalogId);
      }
    }
  }
  return result;
}

export const CODEX_FASHION_SETS: CodexFashionSet[] = [
  {
    id: 'crimson_count',
    name: 'The Crimson Count Set',
    subtitle: 'Gothic velvet silhouettes & dark arcane trims',
    themeTag: 'Goth',
    accentColor: '#9F1239',
    auraName: 'Crimson Eclipse Halo',
    auraPrimary: '#BE123C',
    auraSecondary: '#F43F5E',
    rewardGems: 25,
    rewardVouchers: 3,
    badgeTitle: 'Crimson Aristocrat',
    collectionId: 'witchyThrift',
    pieceSlots: ['hat', 'top', 'bottom', 'shoes', 'jewelry'],
    targetCatalogIds: pickSetPieces('witchyThrift', ['hat', 'top', 'bottom', 'shoes', 'jewelry']),
  },
  {
    id: 'cyber_kitsune',
    name: 'Cyber-Kitsune Set',
    subtitle: 'Holographic street-tech layers & futuristic eyewear',
    themeTag: 'Cyberpunk',
    accentColor: '#0284C7',
    auraName: 'Neon Circuit Orbit',
    auraPrimary: '#38BDF8',
    auraSecondary: '#C084FC',
    rewardGems: 30,
    rewardVouchers: 4,
    badgeTitle: 'Neon Kitsune',
    collectionId: 'spaceAge',
    pieceSlots: ['hat', 'eyewear', 'top', 'bottom', 'shoes'],
    targetCatalogIds: pickSetPieces('spaceAge', ['hat', 'eyewear', 'top', 'bottom', 'shoes']),
  },
  {
    id: 'arcade_90s',
    name: '90s Street Archive Set',
    subtitle: 'Checkered thrift grails & nostalgic skatewear',
    themeTag: 'Streetwear',
    accentColor: '#EA580C',
    auraName: 'VHS Prism Waves',
    auraPrimary: '#FB923C',
    auraSecondary: '#34D399',
    rewardGems: 20,
    rewardVouchers: 3,
    badgeTitle: 'Retro Archivist',
    collectionId: 'nostalgia90s',
    pieceSlots: ['hat', 'top', 'bottom', 'shoes', 'bag'],
    targetCatalogIds: pickSetPieces('nostalgia90s', ['hat', 'top', 'bottom', 'shoes', 'bag']),
  },
  {
    id: 'kawaii_harajuku',
    name: 'Harajuku Ribbon Set',
    subtitle: 'Candy pastel plush companions & dreamy streetwear',
    themeTag: 'Kawaii',
    accentColor: '#DB2777',
    auraName: 'Sakura Ribbon Swirl',
    auraPrimary: '#F472B6',
    auraSecondary: '#FDE047',
    rewardGems: 25,
    rewardVouchers: 3,
    badgeTitle: 'Ribbon Muse',
    collectionId: 'kawaiiStreet',
    pieceSlots: ['hat', 'top', 'bottom', 'bag', 'plushie'],
    targetCatalogIds: pickSetPieces('kawaiiStreet', ['hat', 'top', 'bottom', 'bag', 'plushie']),
  },
  {
    id: 'grand_atelier',
    name: 'Grand Atelier Couture Set',
    subtitle: 'Gilded runway eveningwear & museum-grade heirloom jewelry',
    themeTag: 'Formal',
    accentColor: '#B45309',
    auraName: 'Gilded Starlight Crown',
    auraPrimary: '#FBBF24',
    auraSecondary: '#FEF08A',
    rewardGems: 40,
    rewardVouchers: 5,
    badgeTitle: 'Mythic Couturier',
    collectionId: 'grandCouture',
    pieceSlots: ['hat', 'top', 'bottom', 'shoes', 'jewelry'],
    targetCatalogIds: pickSetPieces('grandCouture', ['hat', 'top', 'bottom', 'shoes', 'jewelry']),
  },
];

export function getCodexSetById(id: string | null | undefined): CodexFashionSet | null {
  if (!id) return null;
  return CODEX_FASHION_SETS.find((s) => s.id === id) ?? null;
}

// ============================================================================
// 4. STYLE BATTLES, RUNWAY PROMPTS, FASHION RANKS & AI RIVAL DUELS
// ============================================================================

export interface FashionRankTier {
  id: string;
  title: string;
  minPoints: number;
  color: string;
  perk: string;
}

export const FASHION_BATTLE_RANKS: FashionRankTier[] = [
  { id: 'rookie', title: 'Thrift Rookie', minPoints: 0, color: '#64748B', perk: 'Base Runway Payouts' },
  { id: 'trendsetter', title: 'Trendsetter', minPoints: 120, color: '#0284C7', perk: '+2 Prism Gems per Duel Win' },
  { id: 'style_icon', title: 'Style Icon', minPoints: 320, color: '#9333EA', perk: '+1 Stitch Voucher per Win' },
  { id: 'mythic_couture', title: 'Mythic Couture', minPoints: 650, color: '#D97706', perk: '2× Trophy & Gem Bonus' },
];

export function getFashionBattleRank(points: number): {
  current: FashionRankTier;
  next: FashionRankTier | null;
  progress: number;
} {
  let idx = 0;
  for (let i = 0; i < FASHION_BATTLE_RANKS.length; i++) {
    if (points >= FASHION_BATTLE_RANKS[i].minPoints) idx = i;
  }
  const current = FASHION_BATTLE_RANKS[idx];
  const next = FASHION_BATTLE_RANKS[idx + 1] ?? null;
  const progress = next
    ? Math.min(1, Math.max(0, (points - current.minPoints) / (next.minPoints - current.minPoints)))
    : 1;
  return { current, next, progress };
}

export interface StyleChallengeDef {
  id: string;
  title: string;
  brief: string;
  requiredTags: string[];
  favoredCollections: CollectionId[];
  favoredCategories: ItemCategory[];
  favoredShaders: string[];
  favoredMakeup?: AvatarLook['makeupStyle'][];
  accentColor: string;
  rivalName: string;
  rivalTitle: string;
  rivalDifficulty: number; // Base rival score target (58..82)
  rewardGems: number;
  rewardCoins: number;
  rewardVouchers: number;
  trophyCatalogId: string;
  trophyLabel: string;
}

export const STYLE_CHALLENGES: StyleChallengeDef[] = [
  {
    id: 'cyberpunk_streetwear',
    title: 'Cyberpunk Streetwear',
    brief: 'Neon-lit alley silhouette with statement eyewear/mask, bold holographic sheen, and street-tech layers.',
    requiredTags: ['Neon', 'Eyewear / Mask', 'Streetwear'],
    favoredCollections: ['spaceAge', 'kawaiiStreet', 'nostalgia90s'],
    favoredCategories: ['eyewear', 'top', 'shoes', 'aura'],
    favoredShaders: ['holographic', 'gloss'],
    favoredMakeup: ['editorial'],
    accentColor: '#0284C7',
    rivalName: 'Vex-09',
    rivalTitle: 'Shibuya Holo-Stylist',
    rivalDifficulty: 64,
    rewardGems: 6,
    rewardCoins: 75,
    rewardVouchers: 1,
    trophyCatalogId: ALL_CATALOG_ITEMS.find((i) => i.collectionId === 'spaceAge' && i.rarity === 'epic')?.catalogId ?? ALL_CATALOG_ITEMS[0].catalogId,
    trophyLabel: 'Neon Visor Trophy',
  },
  {
    id: 'vampire_ball',
    title: 'Vampire Ball',
    brief: 'Velvet nocturnal drama, dark gothic romance, bold lip styling, and gilded formal heirloom jewelry.',
    requiredTags: ['Goth', 'Bold Lip', 'Formal'],
    favoredCollections: ['witchyThrift', 'grandCouture'],
    favoredCategories: ['jewelry', 'hat', 'top', 'bottom'],
    favoredShaders: ['spookyMist', 'goldLeaf'],
    favoredMakeup: ['editorial', 'softGlam'],
    accentColor: '#9F1239',
    rivalName: 'Countess Lenore',
    rivalTitle: 'Midnight Velvet Archivist',
    rivalDifficulty: 70,
    rewardGems: 8,
    rewardCoins: 95,
    rewardVouchers: 1,
    trophyCatalogId: ALL_CATALOG_ITEMS.find((i) => i.collectionId === 'witchyThrift' && i.rarity === 'epic')?.catalogId ?? ALL_CATALOG_ITEMS[1].catalogId,
    trophyLabel: 'Velvet Chalice Relic',
  },
  {
    id: 'fairycore_tea',
    title: 'Enchanted Fairycore Tea',
    brief: 'Woodland pastels, cozy knitted textures, botanical patterns, and whimsical plush companions.',
    requiredTags: ['Fairycore', 'Cozy', 'Plushie / Aura'],
    favoredCollections: ['fairycoreMushroom', 'cozyCafe', 'kawaiiStreet'],
    favoredCategories: ['hat', 'plushie', 'aura', 'bag'],
    favoredShaders: ['gloss', 'none'],
    favoredMakeup: ['coquette', 'natural'],
    accentColor: '#15803D',
    rivalName: 'Bramble Belle',
    rivalTitle: 'Moss Cottage Muse',
    rivalDifficulty: 60,
    rewardGems: 6,
    rewardCoins: 70,
    rewardVouchers: 1,
    trophyCatalogId: ALL_CATALOG_ITEMS.find((i) => i.collectionId === 'cozyCafe' && i.rarity === 'epic')?.catalogId ?? ALL_CATALOG_ITEMS[2].catalogId,
    trophyLabel: 'Teacup Ribbon Heirloom',
  },
  {
    id: 'grand_couture_gala',
    title: 'Grand Couture Gala',
    brief: 'Museum-grade runway elegance with high-rarity focal pieces, gold-leaf accents, and complete layered styling.',
    requiredTags: ['Couture', 'Gold Leaf', 'Full Layers'],
    favoredCollections: ['grandCouture', 'spaceAge'],
    favoredCategories: ['top', 'bottom', 'shoes', 'jewelry', 'aura'],
    favoredShaders: ['goldLeaf', 'holographic'],
    favoredMakeup: ['softGlam', 'editorial'],
    accentColor: '#B45309',
    rivalName: 'Sora Laurent',
    rivalTitle: 'Parisian Runway Director',
    rivalDifficulty: 76,
    rewardGems: 10,
    rewardCoins: 130,
    rewardVouchers: 2,
    trophyCatalogId: ALL_CATALOG_ITEMS.find((i) => i.collectionId === 'grandCouture' && i.rarity === 'mythic')?.catalogId ?? ALL_CATALOG_ITEMS[3].catalogId,
    trophyLabel: 'Gilded Atelier Crown',
  },
];

export interface BattleScoreBreakdown {
  totalScore: number; // 0..100
  tagScore: number; // 0..40
  rarityScore: number; // 0..30
  layerScore: number; // 0..20
  craftBonus: number; // 0..10 (custom dyes, stamps, evolution, bold lip/eye mixing)
  matchedTags: string[];
  wornDescriptions: string[];
}

const RARITY_POINTS: Record<Rarity, number> = {
  common: 3,
  uncommon: 5,
  rare: 8,
  epic: 11,
  mythic: 15,
};

export function evaluateStyleBattleOutfit(
  challenge: StyleChallengeDef,
  equipped: EquippedSlots,
  inventory: OwnedItem[],
  look: AvatarLook
): BattleScoreBreakdown {
  const byId = new Map<string, OwnedItem>();
  for (const it of inventory) byId.set(it.instanceId, it);

  const wornIds = Array.from(getAllEquippedIdSet(equipped));
  const wornItems: { owned: OwnedItem; cat: CatalogItem }[] = [];
  for (const id of wornIds) {
    const owned = byId.get(id);
    if (owned) wornItems.push({ owned, cat: getCatalogItem(owned.catalogId) });
  }

  const matchedTags = new Set<string>();
  let tagPts = 0;
  let rarityRaw = 0;
  let craftPts = 0;
  const distinctSlots = new Set<ItemCategory>();

  for (const { cat } of wornItems) {
    distinctSlots.add(cat.category);
    rarityRaw += RARITY_POINTS[cat.rarity];

    if (challenge.favoredCollections.includes(cat.collectionId)) {
      tagPts += 9;
      matchedTags.add(challenge.requiredTags[0]);
    }
    if (challenge.favoredCategories.includes(cat.category)) {
      tagPts += 7;
      matchedTags.add(challenge.requiredTags[1]);
    }
    if (challenge.favoredShaders.includes(cat.shader)) {
      tagPts += 6;
      matchedTags.add(challenge.requiredTags[2]);
    }
    if (cat.category === 'plushie' || cat.category === 'aura' || cat.category === 'jewelry') {
      craftPts += 2;
    }
  }

  // Beauty & Lip/Eye Mixer bonuses (especially for Vampire Ball / Editorial prompts!)
  if (
    challenge.id === 'vampire_ball' &&
    (look.lipBase === 'vampirePlum' || look.lipBase === 'crimsonVelvet')
  ) {
    tagPts += 10;
    matchedTags.add('Bold Lip');
  }
  if (look.rightEyeColor && look.rightEyeColor !== look.eyeColor) {
    craftPts += 3;
  }
  if (look.lipOverlay && look.lipOverlay !== 'none') {
    craftPts += 2;
  }
  if (challenge.favoredMakeup && look.makeupStyle && challenge.favoredMakeup.includes(look.makeupStyle)) {
    tagPts += 5;
  }

  const tagScore = Math.min(40, Math.round(tagPts));
  const rarityScore = Math.min(30, Math.round(rarityRaw * 0.55));
  const layerScore = Math.min(20, distinctSlots.size * 4);
  const craftBonus = Math.min(10, craftPts);
  const totalScore = Math.min(100, tagScore + rarityScore + layerScore + craftBonus);

  const wornDescriptions = wornItems.map(({ cat }) => {
    return `${cat.name} [${cat.rarity} ${cat.category}]`;
  });

  return {
    totalScore,
    tagScore,
    rarityScore,
    layerScore,
    craftBonus,
    matchedTags: Array.from(matchedTags),
    wornDescriptions,
  };
}

export function generateRivalDuelOutfit(challenge: StyleChallengeDef, seed: number): {
  items: CatalogItem[];
  score: number;
} {
  const slots: ItemCategory[] = ['hat', 'top', 'bottom', 'shoes', 'jewelry'];
  const items: CatalogItem[] = [];
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    const pool = ALL_CATALOG_ITEMS.filter(
      (it) =>
        it.category === slot &&
        (challenge.favoredCollections.includes(it.collectionId) || it.rarity === 'rare' || it.rarity === 'epic')
    );
    const chosen = pool[(seed * 7 + i * 13) % Math.max(1, pool.length)] ?? ALL_CATALOG_ITEMS[i];
    if (chosen) items.push(chosen);
  }
  const variance = ((seed * 19) % 13) - 6; // -6 .. +6
  const score = Math.min(92, Math.max(50, challenge.rivalDifficulty + variance));
  return { items, score };
}

export function getShakeRarityHint(rarity: Rarity, serialNumber: number): string {
  const hints: Record<Rarity, string[]> = {
    common: [
      'Light rustle of crisp tissue paper inside...',
      'Feels soft and folded—a classic everyday thrift staple.',
    ],
    uncommon: [
      'Distinct button clink against the cardboard wall!',
      'Slightly heavier knit with a neat boutique tag.',
    ],
    rare: [
      'Ooh—metallic clasp rattle! Definitely a rare studio piece.',
      'A crisp satin shimmer rustles inside the foil pouch.',
    ],
    epic: [
      'Heavy velvet box weight—you hear jeweled hardware chime!',
      'Warm violet static tingles right through the sealed tape!',
    ],
    mythic: [
      '★ GOLDEN HUM! The box feels impossibly radiant and weighty! ★',
      '★ MYTHIC RESONANCE! Delicate chimes echo from inside the seal! ★',
    ],
  };
  const pool = hints[rarity];
  return pool[serialNumber % pool.length];
}

// ============================================================================
// 5. AI NPC STYLIST COMMISSIONS (3-Star Client Studio + Rare Exclusive Dyes!)
// ============================================================================

export const RARE_COMMISSION_DYES: { name: string; hex: string; finish: string }[] = [
  { name: 'Aurora Pearl', hex: '#A5F3FC', finish: 'Rare Iridescent' },
  { name: 'Sakura Silk', hex: '#F9A8D4', finish: 'Rare Boutique' },
  { name: 'Imperial Amethyst', hex: '#9333EA', finish: 'Rare Velvet' },
  { name: 'Electric Chartreuse', hex: '#84CC16', finish: 'Rare Neon' },
  { name: 'Rose Gold Foil', hex: '#E11D48', finish: 'Rare Metallic' },
  { name: 'Starlight Indigo', hex: '#4338CA', finish: 'Rare Celestial' },
];

export interface StylistCommissionDef {
  id: string;
  clientName: string;
  clientRole: string;
  avatarColor: string;
  requestQuote: string;
  budgetCoins: number;
  requiredCollections: CollectionId[];
  requiredCategories: ItemCategory[];
  forbiddenCollections?: CollectionId[];
  preferredWigKeywords?: string[];
  rewardCoins: number;
  rewardVouchers: number;
  rewardRareDyeHex: string;
  rewardRareDyeName: string;
}

export const STYLIST_COMMISSIONS: StylistCommissionDef[] = [
  {
    id: 'comm_mochi',
    clientName: 'Mochi Takahashi',
    clientRole: 'Tea-House Pop Idol',
    avatarColor: '#F472B6',
    requestQuote:
      'I need a dreamy pastel Fairycore or Kawaii look with eyewear/mask or a cute plushie—and absolutely NO dark Goth items!',
    budgetCoins: 280,
    requiredCollections: ['fairycoreMushroom', 'kawaiiStreet', 'cozyCafe'],
    requiredCategories: ['top', 'bottom', 'plushie'],
    forbiddenCollections: ['witchyThrift'],
    preferredWigKeywords: ['twin', 'pastel', 'sakura', 'ribbon', 'wave'],
    rewardCoins: 95,
    rewardVouchers: 1,
    rewardRareDyeHex: '#F9A8D4',
    rewardRareDyeName: 'Sakura Silk',
  },
  {
    id: 'comm_dante',
    clientName: 'Dante Vesper',
    clientRole: 'Underground Synth DJ',
    avatarColor: '#0284C7',
    requestQuote:
      'Style me for a neon rooftop set! I want Space-Age or 90s Streetwear, bold eyewear or hat, and shiny shoes—skip Cozy Cafe pieces.',
    budgetCoins: 340,
    requiredCollections: ['spaceAge', 'nostalgia90s'],
    requiredCategories: ['hat', 'top', 'shoes'],
    forbiddenCollections: ['cozyCafe'],
    rewardCoins: 110,
    rewardVouchers: 1,
    rewardRareDyeHex: '#A5F3FC',
    rewardRareDyeName: 'Aurora Pearl',
  },
  {
    id: 'comm_celeste',
    clientName: 'Lady Celeste',
    clientRole: 'Gallery Gala Patron',
    avatarColor: '#9F1239',
    requestQuote:
      'I am hosting a candlelit midnight gala. Give me Grand Couture or Witchy Velvet elegance with heirloom jewelry and a dramatic lip—no 90s skatewear!',
    budgetCoins: 420,
    requiredCollections: ['grandCouture', 'witchyThrift'],
    requiredCategories: ['top', 'bottom', 'jewelry'],
    forbiddenCollections: ['nostalgia90s'],
    rewardCoins: 135,
    rewardVouchers: 2,
    rewardRareDyeHex: '#9333EA',
    rewardRareDyeName: 'Imperial Amethyst',
  },
  {
    id: 'comm_pippa',
    clientName: 'Pippa Sprout',
    clientRole: 'Botanical Zine Editor',
    avatarColor: '#15803D',
    requestQuote:
      'Shooting my autumn cover! Pair Cozy Cafe or Fairycore layers with a statement bag and hat—no Space-Age chrome tonight!',
    budgetCoins: 310,
    requiredCollections: ['cozyCafe', 'fairycoreMushroom'],
    requiredCategories: ['hat', 'top', 'bag'],
    forbiddenCollections: ['spaceAge'],
    rewardCoins: 105,
    rewardVouchers: 1,
    rewardRareDyeHex: '#84CC16',
    rewardRareDyeName: 'Electric Chartreuse',
  },
];

export interface CommissionEvaluation {
  stars: 0 | 1 | 2 | 3;
  checks: { id: string; label: string; passed: boolean }[];
  passedCount: number;
  forbiddenViolation: boolean;
}

export function evaluateStylistCommission(
  commission: StylistCommissionDef,
  equipped: EquippedSlots,
  inventory: OwnedItem[],
  look: AvatarLook
): CommissionEvaluation {
  const byId = new Map<string, OwnedItem>();
  for (const it of inventory) byId.set(it.instanceId, it);

  const wornItems: { owned: OwnedItem; cat: CatalogItem }[] = [];
  getAllEquippedIdSet(equipped).forEach((instId) => {
    const owned = byId.get(instId);
    if (owned) wornItems.push({ owned, cat: getCatalogItem(owned.catalogId) });
  });

  const hasThemePiece = wornItems.some(({ cat }) =>
    commission.requiredCollections.includes(cat.collectionId)
  );
  const matchedSlots = commission.requiredCategories.filter((slot) =>
    wornItems.some(({ cat }) => cat.category === slot)
  );
  const hasRequiredSlots = matchedSlots.length >= Math.min(2, commission.requiredCategories.length);
  const forbiddenViolation = Boolean(
    commission.forbiddenCollections &&
      wornItems.some(({ cat }) => commission.forbiddenCollections!.includes(cat.collectionId))
  );
  const hasStylingFlourish =
    wornItems.length >= 4 ||
    Boolean(look.lipOverlay && look.lipOverlay !== 'none');

  const checks = [
    {
      id: 'theme',
      label: `Match requested aesthetic (${commission.requiredCollections.length > 1 ? 'theme pieces' : 'theme'})`,
      passed: hasThemePiece,
    },
    {
      id: 'slots',
      label: `Wear at least 2 key slots (${commission.requiredCategories.join(', ')})`,
      passed: hasRequiredSlots,
    },
    {
      id: 'rule',
      label: forbiddenViolation ? 'Forbidden style detected!' : 'No forbidden items worn',
      passed: !forbiddenViolation,
    },
    {
      id: 'flourish',
      label: 'Full outfit polish (4+ items or lip gloss)',
      passed: hasStylingFlourish,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  let stars: 0 | 1 | 2 | 3 = 0;
  if (forbiddenViolation) {
    stars = passedCount >= 2 ? 1 : 0;
  } else if (passedCount >= 4) {
    stars = 3;
  } else if (passedCount === 3) {
    stars = 2;
  } else if (passedCount >= 1) {
    stars = 1;
  }

  return {
    stars,
    checks,
    passedCount,
    forbiddenViolation,
  };
}

// ============================================================================
// 6. FASHION BRAND / DESIGNER REPUTATION LEVELS (VIP Exclusives!)
// ============================================================================

export interface FashionBrandDef {
  id: 'nocturnal_couture' | 'cyber_tokyo' | 'pastel_cloud' | 'vintage_revival';
  name: string;
  tagline: string;
  collections: CollectionId[];
  accentColor: string;
  vipRewards: {
    level: number;
    rewardId: string;
    label: string;
    kind: 'lip' | 'hair' | 'aura' | 'vouchers';
    value: string;
  }[];
}

export const FASHION_BRANDS: FashionBrandDef[] = [
  {
    id: 'nocturnal_couture',
    name: 'Nocturnal Couture',
    tagline: 'Velvet dark-romance & gilded couture house',
    collections: ['witchyThrift', 'grandCouture'],
    accentColor: '#9F1239',
    vipRewards: [
      { level: 2, rewardId: 'nocturnal_lv2', label: 'VIP Shade: Vampire Plum Lip + 2 Vouchers', kind: 'lip', value: 'vampirePlum' },
      { level: 4, rewardId: 'nocturnal_lv4', label: 'VIP Exclusive: Crimson Eclipse Aura + 20 Gems', kind: 'aura', value: 'crimson_count' },
    ],
  },
  {
    id: 'cyber_tokyo',
    name: 'Cyber-Tokyo',
    tagline: 'Shibuya street-tech & holographic silhouettes',
    collections: ['spaceAge', 'kawaiiStreet'],
    accentColor: '#0284C7',
    vipRewards: [
      { level: 2, rewardId: 'cyber_lv2', label: 'VIP Finish: Holo Glaze Lip + 2 Vouchers', kind: 'lip', value: 'holoGlaze' },
      { level: 4, rewardId: 'cyber_lv4', label: 'VIP Exclusive: Neon Circuit Aura + 20 Gems', kind: 'aura', value: 'cyber_kitsune' },
    ],
  },
  {
    id: 'pastel_cloud',
    name: 'Pastel Cloud',
    tagline: 'Dreamy fairycore & botanical tea-house atelier',
    collections: ['fairycoreMushroom', 'cozyCafe'],
    accentColor: '#DB2777',
    vipRewards: [
      { level: 2, rewardId: 'pastel_lv2', label: 'VIP Finish: Pearl Frost Gloss + 2 Vouchers', kind: 'lip', value: 'sugarFrost' },
      { level: 4, rewardId: 'pastel_lv4', label: 'VIP Exclusive: Sakura Ribbon Aura + 20 Gems', kind: 'aura', value: 'kawaii_harajuku' },
    ],
  },
  {
    id: 'vintage_revival',
    name: 'Vintage Revival',
    tagline: 'Curated 90s thrift grails & archive streetwear',
    collections: ['nostalgia90s', 'cozyCafe'],
    accentColor: '#EA580C',
    vipRewards: [
      { level: 2, rewardId: 'vintage_lv2', label: 'VIP Finish: Gold Shimmer Lip + 2 Vouchers', kind: 'lip', value: 'goldShimmer' },
      { level: 4, rewardId: 'vintage_lv4', label: 'VIP Exclusive: VHS Prism Aura + 20 Gems', kind: 'aura', value: 'arcade_90s' },
    ],
  },
];

export function computeBrandAffinity(
  brand: FashionBrandDef,
  discoveredIds: string[],
  equipped: EquippedSlots,
  inventory: OwnedItem[]
): { xp: number; level: number; nextLevelXp: number; progress: number; wornBonus: number } {
  const byId = new Map<string, OwnedItem>();
  for (const it of inventory) byId.set(it.instanceId, it);

  let discoveredCount = 0;
  for (const cid of discoveredIds) {
    const cat = getCatalogItem(cid);
    if (brand.collections.includes(cat.collectionId)) discoveredCount++;
  }

  let wornBonus = 0;
  getAllEquippedIdSet(equipped).forEach((instId) => {
    const owned = byId.get(instId);
    if (owned && brand.collections.includes(getCatalogItem(owned.catalogId).collectionId)) {
      wornBonus += 15;
    }
  });

  const xp = discoveredCount * 12 + wornBonus;
  const thresholds = [0, 24, 60, 110, 175, 260];
  let level = 1;
  for (let i = 1; i < thresholds.length; i++) {
    if (xp >= thresholds[i]) level = i + 1;
  }
  const curBase = thresholds[Math.min(level - 1, thresholds.length - 1)];
  const nextLevelXp = thresholds[Math.min(level, thresholds.length - 1)];
  const progress =
    level >= thresholds.length
      ? 1
      : Math.min(1, Math.max(0, (xp - curBase) / Math.max(1, nextLevelXp - curBase)));

  return { xp, level, nextLevelXp, progress, wornBonus };
}

// ============================================================================
// 7. 7-DAY DAILY CHECK-IN STAMP CARD & ACHIEVEMENT TROPHY WALL
// ============================================================================

export interface DailyStampReward {
  day: number;
  title: string;
  subtitle: string;
  coins?: number;
  gems?: number;
  vouchers?: number;
  unlockStamp?: FabricStampId;
  unlockRareDyeHex?: string;
  guaranteedMythicBox?: boolean;
}

export const DAILY_STAMP_REWARDS: DailyStampReward[] = [
  { day: 1, title: '50 Coins + 1 Voucher', subtitle: 'Day 1 Welcome Bonus', coins: 50, vouchers: 1 },
  { day: 2, title: '6 Prism Gems', subtitle: 'Runway Studio Gems', gems: 6 },
  { day: 3, title: '80 Coins + 4 Gems', subtitle: 'VIP Boutique Check-In', coins: 80, gems: 4 },
  { day: 4, title: '100 Coins + 1 Voucher', subtitle: 'Curator Streak Bonus', coins: 100, vouchers: 1 },
  { day: 5, title: '10 Prism Gems + 85c', subtitle: 'Collector Streak', coins: 85, gems: 10 },
  { day: 6, title: '140 Coins + 2 Vouchers', subtitle: 'Vault Collector Fuel', coins: 140, vouchers: 2 },
  { day: 7, title: 'Guaranteed Mythical Box!', subtitle: 'Day 7 Grand Finale', coins: 120, gems: 12, guaranteedMythicBox: true },
];

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
  rewardGems: number;
  rewardVouchers: number;
  accentColor: string;
  getProgress: (ctx: {
    discoveredCount: number;
    boxesOpened: number;
    fleaAndVipDeals: number;
    duelsWon: number;
    cabinetDisplayedCount: number;
    coversSaved: number;
  }) => number;
}

export const ACHIEVEMENT_TROPHIES: AchievementDef[] = [
  {
    id: 'thrift_shark',
    title: 'Thrift Shark',
    description: 'Complete 5 Flea Market bargains or VIP Market deals.',
    target: 5,
    rewardCoins: 85,
    rewardGems: 5,
    rewardVouchers: 1,
    accentColor: '#EA580C',
    getProgress: (c) => c.fleaAndVipDeals,
  },
  {
    id: 'unbox_maniac',
    title: 'Foil Ripper',
    description: 'Tear open 10 Mystery Boxes or Free Boosters.',
    target: 10,
    rewardCoins: 75,
    rewardGems: 5,
    rewardVouchers: 1,
    accentColor: '#C85A82',
    getProgress: (c) => c.boxesOpened,
  },
  {
    id: 'runway_royalty',
    title: 'Runway Royalty',
    description: 'Win 3 Head-to-Head Style Battle Duels.',
    target: 3,
    rewardCoins: 110,
    rewardGems: 10,
    rewardVouchers: 2,
    accentColor: '#9333EA',
    getProgress: (c) => c.duelsWon,
  },
  {
    id: 'curio_curator',
    title: 'Curio Curator',
    description: 'Display 4 trinkets, pets, or keepsakes inside your Curio Cabinet.',
    target: 4,
    rewardCoins: 95,
    rewardGems: 8,
    rewardVouchers: 2,
    accentColor: '#0284C7',
    getProgress: (c) => c.cabinetDisplayedCount,
  },
  {
    id: 'magazine_muse',
    title: 'Cover Star',
    description: 'Save 2 "Look of the Week" Magazine Covers to your gallery.',
    target: 2,
    rewardCoins: 100,
    rewardGems: 8,
    rewardVouchers: 1,
    accentColor: '#D97706',
    getProgress: (c) => c.coversSaved,
  },
  {
    id: 'archive_curator',
    title: 'Archive Curator',
    description: 'Discover 25 unique collectibles in your Fashion Codex.',
    target: 25,
    rewardCoins: 150,
    rewardGems: 12,
    rewardVouchers: 2,
    accentColor: '#15803D',
    getProgress: (c) => c.discoveredCount,
  },
];


