import { ItemCategory } from './types';
import { scrubGhostMannequinCanvas } from '../services/spriteScrubber';

export type ChromaChannelId = 'green' | 'magenta' | 'cyan';

export interface ChromaChannelSpec {
  id: ChromaChannelId;
  name: string;
  hex: string;
  /** Pure-hue darker shade of the same chroma channel for internal anatomical landmarks (keys out 100% identically!) */
  darkHex: string;
  rgb: [number, number, number];
  targetHue: number; // degrees 0..360
}

export interface DualChromaPlan {
  bg: ChromaChannelSpec;
  body: ChromaChannelSpec;
}

export const CHROMA_CHANNELS: Record<ChromaChannelId, ChromaChannelSpec> = {
  green: {
    id: 'green',
    name: 'pure neon chroma-key green #00FF00',
    hex: '#00FF00',
    darkHex: '#00B800',
    rgb: [0, 255, 0],
    targetHue: 120,
  },
  magenta: {
    id: 'magenta',
    name: 'pure neon chroma-key magenta #FF00FF',
    hex: '#FF00FF',
    darkHex: '#B800B8',
    rgb: [255, 0, 255],
    targetHue: 300,
  },
  cyan: {
    id: 'cyan',
    name: 'pure neon chroma-key cyan #00FFFF',
    hex: '#00FFFF',
    darkHex: '#00B8B8',
    rgb: [0, 255, 255],
    targetHue: 180,
  },
};

export type PaperDollAngle = 'threeQuarter' | 'front' | 'side' | 'back';

export interface SlotViewport {
  /** Stable cache key for this slot's camera crop */
  group: string;
  /** Left X in 360x640 doll SVG coordinates */
  x: number;
  /** Top Y in 360x640 doll SVG coordinates */
  y: number;
  /** Square viewport span in 360x640 doll SVG coordinates (maps 1:1 to 512x512 quadrant) */
  size: number;
  /** Human-readable framing description for Gemini */
  framingDescription: string;
}

/**
 * Official Highrise Slot-Zoomed Camera Viewports inside the 360x640 paperdoll coordinate space.
 * Gives small slots (shoes, jewelry, eyewear, hats) 2.3x–3.2x higher linear resolution (5x–10x more pixels!)
 * while mapping back to exact mathematical pixel coordinates on the 360x640 doll with zero alignment guesswork.
 */
export function getSlotViewport(category?: ItemCategory | string): SlotViewport {
  switch (category) {
    case 'hat':
      return {
        group: 'hat',
        x: 40,
        y: 0,
        size: 280,
        framingDescription:
          'ZOOMED HEAD-AND-CROWN CLOSE-UP (head, ears, brow, and generous headroom above the crown)',
      };
    case 'eyewear':
      return {
        group: 'eyewear',
        x: 60,
        y: 56,
        size: 240,
        framingDescription:
          'ZOOMED FACE-AND-EYES CLOSE-UP (centered on the head, eye-line guides, and ears)',
      };
    case 'jewelry':
      return {
        group: 'jewelry',
        x: 75,
        y: 155,
        size: 210,
        framingDescription:
          'ZOOMED NECK-AND-COLLARBONE CLOSE-UP (lower jaw/chin at top, neck, collarbones, and upper chest)',
      };
    case 'shoes':
      return {
        group: 'shoes',
        x: 80,
        y: 405,
        size: 200,
        framingDescription:
          'ZOOMED SHINS-ANKLES-AND-FEET CLOSE-UP (lower legs, knees, ankles, and both feet standing firmly near the bottom)',
      };
    case 'top':
      return {
        group: 'top',
        x: 20,
        y: 205,
        size: 320,
        framingDescription:
          'ZOOMED UPPER-BODY CROP (chin and neck at top, full shoulders, torso, waist, hips, and both straight-down arms/hands)',
      };
    case 'bottom':
      return {
        group: 'bottom',
        x: 30,
        y: 295,
        size: 300,
        framingDescription:
          'ZOOMED LOWER-BODY CROP (lower chest/navel at top, waist, hips, thighs, knees, shins, and feet)',
      };
    case 'bag':
      return {
        group: 'bag',
        x: 15,
        y: 210,
        size: 330,
        framingDescription:
          'ZOOMED TORSO-SHOULDERS-AND-HIPS CROP (shoulders, torso, arms, hands, and upper legs)',
      };
    case 'plushie':
      return {
        group: 'plushie',
        x: 15,
        y: 225,
        size: 330,
        framingDescription:
          'ZOOMED TORSO-AND-HANDS CROP (shoulders, torso, hanging straight arms/hands, and hips)',
      };
    case 'hair':
      return {
        group: 'hair',
        x: -50,
        y: 8,
        size: 460,
        framingDescription:
          'ZOOMED CROWN-TO-WAIST HAIR CLOSE-UP (generous room above crown and around shoulders/torso for voluminous buns, wide pigtails, and flowing hair cascades)',
      };
    case 'fullBody':
      return {
        group: 'fullBody',
        x: -20,
        y: 175,
        size: 400,
        framingDescription:
          'ZOOMED COLLARBONE-TO-ANKLES FULL-OUTFIT CROP (neck and shoulders near top, full dress/gown/jumpsuit/coat filling the frame down to ankles with ultra-crisp fabric detail and intact straps)',
      };
    case 'hands':
      return {
        group: 'hands',
        x: 55,
        y: 295,
        size: 250,
        framingDescription:
          'ZOOMED WRISTS-AND-HANDS CLOSE-UP (lower forearms, slender wrists, both 5-finger hands in true 4-sided perspective, and clean breathing room around all fingertips)',
      };
    case 'nails':
      return {
        group: 'nails',
        x: 55,
        y: 295,
        size: 250,
        framingDescription:
          'ZOOMED HANDS-AND-FINGERTIPS MANICURE CLOSE-UP (both 5-finger hands centered cleanly with full detail on every fingertip for sculpted manicure nails)',
      };
    case 'aura':
    default:
      return {
        group: 'full',
        x: -140,
        y: 0,
        size: 640,
        framingDescription: 'FULL HEAD-TO-TOE MANNEQUIN VIEW',
      };
  }
}

function hexToHueSat(hex?: string): { hue: number; sat: number } | null {
  if (!hex || !hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) return null;
  const full =
    hex.length === 4
      ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
      : hex;
  const r = parseInt(full.slice(1, 3), 16) / 255;
  const g = parseInt(full.slice(3, 5), 16) / 255;
  const b = parseInt(full.slice(5, 7), 16) / 255;
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d < 0.08 || max < 0.14) return null;
  let h = 0;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h = Math.round(h * 60);
  if (h < 0) h += 360;
  return { hue: h, sat: d / max };
}

