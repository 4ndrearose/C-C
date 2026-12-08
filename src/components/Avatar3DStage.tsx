import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  AvatarLook,
  EquippedSlots,
  ItemCategory,
  OwnedItem,
  StudioLightingRig,
} from '../game/types';
import { getCodexSetById } from '../game/fashionSystems';
import type { HighriseAngle } from '../services/avatarArtService';
import { soundEngine } from '../game/soundEngine';
import { HighrisePaperDoll } from './HighrisePaperDoll';

export type AvatarCameraPreset = HighriseAngle;
export type AvatarCameraFocus = 'full' | 'face' | 'hands';

export interface Avatar3DStageHandle {
  setCameraPreset: (preset: AvatarCameraPreset) => void;
  captureSnapshot: () => string | null;
}

interface Avatar3DStageProps {
  look: AvatarLook;
  equipped: EquippedSlots;
  inventory: OwnedItem[];
  equippedWigId: string;
  posing: boolean;
  zoomPortrait: boolean;
  cameraFocus?: AvatarCameraFocus;
  autoSpin: boolean;
  lightingRig: StudioLightingRig;
  layerOrder?: ItemCategory[];
  activeCodexAuraId?: string | null;
  catalogVersion?: number;
  compact?: boolean;
  onUserInteract?: () => void;
  onAngleChange?: (angle: AvatarCameraPreset) => void;
}

const ANGLE_SEQUENCE: HighriseAngle[] = ['threeQuarter', 'front', 'side', 'back'];

const ANGLE_LABELS: Record<HighriseAngle, string> = {
  threeQuarter: '3/4',
  front: 'Front',
  side: 'Side',
  back: 'Back',
};

const ZOOM_MIN = 1;
const ZOOM_MAX = 6.5;

const LIGHTING_CSS: Record<
  StudioLightingRig,
  { filter: string; rimGlow: string; shadowTint: string }
> = {
  daylight: {
    filter: 'brightness(1.02) contrast(1.02) saturate(1.04)',
    rimGlow: 'radial-gradient(ellipse at 50% 44%, rgba(255,244,248,0.22) 0%, rgba(255,255,255,0) 68%)',
    shadowTint: 'rgba(36, 24, 34, 0.22)',
  },
  goldenHour: {
    filter: 'brightness(1.04) contrast(1.05) saturate(1.12) sepia(0.11)',
    rimGlow: 'radial-gradient(ellipse at 72% 38%, rgba(251,191,36,0.34) 0%, rgba(251,146,60,0.08) 52%, transparent 74%)',
    shadowTint: 'rgba(84, 42, 20, 0.28)',
  },
  runwayRim: {
    filter: 'brightness(1.03) contrast(1.08) saturate(1.08)',
    rimGlow: 'radial-gradient(ellipse at 28% 36%, rgba(103,232,249,0.28) 0%, rgba(192,132,252,0.14) 48%, transparent 72%)',
    shadowTint: 'rgba(30, 27, 64, 0.30)',
  },
  moonlit: {
    filter: 'brightness(0.96) contrast(1.06) saturate(1.06) hue-rotate(-8deg)',
    rimGlow: 'radial-gradient(ellipse at 50% 34%, rgba(165,180,252,0.32) 0%, rgba(244,114,182,0.12) 52%, transparent 74%)',
    shadowTint: 'rgba(24, 20, 56, 0.34)',
  },
};

function clampPan(x: number, y: number, zoom: number): { x: number; y: number } {
  if (zoom <= 1.02) return { x: 0, y: 0 };
  const maxX = Math.round((zoom - 1) * 165);
  const maxY = Math.round((zoom - 1) * 265);
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  };
}

/**
 * Deterministic Highrise Paper-Doll Fashion Stage:
 * - Instant 0ms updates whenever you swap Hair, Makeup, Eyes, Brows, Nose, Lips,
 *   Blush, Nails, Full-Body Dresses/Overalls, Tops, Bottoms, Shoes, or Plushies.
 * - 100% consistent: identical outfit & beauty combos always render identically.
 * - Supports 1.0x–4.0x pinch-to-zoom, smooth pan, and Front/3/4/Side/Back angles.
 */
