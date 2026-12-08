import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Gem,
  Gift,
  Hand,
  Scissors,
  Sparkles,
  Ticket,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../game/soundEngine';
import { CharacterPortrait } from './CharacterPortraits';
import { ConfettiBurst } from './ConfettiBurst';

export interface DailyWheelSlice {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  accentColor: string;
  textColor: string;
  weight: number;
  coins?: number;
  gems?: number;
  vouchers?: number;
  thread?: number;
  mysteryPull?: boolean;
  iconKind: 'coins' | 'voucher' | 'gems' | 'thread' | 'vip' | 'mystery';
  flavor: string;
  celebrationRarity: 'common' | 'rare' | 'epic' | 'mythic';
}

export const DAILY_WHEEL_SLICES: DailyWheelSlice[] = [
  {
    id: 'coins_35',
    label: '35 Coins',
    shortLabel: '35c',
    color: '#FDE68A',
    accentColor: '#F59E0B',
    textColor: '#5C3A06',
    weight: 22,
    coins: 35,
    iconKind: 'coins',
    flavor: 'Fresh golden pocket coins for your next crate.',
    celebrationRarity: 'common',
  },
  {
    id: 'voucher_1',
    label: '1 Stitch Voucher',
    shortLabel: '1 Voucher',
    color: '#FBCFE8',
    accentColor: '#DB2777',
    textColor: '#7A1C4B',
    weight: 18,
    vouchers: 1,
    iconKind: 'voucher',
    flavor: 'Trade at Tailor Pip’s Craft Studio for handmade boutique pieces.',
    celebrationRarity: 'rare',
  },
  {
    id: 'coins_55',
    label: '55 Coins',
    shortLabel: '55c',
    color: '#FED7AA',
    accentColor: '#EA580C',
    textColor: '#7C2D12',
    weight: 16,
    coins: 55,
    iconKind: 'coins',
    flavor: 'A hearty coin pouch straight from the boutique vault.',
    celebrationRarity: 'common',
  },
  {
    id: 'thread_25',
    label: '25 Thread & Buttons',
    shortLabel: '25 Thread',
    color: '#BBF7D0',
    accentColor: '#059669',
    textColor: '#14532D',
    weight: 15,
    thread: 25,
    iconKind: 'thread',
    flavor: 'Tailor Pip’s silk spools for sewing trims & mending.',
    celebrationRarity: 'rare',
  },
  {
    id: 'gems_4',
    label: '4 Prism Gems',
    shortLabel: '4 Gems',
    color: '#DDD6FE',
    accentColor: '#7C3AED',
    textColor: '#4C1D95',
    weight: 12,
    gems: 4,
    iconKind: 'gems',
    flavor: 'Sparkling Prism Gems for Mythic Pack upgrades & Vault grabs.',
    celebrationRarity: 'rare',
  },
  {
    id: 'coins_85',
    label: '85 Coins',
    shortLabel: '85c',
    color: '#BAE6FD',
    accentColor: '#0284C7',
    textColor: '#0C4A6E',
    weight: 8,
    coins: 85,
    iconKind: 'coins',
    flavor: 'A royal velvet stack of shiny boutique coins!',
    celebrationRarity: 'epic',
  },
  {
    id: 'bundle_vip',
    label: '2 Vouchers + 3 Gems',
    shortLabel: '2V + 3G',
    color: '#F5D0FE',
    accentColor: '#A21CAF',
    textColor: '#701A75',
    weight: 6,
    vouchers: 2,
    gems: 3,
    iconKind: 'vip',
    flavor: 'VIP Collector Bundle: two Stitch Vouchers plus three Gems!',
    celebrationRarity: 'epic',
  },
  {
    id: 'mystery_pull',
    label: 'Rare+ Mystery Pull!',
    shortLabel: '★ Pull!',
    color: '#B8336A',
    accentColor: '#FACC15',
    textColor: '#FFFDF9',
    weight: 3,
    mysteryPull: true,
    iconKind: 'mystery',
    flavor: 'Grand Jackpot! Instant Rare, Epic, or Mythic blind-box drop.',
    celebrationRarity: 'mythic',
  },
];

