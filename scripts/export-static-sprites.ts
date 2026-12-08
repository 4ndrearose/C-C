import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { CATALOG } from '../src/game/itemEngine';
import { ALL_VAULT_CATALOG_ITEMS } from '../src/game/monthlyVault';
import {
  EVERYDAY_BASICS_ITEMS,
  LOUNGE_INTIMATES_ITEMS,
} from '../src/game/basicsAndIntimatesCatalog';
import { WIG_CATALOG } from '../src/game/incentivesEngine';
import {
  getBaseSilhouetteKey,
  StaticSpriteManifest,
  StaticSpriteManifestEntry,
} from '../src/game/baseSpriteRegistry';
import type { CatalogItem } from '../src/game/types';

const ROOT = process.cwd();
const DB_PATH = path.join(ROOT, 'data', 'sprites.db');
const SPRITE_DIR = path.join(ROOT, 'data', 'sprites');
const OUT_MANIFEST_PATH = path.join(ROOT, 'public', 'sprites', 'manifest.json');

interface SpriteRow {
  sprite_key: string;
  catalog_id: string | null;
  item_name: string | null;
  category: string | null;
  file_name: string;
  base_key: string | null;
  created_at: number;
}

interface ViewRow {
  sprite_key: string;
  angle: string;
  file_name: string;
  created_at: number;
}

function tokenize(text: string): Set<string> {
  const stop = new Set([
    'the', 'and', 'with', 'for', 'basic', 'everyday', 'lounge', 'soft', 'cozy',
    'classic', 'simple', 'vintage', 'cute', 'mini', 'chic', 'retro', 'pastel',
    'dark', 'light', 'cream', 'white', 'black', 'pink', 'blue', 'green', 'red',
    'purple', 'gold', 'silver', 'brown', 'beige', 'grey', 'gray', 'ivory',
    'rose', 'sage', 'lilac', 'peach', 'sky', 'mint', 'plum', 'berry', 'oat',
    'charcoal', 'espresso', 'caramel', 'blush', 'butter', 'denim', 'cotton',
    'ribbed', 'knit', 'velvet', 'satin', 'silk', 'mesh', 'lace', 'plush',
  ]);
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stop.has(w))
  );
}

const SILHOUETTE_SYNONYMS: Record<string, string[]> = {
  tee: ['tee', 'tshirt', 'shirt', 'top', 'baby', 'crop', 'polo'],
  tank: ['tank', 'cami', 'camisole', 'halter', 'bralette', 'vest', 'bodysuit'],
  sweater: ['sweater', 'cardigan', 'knit', 'pullover', 'turtleneck', 'jumper', 'hoodie', 'sweatshirt', 'crewneck'],
  jacket: ['jacket', 'coat', 'blazer', 'trench', 'bomber', 'parka', 'windbreaker', 'shrug', 'bolero', 'cape', 'varsity'],
  pants: ['jeans', 'pants', 'trousers', 'cargo', 'joggers', 'sweatpants', 'leggings', 'flares', 'wide', 'slacks'],
  shorts: ['shorts', 'boxers', 'boyshort', 'bermuda', 'bloomers', 'briefs'],
  skirt: ['skirt', 'pleated', 'skort', 'tutu', 'maxi', 'midi'],
  dress: ['dress', 'gown', 'sundress', 'slip', 'pinafore', 'babydoll', 'romper', 'jumpsuit', 'overalls', 'onesie', 'pajama', 'set'],
  sneakers: ['sneakers', 'trainers', 'runners', 'canvas', 'high', 'tops', 'skater'],
  boots: ['boots', 'booties', 'platforms', 'creepers', 'combat', 'chelsea', 'uggs'],
  heels: ['heels', 'pumps', 'stilettos', 'mary', 'janes', 'sandals', 'mules', 'clogs', 'ballet', 'flats', 'loafers', 'slippers'],
  hat: ['beanie', 'cap', 'beret', 'bucket', 'fedora', 'sunhat', 'bonnet', 'headband', 'crown', 'tiara', 'bow', 'clip', 'ears'],
  eyewear: ['glasses', 'sunglasses', 'shades', 'frames', 'goggles', 'visor', 'monocle', 'wire', 'cat', 'round'],
  bag: ['bag', 'tote', 'backpack', 'purse', 'crossbody', 'clutch', 'satchel', 'messenger', 'duffel', 'shoulder', 'pouch'],
  jewelry: ['necklace', 'choker', 'pendant', 'chain', 'pearls', 'locket', 'collar', 'ribbon', 'scarf', 'earrings', 'piercing'],
  plushie: ['plush', 'plushie', 'bear', 'bunny', 'cat', 'kitty', 'dog', 'frog', 'duck', 'latte', 'cup', 'tea', 'coffee', 'book', 'phone', 'controller', 'camera', 'bouquet', 'lantern', 'wand'],
  aura: ['aura', 'sparkles', 'stars', 'petals', 'hearts', 'butterflies', 'wings', 'halo', 'clouds', 'sparkles', 'mist', 'glow'],
};

