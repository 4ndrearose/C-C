import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '24mb' }));

// ============================================================================
// PERSISTENT SPRITE ASSET DATABASE (SQLite Index + Disk-Backed PNG Store)
// ============================================================================
const DATA_DIR = path.resolve(__dirname, 'data');
const SPRITE_DIR = path.join(DATA_DIR, 'sprites');
const AVATAR_DIR = path.join(DATA_DIR, 'avatars');
fs.mkdirSync(SPRITE_DIR, { recursive: true });
fs.mkdirSync(AVATAR_DIR, { recursive: true });

const SPRITE_DB_PATH = path.join(DATA_DIR, 'sprites.db');

const SPRITE_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS sprites (
    sprite_key TEXT PRIMARY KEY,
    catalog_id TEXT NOT NULL,
    item_name TEXT NOT NULL,
    category TEXT NOT NULL,
    style_version TEXT NOT NULL,
    file_name TEXT NOT NULL,
    is_transparent INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sprite_views (
    sprite_key TEXT NOT NULL,
    angle TEXT NOT NULL,
    file_name TEXT NOT NULL,
    is_transparent INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (sprite_key, angle)
  );
  CREATE TABLE IF NOT EXISTS avatar_renders (
    render_key TEXT PRIMARY KEY,
    look_hash TEXT NOT NULL,
    angle TEXT NOT NULL,
    file_name TEXT NOT NULL,
    is_transparent INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS item_blueprints (
    sprite_key TEXT PRIMARY KEY,
    item_id TEXT NOT NULL,
    item_name TEXT NOT NULL,
    slot TEXT NOT NULL,
    app_category TEXT NOT NULL,
    spec_json TEXT NOT NULL,
    style_version TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
`;

function removeSpriteDbFiles(): void {
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    const target = `${SPRITE_DB_PATH}${suffix}`;
    try {
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    } catch {
      // Ignore already-removed files
    }
  }
}

function openHealthySpriteDb(): Database.Database {
  const initDb = (): Database.Database => {
    const db = new Database(SPRITE_DB_PATH);
    // Use DELETE journal mode + FULL synchronous so abrupt container restarts or snapshot restores
    // never leave mismatched -wal/-shm sidecar files that corrupt the database disk image.
    db.pragma('journal_mode = DELETE');
    db.pragma('synchronous = FULL');
    const check = db.pragma('quick_check', { simple: true });
    if (check !== 'ok') {
      db.close();
      throw new Error(`SQLite quick_check failed: ${String(check)}`);
    }
    db.exec(SPRITE_SCHEMA_SQL);
    // Non-destructive migration for canonical base-silhouette deduplication ($0 sibling colorway reuse)
    try {
      db.exec('ALTER TABLE sprites ADD COLUMN base_key TEXT');
    } catch {
      // Column already exists
    }
    try {
      db.exec('CREATE INDEX IF NOT EXISTS idx_sprites_base_key ON sprites(base_key)');
    } catch {
      // Non-fatal
    }
    // Smoke-test read across core tables to guarantee index pages are intact
    db.prepare('SELECT COUNT(*) FROM sprites').get();
    db.prepare('SELECT COUNT(*) FROM sprite_views').get();
    db.prepare('SELECT COUNT(*) FROM item_blueprints').get();
    return db;
  };

  try {
    return initDb();
  } catch (err) {
    console.warn('[sprites] Detected corrupted SQLite database — rebuilding cleanly:', err);
    removeSpriteDbFiles();
    return initDb();
  }
}

const spriteDb = openHealthySpriteDb();

const SPRITE_ANGLES = ['front', 'threeQuarter', 'side', 'back'] as const;
type SpriteAngle = (typeof SPRITE_ANGLES)[number];

const stmtGetSprite = spriteDb.prepare('SELECT * FROM sprites WHERE sprite_key = ?');
const stmtFindSpriteByCatalogId = spriteDb.prepare(
  'SELECT * FROM sprites WHERE catalog_id = ? ORDER BY is_transparent DESC, created_at DESC LIMIT 1'
);
const stmtFindSpriteByBaseKey = spriteDb.prepare(
  'SELECT * FROM sprites WHERE base_key = ? ORDER BY is_transparent DESC, created_at DESC LIMIT 1'
);
const stmtGetSpriteViews = spriteDb.prepare(
  'SELECT sprite_key, angle, file_name, is_transparent, created_at FROM sprite_views WHERE sprite_key = ?'
);
const stmtGetSpriteView = spriteDb.prepare(
  'SELECT sprite_key, angle, file_name, is_transparent, created_at FROM sprite_views WHERE sprite_key = ? AND angle = ?'
);
const stmtListCompleteViewKeys = spriteDb.prepare(
  'SELECT sprite_key, COUNT(*) as view_count FROM sprite_views GROUP BY sprite_key'
);
const stmtUpsertSpriteView = spriteDb.prepare(`
  INSERT INTO sprite_views (sprite_key, angle, file_name, is_transparent, created_at)
  VALUES (@sprite_key, @angle, @file_name, @is_transparent, @created_at)
  ON CONFLICT(sprite_key, angle) DO UPDATE SET
    file_name = excluded.file_name,
    is_transparent = excluded.is_transparent,
    created_at = excluded.created_at
`);
const stmtDeleteSpriteViews = spriteDb.prepare('DELETE FROM sprite_views WHERE sprite_key = ?');
const stmtUpsertSprite = spriteDb.prepare(`
  INSERT INTO sprites (sprite_key, catalog_id, item_name, category, style_version, file_name, is_transparent, created_at, base_key)
  VALUES (@sprite_key, @catalog_id, @item_name, @category, @style_version, @file_name, @is_transparent, @created_at, @base_key)
  ON CONFLICT(sprite_key) DO UPDATE SET
    item_name = excluded.item_name,
    category = excluded.category,
    style_version = excluded.style_version,
    file_name = excluded.file_name,
    is_transparent = excluded.is_transparent,
    created_at = excluded.created_at,
    base_key = COALESCE(excluded.base_key, sprites.base_key)
`);
const stmtMarkTransparent = spriteDb.prepare(
  'UPDATE sprites SET is_transparent = 1 WHERE sprite_key = ?'
);

const stmtGetAvatar = spriteDb.prepare('SELECT * FROM avatar_renders WHERE render_key = ?');
const stmtUpsertAvatar = spriteDb.prepare(`
  INSERT INTO avatar_renders (render_key, look_hash, angle, file_name, is_transparent, created_at)
  VALUES (@render_key, @look_hash, @angle, @file_name, @is_transparent, @created_at)
  ON CONFLICT(render_key) DO UPDATE SET
    look_hash = excluded.look_hash,
    angle = excluded.angle,
    file_name = excluded.file_name,
    is_transparent = excluded.is_transparent,
    created_at = excluded.created_at
`);
const stmtMarkAvatarTransparent = spriteDb.prepare(
  'UPDATE avatar_renders SET is_transparent = 1 WHERE render_key = ?'
);
const stmtListBlueprints = spriteDb.prepare(
  'SELECT * FROM item_blueprints WHERE style_version = ? ORDER BY created_at DESC LIMIT 60'
);
const stmtUpsertBlueprint = spriteDb.prepare(`
  INSERT INTO item_blueprints (sprite_key, item_id, item_name, slot, app_category, spec_json, style_version, created_at)
  VALUES (@sprite_key, @item_id, @item_name, @slot, @app_category, @spec_json, @style_version, @created_at)
  ON CONFLICT(sprite_key) DO UPDATE SET
    item_id = excluded.item_id,
    item_name = excluded.item_name,
    slot = excluded.slot,
    app_category = excluded.app_category,
    spec_json = excluded.spec_json,
    style_version = excluded.style_version,
    created_at = excluded.created_at
`);

const SAFE_KEY_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const CURRENT_STYLE_VERSION = 'v18_couture_hd';
const AVATAR_STYLE_VERSION = 'v6_highrise_chroma';

// ============================================================================
// HIGHRISE PAPERDOLL TECHNICAL ARCHITECT (GEMINI 4 NEON + STRUCTURED JSON SCHEMA)
// ============================================================================
const HIGHRISE_ARCHITECT_SYSTEM_INSTRUCTION = `You are a Senior Highrise Avatar Item Designer & Paperdoll Technical Architect.
Your job is to design wearable avatar items that strictly conform to the Highrise 2D Paperdoll Engine and fit seamlessly onto the attached 4-view canvas doll reference sheets.

Every item you output MUST obey these five architectural pillars:

1. PERSPECTIVE & GEOMETRY
- Projection: Top-down, cheated 3/4 isometric grid (avatar's left side faces forward; right side recedes and narrows).
- Primitives: Conceptualize torsos/limbs/pants as cylinders and skirts/dresses as cones. All collars, waistbands, cuffs, and hems must curve along elliptical paths matching the isometric incline—never flat horizontal lines.
- Centerline Offsets: Front-facing details (zippers, ties, necklaces, hat logos) shift slightly RIGHT and DOWN. Back-facing details (backpacks, wings, ponytails) shift slightly LEFT and UP.
- Category-Specific Perspective:
  * Shoes: Grounded on a 3/4 top-down isometric footprint box (never a flat side profile).
  * Bags & Plushies/Animal Buddies: Rendered in 3/4 top-down perspective (never straight-on).
  * Auras: May be drawn straight-on with little or no skew only when graphic/geometric.

2. LIGHTING, CEL SHADING & COLOR
- Style: Flat-vector cel shading with 2–3 discrete tonal planes per material. NO soft gradients, NO Gaussian blurs, and NO painterly fills (only face makeup/blush or special effects may use layered opacity).
- Outlines: Avoid heavy outlines. Define form using tonal plane changes; use single-edge or "lost and found" lines only for functional seams or folds.
- Light Source: Front, top-left.
  * Shirts/Dresses: Strong core shadow on the left side of the body.
  * Hair/Hats: Spherical lighting; lightest above the forehead and left temple (bangs), darkest at the right-side back.
  * Shoes: Highlight on the front-left toe/corner.
- Shadow Math: Increase base color saturation by 5–10 digits and brightness by 10–15 digits to prevent muddy shadows. Avoid uncontrolled hue shifting except for metals, gold (lemon-yellow highlight → warm yellow midtone → orange shadow), gemstones, iridescent/holo materials, and yellow fabrics (shift shadows toward orange).

3. LAYER STACK, SLOTS & SINGLE-ITEM RULE
- Single-Item Constraint: Output exactly ONE standalone item per slot. Never bundle detachable accessories (e.g., do not combine hair with detachable clips or animal ears).
- Valid System Slots (Bottom-to-Top Z-Index):
  1. body-flesh (base body; supports Slim, Mid Size, Plus Size, Thick Limbs)
  2. hair_back (renders behind head and shoulders)
  3. eye, eyebrow, nose, mouth, freckle, blush (facial base & overlays)
  4. pants / skirt (mid-lower layer; sits under shirt hems unless tucked)
  5. shoes (lower leg layer; clips beneath or wraps over pant cuffs)
  6. shirt (mid layer; requires pants or skirt)
  7. dress / fullsuit (mid layer; replaces shirt + pants/skirt)
  8. hair_front (renders above facial features and upper-body clothing)
  9. aura, bag (outermost foreground/environment depth)

4. DYNAMIC PALETTE VS. FIXED COLOR
- Dynamic Palette (\`active_palette\` tintable): Biological features ONLY (body-flesh, hair_front, hair_back, eye, eyebrow, mouth, facial hair, freckles, blush, animal fur/scales).
- Fixed Baked Color (non-tintable): Manufactured items ONLY (shirt, pants, skirt, dress, fullsuit, shoes, bag, aura, accessories). Never create cross-item color dependencies (e.g., a shirt that tints to match hair or eye color).

5. BODY PART SUPPRESSION & SILHOUETTE
- Items must read clearly at mobile phone scale; exaggerate silhouettes and add dynamic fabric flow without breaking base attachment points (neckline, waistline, wrists).
- If a garment requires a custom silhouette (e.g., corset waist, muscular torso, posed arms/legs), explicitly flag which native \`body-flesh\` regions must be suppressed.

OUTPUT REQUIREMENT: Return ONLY valid JSON conforming strictly to the provided response schema.`;

const HIGHRISE_ITEM_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'item_id',
    'item_name',
    'slot',
    'z_index_layer',
    'silhouette_and_perspective',
    'lighting_and_material',
    'color_pipeline',
    'body_suppression',
    'validation_checks',
  ],
  properties: {
    item_id: {
      type: 'string',
      description: "Slug format: <slot>-<short_name>, e.g. 'shirt-coral_crop_jacket'",
    },
    item_name: {
      type: 'string',
    },
    slot: {
      type: 'string',
      enum: [
        'hair_front',
        'hair_back',
        'hat',
        'shirt',
        'pants',
        'skirt',
        'dress',
        'fullsuit',
        'shoes',
        'bag',
        'plushie',
        'aura',
        'freckle',
        'blush',
      ],
    },
    z_index_layer: {
      type: 'string',
      enum: [
        'back_hair_behind_head',
        'facial_addon_overlay',
        'mid_lower_leg',
        'lower_leg_footwear',
        'mid_torso',
        'mid_full_body',
        'front_hair_top',
        'foreground_environment',
      ],
    },
    silhouette_and_perspective: {
      type: 'object',
      additionalProperties: false,
      required: [
        'geometric_primitive',
        'projection_mode',
        'centerline_offset',
        'elliptical_wrap_notes',
        'compatible_body_bases',
      ],
      properties: {
        geometric_primitive: {
          type: 'string',
          enum: ['cylinder', 'cone', 'sphere', 'isometric_footprint_box', 'flat_graphic_plane'],
        },
        projection_mode: {
          type: 'string',
          enum: ['cheated_3_4_isometric', 'straight_on_graphic_aura_only'],
        },
        centerline_offset: {
          type: 'string',
          enum: ['front_right_and_down', 'back_left_and_up', 'centered_overlay'],
        },
        elliptical_wrap_notes: {
          type: 'string',
          description: 'How collars, waistbands, cuffs, or hems curve around the 3/4 avatar.',
        },
        compatible_body_bases: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['Slim', 'Mid Size', 'Plus Size', 'Thick Limbs'],
          },
        },
      },
    },
    lighting_and_material: {
      type: 'object',
      additionalProperties: false,
      required: [
        'material_type',
        'discrete_tone_count',
        'light_source',
        'outline_rule',
        'shading_planes',
      ],
      properties: {
        material_type: {
          type: 'string',
          enum: [
            'matte_cotton',
            'wool_stiff',
            'silk_shiny',
            'leather_plastic',
            'metallic_gold',
            'iridescent_holo',
            'fur_plush',
          ],
        },
        discrete_tone_count: {
          type: 'integer',
          minimum: 2,
          maximum: 3,
        },
        light_source: {
          type: 'string',
          enum: ['front_top_left'],
        },
        outline_rule: {
          type: 'string',
          enum: ['tonal_plane_only', 'single_edge_seam', 'lost_and_found_edges'],
        },
        shading_planes: {
          type: 'object',
          additionalProperties: false,
          required: ['base_hex', 'shadow_hex', 'highlight_hex', 'hue_shift_applied'],
          properties: {
            base_hex: { type: 'string' },
            shadow_hex: { type: 'string' },
            highlight_hex: { type: 'string' },
            hue_shift_applied: { type: 'boolean' },
          },
        },
      },
    },
    color_pipeline: {
      anyOf: [
        {
          type: 'object',
          additionalProperties: false,
          required: ['mode', 'active_palette_default', 'biological_feature'],
          properties: {
            mode: { type: 'string', enum: ['dynamic_active_palette'] },
            active_palette_default: { type: 'integer', minimum: 0, maximum: 100 },
            biological_feature: { type: 'boolean', enum: [true] },
          },
        },
        {
          type: 'object',
          additionalProperties: false,
          required: ['mode', 'cross_item_color_dependency'],
          properties: {
            mode: { type: 'string', enum: ['fixed_baked_vector_fill'] },
            cross_item_color_dependency: { type: 'boolean', enum: [false] },
          },
        },
      ],
    },
    body_suppression: {
      type: 'object',
      additionalProperties: false,
      required: ['suppress_native_mesh', 'suppressed_regions'],
      properties: {
        suppress_native_mesh: { type: 'boolean' },
        suppressed_regions: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['none', 'waist_core', 'chest_abdomen', 'arms_posed', 'legs_posed'],
          },
        },
      },
    },
    validation_checks: {
      type: 'object',
      additionalProperties: false,
      required: ['is_single_standalone_item', 'requires_companion_slot'],
      properties: {
        is_single_standalone_item: { type: 'boolean', enum: [true] },
        requires_companion_slot: {
          type: 'string',
          enum: ['none', 'requires_pants_or_skirt', 'requires_shirt', 'replaces_shirt_and_bottoms'],
        },
      },
    },
  },
} as const;

interface HighriseItemBlueprint {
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
  z_index_layer: string;
  silhouette_and_perspective: {
    geometric_primitive: string;
    projection_mode: string;
    centerline_offset: string;
    elliptical_wrap_notes: string;
    compatible_body_bases: string[];
  };
  lighting_and_material: {
    material_type: string;
    discrete_tone_count: number;
    light_source: 'front_top_left';
    outline_rule: string;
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
    suppressed_regions: string[];
  };
  validation_checks: {
    is_single_standalone_item: true;
    requires_companion_slot: string;
  };
}

