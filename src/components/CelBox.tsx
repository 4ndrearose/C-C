import React from 'react';
import { Crown, Lock } from 'lucide-react';
import { soundEngine } from '../game/soundEngine';
import { CardVariant, Rarity, ShaderEffect } from '../game/types';

export type CelMaterial = 'locked' | 'matte' | 'shiny' | 'metallic';
export type CelDensity = 'sm' | 'md' | 'lg';

interface HSL {
  h: number;
  s: number;
  l: number;
}

function parseHexToHsl(hex: string): HSL | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToCss({ h, s, l }: HSL): string {
  const clampedH = ((h % 360) + 360) % 360;
  const clampedS = Math.max(0, Math.min(100, Math.round(s)));
  const clampedL = Math.max(4, Math.min(96, Math.round(l)));
  return `hsl(${clampedH} ${clampedS}% ${clampedL}%)`;
}

/**
 * Highrise 2D Cel-Shading Color Math:
 * - Discrete 2-3 tone flat steps (no muddy grays, no soft blurs).
 * - Yellow/gold hues shift slightly toward warm orange in shadow so gold stays gleaming.
 */
export function deriveCelTones(baseHex: string): {
  base: string;
  highlight: string;
  shadow: string;
  deepShadow: string;
  tintFace: string;
  tintWell: string;
} {
  const hsl = parseHexToHsl(baseHex);
  if (!hsl) {
    return {
      base: baseHex,
      highlight: '#F8F2E4',
      shadow: '#B9AC96',
      deepShadow: '#847864',
      tintFace: '#F7F0E0',
      tintWell: '#EDE2CB',
    };
  }
  const isGoldRange = hsl.h >= 34 && hsl.h <= 66;
  const shadowHue = isGoldRange ? hsl.h - 8 : hsl.h;
  const highlightLight = Math.min(91, hsl.l + (hsl.l < 35 ? 16 : 13));
  const highlightSat = Math.max(12, hsl.s - 6);
  const shadowSat = Math.min(96, hsl.s + 8);
  const shadowLight = Math.max(14, hsl.l - 13);
  const deepLight = Math.max(10, hsl.l - 22);

  return {
    base: baseHex,
    highlight: hslToCss({ h: hsl.h, s: highlightSat, l: highlightLight }),
    shadow: hslToCss({ h: shadowHue, s: shadowSat, l: shadowLight }),
    deepShadow: hslToCss({ h: shadowHue, s: Math.min(98, shadowSat + 4), l: deepLight }),
    tintFace: hslToCss({ h: hsl.h, s: Math.min(68, Math.max(24, hsl.s)), l: 92 }),
    tintWell: hslToCss({ h: hsl.h, s: Math.min(64, Math.max(26, hsl.s)), l: 78 }),
  };
}

export function resolveCelMaterial(
  rarity: Rarity,
  owned = true,
  shader: ShaderEffect = 'none',
  cardVariant: CardVariant = 'standard'
): CelMaterial {
  if (!owned) return 'locked';
  if (
    rarity === 'mythic' ||
    rarity === 'epic' ||
    shader === 'holographic' ||
    shader === 'goldLeaf' ||
    cardVariant === 'holo' ||
    cardVariant === 'goldPlated'
  ) {
    return 'metallic';
  }
  if (rarity === 'rare' || cardVariant === 'reverseFoil') {
    return 'shiny';
  }
  return 'matte';
}

export interface CelRaritySurface {
  frameBg: string;
  frameHighlight: string;
  frameShadow: string;
  innerBorder: string;
  faceBg: string;
  wellBg: string;
  wellBorder: string;
  spineColor: string;
  pillBg: string;
  pillText: string;
  titleColor: string;
  isDarkWell: boolean;
  isEpicBracket: boolean;
  rivetColor: string;
  rivetHighlight: string;
  bracketColor: string;
  splitTopBg?: string;
}

