import React, { useId } from 'react';
import { getCatalogItem, getEquippedIdsForSlot } from '../game/itemEngine';
import { getWigById } from '../game/incentivesEngine';
import { AvatarLook, CatalogItem, EquippedSlots, MakeupStyle, OwnedItem } from '../game/types';

interface AvatarCanvasProps {
  look: AvatarLook;
  equipped: EquippedSlots;
  inventory: OwnedItem[];
  equippedWigId?: string;
  posing?: boolean;
  zoomPortrait?: boolean;
  size?: number;
  className?: string;
}

/**
 * Color math utilities for physically plausible 3-point studio lighting:
 * generates warm subsurface highlights, cool ambient core shadows, and rim tones
 * automatically for every skin tone, hair dye, iris shade, and garment fabric.
 */
function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [224, 180, 150];
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

const MAKEUP_PALETTES: Record<
  MakeupStyle,
  {
    blush: string;
    blushOpacity: number;
    lidColor: string;
    lidOuter: string;
    lidOpacity: number;
    lipTop: string;
    lipBottom: string;
    lipLine: string;
    wingLen: number;
    glossOpacity: number;
    highlighterOpacity: number;
  }
> = {
  natural: {
    blush: '#DC7F7B',
    blushOpacity: 0.24,
    lidColor: '#B88974',
    lidOuter: '#8E6250',
    lidOpacity: 0.26,
    lipTop: '#B9646C',
    lipBottom: '#D27D84',
    lipLine: '#7E3D44',
    wingLen: 1.6,
    glossOpacity: 0.42,
    highlighterOpacity: 0.36,
  },
  softGlam: {
    blush: '#DF748C',
    blushOpacity: 0.32,
    lidColor: '#B57A8D',
    lidOuter: '#7A465C',
    lidOpacity: 0.38,
    lipTop: '#AE4762',
    lipBottom: '#CF6983',
    lipLine: '#6D253B',
    wingLen: 3.0,
    glossOpacity: 0.62,
    highlighterOpacity: 0.56,
  },
  coquette: {
    blush: '#E977A3',
    blushOpacity: 0.42,
    lidColor: '#E59BB8',
    lidOuter: '#B86289',
    lidOpacity: 0.36,
    lipTop: '#C9517A',
    lipBottom: '#E982A5',
    lipLine: '#842E4E',
    wingLen: 2.2,
    glossOpacity: 0.72,
    highlighterOpacity: 0.65,
  },
  editorial: {
    blush: '#BC6678',
    blushOpacity: 0.28,
    lidColor: '#6D4B7A',
    lidOuter: '#3C234B',
    lidOpacity: 0.48,
    lipTop: '#7D243E',
    lipBottom: '#A63A59',
    lipLine: '#4A1021',
    wingLen: 4.4,
    glossOpacity: 0.55,
    highlighterOpacity: 0.58,
  },
  celestialStarlight: {
    blush: '#D882B6',
    blushOpacity: 0.34,
    lidColor: '#8B7AE8',
    lidOuter: '#4338CA',
    lidOpacity: 0.52,
    lipTop: '#A84784',
    lipBottom: '#D67BB3',
    lipLine: '#5E1E4A',
    wingLen: 3.6,
    glossOpacity: 0.78,
    highlighterOpacity: 0.8,
  },
  cyberGraphic: {
    blush: '#C86BA8',
    blushOpacity: 0.26,
    lidColor: '#22D3EE',
    lidOuter: '#0E7490',
    lidOpacity: 0.52,
    lipTop: '#8C3B78',
    lipBottom: '#C066AC',
    lipLine: '#4C1D4B',
    wingLen: 5.0,
    glossOpacity: 0.68,
    highlighterOpacity: 0.72,
  },
  fairyEmerald: {
    blush: '#E07E98',
    blushOpacity: 0.36,
    lidColor: '#34D399',
    lidOuter: '#047857',
    lidOpacity: 0.46,
    lipTop: '#C45A76',
    lipBottom: '#E68DA4',
    lipLine: '#7C2B42',
    wingLen: 3.2,
    glossOpacity: 0.74,
    highlighterOpacity: 0.7,
  },
  foxBronze: {
    blush: '#D97B5E',
    blushOpacity: 0.34,
    lidColor: '#C27D4E',
    lidOuter: '#78350F',
    lidOpacity: 0.48,
    lipTop: '#9E4C3E',
    lipBottom: '#C47060',
    lipLine: '#5B251C',
    wingLen: 4.2,
    glossOpacity: 0.6,
    highlighterOpacity: 0.68,
  },
};

/**
 * Realistic Painterly Editorial Fashion Model Renderer (1:7.3 human proportions):
 * Lineless soft-airbrushed subsurface skin shading, natural contrapposto runway stance,
 * anatomically proportioned eyelid-clipped radial irises, feathered hair-stroke brows,
 * light-and-shadow sculpted nose, lineless hydrated gradient lips, multi-layer silk wigs
 * with soft cast shadows, multi-stacked Auras, cradled & floor Stuffed Animals (plushies),
 * face accents, and layered couture accessories.
 */