function circularHueDist(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

/**
 * Picks a 100% collision-free Dual-Chroma pair (`bg` + `body`) based on the item's
 * name and palette hexes so neither the background nor the solid mannequin body
 * ever shares a hue with the garment being painted on top of it.
 */
export function pickOptimalDualChroma(params: {
  itemName?: string;
  palette?: { name?: string; primary?: string; secondary?: string; accent?: string };
}): DualChromaPlan {
  const text = `${params.itemName ?? ''} ${params.palette?.name ?? ''}`.toLowerCase();

  const hasGreenWord =
    /\b(green|emerald|sage|mint|matcha|olive|lime|moss|forest|jade|leaf|fern|clover|frog|chartreuse|pistachio|kiwi)\b/.test(
      text
    );
  const hasPinkMagentaWord =
    /\b(pink|magenta|fuchsia|rose|blush|berry|plum|purple|violet|lavender|lilac|orchid|sakura|cherry|coral|hot pink|mauve|wine)\b/.test(
      text
    );
  const hasCyanTealWord =
    /\b(cyan|teal|aqua|turquoise|mint|ice|sky|cerulean|glacier|mermaid|lagoon|robin|pastel blue)\b/.test(
      text
    );

  const sampleHues = [
    hexToHueSat(params.palette?.primary),
    hexToHueSat(params.palette?.secondary),
    hexToHueSat(params.palette?.accent),
  ].filter((x): x is { hue: number; sat: number } => Boolean(x));

  const scoreChannel = (ch: ChromaChannelSpec): number => {
    let minDist = 180;
    for (const s of sampleHues) {
      const dist = circularHueDist(ch.targetHue, s.hue);
      const weighted = dist / (0.65 + 0.35 * s.sat);
      if (weighted < minDist) minDist = weighted;
    }
    if (ch.id === 'green' && hasGreenWord) minDist -= 85;
    if (ch.id === 'magenta' && hasPinkMagentaWord) minDist -= 85;
    if (ch.id === 'cyan' && hasCyanTealWord) minDist -= 85;
    // Prefer green + magenta pair (complementary blend is neutral grey, zero blue/teal fringe!)
    if (ch.id === 'green') minDist += 6;
    if (ch.id === 'magenta') minDist += 3;
    return minDist;
  };

  const ranked = (['green', 'magenta', 'cyan'] as ChromaChannelId[])
    .map((id) => ({ spec: CHROMA_CHANNELS[id], score: scoreChannel(CHROMA_CHANNELS[id]) }))
    .sort((a, b) => b.score - a.score);

  return {
    bg: ranked[0].spec,
    body: ranked[1].spec,
  };
}

/**
 * Exact HighrisePaperDoll body silhouette paths in viewBox="0 0 360 640" coordinates.
 * Outer perimeter is strictly FLAT SOLID FILL (stroke="none") so ZERO wireframe outline ever
 * leaks onto hands, chin, or legs — while optional `landmarkFill` (pure-hue darker shade of the
 * exact same chroma channel, e.g. #B800B8 on #FF00FF) renders unmistakable internal anatomical
 * landmarks (eyes line, chin, collarbones, bust, waist, side-arm contour, back scapula & glute fold)
 * so Gemini knows Front vs Back vs Side and exact anchor lines, while keying out 100% cleanly!
 */
export function buildMannequinAngleSvgPaths(
  angle: PaperDollAngle,
  bodyFill: string,
  landmarkFill?: string
): string {
  // True 4-sided anatomical 5-finger Highrise fashion-doll hand silhouettes
  // matching HighrisePaperDoll.tsx 1:1 across 3/4, Front, Side Profile, and Back!
  const handFrontPalmPath = (hx: number, hy: number, sideSign: -1 | 1) =>
    `<g transform="translate(${hx}, ${hy}) scale(${(sideSign * 1.24).toFixed(2)}, 1.24)">` +
    `<path d="M -4.2 -5 L 4.4 -5 L 4.7 0.5 L -4.5 0.5 Z" fill="${bodyFill}" stroke="none" />` +
    `<path d="M -4.4 -2.2 C -6.3 1.4 -7.5 5.4 -8.1 9.6 C -8.8 13.0 -9.5 16.2 -9.4 18.4 C -9.3 19.7 -7.6 19.8 -7.1 18.5 C -6.6 16.4 -6.0 13.8 -5.5 11.7 C -5.8 15.4 -6.0 19.5 -5.8 22.3 C -5.6 23.7 -3.7 23.8 -3.4 22.4 C -3.0 19.6 -2.8 15.8 -2.5 12.6 C -2.3 16.6 -2.2 21.2 -1.9 24.1 C -1.6 25.6 0.4 25.6 0.7 24.1 C 0.9 21.1 1.0 16.4 1.1 12.4 C 1.8 15.8 2.6 19.7 3.1 22.2 C 3.6 23.6 5.4 23.2 5.5 21.7 C 5.3 18.8 4.9 14.8 4.6 10.4 C 6.4 11.7 8.4 13.3 9.9 13.9 C 11.3 14.3 12.2 12.9 11.4 11.5 C 10.0 9.0 8.5 5.8 7.2 2.4 C 6.4 0.3 5.7 -1.2 4.6 -2.2 Z" fill="${bodyFill}" stroke="none" />` +
    `</g>`;

  const handBackDorsalPath = (hx: number, hy: number, sideSign: -1 | 1) =>
    `<g transform="translate(${hx}, ${hy}) scale(${(sideSign * 1.24).toFixed(2)}, 1.24)">` +
    `<path d="M -4.2 -5 L 4.4 -5 L 4.7 0.5 L -4.5 0.5 Z" fill="${bodyFill}" stroke="none" />` +
    `<path d="M -4.3 -2.2 C -6.0 1.4 -7.1 5.4 -7.7 9.6 C -8.3 13.0 -8.9 16.2 -8.8 18.4 C -8.7 19.6 -7.1 19.7 -6.6 18.4 C -6.1 16.3 -5.6 13.8 -5.1 11.7 C -5.4 15.5 -5.6 19.6 -5.4 22.4 C -5.2 23.8 -3.3 23.8 -3.0 22.4 C -2.7 19.6 -2.5 15.9 -2.2 12.6 C -2.0 16.7 -1.9 21.3 -1.6 24.2 C -1.3 25.6 0.6 25.6 0.9 24.1 C 1.1 21.1 1.2 16.4 1.3 12.5 C 1.9 15.8 2.6 19.6 3.1 22.0 C 3.5 23.4 5.2 23.0 5.3 21.5 C 5.1 18.7 4.8 14.8 4.6 10.6 C 6.1 11.8 7.9 13.1 9.2 13.6 C 10.5 14.0 11.4 12.7 10.7 11.4 C 9.4 8.9 8.1 5.8 6.9 2.4 C 6.2 0.3 5.6 -1.2 4.5 -2.2 Z" fill="${bodyFill}" stroke="none" />` +
    `</g>`;

  const handThreeQuarterNearPath = (hx: number, hy: number) =>
    `<g transform="translate(${hx}, ${hy}) scale(1.24)">` +
    `<path d="M -4.3 -5 L 4.2 -5 L 4.4 0.5 L -4.4 0.5 Z" fill="${bodyFill}" stroke="none" />` +
    `<path d="M -4.4 -2.2 C -6.0 1.6 -7.4 5.8 -8.6 9.8 C -9.6 12.4 -9.0 13.9 -7.6 13.6 C -6.2 13.2 -4.9 11.6 -3.8 10.4 C -4.2 14.6 -4.6 18.8 -4.7 21.6 C -4.6 23.2 -2.9 23.6 -2.4 22.1 C -1.8 19.5 -1.2 15.8 -0.8 12.5 C -0.6 16.6 -0.3 21.2 0.0 24.1 C 0.3 25.6 2.2 25.5 2.4 24.0 C 2.6 21.0 2.6 16.4 2.7 12.6 C 3.2 15.8 3.8 19.6 4.2 22.2 C 4.5 23.5 6.2 23.4 6.3 21.9 C 6.3 19.1 6.0 15.2 5.6 11.8 C 6.2 14.1 6.8 16.8 7.2 18.6 C 7.6 19.8 9.0 19.5 8.9 18.1 C 8.6 15.4 7.8 11.8 6.9 8.4 C 6.2 4.8 5.4 1.2 4.3 -2.2 Z" fill="${bodyFill}" stroke="none" />` +
    `</g>`;

  const handThreeQuarterFarPath = (hx: number, hy: number) =>
    `<g transform="translate(${hx}, ${hy}) scale(1.24)">` +
    `<path d="M -4.0 -5 L 4.0 -5 L 4.2 0.5 L -4.1 0.5 Z" fill="${bodyFill}" stroke="none" />` +
    `<path d="M -4.1 -2.2 C -5.4 1.4 -6.4 5.4 -6.8 9.6 C -7.2 12.8 -7.7 16.0 -7.5 18.1 C -7.3 19.3 -5.8 19.4 -5.3 18.2 C -4.9 16.2 -4.4 13.7 -4.0 11.8 C -4.1 15.4 -4.1 19.4 -3.8 22.1 C -3.6 23.4 -1.9 23.5 -1.6 22.1 C -1.3 19.4 -1.0 15.8 -0.8 12.6 C -0.4 16.5 0.0 21.0 0.4 23.8 C 0.7 25.2 2.5 25.1 2.7 23.7 C 2.8 20.8 2.7 16.2 2.6 12.3 C 3.3 15.5 4.2 19.2 4.8 21.5 C 5.3 22.8 6.9 22.4 6.9 21.0 C 6.6 18.2 5.9 14.4 5.3 10.2 C 7.1 11.3 9.0 12.6 10.4 13.0 C 11.6 13.3 12.3 12.0 11.4 10.7 C 9.9 8.4 8.3 5.4 6.8 2.2 C 6.0 0.2 5.3 -1.2 4.2 -2.2 Z" fill="${bodyFill}" stroke="none" />` +
    `</g>`;

  const handSideProfilePath = (hx: number, hy: number) =>
    `<g transform="translate(${hx}, ${hy}) scale(1.24)">` +
    `<path d="M -4.4 -5 L 4.2 -5 L 4.4 0.6 L -4.4 0.6 Z" fill="${bodyFill}" stroke="none" />` +
    `<path d="M -4.2 -2.2 C -5.8 1.8 -6.6 6.4 -6.4 11.4 C -6.2 14.8 -5.4 18.2 -4.5 20.6 C -4.0 21.8 -2.5 21.7 -2.1 20.5 C -1.8 19.4 -1.6 17.6 -1.4 15.8 C -1.0 18.8 -0.4 21.8 0.3 23.6 C 0.8 24.9 2.5 24.8 2.9 23.4 C 3.3 21.4 3.4 18.2 3.3 15.0 C 3.9 17.8 4.6 20.4 5.3 22.0 C 5.8 23.1 7.3 22.6 7.3 21.2 C 7.1 18.2 6.5 14.0 5.9 9.8 C 7.6 11.0 9.4 12.2 10.7 12.4 C 11.9 12.5 12.4 11.1 11.4 9.8 C 9.7 7.6 7.9 4.6 6.2 1.4 C 5.4 -0.3 4.8 -1.4 4.0 -2.2 Z" fill="${bodyFill}" stroke="none" />` +
    `</g>`;

  const lm = landmarkFill;

  if (angle === 'side') {
    const base = [
      `<path d="M 178 392 C 174 446 178 502 182 554 C 182 566 192 574 214 574 C 222 574 222 564 210 558 C 202 554 200 546 200 536 C 204 494 202 444 196 394 Z" fill="${bodyFill}" stroke="none" />`,
      `<path d="M 162 390 C 154 444 156 498 164 556 C 164 570 164 580 182 580 L 206 580 C 216 580 216 570 202 564 C 192 560 188 552 188 542 C 196 496 196 444 188 392 Z" fill="${bodyFill}" stroke="none" />`,
      `<path d="M 166 262 C 182 260 195 267 199 284 C 201 302 201 320 197 338 C 202 358 204 382 197 396 C 188 408 160 408 150 396 C 144 378 148 358 156 338 C 150 314 152 282 166 262 Z" fill="${bodyFill}" stroke="none" />`,
      `<path d="M 164 234 L 164 268 C 174 274 188 274 194 266 L 194 234 Z" fill="${bodyFill}" stroke="none" />`,
      `<path d="M 166 274 C 160 314 162 356 170 398 C 172 406 184 406 186 396 C 184 356 184 316 184 282 C 184 268 168 266 166 274 Z" fill="${bodyFill}" stroke="none" />`,
      handSideProfilePath(178, 400),
      `<path d="M 110 150 C 110 74 206 60 232 118 C 238 136 238 166 238 180 L 246 192 C 248 196 244 200 238 200 L 238 209 C 243 213 242 218 237 220 C 240 223 238 228 233 230 C 230 238 224 243 212 244 C 170 245 110 218 110 150 Z" fill="${bodyFill}" stroke="none" />`,
      `<path d="M 156 182 C 146 182 144 204 156 212 C 166 214 170 202 168 192 C 166 184 162 182 156 182 Z" fill="${bodyFill}" stroke="none" />`,
    ];
    if (lm) {
      base.push(
        // Side profile internal anatomical landmarks (pure-hue darker chroma — keys out 100%!)
        `<path d="M 165 236 L 193 236 L 193 250 Q 178 258 165 250 Z" fill="${lm}" stroke="none" />`, // neck under-chin shadow
        `<path d="M 166 276 C 161 314 163 356 171 397 M 184 282 C 184 316 184 356 186 395" fill="none" stroke="${lm}" stroke-width="2.2" stroke-linecap="round" />`, // near-arm separation over torso!
        `<path d="M 173 398 L 184 398" fill="none" stroke="${lm}" stroke-width="1.4" stroke-linecap="round" />`, // side wrist crease
        `<path d="M 156 338 Q 176 343 198 338" fill="none" stroke="${lm}" stroke-width="1.8" stroke-linecap="round" />`, // waist guide
        `<path d="M 156 188 C 151 191 151 202 158 206 C 162 204 162 194 156 188 Z" fill="${lm}" stroke="none" />`, // side ear inner fold
        `<path d="M 222 174 L 236 176" fill="none" stroke="${lm}" stroke-width="2.2" stroke-linecap="round" />`, // profile eye-line tick
        `<path d="M 188 394 C 194 446 194 494 188 538" fill="none" stroke="${lm}" stroke-width="2.0" stroke-linecap="round" />`, // near vs far leg seam
        `<path d="M 164 544 Q 176 548 188 542" fill="none" stroke="${lm}" stroke-width="1.8" stroke-linecap="round" />` // ankle crease
      );
    }
    return base.join('');
  }

  if (angle === 'threeQuarter') {
    const base = [
      `<path d="M 214 274 C 226 306 238 352 246 392 C 248 400 238 402 234 394 C 224 358 212 316 204 290 Z" fill="${bodyFill}" stroke="none" />`,
      handThreeQuarterFarPath(244, 396),
      `<path d="M 210 388 C 214 432 212 468 206 498 C 202 518 204 540 204 554 C 202 564 218 572 232 568 C 238 566 236 558 224 552 C 218 548 216 540 216 530 C 222 496 226 446 220 392 Z" fill="${bodyFill}" stroke="none" />`,
      `<path d="M 142 388 C 138 438 142 478 146 508 C 144 528 146 548 146 564 C 144 576 164 584 180 578 C 186 575 184 566 170 560 C 164 556 162 548 164 538 C 172 498 176 446 178 394 Z" fill="${bodyFill}" stroke="none" />`,
      `<path d="M 138 268 C 154 258 206 258 218 268 C 224 288 218 314 210 336 C 218 358 224 378 218 398 C 204 410 156 410 142 398 C 136 378 144 358 152 336 C 142 314 134 288 138 268 Z" fill="${bodyFill}" stroke="none" />`,
      `<path d="M 164 234 L 164 268 C 174 276 190 276 196 268 L 196 234 Z" fill="${bodyFill}" stroke="none" />`,
      `<path d="M 138 272 C 124 308 112 356 102 398 C 100 406 110 408 114 400 C 124 362 136 320 148 290 Z" fill="${bodyFill}" stroke="none" />`,
      handThreeQuarterNearPath(104, 402),
      `<path d="M 116 178 C 102 178 100 202 116 212 C 124 214 128 206 126 196 C 124 186 122 178 116 178 Z" fill="${bodyFill}" stroke="none" />`,
      `<path d="M 110 148 C 110 74 238 68 244 140 C 248 192 224 238 190 244 C 146 244 110 206 110 148 Z" fill="${bodyFill}" stroke="none" />`,
    ];
    if (lm) {
      base.push(
        // 3/4 Front internal anatomical landmarks (pure-hue darker chroma — keys out 100%!)
        `<path d="M 148 176 L 178 176 M 204 176 L 230 176" fill="none" stroke="${lm}" stroke-width="2.2" stroke-linecap="round" />`, // 3/4 eye-line guides
        `<path d="M 116 184 C 109 186 109 200 117 205 C 122 203 122 192 116 184 Z" fill="${lm}" stroke="none" />`, // ear inner fold
        `<path d="M 165 237 L 195 237 L 195 253 Q 180 262 165 253 Z" fill="${lm}" stroke="none" />`, // chin-on-neck crease
        `<path d="M 152 272 Q 170 278 184 274 Q 198 278 210 270" fill="none" stroke="${lm}" stroke-width="2.0" stroke-linecap="round" />`, // collarbones
        `<path d="M 152 336 Q 182 342 210 336" fill="none" stroke="${lm}" stroke-width="1.8" stroke-linecap="round" />`, // natural waist curve
        `<ellipse cx="188" cy="356" rx="2.6" ry="4.0" fill="${lm}" stroke="none" />`, // 3/4 shifted navel
        `<path d="M 146 394 Q 182 406 216 394" fill="none" stroke="${lm}" stroke-width="2.0" stroke-linecap="round" />`, // pelvis/hip line
        `<path d="M 100 399 L 109 401 M 239 394 L 248 393" fill="none" stroke="${lm}" stroke-width="1.4" stroke-linecap="round" />`, // 3/4 wrist lines
        `<path d="M 150 486 Q 160 490 168 486 M 208 480 Q 214 484 220 480" fill="none" stroke="${lm}" stroke-width="1.8" stroke-linecap="round" />`, // knee marks
        `<path d="M 146 544 Q 156 548 164 542 M 204 536 Q 211 540 217 534" fill="none" stroke="${lm}" stroke-width="1.8" stroke-linecap="round" />` // ankle lines
      );
    }
    return base.join('');
  }

  // Front (0°) and Back (180°) symmetrical chibi silhouette
  const isBackAngle = angle === 'back';
  const base = [
    `<path d="M 142 388 C 138 438 140 478 144 508 C 142 528 144 548 144 564 C 140 576 156 582 168 578 C 174 575 172 566 164 560 C 160 554 160 546 162 536 C 168 496 172 446 174 394 Z" fill="${bodyFill}" stroke="none" />`,
    `<path d="M 218 388 C 222 438 220 478 216 508 C 218 528 216 548 216 564 C 220 576 204 582 192 578 C 186 575 188 566 196 560 C 200 554 200 546 198 536 C 192 496 188 446 186 394 Z" fill="${bodyFill}" stroke="none" />`,
    `<path d="M 138 272 C 122 308 110 356 100 398 C 98 406 108 408 112 400 C 122 362 134 320 148 290 Z" fill="${bodyFill}" stroke="none" />`,
    isBackAngle ? handBackDorsalPath(102, 402, -1) : handFrontPalmPath(102, 402, -1),
    `<path d="M 222 272 C 238 308 250 356 260 398 C 262 406 252 408 248 400 C 238 362 226 320 212 290 Z" fill="${bodyFill}" stroke="none" />`,
    isBackAngle ? handBackDorsalPath(258, 402, 1) : handFrontPalmPath(258, 402, 1),
    `<path d="M 140 268 C 156 258 204 258 220 268 C 226 288 220 314 210 336 C 218 358 224 378 218 398 C 204 410 156 410 142 398 C 136 378 142 358 150 336 C 140 314 134 288 140 268 Z" fill="${bodyFill}" stroke="none" />`,
    `<path d="M 164 234 L 164 268 C 174 276 186 276 196 268 L 196 234 Z" fill="${bodyFill}" stroke="none" />`,
    `<path d="M 114 178 C 100 178 100 202 114 212 C 122 214 124 204 122 194 Z" fill="${bodyFill}" stroke="none" />`,
    `<path d="M 246 178 C 260 178 260 202 246 212 C 238 214 236 204 238 194 Z" fill="${bodyFill}" stroke="none" />`,
    `<path d="M 112 148 C 112 68 248 68 248 148 C 248 206 220 242 180 244 C 140 242 112 206 112 148 Z" fill="${bodyFill}" stroke="none" />`,
  ];

  if (lm) {
    if (isBackAngle) {
      // UNMISTAKABLE BACK-OF-BODY landmarks (scapula, spine, glute fold, back knees, dorsal wrists) so Gemini NEVER paints front details on Back!
      base.push(
        `<path d="M 165 236 L 195 236 L 195 250 Q 180 256 165 250 Z" fill="${lm}" stroke="none" />`, // nape of neck
        `<path d="M 156 286 Q 168 298 174 294 M 204 286 Q 192 298 186 294" fill="none" stroke="${lm}" stroke-width="2.2" stroke-linecap="round" />`, // shoulder blades (scapula)
        `<path d="M 180 296 L 180 356" fill="none" stroke="${lm}" stroke-width="2.0" stroke-linecap="round" />`, // vertical spine line
        `<path d="M 150 336 Q 180 340 210 336" fill="none" stroke="${lm}" stroke-width="1.6" stroke-linecap="round" />`, // back waist line
        `<path d="M 144 394 Q 162 407 180 398 Q 198 407 216 394" fill="none" stroke="${lm}" stroke-width="2.4" stroke-linecap="round" />`, // glute fold (unmistakable back view!)
        `<path d="M 98 399 L 107 401 M 253 401 L 262 399" fill="none" stroke="${lm}" stroke-width="1.4" stroke-linecap="round" />`, // dorsal wrist lines
        `<path d="M 148 482 L 164 482 M 196 482 L 212 482" fill="none" stroke="${lm}" stroke-width="2.0" stroke-linecap="round" />`, // back of knees
        `<path d="M 144 544 L 162 544 M 198 544 L 216 544" fill="none" stroke="${lm}" stroke-width="1.8" stroke-linecap="round" />` // heels/ankles
      );
    } else {
      // STRAIGHT FRONT internal anatomical landmarks (symmetrical eyes, collarbones, bust, navel, front wrists, knees)
      base.push(
        `<path d="M 136 176 L 166 176 M 194 176 L 224 176" fill="none" stroke="${lm}" stroke-width="2.2" stroke-linecap="round" />`, // front eye-line guides
        `<path d="M 165 237 L 195 237 L 195 253 Q 180 262 165 253 Z" fill="${lm}" stroke="none" />`, // chin-on-neck crease
        `<path d="M 150 272 Q 168 278 180 274 Q 192 278 210 272" fill="none" stroke="${lm}" stroke-width="2.0" stroke-linecap="round" />`, // collarbones
        `<path d="M 150 336 Q 180 342 210 336" fill="none" stroke="${lm}" stroke-width="1.8" stroke-linecap="round" />`, // waist curve
        `<ellipse cx="180" cy="356" rx="2.6" ry="4.0" fill="${lm}" stroke="none" />`, // center navel
        `<path d="M 146 394 Q 180 407 214 394" fill="none" stroke="${lm}" stroke-width="2.0" stroke-linecap="round" />`, // pelvis line
        `<path d="M 98 399 L 107 401 M 253 401 L 262 399" fill="none" stroke="${lm}" stroke-width="1.4" stroke-linecap="round" />`, // front wrist lines
        `<path d="M 99 410 Q 103 409 107 411 M 253 411 Q 257 409 261 410" fill="none" stroke="${lm}" stroke-width="1.2" stroke-linecap="round" />`, // palm creases (front!)
        `<path d="M 148 486 Q 156 490 164 486 M 196 486 Q 204 490 212 486" fill="none" stroke="${lm}" stroke-width="1.8" stroke-linecap="round" />`, // knees
        `<path d="M 144 544 Q 154 548 162 544 M 198 544 Q 206 548 216 544" fill="none" stroke="${lm}" stroke-width="1.8" stroke-linecap="round" />` // ankles
      );
    }
  }

  return base.join('');
}

/**
 * Builds the exact 1024x1024 2x2 Slot-Zoomed Anatomical-Landmark Dual-Chroma mannequin SVG template.
 * Each 512x512 quadrant maps the slot's square `SlotViewport` (vp.x, vp.y, vp.size) -> (0..512, 0..512)
 * with an exact clipPath so adjacent quadrants NEVER bleed across quadrant borders.
 * Quadrant order matches Highrise 1:1:
 *   Top-Left (0,0)       = threeQuarter
 *   Top-Right (512,0)    = front
 *   Bottom-Left (0,512)  = side
 *   Bottom-Right(512,512)= back
 */
export function build2x2MannequinTemplateSvg(
  plan: DualChromaPlan,
  category?: ItemCategory | string
): string {
  const vp = getSlotViewport(category);
  const qScale = 512 / vp.size;

  const quad = (idx: number, ox: number, oy: number, angle: PaperDollAngle) =>
    `<g clip-path="url(#qclip_${idx})">` +
    `<g transform="translate(${ox - vp.x * qScale}, ${oy - vp.y * qScale}) scale(${qScale})">` +
    buildMannequinAngleSvgPaths(angle, plan.body.hex, plan.body.darkHex) +
    `</g></g>`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">` +
    `<defs>` +
    `<clipPath id="qclip_0"><rect x="0" y="0" width="512" height="512" /></clipPath>` +
    `<clipPath id="qclip_1"><rect x="512" y="0" width="512" height="512" /></clipPath>` +
    `<clipPath id="qclip_2"><rect x="0" y="512" width="512" height="512" /></clipPath>` +
    `<clipPath id="qclip_3"><rect x="512" y="512" width="512" height="512" /></clipPath>` +
    `</defs>` +
    `<rect x="0" y="0" width="1024" height="1024" fill="${plan.bg.hex}" />` +
    quad(0, 0, 0, 'threeQuarter') +
    quad(1, 512, 0, 'front') +
    quad(2, 0, 512, 'side') +
    quad(3, 512, 512, 'back') +
    `</svg>`
  );
}