export function resolveCelSurface(
  rarity: Rarity,
  material: CelMaterial,
  accentTheme?: readonly string[]
): CelRaritySurface {
  if (material === 'locked') {
    return {
      frameBg: 'var(--bg-panel)',
      frameHighlight: 'var(--cel-bevel-light)',
      frameShadow: 'var(--cel-bevel-dark)',
      innerBorder: 'var(--cel-paper-stitch)',
      faceBg: 'var(--bg-panel)',
      wellBg: 'var(--bg-soft)',
      wellBorder: 'var(--cel-paper-stitch)',
      spineColor: '#9AA3AF',
      pillBg: 'var(--bg-soft)',
      pillText: 'var(--text-muted)',
      titleColor: 'var(--text-muted)',
      isDarkWell: false,
      isEpicBracket: false,
      rivetColor: '#9AA5B4',
      rivetHighlight: '#DCE3EC',
      bracketColor: '#7C8796',
    };
  }

  // MYTHIC • METALLIC (Brushed Gold Frame + 4 Corner Rivets + Deep Plum Velvet Interior — Sample Image 1)
  if (material === 'metallic' && rarity === 'mythic') {
    return {
      frameBg: '#E6A826',
      frameHighlight: '#FCE08B',
      frameShadow: '#AD6F12',
      innerBorder: '#E6A826',
      faceBg: 'var(--cel-velvet)',
      wellBg: 'var(--cel-velvet-well)',
      wellBorder: '#E6A826',
      spineColor: '#E8AF2A',
      pillBg: '#F4C549',
      pillText: '#2A1E24',
      titleColor: '#FBE39A',
      isDarkWell: true,
      isEpicBracket: false,
      rivetColor: '#F7D260',
      rivetHighlight: '#FFF6CE',
      bracketColor: '#C88A1A',
    };
  }

  // EPIC • METALLIC (Slate-Teal Metal Frame + 4 Chunky Brass Corner Brackets + Rail Rivets — Sample Image 2)
  if (material === 'metallic') {
    const primary = accentTheme?.[0] ? deriveCelTones(accentTheme[0]) : null;
    const frameBase = primary ? primary.base : '#3D7E8B';
    return {
      frameBg: frameBase,
      frameHighlight: primary ? primary.highlight : '#77B7C4',
      frameShadow: primary ? primary.shadow : '#245460',
      innerBorder: '#E2AF45',
      faceBg: 'var(--cel-velvet)',
      wellBg: 'var(--cel-velvet-well)',
      wellBorder: '#D8A43C',
      spineColor: '#7B54BA',
      pillBg: '#734EA8',
      pillText: '#FAF5EA',
      titleColor: '#FAF5EA',
      isDarkWell: true,
      isEpicBracket: true,
      rivetColor: '#E8B54A',
      rivetHighlight: '#FCE29B',
      bracketColor: '#DFA73C',
    };
  }

  // RARE • SHINY (Chunky Sky-Teal / Enamel Frame + Visible 2-Tone Diagonal Gloss + Aqua Well — Sample Image 1 & 2)
  if (material === 'shiny') {
    const primary = accentTheme?.[0] ? deriveCelTones(accentTheme[0]) : null;
    if (primary) {
      return {
        frameBg: primary.base,
        frameHighlight: primary.highlight,
        frameShadow: primary.shadow,
        innerBorder: primary.deepShadow,
        faceBg: primary.tintFace,
        wellBg: primary.tintWell,
        wellBorder: primary.base,
        spineColor: primary.base,
        pillBg: primary.base,
        pillText: '#FFFFFF',
        titleColor: '#2A1E24',
        isDarkWell: false,
        isEpicBracket: false,
        rivetColor: primary.highlight,
        rivetHighlight: '#FFFFFF',
        bracketColor: primary.shadow,
      };
    }
    return {
      frameBg: '#46A4BC',
      frameHighlight: '#90DCEB',
      frameShadow: '#237287',
      innerBorder: '#2D859B',
      faceBg: '#DEF4F8',
      wellBg: '#99D6E4',
      wellBorder: '#4397AC',
      spineColor: '#4BAAC4',
      pillBg: '#A6DCE8',
      pillText: '#1C3540',
      titleColor: '#1E252B',
      isDarkWell: false,
      isEpicBracket: false,
      rivetColor: '#8EDCF0',
      rivetHighlight: '#E3F8FD',
      bracketColor: '#237287',
    };
  }

  // UNCOMMON • MATTE (Two-Tone Stitched Field-Guide Canvas — Sample Image 2 Trailblazer Camp)
  if (rarity === 'uncommon') {
    const primary = accentTheme?.[0] ? deriveCelTones(accentTheme[0]) : null;
    return {
      frameBg: 'var(--cel-paper)',
      frameHighlight: 'var(--cel-bevel-light)',
      frameShadow: '#BFA984',
      innerBorder: '#4B7958',
      faceBg: 'var(--cel-paper)',
      wellBg: 'var(--cel-paper-well)',
      wellBorder: '#8EA88E',
      spineColor: '#3E8A61',
      pillBg: primary ? primary.base : '#3D7B55',
      pillText: '#FFFFFF',
      titleColor: 'var(--text-ink)',
      isDarkWell: false,
      isEpicBracket: false,
      rivetColor: '#5C9972',
      rivetHighlight: '#CBE6D4',
      bracketColor: '#3D7B55',
      splitTopBg: primary ? primary.base : '#447A57',
    };
  }

  // COMMON • MATTE (Warm Cream Stitched Collector Card + Dog-Ear Corner + Tan Style Pill — Sample Image 1)
  return {
    frameBg: 'var(--cel-paper)',
    frameHighlight: 'var(--cel-bevel-light)',
    frameShadow: '#C7B89E',
    innerBorder: 'var(--cel-paper-stitch)',
    faceBg: 'var(--cel-paper)',
    wellBg: 'var(--cel-paper-well)',
    wellBorder: 'var(--cel-paper-well-border)',
    spineColor: '#A3ABB5',
    pillBg: '#E9DEC8',
    pillText: '#2A1E24',
    titleColor: 'var(--text-ink)',
    isDarkWell: false,
    isEpicBracket: false,
    rivetColor: '#C5B89E',
    rivetHighlight: '#EFE8D8',
    bracketColor: '#9E9077',
  };
}

export interface CelBoxProps {
  rarity?: Rarity;
  owned?: boolean;
  equipped?: boolean;
  shader?: ShaderEffect;
  cardVariant?: CardVariant;
  materialOverride?: CelMaterial;
  density?: CelDensity;
  accentTheme?: readonly string[];
  interactive?: boolean;
  playClickSound?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onPointerMove?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerLeave?: (e: React.PointerEvent<HTMLDivElement>) => void;
  boxRef?: React.Ref<HTMLDivElement>;
  children: React.ReactNode;
}

