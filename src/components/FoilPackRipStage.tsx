import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Scissors, Sparkles } from 'lucide-react';
import { BlindBoxTier, CatalogItem, OwnedItem, Rarity } from '../game/types';
import { soundEngine } from '../game/soundEngine';
import {
  DeterministicFoilSeries,
  FoilPatternKind,
  resolveDeterministicFoilSeries,
} from '../game/foilSeries';

export type PackUpgradeTier = 'standard' | 'epic' | 'mythic';

export const PACK_UPGRADE_COSTS = {
  epicCoins: 120,
  mythicCoins: 280,
  mythicFromEpicCoins: 180,
  mythicGems: 8,
  mythicFromEpicGems: 5,
} as const;

export const PACK_UPGRADE_RATES: Record<'epic' | 'mythic', Record<Rarity, number>> = {
  epic: { common: 0, uncommon: 0, rare: 0.43, epic: 0.45, mythic: 0.12 },
  mythic: { common: 0, uncommon: 0, rare: 0.15, epic: 0.5, mythic: 0.35 },
};

export type FoilPhase = 'slice' | 'pull' | 'releasing';

interface FoilPackRipStageProps {
  catalog: CatalogItem;
  ownedItem: OwnedItem;
  topRarity: Rarity;
  cardCount: number;
  boxTier?: BlindBoxTier | null;
  packUpgradeTier?: PackUpgradeTier;
  isChaseRadar?: boolean;
  topGlowHex: string;
  onCompletePull: () => void;
}

interface ShardParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  color: string;
  kind: 'foil' | 'spark' | 'star' | 'ribbon';
  life: number;
  decay: number;
}

/** Cohesive Curio & Crate boutique rarity spark palette */
const RARITY_SPARK_COLORS: Record<Rarity, string[]> = {
  common: ['#EBE3EB', '#CFC4CF', '#FBF8F9', '#9E939F'],
  uncommon: ['#3D9E7A', '#A7E6CC', '#FBF8F9', '#6EC9A1'],
  rare: ['#4A86D9', '#9DC4F6', '#EBF3FE', '#F2C96B'],
  epic: ['#A864D8', '#E598B8', '#EBD5FA', '#F2C96B'],
  mythic: ['#E5B44B', '#FFF0B8', '#EC95B6', '#7EB2F5', '#6EC9A1', '#FFFFFF'],
};

const TOP_CAP_CLIP =
  'polygon(0% 0%, 100% 0%, 100% 24.4%, 95% 22.8%, 90% 25.5%, 85% 22.8%, 80% 25.5%, 75% 22.8%, 70% 25.5%, 65% 22.8%, 60% 25.5%, 55% 22.8%, 50% 25.5%, 45% 22.8%, 40% 25.5%, 35% 22.8%, 30% 25.5%, 25% 22.8%, 20% 25.5%, 15% 22.8%, 10% 25.5%, 5% 22.8%, 0% 24.6%)';

const BOTTOM_BODY_CLIP =
  'polygon(0% 24.6%, 5% 22.8%, 10% 25.5%, 15% 22.8%, 20% 25.5%, 25% 22.8%, 30% 25.5%, 35% 22.8%, 40% 25.5%, 45% 22.8%, 50% 25.5%, 55% 22.8%, 60% 25.5%, 65% 22.8%, 70% 25.5%, 75% 22.8%, 80% 25.5%, 85% 22.8%, 90% 25.5%, 95% 22.8%, 100% 24.4%, 100% 100%, 0% 100%)';

const SEAM_Y_RATIO = 0.242;

/** Crisp iconic vector crest emblem for each deterministic blind-box / TCG series */
export const FoilCrestGlyph: React.FC<{
  kind: DeterministicFoilSeries['crestKind'];
  color: string;
  secondary?: string;
  size?: number;
}> = ({ kind, color, secondary = '#FFF8F2', size = 40 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    aria-hidden="true"
    className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
  >
    {kind === 'hanger' && (
      <>
        <path
          d="M20 12C20 9.8 22.8 8.5 23.6 10.6C24.2 12.1 22.2 13.5 20 15V17"
          stroke={secondary}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M20 17L7.5 26.2C6.4 27 7 28.8 8.4 28.8H31.6C33 28.8 33.6 27 32.5 26.2L20 17Z"
          fill={color}
          fillOpacity="0.88"
          stroke={secondary}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
      </>
    )}
    {kind === 'mushroom' && (
      <>
        <path d="M8 21C8 12.5 13.5 8 20 8C26.5 8 32 12.5 32 21H8Z" fill={color} stroke={secondary} strokeWidth="1.8" />
        <path d="M16 21V31C16 32.5 17.6 33.5 20 33.5C22.4 33.5 24 32.5 24 31V21" fill={secondary} fillOpacity="0.9" />
        <circle cx="15" cy="15" r="2.2" fill={secondary} />
        <circle cx="24" cy="13.5" r="1.8" fill={secondary} />
        <circle cx="21" cy="18" r="1.4" fill={secondary} />
      </>
    )}
    {kind === 'teacup' && (
      <>
        <path d="M9 17H26V24C26 28.4 22.4 31.5 17.5 31.5C12.6 31.5 9 28.4 9 24V17Z" fill={color} stroke={secondary} strokeWidth="1.8" />
        <path d="M26 19H29C31 19 32.2 20.4 32.2 22.2C32.2 24 31 25.5 29 25.5H26" stroke={secondary} strokeWidth="2" strokeLinecap="round" />
        <path d="M7 33.5H28" stroke={secondary} strokeWidth="2" strokeLinecap="round" />
        <path d="M14 12.5C14 10.5 16 10.2 16 8.5M20 13C20 11 22 10.7 22 9" stroke={secondary} strokeWidth="1.6" strokeLinecap="round" />
      </>
    )}
    {kind === 'bolt' && (
      <path d="M22.5 6L10.5 22H19.5L17.5 34L29.5 18H20.5L22.5 6Z" fill={color} stroke={secondary} strokeWidth="1.8" strokeLinejoin="round" />
    )}
    {kind === 'bow' && (
      <>
        <path d="M20 20C14 14 7.5 13 7.5 18.5C7.5 23.5 13.5 23.5 20 20Z" fill={color} stroke={secondary} strokeWidth="1.7" />
        <path d="M20 20C26 14 32.5 13 32.5 18.5C32.5 23.5 26.5 23.5 20 20Z" fill={color} stroke={secondary} strokeWidth="1.7" />
        <path d="M18 22L13.5 32.5M22 22L26.5 32.5" stroke={secondary} strokeWidth="2.1" strokeLinecap="round" />
        <circle cx="20" cy="20" r="3.4" fill={secondary} />
      </>
    )}
    {kind === 'planet' && (
      <>
        <circle cx="20" cy="20" r="8.5" fill={color} stroke={secondary} strokeWidth="1.8" />
        <ellipse cx="20" cy="20" rx="15.5" ry="4.8" transform="rotate(-22 20 20)" stroke={secondary} strokeWidth="1.9" />
        <circle cx="31" cy="11" r="1.8" fill={secondary} />
      </>
    )}
    {kind === 'moon' && (
      <>
        <path d="M25.5 10.5C20.5 11.4 16.8 15.8 16.8 21C16.8 26.2 20.5 30.6 25.5 31.5C23.9 32.2 22.1 32.5 20.2 32.5C13.6 32.5 8.5 27.3 8.5 20.8C8.5 14.3 13.6 9 20.2 9C22.1 9 23.9 9.5 25.5 10.5Z" fill={color} stroke={secondary} strokeWidth="1.7" />
        <path d="M28 14L29.1 16.8L32 17.8L29.1 18.9L28 21.8L26.9 18.9L24 17.8L26.9 16.8L28 14Z" fill={secondary} />
      </>
    )}
    {kind === 'crown' && (
      <>
        <path d="M7.5 28L10 13.5L16.5 19.5L20 10.5L23.5 19.5L30 13.5L32.5 28H7.5Z" fill={color} stroke={secondary} strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="8.5" y="29.5" width="23" height="3.2" rx="1.6" fill={secondary} />
        <circle cx="20" cy="8.5" r="1.7" fill={secondary} />
      </>
    )}
    {kind === 'blossom' && (
      <>
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse
            key={deg}
            cx="20"
            cy="12"
            rx="4.2"
            ry="6.6"
            transform={`rotate(${deg} 20 20)`}
            fill={color}
            stroke={secondary}
            strokeWidth="1.4"
          />
        ))}
        <circle cx="20" cy="20" r="3.4" fill={secondary} />
      </>
    )}
    {kind === 'vase' && (
      <>
        <path d="M16 9H24L22.5 14C26.5 16.5 28.5 20.5 27.5 25.5C26.8 29 24 32 20 32C16 32 13.2 29 12.5 25.5C11.5 20.5 13.5 16.5 17.5 14L16 9Z" fill={color} stroke={secondary} strokeWidth="1.8" />
        <path d="M14.5 23C17 21.5 23 21.5 25.5 23" stroke={secondary} strokeWidth="1.5" strokeLinecap="round" />
      </>
    )}
    {kind === 'diamond' && (
      <>
        <polygon points="20,6.5 32.5,20 20,33.5 7.5,20" fill={color} stroke={secondary} strokeWidth="1.8" />
        <polygon points="20,12 26.5,20 20,28 13.5,20" fill={secondary} fillOpacity="0.45" />
      </>
    )}
    {kind === 'mirror' && (
      <>
        <ellipse cx="20" cy="16.5" rx="8.5" ry="10.2" fill={color} stroke={secondary} strokeWidth="1.9" />
        <path d="M17.5 27V33.5H22.5V27" fill={secondary} />
        <path d="M15.5 13L21.5 19M18 11.5L23 16.5" stroke={secondary} strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      </>
    )}
  </svg>
);

