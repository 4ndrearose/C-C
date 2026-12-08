import { CatalogItem, ItemCategory } from './types';
import masterCatalogJson from '../data/highrise_master_item_catalog.json';

/**
 * Official Highrise 2D Paperdoll Z-Index Layer Stack (bottom -> top)
 * Ensures hair_back sits behind body-flesh, facial overlays above skin,
 * pants/skirt under untucked shirts (or above via tucked zOffset), and
 * hair_front/hat/bag/plushie/aura in the foreground depth layers.
 */
export const HIGHRISE_LAYER_ORDER = [
  'hair_back',
  'body-flesh',
  'eye',
  'eyebrow',
  'nose',
  'mouth',
  'freckle',
  'blush',
  'shoes',
  'pants',
  'skirt',
  'shirt',
  'dress',
  'fullsuit',
  'bag',
  'plushie',
  'hat',
  'hair_front',
  'aura',
] as const;

export type HighriseSlot = (typeof HIGHRISE_LAYER_ORDER)[number];

export const HIGHRISE_Z_ORDER: Record<HighriseSlot, number> = {
  hair_back: 10,
  'body-flesh': 20,
  eye: 30,
  eyebrow: 31,
  nose: 32,
  mouth: 33,
  freckle: 40,
  blush: 41,
  shoes: 50,
  pants: 60,
  skirt: 65, // +15 zOffset when high-waisted / tucked over shirt
  shirt: 70,
  dress: 75,
  fullsuit: 75,
  bag: 85,
  plushie: 86,
  hat: 90,
  hair_front: 95,
  aura: 100,
};

export type SuppressedBodyRegion =
  | 'none'
  | 'waist_core'
  | 'chest_abdomen'
  | 'arms_posed'
  | 'legs_posed';

/**
 * Biological slots support dynamic `active_palette` tinting; manufactured items
 * use fixed baked vector color fills with zero cross-item color dependencies.
 */
export const BIOLOGICAL_HIGHRISE_SLOTS = new Set<HighriseSlot>([
  'body-flesh',
  'hair_front',
  'hair_back',
  'eye',
  'eyebrow',
  'mouth',
  'freckle',
  'blush',
]);

export function isBiologicalHighriseSlot(slot: HighriseSlot): boolean {
  return BIOLOGICAL_HIGHRISE_SLOTS.has(slot);
}

/**
 * Validates an equipped outfit against Highrise's 5 structural paperdoll rules:
 * 1. Mandatory base (`body-flesh`)
 * 2. Facial completeness (`eye`, `eyebrow`, `nose`, `mouth`)
 * 3. Valid body coverage (`shirt + pants`, `shirt + skirt`, `dress`, or `fullsuit`)
 */
export function validateHighriseOutfit(equippedSlots: Set<HighriseSlot>): boolean {
  const hasBase = equippedSlots.has('body-flesh');
  const hasFace =
    equippedSlots.has('eye') &&
    equippedSlots.has('eyebrow') &&
    equippedSlots.has('nose') &&
    equippedSlots.has('mouth');

  const hasTwoPiece =
    equippedSlots.has('shirt') &&
    (equippedSlots.has('pants') || equippedSlots.has('skirt'));
  const hasOnePiece = equippedSlots.has('dress') || equippedSlots.has('fullsuit');

  return hasBase && hasFace && (hasTwoPiece || hasOnePiece);
}

export interface EquippedLayer {
  slot: HighriseSlot;
  image: HTMLImageElement | HTMLCanvasElement;
  /** e.g., +15 for high-waisted tucked pants/skirts rendering above shirt hems */
  zOffset?: number;
  /** Optional body-flesh regions to suppress via destination-out before drawing custom garments */
  suppressedRegions?: SuppressedBodyRegion[];
}