interface BlueprintRow {
  sprite_key: string;
  item_id: string;
  item_name: string;
  slot: string;
  app_category: string;
  spec_json: string;
  style_version: string;
  created_at: number;
}

function mapHighriseSlotToAppCategory(slot: string): string {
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

async function generateHighriseBlueprint(
  ai: GoogleGenAI,
  idea: string,
  preferredSlot?: string
): Promise<HighriseItemBlueprint> {
  // Pin static reference sheets first in the prompt to maximize Gemini 4 Neon implicit prefix caching
  const blankRef = getCategoryReferenceBase64('blank');
  const mappedPreferred = preferredSlot ? mapHighriseSlotToAppCategory(preferredSlot) : 'blank';
  const catRef =
    preferredSlot && mappedPreferred !== 'blank'
      ? getCategoryReferenceBase64(mappedPreferred)
      : null;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (blankRef) {
    parts.push({ inlineData: { mimeType: 'image/png', data: blankRef } });
  }
  if (catRef && catRef !== blankRef) {
    parts.push({ inlineData: { mimeType: 'image/png', data: catRef } });
  }

  const slotDirective =
    preferredSlot && preferredSlot !== 'auto'
      ? `Target slot constraint: design this item specifically for the "${preferredSlot}" slot.`
      : 'Choose the single best matching Highrise slot from the schema enum for this concept.';

  parts.push({
    text: `Design a single standalone Highrise paperdoll item specification for the concept: "${idea.trim()}".
${slotDirective}
Return strictly valid JSON conforming to the schema. Ensure base_hex, shadow_hex, and highlight_hex are valid 6-digit hex color strings (e.g., #E66B5B) obeying Highrise shadow saturation/brightness math.`,
  });

  const response = await ai.models.generateContent({
    model: 'gemini-4-neon',
    contents: { parts },
    config: {
      systemInstruction: HIGHRISE_ARCHITECT_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseJsonSchema: HIGHRISE_ITEM_JSON_SCHEMA,
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini 4 Neon returned an empty Highrise blueprint.');
  }
  return JSON.parse(rawText) as HighriseItemBlueprint;
}

// Official 4-view Highrise fitting reference sheets (loaded once from disk for multimodal Gemini grounding)
const REF_ASSETS_DIR = path.resolve(__dirname, 'public', 'assets', 'aistudio');
const CATEGORY_REF_FILES: Record<string, string> = {
  blank: 'highrise_blank_canvas_doll_4views_553256e8.png',
  hat: 'highrise_fit_hats_tops_4views_ec4d468a.png',
  top: 'highrise_fit_hats_tops_4views_ec4d468a.png',
  bottom: 'image_e25c5c8f.png',
  full_body: 'highrise_fit_fullbody_4views_cd50ca51.png',
  fullBody: 'highrise_fit_fullbody_4views_cd50ca51.png',
  shoes: 'highrise_fitting_examples_accessories_4views_0b81fa13.png',
  bag: 'highrise_fitting_examples_accessories_4views_0b81fa13.png',
  plushie: 'highrise_fitting_examples_accessories_4views_0b81fa13.png',
  aura: 'highrise_fitting_examples_accessories_4views_0b81fa13.png',
  eyewear: 'highrise_fitting_examples_accessories_4views_0b81fa13.png',
  jewelry: 'highrise_fitting_examples_accessories_4views_0b81fa13.png',
};
const refImageCache = new Map<string, string>();

function getCategoryReferenceBase64(category?: string, catalogId?: string): string | null {
  const cid = (catalogId || '').toLowerCase();
  let key = category || 'blank';
  if (cid.startsWith('full_body-') || cid.startsWith('fullbody_') || key === 'fullBody') key = 'full_body';
  else if (cid.startsWith('shoes-') || cid.startsWith('shoes_')) key = 'shoes';
  else if (cid.startsWith('bottom-') || cid.startsWith('bottom_')) key = 'bottom';
  else if (cid.startsWith('top-') || cid.startsWith('top_')) key = 'top';
  else if (cid.startsWith('bag-') || cid.startsWith('bag_')) key = 'bag';
  else if (cid.startsWith('pet_') || cid.startsWith('plushie-') || cid.startsWith('plushie_') || cid.startsWith('handheld-')) key = 'plushie';
  else if (cid.startsWith('aura-') || cid.startsWith('aura_')) key = 'aura';
  else if (cid.startsWith('hat-') || cid.startsWith('hat_')) key = 'hat';
  else if (cid.startsWith('trinket_') || key === 'trinket' || cid.startsWith('furniture_') || key === 'furniture' || key === 'decor') return null;

  const fileName = CATEGORY_REF_FILES[key] ?? CATEGORY_REF_FILES.blank;
  if (refImageCache.has(fileName)) return refImageCache.get(fileName)!;
  const fullPath = path.join(REF_ASSETS_DIR, fileName);
  if (!fs.existsSync(fullPath)) return null;
  try {
    const b64 = fs.readFileSync(fullPath).toString('base64');
    refImageCache.set(fileName, b64);
    return b64;
  } catch {
    return null;
  }
}

// Permanent Painted-Art Vault: NEVER purge or delete painted sprites on startup!
// Instead, automatically re-index any painted PNG/WebP files found on disk back into SQLite
// so even after an abrupt restart or DB rebuild, already-painted art never needs to be regenerated.
function reindexDiskSpritesOnBoot(): void {
  try {
    if (!fs.existsSync(SPRITE_DIR)) return;
    const files = fs.readdirSync(SPRITE_DIR);
    const anglePattern = /^(.*)__(front|threeQuarter|side|back)\.(png|webp)$/;
    const discoveredKeys = new Map<string, { mainFile?: string; views: Partial<Record<SpriteAngle, string>> }>();

    for (const fname of files) {
      if (fname.endsWith('.meta.json')) continue;
      const angleMatch = fname.match(anglePattern);
      if (angleMatch) {
        const key = angleMatch[1];
        const angle = angleMatch[2] as SpriteAngle;
        if (!SAFE_KEY_RE.test(key)) continue;
        const entry = discoveredKeys.get(key) ?? { views: {} };
        entry.views[angle] = fname;
        discoveredKeys.set(key, entry);
      } else if (fname.endsWith('.png') || fname.endsWith('.webp')) {
        const key = fname.replace(/\.(png|webp)$/, '');
        if (!SAFE_KEY_RE.test(key)) continue;
        const entry = discoveredKeys.get(key) ?? { views: {} };
        entry.mainFile = fname;
        discoveredKeys.set(key, entry);
      }
    }

    let restoredCount = 0;
    const now = Date.now();
    for (const [key, entry] of discoveredKeys.entries()) {
      const existingSprite = stmtGetSprite.get(key) as SpriteRow | undefined;
      if (!existingSprite) {
        let meta: { catalogId?: string; itemName?: string; category?: string; styleVersion?: string } = {};
        const metaPath = path.join(SPRITE_DIR, `${key}.meta.json`);
        if (fs.existsSync(metaPath)) {
          try {
            meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
          } catch {
            meta = {};
          }
        }
        const inferredCatalogId = meta.catalogId || key.split('__')[0] || key;
        const primaryFile = entry.mainFile || entry.views.threeQuarter || entry.views.front || `${key}.png`;
        if (fs.existsSync(path.join(SPRITE_DIR, primaryFile))) {
          stmtUpsertSprite.run({
            sprite_key: key,
            catalog_id: inferredCatalogId,
            item_name: meta.itemName || inferredCatalogId,
            category: meta.category || 'top',
            style_version: meta.styleVersion || CURRENT_STYLE_VERSION,
            file_name: primaryFile,
            is_transparent: Object.keys(entry.views).length > 0 ? 1 : 0,
            created_at: now,
          });
          restoredCount++;
        }
      }

      for (const angle of SPRITE_ANGLES) {
        const vf = entry.views[angle];
        if (!vf) continue;
        const existingView = stmtGetSpriteView.get(key, angle);
        if (!existingView) {
          stmtUpsertSpriteView.run({
            sprite_key: key,
            angle,
            file_name: vf,
            is_transparent: 1,
            created_at: now,
          });
        }
      }
    }

    if (restoredCount > 0) {
      console.log(`[sprites] Auto-reindexed ${restoredCount} permanently saved sprites from disk.`);
    }
  } catch (err) {
    console.warn('[sprites] Disk sprite re-index skipped:', err);
  }
}
reindexDiskSpritesOnBoot();

function readImageDimensionsQuick(filePath: string): { width: number; height: number } | null {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(36);
    const bytesRead = fs.readSync(fd, buf, 0, 36, 0);
    fs.closeSync(fd);
    if (bytesRead < 30) return null;
    // PNG header
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    // WebP header (RIFF....WEBP)
    if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') {
      const chunk = buf.slice(12, 16).toString('ascii');
      if (chunk === 'VP8X') {
        const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        return { width: w, height: h };
      }
      if (chunk === 'VP8L') {
        const b = buf.readUInt32LE(21);
        return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
      }
      if (chunk === 'VP8 ') {
        return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Purges any legacy narrow (360x640 / 720x1280) sliced aura view files on boot so they
 * regenerate cleanly at full unclipped wide 1280x1280 format with complete wings/hearts/butterflies.
 */
function purgeNarrowLegacyAuraSpritesOnBoot(): void {
  try {
    if (!fs.existsSync(SPRITE_DIR)) return;
    const files = fs.readdirSync(SPRITE_DIR);
    const viewPattern = /^(.*)__(front|threeQuarter|side|back)\.(png|webp)$/;
    const narrowAuraKeys = new Set<string>();

    for (const fname of files) {
      if (!fname.toLowerCase().includes('aura')) continue;
      const m = fname.match(viewPattern);
      if (!m) continue;
      const dims = readImageDimensionsQuick(path.join(SPRITE_DIR, fname));
      if (dims && dims.width > 0 && dims.height > 0 && dims.width < dims.height * 0.85) {
        narrowAuraKeys.add(m[1]);
      }
    }

    if (narrowAuraKeys.size === 0) return;

    const stmtDeleteSprite = spriteDb.prepare('DELETE FROM sprites WHERE sprite_key = ?');
    for (const key of narrowAuraKeys) {
      stmtDeleteSpriteViews.run(key);
      stmtDeleteSprite.run(key);
      for (const fname of files) {
        if (fname === `${key}.png` || fname === `${key}.webp` || fname === `${key}.meta.json` || fname.startsWith(`${key}__`)) {
          try {
            fs.unlinkSync(path.join(SPRITE_DIR, fname));
          } catch {
            // Ignore unlink error
          }
        }
      }
    }
    console.log(`[sprites] Purged ${narrowAuraKeys.size} legacy narrow-clipped aura sprite set(s) for clean wide regeneration.`);
  } catch (err) {
    console.warn('[sprites] Narrow aura hygiene skipped:', err);
  }
}
purgeNarrowLegacyAuraSpritesOnBoot();
const inFlightSpriteGenerations = new Map<
  string,
  Promise<{
    url: string;
    sheetUrl?: string;
    isSheet: boolean;
    isTransparent: boolean;
    hasAllViews: boolean;
    views?: Record<SpriteAngle, string>;
    filePath: string;
  }>
>();
const inFlightAvatarGenerations = new Map<string, Promise<{ url: string; isTransparent: boolean; filePath: string }>>();

function sanitizeSpriteKey(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned || 'unknown_item';
}

interface SpriteRow {
  sprite_key: string;
  catalog_id: string;
  item_name: string;
  category: string;
  style_version: string;
  file_name: string;
  is_transparent: number;
  created_at: number;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// POST /api/appraise — AI Antique Appraiser (Professor Barnaby Quirk)
app.post('/api/appraise', async (req, res) => {
  try {
    const { itemName, category, rarity, prefix, pattern, paletteName, baseValue } = req.body ?? {};
    if (!itemName || typeof itemName !== 'string') {
      res.status(400).json({ error: 'Item details are required for appraisal.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Antique Appraiser requires a Gemini API key. Check your key in Settings > Secrets.',
      });
      return;
    }

    const prompt = `Appraise this quirky thrift-shop collectible for our cozy cartoon antique game:
Item: ${itemName}
Category: ${category || 'curio'}
Rarity Tier: ${rarity || 'rare'}
Adjective: ${prefix || 'vintage'}
Surface Pattern: ${pattern || 'solid'}
Colorway: ${paletteName || 'classic'}
Base Market Value: ${baseValue || 50} coins

Write a hilarious, charming, whimsical 2-sentence backstory as eccentric antique show appraiser "Professor Barnaby Quirk". Invent a funny provenance year (e.g., "c. 1974", "c. 1993", "c. 1889"), a grand appraiser title for this exact piece, a punchy 4-8 word verdict, and a value multiplier between 1.3 and 2.2 (higher for Epic/Mythic items).`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are Professor Barnaby Quirk, a delightfully dramatic and witty antique appraiser in a cozy cartoon thrift-shopping game like Animal Crossing meets Antiques Roadshow. Keep responses concise, family-friendly, and genuinely funny.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            appraiserTitle: {
              type: Type.STRING,
              description: 'A dramatic museum-worthy nickname for the item (3-6 words).',
            },
            backstory: {
              type: Type.STRING,
              description: 'Hilarious 2-sentence whimsical provenance story (max 45 words).',
            },
            provenanceYear: {
              type: Type.STRING,
              description: 'Short approximate era or year such as "c. 1987" or "c. 1962".',
            },
            multiplier: {
              type: Type.NUMBER,
              description: 'Resale value multiplier between 1.25 and 2.25.',
            },
            verdict: {
              type: Type.STRING,
              description: 'Short punchy appraiser exclamation (4-8 words).',
            },
          },
          required: ['appraiserTitle', 'backstory', 'provenanceYear', 'multiplier', 'verdict'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    const parsed = JSON.parse(rawText);

    const clampedMultiplier = Math.min(
      2.25,
      Math.max(1.25, Number(parsed.multiplier) || 1.5)
    );

    res.json({
      appraiserTitle: String(parsed.appraiserTitle || `Certified ${itemName}`),
      backstory: String(
        parsed.backstory ||
          'Discovered wrapped in vintage newspaper inside a remarkably tidy attic trunk.'
      ),
      provenanceYear: String(parsed.provenanceYear || 'c. 1984'),
      multiplier: Number(clampedMultiplier.toFixed(2)),
      verdict: String(parsed.verdict || 'A positively splendid thrift discovery!'),
      appraisedAt: Date.now(),
    });
  } catch (err: unknown) {
    console.error('Appraisal API error:', err);
    const message =
      err instanceof Error ? err.message : 'Unable to reach Professor Quirk right now.';
    res.status(502).json({
      error: `Appraisal failed: ${message}`,
    });
  }
});

// POST /api/auction-banter — Dynamic AI Rival Trash-Talk & Locker Rumor for Storage Unit Auctions
app.post('/api/auction-banter', async (req, res) => {
  try {
    const { unitName, crateCount, hintedCategories } = req.body ?? {};
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured for live AI auction banter.',
      });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `A storage unit auction just rolled open: "${unitName || 'Unit #104'}" with ${crateCount || 4} crates inside. Peeking out are clues of: ${(hintedCategories || ['vintage collectibles']).join(', ')}.
Generate one juicy 1-sentence locker rumor from the facility manager and one short witty 1-sentence opening quip (under 12 words each) for each of our 3 cartoon rivals:
- barnaby (Big Barn: loud flipper who loves big hauls)
- margo (Madame Margo: posh antique dealer with opera glasses)
- sid (Skater Sid: chill 90s bargain hunter)`,
      config: {
        systemInstruction:
          'You write punchy, charming cartoon dialogue for a cozy Storage Wars style thrift game.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            rumor: { type: Type.STRING },
            barnaby: { type: Type.STRING },
            margo: { type: Type.STRING },
            sid: { type: Type.STRING },
          },
          required: ['rumor', 'barnaby', 'margo', 'sid'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '').trim());
    res.json(parsed);
  } catch (err: unknown) {
    console.error('Auction banter API error:', err);
    res.status(502).json({ error: 'Could not fetch live auction banter.' });
  }
});

// POST /api/style-battle/judge — Live Gemini Fashion Magazine Editorial Review & Cover Headlines
app.post('/api/style-battle/judge', async (req, res) => {
  try {
    const {
      challengeTitle,
      challengeBrief,
      requiredTags = [],
      wornItems = [],
      playerScore = 70,
      rivalName = 'Rival',
      rivalScore = 65,
      didWin = true,
    } = req.body ?? {};

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured for live Fashion Judging. Check Settings > Secrets.',
      });
      return;
    }

    const prompt = `You are the chief fashion editor of VOGUE-RISE & PIXEL CHIC magazine judging a runway duel.
Theme: "${challengeTitle || 'Runway Showdown'}"
Brief: ${challengeBrief || 'High-fashion editorial showcase'}
Required Tags: ${Array.isArray(requiredTags) ? requiredTags.join(', ') : ''}
Player Outfit Pieces: ${Array.isArray(wornItems) && wornItems.length > 0 ? wornItems.join('; ') : 'Minimalist studio essentials'}
Player Score: ${playerScore}/100 vs Rival "${rivalName}" (${rivalScore}/100) — Outcome: ${didWin ? 'PLAYER VICTORY' : 'RIVAL EDGE'}.

Write:
1. reviewHeadline: punchy 4-8 word editorial critique title
2. magazineReview: witty, specific 2-sentence fashion magazine critique referencing actual pieces worn (max 45 words)
3. standoutPiece: short praise naming the single best styling choice (4-9 words)
4. coverHeadline: iconic front-cover magazine headline celebrating this exact look (e.g., "Cyber-Kitsune Streetwear Takes Over the Runway!")
5. coverSubHeadline: glamorous 5-9 word cover teaser line
6. editorialBonus: integer from 1 to 6 rewarding creative synergy`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a sharp, charismatic, upbeat high-fashion magazine editor writing snappy runway reviews and iconic cover headlines for a boutique dress-up game.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reviewHeadline: { type: Type.STRING },
            magazineReview: { type: Type.STRING },
            standoutPiece: { type: Type.STRING },
            coverHeadline: { type: Type.STRING },
            coverSubHeadline: { type: Type.STRING },
            editorialBonus: { type: Type.INTEGER },
          },
          required: [
            'reviewHeadline',
            'magazineReview',
            'standoutPiece',
            'coverHeadline',
            'coverSubHeadline',
            'editorialBonus',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '').trim());
    const editorialBonus = Math.min(6, Math.max(1, Math.round(Number(parsed.editorialBonus) || 3)));
    res.json({
      reviewHeadline: String(parsed.reviewHeadline || 'Front-Row Showstopper'),
      magazineReview: String(
        parsed.magazineReview ||
          'Effortless silhouette balance with unmistakable boutique character.'
      ),
      standoutPiece: String(parsed.standoutPiece || 'Fearless layered styling'),
      coverHeadline: String(parsed.coverHeadline || `${challengeTitle || 'Boutique Couture'} Takes Over the Runway!`),
      coverSubHeadline: String(parsed.coverSubHeadline || 'Inside This Season’s Boldest Atelier Look'),
      editorialBonus,
    });
  } catch (err: unknown) {
    console.error('Style Battle judge API error:', err);
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Fashion judge could not be reached right now.',
    });
  }
});

