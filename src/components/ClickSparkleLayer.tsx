import React, { useEffect, useRef, useState } from 'react';

interface SparkleParticle {
  dx: number;
  dy: number;
  rot: number;
  size: number;
  shape: 'star' | 'dot' | 'diamond';
  color: string;
}

interface TapBurst {
  id: number;
  x: number;
  y: number;
  ringColor: string;
  particles: SparkleParticle[];
}

const SPARKLE_PALETTES = [
  ['var(--accent)', '#F59E0B', '#F472B6', '#34D399', '#A78BFA'],
  ['var(--accent)', '#FBBF24', '#60A5FA', '#FB7185', '#4ADE80'],
];

/**
 * Featherlight, zero-clutter tap feedback layer.
 * Whenever the player clicks an enabled button or interactive tile, pops a crisp
 * 5-particle radial starburst + soft accent ripple right at the pointer.
 */
export const ClickSparkleLayer: React.FC = () => {
  const [bursts, setBursts] = useState<TapBurst[]>([]);
  const nextIdRef = useRef(1);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');

    const handlePointerDown = (e: PointerEvent) => {
      if (reducedMotion?.matches) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      const target = e.target as HTMLElement | null;
      if (!target) return;

      const interactive = target.closest('button, [role="button"]') as HTMLElement | null;
      if (!interactive) return;
      if (
        (interactive as HTMLButtonElement).disabled ||
        interactive.getAttribute('aria-disabled') === 'true'
      ) {
        return;
      }

      const isPrimary =
        interactive.classList.contains('btn-boutique-primary') ||
        interactive.classList.contains('btn-boutique-success') ||
        interactive.classList.contains('play-btn-pop') ||
        interactive.classList.contains('play-box-card');

      const count = isPrimary ? 6 : 4;
      const palette = SPARKLE_PALETTES[nextIdRef.current % SPARKLE_PALETTES.length];
      const baseAngle = Math.random() * Math.PI * 2;
      const particles: SparkleParticle[] = Array.from({ length: count }, (_, idx) => {
        const angle = baseAngle + (idx / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const dist = (isPrimary ? 22 : 16) + Math.random() * (isPrimary ? 16 : 11);
        const shapes: SparkleParticle['shape'][] = ['star', 'diamond', 'dot'];
        return {
          dx: Math.round(Math.cos(angle) * dist),
          dy: Math.round(Math.sin(angle) * dist),
          rot: Math.round((Math.random() - 0.5) * 140),
          size: isPrimary ? 7 + (idx % 3) * 2 : 5 + (idx % 2) * 2,
          shape: shapes[idx % shapes.length],
          color: palette[idx % palette.length],
        };
      });

      const id = nextIdRef.current++;
      const burst: TapBurst = {
        id,
        x: e.clientX,
        y: e.clientY,
        ringColor: isPrimary ? 'var(--accent)' : 'var(--border-strong)',
        particles,
      };

      setBursts((prev) => [...prev.slice(-5), burst]);

      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 420);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  if (bursts.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[100] overflow-hidden"
    >
      {bursts.map((burst) => (
        <div
          key={burst.id}
          className="fixed"
          style={{ left: burst.x, top: burst.y }}
        >
          {/* Crisp radial tap ring */}
          <span
            className="animate-click-ring absolute left-0 top-0 h-5 w-5 rounded-full border-2"
            style={{ borderColor: burst.ringColor }}
          />
          {/* Hand-inked painterly boutique starburst particles */}
          {burst.particles.map((p, idx) => (
            <span
              key={idx}
              className="animate-click-sparkle absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_1px_1px_rgba(35,20,38,0.28)]"
              style={
                {
                  '--spark-x': `${p.dx}px`,
                  '--spark-y': `${p.dy}px`,
                  '--spark-rot': `${p.rot}deg`,
                  width: p.size + 2,
                  height: p.size + 2,
                } as React.CSSProperties
              }
            >
              {p.shape === 'star' ? (
                <svg viewBox="0 0 14 14" className="h-full w-full">
                  <path
                    d="M7 1L8.6 5.4L13 7L8.6 8.6L7 13L5.4 8.6L1 7L5.4 5.4Z"
                    fill={p.color}
                    stroke="#231426"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                  <circle cx="7" cy="7" r="1.2" fill="#FFFFFF" opacity="0.85" />
                </svg>
              ) : p.shape === 'diamond' ? (
                <svg viewBox="0 0 12 12" className="h-full w-full">
                  <polygon
                    points="6,1 11,6 6,11 1,6"
                    fill={p.color}
                    stroke="#231426"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <span
                  className="block h-full w-full rounded-full border-[1.25px] border-[#231426]"
                  style={{
                    background: `radial-gradient(circle at 35% 35%, #FFFFFF 0%, ${p.color} 68%)`,
                  }}
                />
              )}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
};
