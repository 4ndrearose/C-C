import React, { useRef, useState } from 'react';
import { getSlabGradeMeta } from '../game/itemEngine';
import { CardVariant, Rarity, ShaderEffect } from '../game/types';
import { CelBox, CelDensity, CelMaterial } from './CelBox';

interface FoilCardProps {
  rarity: Rarity;
  shader?: ShaderEffect;
  cardVariant?: CardVariant;
  slabGrade?: number;
  serialNumber?: number;
  compactSlab?: boolean;
  /** Default false in dense grids (60fps Crisp Toybox Tactile); true in Unboxing / Reveal modals (Juicy tier). */
  enableTilt?: boolean;
  owned?: boolean;
  equipped?: boolean;
  materialOverride?: CelMaterial;
  density?: CelDensity;
  accentTheme?: readonly string[];
  interactive?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Single-shell collector showcase wrapper powered directly by <CelBox> (zero double-wrapping!):
 * - Grid default (enableTilt=false): Crisp Toybox Tactile hover lift, flush press, rarity-scaled matte/shiny/metallic trims.
 * - Reveal modals (enableTilt=true): Adds cursor-reactive 3D parallax, rainbow/gold holo sheen & floating sparkles.
 * - Optional Acrylic Collector Display Case ("Slab") header with grade & serial #.
 */
export const FoilCard: React.FC<FoilCardProps> = ({
  rarity,
  shader = 'none',
  cardVariant = 'standard',
  slabGrade,
  serialNumber,
  compactSlab = false,
  enableTilt = false,
  owned = true,
  equipped = false,
  materialOverride,
  density = 'md',
  accentTheme,
  interactive = true,
  className = '',
  children,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 50, hovered: false });

  const hasFoil =
    owned &&
    (rarity === 'rare' ||
      rarity === 'epic' ||
      rarity === 'mythic' ||
      shader === 'holographic' ||
      shader === 'goldLeaf' ||
      cardVariant !== 'standard' ||
      Boolean(slabGrade));

  const isHolo =
    owned && (rarity === 'mythic' || shader === 'holographic' || cardVariant === 'holo');
  const isGold =
    owned &&
    (shader === 'goldLeaf' ||
      rarity === 'mythic' ||
      cardVariant === 'goldPlated' ||
      (slabGrade !== undefined && slabGrade >= 10));
  const isEpic = owned && (rarity === 'epic' || cardVariant === 'reverseFoil');
  const slabMeta = slabGrade ? getSlabGradeMeta(slabGrade) : null;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enableTilt || !hasFoil || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 10,
      ry: (px - 0.5) * 12,
      mx: Math.round(px * 100),
      my: Math.round(py * 100),
      hovered: true,
    });
  };

  const handlePointerLeave = () => {
    if (!enableTilt || !hasFoil) return;
    setTilt({ rx: 0, ry: 0, mx: 50, my: 50, hovered: false });
  };

  return (
    <CelBox
      boxRef={cardRef}
      rarity={rarity}
      owned={owned}
      equipped={equipped}
      shader={shader}
      cardVariant={cardVariant}
      materialOverride={materialOverride}
      density={density}
      accentTheme={accentTheme}
      interactive={interactive}
      onPointerMove={enableTilt ? handlePointerMove : undefined}
      onPointerLeave={enableTilt ? handlePointerLeave : undefined}
      className={`${
        slabMeta ? 'ring-2 ring-[#94A3B8]/85' : ''
      } ${className}`}
      style={
        enableTilt && hasFoil
          ? {
              transform: tilt.hovered
                ? `perspective(680px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-3px)`
                : 'perspective(680px) rotateX(0deg) rotateY(0deg)',
              willChange: 'transform',
            }
          : undefined
      }
    >
      {/* Physical Acrylic Collector Case Header Bar (PSA-style object slab) */}
      {slabMeta && (
        <div
          className={`relative z-20 -mx-0.5 -mt-0.5 mb-1 flex items-center justify-between gap-1 rounded-t-[10px] border-b-2 border-[var(--cel-ink)] text-white ${
            compactSlab ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[10px]'
          }`}
          style={{ backgroundColor: slabMeta.headerBg }}
        >
          <span className="font-mono-num font-extrabold tracking-tight">
            {compactSlab ? slabMeta.shortLabel : slabMeta.label}
          </span>
          {serialNumber !== undefined && (
            <span className="font-mono-num font-bold opacity-90">
              #{String(serialNumber).padStart(3, '0')}
            </span>
          )}
        </div>
      )}

      {children}

      {/* Acrylic Display Glass Diagonal Reflection (Clipped cleanly to inner radius) */}
      {slabMeta && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-[inherit]"
          style={{
            background: `linear-gradient(${130 + (tilt.mx - 50) * 0.4}deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.04) 36%, transparent 52%, rgba(255,255,255,0.18) 100%)`,
          }}
        />
      )}

      {/* Juicy Tier Only (enableTilt=true): Interactive Rainbow/Gold Foil Shader & Floating Sparkles */}
      {enableTilt && hasFoil && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-[inherit]"
        >
          <div
            className="absolute inset-0 transition-opacity duration-200"
            style={{
              opacity: tilt.hovered ? 0.62 : isHolo ? 0.34 : isGold ? 0.28 : isEpic ? 0.22 : 0.14,
              mixBlendMode: isHolo ? 'color-dodge' : 'overlay',
              background: isHolo
                ? `radial-gradient(circle at ${tilt.mx}% ${tilt.my}%, rgba(255,255,255,0.85) 0%, rgba(244,114,182,0.55) 26%, rgba(56,189,248,0.55) 54%, rgba(250,204,21,0.5) 80%, transparent 100%)`
                : isGold
                  ? `linear-gradient(${115 + (tilt.mx - 50) * 0.9}deg, transparent 15%, rgba(254,240,138,0.88) 45%, rgba(245,158,11,0.55) 58%, transparent 85%)`
                  : isEpic
                    ? `linear-gradient(${125 + (tilt.mx - 50) * 0.8}deg, transparent 18%, rgba(192,132,252,0.75) 46%, rgba(244,114,182,0.6) 60%, transparent 86%)`
                    : `linear-gradient(${120 + (tilt.mx - 50) * 0.7}deg, transparent 22%, rgba(147,197,253,0.7) 50%, transparent 78%)`,
            }}
          />

          {(isHolo || isGold || isEpic) && (
            <svg
              className="absolute inset-0 h-full w-full"
              viewBox="0 0 120 120"
              preserveAspectRatio="none"
            >
              <g
                className="animate-float-slow"
                style={{ opacity: tilt.hovered ? 1 : 0.7 }}
              >
                <path
                  d="M18 18l2.2 5.2L25.5 25l-5.3 2-2.2 5.2-2.2-5.2L10.5 25l5.3-1.8z"
                  fill={isGold ? '#FDE047' : '#F9A8D4'}
                  stroke="#2A1E24"
                  strokeWidth="1.2"
                />
                <path
                  d="M102 26l1.6 3.8 3.8 1.4-3.8 1.4-1.6 3.8-1.6-3.8-3.8-1.4 3.8-1.4z"
                  fill="#7DD3FC"
                  stroke="#2A1E24"
                  strokeWidth="1"
                />
                <path
                  d="M96 92l2 4.6 4.6 1.8-4.6 1.8-2 4.6-2-4.6-4.6-1.8 4.6-1.8z"
                  fill="#FDE047"
                  stroke="#2A1E24"
                  strokeWidth="1.1"
                />
              </g>
            </svg>
          )}
        </div>
      )}
    </CelBox>
  );
};
