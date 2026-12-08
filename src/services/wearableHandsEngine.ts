import type { NailShapeId, NailStyleId } from '../game/types';
import type { SpriteViewMap } from './spriteGenerator';

export type HandSideView =
  | 'frontPalm'
  | 'threeQuarterNear'
  | 'threeQuarterFar'
  | 'sideProfile'
  | 'backDorsal';

export interface NailPaletteSpec {
  fill: string;
  tip?: string;
  tipOpacity?: number;
  dot?: string;
  stroke?: string;
  aura?: string;
  chrome?: boolean;
  cross?: boolean;
  bow?: boolean;
}

interface TipAnchor {
  x: number;
  y: number;
  rot: number;
  scale: number;
  accent?: boolean;
  /** 'dorsal' shows full sculpted nail plate + cuticle; 'palmTip' shows underside extending tip; 'side' shows curved profile nail */
  mode: 'dorsal' | 'palmTip' | 'side';
}

function mixHex(hexA: string, hexB: string, ratio: number): string {
  const parse = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '').trim();
    const full =
      clean.length === 3
        ? clean
            .split('')
            .map((c) => c + c)
            .join('')
        : clean.padEnd(6, '0').slice(0, 6);
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return [240, 210, 195];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const [ar, ag, ab] = parse(hexA);
  const [br, bg, bb] = parse(hexB);
  const t = Math.max(0, Math.min(1, ratio));
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const b = Math.round(ab + (bb - ab) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function resolveNailPalette(nailStyle: NailStyleId, skinBase: string): NailPaletteSpec {
  switch (nailStyle) {
    case 'frenchTip':
      return { fill: '#FBD5E5', tip: '#FFFFFF', tipOpacity: 0.98 };
    case 'cherryStiletto':
      return { fill: '#BE123C', stroke: '#6E0A24' };
    case 'pearlChrome':
      return { fill: '#F1F5F9', tip: '#FEF3C7', tipOpacity: 0.65, chrome: true };
    case 'gothCoffin':
      return { fill: '#18181B', stroke: '#09090B', dot: '#E2E8F0', cross: true };
    case 'pastelAura':
      return { fill: '#F472B6', aura: '#DDD6FE', dot: '#C4B5FD' };
    case 'coquetteBows':
      return { fill: '#FCE7F3', dot: '#EC4899', bow: true };
    default:
      return {
        fill: mixHex(skinBase, '#FFE8E4', 0.68),
        tip: '#FFF9F6',
        tipOpacity: 0.78,
      };
  }
}

export function getHandSkinTones(skinBaseRaw?: string) {
  const skinBase = skinBaseRaw || '#F8D8C6';
  return {
    skinBase,
    skinLit: mixHex(skinBase, '#FFF9F4', 0.14),
    skinCel: mixHex(skinBase, '#9E6159', 0.27),
    skinDeep: mixHex(skinBase, '#6E3B39', 0.46),
    skinFarLimb: mixHex(skinBase, '#A46861', 0.16),
    skinHighlight: mixHex(skinBase, '#FFFFFF', 0.52),
    skinContour: mixHex(skinBase, '#4A271E', 0.62),
  };
}

/**
 * Forearm-aligned wrist rotation (degrees) so every hand flows straight out of
 * the angled chibi forearm as ONE continuous limb instead of bending awkwardly.
 */
function getForearmRotationDeg(sideSign: -1 | 1, view: HandSideView): number {
  switch (view) {
    case 'frontPalm':
    case 'backDorsal':
      // Left arm (sideSign = -1) angles down-left (+12°); right arm (sideSign = +1) angles down-right (-12°)
      return sideSign === -1 ? 12 : -12;
    case 'threeQuarterNear':
      return 12;
    case 'threeQuarterFar':
      return -12;
    case 'sideProfile':
      return -2;
  }
}

const HAND_SCALE = 1.24;

function getHandGroupTransform(hx: number, hy: number, sideSign: -1 | 1, view: HandSideView): string {
  const rot = getForearmRotationDeg(sideSign, view);
  const useMirror = view === 'frontPalm' || view === 'backDorsal';
  return useMirror
    ? `translate(${hx}, ${hy}) rotate(${rot}) scale(${sideSign * HAND_SCALE}, ${HAND_SCALE})`
    : `translate(${hx}, ${hy}) rotate(${rot}) scale(${HAND_SCALE})`;
}

/**
 * Exact fingertip coordinates & orientation per anatomical hand side view.
 * Back view (`backDorsal`) intentionally returns NO nail anchors (hands from behind
 * show clean back-of-hand anatomy with zero nails).
 */
function getTipAnchorsForSide(view: HandSideView): TipAnchor[] {
  switch (view) {
    case 'backDorsal':
      // Hands from behind show clean back-of-hand only — NO nails!
      return [];
    case 'frontPalm':
      // Relaxed, cohesive chibi open palm (pinky -> ring -> middle -> index -> thumb)
      return [
        { x: -6.1, y: 15.8, rot: 8, scale: 0.78, mode: 'palmTip' },
        { x: -3.2, y: 18.8, rot: 3, scale: 0.88, accent: true, mode: 'palmTip' },
        { x: -0.2, y: 20.1, rot: -1, scale: 0.94, accent: true, mode: 'palmTip' },
        { x: 3.1, y: 18.4, rot: -9, scale: 0.88, mode: 'palmTip' },
        { x: 8.6, y: 10.6, rot: -32, scale: 0.84, mode: 'palmTip' },
      ];
    case 'threeQuarterNear':
      // Left near hand in 3/4 view (softly angled dorsal/outer perspective: thumb inner-left -> index -> middle -> ring -> pinky)
      return [
        { x: -7.6, y: 10.7, rot: 30, scale: 0.82, mode: 'dorsal' },
        { x: -3.0, y: 18.6, rot: 8, scale: 0.88, mode: 'dorsal' },
        { x: 0.4, y: 20.2, rot: -1, scale: 0.94, accent: true, mode: 'dorsal' },
        { x: 3.6, y: 18.9, rot: -6, scale: 0.88, accent: true, mode: 'dorsal' },
        { x: 6.2, y: 15.8, rot: -11, scale: 0.78, mode: 'dorsal' },
      ];
    case 'threeQuarterFar':
      // Right far hand in 3/4 view (gentle inner-palm angle: pinky -> ring -> middle -> index -> thumb)
      return [
        { x: -5.5, y: 15.6, rot: 7, scale: 0.76, mode: 'palmTip' },
        { x: -2.4, y: 18.7, rot: 2, scale: 0.85, accent: true, mode: 'palmTip' },
        { x: 0.8, y: 19.9, rot: -2, scale: 0.9, accent: true, mode: 'palmTip' },
        { x: 4.0, y: 18.1, rot: -10, scale: 0.84, mode: 'palmTip' },
        { x: 8.6, y: 10.4, rot: -34, scale: 0.82, mode: 'palmTip' },
      ];
    case 'sideProfile':
      // True right-facing side profile hand: stepped rear ring/pinky -> middle -> leading index -> forward thumb
      return [
        { x: -2.8, y: 17.6, rot: 10, scale: 0.78, mode: 'side' },
        { x: 1.0, y: 19.9, rot: -2, scale: 0.9, accent: true, mode: 'side' },
        { x: 4.6, y: 18.2, rot: -13, scale: 0.88, accent: true, mode: 'side' },
        { x: 8.8, y: 10.0, rot: -40, scale: 0.84, mode: 'side' },
      ];
  }
}

function buildSingleNailSvg(
  tip: TipAnchor,
  nailShape: NailShapeId,
  nailColors: NailPaletteSpec,
  skinContour: string
): string {
  const tipExtend =
    nailShape === 'short' ? 1.9 : nailShape === 'almond' ? 3.7 : nailShape === 'coffin' ? 4.4 : 5.2;
  const nailOutline = nailColors.stroke || skinContour;
  const s = tip.scale;
  const isPalm = tip.mode === 'palmTip';
  const isSide = tip.mode === 'side';

  const topY = isPalm ? -0.3 * s : isSide ? -1.35 * s : -2.0 * s;
  const l = (isPalm ? tipExtend * 0.9 : tipExtend) * s;
  const w = (isSide ? 0.88 : 1.24) * s;

  let d: string;
  if (isSide) {
    d = `M ${-w * 0.7} ${topY * 0.6} C ${-w * 0.2} ${topY} ${w * 1.15} ${topY * 0.35} ${w * 1.15} ${l * 0.35} C ${w * 1.1} ${l * 0.78} ${w * 0.4} ${l} ${-w * 0.15} ${l} C ${-w * 0.8} ${l * 0.65} ${-w * 0.9} ${l * 0.1} ${-w * 0.7} ${topY * 0.6} Z`;
  } else if (nailShape === 'short') {
    d = `M ${-w} ${topY * 0.4} C ${-w} ${topY} ${w} ${topY} ${w} ${topY * 0.4} L ${w * 0.96} ${l * 0.52} C ${w * 0.92} ${l} ${-w * 0.92} ${l} ${-w * 0.96} ${l * 0.52} Z`;
  } else if (nailShape === 'coffin') {
    d = `M ${-w} ${topY * 0.4} C ${-w} ${topY} ${w} ${topY} ${w} ${topY * 0.4} L ${w * 0.62} ${l} L ${-w * 0.62} ${l} Z`;
  } else if (nailShape === 'stiletto') {
    d = `M ${-w} ${topY * 0.4} C ${-w} ${topY} ${w} ${topY} ${w} ${topY * 0.4} C ${w * 0.92} ${l * 0.42} ${w * 0.42} ${l * 0.8} 0 ${l} C ${-w * 0.42} ${l * 0.8} ${-w * 0.92} ${l * 0.42} ${-w} ${topY * 0.4} Z`;
  } else {
    d = `M ${-w} ${topY * 0.4} C ${-w} ${topY} ${w} ${topY} ${w} ${topY * 0.4} C ${w} ${l * 0.58} ${w * 0.56} ${l} 0 ${l} C ${-w * 0.56} ${l} ${-w} ${l * 0.58} ${-w} ${topY * 0.4} Z`;
  }

  const fillCol = isPalm ? mixHex(nailColors.fill, '#2A1822', 0.12) : nailColors.fill;
  const parts: string[] = [
    `<g transform="translate(${tip.x}, ${tip.y}) rotate(${tip.rot})">`,
    `<path d="${d}" fill="${fillCol}" stroke="${nailOutline}" stroke-width="0.48" stroke-linejoin="round" />`,
  ];

  if (!isPalm) {
    parts.push(
      `<ellipse cx="0" cy="${topY * 0.45}" rx="${(w * 0.52).toFixed(2)}" ry="${(0.45 * s).toFixed(2)}" fill="#FFFFFF" opacity="0.32" />`
    );
  }

  if (nailColors.aura) {
    parts.push(
      `<ellipse cx="0" cy="${(l * 0.24).toFixed(2)}" rx="${(w * 0.58).toFixed(2)}" ry="${Math.max(0.75, l * 0.36).toFixed(2)}" fill="${nailColors.aura}" opacity="0.84" />`
    );
  }

  if (nailColors.chrome) {
    parts.push(
      `<ellipse cx="${(-w * 0.22).toFixed(2)}" cy="${(l * 0.12).toFixed(2)}" rx="${(w * 0.46).toFixed(2)}" ry="${Math.max(0.85, l * 0.44).toFixed(2)}" fill="#E0F2FE" opacity="0.64" />`,
      `<ellipse cx="${(w * 0.24).toFixed(2)}" cy="${(l * 0.4).toFixed(2)}" rx="${(w * 0.4).toFixed(2)}" ry="${Math.max(0.75, l * 0.34).toFixed(2)}" fill="#FCE7F3" opacity="0.58" />`
    );
  }

  if (nailColors.tip) {
    const tipPath = isSide
      ? `M ${-w * 0.15} ${l * 0.54} L ${w * 1.05} ${l * 0.48} C ${w * 0.9} ${l * 0.85} ${w * 0.2} ${l} ${-w * 0.15} ${l} Z`
      : nailShape === 'stiletto'
        ? `M ${-w * 0.54} ${l * 0.48} Q 0 ${l * 0.36} ${w * 0.54} ${l * 0.48} L 0 ${l} Z`
        : nailShape === 'coffin'
          ? `M ${-w * 0.78} ${l * 0.54} Q 0 ${l * 0.44} ${w * 0.78} ${l * 0.54} L ${w * 0.62} ${l} L ${-w * 0.62} ${l} Z`
          : `M ${-w * 0.84} ${l * 0.5} Q 0 ${l * 0.38} ${w * 0.84} ${l * 0.5} C ${w * 0.64} ${l * 0.92} ${-w * 0.64} ${l * 0.92} ${-w * 0.84} ${l * 0.5} Z`;
    parts.push(
      `<path d="${tipPath}" fill="${nailColors.tip}" opacity="${nailColors.tipOpacity ?? 0.95}" />`
    );
  }

  if (nailColors.cross && tip.accent && !isPalm) {
    parts.push(
      `<g stroke="#E2E8F0" stroke-width="0.48" stroke-linecap="round">` +
        `<line x1="0" y1="${(l * 0.02).toFixed(2)}" x2="0" y2="${(l * 0.66).toFixed(2)}" />` +
        `<line x1="${(-w * 0.44).toFixed(2)}" y1="${(l * 0.25).toFixed(2)}" x2="${(w * 0.44).toFixed(2)}" y2="${(l * 0.25).toFixed(2)}" />` +
        `</g>`
    );
  }

  if (nailColors.bow && tip.accent && !isPalm) {
    parts.push(
      `<g transform="translate(0, ${(l * 0.2).toFixed(2)})">` +
        `<path d="M 0 0 L ${(-w * 0.58).toFixed(2)} ${(-0.55 * s).toFixed(2)} L ${(-w * 0.52).toFixed(2)} ${(0.55 * s).toFixed(2)} Z M 0 0 L ${(w * 0.58).toFixed(2)} ${(-0.55 * s).toFixed(2)} L ${(w * 0.52).toFixed(2)} ${(0.55 * s).toFixed(2)} Z" fill="#EC4899" />` +
        `<circle cx="0" cy="0" r="${(0.42 * s).toFixed(2)}" fill="#FFFDF9" />` +
        `</g>`
    );
  }

  parts.push(
    `<line x1="${(-w * 0.3).toFixed(2)}" y1="${(topY * 0.1).toFixed(2)}" x2="${(-w * 0.18).toFixed(2)}" y2="${(l * 0.62).toFixed(2)}" stroke="#FFFFFF" stroke-width="${(0.5 * s).toFixed(2)}" stroke-linecap="round" opacity="${isPalm ? 0.45 : nailColors.chrome ? 0.92 : 0.8}" />`,
    `</g>`
  );
  return parts.join('');
}

/**
 * Cohesive Highrise chibi hand builder:
 * - Seamless wrist-bridge fill overlaps the bare forearm's rounded wrist cap so there is ZERO cut-off seam.
 * - Open-top contour stroke (`stroke-width="1.55"`, matching the doll's warm `skinContour`) NEVER closes
 *   a dark horizontal line across the wrist!
 * - Soft, plump, naturally grouped relaxed fingers matching the Highrise cel-shaded aesthetic.
 * - Continuous cel shadow plane matching the inner forearm shadow (`skinCel`).
 * - Back view (`backDorsal`) renders a clean dorsal back-of-hand with zero palm creases and zero nails.
 */
function buildSingleHandSvg(
  hx: number,
  hy: number,
  sideSign: -1 | 1,
  view: HandSideView,
  fillHex: string,
  tones: ReturnType<typeof getHandSkinTones>
): string {
  const { skinCel, skinDeep, skinHighlight, skinContour } = tones;
  const transform = getHandGroupTransform(hx, hy, sideSign, view);

  if (view === 'sideProfile') {
    // Side-profile cohesive hand: open-top wrist seamlessly continuing from vertical forearm
    const outlineOpen =
      `M -5.0 -4.8 ` +
      `C -5.6 -0.8 -6.0 3.6 -5.6 8.2 ` +
      `C -5.3 11.4 -4.5 14.8 -3.8 17.5 ` +
      `C -3.4 18.7 -1.9 18.6 -1.6 17.3 ` +
      `C -1.3 15.5 -1.1 13.6 -0.9 12.2 ` +
      `C -0.6 15.2 -0.2 18.2 0.3 19.9 ` +
      `C 0.7 21.1 2.2 21.0 2.5 19.6 ` +
      `C 2.8 17.4 2.9 14.6 2.9 11.9 ` +
      `C 3.3 14.4 3.8 16.9 4.3 18.4 ` +
      `C 4.7 19.5 6.1 19.1 6.0 17.8 ` +
      `C 5.8 14.8 5.4 11.2 5.0 7.9 ` +
      `C 6.5 9.2 7.8 10.6 8.9 10.9 ` +
      `C 10.0 11.1 10.4 9.8 9.5 8.6 ` +
      `C 8.0 6.5 6.5 3.6 5.4 0.4 ` +
      `C 5.0 -1.3 4.8 -3.0 4.6 -4.8`;
    const fillClosed = `${outlineOpen} L 4.6 -8.0 L -5.0 -8.0 Z`;
    return (
      `<g transform="${transform}">` +
      `<path d="${fillClosed}" fill="${fillHex}" />` +
      `<path d="M -5.0 -7.6 L -5.0 -3.2 C -5.5 0.6 -5.8 4.4 -5.4 8.4 C -5.1 11.6 -4.3 14.8 -3.6 17.2 C -3.0 17.6 -2.2 17.2 -2.0 15.8 C -1.8 12.6 -1.6 8.6 -1.4 4.8 C -1.6 0.6 -2.2 -3.4 -2.4 -7.6 Z" fill="${skinCel}" opacity="0.6" />` +
      `<path d="M 3.2 2.4 C 4.2 5.2 4.9 7.6 5.0 9.0" fill="none" stroke="${skinContour}" stroke-width="0.65" stroke-linecap="round" opacity="0.4" />` +
      `<path d="M 0.2 9.4 C 0.9 12.6 1.5 15.8 1.6 18.4" fill="none" stroke="${skinDeep}" stroke-width="0.5" stroke-linecap="round" opacity="0.28" />` +
      `<path d="M 3.6 0.4 C 5.0 3.4 6.4 6.0 8.0 8.2" fill="none" stroke="${skinHighlight}" stroke-width="1.1" stroke-linecap="round" opacity="0.4" />` +
      `<path d="${outlineOpen}" fill="none" stroke="${skinContour}" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" />` +
      `</g>`
    );
  }

  if (view === 'threeQuarterNear') {
    // Near 3/4 hand: cohesive dorsal/outer view flowing seamlessly out of the front-left forearm
    const outlineOpen =
      `M -5.2 -4.8 ` +
      `C -5.9 -1.2 -6.8 2.8 -7.8 6.8 ` +
      `C -8.6 9.5 -8.3 11.3 -6.9 11.2 ` +
      `C -5.6 11.0 -4.6 9.4 -3.8 8.0 ` +
      `C -4.0 11.6 -4.1 15.4 -4.0 18.2 ` +
      `C -3.9 19.6 -2.3 19.8 -1.9 18.4 ` +
      `C -1.5 16.0 -1.1 12.8 -0.8 10.1 ` +
      `C -0.6 13.8 -0.4 17.6 -0.2 20.1 ` +
      `C 0.1 21.5 1.8 21.4 2.0 20.0 ` +
      `C 2.2 17.2 2.2 13.4 2.3 10.2 ` +
      `C 2.7 13.2 3.1 16.4 3.4 18.8 ` +
      `C 3.6 20.0 5.1 19.9 5.2 18.5 ` +
      `C 5.2 15.9 5.0 12.6 4.8 9.6 ` +
      `C 5.3 11.8 5.7 14.1 6.0 15.8 ` +
      `C 6.3 17.0 7.6 16.7 7.5 15.3 ` +
      `C 7.3 12.6 6.8 9.2 6.2 5.8 ` +
      `C 5.8 2.2 5.5 -1.4 5.2 -4.8`;
    const fillClosed = `${outlineOpen} L 5.2 -8.2 L -5.2 -8.2 Z`;
    return (
      `<g transform="${transform}">` +
      `<path d="${fillClosed}" fill="${fillHex}" />` +
      // Continuous inner-arm cel shadow flowing along the right/inner edge of the 3/4 near forearm
      `<path d="M 2.0 -7.8 L 5.1 -7.8 L 5.2 -4.0 C 5.5 -0.8 5.9 2.6 6.3 6.0 C 6.8 9.2 7.2 12.4 7.3 15.0 C 6.2 13.6 5.4 10.4 4.5 7.4 C 3.8 3.6 3.0 -1.2 2.0 -7.8 Z" fill="${skinCel}" opacity="0.62" />` +
      // Soft thumb underside contour shadow
      `<path d="M -5.0 -3.2 C -6.1 0.8 -7.2 4.6 -8.0 8.2 C -8.2 9.8 -7.6 10.8 -6.6 10.4 C -5.4 9.6 -4.4 7.8 -3.7 6.0 C -3.8 2.8 -4.2 -0.2 -5.0 -3.2 Z" fill="${skinCel}" opacity="0.34" />` +
      // Smooth dorsal highlight & subtle knuckle arc
      `<ellipse cx="-0.4" cy="3.8" rx="3.0" ry="2.2" fill="${skinHighlight}" opacity="0.34" />` +
      `<path d="M -2.8 7.8 Q 0.8 7.0 4.4 8.0" fill="none" stroke="${skinCel}" stroke-width="0.65" stroke-linecap="round" opacity="0.38" />` +
      `<path d="${outlineOpen}" fill="none" stroke="${skinContour}" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" />` +
      `</g>`
    );
  }

  if (view === 'threeQuarterFar') {
    // Far 3/4 hand: receded warm shadow tone matching far arm, gentle relaxed inner palm
    const outlineOpen =
      `M -4.8 -4.8 ` +
      `C -5.4 -1.0 -6.0 2.8 -6.2 6.8 ` +
      `C -6.4 10.0 -6.6 13.0 -6.4 15.3 ` +
      `C -6.2 16.5 -4.8 16.5 -4.4 15.3 ` +
      `C -4.0 13.4 -3.6 11.1 -3.3 9.4 ` +
      `C -3.3 12.8 -3.3 16.2 -3.1 18.6 ` +
      `C -2.9 19.8 -1.4 19.9 -1.1 18.5 ` +
      `C -0.8 16.0 -0.6 12.8 -0.4 10.0 ` +
      `C -0.1 13.6 0.2 17.4 0.5 19.8 ` +
      `C 0.8 21.1 2.4 21.0 2.6 19.6 ` +
      `C 2.7 16.8 2.6 13.1 2.5 9.8 ` +
      `C 3.1 12.8 3.6 16.0 4.0 18.1 ` +
      `C 4.4 19.3 5.8 18.9 5.7 17.6 ` +
      `C 5.4 14.9 5.0 11.4 4.6 7.8 ` +
      `C 6.0 9.0 7.5 10.5 8.7 11.0 ` +
      `C 9.8 11.3 10.4 10.1 9.6 8.9 ` +
      `C 8.2 6.8 6.8 3.8 5.8 0.6 ` +
      `C 5.4 -1.2 5.2 -3.0 5.0 -4.8`;
    const fillClosed = `${outlineOpen} L 5.0 -8.0 L -4.8 -8.0 Z`;
    return (
      `<g transform="${transform}">` +
      `<path d="${fillClosed}" fill="${fillHex}" />` +
      `<path d="M -4.8 -7.6 L -1.8 -7.6 C -2.2 -2.6 -2.6 2.8 -3.2 7.8 C -3.8 10.4 -4.5 13.0 -5.2 15.2 C -5.8 14.6 -6.1 12.2 -6.0 8.4 C -5.8 3.8 -5.4 -1.6 -4.8 -7.6 Z" fill="${skinCel}" opacity="0.54" />` +
      `<path d="M -3.4 6.6 Q 0.4 5.8 3.6 7.0" fill="none" stroke="${skinContour}" stroke-width="0.55" stroke-linecap="round" opacity="0.26" />` +
      `<path d="${outlineOpen}" fill="none" stroke="${skinContour}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" />` +
      `</g>`
    );
  }

  if (view === 'backDorsal') {
    // BACK VIEW (180°): Clean cohesive BACK OF HAND — ZERO wrist seam, ZERO palm lines, ZERO nails!
    // In local space (mirrored for left arm via scale(-1,1)):
    //   -x is INNER (body-facing, pinky side, matching forearm skinCel shadow!)
    //   +x is OUTER (thumb side, lit plane!)
    const outlineOpen =
      `M -5.2 -4.8 ` +
      `C -5.8 -1.2 -6.4 2.8 -6.8 6.8 ` +
      `C -7.1 10.0 -7.2 13.1 -7.0 15.4 ` +
      `C -6.8 16.6 -5.4 16.7 -5.0 15.5 ` +
      `C -4.6 13.5 -4.2 11.2 -3.9 9.5 ` +
      `C -4.0 12.9 -4.0 16.3 -3.8 18.7 ` +
      `C -3.6 19.9 -2.0 20.0 -1.7 18.6 ` +
      `C -1.4 16.1 -1.2 12.9 -1.0 10.2 ` +
      `C -0.8 13.8 -0.7 17.5 -0.4 20.0 ` +
      `C -0.1 21.3 1.5 21.3 1.7 19.9 ` +
      `C 1.9 17.1 2.0 13.3 2.0 10.0 ` +
      `C 2.5 12.9 3.0 16.1 3.3 18.3 ` +
      `C 3.6 19.5 5.1 19.2 5.0 17.8 ` +
      `C 4.9 15.1 4.6 11.6 4.4 8.0 ` +
      `C 5.8 9.2 7.2 10.7 8.4 11.2 ` +
      `C 9.5 11.6 10.2 10.4 9.5 9.1 ` +
      `C 8.2 6.8 6.9 3.8 5.9 0.5 ` +
      `C 5.5 -1.3 5.3 -3.0 5.2 -4.8`;
    const fillClosed = `${outlineOpen} L 5.2 -8.4 L -5.2 -8.4 Z`;
    return (
      `<g transform="${transform}">` +
      // Seamless wrist-to-hand continuous skin fill (covers the arm's bottom stroke completely!)
      `<path d="${fillClosed}" fill="${fillHex}" />` +
      // Continuous inner-forearm cel shadow flowing seamlessly down the pinky side of the back of hand
      `<path d="M -5.2 -8.0 L -1.8 -8.0 C -2.2 -3.2 -2.8 1.8 -3.6 6.8 C -4.4 10.2 -5.0 13.2 -5.8 15.4 C -6.6 15.0 -6.9 12.2 -6.7 8.2 C -6.4 3.4 -5.8 -2.0 -5.2 -8.0 Z" fill="${skinCel}" opacity="0.56" />` +
      // Soft dorsal back-of-hand light plane & gentle anatomical knuckle ridge (ZERO palm creases, ZERO nails!)
      `<ellipse cx="0.6" cy="3.6" rx="3.4" ry="2.6" fill="${skinHighlight}" opacity="0.34" />` +
      `<path d="M -4.2 7.6 Q -0.4 6.6 3.6 7.8" fill="none" stroke="${skinCel}" stroke-width="0.68" stroke-linecap="round" opacity="0.4" />` +
      `<circle cx="-3.6" cy="8.4" r="0.55" fill="${skinCel}" opacity="0.4" />` +
      `<circle cx="-0.9" cy="8.8" r="0.6" fill="${skinCel}" opacity="0.42" />` +
      `<circle cx="1.9" cy="8.6" r="0.58" fill="${skinCel}" opacity="0.4" />` +
      // Open-top warm contour matching doll body outline (NO horizontal line across the wrist!)
      `<path d="${outlineOpen}" fill="none" stroke="${skinContour}" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" />` +
      `</g>`
    );
  }

  // FRONT VIEW (0°): Cohesive relaxed open palm flowing seamlessly out of forearm
  const outlineOpen =
    `M -5.2 -4.8 ` +
    `C -5.8 -1.2 -6.5 2.8 -6.9 6.8 ` +
    `C -7.2 10.0 -7.3 13.1 -7.1 15.4 ` +
    `C -6.9 16.6 -5.4 16.7 -5.0 15.5 ` +
    `C -4.6 13.5 -4.2 11.2 -3.9 9.5 ` +
    `C -4.0 12.9 -4.0 16.3 -3.8 18.7 ` +
    `C -3.6 19.9 -2.0 20.0 -1.7 18.6 ` +
    `C -1.4 16.1 -1.2 12.9 -1.0 10.2 ` +
    `C -0.8 13.8 -0.7 17.5 -0.4 20.0 ` +
    `C -0.1 21.3 1.5 21.3 1.7 19.9 ` +
    `C 1.9 17.1 2.0 13.3 2.0 10.0 ` +
    `C 2.5 12.9 3.0 16.1 3.3 18.3 ` +
    `C 3.6 19.5 5.1 19.2 5.0 17.8 ` +
    `C 4.9 15.1 4.6 11.6 4.4 8.0 ` +
    `C 5.9 9.2 7.4 10.7 8.6 11.2 ` +
    `C 9.7 11.6 10.4 10.4 9.7 9.1 ` +
    `C 8.4 6.8 7.0 3.8 5.9 0.5 ` +
    `C 5.5 -1.3 5.3 -3.0 5.2 -4.8`;
  const fillClosed = `${outlineOpen} L 5.2 -8.4 L -5.2 -8.4 Z`;
  return (
    `<g transform="${transform}">` +
    `<path d="${fillClosed}" fill="${fillHex}" />` +
    // Continuous inner-forearm cel shadow flowing seamlessly down into the inner palm edge
    `<path d="M -5.2 -8.0 L -1.8 -8.0 C -2.2 -3.2 -2.8 1.8 -3.6 6.8 C -4.4 10.2 -5.0 13.2 -5.8 15.4 C -6.6 15.0 -6.9 12.2 -6.7 8.2 C -6.4 3.4 -5.8 -2.0 -5.2 -8.0 Z" fill="${skinCel}" opacity="0.54" />` +
    // Gentle palm pad highlight & delicate palm lines
    `<ellipse cx="1.0" cy="4.2" rx="2.9" ry="2.0" fill="${skinHighlight}" opacity="0.24" />` +
    `<path d="M -4.2 6.8 Q -0.4 5.6 3.4 7.0" fill="none" stroke="${skinContour}" stroke-width="0.58" stroke-linecap="round" opacity="0.3" />` +
    `<path d="M 2.6 2.2 Q 1.6 5.2 3.4 7.6" fill="none" stroke="${skinDeep}" stroke-width="0.5" stroke-linecap="round" opacity="0.24" />` +
    `<path d="${outlineOpen}" fill="none" stroke="${skinContour}" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" />` +
    `</g>`
  );
}

function buildHandNailsGroupSvg(
  hx: number,
  hy: number,
  sideSign: -1 | 1,
  view: HandSideView,
  nailShape: NailShapeId,
  nailColors: NailPaletteSpec,
  skinContour: string
): string {
  const anchors = getTipAnchorsForSide(view);
  if (anchors.length === 0) return '';
  const transform = getHandGroupTransform(hx, hy, sideSign, view);
  const tips = anchors.map((a) => buildSingleNailSvg(a, nailShape, nailColors, skinContour)).join('');
  return `<g transform="${transform}">${tips}</g>`;
}

function wrapDollSvgDataUrl(innerSvg: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="640" viewBox="0 0 360 640">` +
    innerSvg +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const handsViewsCache = new Map<string, SpriteViewMap>();
const nailsViewsCache = new Map<string, SpriteViewMap>();

/**
 * Returns a pixel-locked 4-sided Wearable Hands SpriteViewMap (`threeQuarter`, `front`, `side`, `back`)
 * aligned directly to each forearm's wrist center & axis — instant, $0 cost!
 */
export function getWearableHandsViews(skinTone?: string): SpriteViewMap {
  const norm = (skinTone || '#F8D8C6').trim().toLowerCase();
  const cached = handsViewsCache.get(norm);
  if (cached) return cached;

  const tones = getHandSkinTones(norm);
  const views: SpriteViewMap = {
    threeQuarter: wrapDollSvgDataUrl(
      buildSingleHandSvg(240, 394, 1, 'threeQuarterFar', tones.skinFarLimb, tones) +
        buildSingleHandSvg(108, 400, -1, 'threeQuarterNear', tones.skinLit, tones)
    ),
    front: wrapDollSvgDataUrl(
      buildSingleHandSvg(106, 400, -1, 'frontPalm', tones.skinLit, tones) +
        buildSingleHandSvg(254, 400, 1, 'frontPalm', tones.skinLit, tones)
    ),
    side: wrapDollSvgDataUrl(
      buildSingleHandSvg(178, 399, 1, 'sideProfile', tones.skinLit, tones)
    ),
    back: wrapDollSvgDataUrl(
      buildSingleHandSvg(106, 400, -1, 'backDorsal', tones.skinLit, tones) +
        buildSingleHandSvg(254, 400, 1, 'backDorsal', tones.skinLit, tones)
    ),
  };

  if (handsViewsCache.size > 48) {
    const first = handsViewsCache.keys().next().value;
    if (first) handsViewsCache.delete(first);
  }
  handsViewsCache.set(norm, views);
  return views;
}

/**
 * Returns a pixel-locked Wearable Manicured Nails SpriteViewMap (`threeQuarter`, `front`, `side`, `back`).
 * Back view intentionally renders NO nails (clean back of hand only).
 */
export function getWearableNailsViews(
  nailShape: NailShapeId,
  nailStyle: NailStyleId,
  skinTone?: string
): SpriteViewMap {
  const normSkin = (skinTone || '#F8D8C6').trim().toLowerCase();
  const key = `${nailShape}|${nailStyle}|${normSkin}`;
  const cached = nailsViewsCache.get(key);
  if (cached) return cached;

  const tones = getHandSkinTones(normSkin);
  const nailColors = resolveNailPalette(nailStyle, tones.skinBase);

  const views: SpriteViewMap = {
    threeQuarter: wrapDollSvgDataUrl(
      buildHandNailsGroupSvg(240, 394, 1, 'threeQuarterFar', nailShape, nailColors, tones.skinContour) +
        buildHandNailsGroupSvg(108, 400, -1, 'threeQuarterNear', nailShape, nailColors, tones.skinContour)
    ),
    front: wrapDollSvgDataUrl(
      buildHandNailsGroupSvg(106, 400, -1, 'frontPalm', nailShape, nailColors, tones.skinContour) +
        buildHandNailsGroupSvg(254, 400, 1, 'frontPalm', nailShape, nailColors, tones.skinContour)
    ),
    side: wrapDollSvgDataUrl(
      buildHandNailsGroupSvg(178, 399, 1, 'sideProfile', nailShape, nailColors, tones.skinContour)
    ),
    // Back view shows clean back of hand with ZERO nails!
    back: wrapDollSvgDataUrl(''),
  };

  if (nailsViewsCache.size > 96) {
    const first = nailsViewsCache.keys().next().value;
    if (first) nailsViewsCache.delete(first);
  }
  nailsViewsCache.set(key, views);
  return views;
}

/**
 * Also exports inline SVG markup for articulated non-classic arm poses (e.g. Peace Wave / Runway Hip)
 * so posed hands STILL render the exact same cohesive anatomy and manicure as the standing item layer.
 */
export function buildArticulatedHandMarkup(
  hx: number,
  hy: number,
  sideSign: -1 | 1,
  view: HandSideView,
  fillHex: string,
  skinTone: string | undefined,
  nailShape: NailShapeId,
  nailStyle: NailStyleId
): { handMarkup: string; nailsMarkup: string } {
  const tones = getHandSkinTones(skinTone);
  const nailColors = resolveNailPalette(nailStyle, tones.skinBase);
  return {
    handMarkup: buildSingleHandSvg(hx, hy, sideSign, view, fillHex, tones),
    nailsMarkup:
      view === 'backDorsal'
        ? ''
        : buildHandNailsGroupSvg(hx, hy, sideSign, view, nailShape, nailColors, tones.skinContour),
  };
}