// POST /api/stylist-commission/review — Quirky NPC Client Reaction from Gemini
app.post('/api/stylist-commission/review', async (req, res) => {
  try {
    const { clientName, clientRole, requestQuote, wornItems = [], stars = 3 } = req.body ?? {};
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured.' });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Roleplay as quirky boutique client ${clientName || 'Mochi'} (${clientRole || 'Fashion Client'}).
Your original request: "${requestQuote || 'Style me something fabulous!'}"
The stylist dressed you in: ${Array.isArray(wornItems) && wornItems.length > 0 ? wornItems.join(', ') : 'a starter outfit'}.
Rating earned: ${stars}/3 stars.
Write a short, charming 1-2 sentence in-character reaction (under 32 words) reacting directly to the outfit and rating.`,
      config: {
        systemInstruction:
          'You write lively, endearing 1-2 sentence client reactions for a boutique stylist commission studio.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reaction: { type: Type.STRING },
          },
          required: ['reaction'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '').trim());
    res.json({ reaction: String(parsed.reaction || 'Obsessed with this look—thank you!') });
  } catch (err: unknown) {
    console.error('Stylist commission review error:', err);
    res.status(502).json({ error: 'Client reaction unavailable right now.' });
  }
});

function buildPainterlyPrompt(payload: {
  catalogId?: string;
  itemName: string;
  category?: string;
  silhouetteName?: string;
  themePack?: string;
  palette?: { name?: string; primary?: string; secondary?: string; accent?: string };
  pattern?: string;
  shader?: string;
  traits?: string[];
  sourceDomain?: string;
  blueprint?: HighriseItemBlueprint;
  hasOutlineTemplate?: boolean;
  hasStyleReference?: boolean;
  bgChromaName?: string;
  bodyChromaName?: string;
  slotFraming?: string;
}): string {
  const {
    catalogId = '',
    itemName,
    category = 'accessory',
    silhouetteName,
    themePack = 'boutique',
    palette,
    pattern,
    shader,
    traits = [],
    sourceDomain,
    blueprint,
    hasOutlineTemplate = false,
    bgChromaName,
    bodyChromaName,
    slotFraming,
  } = payload;

  const cid = catalogId.toLowerCase();
  const sil = (silhouetteName || '').toLowerCase();

  // Derive unambiguous real item type from catalogId prefix + category so non-hats NEVER get painted as hats!
  let trueType = category;
  if (cid === 'base_underwear_top') {
    trueType = 'base_underwear_top';
  } else if (cid === 'base_underwear_bottom') {
    trueType = 'base_underwear_bottom';
  } else if (cid.startsWith('avatar_hands_') || category === 'hands') {
    trueType = 'avatar_hands';
  } else if (cid.startsWith('avatar_nails_') || category === 'nails') {
    trueType = 'avatar_nails';
  } else if (cid.startsWith('trinket_') || category === 'trinket') {
    trueType = 'trinket';
  } else if (cid.startsWith('furniture_floor-') || cid.startsWith('furniture_wall-') || sourceDomain === 'furniture' || category === 'furniture' || category === 'decor') {
    trueType = 'furniture';
  } else if (cid.startsWith('shoes-') || cid.startsWith('shoes_')) {
    trueType = 'shoes';
  } else if (cid.startsWith('bottom-') || cid.startsWith('bottom_')) {
    trueType = 'bottom';
  } else if (cid.startsWith('full_body-') || cid.startsWith('fullbody_') || cid.startsWith('dress-') || cid.startsWith('fullsuit-') || category === 'fullBody') {
    trueType = 'full_body';
  } else if (cid.startsWith('top-') || cid.startsWith('top_') || cid.startsWith('shirt-')) {
    trueType = 'top';
  } else if (cid.startsWith('aura-') || cid.startsWith('aura_') || cid.startsWith('emote_action-')) {
    trueType = 'aura';
  } else if (cid.startsWith('pet_') || cid.startsWith('handheld-') || cid.startsWith('plushie-') || cid.startsWith('plushie_')) {
    const lowerName = `${itemName} ${silhouetteName || ''}`.toLowerCase();
    const isPlushieItem =
      cid.startsWith('pet_') ||
      cid.startsWith('plushie-') ||
      cid.startsWith('plushie_') ||
      /\b(pet|plush|plushie|teddy|bear|bunny|kitty|cat|frog|cow|calf|lamb|duck|puppy|pup|dog|shiba|corgi|pomeranian|fox|fennec|kitsune|panda|capybara|axolotl|alpaca|owl|ferret|hamster|hedgehog|squirrel|otter|swan|moth|dragon|deer|doll)\b/.test(
        lowerName
      );
    trueType = isPlushieItem ? 'plushie' : 'handheld';
  } else if (cid.startsWith('bag-') || cid.startsWith('bag_')) {
    trueType = 'bag';
  } else if (cid.startsWith('jewelry-') || cid.startsWith('jewelry_') || cid.startsWith('piercing-') || cid.startsWith('tattoo-')) {
    trueType = 'jewelry';
  } else if (cid.startsWith('eyewear-') || cid.startsWith('eyewear_') || cid.startsWith('eyes-') || cid.startsWith('mouth-') || cid.startsWith('eyebrows-') || cid.startsWith('nose-') || cid.startsWith('blush-') || cid.startsWith('freckle-')) {
    trueType = 'eyewear';
  } else if (
    category === 'hair' ||
    cid.startsWith('avatar_hair_') ||
    cid.startsWith('hair_front-') ||
    cid.startsWith('hair_back-') ||
    sil.includes('hair')
  ) {
    trueType = 'hairpiece';
  }

  const bpPlanes = blueprint?.lighting_and_material?.shading_planes;
  const paletteDesc = bpPlanes
    ? `exact Highrise 3-plane cel color math — base midtone ${bpPlanes.base_hex}, lifted-saturation core shadow ${bpPlanes.shadow_hex}, crisp front-top-left highlight ${bpPlanes.highlight_hex}`
    : palette
      ? `color palette featuring ${palette.name || 'boutique tones'} (primary ${palette.primary || ''}, secondary ${palette.secondary || ''}, accent ${palette.accent || ''})`
      : 'rich harmonious boutique fashion colors';

  const patternDesc =
    pattern && pattern !== 'solid'
      ? `decorated with delicate ${pattern} fabric motif`
      : 'with fine tactile woven texture and subtle sheen';

  const finishDesc =
    shader === 'goldLeaf' || blueprint?.lighting_and_material?.material_type === 'metallic_gold'
      ? 'with luminous gilded gold-leaf sheen (lemon-gold specular glints → warm burnished gold midtones → rich amber-bronze shadow folds), intricate filigree trim, and jewel-like metallic reflections'
      : shader === 'holographic' || blueprint?.lighting_and_material?.material_type === 'iridescent_holo'
        ? 'with silky pastel iridescent holographic sheen, pearlescent prism highlights along every fold, and subtle starlight luster'
        : shader === 'gloss' || blueprint?.lighting_and_material?.material_type === 'leather_plastic'
          ? 'with sleek glossy patent-leather specular ribbons, crisp folded reflections, and polished metallic hardware'
          : shader === 'spookyMist'
            ? 'with rich gothic plum-velvet dimensional folds, delicate antique silver clasps, and luminous twilight rim-highlights'
            : 'with lush hand-painted luxury 2D boutique fashion-game rendering: delicate crisp dark-plum ink contours, velvety dimensional shading with silky specular highlights, visible fabric weave/stitching/lace/buckles, and jewel-like detail';

  const traitDesc = traits.length > 0 ? `Special collector traits: ${traits.join(', ')}.` : '';

  const colorHintStr = `${itemName} ${palette?.name || ''} ${palette?.primary || ''} ${bpPlanes?.base_hex || ''}`.toLowerCase();
  const isGreenItem =
    /\b(green|emerald|sage|mint|matcha|olive|lime|moss|forest|jade|leaf|fern|clover|frog)\b/.test(
      colorHintStr
    );
  const bgChroma =
    bgChromaName ||
    (isGreenItem ? 'pure neon chroma-key magenta #FF00FF' : 'pure neon chroma-key green #00FF00');
  const bodyChroma =
    bodyChromaName ||
    (bgChroma.includes('#FF00FF')
      ? 'pure neon chroma-key green #00FF00'
      : 'pure neon chroma-key magenta #FF00FF');

  // Standalone Salon Collectible Items (Hairs/Wigs & Makeup/Beauty items rendered in the EXACT same luxury 2D boutique art style!)
  if (sourceDomain === 'salon_item') {
    if (category === 'salon_wig') {
      return [
        `Create ONE single ultra-high-detail, text-free luxury 2D boutique fashion-game collectible HAIRSTYLE / WIG item icon ("${itemName}", ${silhouetteName || 'couture hairstyle'}) centered directly on a completely seamless flat ${bgChroma} background.`,
        `STRICT FLOATING HAIRPIECE COMPOSITION: Paint ONLY the sculptural floating wig / hairstyle itself (front 3/4 boutique display view, slightly hollowed underneath where the head sits — ZERO mannequin head, ZERO human face, ZERO eyes, ZERO neck, ZERO wooden stand, ZERO bust!). Center the complete hairstyle comfortably inside the square frame with ~12% clean empty ${bgChroma} breathing room on all 4 sides so zero hair tips, bows, or braids get cropped.`,
        `SIGNATURE LUXURY BOUTIQUE FASHION-GAME ART QUALITY (IDENTICAL TO OUR CLOTHING ITEMS): Render at ultra-crisp 2K editorial dress-up couture quality: delicate refined dark-plum/warm-espresso ink contours (~1.8px) touching ${bgChroma} directly (NO white die-cut sticker border, NO drop shadow onto ${bgChroma}!), rich velvety hand-painted glossy hair strands with silky top-left studio highlight ribbons, distinct layered locks/waves/braids/buns, and jewel-like rendered hair accessories (satin bows, tortoiseshell claw clips, gold hair cuffs, silk ribbons, or shimmering prism highlights if described).`,
        `APPEARANCE: ${paletteDesc}, ${finishDesc}. ${traitDesc}`,
        `ZERO TEXT & ZERO BORDERS: Absolutely NO text, labels, letters, frames, mannequins, faces, or boxes anywhere in the image.`,
      ]
        .filter(Boolean)
        .join(' ');
    }

    if (category === 'dollhouse_mini') {
      return [
        `Create ONE single ultra-high-detail, text-free luxury 2D boutique fashion-game collectible DOLLHOUSE MINIATURE / ROOM DECOR object ("${itemName}", ${silhouetteName || 'miniature dollhouse collectible'}, ${themePack} aesthetic) centered directly on a completely seamless flat ${bgChroma} background.`,
        `STRICT DOLLHOUSE MINIATURE COMPOSITION: Paint ONE charming, finely crafted miniature dollhouse piece (furniture, tiny patisserie treat, botanical pot, lamp, boutique prop, or retro gadget matching "${itemName}" and "${silhouetteName || ''}") in crisp front 3/4 isometric boutique display view, completely uncropped with ~14% clean empty ${bgChroma} breathing room on all 4 sides. ZERO human, ZERO hand, ZERO room background, ZERO floor tile, ZERO white die-cut sticker border, ZERO drop shadow onto ${bgChroma}.`,
        `SIGNATURE LUXURY BOUTIQUE FASHION-GAME ART QUALITY (IDENTICAL TO OUR CLOTHING ITEMS): Delicate refined dark-plum/warm-espresso ink contours (~1.8px) touching ${bgChroma} directly, rich velvety hand-painted dimensional shading with warm top-left studio lighting, glossy ceramic/wood/brass/velvet/glass highlights, and jewel-like collector micro-details.`,
        `APPEARANCE: ${paletteDesc}, ${finishDesc}. ${traitDesc}`,
        `ZERO TEXT & ZERO BORDERS: Absolutely NO text, brand logos, letters, numbers, frames, pedestals, or boxes anywhere in the image.`,
      ]
        .filter(Boolean)
        .join(' ');
    }

    return [
      `Create ONE single ultra-high-detail, text-free luxury 2D boutique fashion-game collectible BEAUTY / COSMETIC item icon ("${itemName}", ${silhouetteName || 'luxury boutique cosmetic item'}) centered directly on a completely seamless flat ${bgChroma} background.`,
      `STRICT BOUTIQUE PRODUCT COMPOSITION: Paint ONE charming, ornate collectible beauty item (such as a gilded lipstick tube, crystal lip gloss wand, jewel eyeshadow compact, velvet blush compact, mink lash tray, pearl nail polish bottle, tinted hair dye elixir bottle, or starlight contact lens case matching "${itemName}" and "${silhouetteName || ''}") tilted at a flattering boutique 3/4 angle with ~14% clean empty ${bgChroma} breathing room on all 4 sides. ZERO human face, ZERO hand holding it, ZERO white sticker border, ZERO drop shadow onto ${bgChroma}.`,
      `SIGNATURE LUXURY BOUTIQUE FASHION-GAME ART QUALITY (IDENTICAL TO OUR CLOTHING ITEMS): Delicate refined dark-plum/warm-espresso ink contours (~1.8px) touching ${bgChroma} directly, rich velvety hand-painted dimensional shading with warm top-left studio lighting, glossy glass/enamel/satin/gold-filigree highlights, and jewel-like micro-details.`,
      `APPEARANCE: ${paletteDesc}, ${finishDesc}. ${traitDesc}`,
      `ZERO TEXT & ZERO BORDERS: Absolutely NO text, brand logos, letters, numbers, frames, or boxes anywhere in the image.`,
    ]
      .filter(Boolean)
      .join(' ');
  }

  // Standalone collectible curio trinkets (NOT worn on avatar — displayed in the Curio Cabinet!)
  if (trueType === 'trinket') {
    return [
      `Create an ultra-high-detail, text-free 2x2 turnaround sprite sheet of ONE exquisite collectible curio cabinet trinket ("${itemName}", ${silhouetteName || 'miniature collectible keepsake'}, ${themePack} aesthetic — strictly a small display treasure for a glass curio cabinet, NEVER clothing, NEVER a mannequin or human!) directly on a completely seamless flat ${bgChroma} background.`,
      `Arrange 4 consistent boutique display angles (3/4 front, front, right side, back) in 4 equal quadrants directly on flat ${bgChroma} with at least 16% empty ${bgChroma} breathing room on all sides, ZERO dividing grid lines, ZERO borders, ZERO wooden shelves, ZERO pedestals outside the object itself, and ZERO text labels.`,
      `SIGNATURE LUXURY BOUTIQUE COLLECTIBLE ART QUALITY (IDENTICAL TO OUR FASHION ITEMS): Delicate refined dark-plum/warm-espresso ink contours (~1.8px) touching ${bgChroma} directly (NO white sticker border, NO drop shadow onto ${bgChroma}!), rich velvety hand-painted shading with warm top-left studio lighting, luminous blown-glass reflections, delicate gold filigree, glossy glazed porcelain, tiny sparkling botanicals or starry particles inside glass if described.`,
      `APPEARANCE: ${paletteDesc}, ${patternDesc}, ${finishDesc}. ${traitDesc}`,
    ]
      .filter(Boolean)
      .join(' ');
  }

  // Standalone room furniture (NOT worn on the avatar!)
  if (trueType === 'furniture') {
    return [
      `Create an ultra-high-detail, text-free 2x2 turnaround sprite sheet of luxury 2D boutique isometric room furniture / decor ("${itemName}", ${themePack} aesthetic — strictly room decor, NOT clothing or a hat) directly on a completely seamless flat ${bgChroma} background.`,
      `Arrange 4 consistent isometric views (3/4 front, front, right side, back) in 4 equal quadrants directly on flat ${bgChroma} with generous padding and NO dividing grid lines, NO borders, and ZERO text labels.`,
      `SIGNATURE LUXURY BOUTIQUE ART QUALITY: Delicate refined dark-plum/warm-espresso ink contours (~1.8px) touching ${bgChroma} directly (NO white sticker border, NO ground drop shadows), rich velvety hand-painted dimensional shading with warm top-left studio lighting, glossy ceramic/wood/brass/velvet highlights, and jewel-like micro-details.`,
      `APPEARANCE: ${paletteDesc}, ${patternDesc}, ${finishDesc}. ${traitDesc}`,
    ]
      .filter(Boolean)
      .join(' ');
  }

  // HIGHRISE OUTLINE-FILL DIRECT-ON-MANNEQUIN MODE (exact pixel-for-pixel fit + automatic front occlusion!)
  const occlusionGuidance: Record<string, string> = {
    avatar_hands: `WEARABLE 4-SIDED HIGHRISE FASHION-DOLL HANDS ("${itemName}", graceful 5-finger slender doll hands ending cleanly at the wrist line, painted in clean neutral-warm studio skin tone #D9A78E with delicate dark-plum ink contours ~1.8px and crisp 3-tone Highrise cel-shading matching our painted clothing items 100%). STRICT 4-SIDED ANATOMY ACROSS ALL 4 QUADRANTS: Top-Left (3/4 Front) = near left hand in 3/4 dorsal view with smooth knuckles & tapered fingers + far right hand in 3/4 inner-palm/thumb view; Top-Right (Straight Front) = both hands facing forward in relaxed open-palm front pose with subtle palm crease & soft thumb pad; Bottom-Left (Right-Facing Side Profile) = single near hand hanging relaxed in side profile with thumb curving forward right, leading index finger, and stepped fingers behind; Bottom-Right (Straight Back) = dorsal back of BOTH hands facing viewer with smooth delicate backs & subtle knuckle dimples (ZERO palm creases!). CRITICAL MASK RULE: Paint ONLY the bare hands up to the slender wrist crease — leave forearms above wrists, torso, waist, hips, and legs 100% pure flat unshaded ${bodyChroma}. ZERO nail polish, ZERO jewelry, ZERO sleeves, ZERO clothes.`,
    avatar_nails: `WEARABLE 4-SIDED SCULPTED MANICURE NAILS ("${itemName}", ${silhouetteName || 'glossy sculpted almond manicure nails'}) painted with surgical precision seated ONLY on all 5 fingertips of each hand across ALL 4 QUADRANTS matching each hand's true perspective: Top-Left (3/4 Front) = angled manicured nails on both 3/4 hands; Top-Right (Straight Front) = neat sculpted nail tips extending cleanly from both front hands; Bottom-Left (Right-Facing Side Profile) = sleek curved side-profile nails on thumb & stepped fingertips; Bottom-Right (Straight Back) = full showcase dorsal manicured nail plates across all 5 fingertips of both hands with glossy specular ribbons & cuticle lunula! CRITICAL MASK RULE: Leave the ENTIRE hands, fingers, wrists, forearms, and torso 100% pure flat unshaded ${bodyChroma} — paint ONLY the sculpted manicured fingernails themselves with crisp dark-plum contours (~1.2px) and glossy studio reflections.`,
    base_underwear_top: `SIMPLE MODEST EVERYDAY STARTER CAMISOLE TANK / BRALETTE ("${itemName}", soft plain ivory-cream ribbed cotton camisole tank with slim clean shoulder straps and smooth hem) painted snugly onto ONLY the mannequin's upper torso/chest in all 4 quadrants. STRICT MINIMALIST RULE: Keep the design ULTRA-SIMPLE, clean, modest, and plain — subtle soft cotton fabric shading, delicate dark-plum boutique ink outlines (~1.8px) matching our painted clothing art style, and a clean plain scoop neckline with ZERO sleeves, ZERO busy lace, ZERO ruffles, ZERO bows, ZERO jewelry, ZERO prints, and ZERO shorts/bottoms! Leave the entire neck, shoulders outside the thin straps, both arms, hands, lower hips, and legs 100% uncovered pure flat ${bodyChroma}. CRITICAL FRONT-OCCLUSION RULE: Do NOT draw any hollow dark interior back neckline across the throat.`,
    base_underwear_bottom: `SIMPLE MODEST EVERYDAY STARTER BOYSHORT BRIEFS / LOUNGE SHORTS ("${itemName}", plain soft dove-lavender cream cotton boyshort briefs with a clean smooth elastic waistband and tidy modest leg hem) painted snugly onto ONLY the mannequin's waist and hips in all 4 quadrants. STRICT MINIMALIST RULE: Keep the design ULTRA-SIMPLE, clean, modest, and plain — soft matte cotton shading, delicate dark-plum boutique ink outlines (~1.8px) matching our painted clothing art style, and a clean flat waistband with ZERO pockets, ZERO ruffles, ZERO lace, ZERO bows, ZERO prints, and ZERO top/shirt! Leave the entire upper torso, arms, hands, thighs below the short hem, knees, and feet 100% uncovered pure flat ${bodyChroma}. CRITICAL FRONT-OCCLUSION RULE: Do NOT draw any dark hollow interior back waistband peeking above the front waist.`,
    jewelry: `WEARABLE JEWELRY ("${itemName}", ${silhouetteName || 'necklace, choker, or collar'}, ${themePack} aesthetic) fitted directly around the mannequin's exact neck and upper collarbone. CRITICAL FRONT-OCCLUSION RULE: Because the solid ${bodyChroma} mannequin neck is physically inside the necklace, paint ONLY the visible front/side arc and pendant resting on the front of the neck in 3/4, Front, and Side views — the back half of the chain/clasp MUST BE COMPLETELY CUT OFF / HIDDEN BEHIND THE SOLID ${bodyChroma} NECK! NEVER draw a full closed oval loop or back chain across the throat. In Back view (bottom-right), paint ONLY the rear chain/clasp resting across the back nape of the neck. Shift the pendant slightly right-and-down in 3/4.`,
    bottom: `WEARABLE LOWER-BODY GARMENT ("${itemName}", ${silhouetteName || 'pants, shorts, or skirt'}, ${themePack} aesthetic) painted directly onto the mannequin's exact waist, hips, and legs in all 4 quadrants. CRITICAL FRONT-OCCLUSION RULE: Because the solid ${bodyChroma} mannequin torso rises cleanly OUT of the waistband, paint ONLY the outer visible garment wrapping over the front/sides/back of the body — DO NOT draw ANY dark hollow interior back waistband peeking above the front waist! Keep wide flared skirts completely inside each quadrant with generous empty ${bgChroma} margins on left and right so ZERO ruffles get clipped at the quadrant border. Follow the exact leg spacing, knee taper, and ankle cuffs of the mannequin.`,
    top: `WEARABLE UPPER-BODY TOP ("${itemName}", ${silhouetteName || 'shirt, sweater, cardigan, or jacket'}, ${themePack} aesthetic) painted directly onto the mannequin's exact torso, shoulders, and arms in all 4 quadrants. CRITICAL FRONT-OCCLUSION RULE: The solid ${bodyChroma} mannequin neck rises cleanly OUT of the collar (DO NOT draw any dark hollow interior back neckline across the throat!), the mannequin's hands emerge cleanly from the sleeve cuffs, and the mannequin's waist/legs remain uncovered ${bodyChroma} below the hem. Keep sleeves and hems comfortably inside each quadrant with ZERO cropping at edges. Curve collars and hems along smooth 3/4 elliptical paths with front buttons/zippers shifted slightly right-and-down in 3/4 and a crisp core shadow on the left side.`,
    full_body: `WEARABLE FULL-BODY OUTFIT ("${itemName}", ${silhouetteName || 'dress, jumpsuit, overalls, or gown'}, ${themePack} aesthetic) painted directly onto the mannequin's exact torso, hips, and legs in ALL 4 QUADRANTS (STRICTLY ONE single dressed mannequin centered inside each of the 4 quadrants — NEVER draw a 3-across layout, NEVER draw detached sleeves or extra side pieces, NEVER paint a dark/grey mannequin silhouette!). CRITICAL FRONT-OCCLUSION RULE: The solid flat ${bodyChroma} mannequin head and neck MUST remain 100% pure unshaded ${bodyChroma} rising cleanly OUT of the neckline (ZERO dark head silhouette, ZERO hollow inner back collar across the neck!), and the mannequin's ${bodyChroma} hands and feet emerge cleanly from the sleeves and hem. Keep even wide flared ballgown skirts completely intact inside each quadrant with at least 12% clean empty ${bgChroma} margin on left, right, and bottom so NOTHING is ever cropped or squared off!`,
    shoes: `WEARABLE PAIR OF SHOES / FOOTWEAR ("${itemName}", ${silhouetteName || 'sneakers, boots, heels, or loafers'}, ${themePack} aesthetic) painted snugly over BOTH of the mannequin's exact feet and lower ankles in all 4 quadrants. CRITICAL FRONT-OCCLUSION RULE: The solid ${bodyChroma} mannequin shins rise cleanly OUT of the top shoe collars — DO NOT draw any hollow dark interior back cuff across the front of the shins! For Hi-Top Sneakers or boots, wrap a clean fitted collar around the ankle with neatly proportioned soles matching the mannequin's exact foot width (never oversized clown shoes), readable laces/tongue, and a front-left toe highlight grounded on a 3/4 isometric footprint. Keep all shoe colors strictly opaque and distinct from ${bgChroma} and ${bodyChroma}.`,
    hat: `WEARABLE HEADWEAR ("${itemName}", ${silhouetteName || 'hat, beret, cap, or headband'}, ${themePack} aesthetic) painted directly onto the crown/brow of the mannequin's exact large chibi head in all 4 quadrants. CRITICAL FRONT-OCCLUSION RULE: The solid ${bodyChroma} mannequin head fills the inside of the hat — DO NOT draw a dark hollow interior underside covering the face/forehead! Highlight concentrated above the forehead and left temple.`,
    eyewear: `WEARABLE EYEWEAR ("${itemName}", ${silhouetteName || 'glasses, sunglasses, or visor'}, ${themePack} aesthetic) painted directly across the mannequin's exact eye line (middle-lower face, wrapping to the ears) in 3/4, Front, and Side views (in Back view, only tiny temple tips behind the ears or empty). Keep the mannequin's face and head solid ${bodyChroma} everywhere outside the frames/lenses.`,
    bag: `WEARABLE BAG ("${itemName}", ${silhouetteName || 'backpack, handbag, crossbody, or tote'}, ${themePack} aesthetic) painted directly onto the mannequin in 3/4 top-down perspective: backpacks sit snugly on her back shoulders (mainly visible in Back & Side, with only front shoulder straps wrapping over her chest in 3/4 & Front!), handbags/totes drape naturally from her arm/shoulder with rear straps cleanly occluded behind her solid ${bodyChroma} shoulder.`,
    handheld: `WEARABLE COMPACT HANDHELD PROP ("${itemName}", ${silhouetteName || 'handheld accessory'}, ${themePack} aesthetic) painted in realistic SMALL HAND-SIZED scale held right at the mannequin's left hand/wrist (viewer's left) in 3/4 and Front views, right at her hand in Side view, and subtly peeking at her right-side hand in Back view. CRITICAL SCALE RULE: Keep this handheld prop COMPACT and accurately proportional to her small chibi hand (~10–14% of total body height, roughly the width of her palm/wrist — NEVER oversized, NEVER giant, and NEVER wider than her waist!). CRITICAL POSE RULE: NEVER move, bend, or raise the mannequin's arms! Keep the mannequin's arms hanging in their EXACT straight-down template silhouette in flat ${bodyChroma}.`,
    plushie: `STANDALONE ADORABLE ANIMAL PET / PLUSHIE COMPANION ("${itemName}", ${silhouetteName || 'cute animal pet buddy'}, ${themePack} aesthetic) painted completely intact, un-occluded, and centered inside each of the 4 quadrants (Top-Left = 3/4 Front, Top-Right = Straight Front, Bottom-Left = Right-Facing Side Profile, Bottom-Right = Back) with expressive shiny eyes, rosy cheeks, fluffy fur/feathers, and tiny boutique accessories. CRITICAL: Draw ONLY the complete cute pet/plushie by itself on seamless flat ${bgChroma} — STRICTLY NO human body, NO mannequin, NO arm, NO hand overlapping or cutting across the creature, and keep generous empty ${bgChroma} margin around ears, paws, and tail!`,
    hairpiece: `WEARABLE BOUTIQUE HAIRSTYLE / WIG ("${itemName}", ${silhouetteName || 'couture hairstyle'}, ${themePack} aesthetic) fitted snugly onto the mannequin's exact large chibi head across all 4 quadrants. CRITICAL FACE-OPENING & BODY-OCCLUSION RULE: In 3/4 Front (Top-Left), Straight Front (Top-Right), and Right-Facing Side Profile (Bottom-Left), leave the mannequin's face opening (eyes, brows, nose, mouth, lower cheeks) AND her entire neck, torso, shoulders, chest, arms, and legs pure flat unshaded ${bodyChroma} — NEVER draw eyes, eyebrows, nose, mouth, ears, or human skin! Paint bangs, parted fringes, and delicate cheek-framing tendrils cleanly over the forehead/temples, sculpt full silky crown volume neatly around the top/sides of the skull, and drape any longer hair locks/braids/pigtails naturally BEHIND and BESIDE the solid ${bodyChroma} shoulders and torso (the solid ${bodyChroma} torso/chest naturally occludes hair behind her front body — NEVER paint thick hair curtains covering the center of her front chest!). In Straight Back view (Bottom-Right), paint the FULL luscious back of the hairstyle cascading smoothly over the back of her head, nape, and upper/lower back matching the exact length and silhouette. Keep all buns, pigtails, curls, bows, and hair tips comfortably inside each quadrant with generous empty ${bgChroma} margin so ZERO tips clip. Render glossy silky hair strands, soft layered cel-shaded locks, luminous top-left studio highlight ribbons, and refined dark-plum/espresso ink contours (~1.8px) matching our luxury 2D boutique couture clothing style 100%.`,
    aura: `WEARABLE OUTERMOST AMBIENT AURA ("${itemName}", ${themePack} aesthetic) painted as crisp graphic/geometric sparkles, halo, petals, or wings floating freely AROUND the mannequin in all 4 quadrants (per Highrise aura guidelines, graphic/geometric auras are drawn straight-on with minimal perspective skew). Leave the center mannequin body uncovered ${bodyChroma} so the aura frames her without obscuring her face or outfit. CRITICAL BORDER-MARGIN RULE: Keep EVERY SINGLE heart, butterfly, wingtip, ribbon, petal, leaf, and sparkle completely unclipped and comfortably INSIDE each quadrant with at least 16% clean empty ${bgChroma} breathing room along ALL 4 quadrant edges (left, right, top, bottom) so NOTHING ever touches or gets sliced off at the quadrant border!`,
  };

  const slotInstruction =
    occlusionGuidance[trueType] ||
    occlusionGuidance.hat;

  const blueprintDirective = blueprint
    ? `ENGINEERED HIGHRISE BLUEPRINT SPEC: Slot=${blueprint.slot}, Primitive=${blueprint.silhouette_and_perspective.geometric_primitive}, Projection=${blueprint.silhouette_and_perspective.projection_mode}, CenterlineOffset=${blueprint.silhouette_and_perspective.centerline_offset}, WrapNotes="${blueprint.silhouette_and_perspective.elliptical_wrap_notes}", Material=${blueprint.lighting_and_material.material_type}, DiscreteTones=${blueprint.lighting_and_material.discrete_tone_count}.`
    : '';

  if (hasOutlineTemplate) {
    const framingClause = slotFraming
      ? `SLOT-ZOOMED CAMERA FRAMING: The attached 2x2 canvas is intentionally zoomed to ${slotFraming}. Preserve this EXACT zoomed crop framing and mannequin scale in all 4 quadrants — DO NOT zoom out to full body and DO NOT reframe!`
      : '';

    const isHairpiece = trueType === 'hairpiece';
    const isAvatarHands = trueType === 'avatar_hands';
    const isAvatarNails = trueType === 'avatar_nails';
    const uncoveredRule = isAvatarHands
      ? `Leave all uncovered mannequin areas ABOVE the wrists (forearms, arms, torso, hips, and legs) pure flat ${bodyChroma} — paint skin ONLY on the 5-finger hands themselves, NEVER add sleeves, bracelets, nail polish, or clothes!`
      : isAvatarNails
        ? `Leave the ENTIRE hands, fingers, wrists, forearms, torso, and hips pure flat ${bodyChroma} — paint ONLY the sculpted manicured fingernails on the fingertips!`
        : isHairpiece
          ? `Leave all uncovered mannequin areas (including the entire face opening, neck, chest, torso, arms, and legs) pure flat ${bodyChroma} — NEVER turn the mannequin into skin, NEVER add eyes, eyebrows, nose, mouth, clothes, or shoes!`
          : `Leave all uncovered mannequin areas pure flat ${bodyChroma} — NEVER turn the mannequin into skin, NEVER add faces, hair, eyes, or extra starter clothes!`;
    const singleSlotRule = isAvatarHands
      ? `100% SINGLE-SLOT CONSISTENCY: Paint ONLY the bare 4-sided 5-finger hands identically across all 4 quadrants — DO NOT add any nail polish, sleeves, jewelry, or clothes.`
      : isAvatarNails
        ? `100% SINGLE-SLOT CONSISTENCY: Paint ONLY this ONE manicured nail set across all 4 quadrants — DO NOT paint skin on the hands or add any jewelry or clothes.`
        : isHairpiece
          ? `100% SINGLE-SLOT CONSISTENCY: Paint ONLY this ONE standalone hairstyle identically across all 4 quadrants — DO NOT add any clothes, hats, shoes, face features, or extra body accessories.`
          : `100% SINGLE-SLOT CONSISTENCY: Paint ONLY this ONE standalone item identically across all 4 quadrants — DO NOT add any other clothes, shoes, hair, or extra accessories.`;

    return [
      `ULTRA-HIGH-DETAIL LUXURY 2D BOUTIQUE COUTURE PAPER-DOLL SPRITE EDITING: The attached 2x2 image is our EXACT pixel-locked 4-view chibi paper-doll mannequin painted in flat ${bodyChroma} (with subtle darker-chroma anatomical landmark guides for eye-line, collarbone, waist, arm seam, and back scapula/spine) standing on a completely seamless flat ${bgChroma} background.`,
      framingClause,
      `EXACT 4-QUADRANT VIEW ORDER (MUST MATCH 100%): Top-Left = 3/4 FRONT view (turned ~30° right; front neckline/zipper/buttons/pockets visible, shifted slightly right-and-down, right side foreshortened); Top-Right = STRAIGHT FRONT view (facing directly toward viewer; SAME front design as Top-Left seen straight-on, NEVER paint a back view in Top-Right!); Bottom-Left = RIGHT-FACING SIDE PROFILE view (note the darker-chroma near-arm guide separating arm from torso!); Bottom-Right = STRAIGHT BACK view (facing away from viewer, indicated by back scapula/spine landmarks; back of garment & rear seams only).`,
      `CRITICAL PIXEL-LOCK & CLEAN CHROMA RULE: Edit the attached 2x2 image directly in place — keep ALL 4 mannequins in their EXACT same pixel positions, exact same slender chibi proportions, exact same straight-arm poses, and exact same unshaded flat ${bodyChroma} fill on the exact same seamless flat ${bgChroma} background! DO NOT draw ANY grid lines, white borders, dividing crosses, frames, or text labels! DO NOT inflate or bulk up the mannequin's limbs — hug the mannequin's exact contour cleanly! NEVER trace, sketch, or echo ANY faint grey, charcoal, or dark outline/wireframe around uncovered ${bodyChroma} torso, arms, hands, fingers, head, neck, or legs (especially for pets, plushies, accessories, hats, bags, and shoes) — uncovered ${bodyChroma} MUST meet ${bgChroma} directly with ZERO dark edge or ghost body silhouette! ${uncoveredRule}`,
      `DRESS THE MANNEQUIN IN ONLY THIS ONE COUTURE ITEM: ${slotInstruction}`,
      blueprintDirective,
      singleSlotRule,
      `AUTHENTIC HIGHRISE 2D AVATAR FASHION ART STYLE (CONSISTENT ACROSS EVERY ITEM): Render in the unmistakable crisp 2D mobile avatar fashion style of Highrise — clean dark charcoal-ink contours (~1.8px) touching ${bodyChroma}/${bgChroma} directly (NO white sticker border!), sharp 3-tone Highrise cel-shading with smooth airbrush volume, crisp top-left studio rim highlights, clean tailored streetwear/menswear/womenswear/non-binary cuts true to the item name (never add unwanted pink, frills, or bows unless requested), realistic matte cotton/denim/knit/leather/satin folds, micro-stitching & hardware glints, and curved 3/4 elliptical collars/waistbands/hems. STRICTLY FORBIDDEN: faint traced mannequin body/arm/hand silhouettes, cheap flat clipart, thick marker outlines, blurry smudges, muddy shadows, drop shadows onto ${bgChroma}, white dividing grid lines, or ANY text/letters/labels anywhere in the image!`,
      `APPEARANCE: ${paletteDesc}, ${patternDesc}, ${finishDesc}. ${traitDesc}`,
      `ZERO TEXT & ZERO GRID LINES: Absolutely NO text, labels, letters, numbers, white dividing lines, borders, or boxes anywhere in the image.`,
    ]
      .filter(Boolean)
      .join(' ');
  }

  // Fallback prompt when no client outline template was attached
  return [
    `Create an ultra-crisp, text-free 2x2 Highrise-style 2D fashion-game wearable sprite sheet directly on a completely seamless flat ${bgChroma} background for: ${slotInstruction}`,
    blueprintDirective,
    `Arrange 4 consistent views in 4 equal quadrants (Top-Left = 3/4 Front, Top-Right = Front, Bottom-Left = Right-Facing Side Profile, Bottom-Right = Back) with NO mannequin body, NO inner back-wall openings, NO white sticker borders, NO white dividing grid lines, and ZERO text labels.`,
    `AUTHENTIC HIGHRISE 2D FASHION ART STYLE: Clean dark charcoal-ink contours (~1.8px) touching ${bgChroma} directly, crisp Highrise 3-tone cel-shading with smooth airbrush highlights, inclusive masc/femme/non-binary tailoring true to the item name, crisp fabric folds, and sharp stitching/hardware details.`,
    `APPEARANCE: ${paletteDesc}, ${patternDesc}, ${finishDesc}. ${traitDesc}`,
  ]
    .filter(Boolean)
    .join(' ');
}

interface SpriteViewRow {
  sprite_key: string;
  angle: string;
  file_name: string;
  is_transparent: number;
  created_at: number;
}

function getCompleteSpriteViewsMap(spriteKey: string): Record<SpriteAngle, string> | null {
  const rows = stmtGetSpriteViews.all(spriteKey) as SpriteViewRow[];
  if (rows.length < SPRITE_ANGLES.length) return null;
  const map: Partial<Record<SpriteAngle, string>> = {};
  for (const row of rows) {
    if (!SPRITE_ANGLES.includes(row.angle as SpriteAngle)) continue;
    const fp = path.join(SPRITE_DIR, row.file_name);
    if (!fs.existsSync(fp)) return null;
    map[row.angle as SpriteAngle] = `/api/sprites/${encodeURIComponent(spriteKey)}/view/${row.angle}?v=${row.created_at}`;
  }
  for (const angle of SPRITE_ANGLES) {
    if (!map[angle]) return null;
  }
  return map as Record<SpriteAngle, string>;
}

// Strictly OFF by default so playing in-game NEVER spends real-world API money.
// Set ALLOW_LIVE_IN_GAME_IMAGE_GEN=true only for explicit offline/admin asset generation.
const ALLOW_LIVE_IN_GAME_IMAGE_GEN = process.env.ALLOW_LIVE_IN_GAME_IMAGE_GEN === 'true';

const ZERO_COST_SYNONYMS: Record<string, string[]> = {
  tee: ['tee', 'tshirt', 'shirt', 'baby', 'crop', 'polo'],
  blouse: ['blouse', 'puff', 'peplum', 'corset', 'bustier', 'ruffle'],
  tank: ['tank', 'cami', 'camisole', 'halter', 'bralette', 'vest', 'bodysuit'],
  sweater: ['sweater', 'cardigan', 'knit', 'pullover', 'turtleneck', 'jumper', 'hoodie', 'sweatshirt', 'crewneck'],
  jacket: ['jacket', 'coat', 'blazer', 'trench', 'bomber', 'parka', 'windbreaker', 'shrug', 'bolero', 'cape', 'varsity'],
  pants: ['jeans', 'pants', 'trousers', 'cargo', 'joggers', 'sweatpants', 'leggings', 'flares', 'slacks'],
  shorts: ['shorts', 'boxers', 'boyshort', 'bermuda', 'bloomers', 'briefs'],
  skirt: ['skirt', 'pleated', 'skort', 'tutu', 'maxi', 'midi'],
  dress: ['dress', 'gown', 'sundress', 'slip', 'pinafore', 'babydoll'],
  jumpsuit: ['jumpsuit', 'romper', 'overalls', 'boilersuit', 'onesie', 'pajama'],
  sneakers: ['sneakers', 'trainers', 'runners', 'canvas', 'skater', 'hitop'],
  boots: ['boots', 'booties', 'platforms', 'creepers', 'combat', 'chelsea'],
  heels: ['heels', 'pumps', 'stilettos', 'sandals', 'mules', 'clogs', 'ballet', 'flats', 'slippers'],
  loafers: ['loafers', 'oxfords', 'derby', 'moccasins'],
  hat: ['beanie', 'cap', 'beret', 'bucket', 'fedora', 'sunhat', 'bonnet', 'headband', 'crown', 'tiara', 'bow', 'ears'],
  eyewear: ['glasses', 'sunglasses', 'shades', 'frames', 'goggles', 'visor', 'monocle'],
  bag: ['bag', 'tote', 'backpack', 'purse', 'crossbody', 'clutch', 'satchel', 'messenger', 'shoulder', 'pouch'],
  jewelry: ['necklace', 'choker', 'pendant', 'chain', 'pearls', 'locket', 'collar', 'ribbon', 'scarf', 'earrings'],
  plushie: ['plush', 'plushie', 'bear', 'bunny', 'cat', 'kitty', 'dog', 'frog', 'duck', 'latte', 'cup', 'tea', 'coffee', 'book', 'phone', 'controller', 'camera', 'bouquet', 'lantern', 'wand'],
  aura: ['aura', 'sparkles', 'stars', 'petals', 'hearts', 'butterflies', 'wings', 'halo', 'clouds', 'mist', 'glow'],
};

const ORNATE_OR_THEMED_SPRITE_RE =
  /\b(puff|blouse|haunted|witchy|fairycore|mushroom|tapestry|gothic|ballgown|stiletto|slip|corset|lace|ruffle|bow|petal|toadstool|acorn|bluebell|thistle|pollen|opera|gilded|holographic)\b/i;

function tokenizeLabel(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3)
  );
}