const TOTAL_SLICE_WEIGHT = DAILY_WHEEL_SLICES.reduce((sum, s) => sum + s.weight, 0);

function pickWeightedSliceIndex(): number {
  let r = Math.random() * TOTAL_SLICE_WEIGHT;
  for (let i = 0; i < DAILY_WHEEL_SLICES.length; i++) {
    r -= DAILY_WHEEL_SLICES[i].weight;
    if (r <= 0) return i;
  }
  return 0;
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeSlicePath(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

/** Crisp illustrated miniature artwork rendered inside each wheel wedge */
function renderWedgeArtwork(kind: DailyWheelSlice['iconKind']) {
  switch (kind) {
    case 'coins':
      return (
        <g>
          <ellipse cx="0" cy="6" rx="9" ry="3.5" fill="#B45309" stroke="#2B1C26" strokeWidth="1.2" />
          <ellipse cx="0" cy="3.5" rx="9" ry="3.5" fill="#F59E0B" stroke="#2B1C26" strokeWidth="1.2" />
          <ellipse cx="0" cy="0.5" rx="9" ry="3.5" fill="#FDE047" stroke="#2B1C26" strokeWidth="1.2" />
          <circle cx="-1" cy="0.5" r="2.1" fill="#FFFBEB" opacity="0.85" />
        </g>
      );
    case 'voucher':
      return (
        <g>
          <rect
            x="-9.5"
            y="-6"
            width="19"
            height="12"
            rx="2.5"
            fill="#F472B6"
            stroke="#2B1C26"
            strokeWidth="1.3"
          />
          <line x1="-2.5" y1="-5.5" x2="-2.5" y2="5.5" stroke="#FFFDF9" strokeWidth="1.1" strokeDasharray="2 1.5" />
          <path d="M 3.5 -3 L 4.5 -0.5 L 7 0 L 4.5 0.8 L 3.5 3.2 L 2.5 0.8 L 0 0 L 2.5 -0.5 Z" fill="#FEF08A" />
        </g>
      );
    case 'thread':
      return (
        <g>
          <rect x="-7.5" y="-8" width="15" height="3" rx="1.2" fill="#D97706" stroke="#2B1C26" strokeWidth="1.1" />
          <rect x="-7.5" y="5" width="15" height="3" rx="1.2" fill="#D97706" stroke="#2B1C26" strokeWidth="1.1" />
          <rect x="-5.5" y="-5" width="11" height="10" fill="#10B981" stroke="#2B1C26" strokeWidth="1.2" />
          <line x1="-5" y1="-2" x2="5" y2="-2" stroke="#A7F3D0" strokeWidth="1.1" />
          <line x1="-5" y1="1.5" x2="5" y2="1.5" stroke="#A7F3D0" strokeWidth="1.1" />
        </g>
      );
    case 'gems':
      return (
        <g>
          <polygon
            points="0,-9 8,-2 0,9 -8,-2"
            fill="#A855F7"
            stroke="#2B1C26"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <polygon points="0,-9 8,-2 0,-1" fill="#E9D5FF" opacity="0.85" />
          <polygon points="0,-9 -8,-2 0,-1" fill="#C084FC" opacity="0.7" />
          <circle cx="-2.5" cy="-4" r="1.4" fill="#FFFFFF" />
        </g>
      );
    case 'vip':
      return (
        <g>
          <path
            d="M -9 4 L -7 -5 L -2 -1 L 0 -7 L 2 -1 L 7 -5 L 9 4 Z"
            fill="#FACC15"
            stroke="#2B1C26"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <rect x="-8.5" y="4" width="17" height="3.2" rx="1.2" fill="#DB2777" stroke="#2B1C26" strokeWidth="1.1" />
          <circle cx="0" cy="-7" r="1.5" fill="#F472B6" />
        </g>
      );
    case 'mystery':
      return (
        <g>
          <rect
            x="-7.5"
            y="-8.5"
            width="15"
            height="17"
            rx="2.5"
            fill="#F59E0B"
            stroke="#2B1C26"
            strokeWidth="1.3"
          />
          <rect x="-7.5" y="-8.5" width="15" height="3.5" fill="#FDE047" stroke="#2B1C26" strokeWidth="1" />
          <path
            d="M 0 -3 L 2 1.2 L 6.2 2 L 2 2.9 L 0 7 L -2 2.9 L -6.2 2 L -2 1.2 Z"
            fill="#FFFBEB"
          />
        </g>
      );
  }
}

function renderSmallPrizeBadge(slice: DailyWheelSlice) {
  if (slice.mysteryPull) {
    return (
      <img
        src="/src/assets/images/foil_pack_mythic_gold_1796584160905.jpg"
        alt="Mystery Foil Pack"
        referrerPolicy="no-referrer"
        className="h-9 w-7 rounded-md object-cover shadow-xs ring-1 ring-amber-300/80"
      />
    );
  }
  switch (slice.iconKind) {
    case 'coins':
      return (
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-300/35">
          <Coins className="h-4 w-4" />
        </div>
      );
    case 'voucher':
      return (
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-400/20 text-violet-300 ring-1 ring-violet-300/35">
          <Ticket className="h-4 w-4" />
        </div>
      );
    case 'thread':
      return (
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-300/35">
          <Scissors className="h-4 w-4" />
        </div>
      );
    case 'gems':
      return (
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-400/20 text-purple-300 ring-1 ring-purple-300/35">
          <Gem className="h-4 w-4" />
        </div>
      );
    case 'vip':
      return (
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-fuchsia-400/25 text-amber-200 ring-1 ring-fuchsia-300/40">
          <Sparkles className="h-4 w-4" />
        </div>
      );
  }
}

interface DailySpinWheelProps {
  canSpinToday: boolean;
  onClaimSpinReward: (slice: DailyWheelSlice) => void;
}

export const DailySpinWheel: React.FC<DailySpinWheelProps> = ({
  canSpinToday,
  onClaimSpinReward,
}) => {
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [wonSlice, setWonSlice] = useState<DailyWheelSlice | null>(null);
  const [focusedSliceId, setFocusedSliceId] = useState<string>('mystery_pull');
  const [bulbPhase, setBulbPhase] = useState(0);
  const [clackerKickDeg, setClackerKickDeg] = useState(0);
  const [chargePct, setChargePct] = useState(0);
  const [isCharging, setIsCharging] = useState(false);
  const [isDraggingWheel, setIsDraggingWheel] = useState(false);

  const rotationRef = useRef(0);
  const animRafRef = useRef<number | null>(null);
  const chargeRafRef = useRef<number | null>(null);
  const chargeStartRef = useRef(0);
  const chargePctRef = useRef(0);
  const wheelBoxRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    lastAngle: number;
    velocityDeg: number;
    totalDelta: number;
  }>({ active: false, lastAngle: 0, velocityDeg: 0, totalDelta: 0 });

  const sliceAngle = 360 / DAILY_WHEEL_SLICES.length;

  const bulbDots = useMemo(() => {
    return Array.from({ length: 20 }).map((_, idx) => {
      const pt = polarToCartesian(140, 140, 130, idx * 18);
      return { ...pt, idx };
    });
  }, []);

  // Live animated carnival marquee chase bulbs (speeds up during spins!)
  useEffect(() => {
    const intervalMs = isSpinning ? 110 : isCharging ? 150 : 480;
    const id = window.setInterval(() => {
      setBulbPhase((p) => (p + 1) % 4);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [isSpinning, isCharging]);

  useEffect(() => {
    return () => {
      if (animRafRef.current) cancelAnimationFrame(animRafRef.current);
      if (chargeRafRef.current) cancelAnimationFrame(chargeRafRef.current);
    };
  }, []);

  const getSliceAtTop = useCallback(
    (deg: number): DailyWheelSlice => {
      const normalized = (((360 - (deg % 360)) % 360) + 360) % 360;
      const idx = Math.floor(normalized / sliceAngle) % DAILY_WHEEL_SLICES.length;
      return DAILY_WHEEL_SLICES[idx];
    },
    [sliceAngle]
  );

  const launchSpin = useCallback(
    (powerFactor = 0.5) => {
      if (!canSpinToday || isSpinning) return;
      setIsSpinning(true);
      setWonSlice(null);
      soundEngine.playPop();

      const clampedPower = Math.max(0.2, Math.min(1, powerFactor));
      const targetIndex = pickWeightedSliceIndex();
      const targetSlice = DAILY_WHEEL_SLICES[targetIndex];

      const sliceCenterAngle = targetIndex * sliceAngle + sliceAngle / 2;
      const jitter = (Math.random() - 0.5) * (sliceAngle * 0.44);
      const desiredMod = (360 - ((sliceCenterAngle + jitter) % 360) + 360) % 360;
      const startDeg = rotationRef.current;
      const currentMod = ((startDeg % 360) + 360) % 360;
      const deltaToTarget = (desiredMod - currentMod + 360) % 360;

      const extraRotations = Math.round(5 + clampedPower * 4);
      const totalDelta = extraRotations * 360 + deltaToTarget;
      const durationMs = Math.round(3800 + clampedPower * 1200);
      const startTime = performance.now();

      let lastWedgeBucket = Math.floor(startDeg / sliceAngle);

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        // Smooth quintic ease-out for dramatic slowdown past the brass pegs
        const eased = 1 - Math.pow(1 - t, 4.4);
        const curDeg = startDeg + totalDelta * eased;
        rotationRef.current = curDeg;
        setRotationDeg(curDeg);

        const curBucket = Math.floor(curDeg / sliceAngle);
        if (curBucket !== lastWedgeBucket) {
          lastWedgeBucket = curBucket;
          soundEngine.playClick();
          const speedRatio = 1 - t;
          setClackerKickDeg(-Math.max(12, Math.round(28 * speedRatio)));
          window.setTimeout(() => setClackerKickDeg(0), 75);
          const topSlice = getSliceAtTop(curDeg);
          setFocusedSliceId(topSlice.id);
        }

        if (t < 1) {
          animRafRef.current = requestAnimationFrame(step);
        } else {
          setIsSpinning(false);
          setClackerKickDeg(0);
          setWonSlice(targetSlice);
          setFocusedSliceId(targetSlice.id);
          if (
            targetSlice.celebrationRarity === 'mythic' ||
            targetSlice.celebrationRarity === 'epic'
          ) {
            soundEngine.playReveal(targetSlice.celebrationRarity);
          } else {
            soundEngine.playCoin();
          }
          onClaimSpinReward(targetSlice);
        }
      };

      if (animRafRef.current) cancelAnimationFrame(animRafRef.current);
      animRafRef.current = requestAnimationFrame(step);
    },
    [canSpinToday, getSliceAtTop, isSpinning, onClaimSpinReward, sliceAngle]
  );

  // Hold-to-charge power gauge interaction
  const handleChargeStart = () => {
    if (!canSpinToday || isSpinning) return;
    setIsCharging(true);
    chargeStartRef.current = performance.now();
    chargePctRef.current = 12;
    setChargePct(12);
    soundEngine.playClick();

    const tickCharge = (now: number) => {
      const elapsed = now - chargeStartRef.current;
      // Oscillates gracefully up to 100% over 1.2s so players can aim for max charge!
      const pct = Math.min(100, Math.round(12 + (elapsed / 1100) * 88));
      chargePctRef.current = pct;
      setChargePct(pct);
      if (pct < 100) {
        chargeRafRef.current = requestAnimationFrame(tickCharge);
      }
    };
    chargeRafRef.current = requestAnimationFrame(tickCharge);
  };

  const handleChargeRelease = () => {
    if (!isCharging) return;
    setIsCharging(false);
    if (chargeRafRef.current) {
      cancelAnimationFrame(chargeRafRef.current);
      chargeRafRef.current = null;
    }
    const power = Math.max(0.35, chargePctRef.current / 100);
    setChargePct(0);
    launchSpin(power);
  };

  // Direct pointer drag-to-flick on the wheel rim
  const getPointerAngleDeg = (clientX: number, clientY: number): number => {
    const rect = wheelBoxRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSpinToday || isSpinning) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const angle = getPointerAngleDeg(e.clientX, e.clientY);
    dragRef.current = {
      active: true,
      lastAngle: angle,
      velocityDeg: 0,
      totalDelta: 0,
    };
    setIsDraggingWheel(true);
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || isSpinning) return;
    const angle = getPointerAngleDeg(e.clientX, e.clientY);
    let delta = angle - dragRef.current.lastAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    dragRef.current.lastAngle = angle;
    dragRef.current.velocityDeg = delta;
    dragRef.current.totalDelta += Math.abs(delta);

    const nextDeg = rotationRef.current + delta;
    rotationRef.current = nextDeg;
    setRotationDeg(nextDeg);
    const topSlice = getSliceAtTop(nextDeg);
    setFocusedSliceId(topSlice.id);
  };

  const handleWheelPointerUp = () => {
    if (!dragRef.current.active) return;
    const flickSpeed = Math.abs(dragRef.current.velocityDeg);
    const draggedTotal = dragRef.current.totalDelta;
    dragRef.current.active = false;
    setIsDraggingWheel(false);
    if (canSpinToday && !isSpinning && (flickSpeed >= 2.2 || draggedTotal >= 14)) {
      const power = Math.min(1, Math.max(0.35, flickSpeed / 16));
      launchSpin(power);
    }
  };

  const focusedSlice =
    DAILY_WHEEL_SLICES.find((s) => s.id === focusedSliceId) ?? DAILY_WHEEL_SLICES[7];
  const focusedOddsPct = Math.round((focusedSlice.weight / TOTAL_SLICE_WEIGHT) * 100);

  const hostessLine = isSpinning
    ? 'Ooh, listen to those brass pegs click—keep your fingers crossed!'
    : wonSlice
      ? `Magnificent! You won ${wonSlice.label}!`
      : isCharging
        ? chargePct >= 90
          ? 'MAX POWER! Let go to unleash a grand spin!'
          : 'Charging spin power… release whenever you’re ready!'
        : canSpinToday
          ? 'Grab & flick the brass wheel directly, or hold the spin button to charge!'
          : 'Your free parlor spin returns tomorrow—browse any prize slice below!';

  return (
    <section
      aria-labelledby="daily-spin-wheel-heading"
      className="relative overflow-hidden rounded-2xl border border-amber-400/35 bg-[#1B1122] text-white shadow-lg"
    >
      {/* Bespoke Illustrated Velvet & Fairy-Light Parlor Backdrop */}
      <img
        src="/src/assets/images/daily_wheel_pavilion_1796584159157.jpg"
        alt="Daily Boutique Wheel Pavilion"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#190D22]/90 via-[#24112E]/82 to-[#140B1C]/94"
        aria-hidden="true"
      />

      {/* Live Confetti Celebration on Win */}
      <ConfettiBurst
        active={Boolean(wonSlice)}
        rarity={wonSlice?.celebrationRarity ?? 'rare'}
      />

      <div className="relative z-10 p-4 sm:p-5 space-y-4">
        {/* Top Parlor Banner & Countess Hostess */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <CharacterPortrait
              character="countessCurio"
              size={48}
              mood={wonSlice || isSpinning || canSpinToday ? 'excited' : 'neutral'}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  id="daily-spin-wheel-heading"
                  className="flex items-center gap-1.5 font-display text-base sm:text-lg font-extrabold text-amber-100"
                >
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <span>Daily Boutique Spin Pavilion</span>
                </h3>
                {canSpinToday && !isSpinning ? (
                  <span className="rounded-md bg-amber-400/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-200 ring-1 ring-amber-300/40">
                    1 Free Spin Ready
                  </span>
                ) : !isSpinning ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200 ring-1 ring-emerald-400/35">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>Spun Today</span>
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-xs text-violet-100/90 leading-snug">
                &ldquo;{hostessLine}&rdquo;
              </p>
            </div>
          </div>

          {canSpinToday && !isSpinning && (
            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-amber-100/90 backdrop-blur-xs">
              <Hand className="h-3.5 w-3.5 text-amber-300" />
              <span>Drag wheel to flick or hold Spin</span>
            </div>
          )}
        </div>

        {/* Main Stage: Tactile 280px Illustrated Wheel + Live Prize Preview & Controls */}
        <div className="grid grid-cols-1 md:grid-cols-[290px_1fr] items-center gap-5">
          {/* Interactive Draggable Wheel Column */}
          <div className="flex flex-col items-center gap-2">
            <div
              ref={wheelBoxRef}
              onPointerDown={handleWheelPointerDown}
              onPointerMove={handleWheelPointerMove}
              onPointerUp={handleWheelPointerUp}
              onPointerCancel={handleWheelPointerUp}
              className={`relative flex h-[272px] w-[272px] sm:h-[284px] sm:w-[284px] items-center justify-center select-none touch-none ${
                canSpinToday && !isSpinning
                  ? isDraggingWheel
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : 'cursor-default'
              }`}
            >
              {/* Soft Ambient Glow Halo Behind Wheel */}
              <div
                className="pointer-events-none absolute inset-4 rounded-full blur-2xl transition-opacity duration-500"
                style={{
                  background: isSpinning
                    ? 'radial-gradient(circle, rgba(250,204,21,0.45) 0%, rgba(139,92,246,0.22) 60%, transparent 100%)'
                    : 'radial-gradient(circle, rgba(251,191,36,0.28) 0%, rgba(168,85,247,0.16) 65%, transparent 100%)',
                }}
                aria-hidden="true"
              />

              {/* Top Animated Bouncing Brass Clacker */}
              <div
                className="pointer-events-none absolute -top-2 left-1/2 z-30 -translate-x-1/2 origin-top drop-shadow-md transition-transform duration-75"
                style={{ transform: `translateX(-50%) rotate(${clackerKickDeg}deg)` }}
                aria-hidden="true"
              >
                <svg width="34" height="36" viewBox="0 0 34 36">
                  <defs>
                    <linearGradient id="clackerGold" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FEF08A" />
                      <stop offset="55%" stopColor="#F59E0B" />
                      <stop offset="100%" stopColor="#B45309" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 17 34 L 5 10 C 4 5 8 2 17 2 C 26 2 30 5 29 10 Z"
                    fill="url(#clackerGold)"
                    stroke="#2B1C26"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <circle cx="17" cy="10" r="4" fill="#FFFBEB" stroke="#2B1C26" strokeWidth="1.6" />
                </svg>
              </div>

              {/* Rotating Illustrated Prize Wheel SVG */}
              <svg
                viewBox="0 0 280 280"
                className="relative z-10 h-full w-full drop-shadow-[0_12px_26px_rgba(0,0,0,0.6)]"
                style={{
                  transform: `rotate(${rotationDeg}deg)`,
                }}
              >
                <defs>
                  <linearGradient id="wheelGoldRim" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FEF08A" />
                    <stop offset="38%" stopColor="#D97706" />
                    <stop offset="72%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#92400E" />
                  </linearGradient>
                  <radialGradient id="wheelCenterJewel" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#A78BFA" />
                    <stop offset="65%" stopColor="#5B21B6" />
                    <stop offset="100%" stopColor="#2E1065" />
                  </radialGradient>
                </defs>

                {/* Outer Brushed Gold Marquee Rim */}
                <circle cx="140" cy="140" r="137" fill="url(#wheelGoldRim)" stroke="#23121E" strokeWidth="3.2" />
                <circle cx="140" cy="140" r="123" fill="#251323" stroke="#78350F" strokeWidth="1.5" />

                {/* Animated Chasing Carnival Marquee Bulbs */}
                {bulbDots.map((b) => {
                  const lit = b.idx % 4 === bulbPhase || b.idx % 4 === (bulbPhase + 2) % 4;
                  return (
                    <g key={b.idx}>
                      {lit && (
                        <circle
                          cx={b.x}
                          cy={b.y}
                          r="6.2"
                          fill="#FDE047"
                          opacity="0.34"
                        />
                      )}
                      <circle
                        cx={b.x}
                        cy={b.y}
                        r="3.4"
                        fill={lit ? '#FEF9C3' : '#92400E'}
                        stroke="#23121E"
                        strokeWidth="1"
                      />
                    </g>
                  );
                })}

                {/* 8 Illustrated Prize Wedges */}
                {DAILY_WHEEL_SLICES.map((slice, idx) => {
                  const startAngle = idx * sliceAngle;
                  const endAngle = startAngle + sliceAngle;
                  const midAngle = startAngle + sliceAngle / 2;
                  const iconPos = polarToCartesian(140, 140, 89, midAngle);
                  const labelPos = polarToCartesian(140, 140, 56, midAngle);
                  const isHighlighted = focusedSlice.id === slice.id;
                  const pegPos = polarToCartesian(140, 140, 118, startAngle);
                  return (
                    <g
                      key={slice.id}
                      onClick={() => {
                        if (!isSpinning) {
                          soundEngine.playClick();
                          setFocusedSliceId(slice.id);
                        }
                      }}
                      className="cursor-pointer"
                    >
                      <path
                        d={describeSlicePath(140, 140, 120, startAngle, endAngle)}
                        fill={slice.color}
                        stroke={isHighlighted ? '#FEF08A' : '#23121E'}
                        strokeWidth={isHighlighted ? '3' : '2'}
                      />
                      {/* Subtle Satin Outer Ribbon Highlight */}
                      <path
                        d={describeSlicePath(140, 140, 120, startAngle + 2, endAngle - 2)}
                        fill={slice.accentColor}
                        opacity={isHighlighted ? '0.26' : '0.1'}
                      />
                      {/* Illustrated Prize Artwork inside the Wedge */}
                      <g
                        transform={`translate(${iconPos.x} ${iconPos.y}) rotate(${midAngle})`}
                      >
                        {renderWedgeArtwork(slice.iconKind)}
                      </g>
                      {/* Bold Short Value Label */}
                      <text
                        x={labelPos.x}
                        y={labelPos.y}
                        fill={slice.textColor}
                        fontSize="10.2"
                        fontWeight="900"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${midAngle} ${labelPos.x} ${labelPos.y})`}
                      >
                        {slice.shortLabel}
                      </text>
                      {/* Brass Divider Peg */}
                      <circle
                        cx={pegPos.x}
                        cy={pegPos.y}
                        r="3"
                        fill="#FEF08A"
                        stroke="#23121E"
                        strokeWidth="1.2"
                      />
                    </g>
                  );
                })}

                {/* Center Spin Medallion Hub */}
                <circle cx="140" cy="140" r="28" fill="url(#wheelGoldRim)" stroke="#23121E" strokeWidth="3" />
                <circle cx="140" cy="140" r="21" fill="url(#wheelCenterJewel)" stroke="#FEF08A" strokeWidth="1.6" />
                <path
                  d="M 140 128 L 143.4 136.6 L 152 140 L 143.4 143.4 L 140 152 L 136.6 143.4 L 128 140 L 136.6 136.6 Z"
                  fill="#FEF08A"
                />
              </svg>

              {/* Center Interactive Quick-Tap Overlay */}
              {canSpinToday && !isSpinning && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    launchSpin(0.65);
                  }}
                  aria-label="Quick spin wheel"
                  className="absolute z-20 flex h-12 w-12 items-center justify-center rounded-full bg-transparent hover:scale-110 transition-transform"
                  title="Tap center to spin!"
                />
              )}
            </div>
          </div>

          {/* Right Column: Spotlight Prize Card + Hold-to-Charge Power Spin Controls */}
          <div className="flex flex-col justify-between gap-3.5">
            {/* Active Spotlight Wedge Preview Card */}
            <div className="rounded-2xl border border-amber-300/30 bg-black/45 p-3.5 backdrop-blur-xs">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold uppercase tracking-wider text-amber-300">
                  {wonSlice
                    ? '★ Winning Prize'
                    : isSpinning
                      ? 'Passing Under Pointer'
                      : 'Prize Spotlight'}
                </span>
                <span className="font-mono-num font-bold text-violet-200">
                  {focusedOddsPct}% chance
                </span>
              </div>

              <div className="mt-2 flex items-center gap-3">
                {renderSmallPrizeBadge(focusedSlice)}
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-extrabold text-white">
                    {focusedSlice.label}
                  </p>
                  <p className="text-xs text-violet-100 leading-snug">
                    {focusedSlice.flavor}
                  </p>
                </div>
              </div>
            </div>

            {/* Celebration Win Banner */}
            {wonSlice && (
              <div className="flex items-center gap-2.5 rounded-xl border border-amber-300/60 bg-gradient-to-r from-amber-500/25 via-violet-500/25 to-purple-500/25 px-3.5 py-2.5 text-xs font-extrabold text-amber-100 shadow-sm">
                <Gift className="h-4 w-4 shrink-0 text-amber-300" />
                <span>Claimed Today&apos;s Prize: {wonSlice.label} (+12 XP)!</span>
              </div>
            )}

            {/* Hold-to-Charge Power Gauge + Primary Spin Button */}
            <div className="space-y-2">
              {canSpinToday && !isSpinning && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1 text-amber-200">
                      <Zap className="h-3.5 w-3.5 text-amber-300" />
                      <span>Spin Power Gauge</span>
                    </span>
                    <span className="font-mono-num text-amber-100">
                      {isCharging ? `${chargePct}%` : 'Hold Spin to Charge'}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15 p-0.5">
                    <div
                      className="h-full rounded-full transition-all duration-75"
                      style={{
                        width: `${Math.max(isCharging ? 10 : 0, chargePct)}%`,
                        background:
                          chargePct >= 80
                            ? 'linear-gradient(90deg, #F59E0B, #8B5CF6, #FEF08A)'
                            : 'linear-gradient(90deg, #FDE047, #F59E0B)',
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={!canSpinToday || isSpinning}
                  onPointerDown={handleChargeStart}
                  onPointerUp={handleChargeRelease}
                  onPointerLeave={() => {
                    if (isCharging) handleChargeRelease();
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && canSpinToday && !isSpinning) {
                      e.preventDefault();
                      launchSpin(0.75);
                    }
                  }}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 font-display text-xs sm:text-sm font-extrabold shadow-md transition-all select-none whitespace-nowrap ${
                    canSpinToday && !isSpinning
                      ? isCharging
                        ? 'scale-[0.98] bg-gradient-to-r from-amber-400 via-violet-500 to-amber-300 text-[#1E1A1D] ring-2 ring-amber-200'
                        : 'bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-200 text-[#1E1A1D] hover:brightness-105 active:scale-[0.98]'
                      : 'bg-white/15 text-white/65 cursor-not-allowed'
                  }`}
                >
                  <Sparkles className={`h-4 w-4 ${isSpinning ? 'animate-spin' : ''}`} />
                  <span>
                    {isSpinning
                      ? 'Spinning Wheel...'
                      : isCharging
                        ? 'Release to Launch!'
                        : canSpinToday
                          ? 'Hold to Charge & Spin'
                          : 'Come Back Tomorrow'}
                  </span>
                </button>

                {canSpinToday && !isSpinning && (
                  <button
                    type="button"
                    onClick={() => launchSpin(0.65)}
                    className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition-colors whitespace-nowrap"
                  >
                    Quick Spin
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Visual Prize Gallery (Tap any card to spotlight its wedge!) */}
            <div>
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-200">
                Tap any prize to inspect odds
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {DAILY_WHEEL_SLICES.map((slice) => {
                  const selected = focusedSlice.id === slice.id;
                  const won = wonSlice?.id === slice.id;
                  return (
                    <button
                      key={slice.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setFocusedSliceId(slice.id);
                      }}
                      onMouseEnter={() => {
                        if (!isSpinning) setFocusedSliceId(slice.id);
                      }}
                      className={`flex items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition-all ${
                        won
                          ? 'border-amber-300 bg-amber-400/25 shadow-sm'
                          : selected
                            ? 'border-amber-300/75 bg-white/15'
                            : 'border-white/12 bg-black/30 hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="h-3 w-3 shrink-0 rounded-full ring-1 ring-white/40"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="text-[11px] font-bold text-white">
                        {slice.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
