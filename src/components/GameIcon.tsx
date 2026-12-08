import React, { useId } from 'react';
import type { Rarity } from '../game/types';

export type GameIconName =
  | 'dress'
  | 'gift'
  | 'gallery'
  | 'catalog'
  | 'design'
  | 'ribbon'
  | 'salon'
  | 'crown'
  | 'clover'
  | 'sparkle'
  | 'museum'
  | 'seedling'
  | 'lock'
  | 'loupe'
  | 'plush'
  | 'diamond';

export const TAB_GAME_ICON: Record<
  'dress' | 'hunt' | 'dollhouse' | 'missions' | 'curate' | 'catalog' | 'story' | 'design',
  GameIconName
> = {
  dress: 'dress',
  hunt: 'loupe',
  dollhouse: 'plush',
  missions: 'gift',
  curate: 'gallery',
  catalog: 'catalog',
  story: 'ribbon',
  design: 'design',
};

export const STUDIO_LEVEL_GAME_ICON: Record<number, GameIconName> = {
  0: 'seedling',
  1: 'loupe',
  2: 'gallery',
  3: 'ribbon',
  4: 'plush',
  5: 'clover',
  6: 'design',
  7: 'diamond',
  8: 'sparkle',
  9: 'museum',
  10: 'crown',
};

export const RARITY_GAME_ICON: Record<Rarity, GameIconName> = {
  common: 'seedling',
  uncommon: 'clover',
  rare: 'diamond',
  epic: 'sparkle',
  mythic: 'crown',
};

/**
 * Authentic Highrise 2D Cel-Shaded Studio Icon Palette
 * Gender-neutral Slate-Teal, Champagne Gold, Steel Indigo, Emerald Jade,
 * Warm Alabaster, and Crisp Charcoal-Ink linework.
 */
const INK = '#1E2230';
const TEAL_HI = '#9EE5DC';
const TEAL = '#42A89F';
const TEAL_DEEP = '#246664';
const GOLD_HI = '#FFF3C4';
const GOLD = '#EAB854';
const GOLD_DEEP = '#B37822';
const INDIGO_HI = '#C7D8FA';
const INDIGO = '#6E8AE0';
const INDIGO_DEEP = '#4158A6';
const JADE_HI = '#B9F2D4';
const JADE = '#52BD8D';
const JADE_DEEP = '#2E7D5B';
const SKY_HI = '#E0F2FE';
const SKY = '#6BB7EB';
const SKY_DEEP = '#3A7BB5';
const CORAL = '#E07A6B';
const IVORY = '#FFFDF9';
const SLATE_LIGHT = '#E6ECF2';
const SLATE_MID = '#B7C4D4';

interface GameIconProps {
  name: GameIconName;
  size?: number;
  className?: string;
  alt?: string;
}

/**
 * Highrise-styled 2D cel-shaded studio icons with multi-tone gradients,
 * top-left rim highlights, crisp dark charcoal contours, and starlight specular glints.
 */