function getSemanticGroups(tokens: Set<string>): Set<string> {
  const out = new Set<string>();
  for (const [group, words] of Object.entries(ZERO_COST_SYNONYMS)) {
    for (const w of words) {
      if (tokens.has(w)) {
        out.add(group);
        break;
      }
    }
  }
  return out;
}

/**
 * Zero-cost in-game silhouette resolver:
 * Matches an item request ONLY to a genuinely compatible already-persisted 4-view painted sprite
 * in the exact same category & silhouette family (reusedFromBase: true -> client dyes to exact palette at $0!).
 * Never substitutes mismatched silhouettes (e.g., puff blouse for a crewneck tee/pullover,
 * gothic leggings for jeans/cargos, or witchy satchels for a plain canvas tote).
 */
function findZeroCostReusableSprite(
  category: string | undefined,
  itemName: string,
  silhouetteName?: string,
  catalogId?: string
): {
  spriteKey: string;
  url: string;
  views: Record<SpriteAngle, string>;
  filePath: string;
} | null {
  if (!category) return null;
  // Never mismatch standalone body parts / special non-cloth slots onto unrelated clothing
  if (category === 'hands' || category === 'nails' || category === 'salon_beauty' || category === 'salon_wig') {
    return null;
  }
  const rows = spriteDb
    .prepare('SELECT sprite_key, catalog_id, item_name, category, file_name, created_at FROM sprites WHERE category = ?')
    .all(category) as SpriteRow[];
  if (rows.length === 0) return null;

  const targetText = `${catalogId || ''} ${itemName} ${silhouetteName || ''}`;
  const targetTokens = tokenizeLabel(`${itemName} ${silhouetteName || ''}`);
  const targetGroups = getSemanticGroups(targetTokens);
  const isCleanBasicRequest =
    Boolean(catalogId && (catalogId.startsWith('basic_') || catalogId.startsWith('intimate_'))) ||
    (!ORNATE_OR_THEMED_SPRITE_RE.test(targetText) &&
      /\b(plain|basic|everyday|cotton|crewneck|pullover|tee|cargo|jeans|chino|trousers|jumpsuit|boilersuit|overalls|beanie|tote|backpack|sneakers|loafers)\b/i.test(
        targetText
      ));

  let bestRow: SpriteRow | null = null;
  let bestViews: Record<SpriteAngle, string> | null = null;
  let bestScore = -1;

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const views = getCompleteSpriteViewsMap(r.sprite_key);
    if (!views) continue;
    const candidateText = `${r.item_name || ''} ${r.catalog_id || ''}`;
    // Never substitute ornate, themed, puff-sleeve, or gothic sprites onto clean everyday basics
    if (isCleanBasicRequest && ORNATE_OR_THEMED_SPRITE_RE.test(candidateText)) {
      continue;
    }
    const rTokens = tokenizeLabel(candidateText);
    const rGroups = getSemanticGroups(rTokens);
    let score = 0;
    for (const g of targetGroups) {
      if (rGroups.has(g)) score += 6;
    }
    for (const t of targetTokens) {
      if (rTokens.has(t)) score += 2.5;
    }
    // Require a genuine semantic-group or strong token match so completely different garments
    // (e.g. a crewneck sweater vs a puff blouse, or a tote vs a moon satchel) NEVER get swapped in!
    if (score < 6) continue;
    if (score === bestScore && catalogId) {
      const hash = Math.abs(
        catalogId.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 0)
      );
      if (i === hash % rows.length) score += 0.25;
    }
    if (score > bestScore) {
      bestScore = score;
      bestRow = r;
      bestViews = views;
    }
  }

  if (!bestRow || !bestViews || bestScore < 6) return null;
  return {
    spriteKey: bestRow.sprite_key,
    url: bestViews.threeQuarter,
    views: bestViews,
    filePath: path.join(SPRITE_DIR, bestRow.file_name),
  };
}