function applyBodySuppressionMask(
  ctx: CanvasRenderingContext2D,
  regions: SuppressedBodyRegion[],
  size: number
): void {
  const active = regions.filter((r) => r !== 'none');
  if (active.length === 0) return;

  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000000';
  for (const region of active) {
    if (region === 'waist_core') {
      ctx.fillRect(size * 0.36, size * 0.52, size * 0.28, size * 0.14);
    } else if (region === 'chest_abdomen') {
      ctx.fillRect(size * 0.32, size * 0.39, size * 0.36, size * 0.26);
    } else if (region === 'arms_posed') {
      ctx.fillRect(size * 0.14, size * 0.4, size * 0.2, size * 0.28);
      ctx.fillRect(size * 0.66, size * 0.4, size * 0.2, size * 0.28);
    } else if (region === 'legs_posed') {
      ctx.fillRect(size * 0.32, size * 0.64, size * 0.36, size * 0.3);
    }
  }
  ctx.restore();
}

/**
 * Composites full-quadrant 512x512 paperdoll layers in strict Highrise z-index order
 * with support for tucked-waist zOffsets and native body-flesh suppression masks.
 */
export function renderHighrisePaperdoll(
  ctx: CanvasRenderingContext2D,
  layers: EquippedLayer[],
  size = 512
): void {
  ctx.clearRect(0, 0, size, size);

  const allSuppressed: SuppressedBodyRegion[] = [];
  for (const layer of layers) {
    if (layer.suppressedRegions) {
      allSuppressed.push(...layer.suppressedRegions);
    }
  }

  const sorted = [...layers].sort((a, b) => {
    const zA = (HIGHRISE_Z_ORDER[a.slot] ?? 50) + (a.zOffset ?? 0);
    const zB = (HIGHRISE_Z_ORDER[b.slot] ?? 50) + (b.zOffset ?? 0);
    return zA - zB;
  });

  for (const layer of sorted) {
    ctx.drawImage(layer.image, 0, 0, size, size);
    if (layer.slot === 'body-flesh' && allSuppressed.length > 0) {
      applyBodySuppressionMask(ctx, allSuppressed, size);
    }
  }
}

export interface HighriseItemBlueprint {
  item_id: string;
  item_name: string;
  slot:
    | 'hair_front'
    | 'hair_back'
    | 'hat'
    | 'shirt'
    | 'pants'
    | 'skirt'
    | 'dress'
    | 'fullsuit'
    | 'shoes'
    | 'bag'
    | 'plushie'
    | 'aura'
    | 'freckle'
    | 'blush';
  z_index_layer:
    | 'back_hair_behind_head'
    | 'facial_addon_overlay'
    | 'mid_lower_leg'
    | 'lower_leg_footwear'
    | 'mid_torso'
    | 'mid_full_body'
    | 'front_hair_top'
    | 'foreground_environment';
  silhouette_and_perspective: {
    geometric_primitive:
      | 'cylinder'
      | 'cone'
      | 'sphere'
      | 'isometric_footprint_box'
      | 'flat_graphic_plane';
    projection_mode: 'cheated_3_4_isometric' | 'straight_on_graphic_aura_only';
    centerline_offset: 'front_right_and_down' | 'back_left_and_up' | 'centered_overlay';
    elliptical_wrap_notes: string;
    compatible_body_bases: Array<'Slim' | 'Mid Size' | 'Plus Size' | 'Thick Limbs'>;
  };
  lighting_and_material: {
    material_type:
      | 'matte_cotton'
      | 'wool_stiff'
      | 'silk_shiny'
      | 'leather_plastic'
      | 'metallic_gold'
      | 'iridescent_holo'
      | 'fur_plush';
    discrete_tone_count: number;
    light_source: 'front_top_left';
    outline_rule: 'tonal_plane_only' | 'single_edge_seam' | 'lost_and_found_edges';
    shading_planes: {
      base_hex: string;
      shadow_hex: string;
      highlight_hex: string;
      hue_shift_applied: boolean;
    };
  };
  color_pipeline:
    | { mode: 'dynamic_active_palette'; active_palette_default: number; biological_feature: true }
    | { mode: 'fixed_baked_vector_fill'; cross_item_color_dependency: false };
  body_suppression: {
    suppress_native_mesh: boolean;
    suppressed_regions: SuppressedBodyRegion[];
  };
  validation_checks: {
    is_single_standalone_item: true;
    requires_companion_slot:
      | 'none'
      | 'requires_pants_or_skirt'
      | 'requires_shirt'
      | 'replaces_shirt_and_bottoms';
  };
}