/** Deterministic embossed foil pattern overlay tailored to each series */
const FoilPatternOverlay: React.FC<{ patternKind: FoilPatternKind; accentHex: string }> = ({
  patternKind,
  accentHex,
}) => {
  const patternId = `foil-pat-${patternKind}`;
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.22]"
      aria-hidden="true"
    >
      <defs>
        <pattern id={patternId} width="26" height="26" patternUnits="userSpaceOnUse">
          {patternKind === 'botanical' && (
            <path d="M13 4C17 7 17 13 13 17C9 13 9 7 13 4ZM4 20Q13 16 22 20" stroke={accentHex} strokeWidth="1.1" fill="none" />
          )}
          {patternKind === 'plaid' && (
            <path d="M0 9H26M0 19H26M9 0V26M19 0V26" stroke={accentHex} strokeWidth="0.9" fill="none" />
          )}
          {patternKind === 'arcade' && (
            <path d="M4 13L10 7L16 13L22 7M4 23L10 17L16 23L22 17" stroke={accentHex} strokeWidth="1.2" fill="none" />
          )}
          {patternKind === 'ribbons' && (
            <>
              <circle cx="7" cy="7" r="2.2" fill={accentHex} />
              <path d="M14 19L19 14L24 19L19 24Z" stroke={accentHex} strokeWidth="1" fill="none" />
            </>
          )}
          {patternKind === 'orbit' && (
            <>
              <circle cx="13" cy="13" r="8" stroke={accentHex} strokeWidth="0.9" fill="none" strokeDasharray="3 3" />
              <circle cx="13" cy="13" r="1.8" fill={accentHex} />
            </>
          )}
          {patternKind === 'celestial' && (
            <path d="M13 3L14.6 10.4L22 12L14.6 13.6L13 21L11.4 13.6L4 12L11.4 10.4Z" stroke={accentHex} strokeWidth="0.9" fill="none" />
          )}
          {patternKind === 'brocade' && (
            <path d="M13 1L25 13L13 25L1 13Z M13 6L20 13L13 20L6 13Z" stroke={accentHex} strokeWidth="0.9" fill="none" />
          )}
          {patternKind === 'porcelain' && (
            <path d="M0 13Q6.5 5 13 13T26 13M0 24Q6.5 16 13 24T26 24" stroke={accentHex} strokeWidth="1.1" fill="none" />
          )}
          {patternKind === 'mosaic' && (
            <path d="M0 0L13 13L26 0M0 26L13 13L26 26M13 0V26" stroke={accentHex} strokeWidth="0.9" fill="none" />
          )}
          {patternKind === 'vanity' && (
            <>
              <ellipse cx="13" cy="13" rx="6" ry="9" stroke={accentHex} strokeWidth="0.9" fill="none" />
              <circle cx="3" cy="3" r="1.4" fill={accentHex} />
            </>
          )}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
};