const templatePngCache = new Map<string, Promise<string>>();

export function renderPaperDollTemplateBase64(
  plan: DualChromaPlan,
  category?: ItemCategory | string
): Promise<string> {
  const vp = getSlotViewport(category);
  const key = `${plan.bg.id}__${plan.body.id}__${vp.group}__v18_hands4v`;
  const cached = templatePngCache.get(key);
  if (cached) return cached;

  const job = new Promise<string>((resolve, reject) => {
    const svg = build2x2MannequinTemplateSvg(plan, category);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 1024;
        const ctx = c.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Canvas 2D context unavailable'));
          return;
        }
        ctx.fillStyle = plan.bg.hex;
        ctx.fillRect(0, 0, 1024, 1024);
        ctx.drawImage(img, 0, 0, 1024, 1024);
        URL.revokeObjectURL(url);
        const dataUrl = c.toDataURL('image/png');
        resolve(dataUrl.replace(/^data:image\/png;base64,/, ''));
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to rasterize paperdoll mannequin template'));
    };
    img.src = url;
  });

  templatePngCache.set(key, job);
  return job;
}

const TEMPLATE_MASK_SIZE = 128;
const angleMaskCache = new Map<string, Promise<Uint8Array>>();

function getTemplateAngleMask(
  angle: PaperDollAngle,
  category?: ItemCategory | string
): Promise<Uint8Array> {
  const vp = getSlotViewport(category);
  const cacheKey = `${angle}__${vp.group}`;
  const existing = angleMaskCache.get(cacheKey);
  if (existing) return existing;

  const job = new Promise<Uint8Array>((resolve) => {
    const qScale = 512 / vp.size;
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${TEMPLATE_MASK_SIZE}" height="${TEMPLATE_MASK_SIZE}" viewBox="0 0 512 512">` +
      `<g transform="translate(${-vp.x * qScale}, ${-vp.y * qScale}) scale(${qScale})">` +
      buildMannequinAngleSvgPaths(angle, '#FFFFFF') +
      `</g></svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = TEMPLATE_MASK_SIZE;
      c.height = TEMPLATE_MASK_SIZE;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      const mask = new Uint8Array(TEMPLATE_MASK_SIZE * TEMPLATE_MASK_SIZE);
      if (ctx) {
        ctx.drawImage(img, 0, 0, TEMPLATE_MASK_SIZE, TEMPLATE_MASK_SIZE);
        const d = ctx.getImageData(0, 0, TEMPLATE_MASK_SIZE, TEMPLATE_MASK_SIZE).data;
        for (let i = 0; i < mask.length; i++) {
          mask[i] = d[i * 4 + 3] > 90 ? 1 : 0;
        }
      }
      URL.revokeObjectURL(url);
      resolve(mask);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(new Uint8Array(TEMPLATE_MASK_SIZE * TEMPLATE_MASK_SIZE));
    };
    img.src = url;
  });

  angleMaskCache.set(cacheKey, job);
  return job;
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rf = r / 255;
  const gf = g / 255;
  const bf = b / 255;
  const max = Math.max(rf, gf, bf);
  const min = Math.min(rf, gf, bf);
  const d = max - min;
  const s = max === 0 ? 0 : d / max;
  let h = 0;
  if (d > 0) {
    if (max === rf) h = ((gf - bf) / d) % 6;
    else if (max === gf) h = (bf - rf) / d + 2;
    else h = (rf - gf) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s, v: max };
}

/**
 * Computes raw channel dominance (0..255) for a chroma channel (`green`, `magenta`, or `cyan`).
 */
export function getChromaDominance(
  r: number,
  g: number,
  b: number,
  channel: ChromaChannelId
): number {
  if (channel === 'green') return g - Math.max(r, b);
  if (channel === 'magenta') return Math.min(r, b) - g;
  return Math.min(g, b) - r;
}

/**
 * Classifies whether an RGB pixel matches a given neon chroma channel (including darker pure-hue
 * anatomical landmark shades like #B800B8 on #FF00FF, while staying immune to pastel fabrics!).
 */
export function isChromaChannelPixel(
  r: number,
  g: number,
  b: number,
  channel: ChromaChannelId,
  strictness: 'normal' | 'strict' | 'seed' = 'normal'
): boolean {
  const { h, s, v } = rgbToHsv(r, g, b);
  const minSat = strictness === 'seed' ? 0.62 : strictness === 'strict' ? 0.48 : 0.36;
  const minVal = strictness === 'seed' ? 0.42 : strictness === 'strict' ? 0.32 : 0.22;
  if (s < minSat || v < minVal) return false;

  const dom = getChromaDominance(r, g, b, channel);
  if (channel === 'green') {
    const minDom = strictness === 'seed' ? 68 : strictness === 'strict' ? 44 : 26;
    return h >= 88 && h <= 152 && dom > minDom;
  }
  if (channel === 'magenta') {
    const minDom = strictness === 'seed' ? 60 : strictness === 'strict' ? 40 : 24;
    return h >= 274 && h <= 326 && dom > minDom;
  }
  // cyan
  const minDom = strictness === 'seed' ? 60 : strictness === 'strict' ? 40 : 24;
  return h >= 156 && h <= 208 && dom > minDom;
}

/**
 * Euclidean distance & projection `t` from RGB color `(r,g,b)` to the 3D line segment `a -> c`.
 */
function projectToRgbSegment(
  r: number,
  g: number,
  b: number,
  a: [number, number, number],
  c: [number, number, number]
): { dist: number; t: number } {
  const abx = c[0] - a[0];
  const aby = c[1] - a[1];
  const abz = c[2] - a[2];
  const lenSq = abx * abx + aby * aby + abz * abz;
  if (lenSq < 1) return { dist: 999, t: 0 };
  const t = Math.max(
    0,
    Math.min(1, ((r - a[0]) * abx + (g - a[1]) * aby + (b - a[2]) * abz) / lenSq)
  );
  const px = a[0] + t * abx;
  const py = a[1] + t * aby;
  const pz = a[2] + t * abz;
  return { dist: Math.hypot(r - px, g - py, b - pz), t };
}

/**
 * Unbiased F1 Mannequin Alignment (128x128 nearest-neighbor against exact SlotViewport mask):
 * - `bodyPrecision`: fraction of visible uncovered `bodyChroma` pixels landing inside 2px-dilated templateMask.
 * - `templateRecall`: fraction of naked `templateMask` pixels covered by observed foreground (body + garment).
 * - Locks straight to `{ scale: 1, dx: 0, dy: 0 }` whenever identity already fits (`>= 0.85` precision & recall),
 *   and searches full `[0.72 .. 1.32]` scale when Gemini genuinely zoomed or shifted the mannequin.
 */
async function estimateMannequinAlignment(
  quadCanvas: HTMLCanvasElement,
  angle: PaperDollAngle,
  plan: DualChromaPlan,
  category?: ItemCategory | string
): Promise<{ scale: number; dx: number; dy: number; matchF1: number }> {
  const templateMask = await getTemplateAngleMask(angle, category);
  const S = TEMPLATE_MASK_SIZE;

  const small = document.createElement('canvas');
  small.width = S;
  small.height = S;
  const sctx = small.getContext('2d', { willReadFrequently: true });
  if (!sctx) return { scale: 1, dx: 0, dy: 0, matchF1: 0 };
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(quadCanvas, 0, 0, S, S);
  const sd = sctx.getImageData(0, 0, S, S).data;

  const dilated = new Uint8Array(S * S);
  const tplPtsX: number[] = [];
  const tplPtsY: number[] = [];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      if (templateMask[y * S + x]) {
        tplPtsX.push(x);
        tplPtsY.push(y);
        for (let oy = -2; oy <= 2; oy++) {
          const ny = y + oy;
          if (ny < 0 || ny >= S) continue;
          for (let ox = -2; ox <= 2; ox++) {
            const nx = x + ox;
            if (nx < 0 || nx >= S) continue;
            dilated[ny * S + nx] = 1;
          }
        }
      }
    }
  }

  const fgMask = new Uint8Array(S * S);
  const bodyPtsX: number[] = [];
  const bodyPtsY: number[] = [];

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const p = y * S + x;
      const i4 = p * 4;
      const r = sd[i4];
      const g = sd[i4 + 1];
      const b = sd[i4 + 2];
      if (isChromaChannelPixel(r, g, b, plan.bg.id, 'normal')) continue;
      fgMask[p] = 1;
      if (isChromaChannelPixel(r, g, b, plan.body.id, 'strict')) {
        bodyPtsX.push(x);
        bodyPtsY.push(y);
      }
    }
  }

  if (bodyPtsX.length < 100 || tplPtsX.length < 140) {
    return { scale: 1, dx: 0, dy: 0, matchF1: 0 };
  }

  const bodyStep = Math.max(1, Math.floor(bodyPtsX.length / 420));
  const tplStep = Math.max(1, Math.floor(tplPtsX.length / 520));
  const half = S / 2;

  const evalF1 = (
    scale: number,
    dx: number,
    dy: number
  ): { f1: number; prec: number; rec: number } => {
    let bodyHits = 0;
    let bodyTotal = 0;
    for (let i = 0; i < bodyPtsX.length; i += bodyStep) {
      bodyTotal++;
      const tx = Math.round((bodyPtsX[i] - half) * scale + half + dx);
      const ty = Math.round((bodyPtsY[i] - half) * scale + half + dy);
      if (tx >= 0 && tx < S && ty >= 0 && ty < S && dilated[ty * S + tx]) {
        bodyHits++;
      }
    }
    const prec = bodyTotal > 0 ? bodyHits / bodyTotal : 0;

    const invScale = 1 / scale;
    let tplHits = 0;
    let tplTotal = 0;
    for (let i = 0; i < tplPtsX.length; i += tplStep) {
      tplTotal++;
      const ox = Math.round((tplPtsX[i] - half - dx) * invScale + half);
      const oy = Math.round((tplPtsY[i] - half - dy) * invScale + half);
      if (ox >= 0 && ox < S && oy >= 0 && oy < S && fgMask[oy * S + ox]) {
        tplHits++;
      }
    }
    const rec = tplTotal > 0 ? tplHits / tplTotal : 0;
    const denom = prec + rec;
    const f1 = denom > 0 ? (2 * prec * rec) / denom : 0;
    return { f1, prec, rec };
  };

  const idRes = evalF1(1, 0, 0);
  if (idRes.prec >= 0.85 && idRes.rec >= 0.88) {
    return { scale: 1, dx: 0, dy: 0, matchF1: idRes.f1 };
  }

  const scoreOf = (scale: number, dx: number, dy: number): number => {
    const { f1 } = evalF1(scale, dx, dy);
    const prior = Math.abs(scale - 1) * 0.08 + (Math.abs(dx) + Math.abs(dy)) * 0.0025;
    return f1 - prior;
  };

  let bestScale = 1;
  let bestDx = 0;
  let bestDy = 0;
  let bestScore = scoreOf(1, 0, 0);

  for (let scale = 0.72; scale <= 1.321; scale += 0.06) {
    for (let dy = -16; dy <= 16; dy += 4) {
      for (let dx = -16; dx <= 16; dx += 4) {
        const sc = scoreOf(scale, dx, dy);
        if (sc > bestScore) {
          bestScore = sc;
          bestScale = scale;
          bestDx = dx;
          bestDy = dy;
        }
      }
    }
  }

  const cScale = bestScale;
  const cDx = bestDx;
  const cDy = bestDy;
  for (
    let scale = Math.max(0.7, cScale - 0.05);
    scale <= Math.min(1.35, cScale + 0.051);
    scale += 0.015
  ) {
    for (let dy = cDy - 4; dy <= cDy + 4; dy += 1) {
      for (let dx = cDx - 4; dx <= cDx + 4; dx += 1) {
        const sc = scoreOf(scale, dx, dy);
        if (sc > bestScore) {
          bestScore = sc;
          bestScale = scale;
          bestDx = dx;
          bestDy = dy;
        }
      }
    }
  }

  if (bestScore < scoreOf(1, 0, 0) + 0.03) {
    return { scale: 1, dx: 0, dy: 0, matchF1: idRes.f1 };
  }

  return {
    scale: bestScale,
    dx: (bestDx / S) * quadCanvas.width,
    dy: (bestDy / S) * quadCanvas.height,
    matchF1: evalF1(bestScale, bestDx, bestDy).f1,
  };
}

/**
 * Generous anatomical bounding box (in 360x640 SVG coordinates) per slot to gently strip
 * any stray un-keyed mannequin specks far away from where the garment actually lives.
 */
function getGenerousSlotKeepBounds(category?: ItemCategory | string): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} | null {
  switch (category) {
    case 'jewelry':
      return { minX: 96, maxX: 264, minY: 185, maxY: 350 };
    case 'eyewear':
      return { minX: 90, maxX: 270, minY: 118, maxY: 235 };
    case 'hat':
      return { minX: 30, maxX: 330, minY: 0, maxY: 215 };
    case 'shoes':
      return { minX: 92, maxX: 268, minY: 430, maxY: 618 };
    case 'bottom':
      return { minX: 60, maxX: 300, minY: 300, maxY: 600 };
    case 'top':
      return { minX: 36, maxX: 324, minY: 222, maxY: 495 };
    case 'fullBody':
      return { minX: 35, maxX: 325, minY: 220, maxY: 618 };
    case 'bag':
      return { minX: 16, maxX: 344, minY: 215, maxY: 515 };
    case 'plushie':
      return { minX: 8, maxX: 352, minY: 225, maxY: 530 };
    case 'hands':
    case 'nails':
      return { minX: 64, maxX: 296, minY: 368, maxY: 468 };
    default:
      return null;
  }
}

/**
 * Shared local-foreground soft alpha-matting & color decontamination engine.
 * Solves smooth sub-pixel alpha + clean foreground RGB across a 2px 8-connected rim so
 * zero green/magenta halo, zero muddy grey clamping, and zero stair-step edges remain!
 */
export function applySoftChromaMatting(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  keyKind: Uint8Array,
  bgSpec: ChromaChannelSpec,
  bodySpec?: ChromaChannelSpec
): void {
  const total = w * h;
  const ring = new Uint8Array(total);
  const nearestKind = new Uint8Array(total);

  for (let p = 0; p < total; p++) {
    if (keyKind[p] !== 0) {
      ring[p] = 0;
      nearestKind[p] = keyKind[p];
    } else {
      ring[p] = 3;
    }
  }

  // Ring 1: any opaque pixel with an 8-connected keyed neighbor
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (ring[p] === 0) continue;
      let bgCount = 0;
      let bodyCount = 0;
      for (let oy = -1; oy <= 1; oy++) {
        const ny = y + oy;
        if (ny < 0 || ny >= h) continue;
        for (let ox = -1; ox <= 1; ox++) {
          if (ox === 0 && oy === 0) continue;
          const nx = x + ox;
          if (nx < 0 || nx >= w) continue;
          const nk = keyKind[ny * w + nx];
          if (nk === 1) bgCount++;
          else if (nk === 2) bodyCount++;
        }
      }
      if (bgCount > 0 || bodyCount > 0) {
        ring[p] = 1;
        nearestKind[p] = bodySpec && bodyCount > bgCount ? 2 : 1;
      }
    }
  }

  // Ring 2: any opaque pixel with an 8-connected Ring-1 neighbor
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (ring[p] !== 3) continue;
      let foundKind = 0;
      for (let oy = -1; oy <= 1 && !foundKind; oy++) {
        const ny = y + oy;
        if (ny < 0 || ny >= h) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = x + ox;
          if (nx < 0 || nx >= w) continue;
          const np = ny * w + nx;
          if (ring[np] === 1) {
            foundKind = nearestKind[np];
            break;
          }
        }
      }
      if (foundKind) {
        ring[p] = 2;
        nearestKind[p] = foundKind;
      }
    }
  }

  const origRgb = new Uint8ClampedArray(total * 3);
  for (let p = 0; p < total; p++) {
    origRgb[p * 3] = data[p * 4];
    origRgb[p * 3 + 1] = data[p * 4 + 1];
    origRgb[p * 3 + 2] = data[p * 4 + 2];
  }

  for (let p = 0; p < total; p++) {
    if (ring[p] === 0) {
      data[p * 4 + 3] = 0;
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const rLevel = ring[p];
      if (rLevel !== 1 && rLevel !== 2) continue;

      const i4 = p * 4;
      const r = origRgb[p * 3];
      const g = origRgb[p * 3 + 1];
      const b = origRgb[p * 3 + 2];

      const chSpec = nearestKind[p] === 2 && bodySpec ? bodySpec : bgSpec;
      const keyRgb = chSpec.rgb;
      const dom = getChromaDominance(r, g, b, chSpec.id);

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumW = 0;

      for (let oy = -2; oy <= 2; oy++) {
        const ny = y + oy;
        if (ny < 0 || ny >= h) continue;
        for (let ox = -2; ox <= 2; ox++) {
          const nx = x + ox;
          if (nx < 0 || nx >= w) continue;
          const np = ny * w + nx;
          const nr = ring[np];
          if (nr < 2) continue;
          const nr3 = np * 3;
          const pr = origRgb[nr3];
          const pg = origRgb[nr3 + 1];
          const pb = origRgb[nr3 + 2];
          const pDom = getChromaDominance(pr, pg, pb, chSpec.id);
          const distW = 1 / (1 + Math.hypot(ox, oy));
          const cleanW = nr === 3 ? 3.5 : 0.7;
          const spillPenalty = pDom > 16 ? 0.25 : 1.0;
          const weight = distW * cleanW * spillPenalty;
          sumR += pr * weight;
          sumG += pg * weight;
          sumB += pb * weight;
          sumW += weight;
        }
      }

      if (sumW > 0.1) {
        const fr = sumR / sumW;
        const fg = sumG / sumW;
        const fb = sumB / sumW;
        const fDom = getChromaDominance(fr, fg, fb, chSpec.id);
        const fToKDist = Math.hypot(keyRgb[0] - fr, keyRgb[1] - fg, keyRgb[2] - fb);

        if (fToKDist > 45) {
          const proj = projectToRgbSegment(r, g, b, [fr, fg, fb], keyRgb);
          const maxPerp = rLevel === 1 ? 64 : 46;
          if (proj.t > 0.04 && proj.dist < maxPerp && dom > fDom + 4) {
            const tClean = Math.max(0, Math.min(1, (proj.t - 0.04) / 0.86));
            if (rLevel === 1) {
              const alphaFactor = Math.max(0, Math.min(1, 1 - tClean));
              data[i4 + 3] = Math.round(data[i4 + 3] * alphaFactor);
            } else if (tClean > 0.28) {
              const alphaFactor = Math.max(0.45, Math.min(1, 1 - (tClean - 0.28) * 0.75));
              data[i4 + 3] = Math.round(data[i4 + 3] * alphaFactor);
            }

            const decontamMix = Math.min(1, tClean * 1.45 + (rLevel === 1 ? 0.35 : 0.15));
            data[i4] = Math.round(r + (fr - r) * decontamMix);
            data[i4 + 1] = Math.round(g + (fg - g) * decontamMix);
            data[i4 + 2] = Math.round(b + (fb - b) * decontamMix);
            continue;
          }
        }
      }

      if (dom > 8) {
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (chSpec.id === 'green') {
          const neutralG = Math.max(r, b);
          const liftedG = Math.min(255, Math.round(neutralG + (luma - neutralG) * 0.35));
          data[i4 + 1] = Math.min(g, Math.max(neutralG, liftedG));
        } else if (chSpec.id === 'magenta') {
          const clampRB = Math.min(255, Math.round(g + 8 + Math.max(0, luma - g) * 0.35));
          data[i4] = Math.min(r, clampRB);
          data[i4 + 2] = Math.min(b, clampRB);
        } else {
          const clampGB = Math.min(255, Math.round(r + 8 + Math.max(0, luma - r) * 0.35));
          data[i4 + 1] = Math.min(g, clampGB);
          data[i4 + 2] = Math.min(b, clampGB);
        }
        if (rLevel === 1 && dom > 20) {
          const factor = Math.max(0.08, Math.min(1, 1 - (dom - 20) / 58));
          data[i4 + 3] = Math.round(data[i4 + 3] * factor);
        }
      }
    }
  }
}

/**
 * Strips BOTH `bgChroma` AND `bodyChroma` (including pure-hue darker anatomical landmarks)
 * on the NATIVE PRE-SCALE zoomed quadrant canvas with soft alpha-matting & color decontamination.
 */
function keyOutNativeDualChromaCanvas(
  canvas: HTMLCanvasElement,
  plan: DualChromaPlan,
  templateMask: Uint8Array,
  align: { scale: number; dx: number; dy: number },
  category?: ItemCategory | string
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;
  const keyKind = new Uint8Array(total); // 0 = foreground, 1 = bgChroma, 2 = bodyChroma
  const visitedBg = new Uint8Array(total);
  const visitedBody = new Uint8Array(total);
  const queue = new Int32Array(total);

  const S = TEMPLATE_MASK_SIZE;
  const bodyRegion = new Uint8Array(S * S);
  const dilateR = 6;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      if (!templateMask[y * S + x]) continue;
      for (let oy = -dilateR; oy <= dilateR; oy++) {
        const ny = y + oy;
        if (ny < 0 || ny >= S) continue;
        for (let ox = -dilateR; ox <= dilateR; ox++) {
          const nx = x + ox;
          if (nx < 0 || nx >= S) continue;
          bodyRegion[ny * S + nx] = 1;
        }
      }
    }
  }
  const halfW = w / 2;
  const halfH = h / 2;
  const isNearMannequin = (x: number, y: number): boolean => {
    const tx = (x - halfW) * align.scale + halfW + align.dx;
    const ty = (y - halfH) * align.scale + halfH + align.dy;
    const mx = Math.max(0, Math.min(S - 1, Math.floor((tx / w) * S)));
    const my = Math.max(0, Math.min(S - 1, Math.floor((ty / h) * S)));
    return bodyRegion[my * S + mx] === 1;
  };

  // Pass 1A: Flood-fill `bgChroma` from quadrant perimeter + interior ultra-pure neon pockets
  let head = 0;
  let tail = 0;

  const seedBg = (p: number) => {
    if (visitedBg[p]) return;
    const i4 = p * 4;
    if (
      data[i4 + 3] < 20 ||
      isChromaChannelPixel(data[i4], data[i4 + 1], data[i4 + 2], plan.bg.id, 'normal')
    ) {
      visitedBg[p] = 1;
      keyKind[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    seedBg(x);
    seedBg((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    seedBg(y * w);
    seedBg(y * w + (w - 1));
  }
  for (let p = 0; p < total; p++) {
    if (visitedBg[p]) continue;
    const i4 = p * 4;
    if (isChromaChannelPixel(data[i4], data[i4 + 1], data[i4 + 2], plan.bg.id, 'seed')) {
      visitedBg[p] = 1;
      keyKind[p] = 1;
      queue[tail++] = p;
    }
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0 && !visitedBg[p - 1]) {
      visitedBg[p - 1] = 1;
      const i4 = (p - 1) * 4;
      if (isChromaChannelPixel(data[i4], data[i4 + 1], data[i4 + 2], plan.bg.id, 'normal')) {
        keyKind[p - 1] = 1;
        queue[tail++] = p - 1;
      }
    }
    if (x < w - 1 && !visitedBg[p + 1]) {
      visitedBg[p + 1] = 1;
      const i4 = (p + 1) * 4;
      if (isChromaChannelPixel(data[i4], data[i4 + 1], data[i4 + 2], plan.bg.id, 'normal')) {
        keyKind[p + 1] = 1;
        queue[tail++] = p + 1;
      }
    }
    if (y > 0 && !visitedBg[p - w]) {
      visitedBg[p - w] = 1;
      const i4 = (p - w) * 4;
      if (isChromaChannelPixel(data[i4], data[i4 + 1], data[i4 + 2], plan.bg.id, 'normal')) {
        keyKind[p - w] = 1;
        queue[tail++] = p - w;
      }
    }
    if (y < h - 1 && !visitedBg[p + w]) {
      visitedBg[p + w] = 1;
      const i4 = (p + w) * 4;
      if (isChromaChannelPixel(data[i4], data[i4 + 1], data[i4 + 2], plan.bg.id, 'normal')) {
        keyKind[p + w] = 1;
        queue[tail++] = p + w;
      }
    }
  }

  // Pass 1B: Flood-fill `bodyChroma` strictly from pure neon mannequin seeds near the template
  head = 0;
  tail = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (keyKind[p] !== 0) continue;
      const i4 = p * 4;
      const near = isNearMannequin(x, y);
      const isSeed = near
        ? isChromaChannelPixel(data[i4], data[i4 + 1], data[i4 + 2], plan.body.id, 'strict')
        : isChromaChannelPixel(data[i4], data[i4 + 1], data[i4 + 2], plan.body.id, 'seed');
      if (isSeed) {
        visitedBody[p] = 1;
        keyKind[p] = 2;
        queue[tail++] = p;
      }
    }
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    const tryBody = (np: number) => {
      if (visitedBody[np] || keyKind[np] !== 0) return;
      visitedBody[np] = 1;
      const i4 = np * 4;
      if (isChromaChannelPixel(data[i4], data[i4 + 1], data[i4 + 2], plan.body.id, 'normal')) {
        keyKind[np] = 2;
        queue[tail++] = np;
      }
    };
    if (x > 0) tryBody(p - 1);
    if (x < w - 1) tryBody(p + 1);
    if (y > 0) tryBody(p - w);
    if (y < h - 1) tryBody(p + w);
  }

  // Pass 2: Surgical 1–2px bg<->body anti-aliased seam cleanup ONLY
  const seamClear = new Uint8Array(total);
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const p = y * w + x;
      if (keyKind[p] !== 0) continue;

      let hasBg = false;
      let hasBody = false;
      for (let oy = -2; oy <= 2; oy++) {
        for (let ox = -2; ox <= 2; ox++) {
          const k = keyKind[(y + oy) * w + (x + ox)];
          if (k === 1) hasBg = true;
          else if (k === 2) hasBody = true;
        }
      }
      if (!hasBg || !hasBody) continue;

      let solid5x5 = 0;
      for (let oy = -2; oy <= 2; oy++) {
        for (let ox = -2; ox <= 2; ox++) {
          if (keyKind[(y + oy) * w + (x + ox)] === 0) solid5x5++;
        }
      }
      if (solid5x5 > 11) continue;

      const i4 = p * 4;
      const r = data[i4];
      const g = data[i4 + 1];
      const b = data[i4 + 2];
      const proj = projectToRgbSegment(r, g, b, plan.bg.rgb, plan.body.rgb);
      const { s } = rgbToHsv(r, g, b);

      const isComplementaryPair =
        (plan.bg.id === 'green' && plan.body.id === 'magenta') ||
        (plan.bg.id === 'magenta' && plan.body.id === 'green');
      const isTrueSeamBlend = isComplementaryPair
        ? proj.dist < 44 && (solid5x5 <= 7 || s > 0.14)
        : proj.dist < 52 && s > 0.22;

      if (isTrueSeamBlend) {
        seamClear[p] = 1;
      }
    }
  }
  for (let p = 0; p < total; p++) {
    if (seamClear[p]) keyKind[p] = 2;
  }

  // Pass 3: Connected-component cleanup — remove tiny noise specks & thin 1-2px hollow ghost wireframes ONLY
  const visitedComp = new Uint8Array(total);
  const compPixels: number[] = [];

  for (let start = 0; start < total; start++) {
    if (keyKind[start] !== 0 || visitedComp[start]) continue;
    head = 0;
    tail = 0;
    compPixels.length = 0;
    visitedComp[start] = 1;
    queue[tail++] = start;

    let boundaryTouchCount = 0;
    let blendColorCount = 0;

    while (head < tail) {
      const p = queue[head++];
      compPixels.push(p);
      const x = p % w;
      const y = (p - x) / w;

      const n1 = x > 0 ? keyKind[p - 1] : 1;
      const n2 = x < w - 1 ? keyKind[p + 1] : 1;
      const n3 = y > 0 ? keyKind[p - w] : 1;
      const n4 = y < h - 1 ? keyKind[p + w] : 1;
      if (n1 || n2 || n3 || n4) boundaryTouchCount++;

      const i4 = p * 4;
      const proj = projectToRgbSegment(
        data[i4],
        data[i4 + 1],
        data[i4 + 2],
        plan.bg.rgb,
        plan.body.rgb
      );
      if (proj.dist < 48) {
        blendColorCount++;
      }

      if (x > 0 && keyKind[p - 1] === 0 && !visitedComp[p - 1]) {
        visitedComp[p - 1] = 1;
        queue[tail++] = p - 1;
      }
      if (x < w - 1 && keyKind[p + 1] === 0 && !visitedComp[p + 1]) {
        visitedComp[p + 1] = 1;
        queue[tail++] = p + 1;
      }
      if (y > 0 && keyKind[p - w] === 0 && !visitedComp[p - w]) {
        visitedComp[p - w] = 1;
        queue[tail++] = p - w;
      }
      if (y < h - 1 && keyKind[p + w] === 0 && !visitedComp[p + w]) {
        visitedComp[p + w] = 1;
        queue[tail++] = p + w;
      }
    }

    const size = compPixels.length;
    const resFactor = Math.max(1, Math.round((w * h) / (512 * 512)));
    const baseSpec =
      category === 'nails'
        ? 3
        : category === 'hands'
          ? 10
          : category === 'aura' || category === 'jewelry'
            ? 8
            : category === 'shoes'
              ? 14
              : 20;
    const minSpecSize = baseSpec * resFactor;
    const isTinyNoise = size < minSpecSize;
    const isGhostWireframe =
      size < 420 * resFactor && boundaryTouchCount / size > 0.9 && blendColorCount / size > 0.72;

    if (isTinyNoise || isGhostWireframe) {
      for (let i = 0; i < size; i++) {
        keyKind[compPixels[i]] = 2;
      }
    }
  }

  // Pass 4: Local-foreground soft alpha-matting & color decontamination on 2px 8-connected rim
  applySoftChromaMatting(data, w, h, keyKind, plan.bg, plan.body);

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Guarantees handheld props (like Mushroom Controller, phones, cups, lanterns, plushies)
 * NEVER render oversized on the 360x640 paperdoll even if Gemini draws them too large.
 */
function clampOversizedHandheldLayer(
  dollCanvas: HTMLCanvasElement,
  angle: PaperDollAngle,
  category?: ItemCategory | string,
  itemName?: string
): void {
  if (category !== 'plushie') return;
  const w = dollCanvas.width;
  const h = dollCanvas.height;
  const ctx = dollCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 38) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  if (bw < 12 || bh < 12) return;

  const nameLower = (itemName || '').toLowerCase();
  const isLongProp =
    /\b(sword|staff|wand|umbrella|parasol|broom|spear|guitar|scythe|trident|cane|rod|bow)\b/.test(
      nameLower
    );
  const isCompactHandheld =
    !isLongProp &&
    /\b(controller|gamepad|console|gameboy|switch|phone|cup|mug|boba|coffee|tea|drink|soda|camera|book|diary|journal|potion|bottle|mirror|candle|lantern|bell|fan|cookie|cake|donut|ice cream|flower|rose|bouquet|key|mic|microphone|basket)\b/.test(
      nameLower
    );
  const isFloorPet =
    !isLongProp &&
    !isCompactHandheld &&
    !/\b(plush|plushie|teddy|doll|stuffed|pillow|cushion|bag|purse|backpack)\b/.test(nameLower) &&
    /\b(pet|swan|cat|kitten|kitty|puppy|pup|dog|corgi|shiba|fox|bunny|rabbit|duck|duckling|owl|frog|toad|bear|cub|panda|hamster|hedgehog|fawn|deer|ferret|otter|seal|penguin|koala|alpaca|llama|capybara|dragon|unicorn|pegasus|chick|bird|parrot|cockatiel|dove|butterfly|moth|bee|slime|ghost|spirit|familiar|companion|koi|goldfish|turtle|chinchilla|raccoon|squirrel|mouse|bat|axolotl|lamb|sheep|goat|pony|horse|wolf|tiger|lion|leopard|cheetah|panther|stag)\b/.test(
      nameLower
    );

  const sx = w / 360;
  const sy = h / 640;
  const maxW = Math.round((isCompactHandheld ? 58 : isLongProp ? 98 : isFloorPet ? 108 : 92) * sx);
  const maxH = Math.round((isCompactHandheld ? 58 : isLongProp ? 174 : isFloorPet ? 112 : 96) * sy);

  // For floor pets, always re-anchor onto the ground plane beside the feet;
  // for handhelds, normalize whenever oversized or far from the hand/arm anchor.
  const scale = isFloorPet
    ? Math.min(maxW / bw, maxH / bh, 1.35)
    : Math.min(1, Math.min(maxW / bw, maxH / bh));
  if (!isFloorPet && bw <= maxW && bh <= maxH) return;

  const nw = Math.max(Math.round(24 * sx), Math.round(bw * scale));
  const nh = Math.max(Math.round(24 * sy), Math.round(bh * scale));

  const anchor: { x: number; bottomY?: number; y?: number } = isFloorPet
    ? angle === 'side'
      ? { x: 232 * sx, bottomY: 556 * sy }
      : angle === 'back'
        ? { x: 274 * sx, bottomY: 556 * sy }
        : { x: 86 * sx, bottomY: 556 * sy }
    : angle === 'side'
      ? { x: 192 * sx, y: 372 * sy }
      : angle === 'back'
        ? { x: 256 * sx, y: 372 * sy }
        : { x: 106 * sx, y: 370 * sy };

  const dx = Math.max(
    Math.round(8 * sx),
    Math.min(w - nw - Math.round(8 * sx), Math.round(anchor.x - nw / 2))
  );
  const dy =
    typeof anchor.bottomY === 'number'
      ? Math.max(
          Math.round(360 * sy),
          Math.min(h - nh - Math.round(16 * sy), Math.round(anchor.bottomY - nh))
        )
      : Math.max(
          Math.round(220 * sy),
          Math.min(h - nh - Math.round(48 * sy), Math.round((anchor.y ?? 370 * sy) - nh / 2))
        );

  const snapshot = document.createElement('canvas');
  snapshot.width = bw;
  snapshot.height = bh;
  const sctx = snapshot.getContext('2d');
  if (!sctx) return;
  sctx.drawImage(dollCanvas, minX, minY, bw, bh, 0, 0, bw, bh);

  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(snapshot, 0, 0, bw, bh, dx, dy, nw, nh);
}

/**
 * Connected-component stray speck cleanup (ZERO rectangular box-chopping!):
 * Keeps every connected garment piece that touches the slot's generous anatomical zone in its
 * ENTIRETY (so wide ballgown skirts, flowing sleeves, capes, bows, and wide-brim hats are NEVER
 * sliced into rectangular boxes!), while cleanly removing completely detached floating specks
 * that lie 100% outside the slot zone.
 */
function applyPostAlignKeepBounds(
  dollCanvas: HTMLCanvasElement,
  category?: ItemCategory | string,
  isWideCanvas = false
): void {
  const keep = getGenerousSlotKeepBounds(category);
  if (!keep) return;
  const ctx = dollCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const w = dollCanvas.width;
  const h = dollCanvas.height;
  // Downsample to 160x160 grid for blazing-fast (<2ms) connected-component analysis
  const GW = 160;
  const GH = 160;
  const probe = document.createElement('canvas');
  probe.width = GW;
  probe.height = GH;
  const pctx = probe.getContext('2d', { willReadFrequently: true });
  if (!pctx) return;
  pctx.drawImage(dollCanvas, 0, 0, w, h, 0, 0, GW, GH);
  const pd = pctx.getImageData(0, 0, GW, GH).data;

  const dollSpanW = isWideCanvas ? 640 : 360;
  const dollOffsetX = isWideCanvas ? 140 : 0;

  // Convert generous anatomical zone into 160x160 grid space (extra margin so nothing valid is lost)
  const zMinX = Math.max(0, Math.floor(((keep.minX + dollOffsetX - 18) / dollSpanW) * GW));
  const zMaxX = Math.min(GW - 1, Math.ceil(((keep.maxX + dollOffsetX + 18) / dollSpanW) * GW));
  const zMinY = Math.max(0, Math.floor(((keep.minY - 14) / 640) * GH));
  const zMaxY = Math.min(GH - 1, Math.ceil(((keep.maxY + 14) / 640) * GH));

  const total = GW * GH;
  const solid = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (pd[i * 4 + 3] > 14) solid[i] = 1;
  }

  const visited = new Uint8Array(total);
  const keepGrid = new Uint8Array(total);
  const queue = new Int32Array(total);
  const comp: number[] = [];
  let removedAny = false;

  for (let start = 0; start < total; start++) {
    if (!solid[start] || visited[start]) continue;
    let head = 0;
    let tail = 0;
    comp.length = 0;
    visited[start] = 1;
    queue[tail++] = start;

    let touchesZone = false;
    while (head < tail) {
      const p = queue[head++];
      comp.push(p);
      const gx = p % GW;
      const gy = (p - gx) / GW;
      if (gx >= zMinX && gx <= zMaxX && gy >= zMinY && gy <= zMaxY) {
        touchesZone = true;
      }
      if (gx > 0 && solid[p - 1] && !visited[p - 1]) {
        visited[p - 1] = 1;
        queue[tail++] = p - 1;
      }
      if (gx < GW - 1 && solid[p + 1] && !visited[p + 1]) {
        visited[p + 1] = 1;
        queue[tail++] = p + 1;
      }
      if (gy > 0 && solid[p - GW] && !visited[p - GW]) {
        visited[p - GW] = 1;
        queue[tail++] = p - GW;
      }
      if (gy < GH - 1 && solid[p + GW] && !visited[p + GW]) {
        visited[p + GW] = 1;
        queue[tail++] = p + GW;
      }
    }

    if (touchesZone) {
      for (let i = 0; i < comp.length; i++) keepGrid[comp[i]] = 1;
    } else {
      removedAny = true;
    }
  }

  if (!removedAny) return;

  // Clear ONLY full-res pixels belonging to completely detached out-of-zone specks (never touch garment edges!)
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  for (let y = 0; y < h; y++) {
    const gy = Math.min(GH - 1, Math.floor((y / h) * GH));
    const rowOff = gy * GW;
    for (let x = 0; x < w; x++) {
      const i4 = (y * w + x) * 4;
      if (d[i4 + 3] === 0) continue;
      const gx = Math.min(GW - 1, Math.floor((x / w) * GW));
      if (!keepGrid[rowOff + gx]) {
        // Check 3x3 grid neighborhood so anti-aliased rims of valid components are 100% preserved
        let nearKeep = false;
        for (let oy = -1; oy <= 1 && !nearKeep; oy++) {
          const ny = gy + oy;
          if (ny < 0 || ny >= GH) continue;
          for (let ox = -1; ox <= 1; ox++) {
            const nx = gx + ox;
            if (nx >= 0 && nx < GW && keepGrid[ny * GW + nx]) {
              nearKeep = true;
              break;
            }
          }
        }
        if (!nearKeep) {
          d[i4 + 3] = 0;
        }
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Slots whose silhouettes (ballgowns, wide skirts, coats, wide-brim hats, bags, plushies, auras)
 * can extend outside the narrow 360px doll column and MUST live in a full 640x640 wide canvas
 * so zero items EVER get sliced into rectangular boxes on the avatar!
 */
export function isWideDollLayerCategory(category?: ItemCategory | string): boolean {
  return (
    category === 'aura' ||
    category === 'hair' ||
    category === 'fullBody' ||
    category === 'top' ||
    category === 'bottom' ||
    category === 'hat' ||
    category === 'bag' ||
    category === 'plushie'
  );
}

export interface ExtractedAngleResult {
  /** Pixel-registered 640x640 wide (or 360x640 narrow) transparent layer ready to stack directly on HighrisePaperDoll */
  dollCanvas: HTMLCanvasElement;
  /** Full native high-resolution transparent zoomed quadrant for razor-sharp UI thumbnails */
  nativeQuadCanvas: HTMLCanvasElement;
  /** Mannequin template alignment F1 score (0..1) for automated corruption detection */
  matchF1: number;
}

/**
 * Softens ONLY the outermost canvas-edge strip (~6-14px) on aura layers so any edge-touching
 * motif dissolves cleanly without a hard rectangular border AND without fading away outer motifs.
 */
export function applySmoothAuraOvalFeather(
  canvas: HTMLCanvasElement,
  options?: { isNarrow?: boolean }
): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  if (w < 8 || h < 8) return;

  const isNarrow = options?.isNarrow ?? w < h * 0.85;
  // Keep 96%+ of narrow images and 98.8%+ of wide images 100% untouched — feather ONLY the thin outer rim!
  const rxFadeStart = isNarrow ? 0.958 : 0.986;
  const rxFadeEnd = 0.998;
  const ryFadeStart = isNarrow ? 0.978 : 0.988;
  const ryFadeEnd = 0.998;

  const smoothstep = (edge0: number, edge1: number, val: number): number => {
    const t = Math.max(0, Math.min(1, (val - edge0) / (edge1 - edge0)));
    return 1 - t * t * (3 - 2 * t);
  };

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  for (let y = 0; y < h; y++) {
    const ny = Math.abs((y + 0.5) / h - 0.5) * 2;
    const my = ny > ryFadeStart ? smoothstep(ryFadeStart, ryFadeEnd, ny) : 1;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4 + 3;
      const a = data[idx];
      if (a === 0) continue;

      const nx = Math.abs((x + 0.5) / w - 0.5) * 2;
      const mx = nx > rxFadeStart ? smoothstep(rxFadeStart, rxFadeEnd, nx) : 1;
      const mult = mx * my;
      if (mult < 0.999) {
        data[idx] = Math.round(a * mult);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Validates freshly extracted 4-view paper-doll canvases to catch corrupted/hallucinated sheets
 * (e.g. un-keyed dark mannequin head silhouettes, multi-panel side bleed, or wrong 2x2 layout)
 * BEFORE they ever get saved to IndexedDB or Server SQLite!
 */
export function validateExtractedWearableSheet(
  results: ExtractedAngleResult[],
  category?: ItemCategory | string
): { valid: boolean; reason?: string } {
  if (!results.length || category === 'aura') return { valid: true };

  // 1. Mannequin chroma-alignment sanity check: if Gemini ignored the dual-chroma mannequin across views
  const avgF1 = results.reduce((sum, r) => sum + r.matchF1, 0) / results.length;
  const maxF1 = results.reduce((m, r) => Math.max(m, r.matchF1), 0);
  if (avgF1 < 0.14 && maxF1 < 0.24) {
    return { valid: false, reason: `low_mannequin_f1:${avgF1.toFixed(2)}` };
  }

  // 2. Inspect primary 3/4 view for detached adjacent-panel bleed along quadrant border OR un-keyed head blob
  const primary = results[0];
  const quad = primary.nativeQuadCanvas;
  const qctx = quad.getContext('2d', { willReadFrequently: true });
  if (qctx && quad.width >= 64 && quad.height >= 64) {
    const qw = quad.width;
    const qh = quad.height;
    const qd = qctx.getImageData(0, 0, qw, qh).data;

    // Check left/right vertical border seams for adjacent-panel bleed (sliced dress/sleeve on outer edge!)
    let leftBorderOpaque = 0;
    let rightBorderOpaque = 0;
    for (let y = 0; y < qh; y++) {
      if (qd[(y * qw + 1) * 4 + 3] > 40) leftBorderOpaque++;
      if (qd[(y * qw + (qw - 2)) * 4 + 3] > 40) rightBorderOpaque++;
    }
    if (leftBorderOpaque / qh > 0.22 || rightBorderOpaque / qh > 0.22) {
      return { valid: false, reason: 'quadrant_side_panel_bleed' };
    }
  }

  // 3. For body garments (fullBody/top/bottom/shoes/jewelry), verify the mannequin's face/head zone isn't painted over!
  if (
    category === 'fullBody' ||
    category === 'top' ||
    category === 'bottom' ||
    category === 'shoes' ||
    category === 'jewelry'
  ) {
    const doll = primary.dollCanvas;
    const dctx = doll.getContext('2d', { willReadFrequently: true });
    if (dctx) {
      const dw = doll.width;
      const dh = doll.height;
      const isWide = dw >= dh * 0.85;
      const offsetX = isWide ? 140 : 0;
      const spanW = isWide ? 640 : 360;
      // Central face/head rectangle in 360x640 doll space: x=150..210, y=82..172
      const fx0 = Math.max(0, Math.round(((150 + offsetX) / spanW) * dw));
      const fx1 = Math.min(dw - 1, Math.round(((210 + offsetX) / spanW) * dw));
      const fy0 = Math.max(0, Math.round((82 / 640) * dh));
      const fy1 = Math.min(dh - 1, Math.round((172 / 640) * dh));
      const fw = Math.max(1, fx1 - fx0);
      const fh = Math.max(1, fy1 - fy0);
      const fd = dctx.getImageData(fx0, fy0, fw, fh).data;
      let faceOpaque = 0;
      const faceTotal = fw * fh;
      for (let i = 0; i < faceTotal; i++) {
        if (fd[i * 4 + 3] > 45) faceOpaque++;
      }
      if (faceOpaque / faceTotal > 0.34) {
        return { valid: false, reason: 'unkeyed_mannequin_head_silhouette' };
      }
    }
  }

  return { valid: true };
}

/**
 * Inspects an already-cached wearable PNG (from IndexedDB or Server SQLite) to detect
 * legacy rectangular box-cuts (straight vertical/horizontal guillotine edges at old keep-bounds
 * or narrow 360x640 side borders) or un-keyed mannequin head silhouettes so they auto-heal!
 */
export function detectBoxCutOrCorruptedLayerCanvas(
  canvas: HTMLCanvasElement,
  category?: ItemCategory | string
): boolean {
  if (!category || category === 'aura' || category === 'hair' || category === 'beauty') {
    return false;
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  const w = canvas.width;
  const h = canvas.height;
  if (w < 64 || h < 64) return false;

  const isWide = w >= h * 0.85;
  const spanW = isWide ? 640 : 360;
  const offsetX = isWide ? 140 : 0;
  const data = ctx.getImageData(0, 0, w, h).data;

  const alphaAt = (x: number, y: number): number => {
    if (x < 0 || x >= w || y < 0 || y >= h) return 0;
    return data[(y * w + x) * 4 + 3];
  };

  // Helper: checks if a straight vertical cut line has a long run of opaque->transparent cliff
  const hasVerticalBoxCliff = (dollX: number, dirOut: -1 | 1, minRunFrac: number): boolean => {
    const cx = Math.round(((dollX + offsetX) / spanW) * w);
    if (cx < 0 || cx >= w) return false;
    let longestRun = 0;
    let curRun = 0;
    for (let y = 0; y < h; y++) {
      const innerA = alphaAt(cx - dirOut * 2, y);
      const outerA = alphaAt(cx + dirOut * 2, y);
      if (innerA > 50 && outerA <= 6) {
        curRun++;
        if (curRun > longestRun) longestRun = curRun;
      } else {
        curRun = 0;
      }
    }
    return longestRun / h >= minRunFrac;
  };

  // Helper: checks if a straight horizontal cut line has a long run of opaque->transparent cliff
  const hasHorizontalBoxCliff = (dollY: number, dirOut: -1 | 1, minRunFrac: number): boolean => {
    const cy = Math.round((dollY / 640) * h);
    if (cy < 0 || cy >= h) return false;
    let longestRun = 0;
    let curRun = 0;
    for (let x = 0; x < w; x++) {
      const innerA = alphaAt(x, cy - dirOut * 2);
      const outerA = alphaAt(x, cy + dirOut * 2);
      if (innerA > 50 && outerA <= 6) {
        curRun++;
        if (curRun > longestRun) longestRun = curRun;
      } else {
        curRun = 0;
      }
    }
    return longestRun / w >= minRunFrac;
  };

  // 1. Check old rectangular keep-bounds cliffs + outer narrow border cliffs
  if (category === 'fullBody') {
    if (
      hasVerticalBoxCliff(35, -1, 0.08) ||
      hasVerticalBoxCliff(325, 1, 0.08) ||
      (!isWide && (hasVerticalBoxCliff(2, -1, 0.08) || hasVerticalBoxCliff(358, 1, 0.08))) ||
      hasHorizontalBoxCliff(220, -1, 0.14) ||
      hasHorizontalBoxCliff(618, 1, 0.16)
    ) {
      return true;
    }
  } else if (category === 'top') {
    if (
      hasVerticalBoxCliff(36, -1, 0.08) ||
      hasVerticalBoxCliff(324, 1, 0.08) ||
      hasHorizontalBoxCliff(222, -1, 0.14) ||
      hasHorizontalBoxCliff(495, 1, 0.16)
    ) {
      return true;
    }
  } else if (category === 'bottom') {
    if (
      hasVerticalBoxCliff(60, -1, 0.08) ||
      hasVerticalBoxCliff(300, 1, 0.08) ||
      hasHorizontalBoxCliff(300, -1, 0.16) ||
      hasHorizontalBoxCliff(600, 1, 0.16)
    ) {
      return true;
    }
  } else if (category === 'hat') {
    if (
      hasVerticalBoxCliff(30, -1, 0.08) ||
      hasVerticalBoxCliff(330, 1, 0.08) ||
      hasHorizontalBoxCliff(215, 1, 0.16)
    ) {
      return true;
    }
  }

  // 2. Un-keyed mannequin head silhouette check for non-head garments
  if (
    category === 'fullBody' ||
    category === 'top' ||
    category === 'bottom' ||
    category === 'shoes' ||
    category === 'jewelry'
  ) {
    const fx0 = Math.max(0, Math.round(((150 + offsetX) / spanW) * w));
    const fx1 = Math.min(w - 1, Math.round(((210 + offsetX) / spanW) * w));
    const fy0 = Math.max(0, Math.round((82 / 640) * h));
    const fy1 = Math.min(h - 1, Math.round((172 / 640) * h));
    let faceOpaque = 0;
    let faceTotal = 0;
    for (let y = fy0; y < fy1; y++) {
      for (let x = fx0; x < fx1; x++) {
        faceTotal++;
        if (alphaAt(x, y) > 45) faceOpaque++;
      }
    }
    if (faceTotal > 0 && faceOpaque / faceTotal > 0.34) {
      return true;
    }
  }

  return false;
}

/**
 * Extracts BOTH a pixel-registered 640x640 wide (or 360x640 narrow) paperdoll layer AND the
 * native high-res keyed quadrant from a dressed Slot-Zoomed Dual-Chroma quadrant.
 * CRITICAL: Keys & soft-mattes on the NATIVE zoomed 512x512 quadrant FIRST so edges stay razor-sharp!
 */
export async function extractRegisteredAngleCanvas(
  sheetImg: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  angle: PaperDollAngle,
  plan: DualChromaPlan,
  category?: ItemCategory | string,
  itemName?: string
): Promise<ExtractedAngleResult> {
  const vp = getSlotViewport(category);

  // 1. Copy raw quadrant at full native zoomed resolution
  const quad = document.createElement('canvas');
  quad.width = sw;
  quad.height = sh;
  const qctx = quad.getContext('2d', { willReadFrequently: true });
  if (qctx) {
    qctx.drawImage(sheetImg, sx, sy, sw, sh, 0, 0, sw, sh);
  }

  // 2. Estimate exact mannequin alignment & fetch 128x128 slot-zoomed template mask
  const [align, templateMask] = await Promise.all([
    estimateMannequinAlignment(quad, angle, plan, category),
    getTemplateAngleMask(angle, category),
  ]);

  // 3. Key out BOTH chroma channels + soft alpha-matting + color decontamination BEFORE ANY SCALING!
  keyOutNativeDualChromaCanvas(quad, plan, templateMask, align, category);
  // 3B. Strip any faint hollow mannequin wireframe traces Gemini echoed around uncovered limbs/torso
  scrubGhostMannequinCanvas(quad, category === 'aura');

  // 4. Composite the already-transparent, halo-free zoomed layer into 1280x1280 WIDE doll space
  //    for all flowing/wide slots (ballgowns, dresses, coats, skirts, hats, bags, plushies, auras)
  //    so NOTHING ever gets chopped into a rectangular box on the avatar!
  const isWideAura = category === 'aura';
  const isWideLayer = isWideDollLayerCategory(category);
  const RETINA_SCALE = 2;
  const dollCanvas = document.createElement('canvas');
  dollCanvas.width = (isWideLayer ? 640 : 360) * RETINA_SCALE;
  dollCanvas.height = 640 * RETINA_SCALE;
  const dctx = dollCanvas.getContext('2d');
  if (dctx) {
    dctx.clearRect(0, 0, dollCanvas.width, dollCanvas.height);
    dctx.imageSmoothingEnabled = true;
    dctx.imageSmoothingQuality = 'high';
    dctx.save();
    dctx.scale(RETINA_SCALE, RETINA_SCALE);
    dctx.translate(isWideLayer ? vp.x + 140 : vp.x, vp.y);
    dctx.scale(vp.size / sw, vp.size / sh);
    dctx.translate(sw / 2 + align.dx, sh / 2 + align.dy);
    dctx.scale(align.scale, align.scale);
    dctx.translate(-sw / 2, -sh / 2);
    dctx.drawImage(quad, 0, 0, sw, sh);
    dctx.restore();
  }

  // 5. Remove ONLY completely detached floating specks far outside the slot (ZERO rectangular box-chopping!)
  applyPostAlignKeepBounds(dollCanvas, category, isWideLayer);

  // 5B. Ensure wide aura layers never have outer motifs sliced at canvas edges:
  // If any opaque aura pixel reaches within 3.5% of any outer edge, gently inset-scale around center!
  if (isWideAura) {
    const actx = dollCanvas.getContext('2d', { willReadFrequently: true });
    if (actx) {
      const aw = dollCanvas.width;
      const ah = dollCanvas.height;
      const ad = actx.getImageData(0, 0, aw, ah).data;
      const edgeBand = Math.max(8, Math.round(aw * 0.035));
      let touchesEdge = false;
      for (let y = 0; y < ah && !touchesEdge; y++) {
        const isYEdge = y < edgeBand || y >= ah - edgeBand;
        for (let x = 0; x < aw; x++) {
          if (!isYEdge && x >= edgeBand && x < aw - edgeBand) continue;
          if (ad[(y * aw + x) * 4 + 3] > 20) {
            touchesEdge = true;
            break;
          }
        }
      }
      if (touchesEdge) {
        const snap = document.createElement('canvas');
        snap.width = aw;
        snap.height = ah;
        const sctx = snap.getContext('2d');
        if (sctx) {
          sctx.drawImage(dollCanvas, 0, 0);
          actx.clearRect(0, 0, aw, ah);
          actx.imageSmoothingEnabled = true;
          actx.imageSmoothingQuality = 'high';
          const padScale = 0.88;
          const dw = aw * padScale;
          const dh = ah * padScale;
          actx.drawImage(snap, 0, 0, aw, ah, (aw - dw) / 2, (ah - dh) / 2, dw, dh);
        }
      }
    }
    applySmoothAuraOvalFeather(dollCanvas, { isNarrow: false });
  }

  // 5C. Final ghost-outline pass on composited layer (skips aura)
  scrubGhostMannequinCanvas(dollCanvas, isWideAura);

  // 6. Enforce realistic hand-sized scale on handheld props & plushies so nothing ever renders giant!
  clampOversizedHandheldLayer(dollCanvas, angle, category, itemName);

  return { dollCanvas, nativeQuadCanvas: quad, matchF1: align.matchF1 };
}
