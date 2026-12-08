import React, { useId } from 'react';
import { Rarity } from '../game/types';

interface RarityHangTagProps {
  rarity: Rarity;
  serialNumber?: number;
  secretChase?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const HANG_TAG_STYLE: Record<
  Rarity,
  {
    topLabel: string;
    subLabel: string;
    fill: string;
    backFill: string;
    litStars: number;
  }
> = {
  common: {
    topLabel: 'COMMON',
    subLabel: 'SLATE',
    fill: '#8C97A4',
    backFill: '#6B7684',
    litStars: 1,
  },
  uncommon: {
    topLabel: 'UNCOMMON',
    subLabel: 'MINT',
    fill: '#8CE0B4',
    backFill: '#5EB689',
    litStars: 2,
  },
  rare: {
    topLabel: 'RARE',
    subLabel: 'COBALT',
    fill: '#5298E2',
    backFill: '#3574B9',
    litStars: 2,
  },
  epic: {
    topLabel: 'EPIC',
    subLabel: 'VIOLET',
    fill: '#BD7BF2',
    backFill: '#9352CA',
    litStars: 3,
  },
  mythic: {
    topLabel: 'MYTHIC',
    subLabel: 'GOLD',
    fill: '#F7D260',
    backFill: '#C79B2D',
    litStars: 3,
  },
};

/**
 * Physical String-Tied Cardboard Rarity Hang-Tag (Style Sheet 1 & 3):
 * Twin-layered angled retail tag with looped twine, 3-star rarity bar,
 * Holographic Gold Foil shimmer for Mythic, and stamped collector Serial #.
 */
export const RarityHangTag: React.FC<RarityHangTagProps> = ({
  rarity,
  serialNumber,
  secretChase = false,
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const meta = HANG_TAG_STYLE[rarity];
  const dims =
    size === 'sm'
      ? { w: 66, h: 86 }
      : size === 'lg'
        ? { w: 112, h: 146 }
        : { w: 86, h: 112 };

  const serialText =
    typeof serialNumber === 'number'
      ? `#${String(serialNumber).padStart(3, '0')}`
      : null;

  const isHoloTag = rarity === 'mythic' || secretChase;

  return (
    <svg
      width={dims.w}
      height={dims.h}
      viewBox="0 0 110 144"
      className={`select-none overflow-visible drop-shadow-[2px_3px_0_rgba(30,26,29,0.32)] ${className}`}
      role="img"
      aria-label={`${meta.topLabel} ${meta.subLabel} hang-tag${serialText ? ` ${serialText}` : ''}`}
    >
      <defs>
        <linearGradient id={`tag_holo_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5C542" />
          <stop offset="28%" stopColor="#FCE997" />
          <stop offset="52%" stopColor="#A6EBF9" />
          <stop offset="72%" stopColor="#F4B6E2" />
          <stop offset="100%" stopColor="#F5CA54" />
        </linearGradient>
      </defs>

      {/* Looped Vintage Twine String */}
      <path
        d="M57 26C44 6 12 4 8 24c-4 18 14 28 32 10 8-8 14-8 19-6"
        fill="none"
        stroke="#1E1A1D"
        strokeWidth="6.2"
        strokeLinecap="round"
      />
      <path
        d="M57 26C44 6 12 4 8 24c-4 18 14 28 32 10 8-8 14-8 19-6"
        fill="none"
        stroke="#C5A985"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Back Twin-Layer Cardboard Shadow Tag */}
      <g transform="rotate(9 62 78)">
        <path
          d="M36 22L74 22L96 42L96 130L24 130L24 42Z"
          fill={meta.backFill}
          stroke="#1E1A1D"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
      </g>

      {/* Front Die-Cut Hang-Tag */}
      <g transform="rotate(14 58 76)">
        <path
          d="M32 22L72 22L94 42L94 128L20 128L20 42Z"
          fill={isHoloTag ? `url(#tag_holo_${uid})` : meta.fill}
          stroke="#1E1A1D"
          strokeWidth="3.6"
          strokeLinejoin="round"
        />

        {/* Punched Grommet Hole */}
        <circle cx="54" cy="34" r="5" fill="#FAF8F5" stroke="#1E1A1D" strokeWidth="2.8" />

        {secretChase ? (
          <>
            <text
              x="57"
              y="62"
              textAnchor="middle"
              fontSize="13.5"
              fontWeight="900"
              fill="#1E1A1D"
              fontFamily="Space Grotesk, sans-serif"
            >
              SECRET
            </text>
            <text
              x="57"
              y="77"
              textAnchor="middle"
              fontSize="13.5"
              fontWeight="900"
              fill="#1E1A1D"
              fontFamily="Space Grotesk, sans-serif"
            >
              CHASE
            </text>
            <text
              x="57"
              y="91"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="800"
              fill="#1E1A1D"
              fontFamily="JetBrains Mono, monospace"
            >
              VARIANT
            </text>
            <line x1="30" y1="98" x2="84" y2="98" stroke="#1E1A1D" strokeWidth="2" />
            <text
              x="57"
              y="116"
              textAnchor="middle"
              fontSize="15"
              fontWeight="900"
              fill="#1E1A1D"
              fontFamily="JetBrains Mono, monospace"
            >
              {serialText ?? '#111'}
            </text>
          </>
        ) : (
          <>
            <text
              x="57"
              y="64"
              textAnchor="middle"
              fontSize={rarity === 'uncommon' ? '12' : '14.5'}
              fontWeight="900"
              fill="#1E1A1D"
              fontFamily="Space Grotesk, sans-serif"
            >
              {meta.topLabel}
            </text>
            <text
              x="57"
              y="81"
              textAnchor="middle"
              fontSize="13"
              fontWeight="800"
              fill="#1E1A1D"
              fontFamily="Space Grotesk, sans-serif"
            >
              {meta.subLabel}
            </text>

            {rarity === 'mythic' ? (
              <>
                <text
                  x="57"
                  y="95"
                  textAnchor="middle"
                  fontSize="7.4"
                  fontWeight="800"
                  fill="#1E1A1D"
                  fontFamily="JetBrains Mono, monospace"
                >
                  HOLOGRAPHIC FOIL
                </text>
                <line x1="30" y1="101" x2="84" y2="101" stroke="#1E1A1D" strokeWidth="2" />
                <text
                  x="57"
                  y="118"
                  textAnchor="middle"
                  fontSize="14.5"
                  fontWeight="900"
                  fill="#1E1A1D"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {serialText ?? '#042'}
                </text>
              </>
            ) : (
              <>
                {/* 3-Star Rating Row (Style Sheet 1!) */}
                {[0, 1, 2].map((i) => {
                  const cx = 39 + i * 18;
                  const lit = i < meta.litStars;
                  return (
                    <path
                      key={i}
                      d={`M${cx} 99l2.4 4.8 5.3.7-3.9 3.7.9 5.3-4.7-2.5-4.7 2.5.9-5.3-3.9-3.7 5.3-.7z`}
                      fill={lit ? '#FACC15' : '#94A3B8'}
                      stroke="#1E1A1D"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                  );
                })}
                {serialText && (
                  <text
                    x="57"
                    y="123"
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="800"
                    fill="#1E1A1D"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {serialText}
                  </text>
                )}
              </>
            )}
          </>
        )}
      </g>
    </svg>
  );
};

/**
 * Gold Scalloped "Mythic" Collector Seal (Style Sheet 3!)
 */
export const MythicStarburstSeal: React.FC<{ label?: string; size?: number; className?: string }> = ({
  label = 'Mythic',
  size = 54,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 84 84"
      className={`select-none overflow-visible drop-shadow-[1px_2px_0_#1E1A1D] ${className}`}
      role="img"
      aria-label={`${label} collector seal`}
    >
      <defs>
        <linearGradient id={`seal_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FCE797" />
          <stop offset="50%" stopColor="#E6B245" />
          <stop offset="100%" stopColor="#B8821D" />
        </linearGradient>
      </defs>
      <path
        d="M42 4l6.5 9.2 11.1-2.1 1.7 11.1 10.7 3.7-4.1 10.5 7.4 8.5-8.9 7 2.4 11-11.1 1.9-3.4 10.8-10.6-3.9-8.3 7.6-7.2-8.7-11 2.7-2.1-11.1-10.8-3.2 3.7-10.7-7.7-8.2 8.7-7.3-2.9-10.9 11-2.3 3-10.9 10.7 3.5L42 4z"
        fill={`url(#seal_${uid})`}
        stroke="#1E1A1D"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <text
        x="42"
        y="47"
        textAnchor="middle"
        fontSize="16"
        className="font-comic"
        fill="#1E1A1D"
      >
        {label}
      </text>
    </svg>
  );
};

/**
 * Spiky Coral-Red "NEW!" Comic Starburst Sticker (Style Sheet 1 & 2!)
 */
export const NewStarburstBadge: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="64"
    height="54"
    viewBox="0 0 96 80"
    className={`select-none overflow-visible drop-shadow-[2px_3px_0_#1E1A1D] ${className}`}
    role="img"
    aria-label="New discovery"
  >
    <path
      d="M48 4l9 13 15-8 2 16 17 2-8 14 11 12-16 6 2 16-16-4-9 13-11-12-16 4 2-16-16-6 11-12-8-14 17-2 2-16 15 8z"
      fill="#E45B4C"
      stroke="#1E1A1D"
      strokeWidth="3.5"
      strokeLinejoin="round"
    />
    <text
      x="48"
      y="49"
      textAnchor="middle"
      fontSize="24"
      className="font-comic"
      fill="#FFF380"
      stroke="#1E1A1D"
      strokeWidth="1.8"
      paintOrder="stroke"
    >
      NEW!
    </text>
  </svg>
);