export const GameIcon: React.FC<GameIconProps> = ({
  name,
  size = 24,
  className = '',
  alt = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const sw = size <= 18 ? 1.95 : 1.65;
  const showDetail = size >= 18;

  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt === '' ? true : undefined}
      className={`inline-block shrink-0 select-none drop-shadow-[0_2px_3px_rgba(16,20,32,0.28)] ${className}`}
    >
      <defs>
        <linearGradient id={`${uid}_teal`} x1="15%" y1="8%" x2="85%" y2="95%">
          <stop offset="0%" stopColor={TEAL_HI} />
          <stop offset="48%" stopColor={TEAL} />
          <stop offset="100%" stopColor={TEAL_DEEP} />
        </linearGradient>
        <linearGradient id={`${uid}_gold`} x1="15%" y1="5%" x2="88%" y2="95%">
          <stop offset="0%" stopColor={GOLD_HI} />
          <stop offset="46%" stopColor={GOLD} />
          <stop offset="100%" stopColor={GOLD_DEEP} />
        </linearGradient>
        <linearGradient id={`${uid}_indigo`} x1="15%" y1="8%" x2="88%" y2="95%">
          <stop offset="0%" stopColor={INDIGO_HI} />
          <stop offset="48%" stopColor={INDIGO} />
          <stop offset="100%" stopColor={INDIGO_DEEP} />
        </linearGradient>
        <linearGradient id={`${uid}_jade`} x1="15%" y1="8%" x2="88%" y2="95%">
          <stop offset="0%" stopColor={JADE_HI} />
          <stop offset="50%" stopColor={JADE} />
          <stop offset="100%" stopColor={JADE_DEEP} />
        </linearGradient>
        <linearGradient id={`${uid}_sky`} x1="12%" y1="6%" x2="88%" y2="94%">
          <stop offset="0%" stopColor={SKY_HI} />
          <stop offset="50%" stopColor={SKY} />
          <stop offset="100%" stopColor={SKY_DEEP} />
        </linearGradient>
        <linearGradient id={`${uid}_slate`} x1="15%" y1="8%" x2="88%" y2="95%">
          <stop offset="0%" stopColor={IVORY} />
          <stop offset="55%" stopColor={SLATE_LIGHT} />
          <stop offset="100%" stopColor={SLATE_MID} />
        </linearGradient>
      </defs>

      {/* Wardrobe / Dress: Highrise Tailored Couture Top + Hanger Hook (Gender-Neutral Teal & Gold) */}
      {name === 'dress' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
          <path d="M 14.2 5.2 C 14.2 3.4 17.8 3.4 17.8 5.2 C 17.8 6.4 16 6.8 16 8.2" fill="none" stroke={GOLD} strokeWidth={sw * 1.1} />
          <path
            d="M 11.4 8.2 Q 16 11 20.6 8.2 L 26.8 12.2 L 24 17.4 L 21 15.8 L 21.8 26.5 Q 16 28 10.2 26.5 L 11 15.8 L 8 17.4 L 5.2 12.2 Z"
            fill={`url(#${uid}_teal)`}
          />
          <path
            d="M 11 15.8 L 10.2 26.5 Q 13.4 27.3 16 27.3 L 15.6 11 Q 13 10.2 11.4 8.2 Z"
            fill={TEAL_DEEP}
            stroke="none"
            opacity="0.32"
          />
          <path d="M 13.2 9.4 L 16 13 L 18.8 9.4" fill="none" stroke={GOLD_HI} strokeWidth={sw * 0.85} />
          {showDetail && (
            <path d="M 19.2 13.8 L 19.8 23.5" stroke={IVORY} strokeWidth="1.4" opacity="0.65" />
          )}
        </g>
      )}

      {/* Missions / Gift: Highrise Blind-Box Mystery Crate with Champagne Ribbon */}
      {name === 'gift' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
          <rect x="6" y="13.5" width="20" height="13.5" rx="3.2" fill={`url(#${uid}_indigo)`} />
          <rect x="6" y="13.5" width="20" height="4.2" fill={INDIGO_DEEP} stroke="none" opacity="0.38" />
          <rect x="4.6" y="9.4" width="22.8" height="5.2" rx="2.4" fill={`url(#${uid}_teal)`} />
          <rect x="13.5" y="9.4" width="5" height="17.6" fill={`url(#${uid}_gold)`} strokeWidth={sw * 0.78} />
          <path
            d="M 16 9.4 C 10.6 3.8 7.8 6.8 11.5 9.4 Z M 16 9.4 C 21.4 3.8 24.2 6.8 20.5 9.4 Z"
            fill={`url(#${uid}_gold)`}
          />
          {showDetail && (
            <path d="M 7.2 11 H 12.2" stroke={IVORY} strokeWidth="1.3" opacity="0.72" />
          )}
        </g>
      )}

      {/* Curate / Gallery: Gilded Highrise Exhibition Frame */}
      {name === 'gallery' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round">
          <rect x="4.5" y="6.2" width="23" height="19.6" rx="4" fill={`url(#${uid}_gold)`} />
          <rect x="7.8" y="9.5" width="16.4" height="13" rx="2" fill={`url(#${uid}_sky)`} strokeWidth={sw * 0.75} />
          <path d="M 8.2 22 L 13.6 15.2 L 17.6 19.2 L 20.8 16 L 23.8 22 Z" fill={`url(#${uid}_teal)`} stroke="none" />
          <circle cx="19.6" cy="12.8" r="2.1" fill={GOLD_HI} stroke="none" />
          {showDetail && (
            <path d="M 7 8 H 14.5" stroke={IVORY} strokeWidth="1.4" strokeLinecap="round" opacity="0.78" />
          )}
        </g>
      )}

      {/* Catalog / Lookbook: Highrise Archive Codex */}
      {name === 'catalog' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M 4.5 8.5 Q 10.5 6.8 16 9.5 Q 21.5 6.8 27.5 8.5 V 24 Q 21.5 22.3 16 25 Q 10.5 22.3 4.5 24 Z"
            fill={`url(#${uid}_indigo)`}
          />
          <path
            d="M 7 10.4 Q 11.5 9.2 16 11.3 V 22.8 Q 11.5 21 7 22.3 Z"
            fill={IVORY}
            strokeWidth={sw * 0.72}
          />
          <path
            d="M 25 10.4 Q 20.5 9.2 16 11.3 V 22.8 Q 20.5 21 25 22.3 Z"
            fill={SLATE_LIGHT}
            strokeWidth={sw * 0.72}
          />
          <path d="M 19.2 10.5 V 26.2 L 21.4 24 L 23.6 26.2 V 10.2 Z" fill={`url(#${uid}_teal)`} strokeWidth={sw * 0.7} />
        </g>
      )}

      {/* Design / Craft: Highrise Atelier Palette */}
      {name === 'design' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round">
          <path
            d="M 16 5.2 C 23.8 5.2 27.6 10 26.6 16.4 C 25.8 20.2 22 19.6 20.2 21.4 C 19 23 20.4 26.8 15.8 26.8 C 8.4 26.8 4.6 21.8 4.6 15.2 C 4.6 9.2 9.4 5.2 16 5.2 Z"
            fill={`url(#${uid}_slate)`}
          />
          <circle cx="11" cy="12" r="2.4" fill={TEAL} stroke="none" />
          <circle cx="17.2" cy="10.2" r="2.3" fill={INDIGO} stroke="none" />
          <circle cx="22.2" cy="14.2" r="2.3" fill={GOLD} stroke="none" />
          <circle cx="10.6" cy="18.2" r="2.2" fill={CORAL} stroke="none" />
          <circle cx="16.4" cy="21.6" r="2.1" fill={INK} opacity="0.22" stroke="none" />
          {showDetail && (
            <path d="M 8.5 8.5 Q 12 6.8 16 6.8" fill="none" stroke={IVORY} strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />
          )}
        </g>
      )}

      {/* Brand Emblem / Ribbon: Highrise Tailored Crest Ribbon in Slate-Teal & Gold */}
      {name === 'ribbon' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round">
          <path d="M 15.5 15.2 C 8.5 7 4 11.2 5.8 16.8 C 7.4 20.8 12.2 19 15.5 16.4 Z" fill={`url(#${uid}_teal)`} />
          <path d="M 16.5 15.2 C 23.5 7 28 11.2 26.2 16.8 C 24.6 20.8 19.8 19 16.5 16.4 Z" fill={`url(#${uid}_indigo)`} />
          <path d="M 14.2 17 L 9.5 26.5 L 13.5 24.6 L 16 18 Z" fill={TEAL_DEEP} />
          <path d="M 17.8 17 L 22.5 26.5 L 18.5 24.6 L 16 18 Z" fill={INDIGO_DEEP} />
          <circle cx="16" cy="15.6" r="3.3" fill={`url(#${uid}_gold)`} />
        </g>
      )}

      {/* Salon: Highrise Vanity Mirror & Stylist Brush */}
      {name === 'salon' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="14.5" cy="12.5" rx="7.2" ry="8.2" fill={`url(#${uid}_gold)`} />
          <ellipse cx="14.5" cy="12.5" rx="4.7" ry="5.7" fill={`url(#${uid}_sky)`} strokeWidth={sw * 0.72} />
          <path d="M 11.8 9.8 L 15.6 13.6" stroke={IVORY} strokeWidth="1.5" opacity="0.8" />
          <path d="M 12.6 20.5 H 16.4 L 15.8 27.8 H 13.2 Z" fill={GOLD_DEEP} />
          <rect x="21" y="16.2" width="5.2" height="11" rx="1.4" fill={`url(#${uid}_indigo)`} />
          <path d="M 21.6 16.2 V 12 Q 23.6 10 25.6 12.4 V 16.2 Z" fill={`url(#${uid}_teal)`} />
        </g>
      )}

      {/* Crown: Highrise Mythic Tiara/Crown */}
      {name === 'crown' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round">
          <path d="M 5.5 22.8 L 4.5 11 L 11.2 16 L 16 7.2 L 20.8 16 L 27.5 11 L 26.5 22.8 Z" fill={`url(#${uid}_gold)`} />
          <rect x="5.5" y="22" width="21" height="4.2" rx="1.6" fill={GOLD_DEEP} />
          <circle cx="16" cy="17.2" r="2.3" fill={TEAL} stroke={INK} strokeWidth={sw * 0.55} />
          {showDetail && (
            <>
              <circle cx="10.2" cy="18.6" r="1.4" fill={IVORY} stroke="none" />
              <circle cx="21.8" cy="18.6" r="1.4" fill={IVORY} stroke="none" />
              <circle cx="16" cy="7.2" r="1.6" fill={GOLD_HI} stroke={INK} strokeWidth={sw * 0.5} />
            </>
          )}
        </g>
      )}

      {/* Clover: Highrise Collector Luck Emblem */}
      {name === 'clover' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round">
          <circle cx="11.6" cy="11.6" r="5" fill={`url(#${uid}_jade)`} />
          <circle cx="20.4" cy="11.6" r="5" fill={`url(#${uid}_jade)`} />
          <circle cx="11.6" cy="19.8" r="5" fill={JADE_DEEP} />
          <circle cx="20.4" cy="19.8" r="5" fill={`url(#${uid}_jade)`} />
          <circle cx="16" cy="15.8" r="2.6" fill={`url(#${uid}_gold)`} strokeWidth={sw * 0.72} />
        </g>
      )}

      {/* Sparkle: Highrise Starlight Glimmer */}
      {name === 'sparkle' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round">
          <path
            d="M 16 3.5 L 19.4 12.6 L 28.5 16 L 19.4 19.4 L 16 28.5 L 12.6 19.4 L 3.5 16 L 12.6 12.6 Z"
            fill={`url(#${uid}_gold)`}
          />
          <circle cx="16" cy="16" r="3" fill={IVORY} stroke="none" />
        </g>
      )}

      {/* Museum: Highrise Grand Pavilion */}
      {name === 'museum' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round">
          <path d="M 4.5 13.2 L 16 5.4 L 27.5 13.2 Z" fill={`url(#${uid}_gold)`} />
          <rect x="6.5" y="13.2" width="19" height="11.5" fill={`url(#${uid}_slate)`} />
          <line x1="11.5" y1="13.2" x2="11.5" y2="24.7" strokeWidth={sw * 0.9} />
          <line x1="16" y1="13.2" x2="16" y2="24.7" strokeWidth={sw * 0.9} />
          <line x1="20.5" y1="13.2" x2="20.5" y2="24.7" strokeWidth={sw * 0.9} />
          <rect x="4.5" y="24.5" width="23" height="3.2" rx="1.2" fill={GOLD_DEEP} />
        </g>
      )}

      {/* Seedling: Starter Sprout in Neutral Slate Planter */}
      {name === 'seedling' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
          <path d="M 16 21.8 C 8.5 21.8 5.8 15.2 7.8 9.6 C 13.2 9.6 16 14.2 16 21.8 Z" fill={`url(#${uid}_jade)`} />
          <path d="M 16 21.8 C 23.5 21.8 26.2 15.2 24.2 9.6 C 18.8 9.6 16 14.2 16 21.8 Z" fill={JADE_DEEP} />
          <path d="M 10.5 21.8 H 21.5 L 20.2 27.5 H 11.8 Z" fill={`url(#${uid}_slate)`} />
        </g>
      )}

      {/* Lock: Sleek Boutique Padlock */}
      {name === 'lock' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round">
          <path d="M 10.8 14 V 10.2 A 5.2 5.2 0 0 1 21.2 10.2 V 14" fill="none" stroke={GOLD} strokeWidth="2.8" />
          <rect x="7.5" y="13.5" width="17" height="13.5" rx="3.8" fill={`url(#${uid}_gold)`} />
          <circle cx="16" cy="19.6" r="2.2" fill={INK} stroke="none" />
        </g>
      )}

      {/* Loupe: Collector Inspector Glass */}
      {name === 'loupe' && (
        <g stroke={INK} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="13.8" cy="13.8" r="8.2" fill={`url(#${uid}_gold)`} />
          <circle cx="13.8" cy="13.8" r="5.4" fill={`url(#${uid}_sky)`} strokeWidth={sw * 0.72} />
          <path d="M 10.8 11.4 L 13.2 13.8" stroke={IVORY} strokeWidth="1.5" opacity="0.85" />
          <line x1="20" y1="20" x2="26.5" y2="26.5" stroke={GOLD_DEEP} strokeWidth="3.6" />
          <line x1="20" y1="20" x2="26.5" y2="26.5" stroke={INK} strokeWidth="1.4" />
        </g>
      )}

      {/* Plush: Highrise Chibi Companion */}
      {name === 'plush' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round">
          <circle cx="9.2" cy="10.2" r="3.8" fill={`url(#${uid}_slate)`} />
          <circle cx="22.8" cy="10.2" r="3.8" fill={`url(#${uid}_slate)`} />
          <circle cx="16" cy="17.2" r="9.2" fill={`url(#${uid}_slate)`} />
          <circle cx="12.6" cy="15.8" r="1.45" fill={INK} stroke="none" />
          <circle cx="19.4" cy="15.8" r="1.45" fill={INK} stroke="none" />
          <circle cx="12.2" cy="15.2" r="0.5" fill={IVORY} stroke="none" />
          <circle cx="19" cy="15.2" r="0.5" fill={IVORY} stroke="none" />
          <ellipse cx="16" cy="19.4" rx="3.2" ry="2.1" fill={TEAL_HI} stroke="none" />
          <circle cx="16" cy="18.6" r="1.15" fill={TEAL_DEEP} stroke="none" />
        </g>
      )}

      {/* Diamond: Highrise Rare Faceted Gem */}
      {name === 'diamond' && (
        <g stroke={INK} strokeWidth={sw} strokeLinejoin="round">
          <path d="M 8.2 8.2 H 23.8 L 27.5 14 L 16 26.5 L 4.5 14 Z" fill={`url(#${uid}_sky)`} />
          <path d="M 8.2 8.2 L 16 26.5 L 23.8 8.2" fill={SKY_HI} opacity="0.68" strokeWidth={sw * 0.65} />
          <line x1="4.8" y1="14" x2="27.2" y2="14" stroke={IVORY} strokeWidth="1.4" />
        </g>
      )}
    </svg>
  );
};