// GET /api/sprites-index — Returns list of ALL persisted painted sprite keys + 4-view readiness (never hides older painted versions)
app.get('/api/sprites-index', (_req, res) => {
  try {
    const rows = spriteDb
      .prepare('SELECT sprite_key, catalog_id, base_key, is_transparent, file_name FROM sprites')
      .all() as {
      sprite_key: string;
      catalog_id: string;
      base_key?: string | null;
      is_transparent: number;
      file_name: string;
    }[];
    const viewCountRows = stmtListCompleteViewKeys.all() as {
      sprite_key: string;
      view_count: number;
    }[];
    const viewCountMap = new Map<string, number>();
    for (const vc of viewCountRows) {
      viewCountMap.set(vc.sprite_key, vc.view_count);
    }
    const index: Record<string, { isTransparent: boolean; hasAllViews: boolean; catalogId?: string; baseKey?: string }> = {};
    const byCatalogId: Record<string, string> = {};
    const byBaseKey: Record<string, string> = {};
    for (const r of rows) {
      const hasFile = fs.existsSync(path.join(SPRITE_DIR, r.file_name));
      const hasAllViews =
        (viewCountMap.get(r.sprite_key) ?? 0) >= SPRITE_ANGLES.length &&
        Boolean(getCompleteSpriteViewsMap(r.sprite_key));
      if (!hasFile && !hasAllViews) continue;
      index[r.sprite_key] = {
        isTransparent: Boolean(r.is_transparent),
        hasAllViews,
        catalogId: r.catalog_id,
        baseKey: r.base_key ?? undefined,
      };
      if (r.catalog_id && (!byCatalogId[r.catalog_id] || hasAllViews)) {
        byCatalogId[r.catalog_id] = r.sprite_key;
      }
      if (r.base_key && (!byBaseKey[r.base_key] || hasAllViews)) {
        byBaseKey[r.base_key] = r.sprite_key;
      }
    }
    res.json({
      styleVersion: CURRENT_STYLE_VERSION,
      count: Object.keys(index).length,
      sprites: index,
      byCatalogId,
      byBaseKey,
    });
  } catch (err) {
    console.error('Sprites index error:', err);
    res.status(500).json({ error: 'Failed to read sprite database index.' });
  }
});

// POST /api/sprites/reset-all — Wipes ALL cached item sprites & 4-angle views so everything regenerates fresh from scratch
app.post('/api/sprites/reset-all', (_req, res) => {
  try {
    inFlightSpriteGenerations.clear();
    spriteDb.exec('DELETE FROM sprite_views; DELETE FROM sprites;');
    let removedFiles = 0;
    if (fs.existsSync(SPRITE_DIR)) {
      for (const fname of fs.readdirSync(SPRITE_DIR)) {
        if (fname.endsWith('.png')) {
          try {
            fs.unlinkSync(path.join(SPRITE_DIR, fname));
            removedFiles++;
          } catch {
            // Ignore already-deleted files
          }
        }
      }
    }
    res.json({
      ok: true,
      cleared: true,
      removedFiles,
      styleVersion: CURRENT_STYLE_VERSION,
    });
  } catch (err) {
    console.error('Reset all sprites error:', err);
    res.status(500).json({ error: 'Failed to reset sprite database.' });
  }
});