export const FoilPackRipStage: React.FC<FoilPackRipStageProps> = ({
  catalog,
  ownedItem,
  topRarity,
  cardCount,
  boxTier,
  packUpgradeTier = 'standard',
  isChaseRadar = false,
  topGlowHex,
  onCompletePull,
}) => {
  const [phase, setPhase] = useState<FoilPhase>('slice');
  const [ripProgress, setRipProgress] = useState(0);
  const [pullProgress, setPullProgress] = useState(0);
  const [tearDir, setTearDir] = useState<'ltr' | 'rtl'>('ltr');
  const [isDragging, setIsDragging] = useState(false);
  const [isAutoAnimating, setIsAutoAnimating] = useState(false);
  const [capPoppedFlash, setCapPoppedFlash] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, sheenX: 50, sheenY: 38 });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const packRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<ShardParticle[]>([]);
  const rafRef = useRef<number | null>(null);
  const autoRafRef = useRef<number | null>(null);
  const autoPullTimerRef = useRef<number | null>(null);
  const releaseTimerRef = useRef<number | null>(null);

  const phaseRef = useRef<FoilPhase>('slice');
  const ripProgressRef = useRef(0);
  const pullProgressRef = useRef(0);
  const dirRef = useRef<'ltr' | 'rtl'>('ltr');
  const draggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartYRef = useRef(0);
  const dragStartProgressRef = useRef(0);
  const lastPointerXRef = useRef(0);
  const lastPointerYRef = useRef(0);
  const lastPointerTimeRef = useRef(0);
  const lastSoundPctRef = useRef(0);
  const lastPulseTierRef = useRef(0);
  const sliceDoneRef = useRef(false);
  const pullDoneRef = useRef(false);
  const reducedMotionRef = useRef(false);

  const edition = useMemo(
    () => resolveDeterministicFoilSeries(catalog, boxTier, packUpgradeTier),
    [catalog, boxTier, packUpgradeTier]
  );

  const isHighRarity = topRarity === 'epic' || topRarity === 'mythic';
  const raritySparks = useMemo(() => RARITY_SPARK_COLORS[topRarity], [topRarity]);

  // Reset stage cleanly whenever a brand-new pack arrives
  useEffect(() => {
    reducedMotionRef.current =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    phaseRef.current = 'slice';
    sliceDoneRef.current = false;
    pullDoneRef.current = false;
    ripProgressRef.current = 0;
    pullProgressRef.current = 0;
    dirRef.current = 'ltr';
    draggingRef.current = false;
    lastSoundPctRef.current = 0;
    lastPulseTierRef.current = 0;
    particlesRef.current = [];

    setPhase('slice');
    setRipProgress(0);
    setPullProgress(0);
    setTearDir('ltr');
    setIsDragging(false);
    setIsAutoAnimating(false);
    setCapPoppedFlash(false);
    setTilt({ rx: 0, ry: 0, sheenX: 50, sheenY: 38 });

    if (autoRafRef.current !== null) {
      window.cancelAnimationFrame(autoRafRef.current);
      autoRafRef.current = null;
    }
    if (autoPullTimerRef.current !== null) {
      window.clearTimeout(autoPullTimerRef.current);
      autoPullTimerRef.current = null;
    }
    if (releaseTimerRef.current !== null) {
      window.clearTimeout(releaseTimerRef.current);
      releaseTimerRef.current = null;
    }
  }, [ownedItem.instanceId]);

  const spawnParticles = useCallback(
    (
      pct: number,
      count: number,
      mode: 'tear' | 'cap_burst' | 'pull_glow' | 'pull_pop'
    ) => {
      if (reducedMotionRef.current) return;
      const canvas = canvasRef.current;
      const pack = packRef.current;
      const container = stageRef.current;
      if (!canvas || !pack || !container) return;

      const cRect = container.getBoundingClientRect();
      const pRect = pack.getBoundingClientRect();
      const packLeft = pRect.left - cRect.left;
      const packTop = pRect.top - cRect.top;
      const seamY = packTop + pRect.height * SEAM_Y_RATIO;
      const t = Math.max(0, Math.min(1, pct / 100));
      const tipX =
        dirRef.current === 'ltr'
          ? packLeft + t * pRect.width
          : packLeft + (1 - t) * pRect.width;

      for (let i = 0; i < count; i++) {
        if (mode === 'pull_glow' || mode === 'pull_pop') {
          const spreadX = packLeft + pRect.width * (0.14 + Math.random() * 0.72);
          const originY = seamY - t * 65 + (Math.random() - 0.5) * 20;
          const speed = mode === 'pull_pop' ? 2.6 + Math.random() * 6.8 : 0.9 + Math.random() * 2.4;
          const angle = -Math.PI * (0.18 + Math.random() * 0.64);
          particlesRef.current.push({
            x: spreadX,
            y: originY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - (mode === 'pull_pop' ? 2.2 : 0.8),
            size: mode === 'pull_pop' ? 3.5 + Math.random() * 5.2 : 2.2 + Math.random() * 3.4,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.28,
            color: raritySparks[Math.floor(Math.random() * raritySparks.length)],
            kind: Math.random() < 0.55 ? 'star' : 'spark',
            life: 1,
            decay: mode === 'pull_pop' ? 0.017 + Math.random() * 0.014 : 0.025 + Math.random() * 0.018,
          });
          continue;
        }

        const isBurst = mode === 'cap_burst';
        const originX = isBurst
          ? packLeft + Math.random() * pRect.width
          : tipX + (Math.random() - 0.5) * 14;
        const originY = seamY + (Math.random() - 0.5) * 10;
        const roll = Math.random();
        const kind: ShardParticle['kind'] =
          roll < 0.45 ? 'foil' : roll < 0.65 ? 'ribbon' : isBurst && roll < 0.85 ? 'star' : 'spark';
        const angle = isBurst
          ? -Math.PI * (0.08 + Math.random() * 0.84)
          : -Math.PI * 0.5 + (Math.random() - 0.5) * 1.45;
        const speed = isBurst ? 2.8 + Math.random() * 7.8 : 1.5 + Math.random() * 4.4;

        particlesRef.current.push({
          x: originX,
          y: originY,
          vx:
            Math.cos(angle) * speed +
            (isBurst ? 0 : dirRef.current === 'ltr' ? 1.25 : -1.25),
          vy: Math.sin(angle) * speed - (isBurst ? 2.5 : 1.2),
          size: kind === 'foil' || kind === 'ribbon' ? 4.2 + Math.random() * 5.5 : 2.6 + Math.random() * 4.2,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.36,
          color:
            kind === 'foil' || kind === 'ribbon'
              ? packUpgradeTier === 'mythic' || topRarity === 'mythic'
                ? '#FEF08A'
                : Math.random() > 0.35
                  ? '#F8FAFC'
                  : '#CBD5E1'
              : raritySparks[Math.floor(Math.random() * raritySparks.length)],
          kind,
          life: 1,
          decay: isBurst ? 0.015 + Math.random() * 0.014 : 0.024 + Math.random() * 0.018,
        });
      }
    },
    [raritySparks, packUpgradeTier, topRarity]
  );

  // 60fps Foil Shard & Rarity Starlight Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = stageRef.current;
    if (!canvas || !container) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const ctx = canvas.getContext('2d');
    const tick = () => {
      if (ctx && container) {
        const rect = container.getBoundingClientRect();
        ctx.clearRect(0, 0, rect.width, rect.height);

        // Ambient sparks drifting from the open sleeve during pull phase
        if (
          !reducedMotionRef.current &&
          phaseRef.current === 'pull' &&
          Math.random() < (isHighRarity ? 0.44 : 0.2)
        ) {
          spawnParticles(pullProgressRef.current, 1, 'pull_glow');
        }

        const list = particlesRef.current;
        for (let i = list.length - 1; i >= 0; i--) {
          const p = list[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vy += p.kind === 'foil' || p.kind === 'ribbon' ? 0.17 : -0.025;
          p.vx *= 0.985;
          p.rot += p.vRot;
          p.life -= p.decay;

          if (p.life <= 0) {
            list.splice(i, 1);
            continue;
          }

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);

          if (p.kind === 'foil') {
            ctx.fillStyle = p.color;
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(-p.size * 0.65, -p.size * 0.32);
            ctx.lineTo(p.size * 0.72, -p.size * 0.1);
            ctx.lineTo(p.size * 0.34, p.size * 0.52);
            ctx.lineTo(-p.size * 0.48, p.size * 0.34);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (p.kind === 'ribbon') {
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size * 0.9, -p.size * 0.2, p.size * 1.8, p.size * 0.38);
          } else if (p.kind === 'star') {
            ctx.fillStyle = p.color;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            for (let s = 0; s < 4; s++) {
              const a = (s * Math.PI) / 2;
              const ox = Math.cos(a) * p.size * 1.45;
              const oy = Math.sin(a) * p.size * 1.45;
              const ia = a + Math.PI / 4;
              const ix = Math.cos(ia) * p.size * 0.4;
              const iy = Math.sin(ia) * p.size * 0.4;
              if (s === 0) ctx.moveTo(ox, oy);
              else ctx.lineTo(ox, oy);
              ctx.lineTo(ix, iy);
            }
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillStyle = p.color;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.52, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (autoRafRef.current !== null) window.cancelAnimationFrame(autoRafRef.current);
      if (autoPullTimerRef.current !== null) window.clearTimeout(autoPullTimerRef.current);
      if (releaseTimerRef.current !== null) window.clearTimeout(releaseTimerRef.current);
    };
  }, [isHighRarity, spawnParticles]);

  const finishPull = useCallback(() => {
    if (pullDoneRef.current) return;
    pullDoneRef.current = true;
    draggingRef.current = false;
    setIsDragging(false);
    setIsAutoAnimating(false);
    pullProgressRef.current = 100;
    setPullProgress(100);
    phaseRef.current = 'releasing';
    setPhase('releasing');
    soundEngine.playCardPopOut(topRarity);
    spawnParticles(100, isHighRarity ? 54 : 32, 'pull_pop');
    releaseTimerRef.current = window.setTimeout(() => {
      releaseTimerRef.current = null;
      onCompletePull();
    }, reducedMotionRef.current ? 60 : 280);
  }, [topRarity, isHighRarity, onCompletePull, spawnParticles]);

  const advancePull = useCallback(
    (rawPct: number, velocity = 1) => {
      if (pullDoneRef.current || phaseRef.current !== 'pull') return;
      const clamped = Math.max(0, Math.min(100, rawPct));
      if (Math.abs(clamped - pullProgressRef.current) < 0.3) return;

      const delta = clamped - pullProgressRef.current;
      pullProgressRef.current = clamped;
      setPullProgress(Math.round(clamped));

      if (delta > 0 && clamped - lastSoundPctRef.current >= 8) {
        lastSoundPctRef.current = clamped;
        soundEngine.playCardSlide(clamped / 100, velocity);
        spawnParticles(clamped, isHighRarity ? 4 : 2, 'pull_glow');
      }

      if (clamped >= 74) {
        finishPull();
      }
    },
    [finishPull, isHighRarity, spawnParticles]
  );

  const runAutoPull = useCallback(() => {
    if (pullDoneRef.current || phaseRef.current !== 'pull') return;
    if (reducedMotionRef.current) {
      finishPull();
      return;
    }
    setIsAutoAnimating(true);
    const startPct = pullProgressRef.current;
    const startTime = performance.now();
    const durationMs = Math.max(180, Math.round(((100 - startPct) / 100) * 280));

    const step = (now: number) => {
      if (pullDoneRef.current) return;
      const elapsed = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      advancePull(startPct + (100 - startPct) * eased, 1.35);
      if (elapsed < 1 && !pullDoneRef.current) {
        autoRafRef.current = window.requestAnimationFrame(step);
      } else if (!pullDoneRef.current) {
        finishPull();
      }
    };
    autoRafRef.current = window.requestAnimationFrame(step);
  }, [advancePull, finishPull]);

  const finishSlice = useCallback(() => {
    if (sliceDoneRef.current) return;
    sliceDoneRef.current = true;
    draggingRef.current = false;
    setIsDragging(false);
    ripProgressRef.current = 100;
    setRipProgress(100);
    lastSoundPctRef.current = 0;
    phaseRef.current = 'pull';
    setPhase('pull');
    setCapPoppedFlash(true);
    soundEngine.playCapPop(topRarity);
    spawnParticles(100, isHighRarity ? 52 : 34, 'cap_burst');
    window.setTimeout(() => setCapPoppedFlash(false), 540);
    // Single-click flow: automatically slide the card out right after the foil cap pops!
    setIsAutoAnimating(true);
    if (autoPullTimerRef.current !== null) {
      window.clearTimeout(autoPullTimerRef.current);
    }
    autoPullTimerRef.current = window.setTimeout(() => {
      autoPullTimerRef.current = null;
      runAutoPull();
    }, reducedMotionRef.current ? 40 : 140);
  }, [topRarity, isHighRarity, spawnParticles, runAutoPull]);

  const advanceSlice = useCallback(
    (rawPct: number, velocity = 1) => {
      if (sliceDoneRef.current || phaseRef.current !== 'slice') return;
      const clamped = Math.max(0, Math.min(100, rawPct));
      if (clamped <= ripProgressRef.current + 0.2) return;

      const delta = clamped - ripProgressRef.current;
      ripProgressRef.current = clamped;
      setRipProgress(Math.round(clamped));

      if (clamped - lastSoundPctRef.current >= 6) {
        lastSoundPctRef.current = clamped;
        soundEngine.playTearStep(clamped / 100, velocity);
        spawnParticles(clamped, Math.min(7, Math.max(2, Math.ceil(delta / 4))), 'tear');
      }

      if (clamped >= 44 && lastPulseTierRef.current < 1) {
        lastPulseTierRef.current = 1;
        soundEngine.playAnticipationPulse(topRarity, 0.5);
      } else if (clamped >= 70 && lastPulseTierRef.current < 2) {
        lastPulseTierRef.current = 2;
        soundEngine.playAnticipationPulse(topRarity, 0.9);
      }

      if (clamped >= 82) {
        finishSlice();
      }
    },
    [finishSlice, spawnParticles, topRarity]
  );

  const triggerAutoSlice = useCallback(() => {
    if (sliceDoneRef.current || phaseRef.current !== 'slice' || isAutoAnimating) return;
    if (reducedMotionRef.current) {
      finishSlice();
      return;
    }
    setIsAutoAnimating(true);
    soundEngine.playFoilCrinkle(0.9);
    const startPct = ripProgressRef.current;
    const startTime = performance.now();
    const durationMs = Math.max(200, Math.round(((100 - startPct) / 100) * 340));

    const step = (now: number) => {
      if (sliceDoneRef.current) return;
      const elapsed = Math.min(1, (now - startTime) / durationMs);
      const eased =
        elapsed < 0.5 ? 2 * elapsed * elapsed : 1 - Math.pow(-2 * elapsed + 2, 2) / 2;
      advanceSlice(startPct + (100 - startPct) * eased, 1.5);
      if (elapsed < 1 && !sliceDoneRef.current) {
        autoRafRef.current = window.requestAnimationFrame(step);
      } else if (!sliceDoneRef.current) {
        finishSlice();
      }
    };
    autoRafRef.current = window.requestAnimationFrame(step);
  }, [advanceSlice, finishSlice, isAutoAnimating]);

  const triggerAutoPull = useCallback(() => {
    if (pullDoneRef.current || phaseRef.current !== 'pull' || isAutoAnimating) return;
    runAutoPull();
  }, [isAutoAnimating, runAutoPull]);

  // Keyboard accessibility (Space / Enter advances active tactile step)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === ' ' || e.key === 'Enter') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT') return;
        e.preventDefault();
        if (phaseRef.current === 'slice') triggerAutoSlice();
        else if (phaseRef.current === 'pull') triggerAutoPull();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerAutoSlice, triggerAutoPull]);

  const updateTiltFromPointer = (clientX: number, clientY: number) => {
    const pack = packRef.current;
    if (!pack || reducedMotionRef.current) return;
    const rect = pack.getBoundingClientRect();
    const nx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height) * 2 - 1));
    setTilt({
      rx: -ny * 10,
      ry: nx * 12,
      sheenX: Math.round(((nx + 1) / 2) * 100),
      sheenY: Math.round(((ny + 1) / 2) * 100),
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phaseRef.current === 'releasing' || isAutoAnimating) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }

    const pack = packRef.current;
    if (phaseRef.current === 'slice' && pack && ripProgressRef.current < 4) {
      const rect = pack.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      const nextDir: 'ltr' | 'rtl' = relX > 0.68 ? 'rtl' : 'ltr';
      dirRef.current = nextDir;
      setTearDir(nextDir);
    }

    draggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragStartYRef.current = e.clientY;
    dragStartProgressRef.current =
      phaseRef.current === 'slice' ? ripProgressRef.current : pullProgressRef.current;
    lastPointerXRef.current = e.clientX;
    lastPointerYRef.current = e.clientY;
    lastPointerTimeRef.current = performance.now();
    setIsDragging(true);

    if (phaseRef.current === 'slice') {
      soundEngine.playFoilCrinkle(0.78);
    } else {
      soundEngine.playCardSlide(0.1, 0.8);
    }
    updateTiltFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    updateTiltFromPointer(e.clientX, e.clientY);
    if (!draggingRef.current || phaseRef.current === 'releasing') return;

    const pack = packRef.current;
    const now = performance.now();
    const dt = Math.max(8, now - lastPointerTimeRef.current);

    if (phaseRef.current === 'slice') {
      const width = Math.max(180, (pack?.getBoundingClientRect().width ?? 240) * 0.82);
      const totalDx = e.clientX - dragStartXRef.current;

      if (ripProgressRef.current < 5 && Math.abs(totalDx) > 12) {
        const detected: 'ltr' | 'rtl' = totalDx < 0 ? 'rtl' : 'ltr';
        if (detected !== dirRef.current) {
          dirRef.current = detected;
          setTearDir(detected);
        }
      }

      const signedDx = dirRef.current === 'ltr' ? totalDx : -totalDx;
      const stepDx = Math.abs(e.clientX - lastPointerXRef.current);
      const velocity = stepDx / dt;
      lastPointerXRef.current = e.clientX;
      lastPointerTimeRef.current = now;

      if (signedDx > 4) {
        const deltaPct = (signedDx / width) * 100;
        const targetPct = dragStartProgressRef.current + deltaPct;
        advanceSlice(targetPct, Math.max(0.75, velocity * 1.45));

        if (velocity > 1.45 && ripProgressRef.current >= 42) {
          triggerAutoSlice();
        }
      }
      return;
    }

    // Phase: 'pull' — drag UPWARD to slide the collectible card stack out of the open metallic sleeve!
    const height = Math.max(150, (pack?.getBoundingClientRect().height ?? 310) * 0.56);
    const upwardDy = dragStartYRef.current - e.clientY;
    const stepDy = Math.abs(e.clientY - lastPointerYRef.current);
    const velocity = stepDy / dt;
    lastPointerYRef.current = e.clientY;
    lastPointerTimeRef.current = now;

    if (upwardDy > 2) {
      const deltaPct = (upwardDy / height) * 100;
      const targetPct = dragStartProgressRef.current + deltaPct;
      advancePull(targetPct, Math.max(0.7, velocity * 1.35));

      if (velocity > 1.3 && pullProgressRef.current >= 36) {
        triggerAutoPull();
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);

    const movedDist = Math.hypot(
      e.clientX - dragStartXRef.current,
      e.clientY - dragStartYRef.current
    );

    if (phaseRef.current === 'slice') {
      // A single tap/click anywhere on the pack rips it straight open!
      if (movedDist < 14 || ripProgressRef.current >= 22) {
        triggerAutoSlice();
      } else if (ripProgressRef.current > 0) {
        ripProgressRef.current = 0;
        lastSoundPctRef.current = 0;
        setRipProgress(0);
        soundEngine.playFoilSnapBack();
      }
      return;
    }

    if (phaseRef.current === 'pull') {
      // A clean tap on the peeking card smoothly slides it right out
      if (movedDist < 10) {
        triggerAutoPull();
      } else if (pullProgressRef.current > 0 && pullProgressRef.current < 32) {
        pullProgressRef.current = 0;
        lastSoundPctRef.current = 0;
        setPullProgress(0);
        soundEngine.playFoilSnapBack();
      }
    }
  };

  const handlePointerLeave = () => {
    if (!draggingRef.current) {
      setTilt({ rx: 0, ry: 0, sheenX: 50, sheenY: 38 });
    }
  };

  const rip01 = ripProgress / 100;
  const pull01 = pullProgress / 100;
  const isPullStage = phase === 'pull' || phase === 'releasing';
  const isReleasing = phase === 'releasing';

  const tensionJitter =
    phase === 'slice' && rip01 > 0.5
      ? (isHighRarity ? 2.5 : 1.15) * ((rip01 - 0.5) / 0.5)
      : phase === 'pull' && pull01 > 0.45 && isHighRarity
        ? 1.8 * ((pull01 - 0.45) / 0.55)
        : 0;

  const capLiftY = -(rip01 * 30);
  const capShiftX = (tearDir === 'ltr' ? 1 : -1) * (rip01 * 20);
  const capRotate = (tearDir === 'ltr' ? -1 : 1) * (rip01 * 26);
  const capOrigin = tearDir === 'ltr' ? '96% 24%' : '4% 24%';

  // Card emergence geometry inside the open foil sleeve
  const cardRiseY = isReleasing
    ? -112
    : isPullStage
      ? -18 - pull01 * 92
      : 42 - rip01 * 34;
  const sleeveDropY = isReleasing ? 96 : isPullStage ? pull01 * 38 : 0;

  const stageStepDots = (
    <div className="relative z-20 mb-1.5 flex flex-wrap items-center justify-center gap-1.5">
      <span
        className="rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-black tracking-widest uppercase shadow-sm"
        style={{
          borderColor: `${edition.accentHex}85`,
          backgroundColor: 'rgba(18, 15, 28, 0.78)',
          color: edition.accentHex,
        }}
      >
        {edition.seriesCode} · {edition.seriesTitle}
      </span>
      {cardCount > 1 && (
        <span className="rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5 font-mono-num text-[10px] font-black text-[#F6D379]">
          ×{cardCount}
        </span>
      )}
      {isChaseRadar && (
        <span
          title="Lucky Chase Pull"
          className="rounded-md bg-[#E5B44B] px-1.5 py-0.5 text-[10px] font-black text-[#261923]"
        >
          ★ CHASE
        </span>
      )}
    </div>
  );

  return (
    <div
      ref={stageRef}
      className={`relative flex flex-col items-center overflow-hidden rounded-xl py-2 text-center select-none ${
        capPoppedFlash || isReleasing ? 'animate-stage-recoil' : ''
      }`}
    >
      {/* Dynamic Rarity & Foil Backlight Theater */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: isReleasing
            ? 1
            : isPullStage
              ? 0.48 + pull01 * 0.52
              : 0.2 + rip01 * (isHighRarity ? 0.65 : 0.42),
          background:
            topRarity === 'mythic' && (isPullStage || rip01 > 0.45)
              ? `conic-gradient(from ${Math.round((rip01 + pull01) * 95)}deg at 50% 42%, transparent 60deg, #FBBF24 115deg, #F472B6 165deg, #38BDF8 210deg, #34D399 250deg, transparent 305deg)`
              : `radial-gradient(ellipse 74% 64% at 50% 42%, ${
                  isPullStage || rip01 > 0.25 ? topGlowHex : edition.accentHex
                } 0%, transparent 74%)`,
        }}
      />

      {/* Cap Pop & Card Release Shockwave Flash */}
      {(capPoppedFlash || isReleasing) && (
        <>
          <div
            className="animate-burst-shockwave pointer-events-none absolute left-1/2 top-[34%] z-30 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border-[4px]"
            style={{
              borderColor: topRarity === 'mythic' ? '#FDE047' : topGlowHex,
              boxShadow: `0 0 38px ${topGlowHex}`,
            }}
          />
          <div
            className="animate-burst-flash pointer-events-none absolute inset-0 z-40 rounded-xl"
            style={{
              background:
                topRarity === 'mythic'
                  ? 'radial-gradient(circle at 50% 38%, #FFFFFF 0%, #FEF08A 42%, transparent 80%)'
                  : `radial-gradient(circle at 50% 38%, #FFFFFF 0%, ${topGlowHex} 48%, transparent 80%)`,
            }}
          />
        </>
      )}

      {/* 60fps Foil Shard & Sparkle Canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-40 h-full w-full"
        aria-hidden="true"
      />

      {stageStepDots}

      {/* ================================================================= */}
      {/* INTERACTIVE 3D METALLIC FOIL BOOSTER PACK + CARD PULL SLEEVE      */}
      {/* ================================================================= */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        className={`relative z-20 flex h-[282px] sm:h-[300px] w-full max-w-[320px] items-center justify-center touch-none ${
          isDragging
            ? 'cursor-grabbing'
            : phase === 'pull'
              ? 'cursor-ns-resize'
              : phase === 'slice'
                ? 'cursor-grab'
                : 'cursor-default'
        }`}
        style={{ perspective: '1150px' }}
      >
        <div
          ref={packRef}
          className="relative h-[254px] w-[198px] sm:h-[268px] sm:w-[210px] transition-transform duration-150 ease-out"
          style={{
            transform: isReleasing
              ? 'scale(1.03)'
              : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translate3d(${
                  tensionJitter > 0
                    ? (Math.sin((ripProgress + pullProgress) * 1.9) * tensionJitter).toFixed(1)
                    : 0
                }px, ${
                  tensionJitter > 0
                    ? (Math.cos((ripProgress + pullProgress) * 2.3) * tensionJitter).toFixed(1)
                    : 0
                }px, 0)`,
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Ground Shadow beneath the Foil Pouch */}
          <div
            className="pointer-events-none absolute inset-x-4 -bottom-4 h-7 rounded-full blur-md transition-all duration-200"
            style={{
              opacity: isReleasing ? 0 : 1,
              background:
                isPullStage || rip01 > 0.35
                  ? `radial-gradient(ellipse at center, ${topGlowHex}77 0%, rgba(0,0,0,0.68) 76%)`
                  : 'rgba(0, 0, 0, 0.58)',
            }}
          />

          {/* LAYER 1: INNER METALLIC CAVITY + PEEKING COLLECTIBLE CARD STACK */}
          <div
            className={`pointer-events-none absolute inset-x-[12px] top-[18%] z-10 flex flex-col items-center overflow-visible transition-opacity duration-200 ${
              isPullStage || rip01 > 0.14 ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {/* Glowing Interior Silver-Mylar Lining Cavity */}
            <div
              className="w-full rounded-t-md border-x border-t border-white/40 transition-all duration-100"
              style={{
                height: `${isPullStage ? 26 : Math.max(8, Math.round(rip01 * 24))}px`,
                opacity: isReleasing ? 0 : 1,
                background: `radial-gradient(ellipse 88% 95% at 50% 80%, ${topGlowHex} 0%, #1F2438 65%, #0F1322 100%)`,
                boxShadow: `0 0 ${18 + Math.round((rip01 + pull01) * 28)}px ${topGlowHex}`,
              }}
            />

            {/* Tactile Collectible Card Stack Sliding Out of the Pouch */}
            <div
              className="relative -mt-4 w-[166px] sm:w-[176px] transition-transform duration-75"
              style={{
                transform: `translate3d(0, ${cardRiseY.toFixed(1)}px, 8px) scale(${
                  isReleasing ? 1.08 : isPullStage ? 0.94 + pull01 * 0.1 : 0.86
                })`,
              }}
            >
              {/* Stacked Back Edges when Pack Has Multiple Cards */}
              {cardCount > 1 && (
                <>
                  <div
                    className="absolute inset-x-2 -top-2 h-[168px] rounded-2xl border border-white/25 bg-[#1B1F33] shadow-lg"
                    style={{
                      transform: `translate3d(${4 + pull01 * 3}px, ${-3 - pull01 * 2}px, -4px) rotate(2.2deg)`,
                    }}
                  />
                  {cardCount > 2 && (
                    <div
                      className="absolute inset-x-3 -top-3.5 h-[168px] rounded-2xl border border-white/20 bg-[#141726] shadow-lg"
                      style={{
                        transform: `translate3d(${-4 - pull01 * 3}px, ${-5 - pull01 * 3}px, -8px) rotate(-2.5deg)`,
                      }}
                    />
                  )}
                </>
              )}

              {/* Front Face-Down Deterministic Series Collectible Card Back */}
              <div
                className="relative flex h-[176px] w-full flex-col items-center justify-between overflow-hidden rounded-2xl border-[2.5px] p-2.5 shadow-2xl"
                style={{
                  borderColor: isPullStage ? topGlowHex : `${edition.accentHex}AA`,
                  background: edition.wrapperGradient,
                  boxShadow: isPullStage
                    ? `0 0 ${22 + Math.round(pull01 * 34)}px ${topGlowHex}AA, inset 0 0 18px ${topGlowHex}44`
                    : `0 0 14px ${topGlowHex}55`,
                }}
              >
                <FoilPatternOverlay patternKind={edition.patternKind} accentHex={edition.accentHex} />

                {/* Sweeping Holographic Specular Reflection on the Emerging Card */}
                <div
                  className="pointer-events-none absolute inset-0 mix-blend-screen"
                  style={{
                    opacity: 0.45 + pull01 * 0.4,
                    background: `linear-gradient(125deg, transparent ${Math.max(
                      0,
                      tilt.sheenX - 30
                    )}%, rgba(255,255,255,0.65) ${tilt.sheenX - 4}%, ${topGlowHex}88 ${
                      tilt.sheenX + 10
                    }%, transparent ${Math.min(100, tilt.sheenX + 34)}%)`,
                  }}
                />

                {/* Top Pull Handle Pill + Upward Arrow Cue */}
                <div className="relative z-10 flex w-full items-center justify-between">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: edition.accentHex }} />
                  {phase === 'pull' && !isDragging ? (
                    <span className="animate-pull-up-cue inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/55 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#F6D379] shadow-md">
                      <ArrowUp className="h-3 w-3" />
                      <span>Pull</span>
                    </span>
                  ) : (
                    <span className="font-mono-num text-[9px] font-black tracking-widest text-white/75 uppercase">
                      {edition.seriesCode}
                    </span>
                  )}
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: edition.accentHex }} />
                </div>

                {/* Series Emblem Crest on Card Back */}
                <div
                  className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full border-2 shadow-inner"
                  style={{
                    borderColor: `${edition.accentHex}BB`,
                    background: 'radial-gradient(circle, rgba(255,255,255,0.16) 0%, rgba(16,12,24,0.82) 78%)',
                  }}
                >
                  <FoilCrestGlyph
                    kind={edition.crestKind}
                    color={edition.accentHex}
                    secondary={edition.secondaryHex}
                    size={36}
                  />
                </div>

                {/* Card Count Pip Strip */}
                <div className="relative z-10 flex items-center gap-1">
                  {Array.from({ length: Math.min(5, cardCount) }).map((_, idx) => (
                    <span
                      key={idx}
                      className="h-1.5 w-3 rounded-full"
                      style={{
                        backgroundColor: idx === Math.min(5, cardCount) - 1 ? topGlowHex : 'rgba(255,255,255,0.35)',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* LAYER 2: LOWER PUFFED 3D FOIL POUCH BODY (Drops away as card slides out!) */}
          <div
            className={`absolute inset-0 z-20 overflow-hidden rounded-2xl p-[2.5px] shadow-[0_18px_34px_rgba(0,0,0,0.58)] transition-transform duration-150 ${
              isReleasing ? 'animate-pouch-drop' : ''
            }`}
            style={{
              clipPath: BOTTOM_BODY_CLIP,
              background: edition.rimGradient,
              transform: isReleasing
                ? undefined
                : `translate3d(0, ${sleeveDropY.toFixed(1)}px, 14px)`,
              opacity: isPullStage && !isReleasing ? Math.max(0.38, 1 - pull01 * 0.52) : 1,
            }}
          >
            <div
              className="relative h-full w-full overflow-hidden rounded-[14px]"
              style={{ background: edition.wrapperGradient }}
            >
              {edition.textureSrc && (
                <img
                  src={edition.textureSrc}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-soft-light"
                />
              )}

              <FoilPatternOverlay patternKind={edition.patternKind} accentHex={edition.accentHex} />

              {/* Deterministic Booster Set Artwork Centerpiece */}
              <div className="pointer-events-none absolute inset-x-3 top-[29%] bottom-12 flex flex-col items-center justify-between">
                <div
                  className="rounded-full border px-2.5 py-0.5 font-mono-num text-[9px] font-black tracking-[0.16em] uppercase shadow-sm"
                  style={{
                    borderColor: `${edition.accentHex}90`,
                    backgroundColor: 'rgba(12,10,20,0.62)',
                    color: edition.secondaryHex,
                  }}
                >
                  {edition.editionTag}
                </div>

                <div
                  className="flex h-[68px] w-[68px] items-center justify-center rounded-full border-2 shadow-[0_8px_22px_rgba(0,0,0,0.45)]"
                  style={{
                    borderColor: `${edition.accentHex}CC`,
                    background:
                      'radial-gradient(circle at 38% 32%, rgba(255,255,255,0.22) 0%, rgba(16,13,24,0.82) 76%)',
                  }}
                >
                  <FoilCrestGlyph
                    kind={edition.crestKind}
                    color={edition.accentHex}
                    secondary={edition.secondaryHex}
                    size={40}
                  />
                </div>

                <div className="w-full rounded-xl border border-white/15 bg-black/48 px-2.5 py-1.5 text-center backdrop-blur-[2px]">
                  <p className="font-mono-num text-[9px] font-extrabold tracking-[0.16em] uppercase" style={{ color: edition.accentHex }}>
                    {edition.seriesCode}
                  </p>
                  <p className="truncate font-display text-[13px] font-black tracking-tight text-white">
                    {edition.seriesTitle}
                  </p>
                </div>
              </div>

              {/* Puffed Metallic Cushion Contours (Left/Right Convex Highlight + Deep Center Fold) */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.06) 11%, transparent 24%, rgba(255,255,255,0.1) 50%, transparent 76%, rgba(255,255,255,0.06) 89%, rgba(255,255,255,0.3) 100%), linear-gradient(180deg, rgba(255,255,255,0.28) 23%, transparent 33%, rgba(8,10,20,0.48) 100%)',
                }}
              />

              {/* Pointer-Reactive Dual-Layer Iridescent Mylar Specular Sweep */}
              <div
                className="pointer-events-none absolute inset-0 mix-blend-screen transition-opacity duration-150"
                style={{
                  opacity: isDragging ? 0.72 : 0.48,
                  background: `linear-gradient(${116 + (tilt.sheenX - 50) * 0.55}deg, transparent ${Math.max(
                    0,
                    tilt.sheenX - 28
                  )}%, rgba(255,255,255,0.72) ${tilt.sheenX - 5}%, rgba(246,211,121,0.42) ${
                    tilt.sheenX + 5
                  }%, rgba(208,162,247,0.38) ${tilt.sheenX + 15}%, rgba(126,178,245,0.34) ${
                    tilt.sheenX + 24
                  }%, transparent ${Math.min(100, tilt.sheenX + 40)}%)`,
                }}
              />

              {/* Idle Automatic Prism Glint (Great on Mobile Touch Devices) */}
              {!isDragging && !isPullStage && (
                <div
                  className="animate-foil-idle-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 mix-blend-screen opacity-40"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.65) 50%, transparent 100%)',
                  }}
                />
              )}

              {/* Torn Silver Foil Lip Reflection along the Opened Zig-Zag Rim */}
              {(isPullStage || rip01 > 0.1) && (
                <div
                  className="pointer-events-none absolute inset-x-0 top-[22.5%] h-3 opacity-85"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(226,232,240,0.45) 45%, transparent 100%)',
                  }}
                />
              )}

              {/* Bottom Metallic Heat-Seal Crimp Ridges */}
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-5 border-t border-white/35"
                style={{ backgroundImage: edition.crimpBg }}
              />

              {/* Deterministic Chase Odds + Serial Stamp */}
              <div className="pointer-events-none absolute inset-x-2.5 bottom-6 flex items-center justify-between rounded-md bg-black/58 px-2 py-0.5 text-[9px] font-black tracking-wider text-white/95 backdrop-blur-[2px]">
                <span style={{ color: edition.accentHex }}>{edition.chaseOddsLabel}</span>
                <span className="font-mono-num text-[#F6D379]">
                  #{String(ownedItem.serialNumber).padStart(3, '0')}
                </span>
              </div>
            </div>
          </div>

          {/* LAYER 3: TOP CRIMPED FOIL CAP (Hinges Upward -> Launches Flying Off!) */}
          <div
            className={`absolute inset-0 z-30 overflow-hidden rounded-2xl p-[2.5px] shadow-[0_8px_18px_rgba(0,0,0,0.46)] ${
              isPullStage
                ? tearDir === 'ltr'
                  ? 'animate-cap-launch-right'
                  : 'animate-cap-launch-left'
                : 'transition-transform duration-75'
            }`}
            style={{
              clipPath: TOP_CAP_CLIP,
              background: edition.rimGradient,
              transformOrigin: capOrigin,
              transform: isPullStage
                ? undefined
                : `translate3d(${capShiftX.toFixed(1)}px, ${capLiftY.toFixed(1)}px, 18px) rotate(${capRotate.toFixed(
                    1
                  )}deg)`,
            }}
          >
            <div
              className="relative h-full w-full overflow-hidden rounded-[14px]"
              style={{ background: edition.wrapperGradient }}
            >
              {edition.textureSrc && (
                <img
                  src={edition.textureSrc}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-soft-light"
                />
              )}

              <FoilPatternOverlay patternKind={edition.patternKind} accentHex={edition.accentHex} />

              {/* Top Metallic Heat-Seal Crimp Ridges */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-5 border-b border-white/40"
                style={{ backgroundImage: edition.crimpBg }}
              />

              {/* Top Cap Series Micro-Strip */}
              <div className="pointer-events-none absolute inset-x-3 top-[24px] flex items-center justify-between text-[8px] font-black tracking-[0.18em] uppercase text-white/80">
                <span>CURIO &amp; CRATE</span>
                <span style={{ color: edition.accentHex }}>{edition.seriesCode}</span>
              </div>

              {/* Top Foil Specular Highlight */}
              <div
                className="pointer-events-none absolute inset-0 mix-blend-screen opacity-55"
                style={{
                  background: `linear-gradient(120deg, transparent ${Math.max(
                    0,
                    tilt.sheenX - 24
                  )}%, rgba(255,255,255,0.72) ${tilt.sheenX}%, transparent ${Math.min(
                    100,
                    tilt.sheenX + 28
                  )}%)`,
                }}
              />

              {/* Retail Booster Hang-Slot Cutout */}
              <div className="pointer-events-none absolute left-1/2 top-1.5 h-2 w-8 -translate-x-1/2 rounded-full border border-white/30 bg-[#12101C]/90 shadow-inner" />
            </div>
          </div>

          {/* LAYER 4: SERRATED TEAR SEAM + GLOWING SLICE LINE + SCISSOR HANDLE (Slice Stage Only) */}
          {phase === 'slice' && (
            <div
              className="pointer-events-none absolute inset-x-0 z-40"
              style={{ top: `${SEAM_Y_RATIO * 100}%` }}
            >
              {/* Dual V-Notches */}
              <div
                className="absolute -left-[3px] -top-[6px] h-3 w-2.5 bg-[#12101C]"
                style={{ clipPath: 'polygon(0 0, 100% 50%, 0 100%)' }}
              />
              <div
                className="absolute -right-[3px] -top-[6px] h-3 w-2.5 bg-[#12101C]"
                style={{ clipPath: 'polygon(100% 0, 0 50%, 100% 100%)' }}
              />

              <div className="mx-2 border-t-2 border-dashed border-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />

              {/* Glowing Slice Trail */}
              <div
                className="absolute top-[-3px] h-[7px] rounded-full transition-all duration-75"
                style={{
                  left: tearDir === 'ltr' ? '4px' : undefined,
                  right: tearDir === 'rtl' ? '4px' : undefined,
                  width: `${Math.max(0, ripProgress)}%`,
                  maxWidth: 'calc(100% - 8px)',
                  background:
                    topRarity === 'mythic'
                      ? 'linear-gradient(90deg, #FBBF24, #F472B6, #38BDF8, #FFFFFF)'
                      : `linear-gradient(90deg, ${topGlowHex}, #FFFFFF)`,
                  boxShadow: `0 0 18px ${topGlowHex}, 0 0 8px #FFFFFF`,
                }}
              />

              {/* Animated Minimal Swipe Cue */}
              {ripProgress === 0 && !isDragging && (
                <div className="animate-swipe-cue absolute -top-4 left-3 flex items-center gap-1 rounded-full bg-[#171320]/90 px-2 py-0.5 text-xs font-black text-[#FDE047] shadow-md">
                  <Scissors className="h-3.5 w-3.5" />
                  <span>→</span>
                </div>
              )}

              {/* Tactile Scissor Pull Puck */}
              <div
                className="absolute -top-4 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full border-2 border-[#1E1A1D] shadow-[0_3px_10px_rgba(0,0,0,0.5)] transition-transform duration-75"
                style={{
                  left:
                    tearDir === 'ltr'
                      ? `${Math.max(6, Math.min(94, ripProgress))}%`
                      : `${Math.max(6, Math.min(94, 100 - ripProgress))}%`,
                  background: isDragging
                    ? `radial-gradient(circle at 35% 30%, #FFFFFF 0%, ${topGlowHex} 100%)`
                    : 'linear-gradient(180deg, #FEF08A 0%, #F59E0B 100%)',
                  transform: `translateX(-50%) scale(${isDragging ? 1.18 : 1})`,
                }}
              >
                <Scissors
                  className={`h-3.5 w-3.5 text-[#1E1A1D] ${
                    tearDir === 'rtl' ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Single-Click Rip Open Action Row */}
      <div className="relative z-20 mt-1 flex items-center justify-center gap-2">
        {phase === 'slice' && !isAutoAnimating ? (
          <button
            type="button"
            onClick={triggerAutoSlice}
            aria-label="Rip foil pack open"
            title="Rip foil pack open"
            className="btn-boutique-primary flex items-center gap-1.5 px-5 py-2 text-xs"
          >
            <Scissors className="h-3.5 w-3.5" />
            <span>Rip Open</span>
          </button>
        ) : (
          <div className="flex h-10 items-center gap-1.5 text-xs font-black text-[#F6D379]">
            <Sparkles className="h-4 w-4 animate-spin" />
            <span>Opening…</span>
          </div>
        )}
      </div>
    </div>
  );
};
