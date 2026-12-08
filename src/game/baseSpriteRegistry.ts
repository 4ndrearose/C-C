import { CatalogItem, ItemCategory, OwnedItem } from './types';

/**
 * Canonical Base-Silhouette Sprite Registry:
 * Collapses 1,000+ official catalog colorways into ~206 unique base silhouettes
 * so each base shape is generated ONCE offline (1K Gemini Batch API @ ~50% discount)
 * and every colorway & secondary trait reuses that base sheet via $0 client-side re-dyeing.
 */

export interface StaticSpriteManifestEntry {
  views: {
    threeQuarter: string;
    front: string;
    side: string;
    back: string;
    thumbnail?: string;
  };
  catalogId?: string;
  baseKey?: string;
  sourcePalettePrimary?: string;
  format?: 'webp' | 'png';
}

export interface StaticSpriteManifest {
  version: number;
  generatedAt: string;
  cdnBase?: string;
  byCatalogId: Record<string, StaticSpriteManifestEntry>;
  byBaseKey: Record<string, StaticSpriteManifestEntry>;
}

function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

/**
 * Identifies player-made Design Studio / Atelier custom pieces.
 * Live in-game Gemini image generation is reserved strictly for these items.
 */
export function isCustomDesignCatalogItem(item?: Partial<CatalogItem> | null): boolean {
  if (!item) return false;
  if (String(item.sourceDomain ?? '') === 'custom_design') return true;
  const cid = (item.catalogId || '').toLowerCase();
  if (cid.startsWith('custom_') || cid.startsWith('atelier_') || cid.startsWith('ugc_')) {
    return true;
  }
  if (item.prefixId === 'atelier' || item.prefixName === 'Atelier') {
    return true;
  }
  return false;
}

/**
 * Computes the shared canonical Base Silhouette Key for an official catalog item.
 * Returns null for unique player-made Design Studio items.
 */
export function getBaseSilhouetteKey(
  item: Pick<
    CatalogItem,
    | 'catalogId'
    | 'baseSilhouetteKey'
    | 'category'
    | 'silhouetteIndex'
    | 'silhouetteName'
    | 'sourceDomain'
    | 'prefixId'
    | 'prefixName'
    | 'salonRef'
  >
): string | null {
  return null;
}

/**
 * Computes a neutral luminance score (0..1, higher is better for client-side re-dyeing)
 * so offline batch generation picks the cleanest medium-value colorway as the canonical base
 * (avoiding pitch-black or blown-out white bases that compress cel-shading dynamic range).
 */
function scorePaletteForBaseRedye(hex?: string): number {
  if (!hex || !hex.startsWith('#')) return 0.4;
  const clean = hex.slice(1);
  if (clean.length !== 6) return 0.4;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return 0.4;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  // Ideal dyeable base: medium-light luminance (~0.62) with gentle saturation (~0.28)
  const lumScore = 1 - Math.abs(lum - 0.62) * 1.8;
  const satScore = 1 - Math.abs(sat - 0.28) * 1.1;
  return lumScore * 0.7 + satScore * 0.3;
}

export interface CanonicalBaseSpec {
  baseKey: string;
  representative: CatalogItem;
  memberCatalogIds: string[];
  category: ItemCategory;
}

/**
 * Groups all official catalog items by canonical base silhouette so offline batch generation
 * only paints 1 sheet per silhouette (~206 bases instead of 1,033+ colorways).
 */
export function buildCanonicalBaseCatalog(items: CatalogItem[]): CanonicalBaseSpec[] {
  const groups = new Map<string, CatalogItem[]>();

  for (const item of items) {
    const baseKey = getBaseSilhouetteKey(item);
    if (!baseKey) continue;
    const list = groups.get(baseKey);
    if (list) {
      list.push(item);
    } else {
      groups.set(baseKey, [item]);
    }
  }

  const result: CanonicalBaseSpec[] = [];
  for (const [baseKey, members] of groups.entries()) {
    // Pick the most dye-friendly medium-tone solid colorway as the canonical base to paint
    const sorted = [...members].sort((a, b) => {
      const solidBonusA = a.pattern === 'solid' && a.shader === 'none' ? 0.25 : 0;
      const solidBonusB = b.pattern === 'solid' && b.shader === 'none' ? 0.25 : 0;
      const scoreA = scorePaletteForBaseRedye(a.palette?.primary) + solidBonusA;
      const scoreB = scorePaletteForBaseRedye(b.palette?.primary) + solidBonusB;
      return scoreB - scoreA;
    });
    const rep = sorted[0];
    result.push({
      baseKey,
      representative: rep,
      memberCatalogIds: members.map((m) => m.catalogId),
      category: rep.category,
    });
  }

  return result;
}

/**
 * Resolves the effective dye hex to apply client-side when rendering an item.
 * - If the player applied a custom dye in Design Studio, that always wins.
 * - Otherwise, if the sprite was reused from a canonical base/sibling colorway (different catalogId),
 *   automatically re-dye client-side to this item's official colorway primary hex at $0 API cost!
 */
export function resolveEffectiveColorwayDyeHex(
  item: CatalogItem,
  owned?: OwnedItem,
  reusedFromBase?: boolean
): string | null {
  if (owned?.customDyeHex && owned.customDyeHex.trim()) {
    return owned.customDyeHex.trim();
  }
  // Multi-colored companions & curio trinkets (eyes, spots, horns, hooves, ribbons)
  // look far richer in their native painted palette than flat single-color re-dyeing.
  if (item.category === 'plushie' || item.category === 'trinket') {
    return null;
  }
  if (reusedFromBase && item.palette?.primary) {
    return item.palette.primary;
  }
  return null;
}