function detectImageMime(filePath: string): string {
  try {
    if (filePath.endsWith('.svg') || filePath.includes('.svg')) {
      return 'image/svg+xml';
    }
    const fd = fs.openSync(filePath, 'r');
    const head = Buffer.alloc(12);
    fs.readSync(fd, head, 0, 12, 0);
    fs.closeSync(fd);
    if (
      head[0] === 0x52 &&
      head[1] === 0x49 &&
      head[2] === 0x46 &&
      head[3] === 0x46 &&
      head[8] === 0x57 &&
      head[9] === 0x45 &&
      head[10] === 0x42 &&
      head[11] === 0x50
    ) {
      return 'image/webp';
    }
    if (head[0] === 0xff && head[1] === 0xd8) {
      return 'image/jpeg';
    }
  } catch {
    // Fallback to image/png
  }
  return 'image/png';
}

function parseImageDataUrl(dataUrl: unknown): Buffer | null {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:image\/(png|webp|jpeg);base64,/);
  if (!match) return null;
  const buf = Buffer.from(dataUrl.slice(match[0].length), 'base64');
  if (buf.length < 100 || buf.length > 8 * 1024 * 1024) return null;
  return buf;
}

// GET /api/sprites/:key/view/:angle — Streams one permanently cached transparent angle layer (front/threeQuarter/side/back)
app.get('/api/sprites/:key/view/:angle', (req, res) => {
  const key = req.params.key;
  const angle = req.params.angle as SpriteAngle;
  if (!SAFE_KEY_RE.test(key) || !SPRITE_ANGLES.includes(angle)) {
    res.status(400).json({ error: 'Invalid sprite key or angle.' });
    return;
  }
  const row = stmtGetSpriteView.get(key, angle) as SpriteViewRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Sprite angle view not yet cached.' });
    return;
  }
  const filePath = path.join(SPRITE_DIR, row.file_name);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Sprite view file missing on disk.' });
    return;
  }
  res.setHeader('Content-Type', detectImageMime(filePath));
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('X-Sprite-Transparent', row.is_transparent ? '1' : '0');
  res.sendFile(filePath);
});

// POST /api/sprites/:key/views — Permanently saves all 4 sliced transparent angles (WebP or PNG) + sidecar metadata
app.post('/api/sprites/:key/views', (req, res) => {
  try {
    const key = req.params.key;
    if (!SAFE_KEY_RE.test(key)) {
      res.status(400).json({ error: 'Invalid sprite key.' });
      return;
    }
    const { views, meta } = (req.body ?? {}) as {
      views?: Partial<Record<SpriteAngle | 'thumbnail', string>>;
      meta?: { catalogId?: string; itemName?: string; category?: string };
    };
    if (!views || typeof views !== 'object') {
      res.status(400).json({ error: 'views map is required.' });
      return;
    }

    const now = Date.now();
    let row = stmtGetSprite.get(key) as SpriteRow | undefined;
    // Self-healing sync: if the server restarted fresh and the browser is restoring already-painted art,
    // automatically create the parent record instead of returning 404!
    if (!row) {
      const inferredCatalogId = meta?.catalogId || key.split('__')[0] || key;
      const mainFileName = `${key}.png`;
      stmtUpsertSprite.run({
        sprite_key: key,
        catalog_id: inferredCatalogId,
        item_name: meta?.itemName || inferredCatalogId,
        category: meta?.category || 'top',
        style_version: CURRENT_STYLE_VERSION,
        file_name: mainFileName,
        is_transparent: 1,
        created_at: now,
        base_key: null,
      });
      row = stmtGetSprite.get(key) as SpriteRow | undefined;
    }
    if (!row) {
      res.status(500).json({ error: 'Could not initialize sprite record.' });
      return;
    }

    const savedUrls: Partial<Record<SpriteAngle | 'thumbnail', string>> = {};

    for (const angle of SPRITE_ANGLES) {
      const buf = parseImageDataUrl(views[angle]);
      if (!buf) {
        res.status(400).json({ error: `Valid PNG/WebP dataUrl is required for angle "${angle}".` });
        return;
      }
      const fileName = `${key}__${angle}.png`;
      fs.writeFileSync(path.join(SPRITE_DIR, fileName), buf);
      stmtUpsertSpriteView.run({
        sprite_key: key,
        angle,
        file_name: fileName,
        is_transparent: 1,
        created_at: now,
      });
      savedUrls[angle] = `/api/sprites/${encodeURIComponent(key)}/view/${angle}?v=${now}`;

      // Fallback primary icon if no dedicated tight thumbnail was provided
      if (angle === 'threeQuarter' && !views.thumbnail) {
        fs.writeFileSync(path.join(SPRITE_DIR, row.file_name), buf);
        stmtMarkTransparent.run(key);
      }
    }

    // Persist tight-cropped square thumbnail as the primary sprite file for crisp Shop/Closet cards!
    const thumbBuf = parseImageDataUrl(views.thumbnail);
    if (thumbBuf) {
      fs.writeFileSync(path.join(SPRITE_DIR, row.file_name), thumbBuf);
      stmtMarkTransparent.run(key);
      savedUrls.thumbnail = `/api/sprites/${encodeURIComponent(key)}?v=${now}`;
    }

    // Write permanent sidecar metadata so disk re-indexing never loses catalog info
    try {
      fs.writeFileSync(
        path.join(SPRITE_DIR, `${key}.meta.json`),
        JSON.stringify({
          spriteKey: key,
          catalogId: meta?.catalogId || row.catalog_id,
          itemName: meta?.itemName || row.item_name,
          category: meta?.category || row.category,
          styleVersion: row.style_version || CURRENT_STYLE_VERSION,
          savedAt: now,
        })
      );
    } catch {
      // Non-fatal
    }

    res.json({ ok: true, views: savedUrls });
  } catch (err) {
    console.error('Save 4-view paper-doll sprites error:', err);
    res.status(500).json({ error: 'Failed to persist 4-view paper-doll images.' });
  }
});

// GET /api/sprites/:key — Streams persisted artwork straight from the asset database
app.get('/api/sprites/:key', (req, res) => {
  const key = req.params.key;
  if (!SAFE_KEY_RE.test(key)) {
    res.status(400).json({ error: 'Invalid sprite key.' });
    return;
  }
  const row = stmtGetSprite.get(key) as SpriteRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Sprite not yet generated.' });
    return;
  }
  const filePath = path.join(SPRITE_DIR, row.file_name);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Sprite file missing on disk.' });
    return;
  }
  res.setHeader('Content-Type', detectImageMime(filePath));
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('X-Sprite-Transparent', row.is_transparent ? '1' : '0');
  res.sendFile(filePath);
});

// POST /api/sprites/:key/transparent — Persists alpha-cleaned transparent sprite back into DB so it never needs re-processing
app.post('/api/sprites/:key/transparent', (req, res) => {
  try {
    const key = req.params.key;
    if (!SAFE_KEY_RE.test(key)) {
      res.status(400).json({ error: 'Invalid sprite key.' });
      return;
    }
    const { dataUrl } = req.body ?? {};
    const buf = parseImageDataUrl(dataUrl);
    if (!buf) {
      res.status(400).json({ error: 'Valid PNG/WebP dataUrl is required.' });
      return;
    }
    const row = stmtGetSprite.get(key) as SpriteRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Sprite record not found.' });
      return;
    }
    fs.writeFileSync(path.join(SPRITE_DIR, row.file_name), buf);
    stmtMarkTransparent.run(key);
    res.json({ ok: true, url: `/api/sprites/${encodeURIComponent(key)}?t=${Date.now()}` });
  } catch (err) {
    console.error('Save transparent sprite error:', err);
    res.status(500).json({ error: 'Failed to persist transparent image.' });
  }
});

interface EnsureSpriteArgs {
  spriteKey?: string;
  catalogId?: string;
  baseKey?: string;
  itemName: string;
  category?: string;
  silhouetteName?: string;
  prefixName?: string;
  themePack?: string;
  palette?: { name?: string; primary?: string; secondary?: string; accent?: string; highlight?: string };
  pattern?: string;
  sticker?: string;
  shader?: string;
  flavorNote?: string;
  traits?: string[];
  sourceDomain?: string;
  blueprint?: HighriseItemBlueprint;
  forceRegenerate?: boolean;
  templatePngBase64?: string;
  bgChromaName?: string;
  bodyChromaName?: string;
  slotFraming?: string;
}

async function ensureSpriteInternal(
  ai: GoogleGenAI,
  args: EnsureSpriteArgs
): Promise<{
  spriteKey: string;
  url: string;
  sheetUrl?: string;
  isSheet: boolean;
  isTransparent: boolean;
  hasAllViews: boolean;
  views?: Record<SpriteAngle, string>;
  filePath: string;
  cached: boolean;
  reusedFromBase?: boolean;
}> {
  const safeKey = sanitizeSpriteKey(
    args.spriteKey || `${args.catalogId || args.itemName}__${CURRENT_STYLE_VERSION}`
  );
  const safeBaseKey = args.baseKey ? sanitizeSpriteKey(String(args.baseKey)) : null;
  const forceRegenerate = Boolean(args.forceRegenerate);

  if (!forceRegenerate) {
    const existingByKey = stmtGetSprite.get(safeKey) as SpriteRow | undefined;
    const existingByCatalog =
      !existingByKey && args.catalogId
        ? (stmtFindSpriteByCatalogId.get(String(args.catalogId)) as SpriteRow | undefined)
        : undefined;
    const existingByBase =
      !existingByKey && !existingByCatalog && safeBaseKey
        ? (stmtFindSpriteByBaseKey.get(safeBaseKey) as SpriteRow | undefined)
        : undefined;
    const existing = existingByKey ?? existingByCatalog ?? existingByBase;
    const reusedFromBase = Boolean(existingByBase && !existingByKey && !existingByCatalog);

    if (existing) {
      const resolvedKey = existing.sprite_key;
      const completeViews = getCompleteSpriteViewsMap(resolvedKey);
      const diskPath = path.join(SPRITE_DIR, existing.file_name);
      if (completeViews) {
        return {
          spriteKey: resolvedKey,
          url: completeViews.threeQuarter,
          isSheet: false,
          isTransparent: true,
          hasAllViews: true,
          views: completeViews,
          filePath: diskPath,
          cached: true,
          reusedFromBase,
        };
      }
      if (fs.existsSync(diskPath)) {
        const rawUrl = `/api/sprites/${encodeURIComponent(resolvedKey)}?v=${existing.created_at}`;
        return {
          spriteKey: resolvedKey,
          url: rawUrl,
          sheetUrl: rawUrl,
          isSheet: !existing.is_transparent,
          isTransparent: Boolean(existing.is_transparent),
          hasAllViews: false,
          filePath: diskPath,
          cached: true,
          reusedFromBase,
        };
      }
    }

    // Self-healing disk check: if a previously painted PNG already exists on disk for this key,
    // re-index and return it immediately with ZERO Gemini API call!
    const existingDiskPath = path.join(SPRITE_DIR, `${safeKey}.png`);
    if (fs.existsSync(existingDiskPath)) {
      const now = Date.now();
      stmtUpsertSprite.run({
        sprite_key: safeKey,
        catalog_id: String(args.catalogId || safeKey),
        item_name: args.itemName,
        category: String(args.category || 'accessory'),
        style_version: CURRENT_STYLE_VERSION,
        file_name: `${safeKey}.png`,
        is_transparent: 0,
        created_at: now,
        base_key: safeBaseKey,
      });
      const completeViews = getCompleteSpriteViewsMap(safeKey);
      if (completeViews) {
        return {
          spriteKey: safeKey,
          url: completeViews.threeQuarter,
          isSheet: false,
          isTransparent: true,
          hasAllViews: true,
          views: completeViews,
          filePath: existingDiskPath,
          cached: true,
        };
      }
      const rawUrl = `/api/sprites/${encodeURIComponent(safeKey)}?v=${now}`;
      return {
        spriteKey: safeKey,
        url: rawUrl,
        sheetUrl: rawUrl,
        isSheet: true,
        isTransparent: false,
        hasAllViews: false,
        filePath: existingDiskPath,
        cached: true,
      };
    }
  }

  const catalogDedupKey = args.catalogId ? `__cat__${sanitizeSpriteKey(String(args.catalogId))}` : null;
  const baseDedupKey = safeBaseKey ? `__base__${safeBaseKey}` : null;
  const activeJob = !forceRegenerate
    ? (inFlightSpriteGenerations.get(safeKey) ??
      (catalogDedupKey ? inFlightSpriteGenerations.get(catalogDedupKey) : undefined) ??
      (baseDedupKey ? inFlightSpriteGenerations.get(baseDedupKey) : undefined))
    : undefined;
  if (activeJob) {
    const result = await activeJob;
    return {
      spriteKey: safeKey,
      ...result,
      cached: false,
      reusedFromBase: Boolean(baseDedupKey && !inFlightSpriteGenerations.has(safeKey)),
    };
  }

  const job = (async () => {
    const prompt = `Generate a unique, high-detail Highrise-style 2D cel-shaded vector item sprite as clean raw SVG for catalogId "${args.catalogId || safeKey}".
Item Name: ${args.itemName}
Category: ${args.category || 'accessory'}
Silhouette: ${args.silhouetteName || 'standard'}
Prefix: ${args.prefixName || 'classic'}
Palette: Primary=${args.palette?.primary || '#D896B0'}, Secondary=${args.palette?.secondary || '#9E5C78'}, Accent=${args.palette?.accent || '#FCE0EB'}, Highlight=${args.palette?.highlight || '#FFFFFF'}
Pattern: ${args.pattern || 'solid'}
Sticker: ${args.sticker || 'none'}
Shader: ${args.shader || 'none'}
Flavor Note: ${args.flavorNote || ''}

Design Requirements:
1. Return ONLY raw, valid SVG code starting with <svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg"> and ending with </svg>.
2. NO markdown code blocks (do not wrap in \`\`\`xml or \`\`\`svg).
3. Art Style: Highrise virtual world 2D cel-shaded vector illustration.
4. Outlines: Hand-inked #2A1E24 dark outlines and seams.
5. Shading: 2-3 tonal cel-shading planes with crisp highlight bands and shadow lips (front top-left light source).
6. Fill the 96x96 canvas cleanly centered with transparent background.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        systemInstruction: 'You are an expert Highrise 2D cel-shaded SVG vector artist. Return ONLY raw, valid SVG code.',
      },
    });

    let svgText = (response.text ?? '').trim();
    if (svgText.startsWith('```')) {
      svgText = svgText.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/, '').trim();
    }
    const svgStart = svgText.indexOf('<svg');
    const svgEnd = svgText.lastIndexOf('</svg>');
    if (svgStart !== -1 && svgEnd !== -1) {
      svgText = svgText.slice(svgStart, svgEnd + 6);
    }

    if (!svgText.includes('<svg') || !svgText.includes('</svg>')) {
      svgText = `<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg">
  <rect x="12" y="12" width="72" height="72" rx="16" fill="${args.palette?.primary || '#D896B0'}" stroke="#2A1E24" stroke-width="4"/>
  <path d="M28 48 L44 64 L68 36" fill="none" stroke="#2A1E24" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="48" y="82" font-family="sans-serif" font-size="10" font-weight="bold" fill="#2A1E24" text-anchor="middle">${args.itemName.slice(0, 10)}</text>
</svg>`;
    }

    if (forceRegenerate) {
      stmtDeleteSpriteViews.run(safeKey);
    }

    const fileName = `${safeKey}.svg`;
    const filePath = path.join(SPRITE_DIR, fileName);
    fs.writeFileSync(filePath, svgText, 'utf8');

    const now = Date.now();
    stmtUpsertSprite.run({
      sprite_key: safeKey,
      catalog_id: String(args.catalogId || safeKey),
      item_name: args.itemName,
      category: String(args.category || 'accessory'),
      style_version: CURRENT_STYLE_VERSION,
      file_name: fileName,
      is_transparent: 1,
      created_at: now,
      base_key: null,
    });

    const fileUrl = `/api/sprites/${encodeURIComponent(safeKey)}?v=${now}`;
    return {
      url: fileUrl,
      sheetUrl: fileUrl,
      isSheet: false,
      isTransparent: true,
      hasAllViews: false,
      filePath,
    };
  })();

  inFlightSpriteGenerations.set(safeKey, job);
  if (catalogDedupKey) inFlightSpriteGenerations.set(catalogDedupKey, job);
  if (baseDedupKey) inFlightSpriteGenerations.set(baseDedupKey, job);
  try {
    const result = await job;
    return {
      spriteKey: safeKey,
      ...result,
      cached: false,
    };
  } finally {
    inFlightSpriteGenerations.delete(safeKey);
    if (catalogDedupKey) inFlightSpriteGenerations.delete(catalogDedupKey);
    if (baseDedupKey) inFlightSpriteGenerations.delete(baseDedupKey);
  }
}

// GET /api/atelier/blueprints — Lists persisted Gemini 4 Neon Highrise item blueprints
app.get('/api/atelier/blueprints', (_req, res) => {
  try {
    const rows = stmtListBlueprints.all(CURRENT_STYLE_VERSION) as BlueprintRow[];
    const items = rows.map((row) => {
      let blueprint: HighriseItemBlueprint | null = null;
      try {
        blueprint = JSON.parse(row.spec_json) as HighriseItemBlueprint;
      } catch {
        blueprint = null;
      }
      const views = getCompleteSpriteViewsMap(row.sprite_key);
      return {
        spriteKey: row.sprite_key,
        itemId: row.item_id,
        itemName: row.item_name,
        slot: row.slot,
        appCategory: row.app_category,
        blueprint,
        hasAllViews: Boolean(views),
        views: views ?? undefined,
        createdAt: row.created_at,
      };
    });
    res.json({ styleVersion: CURRENT_STYLE_VERSION, blueprints: items });
  } catch (err) {
    console.error('List blueprints error:', err);
    res.status(500).json({ error: 'Failed to load Atelier blueprints.' });
  }
});