export const AvatarCanvas: React.FC<AvatarCanvasProps> = ({
  look,
  equipped,
  inventory,
  equippedWigId = 'classic_lob',
  posing = false,
  zoomPortrait = false,
  size = 240,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const byId: Record<string, OwnedItem> = {};
  for (const it of inventory) byId[it.instanceId] = it;

  const getEquippedList = (slot: keyof EquippedSlots): CatalogItem[] => {
    const ids = getEquippedIdsForSlot(equipped, slot);
    const out: CatalogItem[] = [];
    for (const id of ids) {
      if (byId[id]) out.push(getCatalogItem(byId[id].catalogId));
    }
    return out;
  };

  const hats = getEquippedList('hat');
  const eyewears = getEquippedList('eyewear');
  const top = getEquippedList('top')[0] ?? null;
  const bottom = getEquippedList('bottom')[0] ?? null;
  const shoes = getEquippedList('shoes')[0] ?? null;
  const bags = getEquippedList('bag');
  const jewelries = getEquippedList('jewelry');
  const plushies = getEquippedList('plushie');
  const auras = getEquippedList('aura');

  const wig = getWigById(equippedWigId);
  const makeup = MAKEUP_PALETTES[look.makeupStyle ?? 'softGlam'];
  const faceAccent = look.faceAccent ?? 'none';

  // Physically shaded skin tones with warm subsurface scatter & cool ambient occlusion
  const skinBase = look.skinTone || '#EDC2A4';
  const skinHighlight = mixHex(skinBase, '#FFF9F4', 0.36);
  const skinLit = mixHex(skinBase, '#FFF2E8', 0.16);
  const skinSubsurface = mixHex(skinBase, '#D86D63', 0.2);
  const skinMidShadow = mixHex(skinBase, '#7A473E', 0.28);
  const skinCoreShadow = mixHex(skinBase, '#4A2422', 0.48);
  const skinEdge = mixHex(skinBase, '#3C1E1F', 0.55);
  const skinRim = mixHex(skinBase, '#FFFDFB', 0.52);

  // Lush multi-stop hair shading
  const isHoloWig = wig.styleIndex === 7;
  const hairHex = look.hairColor || wig.signatureColor || '#3B2523';
  const hairHighlight = mixHex(hairHex, '#FFF4ED', 0.42);
  const hairMid = mixHex(hairHex, '#26141A', 0.14);
  const hairDeep = mixHex(hairHex, '#12080E', 0.52);
  const hairRoot = mixHex(hairHex, '#0A0509', 0.68);
  const hairPrimary = isHoloWig ? `url(#av_holo_${uid})` : `url(#av_hair_main_${uid})`;
  const hairBackFill = isHoloWig ? `url(#av_holo_dark_${uid})` : `url(#av_hair_back_${uid})`;
  const hairSecondaryHex = wig.secondaryColor ?? '#E8C688';
  const hairSecondary = `url(#av_hair_sec_${uid})`;
  const browStroke = isHoloWig ? '#553D61' : mixHex(hairHex, '#1B1115', 0.38);

  // Realistic multi-ring eye palette
  const eyeHex = look.eyeColor || '#5B4636';
  const eyeLimbal = mixHex(eyeHex, '#0D0910', 0.68);
  const eyeMid = mixHex(eyeHex, '#281E24', 0.14);
  const eyeFlare = mixHex(eyeHex, '#FFECC8', 0.45);
  const lashInk = '#1C1318';

  const fillFor = (item: CatalogItem | null, fallback: string) => {
    if (!item) return fallback;
    if (item.shader === 'holographic') return `url(#av_holo_${uid})`;
    if (item.shader === 'goldLeaf') return `url(#av_gold_${uid})`;
    return item.palette.primary;
  };

  const topHex = top?.palette.primary ?? '#C86D82';
  const topLight = mixHex(topHex, '#FFF7F9', 0.25);
  const topShadow = mixHex(topHex, '#190E16', 0.44);
  const topBase = top && (top.shader === 'holographic' || top.shader === 'goldLeaf')
    ? fillFor(top, topHex)
    : `url(#av_top_grad_${uid})`;
  const topAccent = top?.palette.secondary ?? '#FAF4F2';
  const topAccentShadow = mixHex(topAccent, '#3B2830', 0.22);

  const bottomHex = bottom?.palette.primary ?? '#3B455C';
  const bottomLight = mixHex(bottomHex, '#F4F6FA', 0.2);
  const bottomShadow = mixHex(bottomHex, '#11131D', 0.48);
  const bottomBase = bottom && (bottom.shader === 'holographic' || bottom.shader === 'goldLeaf')
    ? fillFor(bottom, bottomHex)
    : `url(#av_bot_grad_${uid})`;

  const shoeHex = shoes?.palette.primary ?? '#2F252B';
  const shoeLight = mixHex(shoeHex, '#FFFFFF', 0.24);
  const shoeShadow = mixHex(shoeHex, '#0C080B', 0.52);
  const shoeBase = shoes && (shoes.shader === 'holographic' || shoes.shader === 'goldLeaf')
    ? fillFor(shoes, shoeHex)
    : `url(#av_shoe_grad_${uid})`;
  const shoeAccent = shoes?.palette.secondary ?? '#F5EFEA';

  // Camera framing: Full editorial look vs Close-Up Beauty Portrait
  const viewBox = zoomPortrait ? '74 16 172 224' : '0 0 320 560';
  const svgHeight = zoomPortrait ? Math.round(size * 1.3) : Math.round(size * 1.75);

  return (
    <svg
      width={size}
      height={svgHeight}
      viewBox={viewBox}
      className={`select-none overflow-visible transition-all duration-300 ${
        posing ? 'animate-pop-reveal' : 'animate-avatar-breathe'
      } ${className}`}
      role="img"
      aria-label="Your styled editorial fashion model"
    >
      <defs>
        {/* ============================================================ */}
        {/* PAINTERLY SOFT AIRBRUSHING & SUBTLE TEXTILE GRAIN FILTERS    */}
        {/* ============================================================ */}
        <filter id={`av_blur_xs_${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="1.1" />
        </filter>
        <filter id={`av_blur_sm_${uid}`} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="2.4" />
        </filter>
        <filter id={`av_blur_md_${uid}`} x="-45%" y="-45%" width="190%" height="190%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
        <filter id={`av_blur_lg_${uid}`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="7.5" />
        </filter>

        {/* Subtle Drop Shadow for Clothing & Accessories over Skin */}
        <filter id={`av_cast_${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="1.2" dy="2.2" stdDeviation="2.2" floodColor="#23121B" floodOpacity="0.22" />
        </filter>

        {/* Subtle Studio Rim Glow */}
        <filter id={`av_soft_glow_${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* Eye Aperture Clip Paths (keeps top of iris naturally tucked beneath upper eyelid!) */}
        <clipPath id={`av_clip_leye_${uid}`}>
          <path
            d={
              look.expression === 'cool'
                ? 'M140.2 84.4c3.4-2.1 8.4-2.2 11.4 0.3-2.6 2.8-8.1 2.7-11.4-0.3z'
                : 'M139.8 84.2c3.5-3.9 8.8-4.0 11.9 0.3-2.6 3.5-8.4 3.4-11.9-0.3z'
            }
          />
        </clipPath>
        <clipPath id={`av_clip_reye_${uid}`}>
          <path
            d={
              look.expression === 'cool'
                ? 'M168.4 84.7c3.0-2.5 8.0-2.4 11.4-0.3-3.3 3.0-8.8 3.1-11.4 0.3z'
                : 'M168.3 84.5c3.1-4.3 8.4-4.2 11.9-0.3-3.5 3.7-9.3 3.8-11.9 0.3z'
            }
          />
        </clipPath>

        {/* ============================================================ */}
        {/* 3-POINT STUDIO SKIN, HAIR, IRIS & FABRIC SHADERS             */}
        {/* ============================================================ */}
        <linearGradient id={`av_skin_cyl_${uid}`} x1="12%" y1="5%" x2="94%" y2="85%">
          <stop offset="0%" stopColor={skinHighlight} />
          <stop offset="28%" stopColor={skinLit} />
          <stop offset="60%" stopColor={skinBase} />
          <stop offset="86%" stopColor={skinMidShadow} />
          <stop offset="100%" stopColor={skinCoreShadow} />
        </linearGradient>

        <linearGradient id={`av_skin_leg_${uid}`} x1="8%" y1="0%" x2="95%" y2="25%">
          <stop offset="0%" stopColor={skinHighlight} />
          <stop offset="26%" stopColor={skinLit} />
          <stop offset="56%" stopColor={skinBase} />
          <stop offset="84%" stopColor={skinMidShadow} />
          <stop offset="96%" stopColor={skinCoreShadow} />
          <stop offset="100%" stopColor={skinMidShadow} />
        </linearGradient>

        <radialGradient id={`av_face_light_${uid}`} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor={skinHighlight} />
          <stop offset="40%" stopColor={skinLit} />
          <stop offset="72%" stopColor={skinBase} />
          <stop offset="92%" stopColor={skinMidShadow} />
          <stop offset="100%" stopColor={skinCoreShadow} />
        </radialGradient>

        {/* Warm Sclera Gradient (never cartoon-flat pure white) */}
        <linearGradient id={`av_sclera_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#D6C6C2" />
          <stop offset="32%" stopColor="#F6F1EE" />
          <stop offset="78%" stopColor="#FCF9F7" />
          <stop offset="100%" stopColor="#E7D8D4" />
        </linearGradient>

        {/* Photorealistic Layered Iris Gradient */}
        <radialGradient id={`av_iris_${uid}`} cx="50%" cy="56%" r="52%">
          <stop offset="0%" stopColor={eyeFlare} />
          <stop offset="38%" stopColor={eyeHex} />
          <stop offset="74%" stopColor={eyeMid} />
          <stop offset="92%" stopColor={eyeLimbal} />
          <stop offset="100%" stopColor="#0E0910" />
        </radialGradient>

        {/* Lip Gradients */}
        <linearGradient id={`av_lip_top_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={mixHex(makeup.lipTop, '#FFFFFF', 0.1)} />
          <stop offset="65%" stopColor={makeup.lipTop} />
          <stop offset="100%" stopColor={makeup.lipLine} />
        </linearGradient>
        <linearGradient id={`av_lip_bot_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={makeup.lipLine} />
          <stop offset="22%" stopColor={makeup.lipBottom} />
          <stop offset="68%" stopColor={mixHex(makeup.lipBottom, '#FFEBF0', 0.22)} />
          <stop offset="100%" stopColor={makeup.lipTop} />
        </linearGradient>

        {/* Hair Studio Gradients */}
        <linearGradient id={`av_hair_main_${uid}`} x1="15%" y1="0%" x2="88%" y2="100%">
          <stop offset="0%" stopColor={hairHighlight} />
          <stop offset="26%" stopColor={hairHex} />
          <stop offset="66%" stopColor={hairMid} />
          <stop offset="100%" stopColor={hairDeep} />
        </linearGradient>
        <linearGradient id={`av_hair_back_${uid}`} x1="20%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={hairMid} />
          <stop offset="55%" stopColor={hairDeep} />
          <stop offset="100%" stopColor={hairRoot} />
        </linearGradient>
        <linearGradient id={`av_hair_sec_${uid}`} x1="15%" y1="0%" x2="88%" y2="100%">
          <stop offset="0%" stopColor={mixHex(hairSecondaryHex, '#FFFDF9', 0.36)} />
          <stop offset="45%" stopColor={hairSecondaryHex} />
          <stop offset="100%" stopColor={mixHex(hairSecondaryHex, '#2D1C22', 0.45)} />
        </linearGradient>

        {/* Holographic & Brushed Gold Couture Shaders */}
        <linearGradient id={`av_holo_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5D0FE" />
          <stop offset="28%" stopColor="#A5F3FC" />
          <stop offset="54%" stopColor="#FBCFE8" />
          <stop offset="80%" stopColor="#C4B5FD" />
          <stop offset="100%" stopColor="#FEF08A" />
        </linearGradient>
        <linearGradient id={`av_holo_dark_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#C084FC" />
          <stop offset="50%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#F472B6" />
        </linearGradient>
        <linearGradient id={`av_gold_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF7D6" />
          <stop offset="32%" stopColor="#EFC05B" />
          <stop offset="70%" stopColor="#C78823" />
          <stop offset="100%" stopColor="#7C4D0E" />
        </linearGradient>

        {/* Cylindrical 3D Garment Lighting Gradients */}
        <linearGradient id={`av_top_grad_${uid}`} x1="8%" y1="6%" x2="96%" y2="82%">
          <stop offset="0%" stopColor={topLight} />
          <stop offset="34%" stopColor={topHex} />
          <stop offset="78%" stopColor={mixHex(topHex, topShadow, 0.55)} />
          <stop offset="100%" stopColor={topShadow} />
        </linearGradient>
        <linearGradient id={`av_bot_grad_${uid}`} x1="10%" y1="4%" x2="94%" y2="84%">
          <stop offset="0%" stopColor={bottomLight} />
          <stop offset="32%" stopColor={bottomHex} />
          <stop offset="78%" stopColor={mixHex(bottomHex, bottomShadow, 0.55)} />
          <stop offset="100%" stopColor={bottomShadow} />
        </linearGradient>
        <linearGradient id={`av_shoe_grad_${uid}`} x1="15%" y1="0%" x2="88%" y2="100%">
          <stop offset="0%" stopColor={shoeLight} />
          <stop offset="36%" stopColor={shoeHex} />
          <stop offset="82%" stopColor={shoeShadow} />
          <stop offset="100%" stopColor="#090609" />
        </linearGradient>

        {/* Silk Specular & Subtle Textile Patterns */}
        <linearGradient id={`av_silk_sheen_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#1A0E16" stopOpacity="0.22" />
        </linearGradient>

        <pattern id={`av_weave_${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 3h6M3 0v6" stroke="#FFFFFF" strokeWidth="0.45" opacity="0.12" />
          <path d="M0 6h6M6 0v6" stroke="#180F16" strokeWidth="0.45" opacity="0.1" />
        </pattern>
        <pattern id={`av_plaid_${uid}`} width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 6h12M6 0v12" stroke="#180F16" strokeWidth="1.2" opacity="0.2" />
          <path d="M0 2.5h12M2.5 0v12" stroke="#FFFDF9" strokeWidth="0.8" opacity="0.22" />
        </pattern>
        <pattern id={`av_rib_${uid}`} width="4" height="8" patternUnits="userSpaceOnUse">
          <line x1="1.8" y1="0" x2="1.8" y2="8" stroke="#1A1016" strokeWidth="0.7" opacity="0.14" />
          <line x1="3.1" y1="0" x2="3.1" y2="8" stroke="#FFFFFF" strokeWidth="0.5" opacity="0.12" />
        </pattern>

        {/* Realistic Grounded Studio Shadow */}
        <radialGradient id={`av_floor_ao_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1D1219" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#261821" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#261821" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* ================================================================== */}
      {/* GROUNDED EDITORIAL STUDIO CONTACT SHADOWS                          */}
      {/* ================================================================== */}
      <ellipse cx="164" cy="540" rx="74" ry="13" fill={`url(#av_floor_ao_${uid})`} />
      <ellipse cx="137" cy="536" rx="22" ry="5" fill="#1B1017" opacity="0.26" filter={`url(#av_blur_xs_${uid})`} />
      <ellipse cx="187" cy="542" rx="24" ry="5.5" fill="#1B1017" opacity="0.28" filter={`url(#av_blur_xs_${uid})`} />

      {/* ================================================================== */}
      {/* 1. MULTI-STACKED BACK AURAS (Wings / Moonlit Mist / Halo / Orbit)  */}
      {/* ================================================================== */}
      {auras.map((aura, aIdx) => {
        const key = `${aura.catalogId}_${aIdx}`;
        const primary = fillFor(aura, '#E9D5FF');
        return (
          <g key={`back_aura_${key}`} className="animate-float-slow">
            {aura.silhouetteIndex === 1 && (
              /* Luminous Gossamer Fairy Wings */
              <g opacity="0.92">
                <path d="M150 185C72 108 24 132 44 202c14 38 60 24 106 2z" fill={primary} fillOpacity="0.76" />
                <path d="M170 185c78-77 126-53 106 17-14 38-60 24-106 2z" fill={primary} fillOpacity="0.76" />
                <path d="M150 194c-44 20-62 56-34 78 20 12 34-24 34-78z" fill={aura.palette.secondary} fillOpacity="0.68" />
                <path d="M170 194c44 20 62 56 34 78-20 12-34-24-34-78z" fill={aura.palette.secondary} fillOpacity="0.68" />
                <path
                  d="M142 184C102 150 66 148 54 174M142 191c-34-12-62-6-76 12M178 184c40-34 76-36 88-10M178 191c34-12 62-6 76 12"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.3"
                  opacity="0.82"
                  strokeLinecap="round"
                  filter={`url(#av_blur_xs_${uid})`}
                />
              </g>
            )}
            {aura.silhouetteIndex === 5 && (
              /* Ethereal Moonlit Mist & Crescent Halo */
              <g>
                <ellipse cx="160" cy="245" rx="116" ry="165" fill={primary} opacity="0.18" filter={`url(#av_blur_lg_${uid})`} />
                <path d="M236 68a24 24 0 1 0 10 44 18 18 0 1 1-10-44z" fill={primary} opacity="0.88" filter={`url(#av_soft_glow_${uid})`} />
                <circle cx="80" cy="112" r="3" fill="#FFF7CC" opacity="0.85" />
                <circle cx="248" cy="148" r="2.4" fill={aura.palette.highlight} opacity="0.9" />
              </g>
            )}
            {aura.silhouetteIndex === 3 && (
              /* Celestial Starlight Orbit Ring */
              <g filter={`url(#av_soft_glow_${uid})`}>
                <ellipse
                  cx="160"
                  cy="214"
                  rx="116"
                  ry="34"
                  transform={`rotate(${-14 + aIdx * 8} 160 214)`}
                  fill="none"
                  stroke={primary}
                  strokeWidth="2.1"
                  strokeDasharray="14 8"
                  opacity="0.72"
                />
                <path d="M52 114l3.2 7.2 7.2 3.2-7.2 3.2-3.2 7.2-3.2-7.2-7.2-3.2 7.2-3.2z" fill="#FFF7CC" opacity="0.95" />
                <path d="M266 154l2.8 6 6 2.8-6 2.8-2.8 6-2.8-6-6-2.8 6-2.8z" fill={aura.palette.secondary} opacity="0.9" />
              </g>
            )}
          </g>
        );
      })}

      {/* ================================================================== */}
      {/* 2. PAINTERLY BACK HAIR VOLUMES (8 Lush Strand-Shaded Wigs)         */}
      {/* ================================================================== */}
      <g>
        {wig.styleIndex === 0 && (
          /* Classic Silky Collarbone Lob */
          <g>
            <path
              d="M122 58c-12 24-15 62-8 98 16 11 76 11 92 0 7-36 4-74-8-98-12-26-64-26-76 0z"
              fill={hairBackFill}
            />
            <path
              d="M124 88c-6 26-8 50-3 68 8 5 18 6 24 4M196 88c6 26 8 50 3 68-8 5-18 6-24 4"
              fill="none"
              stroke={hairHighlight}
              strokeWidth="1.4"
              opacity="0.28"
              strokeLinecap="round"
            />
            <path
              d="M120 112c-3 18-1 34 3 44M127 116c-2 16 0 32 3 42M199 112c3 18 1 34-3 44M193 116c2 16 0 32-3 42"
              fill="none"
              stroke={hairRoot}
              strokeWidth="1.1"
              opacity="0.52"
              strokeLinecap="round"
            />
          </g>
        )}

        {wig.styleIndex === 1 && (
          /* Sculpted Double Space Buns with Satin Scrunchies */
          <g>
            <circle cx="117" cy="40" r="22" fill={hairPrimary} />
            <circle cx="203" cy="40" r="22" fill={hairPrimary} />
            <ellipse cx="114" cy="34" rx="13" ry="7" fill={hairHighlight} opacity="0.28" filter={`url(#av_blur_xs_${uid})`} />
            <ellipse cx="200" cy="34" rx="13" ry="7" fill={hairHighlight} opacity="0.28" filter={`url(#av_blur_xs_${uid})`} />
            <path d="M104 42c6-12 18-14 26-4M190 42c6-12 18-14 26-4" fill="none" stroke={hairRoot} strokeWidth="1.2" opacity="0.45" strokeLinecap="round" />
            <path d="M121 57c6-3 11-8 14-14" stroke="#E879A3" strokeWidth="5.2" strokeLinecap="round" />
            <path d="M199 57c-6-3-11-8-14-14" stroke="#E879A3" strokeWidth="5.2" strokeLinecap="round" />
          </g>
        )}

        {wig.styleIndex === 2 && (
          /* Sharp Split-Dye Editorial Bob */
          <g>
            <path d="M123 56c-12 28-13 60 2 76h35V44h-31z" fill={hairBackFill} />
            <path d="M197 56c12 28 13 60-2 76h-35V44h31z" fill={hairSecondary} />
            <path d="M122 104c-2 12 0 22 4 28M198 104c2 12 0 22-4 28" fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.24" strokeLinecap="round" />
          </g>
        )}

        {wig.styleIndex === 3 && (
          /* High Glossy Couture Ribbon Ponytail */
          <g>
            <path
              d="M168 30c34-6 62 22 62 76 0 46-12 88-30 118-10-22-14-52-10-86 3-30-3-58-22-78z"
              fill={hairPrimary}
            />
            <path
              d="M188 52c22 30 28 76 14 134M196 68c16 28 18 68 6 112"
              fill="none"
              stroke={hairHighlight}
              strokeWidth="1.8"
              opacity="0.34"
              strokeLinecap="round"
            />
            <path
              d="M204 88c12 26 12 62 0 98M182 94c8 26 6 58-4 88"
              fill="none"
              stroke={hairRoot}
              strokeWidth="1.2"
              opacity="0.45"
              strokeLinecap="round"
            />
            {/* Silk Satin Bow */}
            <path d="M162 31l20-12 6 14-20 8zM176 34l22 5-8 14-17-12z" fill={hairSecondary} filter={`url(#av_cast_${uid})`} />
            <circle cx="171" cy="33" r="5" fill={hairSecondary} />
          </g>
        )}

        {wig.styleIndex === 4 && (
          /* Hollywood Cascading Mermaid Waves */
          <g>
            <path
              d="M120 56c-16 30-22 72-13 118 5 28-8 56 4 92 20 12 78 12 98 0 12-36-1-64 4-92 9-46 3-88-13-118-16-28-64-28-80 0z"
              fill={hairBackFill}
            />
            <path
              d="M113 128c10 22-8 44 5 74M207 128c-10 22 8 44-5 74M122 154c8 20-6 44 4 72M198 154c-8 20 6 44-4 72"
              fill="none"
              stroke={hairHighlight}
              strokeWidth="1.8"
              opacity="0.32"
              strokeLinecap="round"
            />
            <path
              d="M118 142c8 22-5 44 4 74M202 142c-8 22 5 44-4 74"
              fill="none"
              stroke={hairRoot}
              strokeWidth="1.4"
              opacity="0.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {wig.styleIndex === 5 && (
          /* Woven Twin Braids with Silk Ribbon Ties */
          <g>
            <path d="M126 92c-10 20-14 42-11 66 2 24-4 46 0 70l16 4c4-24 8-48 8-72 0-22-1-44-3-68z" fill={hairPrimary} />
            {[114, 134, 154, 174, 194, 212].map((y) => (
              <g key={`lb_${y}`}>
                <path d={`M116 ${y}c6 4.5 11 4.5 16 0`} fill="none" stroke={hairRoot} strokeWidth="1.4" opacity="0.6" />
                <path d={`M117 ${y + 5.5}c5 4 10 4 14 0`} fill="none" stroke={hairHighlight} strokeWidth="1.1" opacity="0.32" />
              </g>
            ))}
            <rect x="115" y="218" width="16" height="5.5" rx="2.5" fill={hairSecondary} />

            <path d="M194 92c10 20 14 42 11 66-2 24 4 46 0 70l-16 4c-4-24-8-48-8-72 0-22 1-44 3-68z" fill={hairPrimary} />
            {[114, 134, 154, 174, 194, 212].map((y) => (
              <g key={`rb_${y}`}>
                <path d={`M188 ${y}c6 4.5 11 4.5 16 0`} fill="none" stroke={hairRoot} strokeWidth="1.4" opacity="0.6" />
                <path d={`M189 ${y + 5.5}c5 4 10 4 14 0`} fill="none" stroke={hairHighlight} strokeWidth="1.1" opacity="0.32" />
              </g>
            ))}
            <rect x="189" y="218" width="16" height="5.5" rx="2.5" fill={hairSecondary} />
          </g>
        )}

        {wig.styleIndex === 6 && (
          /* Sleek Hime Princess Cut Curtain */
          <g>
            <path d="M119 56l-11 190c20 11 84 11 104 0l-11-190c-12-26-70-26-82 0z" fill={hairBackFill} />
            <path d="M118 142l-4 86M202 142l4 86M126 160l-2 72M194 160l2 72" stroke={hairHighlight} strokeWidth="1.5" opacity="0.24" strokeLinecap="round" />
          </g>
        )}

        {wig.styleIndex === 7 && (
          /* Celestial Prism Waist-Length Flowing Waves */
          <g>
            <path
              d="M116 54c-20 34-26 84-16 138 6 32-6 62 8 102 24 14 80 14 104 0 14-40 2-70 8-102 10-54 4-104-16-138-18-30-70-30-88 0z"
              fill={hairBackFill}
            />
            <path d="M111 132c12 24-8 48 5 88M209 132c-12 24 8 48-5 88" fill="none" stroke="#FFFFFF" strokeWidth="2.2" opacity="0.52" strokeLinecap="round" filter={`url(#av_blur_xs_${uid})`} />
          </g>
        )}
      </g>

      {/* ================================================================== */}
      {/* 3. REALISTIC ANATOMICAL LEGS (CONTRAPPOSTO RUNWAY STANCE)          */}
      {/* ================================================================== */}
      <g>
        {/* Weight-Bearing Left Leg (Viewer's Left: organic thigh -> sculpted knee -> calf -> ankle) */}
        <path
          d="M126 276c-4 34-6 74-5 106 0 16 1 30 3 44 2 22 3 46 3 72h18c3-24 5-46 8-70 2-14 4-28 4-44 0-32 1-72 2-108z"
          fill={`url(#av_skin_leg_${uid})`}
        />
        {/* Soft Sunlit Left-Edge Highlight + Inner Thigh Shadow on Left Leg */}
        <path
          d="M127 294c-3 34-4 72-3 102 1 28 3 56 4 86"
          fill="none"
          stroke={skinRim}
          strokeWidth="2.4"
          opacity="0.48"
          strokeLinecap="round"
          filter={`url(#av_blur_xs_${uid})`}
        />
        <path
          d="M150 286c0 34-2 72-4 104-2 26-4 54-6 88"
          fill="none"
          stroke={skinCoreShadow}
          strokeWidth="4.2"
          opacity="0.26"
          filter={`url(#av_blur_sm_${uid})`}
        />

        {/* Relaxed Stepped-Forward Right Leg (Viewer's Right: subtle natural outward turn) */}
        <path
          d="M159 276c5 34 11 72 15 104 3 16 4 30 4 44 0 22 0 48 1 78h19c2-26 4-50 5-76 1-14 0-30-2-46-4-34-8-70-12-104z"
          fill={`url(#av_skin_leg_${uid})`}
        />
        <path
          d="M196 292c4 34 7 70 8 100 0 28-1 56-3 88"
          fill="none"
          stroke={skinCoreShadow}
          strokeWidth="4.5"
          opacity="0.3"
          filter={`url(#av_blur_sm_${uid})`}
        />
        <path
          d="M167 302c4 30 8 64 11 94 2 24 2 52 2 84"
          fill="none"
          stroke={skinHighlight}
          strokeWidth="2.8"
          opacity="0.4"
          filter={`url(#av_blur_sm_${uid})`}
        />

        {/* Soft Cast Shadow of Skirt/Shorts Hem onto Upper Thighs */}
        <path
          d="M122 332c16 4 28 4 34 0v14c-10 4-24 4-35 0zM164 332c14 4 26 4 34 0l2 14c-10 4-24 4-34 0z"
          fill={skinCoreShadow}
          opacity="0.32"
          filter={`url(#av_blur_sm_${uid})`}
        />

        {/* Realistic Subtle Knee & Patella Airbrushing (Zero Cartoon Lines) */}
        <ellipse cx="137" cy="396" rx="7.5" ry="6" fill={skinHighlight} opacity="0.34" filter={`url(#av_blur_sm_${uid})`} />
        <path d="M131 404c4 2.8 9 2.8 13 0" fill="none" stroke={skinMidShadow} strokeWidth="2.2" opacity="0.45" filter={`url(#av_blur_xs_${uid})`} />
        <ellipse cx="187" cy="400" rx="7.5" ry="6" fill={skinHighlight} opacity="0.34" filter={`url(#av_blur_sm_${uid})`} />
        <path d="M181 408c4 2.8 9 2.8 13 0" fill="none" stroke={skinMidShadow} strokeWidth="2.2" opacity="0.45" filter={`url(#av_blur_xs_${uid})`} />
        {/* Warm Subsurface Knee Tint */}
        <ellipse cx="137" cy="400" rx="8" ry="4.5" fill={skinSubsurface} opacity="0.16" filter={`url(#av_blur_sm_${uid})`} />
        <ellipse cx="187" cy="404" rx="8" ry="4.5" fill={skinSubsurface} opacity="0.16" filter={`url(#av_blur_sm_${uid})`} />

        {/* Soft Fine-Ribbed Boutique Anklet Socks */}
        <path d="M126 468c6-2 15-2 20 0l-1 28h-19z" fill="#FAF6F3" />
        <path d="M126 468c6-2 15-2 20 0l-1 28h-19z" fill={`url(#av_rib_${uid})`} />
        <path d="M126 468c6-2 15-2 20 0l-1 28h-19z" fill={`url(#av_silk_sheen_${uid})`} opacity="0.55" />

        <path d="M178 472c6-2 15-2 21 0l1 28h-21z" fill="#FAF6F3" />
        <path d="M178 472c6-2 15-2 21 0l1 28h-21z" fill={`url(#av_rib_${uid})`} />
        <path d="M178 472c6-2 15-2 21 0l1 28h-21z" fill={`url(#av_silk_sheen_${uid})`} opacity="0.55" />
      </g>

      {/* ================================================================== */}
      {/* 4. SCULPTED 3/4 PERSPECTIVE FOOTWEAR (LINELESS LUXURY FINISH)      */}
      {/* ================================================================== */}
      <g>
        {shoes && shoes.silhouetteIndex === 2 ? (
          /* Patent Leather Sculpted Mary Janes with Gold Buckle & Specular Gloss */
          <g>
            {/* Left Shoe (subtle front-3/4 perspective) */}
            <path
              d="M125 492c5 3 15 3 21 0l2 26c1 10-2 17-12 18h-18c-9 0-12-7-8-14l15-30z"
              fill={shoeBase}
            />
            <path d="M123 503h24" stroke={shoeHex} strokeWidth="4" strokeLinecap="round" />
            <rect x="125" y="500.5" width="5" height="5" rx="1" fill={`url(#av_gold_${uid})`} />
            <path d="M111 528h37c2 0 1 8-4 8h-30c-5 0-5-8-3-8z" fill="#181217" />
            <path d="M118 518c5-5 12-5 17-2" fill="none" stroke="#FFFFFF" strokeWidth="2.2" opacity="0.48" strokeLinecap="round" filter={`url(#av_blur_xs_${uid})`} />

            {/* Right Shoe (gracefully turned outward 3/4) */}
            <path
              d="M178 496c6 3 16 3 21 0l14 28c4 7 1 15-9 16h-22c-9-1-11-9-9-17l5-27z"
              fill={shoeBase}
            />
            <path d="M176 508h25" stroke={shoeHex} strokeWidth="4" strokeLinecap="round" />
            <rect x="195" y="505.5" width="5" height="5" rx="1" fill={`url(#av_gold_${uid})`} />
            <path d="M174 532h40c2 0 1 8-4 8h-33c-5 0-5-8-3-8z" fill="#181217" />
            <path d="M204 522c-5-5-12-5-17-2" fill="none" stroke="#FFFFFF" strokeWidth="2.2" opacity="0.48" strokeLinecap="round" filter={`url(#av_blur_xs_${uid})`} />
          </g>
        ) : (
          /* Sculpted Designer Platform Boots / Chunky Luxury Sneakers */
          <g>
            {/* Left Boot / Sneaker */}
            <path
              d="M124 484c6 2 16 2 22 0l3 30c1 8 0 16-8 18h-23c-10 0-12-8-8-15l14-33z"
              fill={shoeBase}
            />
            <path d="M112 515c9-5 20-3 30 3l2 10h-34z" fill={shoeAccent} opacity="0.92" />
            <path
              d="M107 526h42c2 0 2 11-4 11h-34c-6 0-6-11-4-11z"
              fill={shoes && (shoes.rarity === 'epic' || shoes.rarity === 'mythic') ? '#D1FAE5' : '#FAF7F5'}
            />
            <path d="M111 534h34" stroke="#2D232A" strokeWidth="1.2" opacity="0.35" />
            <path d="M125 496l14 2M122 503l14 2M119 510l13 2" stroke="#FFFDFB" strokeWidth="1.8" strokeLinecap="round" opacity="0.88" />
            <path d="M121 493c-3 8-6 16-7 23" fill="none" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.28" filter={`url(#av_blur_xs_${uid})`} />

            {/* Right Boot / Sneaker */}
            <path
              d="M177 488c6 2 16 2 22 0l15 34c4 7 2 16-8 16h-25c-9-2-10-10-8-18l4-32z"
              fill={shoeBase}
            />
            <path d="M210 520c-10-5-20-3-30 3l-2 10h34z" fill={shoeAccent} opacity="0.92" />
            <path
              d="M173 531h44c2 0 1 11-5 11h-35c-6 0-6-11-4-11z"
              fill={shoes && (shoes.rarity === 'epic' || shoes.rarity === 'mythic') ? '#D1FAE5' : '#FAF7F5'}
            />
            <path d="M177 539h35" stroke="#2D232A" strokeWidth="1.2" opacity="0.35" />
            <path d="M182 502l14-2M185 509l14-2M188 516l13-2" stroke="#FFFDFB" strokeWidth="1.8" strokeLinecap="round" opacity="0.88" />
            <path d="M201 498c3 8 6 16 7 23" fill="none" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.28" filter={`url(#av_blur_xs_${uid})`} />
          </g>
        )}
      </g>

      {/* ================================================================== */}
      {/* 5. TAILORED DRAPED BOTTOMS (PLEATED SKIRT / DENIM CARGOS / SHORTS) */}
      {/* ================================================================== */}
      <g filter={`url(#av_cast_${uid})`}>
        {!bottom || bottom.silhouetteIndex === 0 || bottom.silhouetteIndex === 5 ? (
          /* High-Waist Sculpted Knife-Pleated Couture Mini Skirt */
          <g>
            <path
              d="M132 246c18 2 40 2 56 0l22 90c-22 8-78 8-100 0l22-90z"
              fill={bottomBase}
            />
            {bottom && bottom.pattern !== 'solid' && (
              <path d="M132 246c18 2 40 2 56 0l22 90c-22 8-78 8-100 0l22-90z" fill={`url(#av_plaid_${uid})`} />
            )}
            <path d="M132 246c18 2 40 2 56 0l22 90c-22 8-78 8-100 0l22-90z" fill={`url(#av_weave_${uid})`} />
            {/* Realistic Soft-Blended Pleat Depth & Ridge Highlights */}
            <path d="M139 250l-12 86h9l7-86z" fill={bottomShadow} opacity="0.38" filter={`url(#av_blur_xs_${uid})`} />
            <path d="M156 251l-3 87h10l-2-87z" fill={bottomShadow} opacity="0.34" filter={`url(#av_blur_xs_${uid})`} />
            <path d="M174 250l8 86h10l-12-86z" fill={bottomShadow} opacity="0.42" filter={`url(#av_blur_xs_${uid})`} />
            <path d="M134 252l-12 82M151 252l-3 84M168 252l4 84M186 252l12 82" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.22" strokeLinecap="round" />
            {/* Tailored Belt Waistband + Brushed Gold Buckle */}
            <path d="M131 240c18 2 40 2 58 0l2 11c-20 2-42 2-62 0z" fill={bottom?.palette.accent ?? '#241B22'} />
            <rect x="155" y="241.5" width="11" height="8" rx="1.5" fill={`url(#av_gold_${uid})`} />
            {bottom?.silhouetteIndex === 5 && (
              <path d="M112 335c8 5 14 0 22 4s14-2 22 2 14-2 22 2 16-3 30-8" fill="none" stroke="#FFFDFB" strokeWidth="2.4" opacity="0.82" strokeLinecap="round" />
            )}
          </g>
        ) : bottom.silhouetteIndex === 3 ? (
          /* High-Waist Tailored Streetwear Shorts */
          <g>
            <path
              d="M131 244c18 2 40 2 58 0l15 80h-38l-6-22-6 22h-38l15-80z"
              fill={bottomBase}
            />
            {bottom.pattern !== 'solid' && (
              <path d="M131 244c18 2 40 2 58 0l15 80h-38l-6-22-6 22h-38l15-80z" fill={`url(#av_plaid_${uid})`} />
            )}
            <path d="M131 244c18 2 40 2 58 0l15 80h-38l-6-22-6 22h-38l15-80z" fill={`url(#av_weave_${uid})`} />
            <path d="M131 240c18 2 40 2 58 0l1 10c-20 2-40 2-60 0z" fill={bottom.palette.accent} />
            <circle cx="160" cy="245" r="2.4" fill={`url(#av_gold_${uid})`} />
            <path d="M160 250v36" stroke={bottomShadow} strokeWidth="1.2" opacity="0.55" />
          </g>
        ) : (
          /* Wide-Leg Tailored Denim / Cargo Trousers with Natural Knee Drape */
          <g>
            <path
              d="M131 244c18 2 40 2 58 0l14 82 4 166h-32l-13-144-11 144h-32l4-166 8-82z"
              fill={bottomBase}
            />
            <path
              d="M131 244c18 2 40 2 58 0l14 82 4 166h-32l-13-144-11 144h-32l4-166 8-82z"
              fill={`url(#av_weave_${uid})`}
            />
            {/* Realistic Denim Whiskering & Thigh Sunlit Wash */}
            <ellipse cx="141" cy="316" rx="10" ry="34" fill="#FFFFFF" opacity="0.13" filter={`url(#av_blur_md_${uid})`} />
            <ellipse cx="182" cy="316" rx="10" ry="34" fill="#FFFFFF" opacity="0.11" filter={`url(#av_blur_md_${uid})`} />
            <path d="M126 398c8 4 16 4 24-1M174 402c8 4 16 4 24-1" fill="none" stroke={bottomShadow} strokeWidth="2.4" opacity="0.48" filter={`url(#av_blur_xs_${uid})`} />
            {/* Waistband, Gold Buckle & Silver Hip Chain */}
            <path d="M131 240c18 2 40 2 58 0l1 10c-20 2-40 2-60 0z" fill={bottom.palette.accent} />
            <rect x="155" y="241" width="10" height="8" rx="1.5" fill={`url(#av_gold_${uid})`} />
            <path d="M136 250c-3 14 2 28 15 30" fill="none" stroke="#E2E8F0" strokeWidth="1.7" strokeDasharray="2.5 2" strokeLinecap="round" />
            {/* Sculpted Cargo Side Pockets */}
            <path d="M121 312h16v32h-17z" fill={bottomShadow} opacity="0.28" />
            <path d="M121 312h16v7h-16z" fill={bottomShadow} opacity="0.45" />
            <path d="M185 314h16l1 32h-17z" fill={bottomShadow} opacity="0.28" />
            <path d="M185 314h16v7h-16z" fill={bottomShadow} opacity="0.45" />
          </g>
        )}
      </g>

      {/* ================================================================== */}
      {/* 6. ANATOMICAL NECK, CLAVICLES, SHOULDERS, GRACEFUL ARMS & TOP      */}
      {/* ================================================================== */}
      <g>
        {/* Sculpted Neck with Trapezius Slope into Realistic Shoulders */}
        <path
          d="M148 112c2 14 2 22-4 28-10 7-26 9-36 16l6 24h92l6-24c-10-7-26-9-36-16-6-6-6-14-4-28z"
          fill={`url(#av_skin_cyl_${uid})`}
        />
        {/* Realistic Chin Cast Shadow onto Upper Neck */}
        <path
          d="M147 112c7 11 19 11 26 0v14c-8 6-18 6-26 0z"
          fill={skinCoreShadow}
          opacity="0.42"
          filter={`url(#av_blur_sm_${uid})`}
        />
        {/* Delicate Sternocleidomastoid Tendon & Clavicle Modeling */}
        <path d="M152 124c1 9 4 16 7 22M168 124c-1 9-4 16-7 22" fill="none" stroke={skinMidShadow} strokeWidth="1.6" opacity="0.34" filter={`url(#av_blur_xs_${uid})`} />
        <path d="M128 152c10 3 19 3 26 0M166 152c7 3 16 3 26 0" fill="none" stroke={skinMidShadow} strokeWidth="1.8" opacity="0.45" filter={`url(#av_blur_xs_${uid})`} />
        <path d="M130 150c8 2 16 2 22 0M168 150c6 2 14 2 22 0" fill="none" stroke={skinHighlight} strokeWidth="1.6" opacity="0.62" filter={`url(#av_blur_xs_${uid})`} />
        <ellipse cx="160" cy="153" rx="4" ry="2.2" fill={skinCoreShadow} opacity="0.22" filter={`url(#av_blur_xs_${uid})`} />

        {/* Graceful Asymmetric Fashion Arms & Slender Articulated Hands */}
        {posing ? (
          <>
            {/* Editorial Runway Pose: Left Hand on Hip, Right Arm Expressive */}
            <path
              d="M114 155c-18 16-24 44-16 68l22 20 11-11-14-14c-3-12 2-26 10-38z"
              fill={topBase}
            />
            <path
              d="M206 155c24-12 40-34 38-60-4-12-16-8-26 14l-14 20z"
              fill={topBase}
            />
            {/* Slender Expressive Posed Hand */}
            <path
              d="M236 86c3-8 12-7 13 2 1 8-4 14-10 14-5 0-7-8-3-16z"
              fill={`url(#av_skin_cyl_${uid})`}
            />
          </>
        ) : (
          <>
            {/* Left Sleeve (relaxed graceful drape down left side) */}
            <path
              d="M114 154c-14 24-19 64-15 104l18 2c2-30 6-60 13-84z"
              fill={topBase}
            />
            <path d="M114 154c-14 24-19 64-15 104l18 2c2-30 6-60 13-84z" fill={`url(#av_weave_${uid})`} />
            <path d="M104 202c5 2 9 2 13 0M103 220c4 2 9 2 13 0" fill="none" stroke={topShadow} strokeWidth="2" opacity="0.34" filter={`url(#av_blur_xs_${uid})`} />
            <rect x="98" y="250" width="20" height="9" rx="3" fill={topAccent} />

            {/* Right Sleeve (subtly angled inward toward hip in editorial contrapposto) */}
            <path
              d="M206 154c14 24 21 56 15 92l-18 10-9-11 10-9c2-20-3-42-11-60z"
              fill={topBase}
            />
            <path d="M206 154c14 24 21 56 15 92l-18 10-9-11 10-9c2-20-3-42-11-60z" fill={`url(#av_weave_${uid})`} />
            <path d="M206 202c4-2 9-2 13 0" fill="none" stroke={topShadow} strokeWidth="2" opacity="0.34" filter={`url(#av_blur_xs_${uid})`} />

            {/* Slender Sculpted Left Hand with Delicate Fingers */}
            <path
              d="M100 259c-2 10 0 22 4.5 26 1.8 1.5 3.6 0.2 4.2-2.6 0.7 2.4 2.6 2.6 3.5-0.2 1.2-3.6 1.6-12 1.6-22z"
              fill={`url(#av_skin_cyl_${uid})`}
            />
            <path d="M105 272v9M109 271v8" stroke={skinMidShadow} strokeWidth="0.9" opacity="0.5" strokeLinecap="round" />

            {/* Graceful Right Hand Resting Lightly Near Hip */}
            <path
              d="M201 247c-6 4-12 10-12 16 0 4 4 5 7 2 1 3 4 3 6 0 3-4 6-10 8-15z"
              fill={`url(#av_skin_cyl_${uid})`}
            />
          </>
        )}

        {/* Contoured Feminine Editorial Torso Garment (Bust & Waist Tailoring) */}
        <path
          d="M114 152c14-7 78-7 92 0l4 42c-2 16-9 34-14 52h-72c-5-18-12-36-14-52l4-42z"
          fill={topBase}
          filter={`url(#av_cast_${uid})`}
        />
        {top && top.pattern !== 'solid' && (
          <path d="M114 152c14-7 78-7 92 0l4 42c-2 16-9 34-14 52h-72c-5-18-12-36-14-52l4-42z" fill={`url(#av_plaid_${uid})`} />
        )}
        <path d="M114 152c14-7 78-7 92 0l4 42c-2 16-9 34-14 52h-72c-5-18-12-36-14-52l4-42z" fill={`url(#av_weave_${uid})`} />

        {/* Realistic 3D Bust Contour & Waist Drapery Shading */}
        <ellipse cx="141" cy="184" rx="14" ry="10" fill="#FFFFFF" opacity="0.16" filter={`url(#av_blur_md_${uid})`} />
        <ellipse cx="177" cy="184" rx="14" ry="10" fill="#FFFFFF" opacity="0.11" filter={`url(#av_blur_md_${uid})`} />
        <path
          d="M126 196c11 6 22 6 34 0 12 6 23 6 34 0"
          fill="none"
          stroke={topShadow}
          strokeWidth="3.5"
          opacity="0.32"
          filter={`url(#av_blur_sm_${uid})`}
        />
        <path
          d="M128 228c10 4 22 4 32 1 10 3 22 3 32-1"
          fill="none"
          stroke={topShadow}
          strokeWidth="2.8"
          opacity="0.3"
          filter={`url(#av_blur_xs_${uid})`}
        />

        {/* Silhouette-Specific Tailoring Details */}
        {!top || top.silhouetteIndex === 1 || top.silhouetteIndex === 4 ? (
          /* Layered Luxury Jacket with Ribbed Knit Shell & Tailored Lapels */
          <g>
            <path d="M141 150h38l2 96h-42l2-96z" fill={topAccent} />
            <path d="M141 150h38l2 96h-42l2-96z" fill={`url(#av_rib_${uid})`} />
            <path d="M141 150h38l2 96h-42l2-96z" fill={`url(#av_silk_sheen_${uid})`} opacity="0.45" />
            {/* Open Scoop Décolletage Window */}
            <path d="M142 149c7 15 29 15 36 0z" fill={`url(#av_skin_cyl_${uid})`} />
            {/* Sculpted Jacket Lapels with Cast Shadow */}
            <path d="M132 149l13 40-19 7-5-43z" fill={topBase} filter={`url(#av_cast_${uid})`} />
            <path d="M188 149l-13 40 19 7 5-43z" fill={topBase} filter={`url(#av_cast_${uid})`} />
            {/* Brushed Gold Hardware Buttons & Woven Label */}
            <circle cx="131" cy="178" r="2.8" fill={`url(#av_gold_${uid})`} />
            <circle cx="189" cy="178" r="2.8" fill={`url(#av_gold_${uid})`} />
            <circle cx="132" cy="204" r="2.6" fill={`url(#av_gold_${uid})`} />
            <circle cx="188" cy="204" r="2.6" fill={`url(#av_gold_${uid})`} />
            <path d="M126 240h68" stroke={topShadow} strokeWidth="0.9" strokeDasharray="3 2.5" opacity="0.42" />
          </g>
        ) : top.silhouetteIndex === 2 ? (
          /* Fitted Boutique Cardigan with Pearl Buttons */
          <g>
            <path d="M138 148c7 18 37 18 44 0l-6 18h-32z" fill={`url(#av_skin_cyl_${uid})`} />
            <path d="M113 184l47 20 47-20v15l-47 20-47-20z" fill={top.palette.secondary} opacity="0.92" />
            <line x1="160" y1="166" x2="160" y2="246" stroke={topShadow} strokeWidth="1.5" opacity="0.55" />
            {[176, 194, 212, 230].map((by) => (
              <g key={by}>
                <circle cx="160" cy={by} r="2.6" fill="#FFFDF8" />
                <circle cx="159.3" cy={by - 0.7} r="0.9" fill="#FFFFFF" />
              </g>
            ))}
          </g>
        ) : (
          /* Draped Cashmere Knit / Studio Graphic Tee */
          <g>
            <path d="M140 148c7 13 33 13 40 0z" fill={`url(#av_skin_cyl_${uid})`} />
            <path d="M139 149c8 14 34 14 42 0" fill="none" stroke={topAccentShadow} strokeWidth="3.2" strokeLinecap="round" opacity="0.65" />
            <rect x="142" y="176" width="36" height="28" rx="4" fill={top.palette.secondary} opacity="0.88" />
            <path d="M160 181l2.8 6 6.4.7-4.8 4.4 1.2 6.2-5.6-3-5.6 3 1.2-6.2-4.8-4.4 6.4-.7z" fill={top.palette.highlight} />
            <rect x="124" y="238" width="72" height="8" rx="2" fill={topShadow} opacity="0.22" />
          </g>
        )}
      </g>

      {/* ================================================================== */}
      {/* 7. LAYERED FINE JEWELRY (MULTI-EQUIP CHOKERS, CHAINS & CHARMS)     */}
      {/* ================================================================== */}
      {jewelries.map((jewelry, jIdx) => (
        <g key={`jewel_${jewelry.catalogId}_${jIdx}`} transform={`translate(0, ${jIdx * 5})`} filter={`url(#av_cast_${uid})`}>
          {jewelry.silhouetteIndex === 0 ? (
            <g>
              {[145, 150.5, 156, 161.5, 167, 172.5, 176].map((px, idx) => {
                const py = 143 + Math.sin((idx / 6) * Math.PI) * 8.5;
                return (
                  <g key={px}>
                    <circle cx={px} cy={py} r="2.6" fill="#FAF6F0" />
                    <circle cx={px - 0.7} cy={py - 0.7} r="1.0" fill="#FFFFFF" />
                  </g>
                );
              })}
              <path d="M160 152l4 6-4 6-4-6z" fill={fillFor(jewelry, '#F472B6')} />
              <path d="M159 155l1.5 2.5" stroke="#FFFFFF" strokeWidth="1" opacity="0.9" strokeLinecap="round" />
            </g>
          ) : jewelry.silhouetteIndex === 5 ? (
            <g>
              <path d="M144 142c8 18 24 18 32 0" fill="none" stroke={`url(#av_gold_${uid})`} strokeWidth="1.6" strokeLinecap="round" />
              <g transform="translate(152, 154)">
                <rect x="0" y="0" width="16" height="22" rx="3" fill="#9D7EC4" />
                <rect x="3" y="3" width="10" height="8" rx="1" fill="#C4CC8B" />
                <circle cx="11" cy="16" r="1.4" fill="#F43F5E" />
              </g>
            </g>
          ) : (
            <g>
              <path d="M143 142c9 18 25 18 34 0" fill="none" stroke={`url(#av_gold_${uid})`} strokeWidth="1.8" strokeLinecap="round" />
              <path d="M160 155l4.8 7-4.8 7-4.8-7z" fill={fillFor(jewelry, '#FBBF24')} />
              <path d="M158.5 159l1.8 3" stroke="#FFFFFF" strokeWidth="1.1" opacity="0.9" strokeLinecap="round" />
            </g>
          )}
        </g>
      ))}

      {/* ================================================================== */}
      {/* 8. MULTI-EQUIP DESIGNER BAGS (CROSSBODY + SHOULDER TOTE)           */}
      {/* ================================================================== */}
      {bags.map((bag, bIdx) => {
        const isSecond = bIdx % 2 === 1;
        return (
          <g key={`bag_${bag.catalogId}_${bIdx}`} filter={`url(#av_cast_${uid})`}>
            {isSecond ? (
              <path d="M196 152L108 264" stroke={bag.palette.accent} strokeWidth="3.6" strokeLinecap="round" />
            ) : (
              <>
                <path d="M124 152L204 268" stroke={bag.palette.accent} strokeWidth="3.8" strokeLinecap="round" />
                <path d="M124 152L204 268" stroke="#F6D167" strokeWidth="1.1" strokeDasharray="3 3.5" />
              </>
            )}
            <g transform={isSecond ? `translate(${76 - (bIdx - 1) * 4}, ${252 + (bIdx - 1) * 6})` : `translate(${190 + bIdx * 4}, ${256 + bIdx * 6})`}>
              <rect
                x="0"
                y="0"
                width="40"
                height="36"
                rx="8"
                fill={bag.silhouetteIndex === 4 ? '#F8FAFC' : fillFor(bag, '#C85A82')}
              />
              <rect x="0" y="0" width="40" height="36" rx="8" fill={`url(#av_silk_sheen_${uid})`} />
              {bag.silhouetteIndex === 4 ? (
                <>
                  <rect x="4" y="4" width="32" height="28" rx="5" fill="#EEF2FF" />
                  <circle cx="13" cy="15" r="4.2" fill="#FFFDFB" />
                  <circle cx="27" cy="16" r="3.8" fill="#F472B6" />
                  <rect x="15" y="22" width="12" height="5" rx="1.6" fill="#A78BFA" />
                </>
              ) : (
                <>
                  <path d="M0 12c14 5 26 5 40 0" fill="none" stroke="#1E141A" strokeWidth="1.2" opacity="0.35" />
                  <rect x="15" y="10" width="10" height="7" rx="1.8" fill={`url(#av_gold_${uid})`} />
                  <path d="M6 21l7 7M16 21l7 7M26 21l7 7M13 21l-7 7M23 21l-7 7M33 21l-7 7" stroke="#1E141A" strokeWidth="0.65" opacity="0.18" />
                </>
              )}
            </g>
          </g>
        );
      })}

      {/* ================================================================== */}
      {/* 9. PHOTOREALISTIC PAINTERLY FACE, SCULPTED FEATURES & MAKEUP       */}
      {/* ================================================================== */}
      <g>
        {/* Sculpted Anatomical Ears with Warm Subsurface & Pearl Drop Earrings */}
        <path d="M132 84c-3.5 0-5.2 4.5-4.4 10.5 0.6 4.5 2.6 7.5 5 6.8z" fill={`url(#av_face_light_${uid})`} />
        <path d="M131 87c-1.8 2.4-1.8 5.6 0 7.6" fill="none" stroke={skinMidShadow} strokeWidth="1.2" opacity="0.6" strokeLinecap="round" />
        <circle cx="130.6" cy="102.5" r="2.4" fill="none" stroke={`url(#av_gold_${uid})`} strokeWidth="1.3" />
        <circle cx="130.6" cy="105.8" r="1.9" fill="#FAF6F0" />

        <path d="M188 84c3.5 0 5.2 4.5 4.4 10.5-0.6 4.5-2.6 7.5-5 6.8z" fill={`url(#av_face_light_${uid})`} />
        <path d="M189 87c1.8 2.4 1.8 5.6 0 7.6" fill="none" stroke={skinMidShadow} strokeWidth="1.2" opacity="0.6" strokeLinecap="round" />
        <circle cx="189.4" cy="102.5" r="2.4" fill="none" stroke={`url(#av_gold_${uid})`} strokeWidth="1.3" />
        <circle cx="189.4" cy="105.8" r="1.9" fill="#FAF6F0" />

        {/* Graceful Realistic Oval-Heart Facial Structure (ZERO Cartoon Outline!) */}
        <path
          d="M132 68c0-20 12.2-31 28-31s28 11 28 31v15c0 15.5-7.2 27.5-18.8 34.5-5.6 3.4-12.8 3.4-18.4 0C139.2 110.5 132 98.5 132 83V68z"
          fill={`url(#av_face_light_${uid})`}
          stroke={skinEdge}
          strokeWidth="0.65"
          strokeOpacity="0.28"
        />

        {/* Soft Sculpted Cheekbone & Right-Jaw Contour Shading (3D Facial Planes) */}
        <path
          d="M174 56c8 4 14 13 14 27v1c0 14-6.4 25-16.5 31.8-2.6 1.7-5.6 2.6-8.2 2.6 9.5-7.2 13.8-18.2 13.8-33.5V66c0-4.2-1.1-7.4-3.1-10z"
          fill={skinCoreShadow}
          opacity="0.24"
          filter={`url(#av_blur_sm_${uid})`}
        />
        {/* Subtle Left-Side Warm Studio Rim Highlight on Cheekbone & Jaw */}
        <path
          d="M134 78c0 14 5.5 25 14.5 32"
          fill="none"
          stroke={skinRim}
          strokeWidth="1.8"
          opacity="0.45"
          strokeLinecap="round"
          filter={`url(#av_blur_xs_${uid})`}
        />
        {/* Soft Subsurface Cheek Hollow Contour */}
        <ellipse cx="139" cy="100" rx="6" ry="9" fill={skinMidShadow} opacity="0.16" filter={`url(#av_blur_md_${uid})`} />
        <ellipse cx="181" cy="100" rx="6" ry="9" fill={skinMidShadow} opacity="0.22" filter={`url(#av_blur_md_${uid})`} />

        {/* Airbrushed Diffused Cheek & Nose-Tip Blush */}
        <ellipse cx="143" cy="95" rx="9.5" ry="5.5" fill={makeup.blush} opacity={makeup.blushOpacity} filter={`url(#av_blur_md_${uid})`} />
        <ellipse cx="177" cy="95" rx="9.5" ry="5.5" fill={makeup.blush} opacity={makeup.blushOpacity} filter={`url(#av_blur_md_${uid})`} />
        <ellipse cx="160" cy="95" rx="4.5" ry="2.2" fill={makeup.blush} opacity={makeup.blushOpacity * 0.45} filter={`url(#av_blur_sm_${uid})`} />

        {/* Editorial Dewy Studio Highlighter (Cheekbones, Forehead Center, Cupid's Bow, Chin) */}
        <ellipse cx="158" cy="65" rx="11" ry="6" fill="#FFFFFF" opacity={makeup.highlighterOpacity * 0.34} filter={`url(#av_blur_md_${uid})`} />
        <ellipse cx="141" cy="90.5" rx="5" ry="2" fill="#FFFFFF" opacity={makeup.highlighterOpacity * 0.65} filter={`url(#av_blur_sm_${uid})`} />
        <ellipse cx="179" cy="90.5" rx="5" ry="2" fill="#FFFFFF" opacity={makeup.highlighterOpacity * 0.48} filter={`url(#av_blur_sm_${uid})`} />
        <ellipse cx="160" cy="115.5" rx="4.5" ry="2" fill="#FFFFFF" opacity={makeup.highlighterOpacity * 0.42} filter={`url(#av_blur_sm_${uid})`} />

        {/* ============================================================ */}
        {/* REALISTIC ORBITAL EYE SOCKETS, EYESHADOW & FEATHERED BROWS   */}
        {/* ============================================================ */}
        {/* Soft Airbrushed Orbital Socket Depth & Eyeshadow Blend */}
        <ellipse cx="146" cy="82.5" rx="9.5" ry="5.2" fill={makeup.lidColor} opacity={makeup.lidOpacity} filter={`url(#av_blur_sm_${uid})`} />
        <ellipse cx="174" cy="82.5" rx="9.5" ry="5.2" fill={makeup.lidColor} opacity={makeup.lidOpacity} filter={`url(#av_blur_sm_${uid})`} />
        <ellipse cx="141" cy="82" rx="4.5" ry="3.2" fill={makeup.lidOuter} opacity={makeup.lidOpacity * 0.85} filter={`url(#av_blur_sm_${uid})`} />
        <ellipse cx="179" cy="82" rx="4.5" ry="3.2" fill={makeup.lidOuter} opacity={makeup.lidOpacity * 0.85} filter={`url(#av_blur_sm_${uid})`} />

        {/* Delicate Inner-Corner Shimmer Highlight */}
        <circle cx="152.2" cy="85" r="1.4" fill="#FFFDF8" opacity={makeup.highlighterOpacity * 0.72} filter={`url(#av_blur_xs_${uid})`} />
        <circle cx="167.8" cy="85" r="1.4" fill="#FFFDF8" opacity={makeup.highlighterOpacity * 0.72} filter={`url(#av_blur_xs_${uid})`} />

        {/* Natural Upper Eyelid Fold Crease */}
        <path d="M140 79.4c3.6-2.4 8.2-2.4 11.4 0.3" fill="none" stroke={skinCoreShadow} strokeWidth="0.85" opacity="0.52" strokeLinecap="round" />
        <path d="M168.6 79.7c3.2-2.7 7.8-2.7 11.4-0.3" fill="none" stroke={skinCoreShadow} strokeWidth="0.85" opacity="0.52" strokeLinecap="round" />

        {/* Feathered Realistic Eyebrows (Soft Tinted Base + Individual Brow Hairs) */}
        <g opacity="0.92">
          {/* Left Brow */}
          <path
            d={look.expression === 'cool' ? 'M138.2 76.2c4.8-1.4 9.8-1.1 14.2 0.2' : 'M137.8 75.8c4.6-3.2 9.6-3.0 14.6-0.4'}
            fill="none"
            stroke={browStroke}
            strokeWidth="2.3"
            opacity="0.34"
            strokeLinecap="round"
            filter={`url(#av_blur_xs_${uid})`}
          />
          <path
            d={look.expression === 'cool' ? 'M138.4 76.1c4.8-1.3 9.6-1.0 13.8 0.2' : 'M138.0 75.7c4.5-3.0 9.4-2.8 14.2-0.3'}
            fill="none"
            stroke={browStroke}
            strokeWidth="1.25"
            opacity="0.82"
            strokeLinecap="round"
          />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <line
              key={`lbh_${i}`}
              x1={140 + i * 1.9}
              y1={75.4 - Math.sin((i / 6) * Math.PI) * 1.4}
              x2={139.1 + i * 1.9}
              y2={73.6 - Math.sin((i / 6) * Math.PI) * 1.4}
              stroke={browStroke}
              strokeWidth="0.55"
              opacity="0.72"
              strokeLinecap="round"
            />
          ))}

          {/* Right Brow */}
          <path
            d={look.expression === 'cool' ? 'M167.6 76.4c4.4-1.3 9.4-1.6 14.2-0.2' : 'M167.6 75.4c5.0-2.6 10.0-2.8 14.6 0.4'}
            fill="none"
            stroke={browStroke}
            strokeWidth="2.3"
            opacity="0.34"
            strokeLinecap="round"
            filter={`url(#av_blur_xs_${uid})`}
          />
          <path
            d={look.expression === 'cool' ? 'M167.8 76.3c4.2-1.2 9.0-1.5 13.8-0.2' : 'M167.8 75.4c4.8-2.5 9.7-2.7 14.2 0.3'}
            fill="none"
            stroke={browStroke}
            strokeWidth="1.25"
            opacity="0.82"
            strokeLinecap="round"
          />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <line
              key={`rbh_${i}`}
              x1={168.6 + i * 1.9}
              y1={75.4 - Math.sin((i / 6) * Math.PI) * 1.4}
              x2={169.5 + i * 1.9}
              y2={73.6 - Math.sin((i / 6) * Math.PI) * 1.4}
              stroke={browStroke}
              strokeWidth="0.55"
              opacity="0.72"
              strokeLinecap="round"
            />
          ))}
        </g>

        {/* ============================================================ */}
        {/* PHOTOREALISTIC HUMAN EYES (CLIPPED IRIS + LASH FRINGE)       */}
        {/* ============================================================ */}
        {posing || look.expression === 'grin' ? (
          <g>
            <path d="M140.2 84.6c3.4-3.6 8.4-3.6 11.4 0" fill="none" stroke={lashInk} strokeWidth="1.85" strokeLinecap="round" />
            <path d="M168.4 84.6c3.0-3.6 8.0-3.6 11.4 0" fill="none" stroke={lashInk} strokeWidth="1.85" strokeLinecap="round" />
            <path d="M138.6 83.4l2.2 0.8M181.4 83.4l-2.2 0.8" stroke={lashInk} strokeWidth="1.15" strokeLinecap="round" />
          </g>
        ) : (
          <g className={look.expression === 'wink' ? '' : 'animate-avatar-blink'}>
            {/* LEFT EYE */}
            <g>
              {/* Soft Warm Under-Eye Depth */}
              <path d="M140.5 87.2c3.5 1.4 7.8 1.4 10.8-0.2" fill="none" stroke={skinMidShadow} strokeWidth="1.6" opacity="0.34" filter={`url(#av_blur_xs_${uid})`} />

              {/* Eye Aperture (Warm Shaded Sclera + Pink Caruncle Tear Duct) */}
              <path
                d={
                  look.expression === 'cool'
                    ? 'M140.2 84.4c3.4-2.1 8.4-2.2 11.4 0.3-2.6 2.8-8.1 2.7-11.4-0.3z'
                    : 'M139.8 84.2c3.5-3.9 8.8-4.0 11.9 0.3-2.6 3.5-8.4 3.4-11.9-0.3z'
                }
                fill={`url(#av_sclera_${uid})`}
              />

              {/* Anatomically Clipped Iris (Top 22% Tucked Naturally Beneath Upper Lid!) */}
              <g clipPath={`url(#av_clip_leye_${uid})`}>
                {/* Inner Caruncle Pink Hint */}
                <circle cx="151.3" cy="84.7" r="1.4" fill="#DDA0A0" opacity="0.72" />
                {/* Multi-Ring Radial Iris */}
                <circle cx="146.1" cy="84.1" r="3.1" fill={`url(#av_iris_${uid})`} />
                {/* Fine Sunlit Iris Fiber Flecks */}
                <circle cx="146.1" cy="84.1" r="2.0" fill="none" stroke={eyeFlare} strokeWidth="0.6" strokeDasharray="0.9 1.1" opacity="0.65" />
                {/* Deep Pupil */}
                <circle cx="146.1" cy="84.1" r="1.35" fill="#0B070C" />
                {/* Cast Shadow from Upper Eyelid Over Top of Sclera & Iris */}
                <path d="M139 81.8c4-1.8 9-1.8 13 0.2v1.6c-4-1.4-9-1.4-13-0.2z" fill="#1C1018" opacity="0.36" filter={`url(#av_blur_xs_${uid})`} />
                {/* Studio Softbox Window Reflection Catchlight + Secondary Glint */}
                <path d="M144.4 82.6l1.5-0.4 0.3 1.3-1.4 0.4z" fill="#FFFFFF" opacity="0.94" />
                <circle cx="147.6" cy="85.2" r="0.5" fill="#FFFFFF" opacity="0.68" />
              </g>

              {/* Soft Lower Waterline & Subtle Smudged Lower Lashes */}
              <path d="M140.4 85.4c3.2 1.8 7.6 1.8 10.8 0" fill="none" stroke={skinCoreShadow} strokeWidth="0.7" opacity="0.48" />

              {/* Tapered Winged Upper Lash Line + Individual Fine Eyelashes */}
              <path
                d={`M${139.6 - makeup.wingLen} ${82.6 - makeup.wingLen * 0.25}c2.4 0.8 4.4 0.2 6.8-0.9 2.6-1.1 4.6-0.3 5.5 2.4`}
                fill="none"
                stroke={lashInk}
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <path d="M139.4 83.2l-1.8-1.4M141.1 82.0l-1.5-1.6M143.2 81.2l-0.9-1.5" stroke={lashInk} strokeWidth="0.7" strokeLinecap="round" opacity="0.88" />
            </g>

            {/* RIGHT EYE (Wink or Open) */}
            {look.expression === 'wink' ? (
              <g>
                <path d="M168.4 84.8c3.2-3.2 8.2-3.2 11.4 0" fill="none" stroke={lashInk} strokeWidth="1.8" strokeLinecap="round" />
                <path d="M179.8 83.6l2.4-1.2" stroke={lashInk} strokeWidth="1.15" strokeLinecap="round" />
              </g>
            ) : (
              <g>
                <path d="M168.7 87.0c3.0 1.6 7.3 1.6 10.8 0.2" fill="none" stroke={skinMidShadow} strokeWidth="1.6" opacity="0.34" filter={`url(#av_blur_xs_${uid})`} />

                <path
                  d={
                    look.expression === 'cool'
                      ? 'M168.4 84.7c3.0-2.5 8.0-2.4 11.4-0.3-3.3 3.0-8.8 3.1-11.4 0.3z'
                      : 'M168.3 84.5c3.1-4.3 8.4-4.2 11.9-0.3-3.5 3.7-9.3 3.8-11.9 0.3z'
                  }
                  fill={`url(#av_sclera_${uid})`}
                />

                <g clipPath={`url(#av_clip_reye_${uid})`}>
                  <circle cx="168.7" cy="84.7" r="1.4" fill="#DDA0A0" opacity="0.72" />
                  <circle cx="173.9" cy="84.1" r="3.1" fill={`url(#av_iris_${uid})`} />
                  <circle cx="173.9" cy="84.1" r="2.0" fill="none" stroke={eyeFlare} strokeWidth="0.6" strokeDasharray="0.9 1.1" opacity="0.65" />
                  <circle cx="173.9" cy="84.1" r="1.35" fill="#0B070C" />
                  <path d="M168 82.0c4-2.0 9-2.0 13-0.2v1.6c-4-1.2-9-1.2-13 0.2z" fill="#1C1018" opacity="0.36" filter={`url(#av_blur_xs_${uid})`} />
                  <path d="M172.2 82.6l1.5-0.4 0.3 1.3-1.4 0.4z" fill="#FFFFFF" opacity="0.94" />
                  <circle cx="175.4" cy="85.2" r="0.5" fill="#FFFFFF" opacity="0.68" />
                </g>

                <path d="M168.8 85.4c3.2 1.8 7.6 1.8 10.8 0" fill="none" stroke={skinCoreShadow} strokeWidth="0.7" opacity="0.48" />

                <path
                  d={`M${180.4 + makeup.wingLen} ${82.6 - makeup.wingLen * 0.25}c-2.4 0.8-4.4 0.2-6.8-0.9-2.6-1.1-4.6-0.3-5.5 2.4`}
                  fill="none"
                  stroke={lashInk}
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path d="M180.6 83.2l1.8-1.4M178.9 82.0l1.5-1.6M176.8 81.2l0.9-1.5" stroke={lashInk} strokeWidth="0.7" strokeLinecap="round" opacity="0.88" />
              </g>
            )}
          </g>
        )}

        {/* ============================================================ */}
        {/* LIGHT-AND-SHADOW SCULPTED NOSE (ZERO CARTOON LINES!)         */}
        {/* ============================================================ */}
        {/* Subtle Right-Side Nasal Bridge Plane Shadow */}
        <path
          d="M162.4 79.5c0.8 5.2 1.4 10.5 2.5 14.5-1.4 1.6-3.2 2.2-4.9 2.2-1.2 0-2.4-0.3-3.4-0.9 1.6-0.3 3.4-1.2 4.2-2.6 0.6-4.2 0.8-8.8 1.6-13.2z"
          fill={skinMidShadow}
          opacity="0.34"
          filter={`url(#av_blur_xs_${uid})`}
        />
        {/* Soft Shadow Beneath Nasal Tip */}
        <path
          d="M156.8 95.8c1.8 1.5 4.6 1.5 6.4 0-1.2 2.1-5.2 2.1-6.4 0z"
          fill={skinCoreShadow}
          opacity="0.38"
          filter={`url(#av_blur_xs_${uid})`}
        />
        {/* Subtle Natural Teardrop Nostrils */}
        <ellipse cx="157.3" cy="95.7" rx="1.15" ry="0.6" transform="rotate(-12 157.3 95.7)" fill={skinCoreShadow} opacity="0.62" />
        <ellipse cx="162.7" cy="95.7" rx="1.15" ry="0.6" transform="rotate(12 162.7 95.7)" fill={skinCoreShadow} opacity="0.62" />
        {/* Luminous Studio Bridge & Tip Specular Highlight */}
        <path d="M159.4 81.5v10.2" stroke="#FFFFFF" strokeWidth="1.35" opacity={makeup.highlighterOpacity * 0.65} strokeLinecap="round" filter={`url(#av_blur_xs_${uid})`} />
        <ellipse cx="159.8" cy="94.1" rx="1.5" ry="1.1" fill="#FFFFFF" opacity={makeup.highlighterOpacity * 0.82} filter={`url(#av_blur_xs_${uid})`} />
        {/* Delicate Philtrum Groove Shadow */}
        <path d="M159.2 97.6v3.6M160.8 97.6v3.6" stroke={skinMidShadow} strokeWidth="0.65" opacity="0.28" filter={`url(#av_blur_xs_${uid})`} />

        {/* ============================================================ */}
        {/* LINELESS HYDRATED PLUMP LIPS & MENTOLABIAL CHIN SHADOW       */}
        {/* ============================================================ */}
        {posing || look.expression === 'grin' ? (
          <g>
            {/* Radiant Soft Natural Smile */}
            <path
              d="M150.6 104.2c3.2-1.8 6.4-1.2 9.4-0.1 3.0-1.1 6.2-1.7 9.4 0.1-3.4 6.6-15.4 6.6-18.8 0z"
              fill={`url(#av_lip_bot_${uid})`}
            />
            <path d="M153.2 104.7c4.2 1.8 9.4 1.8 13.6 0-1.9 2.3-11.7 2.3-13.6 0z" fill="#FCF9F6" />
            <ellipse cx="160" cy="108.1" rx="3.8" ry="0.9" fill="#FFFFFF" opacity={makeup.glossOpacity} filter={`url(#av_blur_xs_${uid})`} />
          </g>
        ) : (
          <g>
            {/* Soft Diffused Outer Lip Halo (Blends Lip Naturally into Skin) */}
            <ellipse cx="160" cy="105.6" rx="9.2" ry="4.2" fill={makeup.lipBottom} opacity="0.16" filter={`url(#av_blur_sm_${uid})`} />
            {/* Upper Lip with Defined Natural Cupid's Bow (Zero Black Outline) */}
            <path
              d="M151.6 105.0c2.4-2.0 5.0-2.2 8.4-0.6 3.4-1.6 6.0-1.4 8.4 0.6-2.7 1.2-5.6 1.4-8.4 1.2-2.8 0.2-5.7 0-8.4-1.2z"
              fill={`url(#av_lip_top_${uid})`}
            />
            {/* Plush Hydrated Lower Lip */}
            <path
              d="M152.2 105.3c5.0 1.2 10.6 1.2 15.6 0-2.7 4.7-12.9 4.7-15.6 0z"
              fill={`url(#av_lip_bot_${uid})`}
            />
            {/* Subtle Inner Lip Parting Shadow & Mouth Corner Dimples */}
            <path d="M152.2 105.1c5.0 1.1 10.6 1.1 15.6 0" fill="none" stroke={makeup.lipLine} strokeWidth="0.9" opacity="0.72" strokeLinecap="round" />
            <circle cx="151.7" cy="105.1" r="0.65" fill={skinCoreShadow} opacity="0.48" />
            <circle cx="168.3" cy="105.1" r="0.65" fill={skinCoreShadow} opacity="0.48" />
            {/* Hydrated Lip Gloss Vertical Specular Sheen */}
            <ellipse cx="158.8" cy="107.2" rx="2.8" ry="0.95" fill="#FFFFFF" opacity={makeup.glossOpacity} filter={`url(#av_blur_xs_${uid})`} />
            <ellipse cx="162.4" cy="107.1" rx="1.4" ry="0.7" fill="#FFFFFF" opacity={makeup.glossOpacity * 0.72} filter={`url(#av_blur_xs_${uid})`} />
            {/* Cupid's Bow Highlighter */}
            <path d="M158.4 103.5c1.0 0.6 2.2 0.6 3.2 0" fill="none" stroke="#FFFFFF" strokeWidth="0.95" opacity={makeup.highlighterOpacity * 0.78} strokeLinecap="round" />
            {/* Soft Under-Lip Mentolabial Shadow */}
            <path d="M156.5 110.9c2.2 0.9 4.8 0.9 7 0" fill="none" stroke={skinCoreShadow} strokeWidth="1.6" opacity="0.34" filter={`url(#av_blur_xs_${uid})`} />
          </g>
        )}

        {/* ============================================================ */}
        {/* HIGHRISE FACE ACCENTS (FRECKLES / HOLO STICKERS / PIERCING)  */}
        {/* ============================================================ */}
        {faceAccent === 'freckles' && (
          <g fill={skinCoreShadow} opacity="0.5">
            <circle cx="141" cy="94" r="0.65" />
            <circle cx="144.2" cy="95.4" r="0.55" />
            <circle cx="146.8" cy="93.8" r="0.6" />
            <circle cx="142.8" cy="97.2" r="0.5" />
            <circle cx="158.2" cy="93.6" r="0.55" />
            <circle cx="161.6" cy="94.1" r="0.5" />
            <circle cx="173.4" cy="94.0" r="0.6" />
            <circle cx="176.2" cy="95.6" r="0.55" />
            <circle cx="178.9" cy="93.9" r="0.65" />
            <circle cx="175.4" cy="97.4" r="0.5" />
          </g>
        )}
        {faceAccent === 'holoStickers' && (
          <g>
            <path d="M141.5 92.2l1.1 2.2 2.4 0.3-1.8 1.6 0.4 2.3-2.1-1.1-2.1 1.1 0.4-2.3-1.8-1.6 2.4-0.3z" fill={`url(#av_holo_${uid})`} />
            <path d="M178.5 92.4c-0.7-1.1-2.2-1.0-2.6 0.2-0.4-1.2-1.9-1.3-2.6-0.2-0.7 1.2 0.2 2.9 2.6 4.1 2.4-1.2 3.3-2.9 2.6-4.1z" fill="#F472B6" opacity="0.88" />
            <circle cx="145.8" cy="96.5" r="0.9" fill="#FEF08A" />
          </g>
        )}
        {faceAccent === 'beautyMark' && (
          <g fill="#2A171C" opacity="0.82">
            <circle cx="144.2" cy="97.2" r="0.95" />
            <circle cx="173.2" cy="109.2" r="0.75" />
          </g>
        )}
        {faceAccent === 'septumStud' && (
          <g>
            <path d="M158.4 96.4a1.6 1.6 0 1 0 3.2 0" fill="none" stroke="#E2E8F0" strokeWidth="0.95" strokeLinecap="round" />
            <circle cx="160" cy="98.2" r="0.7" fill="#FFFFFF" />
            <circle cx="165.6" cy="107.8" r="0.8" fill="#E2E8F0" />
          </g>
        )}

        {/* ============================================================ */}
        {/* 10. FRONT HAIR, CAST FOREHEAD SHADOW & SILK STRAND SHEEN     */}
        {/* ============================================================ */}
        {/* Soft Ambient Occlusion Shadow Cast by Hair onto Forehead & Temples */}
        <path
          d="M132 68c4-14 14-21 28-21s24 7 28 21c-6-9-16-14-28-14s-22 5-28 14z"
          fill={skinCoreShadow}
          opacity="0.34"
          filter={`url(#av_blur_sm_${uid})`}
        />

        {wig.styleIndex === 2 ? (
          /* Split-Dye Sleek Parted Front */
          <g>
            <path d="M126 84c-3-30 10-50 34-50v26c-12 2-23 10-34 24z" fill={hairPrimary} />
            <path d="M194 84c3-30-10-50-34-50v26c12 2 23 10 34 24z" fill={hairSecondary} />
            <path d="M139 48c6-4 13-5 19-3.5M162 44.5c6-1.5 13-0.5 19 3.5" fill="none" stroke="#FFFFFF" strokeWidth="2.4" opacity="0.4" strokeLinecap="round" filter={`url(#av_blur_xs_${uid})`} />
            <path d="M160 35v25" stroke={hairRoot} strokeWidth="1" opacity="0.6" />
          </g>
        ) : wig.styleIndex === 6 ? (
          /* Sleek Hime Cut with Blunt Silk Fringe & Cheek Locks */
          <g>
            <path d="M125 74c0-26 13-43 35-43s35 17 35 43h-10c-12-4-38-4-50 0h-10z" fill={hairPrimary} />
            <path d="M124 70h11l-1 54h-12zM185 70h11l2 54h-12z" fill={hairPrimary} />
            {/* Individual Blunt Bang Separations & Anisotropic Silk Halo */}
            <path d="M144 58l-1 14M154 57v15M166 57v15M176 58l1 14" stroke={hairRoot} strokeWidth="0.9" opacity="0.52" strokeLinecap="round" />
            <path d="M138 50c12-4.5 32-4.5 44 0" fill="none" stroke="#FFFFFF" strokeWidth="3.2" opacity="0.44" strokeLinecap="round" filter={`url(#av_blur_xs_${uid})`} />
          </g>
        ) : wig.styleIndex === 1 ? (
          /* Space Buns with Wispy Face-Framing Tendrils */
          <g>
            <path d="M127 75c0-26 13-42 33-42s33 16 33 42c-9-12-20-17-33-14-13-3-24 2-33 14z" fill={hairPrimary} />
            <path d="M129 73c-4 15-2 29 5 40M191 73c4 15 2 29-5 40" fill="none" stroke={hairHex} strokeWidth="2.8" strokeLinecap="round" />
            <path d="M131 74c-3 14-1 26 4 36M189 74c3 14 1 26-4 36" fill="none" stroke={hairHighlight} strokeWidth="1" opacity="0.45" strokeLinecap="round" />
            <path d="M140 46c10-4.5 30-4.5 40 0" fill="none" stroke="#FFFFFF" strokeWidth="2.6" opacity="0.38" strokeLinecap="round" filter={`url(#av_blur_xs_${uid})`} />
          </g>
        ) : wig.styleIndex === 3 ? (
          /* Pulled-Back Sleek High Ponytail Crown */
          <g>
            <path d="M128 73c0-26 12-41 32-41s32 15 32 41c-9-14-20-19-32-16-12-3-23 2-32 16z" fill={hairPrimary} />
            <path d="M140 42c10-5 30-5 40 0" fill="none" stroke="#FFFFFF" strokeWidth="2.8" opacity="0.42" strokeLinecap="round" filter={`url(#av_blur_xs_${uid})`} />
            <path d="M136 56c4-9 10-16 18-20M184 56c-4-9-10-16-18-20" fill="none" stroke={hairRoot} strokeWidth="1" opacity="0.4" strokeLinecap="round" />
          </g>
        ) : (
          /* Soft Curtain-Parted Editorial Waves with Realistic Baby-Hair Strands */
          <g>
            <path
              d="M125 83c-2-30 12-51 35-51s37 21 35 51c-7-15-18-25-35-25-17 0-28 10-35 25z"
              fill={hairPrimary}
            />
            <path d="M160 33v25" stroke={hairRoot} strokeWidth="1.2" opacity="0.55" strokeLinecap="round" />
            <path
              d="M159 56c-4 10-9 16-16 20M161 56c4 10 9 16 16 20M152 48c-8 7-15 17-20 30M168 48c8 7 15 17 20 30"
              fill="none"
              stroke={hairRoot}
              strokeWidth="1.05"
              opacity="0.48"
              strokeLinecap="round"
            />
            <path d="M128 75c-4 17-3 34 4 46M192 75c4 17 3 34-4 46" fill="none" stroke={hairMid} strokeWidth="2.2" opacity="0.88" strokeLinecap="round" />
            <path d="M130 76c-3 15-2 30 3 41M190 76c3 15 2 30-3 41" fill="none" stroke={hairHighlight} strokeWidth="0.95" opacity="0.42" strokeLinecap="round" />
            <path d="M139 47c10-5.5 32-5.5 42 0" fill="none" stroke="#FFFFFF" strokeWidth="3.2" opacity="0.42" strokeLinecap="round" filter={`url(#av_blur_xs_${uid})`} />
            <path d="M142 52c8-3.8 28-3.8 36 0" fill="none" stroke={hairHighlight} strokeWidth="1.3" opacity="0.45" strokeLinecap="round" />
          </g>
        )}
      </g>

      {/* ================================================================== */}
      {/* 11. MULTI-EQUIP DESIGNER EYEWEAR                                   */}
      {/* ================================================================== */}
      {eyewears.map((eyewear, eIdx) => (
        <g key={`eye_${eyewear.catalogId}_${eIdx}`} transform={`translate(0, ${eIdx * -2})`} filter={`url(#av_cast_${uid})`}>
          {eyewear.silhouetteIndex === 0 ? (
            <>
              <line x1="154" y1="84" x2="166" y2="84" stroke={`url(#av_gold_${uid})`} strokeWidth="1.5" />
              <path d="M146 95s-11-5.5-11-12.5a5.5 5.5 0 0 1 11-2.2 5.5 5.5 0 0 1 11 2.2c0 7-11 12.5-11 12.5z" fill={fillFor(eyewear, '#D95D79')} fillOpacity="0.64" stroke={eyewear.palette.accent} strokeWidth="1.2" />
              <path d="M174 95s-11-5.5-11-12.5a5.5 5.5 0 0 1 11-2.2 5.5 5.5 0 0 1 11 2.2c0 7-11 12.5-11 12.5z" fill={fillFor(eyewear, '#D95D79')} fillOpacity="0.64" stroke={eyewear.palette.accent} strokeWidth="1.2" />
              <path d="M139 83l4.5-3.5M167 83l4.5-3.5" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.72" strokeLinecap="round" />
            </>
          ) : eyewear.silhouetteIndex === 3 ? (
            <g>
              <path d="M131 78c18-5 40-5 58 0l-3.5 15c-15 4-36 4-51 0L131 78z" fill={`url(#av_holo_${uid})`} fillOpacity="0.82" />
              <path d="M137 84c8-3 15 3 23 0s15-3 23 0" fill="none" stroke="#FFFFFF" strokeWidth="1.8" opacity="0.82" strokeLinecap="round" />
            </g>
          ) : (
            <>
              <line x1="155" y1="84" x2="165" y2="84" stroke={`url(#av_gold_${uid})`} strokeWidth="1.5" />
              <rect x="134" y="77" width="21" height="14.5" rx="4.5" fill={fillFor(eyewear, '#F4ECDA')} fillOpacity="0.28" stroke="#362730" strokeWidth="1.35" />
              <rect x="165" y="77" width="21" height="14.5" rx="4.5" fill={fillFor(eyewear, '#F4ECDA')} fillOpacity="0.28" stroke="#362730" strokeWidth="1.35" />
              <path d="M138 81l5-2.5M169 81l5-2.5" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.68" strokeLinecap="round" />
            </>
          )}
        </g>
      ))}

      {/* ================================================================== */}
      {/* 12. MULTI-EQUIP TAILORED BOUTIQUE HEADWEAR                         */}
      {/* ================================================================== */}
      {hats.map((hat, hIdx) => (
        <g key={`hat_${hat.catalogId}_${hIdx}`} transform={`translate(50, ${2 - hIdx * 7})`} filter={`url(#av_cast_${uid})`}>
          {hat.silhouetteIndex === 1 ? (
            <g>
              <path d="M82 48c3-16 13-22 28-22s25 6 28 22H82z" fill={fillFor(hat, '#5D6B43')} />
              <path d="M82 48c3-16 13-22 28-22s25 6 28 22H82z" fill={`url(#av_silk_sheen_${uid})`} />
              <path d="M68 53c14-9 70-9 84 0-14 7-70 7-84 0z" fill={hat.palette.secondary} />
              <path d="M76 53c18-5 50-5 68 0" fill="none" stroke="#1E141A" strokeWidth="0.9" strokeDasharray="3 2.5" opacity="0.38" />
            </g>
          ) : hat.silhouetteIndex === 4 ? (
            <g>
              <path d="M86 44l-4-24 16 12 12-19 12 19 16-12-4 24H86z" fill={`url(#av_gold_${uid})`} />
              <circle cx="110" cy="36" r="2.6" fill="#F43F5E" />
              <circle cx="96" cy="38" r="2" fill="#38BDF8" />
              <circle cx="124" cy="38" r="2" fill="#38BDF8" />
            </g>
          ) : hat.silhouetteIndex === 2 ? (
            <g>
              <path d="M80 48c2-20 13-28 30-28s28 8 30 28H80z" fill={fillFor(hat, '#C86D51')} />
              <path d="M80 48c2-20 13-28 30-28s28 8 30 28H80z" fill={`url(#av_rib_${uid})`} />
              <rect x="78" y="42" width="64" height="11" rx="5.5" fill={hat.palette.secondary} />
            </g>
          ) : hat.silhouetteIndex === 5 ? (
            <g>
              <path d="M80 49c4-22 56-22 60 0" fill="none" stroke={hat.palette.accent} strokeWidth="3.4" strokeLinecap="round" />
              <path d="M110 31L91 20c-4 7-3 15 5 18l14-7z" fill={fillFor(hat, '#F472B6')} />
              <path d="M110 31l19-11c4 7 3 15-5 18l-14-7z" fill={fillFor(hat, '#F472B6')} />
              <path d="M110 31L91 20c-4 7-3 15 5 18l14-7zM110 31l19-11c4 7 3 15-5 18l-14-7z" fill={`url(#av_silk_sheen_${uid})`} />
              <circle cx="110" cy="31" r="4.5" fill={hat.palette.secondary} />
            </g>
          ) : (
            <g>
              <ellipse cx="110" cy="38" rx="36" ry="15" fill={fillFor(hat, '#C86D51')} />
              <ellipse cx="110" cy="38" rx="36" ry="15" fill={`url(#av_silk_sheen_${uid})`} />
              <rect x="82" y="44" width="56" height="8" rx="4" fill={hat.palette.secondary} />
            </g>
          )}
        </g>
      ))}

      {/* ================================================================== */}
      {/* 13. STUFFED ANIMALS / PLUSHIE BUDDIES (CRADLED + STUDIO FLOOR)     */}
      {/* ================================================================== */}
      {plushies.map((plush, pIdx) => {
        // 1st plushie cradled snugly in her left arm/waist; 2nd & 3rd seated on studio floor; 4th floating buddy!
        const placements = [
          { tx: 78, ty: 204, sc: 0.78, rot: -10 },
          { tx: 52, ty: 454, sc: 0.84, rot: -4 },
          { tx: 210, ty: 456, sc: 0.82, rot: 5 },
          { tx: 218, ty: 108, sc: 0.64, rot: 8 },
        ];
        const pos = placements[pIdx % placements.length];
        const pFill = fillFor(plush, '#D49A78');
        const pSec = plush.palette.secondary;
        const pHi = plush.palette.highlight;
        const pAcc = plush.palette.accent;
        const s = plush.silhouetteIndex;

        return (
          <g
            key={`plush_${plush.catalogId}_${pIdx}`}
            transform={`translate(${pos.tx}, ${pos.ty}) rotate(${pos.rot} 36 36) scale(${pos.sc})`}
            filter={`url(#av_cast_${uid})`}
          >
            {/* Soft Floor Contact Shadow for Seated Floor Plushies */}
            {(pIdx === 1 || pIdx === 2) && (
              <ellipse cx="38" cy="76" rx="26" ry="5" fill="#1C1018" opacity="0.24" filter={`url(#av_blur_xs_${uid})`} />
            )}

            {s === 1 ? (
              /* Lop-Eared Velvet Bunny */
              <g>
                <path d="M23 26c-11 6-15 20-10 31 3 5 10 2 12-7l3-17z" fill={pFill} />
                <path d="M53 26c11 6 15 20 10 31-3 5-10 2-12-7l-3-17z" fill={pFill} />
                <ellipse cx="38" cy="57" rx="18" ry="16" fill={pFill} />
                <ellipse cx="38" cy="33" rx="16" ry="14" fill={pFill} />
                <ellipse cx="38" cy="57" rx="18" ry="16" fill={`url(#av_silk_sheen_${uid})`} opacity="0.5" />
                <ellipse cx="38" cy="59" rx="9" ry="9" fill={pHi} opacity="0.9" />
                <path d="M20 34c-5 7-5 14-2 19M56 34c5 7 5 14 2 19" fill="none" stroke={pSec} strokeWidth="3.2" strokeLinecap="round" />
                <circle cx="32" cy="32" r="2.1" fill="#1D1418" />
                <circle cx="44" cy="32" r="2.1" fill="#1D1418" />
                <circle cx="31.3" cy="31.2" r="0.8" fill="#FFFFFF" />
                <circle cx="43.3" cy="31.2" r="0.8" fill="#FFFFFF" />
                <path d="M36 36l2 1.8 2-1.8z" fill="#F472B6" />
                <ellipse cx="27" cy="36" rx="3" ry="1.6" fill="#F472B6" opacity="0.45" filter={`url(#av_blur_xs_${uid})`} />
                <ellipse cx="49" cy="36" rx="3" ry="1.6" fill="#F472B6" opacity="0.45" filter={`url(#av_blur_xs_${uid})`} />
                <path d="M38 46l-7-4v8l7-4 7-4v8z" fill={pSec} />
              </g>
            ) : s === 2 ? (
              /* Sleepy Calico Kitty Plushie */
              <g>
                <path d="M55 62c11-2 14-12 9-18" fill="none" stroke={pFill} strokeWidth="6" strokeLinecap="round" />
                <path d="M23 30l3-14 11 9zM53 30l-3-14-11 9z" fill={pFill} />
                <path d="M26 27l2-7 6 5zM50 27l-2-7-6 5z" fill={pSec} />
                <ellipse cx="38" cy="57" rx="18" ry="15" fill={pFill} />
                <ellipse cx="38" cy="35" rx="17" ry="14" fill={pFill} />
                <ellipse cx="38" cy="59" rx="10" ry="8" fill={pHi} />
                <path d="M29 35c2-2 4.5-2 6 0M41 35c2-2 4.5-2 6 0" fill="none" stroke="#1D1418" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M36 38l2 1.5 2-1.5" fill="none" stroke="#F472B6" strokeWidth="1.4" strokeLinecap="round" />
                <ellipse cx="27" cy="38" rx="3" ry="1.6" fill="#FB7185" opacity="0.42" filter={`url(#av_blur_xs_${uid})`} />
                <ellipse cx="49" cy="38" rx="3" ry="1.6" fill="#FB7185" opacity="0.42" filter={`url(#av_blur_xs_${uid})`} />
              </g>
            ) : s === 3 ? (
              /* Pastel Frog Plushie */
              <g>
                <circle cx="26" cy="24" r="8" fill={pFill} />
                <circle cx="50" cy="24" r="8" fill={pFill} />
                <ellipse cx="38" cy="49" rx="23" ry="21" fill={pFill} />
                <ellipse cx="38" cy="56" rx="15" ry="10" fill={pHi} opacity="0.92" />
                <circle cx="26" cy="24" r="4.2" fill="#FFFFFF" />
                <circle cx="50" cy="24" r="4.2" fill="#FFFFFF" />
                <circle cx="26.5" cy="24" r="2.3" fill="#1D1418" />
                <circle cx="49.5" cy="24" r="2.3" fill="#1D1418" />
                <circle cx="25.6" cy="23" r="0.8" fill="#FFFFFF" />
                <circle cx="48.6" cy="23" r="0.8" fill="#FFFFFF" />
                <ellipse cx="22" cy="40" rx="4" ry="2.2" fill="#F472B6" opacity="0.48" filter={`url(#av_blur_xs_${uid})`} />
                <ellipse cx="54" cy="40" rx="4" ry="2.2" fill="#F472B6" opacity="0.48" filter={`url(#av_blur_xs_${uid})`} />
                <path d="M31 40c4 3.5 10 3.5 14 0" fill="none" stroke="#1D1418" strokeWidth="1.5" strokeLinecap="round" />
              </g>
            ) : s === 4 ? (
              /* Strawberry Cow Plushie */
              <g>
                <path d="M25 21c-2-5 2-8 5-5l2 5zM51 21c2-5-2-8-5-5l-2 5z" fill={pSec} />
                <ellipse cx="20" cy="28" rx="6.5" ry="3.8" transform="rotate(-18 20 28)" fill={pFill} />
                <ellipse cx="56" cy="28" rx="6.5" ry="3.8" transform="rotate(18 56 28)" fill={pFill} />
                <ellipse cx="38" cy="57" rx="19" ry="15" fill={pHi} />
                <ellipse cx="38" cy="34" rx="17" ry="14" fill={pHi} />
                <circle cx="29" cy="29" r="5" fill={pFill} opacity="0.85" />
                <circle cx="48" cy="56" r="6" fill={pFill} opacity="0.85" />
                <ellipse cx="38" cy="40" rx="10.5" ry="6.2" fill={pSec} />
                <circle cx="34" cy="39.5" r="1.2" fill="#1D1418" />
                <circle cx="42" cy="39.5" r="1.2" fill="#1D1418" />
                <circle cx="31" cy="31" r="2" fill="#1D1418" />
                <circle cx="45" cy="31" r="2" fill="#1D1418" />
                <circle cx="30.4" cy="30.3" r="0.7" fill="#FFFFFF" />
                <circle cx="44.4" cy="30.3" r="0.7" fill="#FFFFFF" />
              </g>
            ) : s === 5 ? (
              /* Cloud Lamb Plushie */
              <g>
                <ellipse cx="20" cy="33" rx="6" ry="3.6" transform="rotate(-22 20 33)" fill={pSec} />
                <ellipse cx="56" cy="33" rx="6" ry="3.6" transform="rotate(22 56 33)" fill={pSec} />
                <path d="M22 46a10 10 0 1 1 7-17 11 11 0 1 1 18 0 10 10 0 1 1 7 17 11 11 0 1 1-9 21 11 11 0 1 1-14 0 11 11 0 1 1-9-21z" fill={pFill} />
                <ellipse cx="38" cy="39" rx="11.5" ry="9.5" fill={pHi} />
                <circle cx="33.5" cy="38" r="1.8" fill="#1D1418" />
                <circle cx="42.5" cy="38" r="1.8" fill="#1D1418" />
                <ellipse cx="29.5" cy="41.5" rx="2.5" ry="1.2" fill="#F472B6" opacity="0.45" />
                <ellipse cx="46.5" cy="41.5" rx="2.5" ry="1.2" fill="#F472B6" opacity="0.45" />
              </g>
            ) : (
              /* Classic Cozy Teddy Bear Plushie */
              <g>
                <circle cx="22" cy="20" r="8.5" fill={pFill} />
                <circle cx="54" cy="20" r="8.5" fill={pFill} />
                <circle cx="22" cy="20" r="4.5" fill={pSec} />
                <circle cx="54" cy="20" r="4.5" fill={pSec} />
                <ellipse cx="38" cy="56" rx="19" ry="18" fill={pFill} />
                <ellipse cx="21" cy="53" rx="7" ry="11" transform="rotate(16 21 53)" fill={pFill} />
                <ellipse cx="55" cy="53" rx="7" ry="11" transform="rotate(-16 55 53)" fill={pFill} />
                <circle cx="28" cy="70" r="7" fill={pFill} />
                <circle cx="48" cy="70" r="7" fill={pFill} />
                <ellipse cx="38" cy="33" rx="17.5" ry="15" fill={pFill} />
                <ellipse cx="38" cy="56" rx="19" ry="18" fill={`url(#av_silk_sheen_${uid})`} opacity="0.45" />
                <ellipse cx="38" cy="58" rx="10.5" ry="9.5" fill={pSec} opacity="0.9" />
                <ellipse cx="38" cy="37.5" rx="7.5" ry="5.2" fill={pHi} />
                <ellipse cx="38" cy="36" rx="2.8" ry="1.9" fill="#2A1E24" />
                <circle cx="31" cy="31.5" r="2.2" fill="#1D1418" />
                <circle cx="45" cy="31.5" r="2.2" fill="#1D1418" />
                <circle cx="30.3" cy="30.8" r="0.8" fill="#FFFFFF" />
                <circle cx="44.3" cy="30.8" r="0.8" fill="#FFFFFF" />
                <ellipse cx="26.5" cy="36" rx="3.2" ry="1.6" fill="#F472B6" opacity="0.42" filter={`url(#av_blur_xs_${uid})`} />
                <ellipse cx="49.5" cy="36" rx="3.2" ry="1.6" fill="#F472B6" opacity="0.42" filter={`url(#av_blur_xs_${uid})`} />
                <path d="M35.5 39.5c1.3 1.4 3.7 1.4 5 0" fill="none" stroke="#2A1E24" strokeWidth="1.2" strokeLinecap="round" />
                <path d="M38 47l-8-4.5v9l8-4.5 8-4.5v9z" fill={pAcc} />
                <circle cx="38" cy="47" r="2.3" fill={pSec} />
              </g>
            )}
          </g>
        );
      })}

      {/* ================================================================== */}
      {/* 14. FOREGROUND MULTI-STACKED AURAS (Hearts / Petals / Butterflies) */}
      {/* ================================================================== */}
      {auras.map((aura, aIdx) => {
        const key = `${aura.catalogId}_${aIdx}`;
        const primary = fillFor(aura, '#F472B6');
        return (
          <g key={`fg_aura_${key}`} className="animate-float-slow" style={{ pointerEvents: 'none' }}>
            {aura.silhouetteIndex === 0 && (
              /* Floating Luminous Hearts */
              <g filter={`url(#av_soft_glow_${uid})`}>
                <path d="M74 148s-12-7-12-15a6.5 6.5 0 0 1 12-2 6.5 6.5 0 0 1 12 2c0 8-12 15-12 15z" fill={primary} opacity="0.92" />
                <path d="M244 126s-10-6-10-12a5 5 0 0 1 10-1.5 5 5 0 0 1 10 1.5c0 6-10 12-10 12z" fill={aura.palette.secondary} opacity="0.9" />
                <path d="M90 282s-8-5-8-10a4 4 0 0 1 8-1.2 4 4 0 0 1 8 1.2c0 5-8 10-8 10z" fill={aura.palette.highlight} opacity="0.86" />
                <path d="M236 254s-7-4-7-8.5a3.5 3.5 0 0 1 7-1 3.5 3.5 0 0 1 7 1c0 4.5-7 8.5-7 8.5z" fill={primary} opacity="0.82" />
              </g>
            )}
            {aura.silhouetteIndex === 2 && (
              /* Swirling Sakura Petals */
              <g opacity="0.92">
                <path d="M74 124c6 5 6 14 0 19-6-5-6-14 0-19z" transform="rotate(-28 74 134)" fill={primary} />
                <path d="M242 152c5 4 5 12 0 16-5-4-5-12 0-16z" transform="rotate(24 242 160)" fill={aura.palette.secondary} />
                <path d="M96 244c5 4 5 11 0 15-5-4-5-11 0-15z" transform="rotate(42 96 252)" fill={primary} />
                <path d="M228 310c6 5 6 13 0 18-6-5-6-13 0-18z" transform="rotate(-35 228 318)" fill={aura.palette.highlight} />
                <path d="M114 96c4 3 4 9 0 12-4-3-4-9 0-12z" transform="rotate(18 114 102)" fill={aura.palette.secondary} />
              </g>
            )}
            {aura.silhouetteIndex === 4 && (
              /* Fluttering Iridescent Butterflies */
              <g filter={`url(#av_soft_glow_${uid})`}>
                <g transform="translate(66, 114) rotate(-14)">
                  <path d="M16 14C6 2 0 6 4 15c3 5 8 4 12-1zM16 14c10-12 16-8 12 1-3 5-8 4-12-1z" fill={primary} opacity="0.92" />
                  <path d="M16 15c-7 3-10 9-5 13 4 3 5-4 5-13zM16 15c7 3 10 9 5 13-4 3-5-4-5-13z" fill={aura.palette.secondary} opacity="0.88" />
                </g>
                <g transform="translate(228, 174) rotate(18) scale(0.85)">
                  <path d="M16 14C6 2 0 6 4 15c3 5 8 4 12-1zM16 14c10-12 16-8 12 1-3 5-8 4-12-1z" fill={aura.palette.secondary} opacity="0.92" />
                  <path d="M16 15c-7 3-10 9-5 13 4 3 5-4 5-13zM16 15c7 3 10 9 5 13-4 3-5-4-5-13z" fill={primary} opacity="0.88" />
                </g>
                <g transform="translate(216, 80) rotate(-10) scale(0.68)">
                  <path d="M16 14C6 2 0 6 4 15c3 5 8 4 12-1zM16 14c10-12 16-8 12 1-3 5-8 4-12-1z" fill={aura.palette.highlight} opacity="0.9" />
                </g>
              </g>
            )}
            {(aura.silhouetteIndex === 1 || aura.silhouetteIndex === 3 || aura.silhouetteIndex === 5) && (
              /* Subtle Shimmering Dust Sparkles in Foreground */
              <g opacity="0.88">
                <path d="M88 190l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#FFFDF6" />
                <path d="M238 228l2 4.5 4.5 2-4.5 2-2 4.5-2-4.5-4.5-2 4.5-2z" fill={aura.palette.highlight} />
                <circle cx="102" cy="340" r="2" fill="#FFF7CC" opacity="0.78" />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
};