/**
 * Single-shell Crisp Toybox Tactile container matching the 3 visual sample sheets:
 * - Common/Uncommon (matte): Warm cream stitched card + dog-ear folded corner (+ two-tone field-guide header on Uncommon)
 * - Rare (shiny): Chunky beveled enamel outer frame + pale tinted card face + ALWAYS-VISIBLE 2-tone diagonal white gloss bands + hover sweep
 * - Epic (metallic): Chunky slate-teal riveted metal frame + 4 brass corner brackets + side rivets + velvet well
 * - Mythic (metallic): Chunky brushed-gold beveled frame + 4 gleaming brass corner rivets + deep plum velvet well
 */
export const CelBox: React.FC<CelBoxProps> = ({
  rarity = 'common',
  owned = true,
  equipped = false,
  shader = 'none',
  cardVariant = 'standard',
  materialOverride,
  density = 'md',
  accentTheme,
  interactive = true,
  playClickSound = false,
  className = '',
  style,
  onClick,
  onPointerMove,
  onPointerLeave,
  boxRef,
  children,
}) => {
  const material = materialOverride ?? resolveCelMaterial(rarity, owned, shader, cardVariant);
  const surface = resolveCelSurface(rarity, material, accentTheme);

  const isSm = density === 'sm';
  const radiusClass = isSm ? 'rounded-xl' : 'rounded-[18px]';
  const borderWidth = isSm ? '2.5px' : '3px';
  const frameThickness = isSm ? 5 : 8;
  const rivetSize = isSm ? 7 : 10;

  const isMetallic = material === 'metallic';
  const isShiny = material === 'shiny';
  const isMatte = material === 'matte';
  const isLocked = material === 'locked';

  const handlePointerDown = () => {
    if (playClickSound && interactive) {
      soundEngine.playClick();
    }
  };

  return (
    <div
      ref={boxRef}
      onClick={onClick}
      onPointerDown={handlePointerDown}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      data-cel-material={material}
      data-cel-rarity={rarity}
      data-cel-dark-well={surface.isDarkWell ? 'true' : undefined}
      className={`cel-box ${interactive ? 'cel-box-interactive' : ''} ${radiusClass} ${
        equipped ? 'animate-equip-bounce ring-[2.5px] ring-[#2F7D5C]' : ''
      } ${className}`}
      style={{
        borderWidth,
        backgroundColor: surface.frameBg,
        boxShadow: isLocked
          ? '2.5px 3.5px 0 0 var(--cel-shadow)'
          : `inset 2.5px 2.5px 0 ${surface.frameHighlight}, inset -2.5px -3.5px 0 ${surface.frameShadow}, 3.5px 4.5px 0 0 var(--cel-shadow)`,
        ...style,
      }}
    >
      {/* z-0: Uncommon Two-Tone Field-Guide Split Upper Backing (Trailblazer Camp Style) */}
      {isMatte && surface.splitTopBg && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 z-0 h-[56%] overflow-hidden border-b-2 border-dashed border-[var(--cel-ink)]/55 ${
            isSm ? 'rounded-t-[9px]' : 'rounded-t-[14px]'
          }`}
          style={{ backgroundColor: surface.splitTopBg, opacity: 0.24 }}
        />
      )}

      {/* z-0: Matte / Locked Dashed Collector Stitch Border */}
      {(isMatte || isLocked) && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute z-0 ${
            isSm ? 'inset-[3.5px] rounded-[8px]' : 'inset-[5px] rounded-[12px]'
          }`}
          style={{
            border: `1.75px dashed ${surface.innerBorder}`,
            opacity: isLocked ? 0.6 : 0.85,
          }}
        />
      )}

      {/* z-0: Shiny & Metallic Recessed Inner Card Face (Leaves Chunky 7-9px Outer Enamel/Gold Bevel Visible!) */}
      {(isShiny || isMetallic) && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute z-0"
          style={{
            inset: `${frameThickness}px`,
            borderRadius: isSm ? '7px' : '10px',
            backgroundColor: surface.faceBg,
            border: isMetallic
              ? '2px solid var(--cel-ink)'
              : `2px solid ${surface.innerBorder}`,
            boxShadow: isMetallic
              ? 'inset 1.5px 1.5px 0 var(--cel-velvet-highlight), inset -1.5px -2px 0 rgba(0,0,0,0.45)'
              : 'inset 1.5px 1.5px 0 rgba(255,255,255,0.75)',
          }}
        />
      )}

      {/* z-10: Clipped Visual Hardware & Gloss Layer (Independently clipped so item artwork can break frame!) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-10 overflow-hidden ${radiusClass}`}
      >
        {/* ALWAYS-VISIBLE 2-Tone Diagonal Comic Gloss Stripes on Rare Shiny Cards (Matches Sample Image 1 & 2) */}
        {isShiny && <span className="cel-static-gloss" />}

        {/* Hover Diagonal Shine Sweep (Strictly Rare+ Shiny & Metallic) */}
        {(isShiny || isMetallic) && <span className="cel-shine-band" />}

        {/* Matte Folded Paper Dog-Ear Bottom-Right Corner Shadow (Matches Sample Image 1 Common) */}
        {isMatte && !isSm && (
          <span
            className="absolute bottom-0 right-0 h-5 w-5"
            style={{
              background:
                'linear-gradient(135deg, transparent 48%, var(--cel-ink) 48%, var(--cel-ink) 55%, #5C493D 55%)',
              opacity: 0.72,
            }}
          />
        )}

        {/* Shiny Subtle Bottom-Right Bevel Corner Fold */}
        {isShiny && !isSm && (
          <span
            className="absolute bottom-0 right-0 h-5 w-5"
            style={{
              background: `linear-gradient(135deg, transparent 50%, ${surface.frameShadow} 50%)`,
              opacity: 0.6,
            }}
          />
        )}

        {/* EPIC: 4 Chunky Quarter-Circle Brass Corner Brackets + Side Rail Rivets (Matches Tabletop Minis) */}
        {isMetallic && surface.isEpicBracket && (
          <>
            {(
              [
                { cls: 'left-0 top-0 rounded-br-xl border-r-2 border-b-2', glint: true },
                { cls: 'right-0 top-0 rounded-bl-xl border-l-2 border-b-2', glint: false },
                { cls: 'left-0 bottom-0 rounded-tr-xl border-r-2 border-t-2', glint: false },
                { cls: 'right-0 bottom-0 rounded-tl-xl border-l-2 border-t-2', glint: true },
              ] as const
            ).map((corner, idx) => (
              <span
                key={idx}
                className={`absolute flex items-center justify-center border-[var(--cel-ink)] ${corner.cls}`}
                style={{
                  width: isSm ? 13 : 18,
                  height: isSm ? 13 : 18,
                  backgroundColor: surface.bracketColor,
                  boxShadow: `inset 1px 1px 0 ${surface.rivetHighlight}, inset -1px -1px 0 #9D6A15`,
                }}
              >
                <span
                  className="rounded-full border border-[var(--cel-ink)]"
                  style={{
                    width: isSm ? 4 : 5,
                    height: isSm ? 4 : 5,
                    backgroundColor: surface.rivetHighlight,
                  }}
                />
                {corner.glint && !isSm && (
                  <svg
                    viewBox="0 0 12 12"
                    className="cel-rivet-glint h-4 w-4 shrink-0"
                    style={{ position: 'absolute' }}
                  >
                    <path
                      d="M6 0.5L7.3 4.7L11.5 6L7.3 7.3L6 11.5L4.7 7.3L0.5 6L4.7 4.7Z"
                      fill="#FFF8D2"
                      stroke="#2A1E24"
                      strokeWidth="0.9"
                    />
                  </svg>
                )}
              </span>
            ))}
            {/* Side Rail Mid-Rivets */}
            {!isSm && (
              <>
                <span
                  className="absolute left-[2px] top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full border border-[var(--cel-ink)]"
                  style={{ backgroundColor: surface.rivetColor }}
                />
                <span
                  className="absolute right-[2px] top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full border border-[var(--cel-ink)]"
                  style={{ backgroundColor: surface.rivetColor }}
                />
              </>
            )}
          </>
        )}

        {/* MYTHIC: 4 Prominent Gleaming Gold Corner Rivets + Hover Star Glint (Matches Grand Mini) */}
        {isMetallic && !surface.isEpicBracket && (
          <>
            {[
              { top: isSm ? 2 : 3, left: isSm ? 2 : 3, glint: true },
              { top: isSm ? 2 : 3, right: isSm ? 2 : 3, glint: false },
              { bottom: isSm ? 2 : 3, left: isSm ? 2 : 3, glint: false },
              { bottom: isSm ? 2 : 3, right: isSm ? 2 : 3, glint: true },
            ].map((pos, idx) => (
              <span
                key={idx}
                className="absolute flex items-center justify-center rounded-full"
                style={{
                  ...pos,
                  width: rivetSize,
                  height: rivetSize,
                  backgroundColor: surface.rivetColor,
                  border: '1.5px solid var(--cel-ink)',
                  boxShadow: `inset 1.5px 1.5px 0 ${surface.rivetHighlight}, inset -1px -1px 0 #A86D12`,
                }}
              >
                {pos.glint && !isSm && (
                  <svg
                    viewBox="0 0 12 12"
                    className="cel-rivet-glint h-4 w-4 shrink-0"
                    style={{ position: 'absolute' }}
                  >
                    <path
                      d="M6 0.5L7.3 4.7L11.5 6L7.3 7.3L6 11.5L4.7 7.3L0.5 6L4.7 4.7Z"
                      fill="#FFF8D2"
                      stroke="#2A1E24"
                      strokeWidth="0.9"
                    />
                  </svg>
                )}
              </span>
            ))}
          </>
        )}
      </span>

      {/* z-[15]: Primary Content Slot (respects outer enamel/gold bevel inset so hardware is never covered) */}
      <div
        className={`relative z-[15] flex h-full w-full flex-col justify-between ${
          surface.isDarkWell ? 'text-[#FAF5EA]' : 'text-[var(--text-ink)]'
        }`}
        style={{
          padding: isShiny || isMetallic ? `${Math.max(4, frameThickness - 2)}px` : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
};

/* ============================================================================
   CEL ART WELL & STAT PILL HELPERS (Exact Sample Image 1 & 2 Card Anatomy)
   ============================================================================ */
export interface CelArtWellProps {
  rarity: Rarity;
  owned?: boolean;
  shader?: ShaderEffect;
  cardVariant?: CardVariant;
  accentTheme?: readonly string[];
  className?: string;
  children: React.ReactNode;
}

/**
 * Recessed inner art window matching Sample Image 1:
 * - Common/Uncommon: Warm recessed parchment box (#EDE2CB) with crisp inner frame
 * - Rare: Aqua/enamel recessed box (#99D6E4) with teal frame
 * - Epic/Mythic: Deep plum velvet box (#261B36) with gold/brass inner outline
 * Artwork inside breaks cleanly past the top border!
 */
export const CelArtWell: React.FC<CelArtWellProps> = ({
  rarity,
  owned = true,
  shader = 'none',
  cardVariant = 'standard',
  accentTheme,
  className = '',
  children,
}) => {
  const material = resolveCelMaterial(rarity, owned, shader, cardVariant);
  const surface = resolveCelSurface(rarity, material, accentTheme);

  return (
    <div
      className={`relative flex w-full items-center justify-center overflow-visible rounded-xl p-1 ${className}`}
      style={{
        backgroundColor: surface.wellBg,
        border: `2px solid ${surface.wellBorder}`,
        boxShadow: surface.isDarkWell
          ? 'inset 0 2px 0 rgba(255, 240, 200, 0.14), inset 0 -3px 0 rgba(0, 0, 0, 0.42)'
          : 'inset 0 2px 0 rgba(255, 255, 255, 0.45), inset 0 -2px 0 rgba(42, 30, 36, 0.1)',
      }}
    >
      {children}
    </div>
  );
};

export interface CelStatPillProps {
  rarity: Rarity;
  owned?: boolean;
  shader?: ShaderEffect;
  cardVariant?: CardVariant;
  accentTheme?: readonly string[];
  label: React.ReactNode;
  size?: 'xs' | 'sm';
  className?: string;
}

/**
 * Chunky #2A1E24-outlined collector stat pill (+12 Style, +28 Style, +64 Style)
 * directly matching Sample Images 1, 2, and 3!
 */
export const CelStatPill: React.FC<CelStatPillProps> = ({
  rarity,
  owned = true,
  shader = 'none',
  cardVariant = 'standard',
  accentTheme,
  label,
  size = 'sm',
  className = '',
}) => {
  const material = resolveCelMaterial(rarity, owned, shader, cardVariant);
  const surface = resolveCelSurface(rarity, material, accentTheme);

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border-[1.75px] border-[var(--cel-ink)] font-mono-num font-black leading-none whitespace-nowrap ${
        size === 'xs' ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[10px]'
      } ${className}`}
      style={{
        backgroundColor: surface.pillBg,
        color: surface.pillText,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45), 0 1.5px 0 rgba(42,30,36,0.22)',
      }}
    >
      {label}
    </span>
  );
};

/* ============================================================================
   CEL VITRINE (Riveted Wooden Curio Cabinet Shadowbox — Matches Sample Image 3)
   ============================================================================ */
export interface CelVitrineProps {
  frameBg: string;
  frameBorder: string;
  isDark?: boolean;
  displayOnlyLabel?: string;
  className?: string;
  children: React.ReactNode;
}

export const CelVitrine: React.FC<CelVitrineProps> = ({
  frameBg,
  frameBorder,
  displayOnlyLabel = 'DISPLAY ONLY',
  className = '',
  children,
}) => {
  return (
    <div
      className={`relative rounded-[26px] p-5 sm:p-7 transition-all ${className}`}
      style={{
        background: frameBg,
        border: '3.5px solid var(--cel-ink)',
        boxShadow:
          'inset 3px 3px 0 rgba(255, 232, 195, 0.36), inset -4px -5px 0 rgba(26, 12, 4, 0.44), 5px 6px 0 0 var(--cel-shadow)',
      }}
    >
      {/* Inner Beveled Wood Molding Groove */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[12px] sm:inset-[16px] z-0 rounded-[18px]"
        style={{
          border: '2px solid var(--cel-ink)',
          boxShadow:
            'inset 2px 2px 0 rgba(28, 12, 4, 0.35), inset -2px -2px 0 rgba(255, 232, 195, 0.25)',
        }}
      />

      {/* 4 Chunky Riveted Brass Corner Brackets (Matches Sample Image 3 Curio Cabinet) */}
      {(
        [
          'left-1 top-1 rounded-tl-[20px] rounded-br-lg',
          'right-1 top-1 rounded-tr-[20px] rounded-bl-lg',
          'left-1 bottom-1 rounded-bl-[20px] rounded-tr-lg',
          'right-1 bottom-1 rounded-br-[20px] rounded-tl-lg',
        ] as const
      ).map((posClass, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          className={`pointer-events-none absolute z-10 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center border-2 border-[var(--cel-ink)] bg-[#D9A23E] ${posClass}`}
          style={{
            boxShadow: 'inset 2px 2px 0 #FCE296, inset -2px -2px 0 #966213',
          }}
        >
          <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-[var(--cel-ink)] bg-[#F7D260]" />
        </span>
      ))}

      {/* Top & Bottom Rail Brass Rivets */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-14 right-14 top-2 z-10 hidden items-center justify-around sm:flex"
      >
        {[0, 1, 2, 3].map((n) => (
          <span
            key={n}
            className="h-2.5 w-2.5 rounded-full border-[1.5px] border-[var(--cel-ink)] bg-[#D9A23E]"
            style={{ boxShadow: 'inset 0.75px 0.75px 0 #FCE296' }}
          />
        ))}
      </span>

      {/* Left & Right Rail Brass Rivets */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-16 left-2 top-16 z-10 hidden flex-col items-center justify-around sm:flex"
      >
        {[0, 1, 2].map((n) => (
          <span
            key={n}
            className="h-2.5 w-2.5 rounded-full border-[1.5px] border-[var(--cel-ink)] bg-[#D9A23E]"
            style={{ boxShadow: 'inset 0.75px 0.75px 0 #FCE296' }}
          />
        ))}
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-16 right-2 top-16 z-10 hidden flex-col items-center justify-around sm:flex"
      >
        {[0, 1, 2].map((n) => (
          <span
            key={n}
            className="h-2.5 w-2.5 rounded-full border-[1.5px] border-[var(--cel-ink)] bg-[#D9A23E]"
            style={{ boxShadow: 'inset 0.75px 0.75px 0 #FCE296' }}
          />
        ))}
      </span>

      {/* Inner Shadowbox Stage Content */}
      <div
        className="relative z-[15] rounded-2xl"
        style={{
          outline: `1.5px solid ${frameBorder}`,
          outlineOffset: '2px',
        }}
      >
        {children}
      </div>

      {/* Riveted DISPLAY ONLY Cream Plaque Pinned Directly to Lower Wood Rail (Matches Sample Image 3) */}
      {displayOnlyLabel && (
        <div className="pointer-events-none relative z-20 -mb-2.5 sm:-mb-4 mt-4 flex justify-center">
          <div
            className="inline-flex items-center gap-3 rounded-xl border-[2.5px] border-[var(--cel-ink)] bg-[#FAF3E2] px-5 py-1.5 text-xs font-black tracking-[0.14em] text-[#2A1E24]"
            style={{
              boxShadow:
                'inset 1.5px 1.5px 0 #FFFFFF, inset -1.5px -2px 0 #DFCFAF, 2.5px 3px 0 0 var(--cel-shadow)',
            }}
          >
            <span className="h-2 w-2 rounded-full border border-[#2A1E24] bg-[#D9A23E]" />
            <span>{displayOnlyLabel}</span>
            <span className="h-2 w-2 rounded-full border border-[#2A1E24] bg-[#D9A23E]" />
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   CEL SERIES TRAY (Stitched Brass-Bracketed Series Slab — Matches Sample Image 1)
   ============================================================================ */
export interface CelSeriesTrayProps {
  title: string;
  seriesBadge?: string;
  collectedCount: number;
  requiredCount: number;
  accentTheme?: readonly string[];
  locked?: boolean;
  grandPrizeName?: string;
  grandPrizeThumb?: React.ReactNode;
  canClaimGrandPrize?: boolean;
  isGrandPrizeClaimed?: boolean;
  onClaimGrandPrize?: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  tutorialTarget?: string;
}

export const CelSeriesTray: React.FC<CelSeriesTrayProps> = ({
  title,
  seriesBadge,
  collectedCount,
  requiredCount,
  accentTheme,
  locked = false,
  grandPrizeName,
  grandPrizeThumb,
  canClaimGrandPrize = false,
  isGrandPrizeClaimed = false,
  onClaimGrandPrize,
  children,
  footer,
  className = '',
  tutorialTarget,
}) => {
  const safeReq = Math.max(1, requiredCount);
  const pct = Math.min(100, Math.round((collectedCount / safeReq) * 100));
  const tones = accentTheme?.[0] ? deriveCelTones(accentTheme[0]) : null;
  const segmentCount = 8;
  const filledSegments = Math.round((pct / 100) * segmentCount);

  return (
    <div
      data-tutorial-target={tutorialTarget}
      className={`cel-box relative mt-2 flex flex-col justify-between rounded-[22px] p-3.5 pt-5 ${
        locked ? 'opacity-92' : 'cel-box-interactive'
      } ${className}`}
      style={{
        borderWidth: '3px',
        backgroundColor: 'var(--cel-tray-frame)',
        boxShadow:
          'inset 2.5px 2.5px 0 var(--cel-bevel-light), inset -2.5px -3.5px 0 var(--cel-tray-shadow), 4px 5px 0 0 var(--cel-shadow)',
      }}
    >
      {/* Perimeter Dashed Collector Stitch Frame */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[6px] z-0 rounded-[15px]"
        style={{
          border: '1.75px dashed var(--cel-ink)',
          opacity: 0.48,
        }}
      />

      {/* 4 Chunky Riveted Brass Corner Brackets (Matches Sample Image 1 Hobby Vault Tray) */}
      {(
        [
          'left-0.5 top-0.5 rounded-tl-[17px] rounded-br-lg',
          'right-0.5 top-0.5 rounded-tr-[17px] rounded-bl-lg',
          'left-0.5 bottom-0.5 rounded-bl-[17px] rounded-tr-lg',
          'right-0.5 bottom-0.5 rounded-br-[17px] rounded-tl-lg',
        ] as const
      ).map((pos, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          className={`pointer-events-none absolute z-10 flex h-5 w-5 items-center justify-center border-2 border-[var(--cel-ink)] bg-[#D9A23E] ${pos}`}
          style={{
            boxShadow: 'inset 1px 1px 0 #FCE296, inset -1px -1px 0 #966213',
          }}
        >
          <span className="h-1.5 w-1.5 rounded-full border border-[var(--cel-ink)] bg-[#FBE294]" />
        </span>
      ))}

      {/* Top Centered Cream Series Title Plaque Straddling Upper Rail (Matches Sample Image 1) */}
      <div className="absolute left-1/2 top-0 z-20 -translate-x-1/2 -translate-y-1/2">
        <div
          className="inline-flex max-w-[92vw] items-center gap-1.5 rounded-lg border-2 border-[var(--cel-ink)] bg-[#FAF4E6] px-3 py-0.5 text-[10.5px] font-black tracking-wide text-[#2A1E24] whitespace-nowrap"
          style={{
            boxShadow: 'inset 1px 1px 0 #FFFFFF, 0 2px 0 0 rgba(42,30,36,0.32)',
          }}
        >
          {seriesBadge && (
            <span
              className="rounded px-1.5 py-0.5 text-[9px] font-black uppercase text-white"
              style={{ backgroundColor: locked ? '#5A626B' : tones ? tones.base : '#26676C' }}
            >
              {seriesBadge}
            </span>
          )}
          <span className="uppercase">{title}</span>
          <span className="opacity-45">•</span>
          <span className="font-mono-num">
            {locked ? 'LOCKED' : `${collectedCount}/${safeReq}`}
          </span>
        </div>
      </div>

      {/* Main Tray Content */}
      <div className="relative z-[15] flex flex-1 flex-col justify-between gap-2.5">
        {/* Recessed Dark Espresso Collector Channel Holding Mini-Cards & Gold GP Spotlight */}
        <div
          className="rounded-2xl border-[2.5px] border-[var(--cel-ink)] p-2.5"
          style={{
            backgroundColor: 'var(--cel-tray-channel)',
            boxShadow:
              'inset 0 3px 0 rgba(0,0,0,0.45), inset 0 -1.5px 0 rgba(255,240,210,0.12)',
          }}
        >
          <div className="flex items-stretch gap-2">
            {/* Left/Center Mini-Card Slots */}
            <div className="min-w-0 flex-1">{children}</div>

            {/* Right: Gold-Framed Grand Prize (GP) Spotlight Slot with Dangling Brass GP Tag */}
            {grandPrizeName && (
              <div className="relative flex w-20 sm:w-24 shrink-0 flex-col items-center">
                <div
                  className="flex h-full w-full flex-col items-center justify-between rounded-xl border-2 border-[var(--cel-ink)] bg-[#E6A826] p-1"
                  style={{
                    boxShadow:
                      'inset 1.5px 1.5px 0 #FCE08B, inset -1.5px -2px 0 #AD6F12',
                  }}
                >
                  <div className="flex w-full flex-1 flex-col items-center justify-center rounded-lg border border-[var(--cel-ink)] bg-[#342646] px-1 py-1 text-center">
                    {grandPrizeThumb ? (
                      <div className="cel-box-art-stage flex items-center justify-center">
                        {grandPrizeThumb}
                      </div>
                    ) : (
                      <Crown className="h-5 w-5 text-[#FBE18D]" />
                    )}
                    <span className="mt-0.5 text-[8px] font-black leading-tight text-[#FBE39A]">
                      {grandPrizeName}
                    </span>
                  </div>
                </div>
                {/* Dangling Brass GP Ribbon Tag */}
                {canClaimGrandPrize && onClaimGrandPrize ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      soundEngine.playReveal('mythic');
                      onClaimGrandPrize();
                    }}
                    className="-mt-2 z-20 rounded-md border-[1.75px] border-[var(--cel-ink)] bg-[#F7D260] px-2 py-0.5 text-[9px] font-black text-[#2A1E24] shadow-xs cursor-pointer hover:brightness-105"
                  >
                    CLAIM GP
                  </button>
                ) : (
                  <span
                    className={`-mt-2 z-20 rounded-md border-[1.75px] border-[var(--cel-ink)] px-2 py-0.5 font-mono-num text-[9px] font-black ${
                      isGrandPrizeClaimed
                        ? 'bg-[#2F7D5C] text-white'
                        : 'bg-[#E6A826] text-[#2A1E24]'
                    }`}
                  >
                    {isGrandPrizeClaimed ? 'OWNED' : 'GP'}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Dark-Tracked Segmented Progress Bar (Matches Sample Image 1: 12 / 36 COLLECTED) */}
        <div
          className="flex items-center gap-2 rounded-xl border-[2.5px] border-[var(--cel-ink)] bg-[#2B2127] px-2 py-1.5"
          aria-label={`${collectedCount} of ${safeReq} collected`}
        >
          <div className="grid flex-1 grid-cols-8 gap-1">
            {Array.from({ length: segmentCount }).map((_, segIdx) => {
              const lit = segIdx < filledSegments;
              const isGoldCap = segIdx >= segmentCount - 2;
              return (
                <span
                  key={segIdx}
                  className="h-3 rounded-[4px] border border-[var(--cel-ink)] transition-colors"
                  style={{
                    backgroundColor: lit
                      ? isGoldCap
                        ? '#F2C14E'
                        : '#57B8CC'
                      : '#42353D',
                    boxShadow: lit ? 'inset 0 1.5px 0 rgba(255,255,255,0.45)' : undefined,
                  }}
                />
              );
            })}
          </div>
          <span className="shrink-0 font-mono-num text-[10px] font-black tracking-wide text-[#FAF3E2]">
            {locked ? (
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3" /> LOCKED
              </span>
            ) : (
              `${collectedCount} / ${safeReq} COLLECTED`
            )}
          </span>
        </div>

        {/* Optional Footer Actions */}
        {footer && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">{footer}</div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   CEL LEDGER TABLE (Perforated Closet & Stats Ledger — Matches Sample Image 3)
   ============================================================================ */
export interface CelLedgerShellProps {
  title?: string;
  rightMeta?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const CelLedgerShell: React.FC<CelLedgerShellProps> = ({
  title = 'CLOSET & STATS LEDGER',
  rightMeta,
  className = '',
  children,
  footer,
}) => {
  return (
    <div className={`cel-ledger ${className}`}>
      {/* Dark Charcoal Riveted Binder Header Bar (Matches Sample Image 3 Top Strip) */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b-[2.5px] border-[var(--cel-ink)] px-3.5 py-2.5 text-[#FAF4E8]"
        style={{ backgroundColor: 'var(--cel-ledger-header)' }}
      >
        <div className="flex items-center gap-2.5">
          <span className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full border border-black/60 bg-[#201A1E]" />
            <span className="h-2.5 w-2.5 rounded-full border border-black/60 bg-[#201A1E]" />
            <span className="h-2.5 w-2.5 rounded-full border border-black/60 bg-[#201A1E]" />
          </span>
          <span className="font-display text-xs sm:text-sm font-black tracking-wider uppercase">
            {title}
          </span>
        </div>
        {rightMeta && (
          <div className="font-mono-num text-[11px] font-bold text-[#FAF4E8]/90">{rightMeta}</div>
        )}
      </div>

      {/* Ledger Cream Rows Container */}
      <div className="p-3 sm:p-3.5">{children}</div>

      {footer}

      {/* Perforated Punched-Hole Bottom Strip (Matches Sample Image 3) */}
      <div className="cel-ledger-punch-bar h-5 w-full" aria-hidden="true" />
    </div>
  );
};

export interface CelLedgerRowProps {
  spineColor: string;
  interactive?: boolean;
  dimmed?: boolean;
  onClick?: () => void;
  leftThumb?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  statsSlot?: React.ReactNode;
  statusSlot?: React.ReactNode;
}

/**
 * Responsive Perforated Ledger Row matching Sample Image 3:
 * - Full-height FLUSH left color-keyed spine block separated by a crisp 2.5px #2A1E24 vertical line
 * - Subtle motion tier (1px press + tint highlight) for smooth fast scrolling
 * - Mobile (<640px): stacks into 2 clean lines with >=44px tap targets and zero title truncation
 */
export const CelLedgerRow: React.FC<CelLedgerRowProps> = ({
  spineColor,
  interactive = false,
  dimmed = false,
  onClick,
  leftThumb,
  title,
  subtitle,
  statsSlot,
  statusSlot,
}) => {
  return (
    <div
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={interactive ? onClick : undefined}
      onKeyDown={
        interactive && onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`cel-ledger-row flex min-h-[56px] items-stretch overflow-hidden ${
        interactive ? 'cursor-pointer' : ''
      } ${dimmed ? 'opacity-78' : ''}`}
    >
      {/* Full-Height Flush Color-Keyed Spine Band + Crisp Vertical Ink Seam (Sample Image 3) */}
      <span
        aria-hidden="true"
        className="w-4 sm:w-5 shrink-0 border-r-[2.5px] border-[var(--cel-ink)]"
        style={{
          backgroundColor: spineColor,
          boxShadow: 'inset 2px 0 0 rgba(255,255,255,0.28)',
        }}
      />

      {/* Responsive Row Content */}
      <div className="flex flex-1 flex-col justify-center gap-1.5 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        {/* Line 1: Optional Thumb + Full Non-Truncated Title + Subtitle */}
        <div className="flex min-w-0 items-center gap-2.5">
          {leftThumb && <div className="shrink-0">{leftThumb}</div>}
          <div className="min-w-0">
            <div className="font-display text-sm font-black leading-snug text-[var(--text-ink)]">
              {title}
            </div>
            {subtitle && (
              <div className="mt-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                {subtitle}
              </div>
            )}
          </div>
        </div>

        {/* Line 2 (Mobile) / Right Side (Desktop): Outlined Stat Pills + Equipped/Need Badge */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:shrink-0 sm:justify-end">
          {statsSlot && <div className="flex flex-wrap items-center gap-1.5">{statsSlot}</div>}
          {statusSlot && <div className="shrink-0">{statusSlot}</div>}
        </div>
      </div>
    </div>
  );
};