// POST /api/atelier/design-item — Stage 1: Gemini 4 Neon Structured JSON Blueprint -> Stage 2: 4-View Chroma-Key Paperdoll Sheet
app.post('/api/atelier/design-item', async (req, res) => {
  try {
    const {
      idea,
      preferredSlot = 'auto',
      generateSheet = true,
      templatePngBase64,
      bgChromaName,
      bodyChromaName,
    } = (req.body ?? {}) as {
      idea?: string;
      preferredSlot?: string;
      generateSheet?: boolean;
      templatePngBase64?: string;
      bgChromaName?: string;
      bodyChromaName?: string;
    };

    if (!idea || typeof idea !== 'string' || idea.trim().length < 2) {
      res.status(400).json({ error: 'Please describe an item idea (at least 2 characters).' });
      return;
    }

    const ai = getGeminiClient();
    const useLivePaidGen = Boolean(ALLOW_LIVE_IN_GAME_IMAGE_GEN && ai);

    // Stage 1: Build Highrise blueprint (free local blueprint when live paid generation is disabled!)
    const slotMap: Record<string, string> = {
      shirt: 'top',
      pants: 'bottom',
      skirt: 'bottom',
      dress: 'full_body',
      fullsuit: 'full_body',
      hat: 'hat',
      shoes: 'shoes',
      bag: 'bag',
      plushie: 'plushie',
      aura: 'aura',
    };
    const inferredSlot =
      preferredSlot !== 'auto' && slotMap[preferredSlot]
        ? slotMap[preferredSlot]
        : /\b(dress|gown|jumpsuit|romper|overalls)\b/i.test(idea)
          ? 'full_body'
          : /\b(jeans|pants|skirt|shorts|trousers|cargo)\b/i.test(idea)
            ? 'bottom'
            : /\b(shoes|boots|sneakers|heels|loafers|sandals)\b/i.test(idea)
              ? 'shoes'
              : /\b(hat|beanie|beret|cap|crown|bow|headband)\b/i.test(idea)
                ? 'hat'
                : /\b(bag|tote|backpack|purse|clutch)\b/i.test(idea)
                  ? 'bag'
                  : /\b(plush|bear|bunny|cat|frog|latte|cup)\b/i.test(idea)
                    ? 'plushie'
                    : /\b(aura|sparkle|wings|halo|petals)\b/i.test(idea)
                      ? 'aura'
                      : 'top';

    const localColorMap: Array<[RegExp, string, string, string]> = [
      [/\b(pink|rose|blush|cherry|berry|magenta|coquette)\b/i, '#E88FB0', '#B05579', '#FFD8E6'],
      [/\b(blue|sky|denim|navy|cobalt|ice|frost|ocean)\b/i, '#6B9CE8', '#3F6BB3', '#CCE0FF'],
      [/\b(green|sage|mint|emerald|matcha|moss|forest|olive)\b/i, '#7BB58B', '#4A7F5A', '#CBEBD3'],
      [/\b(purple|lilac|lavender|violet|plum|goth)\b/i, '#A482D6', '#6D4C9E', '#E3D4FA'],
      [/\b(black|noir|obsidian|midnight|charcoal|shadow)\b/i, '#34303B', '#18151E', '#676073'],
      [/\b(gold|amber|honey|butter|yellow|sun)\b/i, '#E6B85C', '#AD7D2B', '#FFF0C2'],
      [/\b(red|crimson|ruby|scarlet|wine|burgundy)\b/i, '#C94456', '#8A2132', '#F5A3AE'],
      [/\b(white|ivory|cream|pearl|milk|cloud)\b/i, '#F4ECE6', '#C9BCB4', '#FFFFFF'],
    ];
    const colorHit = localColorMap.find(([re]) => re.test(idea));
    const baseHex = colorHit?.[1] ?? '#D896B0';
    const shadowHex = colorHit?.[2] ?? '#9E5C78';
    const highlightHex = colorHit?.[3] ?? '#FCE0EB';

    const cleanName = idea
      .trim()
      .split(/\s+/)
      .slice(0, 6)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

    let blueprint: HighriseItemBlueprint;
    if (useLivePaidGen && ai) {
      blueprint = await generateHighriseBlueprint(ai, idea, preferredSlot);
    } else {
      const slug = sanitizeSpriteKey(idea.trim().toLowerCase().replace(/\s+/g, '_')).slice(0, 36);
      blueprint = {
        item_id: `atelier_${inferredSlot}_${slug}_${Date.now().toString(36)}`,
        item_name: cleanName,
        slot: inferredSlot as HighriseItemBlueprint['slot'],
        silhouette_and_perspective: {
          geometric_primitive: 'tailored_draped_shell',
          projection_mode: 'three_quarter_chibi',
          centerline_offset: 'slight_right_down_3q',
          elliptical_wrap_notes: `Tailored ${cleanName} fitted cleanly onto 4-angle Highrise silhouette.`,
        },
        lighting_and_material: {
          material_type: /\b(gold|metallic|foil)\b/i.test(idea)
            ? 'metallic_gold'
            : /\b(holo|iridescent|prism|pearl)\b/i.test(idea)
              ? 'iridescent_holo'
              : /\b(leather|patent|vinyl|gloss)\b/i.test(idea)
                ? 'leather_plastic'
                : 'matte_fabric',
          discrete_tone_count: 3,
          shading_planes: {
            base_hex: baseHex,
            shadow_hex: shadowHex,
            highlight_hex: highlightHex,
          },
        },
      } as HighriseItemBlueprint;
    }

    const appCategory = mapHighriseSlotToAppCategory(blueprint.slot);
    const catalogId = sanitizeSpriteKey(
      blueprint.item_id || `${blueprint.slot}-${blueprint.item_name.toLowerCase().replace(/\s+/g, '_')}`
    );
    const spriteKey = sanitizeSpriteKey(`${catalogId}__${CURRENT_STYLE_VERSION}`);
    const now = Date.now();

    stmtUpsertBlueprint.run({
      sprite_key: spriteKey,
      item_id: catalogId,
      item_name: blueprint.item_name,
      slot: blueprint.slot,
      app_category: appCategory,
      spec_json: JSON.stringify(blueprint),
      style_version: CURRENT_STYLE_VERSION,
      created_at: now,
    });

    if (!generateSheet) {
      res.json({
        spriteKey,
        catalogId,
        appCategory,
        blueprint,
        hasAllViews: false,
      });
      return;
    }

    // Zero-cost instant path (default): reuse closest pre-generated 4-angle painted silhouette ($0 real cost!)
    if (!useLivePaidGen || !ai) {
      const reused = findZeroCostReusableSprite(appCategory, blueprint.item_name, blueprint.slot, catalogId);
      res.json({
        spriteKey: reused?.spriteKey ?? spriteKey,
        catalogId,
        appCategory,
        blueprint,
        url: reused?.url,
        isSheet: false,
        isTransparent: true,
        hasAllViews: Boolean(reused),
        views: reused?.views,
        reusedFromBase: true,
      });
      return;
    }

    // Stage 2 (offline/admin live generation mode only): Generate matching 4-view chroma-key sheet
    const planes = blueprint.lighting_and_material.shading_planes;
    const shader =
      blueprint.lighting_and_material.material_type === 'metallic_gold'
        ? 'goldLeaf'
        : blueprint.lighting_and_material.material_type === 'iridescent_holo'
          ? 'holographic'
          : blueprint.lighting_and_material.material_type === 'leather_plastic'
            ? 'gloss'
            : 'none';

    const spriteResult = await ensureSpriteInternal(ai, {
      spriteKey,
      catalogId,
      itemName: blueprint.item_name,
      category: appCategory,
      silhouetteName: blueprint.slot.replace(/_/g, ' '),
      themePack: 'atelier custom couture',
      palette: {
        name: blueprint.lighting_and_material.material_type.replace(/_/g, ' '),
        primary: planes.base_hex,
        secondary: planes.shadow_hex,
        accent: planes.highlight_hex,
      },
      pattern: 'solid',
      shader,
      blueprint,
      forceRegenerate: true,
      templatePngBase64,
      bgChromaName,
      bodyChromaName,
      slotFraming: typeof req.body?.slotFraming === 'string' ? req.body.slotFraming : undefined,
    });

    res.json({
      spriteKey: spriteResult.spriteKey,
      catalogId,
      appCategory,
      blueprint,
      url: spriteResult.url,
      sheetUrl: spriteResult.sheetUrl,
      isSheet: spriteResult.isSheet,
      isTransparent: spriteResult.isTransparent,
      hasAllViews: spriteResult.hasAllViews,
      views: spriteResult.views,
    });
  } catch (err: unknown) {
    console.error('Atelier design-item error:', err);
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Atelier blueprint generation failed.',
    });
  }
});

// POST /api/sprites/ensure — Persistent DB lookup + one-time 4-view Highrise paper-doll sheet generation
app.post('/api/sprites/ensure', async (req, res) => {
  try {
    const body = (req.body ?? {}) as EnsureSpriteArgs;
    if (!body.itemName || typeof body.itemName !== 'string') {
      res.status(400).json({ error: 'Item name is required.' });
      return;
    }

    // 1. Always check permanently cached sprites & base-key silhouettes FIRST ($0 real-world cost!)
    const safeKey = sanitizeSpriteKey(
      body.spriteKey || `${body.catalogId || body.itemName}__${CURRENT_STYLE_VERSION}`
    );
    const safeBaseKey = body.baseKey ? sanitizeSpriteKey(String(body.baseKey)) : null;

    if (!body.forceRegenerate) {
      const existingByKey = stmtGetSprite.get(safeKey) as SpriteRow | undefined;
      const existingByCatalog =
        !existingByKey && body.catalogId
          ? (stmtFindSpriteByCatalogId.get(String(body.catalogId)) as SpriteRow | undefined)
          : undefined;
      const existingByBase =
        !existingByKey && !existingByCatalog && safeBaseKey
          ? (stmtFindSpriteByBaseKey.get(safeBaseKey) as SpriteRow | undefined)
          : undefined;
      const existing = existingByKey ?? existingByCatalog ?? existingByBase;
      const reusedFromBase = Boolean(existingByBase && !existingByKey && !existingByCatalog);

      if (existing) {
        const resolvedKey = existing.sprite_key;
        const completeViews = getCompleteSpriteViewsMap(resolvedKey);
        if (completeViews) {
          res.json({
            spriteKey: resolvedKey,
            url: completeViews.threeQuarter,
            isSheet: false,
            isTransparent: true,
            hasAllViews: true,
            views: completeViews,
            cached: true,
            reusedFromBase,
          });
          return;
        }
        if (fs.existsSync(path.join(SPRITE_DIR, existing.file_name))) {
          const rawUrl = `/api/sprites/${encodeURIComponent(resolvedKey)}?v=${existing.created_at}`;
          res.json({
            spriteKey: resolvedKey,
            url: rawUrl,
            sheetUrl: rawUrl,
            isSheet: !existing.is_transparent,
            isTransparent: Boolean(existing.is_transparent),
            hasAllViews: false,
            cached: true,
            reusedFromBase,
          });
          return;
        }
      }
    }

    // 2. Zero-cost in-game guard: NEVER spend real-world money calling live image APIs during gameplay!
    // Instead, instantaneously resolve the closest pre-generated 4-view painted silhouette in the same category
    // so client-side dyeEngine re-dyes it to the exact palette at $0.00 cost and 0ms wait.
    const ai = ALLOW_LIVE_IN_GAME_IMAGE_GEN ? getGeminiClient() : null;
    if (!ai) {
      const semantic = findZeroCostReusableSprite(
        body.category,
        body.itemName,
        body.silhouetteName,
        body.catalogId
      );
      if (semantic) {
        res.json({
          spriteKey: semantic.spriteKey,
          url: semantic.url,
          isSheet: false,
          isTransparent: true,
          hasAllViews: true,
          views: semantic.views,
          cached: true,
          reusedFromBase: true,
        });
        return;
      }
      res.json({
        spriteKey: safeKey,
        hasAllViews: false,
        cached: false,
        zeroCostFallback: true,
      });
      return;
    }

    const result = await ensureSpriteInternal(ai, body);
    res.json({
      spriteKey: result.spriteKey,
      url: result.url,
      sheetUrl: result.sheetUrl,
      isSheet: result.isSheet,
      isTransparent: result.isTransparent,
      hasAllViews: result.hasAllViews,
      views: result.views,
      cached: result.cached,
      reusedFromBase: Boolean(result.reusedFromBase),
    });
  } catch (err: unknown) {
    console.error('Persistent sprite generation error:', err);
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Sprite generation failed.',
    });
  }
});

// Legacy route alias forwarding cleanly to persistent painterly generator
app.post('/api/gemini/generate-sprite', async (req, res) => {
  const { itemName, category, themePack } = req.body ?? {};
  if (!itemName) {
    res.status(400).json({ error: 'Item name is required.' });
    return;
  }
  const safeKey = sanitizeSpriteKey(`${itemName}_${category || 'item'}__${CURRENT_STYLE_VERSION}`);
  const existing = stmtGetSprite.get(safeKey) as SpriteRow | undefined;
  if (existing && fs.existsSync(path.join(SPRITE_DIR, existing.file_name))) {
    const b64 = fs.readFileSync(path.join(SPRITE_DIR, existing.file_name)).toString('base64');
    res.json({ imageDataUrl: `data:image/png;base64,${b64}` });
    return;
  }
  const ai = ALLOW_LIVE_IN_GAME_IMAGE_GEN ? getGeminiClient() : null;
  if (!ai) {
    const reused = findZeroCostReusableSprite(category, String(itemName));
    if (reused && fs.existsSync(reused.filePath)) {
      const b64 = fs.readFileSync(reused.filePath).toString('base64');
      res.json({ imageDataUrl: `data:image/png;base64,${b64}`, reusedFromBase: true });
      return;
    }
    res.json({ imageDataUrl: null, zeroCostFallback: true });
    return;
  }
  try {
    const prompt = buildPainterlyPrompt({ itemName, category, themePack });
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-image',
      contents: { parts: [{ text: prompt }] },
      config: { imageConfig: { aspectRatio: '1:1' } },
    });
    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType || 'image/png';
        res.json({ imageDataUrl: `data:${mime};base64,${part.inlineData.data}` });
        return;
      }
    }
    res.status(502).json({ error: 'No image returned.' });
  } catch (err: unknown) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Sprite generation failed.' });
  }
});

// ============================================================================
// HIGHRISE-STYLE REALISTIC ILLUSTRATED MULTI-ANGLE AVATAR TURNAROUND ENGINE
// ============================================================================
interface AvatarRenderRow {
  render_key: string;
  look_hash: string;
  angle: string;
  file_name: string;
  is_transparent: number;
  created_at: number;
}

type AvatarAngle = 'front' | 'threeQuarter' | 'side' | 'back';

interface EquippedSpriteRef {
  spriteKey: string;
  catalogId: string;
  itemName: string;
  category: string;
  silhouetteName?: string;
  themePack?: string;
  palette?: { name?: string; primary?: string; secondary?: string; accent?: string };
  pattern?: string;
  shader?: string;
  customDyeHex?: string | null;
  fabricStampLabel?: string | null;
  evolutionLabel?: string | null;
}

interface AvatarRenderSpec {
  skinToneDesc: string;
  hairStyleDesc: string;
  hairColorDesc: string;
  eyesDesc: string;
  lipsDesc: string;
  makeupDesc: string;
  expressionDesc: string;
  faceAccentDesc: string;
  poseDesc: string;
  outfitLines: string[];
  equippedItems?: EquippedSpriteRef[];
  emptySlots?: string[];
  tuckedTop?: boolean;
  auraDesc?: string;
}

const EMPTY_SLOT_PROHIBITIONS: Record<string, string> = {
  hat: 'HEAD / HAIR: Completely bare hair only — STRICTLY NO hat, NO beret, NO crown, NO headband, NO hair clips, NO ribbons or bows.',
  eyewear: 'EYES / FACE: Completely bare eyes and face — STRICTLY NO glasses, NO sunglasses, NO mask, NO visor.',
  jewelry: 'NECK / EARS / WRISTS: Completely bare skin — STRICTLY NO necklace, NO choker, NO earrings, NO bracelets, NO rings, NO watches.',
  bag: 'SHOULDERS / HANDS (BAGS): Completely empty shoulders and hands — STRICTLY NO handbag, NO purse, NO tote, NO backpack, NO strap.',
  plushie: 'ARMS / HANDS (PROPS): Completely empty graceful hands — STRICTLY NO plushie, NO stuffed animal, NO held objects or props.',
  aura: 'BACKGROUND / AURA: Clean crisp empty white studio air around her — STRICTLY NO floating sparkles, NO petals, NO wings, NO halos, NO glowing aura effects.',
  top: 'UPPER BODY (STANDARD STARTING BASE): Wearing ONLY a plain, simple, unadorned solid crisp-white fitted cotton ribbed tank top (standard starter base undergarment) — STRICTLY NO jacket, NO sweater, NO cardigan, NO sleeves, NO graphic prints, NO extra top layers.',
  bottom: 'LOWER BODY (STANDARD STARTING BASE): Wearing ONLY plain, simple, unadorned solid heather-grey fitted basic cotton lounge shorts (standard starter base undergarment) — STRICTLY NO skirt, NO jeans, NO pants, NO belt, NO stockings, NO tights, NO leggings.',
  shoes: 'FEET: Completely BAREFOOT showing natural painted feet/toes — STRICTLY NO shoes, NO sneakers, NO heels, NO boots, NO sandals, NO socks.',
};

