import React, { useEffect, useRef } from 'react';
import { Rarity } from '../game/types';

interface ConfettiBurstProps {
  active: boolean;
  rarity?: Rarity;
}

const PALETTE_BY_RARITY: Record<Rarity, string[]> = {
  common: ['#94A3B8', '#CBD5E1', '#FDE047', '#FB923C'],
  uncommon: ['#22C55E', '#86EFAC', '#FDE047', '#38BDF8'],
  rare: ['#3B82F6', '#60A5FA', '#38BDF8', '#FACC15', '#FFFFFF'],
  epic: ['#A855F7', '#EC4899', '#C084FC', '#FACC15', '#38BDF8'],
  mythic: ['#F59E0B', '#FACC15', '#EC4899', '#38BDF8', '#A855F7', '#34D399'],
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  shape: 'rect' | 'circle';
  life: number;
}

export const ConfettiBurst: React.FC<ConfettiBurstProps> = ({ active, rarity = 'rare' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const colors = PALETTE_BY_RARITY[rarity];
    const count = rarity === 'mythic' ? 85 : rarity === 'epic' ? 65 : 42;

    const particles: Particle[] = Array.from({ length: count }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 8.5;
      return {
        x: width / 2,
        y: height / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.5,
        size: 5 + Math.random() * 7,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        shape: Math.random() > 0.35 ? 'rect' : 'circle',
        life: 1,
      };
    });

    let animId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      let alive = false;
      for (const p of particles) {
        if (p.life <= 0) continue;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22;
        p.vx *= 0.985;
        p.rotation += p.vRot;
        p.life -= 0.015;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#231F20';
        ctx.lineWidth = 1.2;
        if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, (p.size * 2) / 3);
          ctx.strokeRect(-p.size / 2, -p.size / 3, p.size, (p.size * 2) / 3);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
      if (alive) {
        animId = requestAnimationFrame(tick);
      }
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [active, rarity]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      width={560}
      height={460}
      className="pointer-events-none absolute inset-0 h-full w-full z-20"
      aria-hidden="true"
    />
  );
};