export function mapBlueprintSlotToItemCategory(slot: HighriseItemBlueprint['slot']): ItemCategory {
  switch (slot) {
    case 'shirt':
      return 'top';
    case 'pants':
    case 'skirt':
      return 'bottom';
    case 'dress':
    case 'fullsuit':
      return 'fullBody';
    case 'shoes':
      return 'shoes';
    case 'bag':
      return 'bag';
    case 'plushie':
      return 'plushie';
    case 'aura':
      return 'aura';
    case 'freckle':
    case 'blush':
      return 'eyewear';
    case 'hat':
    case 'hair_front':
    case 'hair_back':
    default:
      return 'hat';
  }
}

export function createCatalogItemFromBlueprint(
  blueprint: HighriseItemBlueprint,
  catalogIdOverride?: string
): CatalogItem {
  const category = mapBlueprintSlotToItemCategory(blueprint.slot);
  const planes = blueprint.lighting_and_material.shading_planes;
  const safeHex = (hex: string | undefined, fallback: string) =>
    hex && /^#[0-9a-fA-F]{6}$/.test(hex.trim()) ? hex.trim() : fallback;

  const primary = safeHex(planes.base_hex, '#E879A9');
  const secondary = safeHex(planes.shadow_hex, '#9D3B68');
  const highlight = safeHex(planes.highlight_hex, '#FBCFE8');

  const shader =
    blueprint.lighting_and_material.material_type === 'metallic_gold'
      ? 'goldLeaf'
      : blueprint.lighting_and_material.material_type === 'iridescent_holo'
        ? 'holographic'
        : blueprint.lighting_and_material.material_type === 'leather_plastic'
          ? 'gloss'
          : 'none';

  const catalogId = (
    catalogIdOverride ||
    blueprint.item_id ||
    `${blueprint.slot}-${blueprint.item_name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
  )
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 80);

  return {
    catalogId,
    name: blueprint.item_name,
    category,
    silhouetteIndex: 0,
    silhouetteName: blueprint.slot.replace(/_/g, ' '),
    prefixId: 'atelier',
    prefixName: 'Atelier',
    rarity: 'epic',
    rarityIndex: 94,
    weightLbs: 0.8,
    baseValue: 260,
    palette: {
      id: `bp_${catalogId}`,
      name: blueprint.lighting_and_material.material_type.replace(/_/g, ' '),
      primary,
      secondary,
      accent: secondary,
      highlight,
    },
    pattern: 'solid',
    sticker: 'none',
    shader,
    collectionId: 'grandCouture',
    flavorNote: blueprint.silhouette_and_perspective.elliptical_wrap_notes,
    stats: {
      stylePower: 68,
      luckBonus: 6,
      charmBonus: 7,
      coinBonus: 8,
      peekBonus: 0,
    },
    sourcePack: 'Atelier Blueprint',
    sourceDomain: 'clothing',
    sourceCategory: blueprint.slot,
    layerOrder: HIGHRISE_Z_ORDER[blueprint.slot as HighriseSlot] ?? 70,
    overridesCategories:
      blueprint.validation_checks.requires_companion_slot === 'replaces_shirt_and_bottoms'
        ? ['top', 'bottom']
        : undefined,
  };
}

export type HighriseStyleFit = 'unisex' | 'femme' | 'masc';

export interface HighriseMasterHairEntry {
  item_id: string;
  name: string;
  slots: Array<'hair_front' | 'hair_back'>;
  active_palette_enabled: boolean;
  silhouette: string;
  lighting: string;
  style_fit?: HighriseStyleFit;
}

export interface HighriseMasterBeautyEntry {
  item_id: string;
  name: string;
  slot: 'eye' | 'eyebrow' | 'mouth' | 'blush' | 'freckle' | 'nose';
  active_palette_enabled: boolean;
  alignment?: string;
  style: string;
  notes: string;
  style_fit?: HighriseStyleFit;
}

export interface HighriseMasterFashionEntry {
  item_id: string;
  name: string;
  slot: 'shirt' | 'pants' | 'skirt' | 'dress' | 'fullsuit' | 'hat' | 'shoes' | 'bag' | 'plushie' | 'aura';
  z_order: number;
  active_palette_enabled: boolean;
  geometric_primitive:
    | 'cylinder'
    | 'cone'
    | 'sphere'
    | 'isometric_footprint_box'
    | 'flat_graphic_plane';
  centerline_offset?: 'front_right_and_down' | 'back_left_and_up' | 'centered_overlay';
  projection_mode?: 'cheated_3_4_isometric' | 'straight_on_graphic_aura_only';
  requires_companion_slot?:
    | 'none'
    | 'requires_pants_or_skirt'
    | 'requires_shirt'
    | 'replaces_shirt_and_bottoms';
  body_suppression?: SuppressedBodyRegion[];
  material: HighriseItemBlueprint['lighting_and_material']['material_type'];
  notes: string;
  style_fit?: HighriseStyleFit;
}

export type HighriseMasterEntry =
  | HighriseMasterHairEntry
  | HighriseMasterBeautyEntry
  | HighriseMasterFashionEntry;

export interface HighriseMasterCatalog {
  schema_version: string;
  total_items: number;
  engine_rules: {
    projection: string;
    light_source: string;
    rendering_style: string;
    gradient_exception: string;
    color_pipeline: {
      biological_slots_dynamic_active_palette: HighriseSlot[];
      manufactured_slots_fixed_baked_color: HighriseSlot[];
    };
    single_item_rule: string;
    inclusive_fit_tags?: HighriseStyleFit[];
    supported_body_bases?: Array<'Slim' | 'Mid Size' | 'Plus Size' | 'Thick Limbs'>;
  };
  collections: {
    hair: HighriseMasterHairEntry[];
    eyes: HighriseMasterBeautyEntry[];
    eyebrows: HighriseMasterBeautyEntry[];
    lips_mouths: HighriseMasterBeautyEntry[];
    cheeks_noses_addons: HighriseMasterBeautyEntry[];
    tops: HighriseMasterFashionEntry[];
    bottoms: HighriseMasterFashionEntry[];
    full_body: HighriseMasterFashionEntry[];
    hats: HighriseMasterFashionEntry[];
    shoes: HighriseMasterFashionEntry[];
    bags_and_plushies: HighriseMasterFashionEntry[];
    auras: HighriseMasterFashionEntry[];
  };
}

export const HIGHRISE_MASTER_CATALOG = masterCatalogJson as unknown as HighriseMasterCatalog;

export const HIGHRISE_MASTER_FASHION_ENTRIES: HighriseMasterFashionEntry[] = [
  ...HIGHRISE_MASTER_CATALOG.collections.tops,
  ...HIGHRISE_MASTER_CATALOG.collections.bottoms,
  ...HIGHRISE_MASTER_CATALOG.collections.full_body,
  ...HIGHRISE_MASTER_CATALOG.collections.hats,
  ...HIGHRISE_MASTER_CATALOG.collections.shoes,
  ...HIGHRISE_MASTER_CATALOG.collections.bags_and_plushies,
  ...HIGHRISE_MASTER_CATALOG.collections.auras,
];

export const HIGHRISE_MASTER_BEAUTY_ENTRIES: Array<
  HighriseMasterHairEntry | HighriseMasterBeautyEntry
> = [
  ...HIGHRISE_MASTER_CATALOG.collections.hair,
  ...HIGHRISE_MASTER_CATALOG.collections.eyes,
  ...HIGHRISE_MASTER_CATALOG.collections.eyebrows,
  ...HIGHRISE_MASTER_CATALOG.collections.lips_mouths,
  ...HIGHRISE_MASTER_CATALOG.collections.cheeks_noses_addons,
];

export const HIGHRISE_MASTER_ENTRIES: HighriseMasterEntry[] = [
  ...HIGHRISE_MASTER_BEAUTY_ENTRIES,
  ...HIGHRISE_MASTER_FASHION_ENTRIES,
];

export const HIGHRISE_MASTER_BY_ID = new Map<string, HighriseMasterEntry>(
  HIGHRISE_MASTER_ENTRIES.map((entry) => [entry.item_id, entry])
);

export function getMasterCatalogEntry(itemId: string): HighriseMasterEntry | undefined {
  return HIGHRISE_MASTER_BY_ID.get(itemId);
}

/**
 * Enforces Highrise's active_palette rule per item:
 * Biological slots (hair, eyes, brows, lips, freckles, blush, nose) inherit dynamic palettes,
 * while manufactured garments, accessories, piercings, and auras use fixed baked fills.
 */
export function isMasterItemActivePaletteEnabled(
  itemId: string,
  fallbackSlot?: HighriseSlot
): boolean {
  const entry = HIGHRISE_MASTER_BY_ID.get(itemId);
  if (entry) return Boolean(entry.active_palette_enabled);
  return fallbackSlot ? isBiologicalHighriseSlot(fallbackSlot) : false;
}

export interface MasterFashionPreset {
  itemId: string;
  label: string;
  slot: HighriseMasterFashionEntry['slot'];
  styleFit: HighriseStyleFit;
  zOrder: number;
  material: HighriseMasterFashionEntry['material'];
  geometricPrimitive: HighriseMasterFashionEntry['geometric_primitive'];
  idea: string;
  entry: HighriseMasterFashionEntry;
}

export function getMasterCatalogFashionPresets(
  slotFilter?: string,
  styleFitFilter?: HighriseStyleFit | 'all'
): MasterFashionPreset[] {
  let list =
    slotFilter && slotFilter !== 'auto'
      ? HIGHRISE_MASTER_FASHION_ENTRIES.filter((e) => e.slot === slotFilter)
      : HIGHRISE_MASTER_FASHION_ENTRIES;

  if (styleFitFilter && styleFitFilter !== 'all') {
    list = list.filter((e) => (e.style_fit ?? 'unisex') === styleFitFilter);
  }

  return list.map((entry) => ({
    itemId: entry.item_id,
    label: entry.name,
    slot: entry.slot,
    styleFit: entry.style_fit ?? 'unisex',
    zOrder: entry.z_order,
    material: entry.material,
    geometricPrimitive: entry.geometric_primitive,
    idea: `${entry.name} (${entry.material.replace(/_/g, ' ')}) — ${entry.notes}`,
    entry,
  }));
}

export function buildBlueprintFromMasterEntry(
  entry: HighriseMasterFashionEntry
): HighriseItemBlueprint {
  const zLayerMap: Record<
    HighriseMasterFashionEntry['slot'],
    HighriseItemBlueprint['z_index_layer']
  > = {
    shirt: 'mid_torso',
    pants: 'mid_lower_leg',
    skirt: 'mid_lower_leg',
    dress: 'mid_full_body',
    fullsuit: 'mid_full_body',
    shoes: 'lower_leg_footwear',
    bag: 'mid_torso',
    plushie: 'mid_torso',
    hat: 'front_hair_top',
    aura: 'foreground_environment',
  };

  return {
    item_id: entry.item_id,
    item_name: entry.name,
    slot: entry.slot,
    z_index_layer: zLayerMap[entry.slot],
    silhouette_and_perspective: {
      geometric_primitive: entry.geometric_primitive,
      projection_mode:
        entry.projection_mode ??
        (entry.slot === 'aura' ? 'straight_on_graphic_aura_only' : 'cheated_3_4_isometric'),
      centerline_offset:
        entry.centerline_offset ??
        (entry.slot === 'aura' ? 'centered_overlay' : 'front_right_and_down'),
      elliptical_wrap_notes: entry.notes,
      compatible_body_bases: ['Slim', 'Mid Size', 'Plus Size', 'Thick Limbs'],
    },
    lighting_and_material: {
      material_type: entry.material,
      discrete_tone_count: 3,
      light_source: 'front_top_left',
      outline_rule: 'tonal_plane_only',
      shading_planes: {
        base_hex: '#5C6678',
        shadow_hex: '#363D4B',
        highlight_hex: '#8A96AC',
        hue_shift_applied: true,
      },
    },
    color_pipeline: {
      mode: 'fixed_baked_vector_fill',
      cross_item_color_dependency: false,
    },
    body_suppression: {
      suppress_native_mesh: Boolean(entry.body_suppression && entry.body_suppression.length > 0),
      suppressed_regions:
        entry.body_suppression && entry.body_suppression.length > 0
          ? entry.body_suppression
          : ['none'],
    },
    validation_checks: {
      is_single_standalone_item: true,
      requires_companion_slot: entry.requires_companion_slot ?? 'none',
    },
  };
}