function buildHighriseAvatarPrompt(
  spec: AvatarRenderSpec,
  angle: AvatarAngle,
  hasFrontReference: boolean,
  attachedItemRefs: { refIndex: number; item: EquippedSpriteRef }[]
): string {
  const angleDirection: Record<AvatarAngle, string> = {
    front:
      'FULL-BODY FRONT-FACING EDITORIAL STANDING VIEW: facing straight toward the camera, head-to-toe fully visible with graceful posture and balanced weight.',
    threeQuarter:
      'FULL-BODY THREE-QUARTER (45-DEGREE) RUNWAY ANGLE: body and shoulders gracefully turned 45 degrees to the right while glancing stylishly toward the viewer, showcasing garment layering, sleeve/skirt drape, hair volume, and shoe profile from head to toe.',
    side:
      'FULL-BODY CLEAN SIDE PROFILE VIEW (90-DEGREE TURN): standing in a poised right-facing side profile from head to toe, clearly showing her facial profile, eyelashes, hair flow down the back, silhouette of each worn garment, and footwear/foot profile.',
    back:
      'FULL-BODY BACK SILHOUETTE VIEW (180-DEGREE TURN): turned away from the camera showing the full back view from head to toe—intricate back hair styling, back seams/embroidery of the exact worn garments, and back of shoes/feet (optionally a subtle over-the-shoulder glance).',
  };

  const refManifestLines = attachedItemRefs.map(({ refIndex, item }) => {
    const mods: string[] = [];
    if (item.customDyeHex) mods.push(`CUSTOM-DYED to exact color ${item.customDyeHex}`);
    if (item.fabricStampLabel) mods.push(`STAMPED with ${item.fabricStampLabel} fabric pattern`);
    if (item.evolutionLabel) mods.push(`UPGRADED ${item.evolutionLabel} edition with subtle metallic sparkle trim`);
    const modText = mods.length > 0 ? ` [${mods.join('; ')}]` : '';
    return `• REFERENCE IMAGE #${refIndex} = ${item.category.toUpperCase()} ("${item.itemName}"): Copy the EXACT silhouette, cut, colors, details, buckles/lace/prints from Reference Image #${refIndex} directly onto the avatar's ${item.category} slot!${modText}`;
  });

  const equippedSection =
    refManifestLines.length > 0
      ? `EQUIPPED INVENTORY ITEMS (YOU MUST RENDER EVERY SINGLE ITEM BELOW MATCHING ITS ATTACHED REFERENCE IMAGE EXACTLY):\n${refManifestLines.join('\n')}${spec.tuckedTop ? '\n• LAYERING NOTE: The equipped top is neatly tucked into the equipped bottom.' : ''}`
      : 'EQUIPPED INVENTORY ITEMS: NONE — The user cleared all clothing items. Render ONLY the standard minimal starter base clothes (plain unadorned solid white fitted ribbed cotton tank top + plain unadorned solid heather-grey fitted cotton shorts, completely barefoot, zero accessories).';

  const emptySlotsList = Array.isArray(spec.emptySlots) ? spec.emptySlots : [];
  const prohibitionLines = emptySlotsList
    .map((slot) => EMPTY_SLOT_PROHIBITIONS[slot])
    .filter(Boolean);

  const strictInventoryRule = [
    'ABSOLUTE ZERO-ADDITION INVENTORY RULE (CRITICAL — ZERO EXCEPTIONS):',
    'DO NOT invent, hallucinate, or add ANY clothing, jewelry, hair accessories, socks, shoes, bags, glasses, jackets, belts, or props that are NOT explicitly listed in EQUIPPED INVENTORY ITEMS above.',
    ...prohibitionLines.map((line) => `- ${line}`),
  ].join('\n');

  const auraBlock = spec.auraDesc
    ? `EQUIPPED WEARABLE AURA (render faithfully): ${spec.auraDesc}, painted as delicate luminous floating sparkles/petals/halos softly framing her silhouette without obscuring her face or garments.`
    : '';

  const coreStyle = [
    'ART STYLE (CRITICAL): Authentic Highrise virtual world game avatar fashion illustration — chic, ultra-detailed semi-realistic hand-drawn 2D digital fashion art.',
    'ULTRA-HIGH DETAIL QUALITY (DESIGNED FOR 3× CLOSE-UP ZOOM): Razor-sharp delicate dark-plum ink contours, velvety airbrushed skin gradients with subtle pores/blush/collarbone sheen, hyper-detailed glossy painted eyes with individual upper & lower eyelashes and jewel catchlights, dimensional tinted/glossy lips with light speculars, individual silky painted hair strands, and crisp garment micro-details (visible weave, stitching, lace eyelets, metallic reflections, natural fabric folds).',
    'STRICTLY FORBIDDEN: NO 3D CGI rendering, NO blocky/spherical primitives, NO plastic 3D doll or mannequin joints, NO chibi/oversized bubble head, NO background scenery, NO room/walls/furniture, NO floor shadow or cast shadow, NO text, NO UI, NO watermarks.',
    'FRAMING & BACKGROUND: Single full-body fashion character centered head-to-toe occupying ~88% of the vertical 3:4 frame with slight clean white margin above head and below feet/shoes, isolated on a completely solid pure white #FFFFFF studio background.',
  ].join(' ');

  if (hasFrontReference && angle !== 'front') {
    return [
      `CHARACTER TURNAROUND SHEET CONTINUATION — ${angleDirection[angle]}`,
      'MATCH REFERENCE IMAGE #1 (THE FRONT-VIEW MASTER AVATAR) EXACTLY: Keep the EXACT SAME woman, exact same facial identity, skin tone, makeup, lip color, hair style, hair color, and the EXACT SAME equipped clothing pieces and bare/empty slots shown in Reference Image #1 (and item reference images if attached).',
      `Rotate the camera cleanly to the requested ${angle === 'threeQuarter' ? '3/4 runway angle' : angle === 'side' ? '90-degree side profile' : '180-degree full back view'} while keeping identical character proportions, head-to-toe scale, and Highrise ultra-detailed 2D digital fashion illustration style.`,
      equippedSection,
      auraBlock,
      strictInventoryRule,
      coreStyle,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  return [
    angleDirection[angle],
    `MODEL APPEARANCE & BEAUTY:`,
    `- Complexion: ${spec.skinToneDesc} with luminous editorial blush and soft sculpted highlights.`,
    `- Hair: ${spec.hairStyleDesc} in ${spec.hairColorDesc}, painted with crisp silky strands and glossy light ribbons.`,
    `- Eyes: ${spec.eyesDesc}, large expressive semi-realistic Highrise-style eyes with lush individual lashes, soft eyeshadow, and sparkling studio catchlights.`,
    `- Lips: ${spec.lipsDesc}.`,
    `- Makeup & Details: ${spec.makeupDesc}. Expression: ${spec.expressionDesc}. ${spec.faceAccentDesc}.`,
    `- Pose: ${spec.poseDesc}.`,
    equippedSection,
    auraBlock,
    strictInventoryRule,
    coreStyle,
  ]
    .filter(Boolean)
    .join('\n\n');
}

async function generateHighriseImageWithFallback(
  ai: GoogleGenAI,
  parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>
): Promise<string> {
  // Use high-detail 1K gemini-nano-banana-2.1 for fast, sharp zoomable Highrise outfit updates (~3x faster than 2K),
  // with clean fallback to gemini-3.1-flash-lite-image if unavailable.
  const attempts: Array<{ model: string; imageConfig: Record<string, string> }> = [
    { model: 'gemini-nano-banana-2.1', imageConfig: { aspectRatio: '3:4', imageSize: '1K' } },
    { model: 'gemini-3.1-flash-lite-image', imageConfig: { aspectRatio: '3:4' } },
  ];

  let lastError: unknown = null;
  for (const attempt of attempts) {
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: { parts },
        config: {
          imageConfig: attempt.imageConfig,
        },
      });
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          return part.inlineData.data;
        }
      }
    } catch (err) {
      lastError = err;
      console.warn(`Avatar render attempt (${attempt.model}) fell back:`, err instanceof Error ? err.message : err);
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('No image data returned from Highrise avatar renderer.');
}

async function ensureAvatarAngleInternal(
  ai: GoogleGenAI,
  lookHash: string,
  angle: AvatarAngle,
  spec: AvatarRenderSpec,
  forceRegenerate = false
): Promise<{ url: string; isTransparent: boolean; filePath: string; cached: boolean }> {
  const safeHash = sanitizeSpriteKey(lookHash).slice(0, 72);
  const renderKey = sanitizeSpriteKey(`${safeHash}__${angle}__${AVATAR_STYLE_VERSION}`);
  const fileName = `${renderKey}.png`;
  const filePath = path.join(AVATAR_DIR, fileName);

  if (!forceRegenerate) {
    const existing = stmtGetAvatar.get(renderKey) as AvatarRenderRow | undefined;
    if (existing && fs.existsSync(path.join(AVATAR_DIR, existing.file_name))) {
      return {
        url: `/api/avatar/${encodeURIComponent(renderKey)}?v=${existing.created_at}`,
        isTransparent: Boolean(existing.is_transparent),
        filePath: path.join(AVATAR_DIR, existing.file_name),
        cached: true,
      };
    }
  }

  const activeJob = !forceRegenerate ? inFlightAvatarGenerations.get(renderKey) : undefined;
  if (activeJob) {
    const res = await activeJob;
    return { ...res, cached: false };
  }

  const job = (async () => {
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    let refCounter = 1;

    // 1. For non-front angles, attach the front master portrait if already cached for this exact look
    // so outfit swaps from any angle complete in 1 fast call instead of blocking on 2 sequential renders!
    let frontBase64: string | null = null;
    if (angle !== 'front') {
      const frontKey = sanitizeSpriteKey(`${safeHash}__front__${AVATAR_STYLE_VERSION}`);
      const frontRow = stmtGetAvatar.get(frontKey) as AvatarRenderRow | undefined;
      const frontPath = frontRow ? path.join(AVATAR_DIR, frontRow.file_name) : '';
      if (frontPath && fs.existsSync(frontPath)) {
        frontBase64 = fs.readFileSync(frontPath).toString('base64');
        parts.push({
          inlineData: {
            mimeType: 'image/png',
            data: frontBase64,
          },
        });
        refCounter++;
      }
    }

    // 2. Guarantee EVERY equipped item's v3_highrise PNG exists on disk and attach it as an exact visual reference!
    const attachedItemRefs: { refIndex: number; item: EquippedSpriteRef }[] = [];
    const equippedItems = Array.isArray(spec.equippedItems) ? spec.equippedItems.slice(0, 8) : [];

    if (equippedItems.length > 0) {
      const ensuredList = await Promise.all(
        equippedItems.map(async (item) => {
          try {
            const spriteRes = await ensureSpriteInternal(ai, {
              spriteKey: item.spriteKey,
              catalogId: item.catalogId,
              itemName: item.itemName,
              category: item.category,
              silhouetteName: item.silhouetteName,
              themePack: item.themePack,
              palette: item.palette,
              pattern: item.pattern,
              shader: item.shader,
            });
            return { item, filePath: spriteRes.filePath };
          } catch {
            return { item, filePath: '' };
          }
        })
      );

      for (const entry of ensuredList) {
        if (entry.filePath && fs.existsSync(entry.filePath)) {
          const itemB64 = fs.readFileSync(entry.filePath).toString('base64');
          parts.push({
            inlineData: {
              mimeType: 'image/png',
              data: itemB64,
            },
          });
          attachedItemRefs.push({ refIndex: refCounter, item: entry.item });
          refCounter++;
        }
      }
    }

    const prompt = buildHighriseAvatarPrompt(spec, angle, Boolean(frontBase64), attachedItemRefs);
    parts.push({ text: prompt });

    const base64Data = await generateHighriseImageWithFallback(ai, parts);

    const buffer = Buffer.from(base64Data, 'base64');
    fs.writeFileSync(filePath, buffer);

    const now = Date.now();
    stmtUpsertAvatar.run({
      render_key: renderKey,
      look_hash: safeHash,
      angle,
      file_name: fileName,
      is_transparent: 0,
      created_at: now,
    });

    return {
      url: `/api/avatar/${encodeURIComponent(renderKey)}?v=${now}`,
      isTransparent: false,
      filePath,
    };
  })();

  inFlightAvatarGenerations.set(renderKey, job);
  try {
    const result = await job;
    return { ...result, cached: false };
  } finally {
    inFlightAvatarGenerations.delete(renderKey);
  }
}

// GET /api/avatar/:key — Streams persisted Highrise avatar angle PNG
app.get('/api/avatar/:key', (req, res) => {
  const key = req.params.key;
  if (!SAFE_KEY_RE.test(key)) {
    res.status(400).json({ error: 'Invalid avatar render key.' });
    return;
  }
  const row = stmtGetAvatar.get(key) as AvatarRenderRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Avatar render not found.' });
    return;
  }
  const fp = path.join(AVATAR_DIR, row.file_name);
  if (!fs.existsSync(fp)) {
    res.status(404).json({ error: 'Avatar image file missing on disk.' });
    return;
  }
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('X-Avatar-Transparent', row.is_transparent ? '1' : '0');
  res.sendFile(fp);
});

// POST /api/avatar/:key/transparent — Persists alpha-cutout Highrise avatar PNG back to disk
app.post('/api/avatar/:key/transparent', (req, res) => {
  try {
    const key = req.params.key;
    if (!SAFE_KEY_RE.test(key)) {
      res.status(400).json({ error: 'Invalid avatar render key.' });
      return;
    }
    const { dataUrl } = req.body ?? {};
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) {
      res.status(400).json({ error: 'Valid PNG dataUrl is required.' });
      return;
    }
    const row = stmtGetAvatar.get(key) as AvatarRenderRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Avatar record not found.' });
      return;
    }
    const buf = Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64');
    if (buf.length < 200 || buf.length > 10 * 1024 * 1024) {
      res.status(400).json({ error: 'Invalid PNG buffer size.' });
      return;
    }
    fs.writeFileSync(path.join(AVATAR_DIR, row.file_name), buf);
    stmtMarkAvatarTransparent.run(key);
    res.json({ ok: true, url: `/api/avatar/${encodeURIComponent(key)}?t=${Date.now()}` });
  } catch (err) {
    console.error('Save transparent avatar error:', err);
    res.status(500).json({ error: 'Failed to persist transparent avatar PNG.' });
  }
});

// POST /api/avatar/render-angle — Renders or retrieves a persisted Highrise multi-angle portrait
app.post('/api/avatar/render-angle', async (req, res) => {
  try {
    const {
      lookHash,
      angle = 'front',
      spec,
      forceRegenerate = false,
    } = req.body ?? {};

    const validAngles: AvatarAngle[] = ['front', 'threeQuarter', 'side', 'back'];
    const safeAngle: AvatarAngle = validAngles.includes(angle) ? angle : 'front';

    if (!lookHash || typeof lookHash !== 'string' || !spec || typeof spec !== 'object') {
      res.status(400).json({ error: 'lookHash and avatar spec are required.' });
      return;
    }

    const safeHashEarly = sanitizeSpriteKey(lookHash).slice(0, 72);
    const renderKeyEarly = sanitizeSpriteKey(`${safeHashEarly}__${safeAngle}__${AVATAR_STYLE_VERSION}`);
    if (!forceRegenerate) {
      const cachedAvatar = stmtGetAvatar.get(renderKeyEarly) as AvatarRenderRow | undefined;
      if (cachedAvatar && fs.existsSync(path.join(AVATAR_DIR, cachedAvatar.file_name))) {
        res.json({
          renderKey: renderKeyEarly,
          angle: safeAngle,
          url: `/api/avatar/${encodeURIComponent(renderKeyEarly)}?v=${cachedAvatar.created_at}`,
          isTransparent: Boolean(cachedAvatar.is_transparent),
          cached: true,
        });
        return;
      }
    }

    const ai = ALLOW_LIVE_IN_GAME_IMAGE_GEN ? getGeminiClient() : null;
    if (!ai) {
      res.json({
        renderKey: renderKeyEarly,
        angle: safeAngle,
        url: null,
        cached: false,
        zeroCostFallback: true,
      });
      return;
    }

    const result = await ensureAvatarAngleInternal(
      ai,
      lookHash,
      safeAngle,
      spec as AvatarRenderSpec,
      Boolean(forceRegenerate)
    );
    const safeHash = sanitizeSpriteKey(lookHash).slice(0, 72);
    const renderKey = sanitizeSpriteKey(`${safeHash}__${safeAngle}__${AVATAR_STYLE_VERSION}`);

    res.json({
      renderKey,
      angle: safeAngle,
      url: result.url,
      isTransparent: result.isTransparent,
      cached: result.cached,
    });
  } catch (err: unknown) {
    console.error('Highrise avatar render error:', err);
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Highrise avatar render failed.',
    });
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Curio & Crate server running on http://localhost:${PORT}`);
  });
}

startServer();
