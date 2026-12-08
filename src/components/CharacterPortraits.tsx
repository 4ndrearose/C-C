import React, { useState } from 'react';

export type CharacterId =
  | 'barnaby'
  | 'margo'
  | 'sid'
  | 'pip'
  | 'quirk'
  | 'celeste'
  | 'baronessVinyl'
  | 'drRetro'
  | 'chefTruffle'
  | 'countessCurio'
  | 'profStardust';

interface PortraitProps {
  character: CharacterId;
  size?: number;
  mood?: 'neutral' | 'excited' | 'grumpy' | 'sold';
  className?: string;
}

const PORTRAIT_IMAGES: Record<
  CharacterId,
  { src: string; alt: string; accent: string; initials: string }
> = {
  barnaby: {
    src: '/src/assets/images/npc_barnaby_flipper_1796536485823.jpg',
    alt: 'Big Barn vintage auction flipper portrait',
    accent: '#B91C1C',
    initials: 'BB',
  },
  margo: {
    src: '/src/assets/images/npc_margo_dealer_1796536486823.jpg',
    alt: 'Madame Margo estate antique dealer portrait',
    accent: '#7E22CE',
    initials: 'MM',
  },
  sid: {
    src: '/src/assets/images/npc_sid_skater_1796536489006.jpg',
    alt: 'Skater Sid streetwear collector portrait',
    accent: '#0D9488',
    initials: 'SS',
  },
  pip: {
    src: '/src/assets/images/npc_pip_tailor_1796536491065.jpg',
    alt: 'Pip master tailor and appraiser portrait',
    accent: '#15803D',
    initials: 'PP',
  },
  quirk: {
    src: '/src/assets/images/npc_quirk_auctioneer_1796536492806.jpg',
    alt: 'Quirk luxury auctioneer portrait',
    accent: '#1E3A8A',
    initials: 'QK',
  },
  celeste: {
    src: '/src/assets/images/npc_celeste_stylist_1796536492314.jpg',
    alt: 'Lady Celeste boutique stylist muse portrait',
    accent: '#C85A82',
    initials: 'LC',
  },
  baronessVinyl: {
    src: '/src/assets/images/vip_baroness_couture_1796528842806.jpg',
    alt: 'Baroness Von Couture portrait',
    accent: '#BE185D',
    initials: 'BC',
  },
  chefTruffle: {
    src: '/src/assets/images/vip_chef_cozy_1796528845469.jpg',
    alt: 'Chef Cozy portrait',
    accent: '#C86D51',
    initials: 'CC',
  },
  drRetro: {
    src: '/src/assets/images/vip_dr_streetwear_1796528846466.jpg',
    alt: 'Dr. Streetwear portrait',
    accent: '#1D4ED8',
    initials: 'DS',
  },
  countessCurio: {
    src: '/src/assets/images/vip_countess_velvet_1796528846532.jpg',
    alt: 'Countess Velvet portrait',
    accent: '#6D28D9',
    initials: 'CV',
  },
  profStardust: {
    src: '/src/assets/images/vip_prof_starlight_1796528848473.jpg',
    alt: 'Prof. Starlight portrait',
    accent: '#312E81',
    initials: 'PS',
  },
};

export const CharacterPortrait: React.FC<PortraitProps> = ({
  character,
  size = 64,
  mood = 'neutral',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  const art = PORTRAIT_IMAGES[character] || PORTRAIT_IMAGES.celeste;

  const moodRing =
    mood === 'sold'
      ? 'ring-2 ring-[#16A34A] border-[#16A34A]'
      : mood === 'excited'
        ? 'ring-2 ring-[#F59E0B] border-[#F59E0B]'
        : mood === 'grumpy'
          ? 'ring-2 ring-[#E11D48] border-[#E11D48]'
          : 'border-[var(--border-strong)]';

  const moodBadge =
    mood === 'sold'
      ? { text: 'SOLD', bg: '#15803D' }
      : mood === 'excited'
        ? { text: 'LOVE', bg: '#B45309' }
        : mood === 'grumpy'
          ? { text: 'HMM', bg: '#BE123C' }
          : null;

  return (
    <div
      className={`relative shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <div
        className={`h-full w-full overflow-hidden rounded-full border-2 bg-[var(--bg-soft)] shadow-sm transition-all ${moodRing}`}
      >
        {!imgError ? (
          <img
            src={art.src}
            alt={art.alt}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={`item-true-color h-full w-full object-cover object-top transition-transform duration-300 ${
              mood === 'excited' || mood === 'sold'
                ? 'scale-[1.06]'
                : mood === 'grumpy'
                  ? 'saturate-75 contrast-105'
                  : 'scale-[1.02]'
            }`}
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center font-display text-xs font-extrabold text-white"
            style={{ backgroundColor: art.accent }}
          >
            {art.initials}
          </div>
        )}
      </div>
      {moodBadge && (
        <span
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-md border border-white/90 px-1.5 py-0.2 font-display text-[9px] font-black tracking-wider text-white shadow-xs"
          style={{ backgroundColor: moodBadge.bg }}
        >
          {moodBadge.text}
        </span>
      )}
    </div>
  );
};