export const Avatar3DStage = React.forwardRef<Avatar3DStageHandle, Avatar3DStageProps>(
  (
    {
      look,
      equipped,
      inventory,
      equippedWigId,
      posing,
      zoomPortrait,
      cameraFocus,
      autoSpin,
      lightingRig,
      layerOrder,
      activeCodexAuraId,
      catalogVersion = 0,
      compact = false,
      onUserInteract,
      onAngleChange,
    },
    ref
  ) => {
    const [activeAngle, setActiveAngle] = useState<HighriseAngle>('threeQuarter');
    const [dragTiltDeg, setDragTiltDeg] = useState<number>(0);
    const [isDragging, setIsDragging] = useState<boolean>(false);

    const effectiveFocus: AvatarCameraFocus =
      cameraFocus ?? (zoomPortrait ? 'face' : 'full');

    // Multi-Level Detail Zoom & Pan state (1.0x .. 6.5x)
    const [zoomLevel, setZoomLevel] = useState<number>(
      effectiveFocus === 'hands' ? 3.25 : effectiveFocus === 'face' ? 2.35 : 1
    );
    const [panOffset, setPanOffset] = useState<{ x: number; y: number }>(() =>
      effectiveFocus === 'hands'
        ? { x: -6, y: -162 }
        : effectiveFocus === 'face'
          ? { x: 0, y: 165 }
          : { x: 0, y: 0 }
    );

    const svgElementRef = useRef<SVGSVGElement | null>(null);
    const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
    const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
    const pinchStartRef = useRef<{
      dist: number;
      midX: number;
      midY: number;
      startZoom: number;
      startPanX: number;
      startPanY: number;
    } | null>(null);
    const lastTapAtRef = useRef<number>(0);
    const zoomLevelRef = useRef<number>(zoomLevel);
    zoomLevelRef.current = zoomLevel;
    const panOffsetRef = useRef<{ x: number; y: number }>(panOffset);
    panOffsetRef.current = panOffset;
    const activeAngleRef = useRef<HighriseAngle>(activeAngle);
    activeAngleRef.current = activeAngle;

    useEffect(() => {
      if (effectiveFocus === 'hands') {
        setZoomLevel(3.25);
        setPanOffset({ x: -6, y: -162 });
      } else if (effectiveFocus === 'face') {
        setZoomLevel(2.35);
        setPanOffset({ x: 0, y: 165 });
      } else {
        setZoomLevel(1);
        setPanOffset({ x: 0, y: 0 });
      }
    }, [effectiveFocus]);

    const codexAura = useMemo(
      () => (activeCodexAuraId ? getCodexSetById(activeCodexAuraId) : null),
      [activeCodexAuraId]
    );

    const selectAngle = useCallback(
      (nextAngle: HighriseAngle) => {
        setActiveAngle(nextAngle);
        onAngleChange?.(nextAngle);
      },
      [onAngleChange]
    );

    const stepAngle = useCallback(
      (delta: number) => {
        const curIdx = ANGLE_SEQUENCE.indexOf(activeAngleRef.current);
        const nextIdx = (curIdx + delta + ANGLE_SEQUENCE.length) % ANGLE_SEQUENCE.length;
        soundEngine.playClick();
        selectAngle(ANGLE_SEQUENCE[nextIdx]);
        onUserInteract?.();
      },
      [selectAngle, onUserInteract]
    );

    const adjustZoom = useCallback((delta: number) => {
      setZoomLevel((prev) => {
        const next = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Number((prev + delta).toFixed(2))));
        setPanOffset((curPan) => {
          if (next <= 1.02) return { x: 0, y: 0 };
          if (prev <= 1.02 && next > 1.02) {
            return clampPan(0, Math.round((next - 1) * 90), next);
          }
          return clampPan(curPan.x, curPan.y, next);
        });
        return next;
      });
    }, []);

    const resetZoom = useCallback(() => {
      soundEngine.playClick();
      setZoomLevel(1);
      setPanOffset({ x: 0, y: 0 });
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        setCameraPreset(preset: AvatarCameraPreset) {
          selectAngle(preset);
        },
        captureSnapshot() {
          const svgEl = svgElementRef.current;
          if (!svgEl) return null;
          try {
            const clone = svgEl.cloneNode(true) as SVGSVGElement;
            clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
            clone.setAttribute('width', '960');
            clone.setAttribute('height', '984');
            const serialized = new XMLSerializer().serializeToString(clone);
            return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;
          } catch {
            return null;
          }
        },
      }),
      [selectAngle]
    );

    // Auto-Spin Turnaround Reel: smoothly steps Front -> 3/4 -> Side -> Back
    useEffect(() => {
      if (!autoSpin || isDragging) return;
      const id = window.setInterval(() => {
        const idx = ANGLE_SEQUENCE.indexOf(activeAngleRef.current);
        const next = ANGLE_SEQUENCE[(idx + 1) % ANGLE_SEQUENCE.length];
        selectAngle(next);
      }, 2800);
      return () => window.clearInterval(id);
    }, [autoSpin, isDragging, selectAngle]);

    const isZoomedIn = zoomLevel > 1.05;

    const beginPinchFromActivePointers = () => {
      const pts = Array.from(activePointersRef.current.values());
      if (pts.length < 2) return;
      const [p1, p2] = pts;
      const dist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      pinchStartRef.current = {
        dist,
        midX: (p1.x + p2.x) / 2,
        midY: (p1.y + p2.y) / 2,
        startZoom: zoomLevelRef.current,
        startPanX: panOffsetRef.current.x,
        startPanY: panOffsetRef.current.y,
      };
      dragStartRef.current = null;
      setDragTiltDeg(0);
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture errors
      }
      onUserInteract?.();

      if (activePointersRef.current.size >= 2) {
        beginPinchFromActivePointers();
        return;
      }

      // Single-finger double-tap toggles close-up zoom smoothly
      const now = Date.now();
      if (now - lastTapAtRef.current < 280) {
        lastTapAtRef.current = 0;
        if (zoomLevelRef.current > 1.15) {
          setZoomLevel(1);
          setPanOffset({ x: 0, y: 0 });
        } else {
          setZoomLevel(2.35);
          setPanOffset({ x: 0, y: 120 });
        }
        return;
      }
      lastTapAtRef.current = now;

      pinchStartRef.current = null;
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: panOffsetRef.current.x,
        panY: panOffsetRef.current.y,
      };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Two-finger smooth pinch-to-zoom + pan
      if (activePointersRef.current.size >= 2) {
        if (!pinchStartRef.current) {
          beginPinchFromActivePointers();
        }
        const start = pinchStartRef.current;
        if (!start) return;
        const pts = Array.from(activePointersRef.current.values());
        const [p1, p2] = pts;
        const curDist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const curMidX = (p1.x + p2.x) / 2;
        const curMidY = (p1.y + p2.y) / 2;

        const ratio = curDist / start.dist;
        const nextZoom = Math.max(
          ZOOM_MIN,
          Math.min(ZOOM_MAX, Number((start.startZoom * ratio).toFixed(3)))
        );
        const rawPanX = start.startPanX + (curMidX - start.midX);
        const rawPanY = start.startPanY + (curMidY - start.midY);

        setZoomLevel(nextZoom);
        setPanOffset(clampPan(rawPanX, rawPanY, nextZoom));
        setDragTiltDeg(0);
        return;
      }

      if (!dragStartRef.current) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;

      // Cancel double-tap if the finger moved noticeably
      if (Math.hypot(dx, dy) > 10) {
        lastTapAtRef.current = 0;
      }

      if (zoomLevelRef.current > 1.05) {
        setPanOffset(
          clampPan(
            dragStartRef.current.panX + dx,
            dragStartRef.current.panY + dy,
            zoomLevelRef.current
          )
        );
        return;
      }

      const clampedTilt = Math.max(-22, Math.min(22, dx * 0.26));
      setDragTiltDeg(clampedTilt);

      if (Math.abs(dx) >= 64) {
        const direction = dx > 0 ? 1 : -1;
        dragStartRef.current = {
          x: e.clientX,
          y: e.clientY,
          panX: 0,
          panY: 0,
        };
        setDragTiltDeg(0);
        stepAngle(direction);
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      activePointersRef.current.delete(e.pointerId);
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }

      if (activePointersRef.current.size >= 2) {
        beginPinchFromActivePointers();
        return;
      }

      pinchStartRef.current = null;
      if (activePointersRef.current.size === 1) {
        const [remaining] = Array.from(activePointersRef.current.values());
        dragStartRef.current = {
          x: remaining.x,
          y: remaining.y,
          panX: panOffsetRef.current.x,
          panY: panOffsetRef.current.y,
        };
        return;
      }

      dragStartRef.current = null;
      setIsDragging(false);
      setDragTiltDeg(0);
    };

    const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const step = e.deltaY < 0 ? 0.35 : -0.35;
      adjustZoom(step);
    };

    const lighting = LIGHTING_CSS[lightingRig];

    return (
      <div
        data-no-swipe="true"
        data-no-hold-info="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={`group relative flex h-full min-h-0 w-full select-none touch-none items-center justify-center overflow-hidden ${
          isDragging ? 'cursor-grabbing' : isZoomedIn ? 'cursor-move' : 'cursor-grab'
        }`}
        aria-label="Interactive Highrise Avatar Stage — pinch or scroll to zoom, drag to pan or turn"
      >
        {/* Studio Rim-Light Atmosphere */}
        <div
          className="pointer-events-none absolute inset-0 transition-all duration-500"
          style={{ background: lighting.rimGlow }}
        />

        {/* Optional Animated Codex Set Halo behind the model */}
        {codexAura && (
          <div
            className="pointer-events-none absolute left-1/2 top-[48%] aspect-square h-[84%] max-h-80 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-55 blur-2xl transition-all duration-700"
            style={{
              background: `radial-gradient(circle, ${codexAura.auraPrimary}66 0%, ${codexAura.auraSecondary}33 52%, transparent 74%)`,
            }}
          />
        )}

        {/* Grounded Studio Turntable Ring */}
        {!isZoomedIn && (
          <>
            <div
              className="pointer-events-none absolute bottom-5 left-1/2 h-6 w-44 -translate-x-1/2 rounded-full blur-md transition-opacity duration-300"
              style={{ backgroundColor: lighting.shadowTint }}
            />
            <div className="pointer-events-none absolute bottom-4.5 left-1/2 h-8 w-52 -translate-x-1/2 rounded-full border border-white/55 opacity-60" />
          </>
        )}

        {/* Deterministic Highrise Paper-Doll Avatar with Continuous Detail Zoom & Pan */}
        <div
          className={`relative z-10 flex h-full w-full items-center justify-center ${
            compact ? 'px-1.5 pt-1 pb-6' : 'px-1.5 pt-2 pb-7'
          } ${
            isDragging ? '' : 'transition-transform duration-200 ease-out'
          }`}
          style={{
            perspective: '1100px',
            transform: `translate3d(${panOffset.x}px, ${panOffset.y}px, 0) scale(${
              posing && !isZoomedIn ? 1.04 : zoomLevel
            })`,
            transformOrigin: 'center center',
          }}
        >
          <div
            className="flex h-full w-full items-center justify-center"
            style={{
              filter: `${lighting.filter} drop-shadow(0 12px 18px rgba(31,29,36,0.14))`,
              transform: isZoomedIn ? undefined : `rotateY(${dragTiltDeg}deg)`,
            }}
          >
            <HighrisePaperDoll
              svgRef={svgElementRef}
              look={look}
              equipped={equipped}
              inventory={inventory}
              equippedWigId={equippedWigId}
              angle={activeAngle}
              layerOrder={layerOrder}
              activeCodexAuraId={activeCodexAuraId}
              catalogVersion={catalogVersion}
            />
          </div>
        </div>

        {/* Left / Right Edge Turn Steppers */}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            stepAngle(-1);
          }}
          aria-label="Turn avatar left"
          title="Previous angle"
          className="absolute left-1 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)]/85 text-[var(--text-ink)] opacity-75 shadow-sm transition-all hover:scale-105 hover:bg-[var(--bg-card)] hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            stepAngle(1);
          }}
          aria-label="Turn avatar right"
          title="Next angle"
          className="absolute right-11 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)]/85 text-[var(--text-ink)] opacity-75 shadow-sm transition-all hover:scale-105 hover:bg-[var(--bg-card)] hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        {/* Top-Left Compact Detail Zoom Bar (- / 1.0x / + / Reset) */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute left-2 top-9 z-20 flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)]/90 px-1.5 py-0.5 shadow-xs backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              adjustZoom(-0.75);
            }}
            disabled={zoomLevel <= ZOOM_MIN}
            title="Zoom out"
            aria-label="Zoom out"
            className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--text-ink)] hover:bg-[var(--bg-soft)] disabled:opacity-35"
          >
            <ZoomOut className="h-3 w-3" />
          </button>

          <span className="min-w-[28px] text-center font-mono-num text-[10px] font-black text-[var(--text-ink)]">
            {zoomLevel.toFixed(1)}×
          </span>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              adjustZoom(0.75);
            }}
            disabled={zoomLevel >= ZOOM_MAX}
            title="Zoom in (up to 6.5×)"
            aria-label="Zoom in"
            className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--text-ink)] hover:bg-[var(--bg-soft)] disabled:opacity-35"
          >
            <ZoomIn className="h-3 w-3" />
          </button>

          {isZoomedIn && (
            <button
              type="button"
              onClick={resetZoom}
              title="Reset zoom"
              aria-label="Reset zoom"
              className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)] hover:opacity-85"
            >
              <RotateCcw className="h-2.5 w-2.5" />
            </button>
          )}
        </div>

        {/* Ultra-Compact Visual Angle Dots */}
        <div className="pointer-events-none absolute bottom-1 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)]/88 px-2.5 py-0.5 text-[9px] font-bold text-[var(--text-ink)] shadow-2xs whitespace-nowrap backdrop-blur-xs">
          <span>{ANGLE_LABELS[activeAngle]}</span>
          <span className="flex items-center gap-1">
            {ANGLE_SEQUENCE.map((ang) => (
              <span
                key={ang}
                className={`h-1.5 w-1.5 rounded-full transition-colors ${
                  activeAngle === ang ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
                }`}
              />
            ))}
          </span>
        </div>
      </div>
    );
  }
);

Avatar3DStage.displayName = 'Avatar3DStage';