function expandSemanticGroups(tokens: Set<string>): Set<string> {
  const groups = new Set<string>();
  for (const [group, words] of Object.entries(SILHOUETTE_SYNONYMS)) {
    for (const w of words) {
      if (tokens.has(w)) {
        groups.add(group);
        break;
      }
    }
  }
  return groups;
}

function main() {
  if (!fs.existsSync(DB_PATH)) {
    console.error('No data/sprites.db found.');
    process.exit(1);
  }

  const db = new Database(DB_PATH);

  // Step 0: Auto-ingest any complete 4-view painted PNG sets on disk in data/sprites/
  // that aren't yet registered in data/sprites.db (e.g. basic_shoe_oat_sneakers, basic_bot_black_jeans, etc.)
  const existingKeys = new Set(
    (db.prepare('SELECT sprite_key FROM sprites').all() as { sprite_key: string }[]).map(
      (r) => r.sprite_key
    )
  );
  const existingViewPairs = new Set(
    (
      db.prepare('SELECT sprite_key, angle FROM sprite_views').all() as {
        sprite_key: string;
        angle: string;
      }[]
    ).map((r) => `${r.sprite_key}|${r.angle}`)
  );

  // Deduplicated master catalog across every collection in the game
  const rawAll: CatalogItem[] = [
    ...CATALOG,
    ...ALL_VAULT_CATALOG_ITEMS,
    ...EVERYDAY_BASICS_ITEMS,
    ...LOUNGE_INTIMATES_ITEMS,
  ];
  const seenIds = new Set<string>();
  const allItems: CatalogItem[] = [];
  const itemByCatalogId = new Map<string, CatalogItem>();
  for (const item of rawAll) {
    if (seenIds.has(item.catalogId)) continue;
    seenIds.add(item.catalogId);
    allItems.push(item);
    itemByCatalogId.set(item.catalogId, item);
  }

  let ingestedFromDisk = 0;
  if (fs.existsSync(SPRITE_DIR)) {
    const diskFiles = fs.readdirSync(SPRITE_DIR);
    const tqFiles = diskFiles.filter((f) => f.endsWith('__threeQuarter.png'));
    const insertSprite = db.prepare(
      'INSERT OR IGNORE INTO sprites (sprite_key, catalog_id, item_name, category, style_version, file_name, is_transparent, base_key, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)'
    );
    const insertView = db.prepare(
      'INSERT OR IGNORE INTO sprite_views (sprite_key, angle, file_name, is_transparent, created_at) VALUES (?, ?, ?, 1, ?)'
    );

    const inferCategoryFromKey = (key: string): string => {
      const low = key.toLowerCase();
      if (low.startsWith('basic_bot_') || low.startsWith('bottom_') || low.includes('_bot_')) return 'bottom';
      if (low.startsWith('basic_top_') || low.startsWith('top_') || low.includes('_top_')) return 'top';
      if (low.startsWith('basic_shoe_') || low.startsWith('shoes_') || low.includes('_shoe_')) return 'shoes';
      if (low.startsWith('basic_full_') || low.startsWith('fullbody_') || low.includes('_full_')) return 'fullBody';
      if (low.startsWith('basic_hat_') || low.startsWith('hat_')) return 'hat';
      if (low.startsWith('basic_jewel_') || low.startsWith('jewelry_')) return 'jewelry';
      if (low.startsWith('eyewear_')) return 'eyewear';
      if (low.startsWith('bag_')) return 'bag';
      if (low.startsWith('plushie_') || low.startsWith('pet_')) return 'plushie';
      if (low.startsWith('aura_')) return 'aura';
      return 'top';
    };

    const ingestTx = db.transaction(() => {
      for (const tq of tqFiles) {
        const spriteKey = tq.replace(/__threeQuarter\.png$/, '');
        if (spriteKey.startsWith('salon_wig_') || spriteKey.startsWith('salon_beauty_')) continue;
        const angles = ['threeQuarter', 'front', 'side', 'back'] as const;
        const allPresent = angles.every((ang) =>
          fs.existsSync(path.join(SPRITE_DIR, `${spriteKey}__${ang}.png`))
        );
        if (!allPresent) continue;

        const catalogId = spriteKey.split('__')[0] || spriteKey;
        const catItem = itemByCatalogId.get(catalogId);
        const stat = fs.statSync(path.join(SPRITE_DIR, tq));
        const ts = Math.round(stat.mtimeMs || Date.now());
        const bk = catItem ? getBaseSilhouetteKey(catItem) : null;

        if (!existingKeys.has(spriteKey)) {
          const thumbFile = fs.existsSync(path.join(SPRITE_DIR, `${spriteKey}.png`))
            ? `${spriteKey}.png`
            : tq;
          const info = insertSprite.run(
            spriteKey,
            catalogId,
            catItem?.name ?? catalogId,
            catItem?.category ?? inferCategoryFromKey(spriteKey),
            'v18_couture_hd',
            thumbFile,
            bk,
            ts
          );
          if (info.changes > 0) {
            existingKeys.add(spriteKey);
            ingestedFromDisk++;
          }
        }

        for (const ang of angles) {
          const pairKey = `${spriteKey}|${ang}`;
          if (!existingViewPairs.has(pairKey)) {
            insertView.run(spriteKey, ang, `${spriteKey}__${ang}.png`, ts);
            existingViewPairs.add(pairKey);
          }
        }
      }
    });
    ingestTx();
  }

  const allRows = db
    .prepare('SELECT sprite_key, catalog_id, item_name, category, file_name, base_key, created_at FROM sprites')
    .all() as SpriteRow[];
  const allViews = db
    .prepare('SELECT sprite_key, angle, file_name, created_at FROM sprite_views')
    .all() as ViewRow[];

  const viewsBySpriteKey = new Map<string, Record<string, string>>();
  for (const v of allViews) {
    const filePath = path.join(SPRITE_DIR, v.file_name);
    if (!fs.existsSync(filePath)) continue;
    let map = viewsBySpriteKey.get(v.sprite_key);
    if (!map) {
      map = {};
      viewsBySpriteKey.set(v.sprite_key, map);
    }
    map[v.angle] = `/api/sprites/${encodeURIComponent(v.sprite_key)}/view/${v.angle}?v=${v.created_at}`;
  }

  // Step 1: Backfill base_key in data/sprites.db for every existing catalog sprite!
  const stmtUpdateBaseKey = db.prepare('UPDATE sprites SET base_key = ? WHERE sprite_key = ?');
  let backfilled = 0;
  const tx = db.transaction(() => {
    for (const row of allRows) {
      if (row.base_key) continue;
      if (!row.catalog_id) continue;
      const item = itemByCatalogId.get(row.catalog_id);
      if (!item) continue;
      const bk = getBaseSilhouetteKey(item);
      if (!bk) continue;
      stmtUpdateBaseKey.run(bk, row.sprite_key);
      row.base_key = bk;
      backfilled++;
    }
  });
  tx();

  // Collect all complete 4-view painted sprites indexed by catalogId, baseKey, and category
  interface CandidateSprite {
    spriteKey: string;
    catalogId: string;
    itemName: string;
    category: string;
    baseKey: string | null;
    silhouetteIndex: number;
    isCleanBasic: boolean;
    isOrnateOrFx: boolean;
    tokens: Set<string>;
    groups: Set<string>;
    views: {
      threeQuarter: string;
      front: string;
      side: string;
      back: string;
      thumbnail?: string;
    };
  }

  const byCatalogIdCandidate = new Map<string, CandidateSprite>();
  const byBaseKeyCandidate = new Map<string, CandidateSprite>();
  const byCategoryCandidates = new Map<string, CandidateSprite[]>();

  function isCandidateOrnate(spriteKey: string, catalogId: string, itemName: string): boolean {
    const hay = `${spriteKey} ${catalogId} ${itemName}`.toLowerCase();
    if (catalogId.startsWith('basic_') && !/embroideredfloral|spellboundglow|holographicweave/.test(hay)) {
      return false;
    }
    return /holographic|celestial|haunted|witchy|spellboundglow|embroideredfloral|rarepattern|gildedtrim|patchwork|thrifted/.test(
      hay
    );
  }

  function isCandidateCleanBasic(spriteKey: string, catalogId: string): boolean {
    const hay = `${spriteKey} ${catalogId}`.toLowerCase();
    const isBasicId = hay.startsWith('basic_') || hay.startsWith('intimate_');
    const hasHeavyTraits = /embroideredfloral|spellboundglow|holographicweave/.test(hay);
    return isBasicId && !hasHeavyTraits;
  }

  const BLOCKED_CANONICAL_BASE_IDS = new Set([
    'plushie_4_celestial',
    'avatar_hair_butterfly_wolf_cut',
    'bag_3_holographic',
    'bag_4_thrifted',
  ]);

  for (const row of allRows) {
    // Never ingest salon_wig_* or salon_beauty_* thumbnail/broken-split files as 4-angle wearable bases
    if (row.sprite_key.startsWith('salon_wig_') || row.sprite_key.startsWith('salon_beauty_')) continue;
    if (row.catalog_id && BLOCKED_CANONICAL_BASE_IDS.has(row.catalog_id)) continue;
    const vmap = viewsBySpriteKey.get(row.sprite_key);
    if (!vmap || !vmap.threeQuarter || !vmap.front || !vmap.side || !vmap.back) continue;
    const catItem = row.catalog_id ? itemByCatalogId.get(row.catalog_id) : undefined;
    const category = catItem?.category || row.category || 'top';
    const text = `${row.item_name || ''} ${catItem?.silhouetteName || ''} ${row.catalog_id || ''}`;
    const tokens = tokenize(text);
    const catalogId = row.catalog_id || row.sprite_key;
    const itemName = row.item_name || row.sprite_key;
    const candidate: CandidateSprite = {
      spriteKey: row.sprite_key,
      catalogId,
      itemName,
      category,
      baseKey: row.base_key,
      silhouetteIndex: catItem?.silhouetteIndex ?? -1,
      isCleanBasic: isCandidateCleanBasic(row.sprite_key, catalogId),
      isOrnateOrFx: isCandidateOrnate(row.sprite_key, catalogId, itemName),
      tokens,
      groups: expandSemanticGroups(tokens),
      views: {
        threeQuarter: vmap.threeQuarter,
        front: vmap.front,
        side: vmap.side,
        back: vmap.back,
        thumbnail: vmap.thumbnail || vmap.threeQuarter,
      },
    };
    const prevCat = row.catalog_id ? byCatalogIdCandidate.get(row.catalog_id) : undefined;
    if (
      row.catalog_id &&
      (!prevCat || (prevCat.isOrnateOrFx && !candidate.isOrnateOrFx))
    ) {
      byCatalogIdCandidate.set(row.catalog_id, candidate);
    }
    const prevBase = row.base_key ? byBaseKeyCandidate.get(row.base_key) : undefined;
    if (
      row.base_key &&
      (!prevBase ||
        (prevBase.isOrnateOrFx && !candidate.isOrnateOrFx) ||
        (!prevBase.isCleanBasic && candidate.isCleanBasic))
    ) {
      byBaseKeyCandidate.set(row.base_key, candidate);
    }
    const list = byCategoryCandidates.get(category) ?? [];
    list.push(candidate);
    byCategoryCandidates.set(category, list);
  }

  function findBestSemanticCandidate(item: CatalogItem): CandidateSprite | null {
    const pool = byCategoryCandidates.get(item.category);
    if (!pool || pool.length === 0) return null;

    const itemTokens = tokenize(`${item.name} ${item.silhouetteName || ''}`);
    const itemGroups = expandSemanticGroups(itemTokens);
    const itemIsPlain =
      item.catalogId.startsWith('basic_') ||
      item.catalogId.startsWith('intimate_') ||
      (item.pattern === 'solid' && item.shader === 'none');
    const itemIsStraightJeans =
      item.category === 'bottom' &&
      (item.silhouetteIndex === 2 || /\b(straight|relaxed|baggy|selvedge)\b/i.test(`${item.name} ${item.silhouetteName}`));
    const itemIsFlare =
      item.category === 'bottom' &&
      (item.silhouetteIndex === 4 || /\b(flare|wide|bell|palazzo)\b/i.test(`${item.name} ${item.silhouetteName}`));

    let best: CandidateSprite = pool[0];
    let bestScore = -999;

    for (let i = 0; i < pool.length; i++) {
      const cand = pool[i];
      let score = 0;

      // Hard semantic group compatibility (pants != shorts != skirt; sneakers != boots != heels)
      if (itemGroups.size > 0) {
        let matchedGroup = false;
        for (const g of itemGroups) {
          if (cand.groups.has(g)) {
            score += 26.0;
            matchedGroup = true;
          }
        }
        if (!matchedGroup && cand.groups.size > 0) {
          score -= 28.0;
        }
      }

      // Strong silhouette match priority so straight jeans (2) NEVER map to bell-bottom flares (4)
      if (cand.silhouetteIndex === item.silhouetteIndex) {
        score += 14.0;
      } else if (itemIsStraightJeans && cand.silhouetteIndex === 4) {
        score -= 14.0;
      } else if (itemIsFlare && cand.silhouetteIndex === 2) {
        score -= 6.0;
      }

      for (const t of itemTokens) {
        if (cand.tokens.has(t)) score += 3.5;
      }

      // Clean neutral bases win decisively for Everyday Basics / solid items!
      if (itemIsPlain) {
        if (cand.isCleanBasic) score += 10.0;
        if (!cand.isOrnateOrFx) score += 5.0;
        if (cand.isOrnateOrFx) score -= 7.0;
        if (/holographic|celestial|haunted/i.test(cand.spriteKey)) score -= 8.0;
        if (/embroideredfloral/i.test(cand.spriteKey)) score -= 5.0;
      }

      // Slight deterministic tie-breaker
      if (score === bestScore) {
        const hash = Math.abs(
          item.catalogId.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 0)
        );
        if (i === hash % pool.length) {
          score += 0.2;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }
    return best;
  }

  const byCatalogId: Record<string, StaticSpriteManifestEntry> = {};
  const byBaseKey: Record<string, StaticSpriteManifestEntry> = {};

  let exactMatches = 0;
  let baseKeyMatches = 0;
  let semanticMatches = 0;

  for (const [bk, cand] of byBaseKeyCandidate.entries()) {
    byBaseKey[bk] = {
      views: cand.views,
      catalogId: cand.catalogId,
      baseKey: bk,
      format: 'png',
    };
  }

  for (const item of allItems) {
    const bk = getBaseSilhouetteKey(item);
    const exact = byCatalogIdCandidate.get(item.catalogId);
    if (exact) {
      byCatalogId[item.catalogId] = {
        views: exact.views,
        catalogId: item.catalogId,
        baseKey: bk ?? undefined,
        format: 'png',
      };
      exactMatches++;
      continue;
    }

    const baseHit = bk ? byBaseKeyCandidate.get(bk) : undefined;
    if (baseHit) {
      // Base key already exists in manifest.byBaseKey -> client automatically flags reusedFromBase: true & re-dyes!
      baseKeyMatches++;
      continue;
    }

    const semanticHit = findBestSemanticCandidate(item);
    if (semanticHit && bk) {
      // Register under this silhouette's baseKey so every colorway in this silhouette maps cleanly with reusedFromBase: true!
      byBaseKey[bk] = {
        views: semanticHit.views,
        catalogId: semanticHit.catalogId,
        baseKey: bk,
        format: 'png',
      };
      semanticMatches++;
    }
  }

  // Also include wearable 4-angle hair sprites that already exist in data/sprites.db
  let hairExact = 0;
  const existingHairCandidates = byCategoryCandidates.get('hair') ?? [];
  for (const wig of WIG_CATALOG) {
    const cid = `avatar_hair_${wig.id}`;
    const exact = byCatalogIdCandidate.get(cid);
    if (exact) {
      byCatalogId[cid] = {
        views: exact.views,
        catalogId: cid,
        format: 'png',
      };
      hairExact++;
    }
  }

  const manifest: StaticSpriteManifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    byCatalogId,
    byBaseKey,
  };

  fs.mkdirSync(path.dirname(OUT_MANIFEST_PATH), { recursive: true });
  fs.writeFileSync(OUT_MANIFEST_PATH, JSON.stringify(manifest));

  console.log(
    JSON.stringify(
      {
        backfilledBaseKeysInDb: backfilled,
        totalCatalogItems: allItems.length,
        exactMatches,
        baseKeyMatches,
        semanticBaseMatches: semanticMatches,
        manifestByCatalogIdCount: Object.keys(byCatalogId).length,
        manifestByBaseKeyCount: Object.keys(byBaseKey).length,
        wearableHairExact: hairExact,
        availableHairBases: existingHairCandidates.length,
        outPath: OUT_MANIFEST_PATH,
      },
      null,
      2
    )
  );
}

main();
