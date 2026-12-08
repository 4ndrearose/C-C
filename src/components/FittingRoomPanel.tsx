import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Gift,
  Image as ImageIcon,
  Lock,
  Maximize2,
  Minimize2,
  Redo2,
  RotateCcw,
  RotateCw,
  Scissors,
  Shuffle,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Undo2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  computeAvatarOutfitStats,
  computeOutfitSynergy,
  getAllEquippedIdSet,
} from '../game/itemEngine';
import {
  getWigById,
  WIG_CATALOG,
} from '../game/incentivesEngine';
import {
  AVATAR_POSE_CATALOG,
  EvaluatedStylingBrief,
  isPoseUnlocked,
  MissionRewardPackSpec,
} from '../game/missionsEngine';
import {
  getStudioBackdrop,
  LIGHTING_RIG_OPTIONS,
  STAGE_EFFECT_OPTIONS,
  STUDIO_BACKDROPS,
} from '../game/studioBackdrops';
import {
  isSalonUnlockOwned,
  SALON_BLUSH_STYLES,
  SALON_BROWS,
  SALON_EYE_COLORS,
  SALON_EYE_MAKEUP,
  SALON_FACE_ART,
  SALON_GLAM_PRESETS,
  SALON_HAIR_DYES,
  SALON_LASHES,
  SALON_LIP_OVERLAYS,
  SALON_LIP_SHADES,
  SALON_LIP_SHAPES,
  SALON_NAILS,
  SALON_SKIN_TONES,
} from '../game/salonCatalog';
import {
  AvatarExpression,
  AvatarLook,
  EquippedSlots,
  ItemCategory,
  OutfitPreset,
  OwnedItem,
  RoomThemeId,
  StudioLightingRig,
  StudioStageEffect,
} from '../game/types';
import { soundEngine } from '../game/soundEngine';
import {
  Avatar3DStage,
  Avatar3DStageHandle,
  AvatarCameraFocus,
  AvatarCameraPreset,
} from './Avatar3DStage';
import { ConfettiBurst } from './ConfettiBurst';
import { SavedLooksModal } from './SavedLooksModal';

interface FittingRoomPanelProps {
  inventory: OwnedItem[];
  equipped: EquippedSlots;
  layerOrder?: ItemCategory[];
  activeCodexAuraId?: string | null;
  avatarName?: string;
  avatarLook: AvatarLook;
  equippedWigId: string;
  ownedWigCount: number;
  ownedSalonItemIds?: string[];
  salonStyleBonus?: number;
  roomTheme: RoomThemeId;
  activeLightingRig: StudioLightingRig;
  activeStageEffect: StudioStageEffect;
  autoSpinEnabled: boolean;
  outfitPresets: (OutfitPreset | null)[];
  decorUnlocked: string[];
  studioLevel?: number;
  activeStylingBrief?: EvaluatedStylingBrief;
  catalogVersion?: number;
  compactCloset?: boolean;
  expandedOverlay?: boolean;
  salonAutoZoom?: boolean;
  salonCameraFocus?: AvatarCameraFocus;
  stageRef?: React.RefObject<Avatar3DStageHandle | null>;
  onChangeLook: (next: AvatarLook) => void;
  onChangeTheme: (theme: RoomThemeId) => void;
  onChangeLightingRig: (rig: StudioLightingRig) => void;
  onChangeStageEffect: (effect: StudioStageEffect) => void;
  onToggleAutoSpin: () => void;
  onSavePreset: (slotIdx: number, name: string) => void;
  onLoadPreset: (slotIdx: number) => void;
  onRenamePreset?: (slotIdx: number, name: string) => void;
  onDeletePreset?: (slotIdx: number) => void;
  onClaimStylingBrief?: (reward: MissionRewardPackSpec) => void;
  onSkipStylingBrief?: () => void;
  onSelectSlotShortcut: (slot: ItemCategory) => void;
  onOpenWigSalon: () => void;
  onClearAllClothes?: () => void;
  onRestoreEquipped?: (nextEquipped: EquippedSlots) => void;
}

const EXPRESSIONS: { id: AvatarExpression; label: string }[] = [
  { id: 'smirk', label: 'Soft' },
  { id: 'grin', label: 'Smile' },
  { id: 'wink', label: 'Wink' },
  { id: 'cool', label: 'Chic' },
];

const MAX_EQUIP_HISTORY = 25;

function cloneEquippedSlots(eq: EquippedSlots): EquippedSlots {
  const copy: EquippedSlots = {};
  (Object.keys(eq) as ItemCategory[]).forEach((slot) => {
    const val = eq[slot];
    if (Array.isArray(val)) {
      if (val.length > 0) copy[slot] = [...val];
    } else if (typeof val === 'string' && val) {
      copy[slot] = val;
    }
  });
  return copy;
}

function serializeEquippedSlots(eq: EquippedSlots): string {
  const keys = (Object.keys(eq) as ItemCategory[]).sort();
  return keys
    .map((k) => {
      const val = eq[k];
      if (!val) return '';
      return Array.isArray(val) ? `${k}:${val.join(',')}` : `${k}:${val}`;
    })
    .filter(Boolean)
    .join('|');
}

export const FittingRoomPanel: React.FC<FittingRoomPanelProps> = ({
  inventory,
  equipped,
  layerOrder,
  activeCodexAuraId,
  avatarName,
  avatarLook,
  equippedWigId,
  ownedWigCount,
  ownedSalonItemIds = [],
  salonStyleBonus,
  roomTheme,
  activeLightingRig,
  activeStageEffect,
  autoSpinEnabled,
  outfitPresets,
  decorUnlocked,
  studioLevel = 1,
  activeStylingBrief,
  catalogVersion = 0,
  compactCloset = false,
  expandedOverlay = false,
  salonAutoZoom = false,
  salonCameraFocus,
  stageRef: externalStageRef,
  onChangeLook,
  onChangeTheme,
  onChangeLightingRig,
  onChangeStageEffect,
  onToggleAutoSpin,
  onSavePreset,
  onLoadPreset,
  onRenamePreset,
  onDeletePreset,
  onClaimStylingBrief,
  onSkipStylingBrief,
  onSelectSlotShortcut,
  onOpenWigSalon,
  onClearAllClothes,
  onRestoreEquipped,
}) => {
  const internalStageRef = useRef<Avatar3DStageHandle | null>(null);
  const stageRef = externalStageRef ?? internalStageRef;
  const hasEquippedClothes = useMemo(
    () => getAllEquippedIdSet(equipped).size > 0 || Boolean(activeCodexAuraId),
    [equipped, activeCodexAuraId]
  );

  // Equipment Undo / Redo History Stack
  const [undoStack, setUndoStack] = useState<EquippedSlots[]>([]);
  const [redoStack, setRedoStack] = useState<EquippedSlots[]>([]);
  const lastEquippedRef = useRef<{ snapshot: EquippedSlots; sig: string }>({
    snapshot: cloneEquippedSlots(equipped),
    sig: serializeEquippedSlots(equipped),
  });
  const isApplyingHistoryRef = useRef(false);

  useEffect(() => {
    const nextSig = serializeEquippedSlots(equipped);
    if (nextSig === lastEquippedRef.current.sig) return;

    const prevSnapshot = lastEquippedRef.current.snapshot;
    const nextSnapshot = cloneEquippedSlots(equipped);
    lastEquippedRef.current = { snapshot: nextSnapshot, sig: nextSig };

    if (isApplyingHistoryRef.current) {
      isApplyingHistoryRef.current = false;
      return;
    }

    setUndoStack((prev) => [...prev.slice(-(MAX_EQUIP_HISTORY - 1)), prevSnapshot]);
    setRedoStack([]);
  }, [equipped]);

  const sanitizeAgainstInventory = useCallback(
    (snapshot: EquippedSlots): EquippedSlots => {
      const ownedSet = new Set(inventory.map((i) => i.instanceId));
      const clean: EquippedSlots = {};
      (Object.keys(snapshot) as ItemCategory[]).forEach((slot) => {
        const val = snapshot[slot];
        if (Array.isArray(val)) {
          const kept = val.filter((id) => ownedSet.has(id));
          if (kept.length === 1) clean[slot] = kept[0];
          else if (kept.length > 1) clean[slot] = kept;
        } else if (typeof val === 'string' && ownedSet.has(val)) {
          clean[slot] = val;
        }
      });
      return clean;
    },
    [inventory]
  );

  const handleUndoEquipped = useCallback(() => {
    if (!onRestoreEquipped || undoStack.length === 0) return;
    const rawTarget = undoStack[undoStack.length - 1];
    const target = sanitizeAgainstInventory(rawTarget);
    const currentSnapshot = cloneEquippedSlots(equipped);
    const targetSig = serializeEquippedSlots(target);
    soundEngine.playClick();
    setUndoStack((prev) => prev.slice(0, -1));
    if (targetSig !== lastEquippedRef.current.sig) {
      isApplyingHistoryRef.current = true;
      setRedoStack((prev) => [...prev.slice(-(MAX_EQUIP_HISTORY - 1)), currentSnapshot]);
      onRestoreEquipped(target);
    }
  }, [onRestoreEquipped, undoStack, equipped, sanitizeAgainstInventory]);

  const handleRedoEquipped = useCallback(() => {
    if (!onRestoreEquipped || redoStack.length === 0) return;
    const rawTarget = redoStack[redoStack.length - 1];
    const target = sanitizeAgainstInventory(rawTarget);
    const currentSnapshot = cloneEquippedSlots(equipped);
    const targetSig = serializeEquippedSlots(target);
    soundEngine.playClick();
    setRedoStack((prev) => prev.slice(0, -1));
    if (targetSig !== lastEquippedRef.current.sig) {
      isApplyingHistoryRef.current = true;
      setUndoStack((prev) => [...prev.slice(-(MAX_EQUIP_HISTORY - 1)), currentSnapshot]);
      onRestoreEquipped(target);
    }
  }, [onRestoreEquipped, redoStack, equipped, sanitizeAgainstInventory]);

  useEffect(() => {
    if (!onRestoreEquipped) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        if (undoStack.length > 0) {
          e.preventDefault();
          handleUndoEquipped();
        }
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        if (redoStack.length > 0) {
          e.preventDefault();
          handleRedoEquipped();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onRestoreEquipped, undoStack.length, redoStack.length, handleUndoEquipped, handleRedoEquipped]);

  const [activeDrawer, setActiveDrawer] = useState<'none' | 'stage' | 'beauty' | 'presets'>('none');
  const [stageTab, setStageTab] = useState<'pastel' | 'dark' | 'scenic' | 'fx'>('pastel');
  const [beautyTab, setBeautyTab] = useState<'face' | 'eyes' | 'lips' | 'hair' | 'glam'>('face');
  const resolvedSalonFocus: AvatarCameraFocus =
    salonCameraFocus ?? (salonAutoZoom ? 'face' : 'full');
  const [cameraFocus, setCameraFocus] = useState<AvatarCameraFocus>(resolvedSalonFocus);
  const zoomPortrait = cameraFocus !== 'full';
  const toggleStageZoom = () => {
    setCameraFocus((prev) =>
      prev === 'full'
        ? resolvedSalonFocus === 'hands'
          ? 'hands'
          : 'face'
        : 'full'
    );
  };
  const [activeAngle, setActiveAngle] = useState<AvatarCameraPreset>('threeQuarter');
  const [heterochromiaOn, setHeterochromiaOn] = useState(
    Boolean(avatarLook.rightEyeColor && avatarLook.rightEyeColor !== avatarLook.eyeColor)
  );
  const [posing, setPosing] = useState(false);
  const [runwayToast, setRunwayToast] = useState<string | null>(null);
  const [activeOrderTipId, setActiveOrderTipId] = useState<string | null>(null);
  const [pinnedOrderTipId, setPinnedOrderTipId] = useState<string | null>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [sideDrawerOpen, setSideDrawerOpen] = useState(false);
  const [showOrderDetails, setShowOrderDetails] = useState(false);
  const [showStyleBreakdown, setShowStyleBreakdown] = useState(false);

  // Smoothly auto-zoom to Face or Hands when navigating Salon stations, zoom back out when leaving
  useEffect(() => {
    setCameraFocus(resolvedSalonFocus);
  }, [resolvedSalonFocus]);

  useEffect(() => {
    if (!isFullScreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullScreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullScreen]);

  const activeWig = useMemo(() => getWigById(equippedWigId), [equippedWigId]);
  const activeBackdrop = useMemo(() => getStudioBackdrop(roomTheme), [roomTheme]);

  const outfitStats = useMemo(
    () => computeAvatarOutfitStats(equipped, inventory),
    [equipped, inventory]
  );

  const synergy = useMemo(
    () => computeOutfitSynergy(equipped, inventory),
    [equipped, inventory]
  );

  const effectiveSalonStyleBonus = salonStyleBonus ?? activeWig.styleBonus;

  const effectiveStylePower = Math.round(
    (outfitStats.stylePower + effectiveSalonStyleBonus) * synergy.multiplier
  );

  const handleClaimBrief = () => {
    if (!activeStylingBrief?.isComplete || !onClaimStylingBrief) return;
    soundEngine.playReveal('epic');
    setPosing(true);
    onClaimStylingBrief(activeStylingBrief.brief.reward);
    setRunwayToast(`Brief Complete! Unboxing ${activeStylingBrief.brief.reward.packTitle}`);
    window.setTimeout(() => setPosing(false), 1600);
    window.setTimeout(() => setRunwayToast(null), 3200);
  };

  const hasDecor = (id: string) => decorUnlocked.includes(id);
  const isDarkScene = Boolean(activeBackdrop.isDark);

  const pastelBackdrops = useMemo(
    () => STUDIO_BACKDROPS.filter((b) => b.group === 'pastel'),
    []
  );
  const darkBackdrops = useMemo(
    () => STUDIO_BACKDROPS.filter((b) => b.group === 'dark'),
    []
  );
  const scenicBackdrops = useMemo(
    () => STUDIO_BACKDROPS.filter((b) => b.group === 'scenic'),
    []
  );

  const handleSurpriseBeauty = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const ownedEyes = SALON_EYE_COLORS.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedMakeup = SALON_EYE_MAKEUP.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedBrows = SALON_BROWS.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedLashes = SALON_LASHES.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedLipShapes = SALON_LIP_SHAPES.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedLips = SALON_LIP_SHADES.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedGloss = SALON_LIP_OVERLAYS.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedBlush = SALON_BLUSH_STYLES.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedArt = SALON_FACE_ART.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedDyes = SALON_HAIR_DYES.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    soundEngine.playPop();
    onChangeLook({
      ...avatarLook,
      eyeColor: pick(ownedEyes).value,
      rightEyeColor: undefined,
      makeupStyle: pick(ownedMakeup).value,
      browStyle: pick(ownedBrows).value,
      lashStyle: pick(ownedLashes).value,
      lipShape: pick(ownedLipShapes).value,
      lipBase: pick(ownedLips).value,
      lipOverlay: pick(ownedGloss).value,
      blushStyle: pick(ownedBlush).value,
      faceAccent: pick(ownedArt).value,
      hairColor: pick(ownedDyes).value,
      expression: pick(EXPRESSIONS).id,
    });
    setHeterochromiaOn(false);
  };

  return (
    <aside
      className={
        isFullScreen
          ? 'fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-[var(--bg-canvas)]'
          : `relative flex flex-col overflow-hidden rounded-2xl border bg-[var(--bg-card)] md:h-full transition-shadow ${
              salonAutoZoom
                ? 'border-sky-300/70 ring-1 ring-sky-200/50 shadow-[inset_0_0_24px_rgba(224,242,254,0.28)]'
                : 'border-[var(--border-hairline)]'
            }`
      }
    >
      <ConfettiBurst active={posing} rarity="epic" />

      {/* Explicit Back Navigation Bar in Full-Screen Avatar View */}
      {isFullScreen && (
        <div className="z-40 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-card)]/92 px-3 py-2 backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setIsFullScreen(false);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--bg-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--text-ink)] hover:bg-[var(--bg-soft)] whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4 text-[var(--accent-ink)]" />
            <span>Back</span>
          </button>
          <span className="font-display text-xs font-black tracking-tight text-[var(--text-ink)]">
            Full-Screen Studio · {activeBackdrop.label}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              toggleStageZoom();
            }}
            className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold whitespace-nowrap ${
              zoomPortrait
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                : 'bg-[var(--bg-soft)] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]'
            }`}
          >
            {zoomPortrait ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
            <span>
              {zoomPortrait
                ? 'Full Body'
                : resolvedSalonFocus === 'hands'
                  ? 'Hands Zoom'
                  : 'Face Zoom'}
            </span>
          </button>
        </div>
      )}

      {/* 360° INTERACTIVE FITTING ROOM & STUDIO STAGE (Full-width centered stage — NO side rails!) */}
      <div
        data-no-hold-info="true"
        className={`relative flex flex-col justify-between overflow-hidden px-2.5 py-1.5 transition-all ${
          isFullScreen
            ? 'flex-1 min-h-0'
            : expandedOverlay
              ? 'h-[60dvh] min-h-[340px] max-h-[540px]'
              : compactCloset
                ? 'h-[43dvh] min-h-[275px] max-h-[395px] md:h-auto md:flex-1 md:min-h-[360px] md:max-h-none'
                : 'h-[46dvh] min-h-[310px] max-h-[445px] md:h-auto md:flex-1 md:min-h-[360px] md:max-h-none'
        }`}
        style={
          activeBackdrop.cssBackground
            ? { background: activeBackdrop.cssBackground }
            : undefined
        }
      >
        {/* Illustrated Scenic Backdrop Image (when scenic backdrop selected) */}
        {activeBackdrop.imageSrc && (
          <img
            src={activeBackdrop.imageSrc}
            alt={activeBackdrop.label}
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none transition-opacity duration-300"
            style={{ filter: activeBackdrop.imageFilter ?? 'none' }}
          />
        )}

        {/* Soft Studio Light Vignette & Cyclorama Floor Sweep */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: isDarkScene
              ? 'radial-gradient(ellipse at 50% 48%, rgba(20,24,42,0.05) 28%, rgba(16,12,26,0.48) 100%)'
              : activeBackdrop.group === 'pastel'
                ? 'radial-gradient(ellipse 70% 24% at 50% 80%, rgba(255,255,255,0.55) 0%, transparent 72%)'
                : 'linear-gradient(180deg, rgba(255,252,250,0.14) 0%, rgba(255,252,250,0) 32%, rgba(36,24,32,0.22) 100%)',
          }}
          aria-hidden="true"
        />

        {/* Unlocked Ambient Stage Particle FX Overlay */}
        {activeStageEffect !== 'none' && (
          <div className="pointer-events-none absolute inset-0 z-[2] overflow-hidden" aria-hidden="true">
            {activeStageEffect === 'mist' ? (
              <div
                className="absolute inset-x-0 bottom-0 h-44 opacity-55"
                style={{
                  background:
                    'radial-gradient(ellipse 80% 70% at 50% 100%, rgba(255,255,255,0.8) 0%, rgba(236,214,248,0.25) 55%, transparent 100%)',
                }}
              />
            ) : (
              Array.from({ length: 14 }).map((_, idx) => {
                const left = `${(idx * 17 + 7) % 92}%`;
                const top = `${(idx * 23 + 9) % 82}%`;
                const color =
                  activeStageEffect === 'petals'
                    ? '#F9A8D4'
                    : activeStageEffect === 'goldDust'
                      ? '#FBBF24'
                      : '#C4B5FD';
                const size = activeStageEffect === 'petals' ? 9 : 6;
                return (
                  <span
                    key={idx}
                    className="absolute rounded-full animate-float-slow opacity-75"
                    style={{
                      left,
                      top,
                      width: size,
                      height: activeStageEffect === 'petals' ? size * 0.65 : size,
                      backgroundColor: color,
                      boxShadow: `0 0 10px ${color}`,
                      animationDelay: `${(idx % 5) * 0.4}s`,
                    }}
                  />
                );
              })
            )}
          </div>
        )}

        {/* Unlocked Physical Boutique Decor Props */}
        {hasDecor('studio_spotlight') && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-80 opacity-35"
            style={{
              background:
                'conic-gradient(from 180deg at 50% 0%, transparent 152deg, #FEF08A 172deg, #FFFBEB 180deg, #FEF08A 188deg, transparent 208deg)',
            }}
            aria-hidden="true"
          />
        )}

        {hasDecor('neon_open_sign') && (
          <div
            className="pointer-events-none absolute left-4 top-14 z-[2] -rotate-6 rounded-lg border-2 border-[#FB7185] bg-[#1F1D24]/85 px-2.5 py-0.5 shadow-[0_0_16px_#FB7185]"
            aria-hidden="true"
          >
            <span className="font-display text-xs font-black tracking-widest text-[#FDA4AF]">
              OPEN
            </span>
          </div>
        )}

        {/* QUIET AVATAR NAMEPLATE (Top-left when player has named their avatar) */}
        {avatarName && avatarName.trim().length > 0 && (
          <div className="pointer-events-none absolute left-2 top-2 z-20">
            <span className="font-display inline-block whitespace-nowrap rounded-lg border border-white/25 bg-[var(--bg-card)]/86 px-2.5 py-0.5 text-[11px] font-black text-[var(--text-ink)] shadow-xs backdrop-blur-sm">
              {avatarName}
            </span>
          </div>
        )}

        {/* SUBTLE BOTTOM-LEFT SYNERGY BADGE ONLY (keeps full top viewport open for hair/hats/auras!) */}
        {synergy.active && (
          <div className="pointer-events-none absolute left-2 bottom-2 z-20">
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[var(--bg-card)]/92 px-2 py-0.5 text-[10px] font-bold text-[var(--accent-ink)] shadow-xs backdrop-blur-sm">
              <Sparkles className="h-3 w-3 shrink-0 text-[var(--accent-ink)]" />
              <span>{synergy.collectionName}</span>
            </span>
          </div>
        )}

        {/* CLEARLY LABELED RIGHT-EDGE STAGE RAIL (Controls · Pose · Turn · Zoom) */}
        <div
          className="absolute right-2 top-2 z-30 flex flex-col items-end gap-1 pointer-events-none"
          aria-label="Fitting room quick controls"
        >
          <div className="pointer-events-auto flex flex-col items-center gap-1 rounded-xl border border-white/60 bg-[var(--bg-card)]/92 p-1 shadow-sm backdrop-blur-md">
            {/* Stage / Looks / Photo / Undo Drawer Toggle */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSideDrawerOpen((v) => !v);
              }}
              className={`flex min-w-[42px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 transition-colors ${
                sideDrawerOpen
                  ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)]'
                  : 'text-[var(--text-muted)] hover:bg-black/5 hover:text-[var(--text-ink)]'
              }`}
              title="Stage, Poses, Looks & Controls"
              aria-label="Stage, Poses, Looks & Controls"
              aria-expanded={sideDrawerOpen}
              data-info-title="Stage & Controls"
              data-info-body="Open studio backdrops, avatar poses, lighting rigs, saved looks, camera angles, and photo mode."
            >
              {sideDrawerOpen ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <SlidersHorizontal className="h-3.5 w-3.5" />
              )}
              <span className="text-[8px] font-extrabold leading-none tracking-tight">Stage</span>
            </button>

            {/* Quick-Cycle Avatar Pose */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                const unlocked = AVATAR_POSE_CATALOG.filter((p) => isPoseUnlocked(p.id, studioLevel));
                const currId = avatarLook.pose ?? 'classic';
                const idx = unlocked.findIndex((p) => p.id === currId);
                const nextPose = unlocked[(idx + 1) % unlocked.length] ?? unlocked[0];
                onChangeLook({ ...avatarLook, pose: nextPose.id });
              }}
              className={`flex min-w-[42px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 transition-colors ${
                (avatarLook.pose ?? 'classic') !== 'classic'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                  : 'text-[var(--text-muted)] hover:bg-black/5 hover:text-[var(--text-ink)]'
              }`}
              title="Cycle Avatar Pose"
              aria-label="Cycle Avatar Pose"
              data-info-title="Avatar Pose"
              data-info-badge={`Current: ${AVATAR_POSE_CATALOG.find((p) => p.id === (avatarLook.pose ?? 'classic'))?.label ?? 'Classic Stand'}`}
              data-info-body="Tap to cycle unlocked poses, or open Stage to pick any pose. Level up your Studio to unlock Runway, Sassy, and Float poses!"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="text-[8px] font-extrabold leading-none tracking-tight">
                {AVATAR_POSE_CATALOG.find((p) => p.id === (avatarLook.pose ?? 'classic'))?.shortLabel ?? 'Pose'}
              </span>
            </button>

            {/* Turn Angle */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                const order: AvatarCameraPreset[] = ['threeQuarter', 'front', 'side', 'back'];
                const next = order[(order.indexOf(activeAngle) + 1) % order.length];
                setActiveAngle(next);
                stageRef.current?.setCameraPreset(next);
              }}
              className="flex min-w-[42px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[var(--text-muted)] hover:bg-black/5 hover:text-[var(--text-ink)]"
              title="Rotate avatar"
              aria-label="Rotate avatar"
              data-info-title="Rotate Avatar"
              data-info-body="Turn your avatar between 3/4, Front, Side, and Back views to inspect every angle of your outfit and hair."
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span className="text-[8px] font-extrabold leading-none tracking-tight">Turn</span>
            </button>

            {/* Smart Beauty / Hands Zoom */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                toggleStageZoom();
              }}
              className={`play-icon-btn flex min-w-[42px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 ${
                zoomPortrait
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                  : 'text-[var(--text-muted)] hover:bg-black/5 hover:text-[var(--text-ink)]'
              }`}
              title={
                zoomPortrait
                  ? 'Full body'
                  : resolvedSalonFocus === 'hands'
                    ? 'Hands & nails zoom'
                    : 'Face zoom'
              }
              aria-label="Toggle close-up zoom"
              data-info-title={
                zoomPortrait
                  ? 'Zoom Out (Full Body)'
                  : resolvedSalonFocus === 'hands'
                    ? 'Hands & Nails Zoom'
                    : 'Face & Beauty Zoom'
              }
              data-info-body="Switch between a full-body runway view and a close-up view to inspect hands, nails, eyes, lips, and hair."
            >
              {zoomPortrait ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
              <span className="text-[8px] font-extrabold leading-none tracking-tight">
                {zoomPortrait ? 'Full' : resolvedSalonFocus === 'hands' ? 'Hands' : 'Zoom'}
              </span>
            </button>
          </div>
        </div>

        {/* SLIDE-OUT HIDEAWAY SIDE DRAWER (All stage, angle, beauty, look, & action buttons tucked cleanly along the side) */}
        <div
          className={`absolute right-12 top-1.5 bottom-1.5 z-30 w-[214px] max-w-[calc(100%-60px)] overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)]/92 p-2.5 shadow-xl backdrop-blur-md transition-all duration-200 ${
            sideDrawerOpen
              ? 'translate-x-0 opacity-100 pointer-events-auto'
              : 'translate-x-4 opacity-0 pointer-events-none'
          }`}
          aria-hidden={!sideDrawerOpen}
        >
          <div className="mb-2 flex items-center justify-between gap-1 border-b border-[var(--border-hairline)] pb-1.5">
            <span className="font-display text-[11px] font-black uppercase tracking-wide text-[var(--text-ink)]">
              Stage &amp; Controls
            </span>
            <button
              type="button"
              onClick={() => setSideDrawerOpen(false)}
              aria-label="Close options drawer"
              className="rounded-md bg-[var(--bg-soft)] p-1 text-[var(--text-muted)] hover:text-[var(--text-ink)]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>

          <div className="space-y-2.5 text-[10px]">
            {/* Studio Panels */}
            <div>
              <p className="mb-1 text-[9px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                Studios &amp; Looks
              </p>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSideDrawerOpen(false);
                    setActiveDrawer((prev) => (prev === 'stage' ? 'none' : 'stage'));
                  }}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 font-bold transition-colors ${
                    activeDrawer === 'stage'
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--text-ink)] hover:border-[var(--accent)]'
                  }`}
                >
                  <ImageIcon className="h-3 w-3 shrink-0" />
                  <span className="whitespace-nowrap">Backdrop</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSideDrawerOpen(false);
                    setActiveDrawer((prev) => (prev === 'beauty' ? 'none' : 'beauty'));
                  }}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 font-bold transition-colors ${
                    activeDrawer === 'beauty'
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                      : 'border-[var(--border-hairline)] bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)] hover:bg-[var(--ink-btn-hover)]'
                  }`}
                >
                  <Wand2 className="h-3 w-3 shrink-0 text-[#F9A8D4]" />
                  <span>Beauty</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSideDrawerOpen(false);
                    setActiveDrawer((prev) => (prev === 'presets' ? 'none' : 'presets'));
                  }}
                  className={`col-span-2 flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 font-bold transition-colors ${
                    activeDrawer === 'presets'
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--text-ink)] hover:border-[var(--accent)]'
                  }`}
                >
                  <Bookmark className="h-3 w-3 shrink-0 text-[var(--accent-ink)]" />
                  <span>Saved Looks</span>
                </button>
              </div>
            </div>

            {/* Avatar Poses (Level-Synced Progression) */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <p className="text-[9px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  Avatar Poses
                </p>
                <span className="font-mono-num text-[9px] font-bold text-[var(--accent-ink)]">
                  Lv.{studioLevel}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {AVATAR_POSE_CATALOG.map((pose) => {
                  const unlocked = isPoseUnlocked(pose.id, studioLevel);
                  const active = (avatarLook.pose ?? 'classic') === pose.id;
                  return (
                    <button
                      key={pose.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        if (!unlocked) return;
                        soundEngine.playPop();
                        onChangeLook({ ...avatarLook, pose: pose.id });
                      }}
                      data-info-title={pose.label}
                      data-info-badge={unlocked ? 'Unlocked Pose' : `Unlocks at Lv.${pose.unlockLevel}`}
                      data-info-body={pose.description}
                      className={`flex flex-col items-center justify-center rounded-md px-1 py-1 text-[9px] font-bold transition-colors ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                          : unlocked
                            ? 'bg-[var(--bg-panel)] text-[var(--text-ink)] hover:bg-[var(--bg-soft)]'
                            : 'bg-[var(--bg-soft)]/70 text-[var(--text-muted)] opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <span className="whitespace-nowrap">{pose.shortLabel}</span>
                      {!unlocked && (
                        <span className="mt-0.5 inline-flex items-center gap-0.5 text-[7px] font-extrabold text-[var(--text-muted)]">
                          <Lock className="h-2 w-2" />
                          Lv.{pose.unlockLevel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Camera Angles & Turntable Spin */}
            <div>
              <p className="mb-1 text-[9px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                Angles &amp; View
              </p>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: 'front', label: 'Front' },
                    { id: 'threeQuarter', label: '3/4' },
                    { id: 'side', label: 'Side' },
                    { id: 'back', label: 'Back' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveAngle(preset.id);
                      stageRef.current?.setCameraPreset(preset.id);
                    }}
                    className={`rounded-md py-1 font-bold transition-colors ${
                      activeAngle === preset.id
                        ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)]'
                        : 'bg-[var(--bg-panel)] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="mt-1 grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onToggleAutoSpin();
                  }}
                  className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 font-bold transition-colors ${
                    autoSpinEnabled
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                      : 'bg-[var(--bg-panel)] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]'
                  }`}
                >
                  <RotateCw className={`h-3 w-3 ${autoSpinEnabled ? 'animate-spin' : ''}`} />
                  <span>Spin 360°</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setIsFullScreen((v) => !v);
                    setSideDrawerOpen(false);
                  }}
                  className="flex items-center justify-center gap-1 rounded-lg bg-[var(--bg-panel)] px-2 py-1.5 font-bold text-[var(--text-ink)] hover:bg-[var(--bg-soft)]"
                >
                  {isFullScreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3 text-[var(--accent-ink)]" />}
                  <span>{isFullScreen ? 'Exit Full' : 'Full Screen'}</span>
                </button>
              </div>
            </div>

            {/* Outfit History & Reset */}
            <div>
              <p className="mb-1 text-[9px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                Outfit Actions
              </p>
              <div className="grid grid-cols-2 gap-1">
                {onRestoreEquipped && (
                  <>
                    <button
                      type="button"
                      disabled={undoStack.length === 0}
                      onClick={handleUndoEquipped}
                      className="flex items-center justify-center gap-1 rounded-lg bg-[var(--bg-panel)] px-2 py-1.5 font-bold text-[var(--text-muted)] hover:bg-[var(--bg-soft)] disabled:opacity-40"
                    >
                      <Undo2 className="h-3 w-3" />
                      <span>Undo</span>
                    </button>
                    <button
                      type="button"
                      disabled={redoStack.length === 0}
                      onClick={handleRedoEquipped}
                      className="flex items-center justify-center gap-1 rounded-lg bg-[var(--bg-panel)] px-2 py-1.5 font-bold text-[var(--text-muted)] hover:bg-[var(--bg-soft)] disabled:opacity-40"
                    >
                      <Redo2 className="h-3 w-3" />
                      <span>Redo</span>
                    </button>
                  </>
                )}

                {onClearAllClothes && (
                  <button
                    type="button"
                    disabled={!hasEquippedClothes}
                    onClick={onClearAllClothes}
                    className="col-span-2 flex items-center justify-center gap-1 rounded-lg bg-[var(--bg-panel)] px-2 py-1.5 font-bold text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-[var(--danger)] disabled:opacity-40"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Clear Clothes</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* DRAWER 1: PROGRESSIVE STAGE STUDIO (Pastels · Dark · Scenic · FX) */}
        {activeDrawer === 'stage' && (
          <div className="relative z-30 mt-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)]/92 p-3 shadow-lg backdrop-blur-md">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--bg-soft)] p-0.5">
                {(
                  [
                    { id: 'pastel', label: 'Pastels' },
                    { id: 'dark', label: 'Dark' },
                    { id: 'scenic', label: 'Scenic' },
                    { id: 'fx', label: 'FX' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setStageTab(t.id);
                    }}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                      stageTab === t.id
                        ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveDrawer('none');
                }}
                aria-label="Back to fitting room"
                className="play-btn-soft inline-flex items-center gap-1 rounded-lg bg-[var(--bg-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-ink)] whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[var(--accent-ink)]" />
                <span>Back</span>
              </button>
            </div>

            {stageTab === 'pastel' && (
              <div className="grid grid-cols-3 gap-2">
                {pastelBackdrops.map((bg) => {
                  const selected = roomTheme === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      title={bg.label}
                      aria-label={bg.label}
                      onClick={() => {
                        soundEngine.playPop();
                        onChangeTheme(bg.id);
                      }}
                      className={`play-chip relative overflow-hidden rounded-xl border-2 p-2 text-left cursor-pointer ${
                        selected
                          ? 'border-[var(--accent)] ring-2 ring-[#C85A82]/25'
                          : 'border-[var(--border-hairline)] hover:border-[var(--accent)]/60'
                      }`}
                      style={{ background: bg.cssBackground }}
                    >
                      <div className="flex h-10 items-end justify-end">
                        {selected && (
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-contrast)]">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {stageTab === 'dark' && (
              <div className="grid grid-cols-3 gap-2">
                {darkBackdrops.map((bg) => {
                  const selected = roomTheme === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      title={bg.label}
                      aria-label={bg.label}
                      onClick={() => {
                        soundEngine.playPop();
                        onChangeTheme(bg.id);
                      }}
                      className={`play-chip relative overflow-hidden rounded-xl border-2 p-2 text-left cursor-pointer ${
                        selected
                          ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/35'
                          : 'border-white/15 hover:border-[var(--accent)]/70'
                      }`}
                      style={{ background: bg.cssBackground }}
                    >
                      <div className="flex h-10 items-end justify-end">
                        {selected && (
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-contrast)]">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {stageTab === 'scenic' && (
              <div className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto pr-0.5">
                {scenicBackdrops.map((bg) => {
                  const selected = roomTheme === bg.id;
                  return (
                    <div
                      key={bg.id}
                      className={`group relative overflow-hidden rounded-xl border-2 transition-all ${
                        selected
                          ? 'border-[var(--accent)] ring-2 ring-[#C85A82]/25'
                          : 'border-[var(--border-hairline)] hover:border-[var(--accent)]/60'
                      }`}
                    >
                      <button
                        type="button"
                        title={bg.label}
                        aria-label={bg.label}
                        onClick={() => {
                          soundEngine.playPop();
                          onChangeTheme(bg.id);
                        }}
                        className="relative block h-20 w-full overflow-hidden text-left cursor-pointer"
                        style={bg.cssBackground ? { background: bg.cssBackground } : undefined}
                      >
                        {bg.imageSrc && (
                          <img
                            src={bg.imageSrc}
                            alt={bg.label}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            style={{ filter: bg.imageFilter }}
                          />
                        )}
                        {selected && (
                          <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] shadow-xs">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {stageTab === 'fx' && (
              <div className="space-y-3">
                {/* Studio Lighting Rigs */}
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[var(--text-muted)]">
                    <span className="flex items-center gap-1">
                      <Sun className="h-3.5 w-3.5 text-[var(--gold)]" />
                      Lighting
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {LIGHTING_RIG_OPTIONS.map((opt) => {
                      const active = activeLightingRig === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onChangeLightingRig(opt.id);
                          }}
                          className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)]'
                              : 'bg-[var(--bg-panel)] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]'
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/20"
                            style={{ backgroundColor: opt.swatch }}
                          />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ambient Stage Particles */}
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[var(--text-muted)]">
                    <span className="flex items-center gap-1">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--accent-ink)]" />
                      Ambient Stage Particles
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STAGE_EFFECT_OPTIONS.map((opt) => {
                      const active = activeStageEffect === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onChangeStageEffect(opt.id);
                          }}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                              : 'bg-[var(--bg-panel)] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SAVED LOOKS VISUAL LOOKBOOK MODAL */}
        {activeDrawer === 'presets' && (
          <SavedLooksModal
            outfitPresets={outfitPresets}
            inventory={inventory}
            equipped={equipped}
            avatarLook={avatarLook}
            equippedWigId={equippedWigId}
            layerOrder={layerOrder}
            activeCodexAuraId={activeCodexAuraId}
            catalogVersion={catalogVersion}
            hasEquippedClothes={hasEquippedClothes}
            onClose={() => setActiveDrawer('none')}
            onSavePreset={onSavePreset}
            onLoadPreset={onLoadPreset}
            onRenamePreset={onRenamePreset}
            onDeletePreset={onDeletePreset}
            onClearAllClothes={onClearAllClothes}
          />
        )}

        {/* DRAWER 3: TABBED BEAUTY QUICK STUDIO (CLOSE-UP ZOOM + SURPRISE ME + FULL SALON) */}
        {activeDrawer === 'beauty' && (
          <div className="relative z-30 mt-2 max-h-[415px] overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)]/92 p-3.5 shadow-lg backdrop-blur-md">
            {/* Header with Back + Quick Studio Actions */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveDrawer('none');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-soft)] px-2 py-1 text-[11px] font-bold text-[var(--text-ink)] hover:bg-[var(--bg-soft)] whitespace-nowrap"
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-[var(--accent-ink)]" />
                  <span>Back</span>
                </button>
                <div>
                  <span className="font-display block text-sm font-black leading-tight text-[var(--text-ink)]">
                    Beauty Studio
                  </span>
                  <span className="font-mono-num text-[10px] font-bold text-[var(--accent-ink)]">
                    +{effectiveSalonStyleBonus} Style Bonus
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    toggleStageZoom();
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                    zoomPortrait
                      ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)]'
                      : 'bg-[var(--bg-soft)] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]'
                  }`}
                  title="Toggle close-up preview"
                >
                  {zoomPortrait ? <ZoomOut className="h-3 w-3" /> : <ZoomIn className="h-3 w-3" />}
                  <span>{zoomPortrait ? 'Full' : 'Close-Up'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSurpriseBeauty}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] whitespace-nowrap"
                  title="Randomize owned beauty traits"
                >
                  <Shuffle className="h-3 w-3" />
                  <span>Mix</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveDrawer('none');
                    onOpenWigSalon();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-contrast)] hover:bg-[var(--accent-deep)] whitespace-nowrap"
                >
                  <Scissors className="h-3 w-3" />
                  <span>Salon</span>
                </button>
              </div>
            </div>

            {/* Clean Segmented Beauty Tabs */}
            <div className="mb-3 grid grid-cols-5 gap-1 rounded-xl bg-[var(--bg-soft)] p-1">
              {(
                [
                  { id: 'face', label: 'Face' },
                  { id: 'eyes', label: 'Eyes' },
                  { id: 'lips', label: 'Lips' },
                  { id: 'hair', label: 'Hair' },
                  { id: 'glam', label: 'Glam' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setBeautyTab(tab.id);
                  }}
                  className={`rounded-lg py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                    beautyTab === tab.id
                      ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)] shadow-2xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB 1: FACE (Skin Tone · Expression · Blush · Face Art) */}
            {beautyTab === 'face' && (
              <div className="space-y-3">
                <div>
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">Skin Tone</span>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    {SALON_SKIN_TONES.map((opt) => (
                      <button
                        key={opt.hex}
                        type="button"
                        title={opt.label}
                        onClick={() => {
                          soundEngine.playClick();
                          onChangeLook({ ...avatarLook, skinTone: opt.hex });
                        }}
                        className={`h-6 w-6 rounded-full border-2 transition-transform ${
                          avatarLook.skinTone.toLowerCase() === opt.hex.toLowerCase()
                            ? 'scale-110 border-[var(--accent)] ring-2 ring-[#C85A82]/30'
                            : 'border-white shadow-xs'
                        }`}
                        style={{ backgroundColor: opt.hex }}
                        aria-label={opt.label}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">Expression</span>
                  <div className="mt-1 grid grid-cols-4 gap-1.5">
                    {EXPRESSIONS.map((exp) => {
                      const active = (avatarLook.expression ?? 'smirk') === exp.id;
                      return (
                        <button
                          key={exp.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onChangeLook({ ...avatarLook, expression: exp.id });
                          }}
                          className={`rounded-lg py-1.5 text-[11px] font-bold ${
                            active ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)]' : 'bg-[var(--bg-panel)] text-[var(--text-muted)]'
                          }`}
                        >
                          {exp.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">Blush &amp; Glow</span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {SALON_BLUSH_STYLES.map((opt) => {
                      const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
                      const active = (avatarLook.blushStyle ?? 'rosyApple') === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            if (!owned) {
                              setActiveDrawer('none');
                              onOpenWigSalon();
                              return;
                            }
                            onChangeLook({ ...avatarLook, blushStyle: opt.value });
                          }}
                          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
                            active
                              ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                              : owned
                                ? 'bg-[var(--bg-panel)] text-[var(--text-muted)]'
                                : 'bg-[var(--bg-panel)] text-[var(--text-subtle)]'
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: opt.swatch }}
                          />
                          <span>{opt.label}</span>
                          {!owned && <Lock className="h-2.5 w-2.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">Face Art &amp; Accents</span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {SALON_FACE_ART.map((opt) => {
                      const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
                      const active = (avatarLook.faceAccent ?? 'none') === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            if (!owned) {
                              setActiveDrawer('none');
                              onOpenWigSalon();
                              return;
                            }
                            onChangeLook({ ...avatarLook, faceAccent: opt.value });
                          }}
                          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
                            active
                              ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)]'
                              : owned
                                ? 'bg-[var(--bg-panel)] text-[var(--text-muted)]'
                                : 'bg-[var(--bg-panel)] text-[var(--text-subtle)]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {!owned && <Lock className="h-2.5 w-2.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: EYES (Iris + Heterochromia · Eyeshadow · Brows · Lashes) */}
            {beautyTab === 'eyes' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[var(--text-ink)]">Eye Color Mixer</span>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        const next = !heterochromiaOn;
                        setHeterochromiaOn(next);
                        if (!next) {
                          onChangeLook({ ...avatarLook, rightEyeColor: undefined });
                        } else {
                          onChangeLook({
                            ...avatarLook,
                            rightEyeColor: avatarLook.rightEyeColor ?? '#38BDF8',
                          });
                        }
                      }}
                      className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold transition-colors ${
                        heterochromiaOn
                          ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                          : 'bg-[var(--bg-soft)] text-[var(--text-muted)]'
                      }`}
                    >
                      <span>{heterochromiaOn ? 'Heterochromia ON' : 'Mix L / R Eyes'}</span>
                    </button>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                      {heterochromiaOn ? 'Left Eye' : 'Both Eyes'}
                    </span>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {SALON_EYE_COLORS.map((opt) => {
                        const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            title={owned ? opt.label : `${opt.label} · Collect in Salon Mission Packs`}
                            onClick={() => {
                              soundEngine.playClick();
                              if (!owned) {
                                setActiveDrawer('none');
                                onOpenWigSalon();
                                return;
                              }
                              onChangeLook({
                                ...avatarLook,
                                eyeColor: opt.value,
                                rightEyeColor: heterochromiaOn ? avatarLook.rightEyeColor : undefined,
                              });
                            }}
                            className={`relative flex h-6 w-6 items-center justify-center rounded-full border-2 transition-transform ${
                              avatarLook.eyeColor.toLowerCase() === opt.value.toLowerCase()
                                ? 'scale-110 border-[var(--accent)]'
                                : 'border-white shadow-xs'
                            } ${!owned ? 'opacity-50' : ''}`}
                            style={{ backgroundColor: opt.value }}
                            aria-label={opt.label}
                          >
                            {!owned && <Lock className="h-2.5 w-2.5 text-white drop-shadow" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {heterochromiaOn && (
                      <div>
                        <span className="text-[10px] font-semibold text-[var(--text-muted)]">Right Eye</span>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {SALON_EYE_COLORS.filter((opt) =>
                            isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds)
                          ).map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                onChangeLook({ ...avatarLook, rightEyeColor: opt.value });
                              }}
                              className={`h-6 w-6 rounded-full border-2 transition-transform ${
                                (avatarLook.rightEyeColor ?? avatarLook.eyeColor).toLowerCase() ===
                                opt.value.toLowerCase()
                                  ? 'scale-110 border-[var(--accent)]'
                                  : 'border-white shadow-xs'
                              }`}
                              style={{ backgroundColor: opt.value }}
                              aria-label={`Right eye ${opt.label}`}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                </div>

                <div>
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">Eyeshadow &amp; Liner</span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {SALON_EYE_MAKEUP.map((opt) => {
                      const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
                      const active = (avatarLook.makeupStyle ?? 'softGlam') === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            if (!owned) {
                              setActiveDrawer('none');
                              onOpenWigSalon();
                              return;
                            }
                            onChangeLook({ ...avatarLook, makeupStyle: opt.value });
                          }}
                          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
                            active
                              ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                              : owned
                                ? 'bg-[var(--bg-panel)] text-[var(--text-muted)]'
                                : 'bg-[var(--bg-panel)] text-[var(--text-subtle)]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {!owned && <Lock className="h-2.5 w-2.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <span className="text-[11px] font-bold text-[var(--text-muted)]">Brows</span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {SALON_BROWS.map((opt) => {
                        const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
                        const active = (avatarLook.browStyle ?? 'feathered') === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              if (!owned) {
                                setActiveDrawer('none');
                                onOpenWigSalon();
                                return;
                              }
                              onChangeLook({ ...avatarLook, browStyle: opt.value });
                            }}
                            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
                              active
                                ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)]'
                                : owned
                                  ? 'bg-[var(--bg-panel)] text-[var(--text-muted)]'
                                  : 'bg-[var(--bg-panel)] text-[var(--text-subtle)]'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {!owned && <Lock className="h-2.5 w-2.5" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-[var(--text-muted)]">Lashes</span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {SALON_LASHES.map((opt) => {
                        const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
                        const active = (avatarLook.lashStyle ?? 'none') === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              if (!owned) {
                                setActiveDrawer('none');
                                onOpenWigSalon();
                                return;
                              }
                              onChangeLook({ ...avatarLook, lashStyle: opt.value });
                            }}
                            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
                              active
                                ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)]'
                                : owned
                                  ? 'bg-[var(--bg-panel)] text-[var(--text-muted)]'
                                  : 'bg-[var(--bg-panel)] text-[var(--text-subtle)]'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {!owned && <Lock className="h-2.5 w-2.5" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: LIPS (Shape · Base Shade · Gloss Topcoat) */}
            {beautyTab === 'lips' && (
              <div className="space-y-2.5">
                <div>
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">Lip Silhouette</span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {SALON_LIP_SHAPES.map((opt) => {
                      const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
                      const active = (avatarLook.lipShape ?? 'classicPlush') === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            if (!owned) {
                              setActiveDrawer('none');
                              onOpenWigSalon();
                              return;
                            }
                            onChangeLook({ ...avatarLook, lipShape: opt.value });
                          }}
                          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
                            active
                              ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)]'
                              : owned
                                ? 'bg-[var(--bg-panel)] text-[var(--text-muted)]'
                                : 'bg-[var(--bg-panel)] text-[var(--text-subtle)]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {!owned && <Lock className="h-2.5 w-2.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-soft)] p-2.5 space-y-2">
                  <div>
                    <span className="text-[10px] font-bold text-[var(--accent-ink)]">Lip Base Color</span>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {SALON_LIP_SHADES.map((opt) => {
                        const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
                        const active = (avatarLook.lipBase ?? 'bare') === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              if (!owned) {
                                setActiveDrawer('none');
                                onOpenWigSalon();
                                return;
                              }
                              onChangeLook({ ...avatarLook, lipBase: opt.value });
                            }}
                            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition-colors ${
                              active
                                ? 'bg-[var(--ink-btn-bg)] text-[var(--ink-btn-text)]'
                                : owned
                                  ? 'bg-[var(--bg-card)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
                                  : 'bg-[var(--bg-panel)] text-[var(--text-subtle)] border border-[var(--border-hairline)]'
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: opt.swatch }}
                            />
                            <span>{opt.label}</span>
                            {!owned && <Lock className="h-2.5 w-2.5" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-[var(--accent-ink)]">Gloss &amp; Shimmer Finish</span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {SALON_LIP_OVERLAYS.map((opt) => {
                        const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
                        const active = (avatarLook.lipOverlay ?? 'crystalClear') === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              if (!owned) {
                                setActiveDrawer('none');
                                onOpenWigSalon();
                                return;
                              }
                              onChangeLook({ ...avatarLook, lipOverlay: opt.value });
                            }}
                            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition-colors ${
                              active
                                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                                : owned
                                  ? 'bg-[var(--bg-card)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
                                  : 'bg-[var(--bg-panel)] text-[var(--text-subtle)] border border-[var(--border-hairline)]'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {!owned && <Lock className="h-2.5 w-2.5" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: HAIR DYES & QUICK SALON ACCESS */}
            {beautyTab === 'hair' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">
                    Boutique Hair Dyes ({ownedWigCount}/{WIG_CATALOG.length} Hairstyles Owned)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveDrawer('none');
                      onOpenWigSalon();
                    }}
                    className="text-[11px] font-bold text-[var(--accent-ink)] underline-offset-2 hover:underline"
                  >
                    Switch Wig →
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {SALON_HAIR_DYES.map((opt) => {
                    const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
                    const active = avatarLook.hairColor.toLowerCase() === opt.value.toLowerCase();
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        title={opt.label}
                        aria-label={opt.label}
                        onClick={() => {
                          soundEngine.playClick();
                          if (!owned) {
                            setActiveDrawer('none');
                            onOpenWigSalon();
                            return;
                          }
                          onChangeLook({ ...avatarLook, hairColor: opt.value });
                        }}
                        className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition-transform cursor-pointer ${
                          active
                            ? 'scale-110 border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                            : owned
                              ? 'border-white/75 hover:scale-105'
                              : 'border-black/20 opacity-65 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: opt.value }}
                      >
                        {!owned && <Lock className="h-3 w-3 text-white drop-shadow" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 5: GLAM PRESETS & NAILS */}
            {beautyTab === 'glam' && (
              <div className="space-y-3">
                <div>
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">
                    Glam Presets
                  </span>
                  <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {SALON_GLAM_PRESETS.map((preset) => {
                      const missing = preset.requiredUnlockIds.filter(
                        (id) => !isSalonUnlockOwned(id, ownedSalonItemIds)
                      );
                      const ready = missing.length === 0;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            if (!ready) {
                              setActiveDrawer('none');
                              onOpenWigSalon();
                              return;
                            }
                            onChangeLook({ ...avatarLook, ...preset.lookPatch });
                          }}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            ready
                              ? 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--accent)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--text-muted)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <span
                              className="block text-[11px] font-extrabold leading-tight"
                              style={{ color: ready ? '#1F1D24' : '#7A6F7D' }}
                            >
                              {preset.name}
                            </span>
                            {!ready && (
                              <span className="block text-[10px] text-[var(--text-muted)]">
                                {missing.length} in Salon
                              </span>
                            )}
                          </div>
                          {ready ? (
                            <Sparkles
                              className="h-3.5 w-3.5 shrink-0"
                              style={{ color: preset.accentColor }}
                            />
                          ) : (
                            <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--text-subtle)]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">Manicure Nails</span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {SALON_NAILS.map((opt) => {
                      const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
                      const active = (avatarLook.nailStyle ?? 'natural') === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            if (!owned) {
                              setActiveDrawer('none');
                              onOpenWigSalon();
                              return;
                            }
                            onChangeLook({ ...avatarLook, nailStyle: opt.value });
                          }}
                          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
                            active
                              ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                              : owned
                                ? 'bg-[var(--bg-panel)] text-[var(--text-muted)]'
                                : 'bg-[var(--bg-panel)] text-[var(--text-subtle)]'
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full border border-black/15"
                            style={{ backgroundColor: opt.swatch }}
                          />
                          <span>{opt.label}</span>
                          {!owned && <Lock className="h-2.5 w-2.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* CENTER STAGE: FULL-WIDTH DETERMINISTIC HIGHRISE PAPER-DOLL (NO SIDE RAILS!) */}
        <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center py-0.5">
          <div className="relative h-full w-full">
            <Avatar3DStage
              ref={stageRef}
              look={avatarLook}
              equipped={equipped}
              inventory={inventory}
              equippedWigId={equippedWigId}
              posing={posing}
              zoomPortrait={zoomPortrait}
              cameraFocus={cameraFocus}
              autoSpin={autoSpinEnabled}
              lightingRig={activeLightingRig}
              layerOrder={layerOrder}
              activeCodexAuraId={activeCodexAuraId}
              catalogVersion={catalogVersion}
              compact={!isFullScreen}
              onAngleChange={setActiveAngle}
            />
          </div>
        </div>

        {/* Reward Toast */}
        {runwayToast && (
          <div className="relative z-20 mt-1 rounded-xl bg-[var(--success-soft)] border border-emerald-500/35 px-2.5 py-1 text-center text-[11px] font-bold text-[var(--success-text)] shadow-sm">
            {runwayToast}
          </div>
        )}
      </div>

      {/* RAZOR-THIN STAGE FOOTER: Style Rating + Active Styling Mission */}
      <div
        className={`border-t border-[var(--border-hairline)] bg-[var(--bg-card)] ${
          compactCloset ? 'px-2 py-1.5 space-y-1' : 'px-2.5 py-1.5 space-y-1.5'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowStyleBreakdown((v) => !v);
            }}
            title="Tap to see your outfit Style Rating & Collection Synergy"
            aria-expanded={showStyleBreakdown}
            className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 font-mono-num text-[11px] font-bold whitespace-nowrap transition-colors ${
              showStyleBreakdown
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-ink)] hover:border-[var(--accent)]/60'
            }`}
          >
            <Sparkles className="h-3 w-3 text-[var(--accent)]" />
            <span>{effectiveStylePower}</span>
            <span className="font-sans text-[10px] font-semibold text-[var(--text-muted)]">Style</span>
          </button>

          {activeStylingBrief && (
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowOrderDetails((v) => !v);
                }}
                className={`flex min-w-0 flex-1 items-center justify-between gap-1.5 rounded-lg border px-2 py-1 text-left text-[11px] transition-colors ${
                  activeStylingBrief.isComplete
                    ? 'border-emerald-500/35 bg-[var(--success-soft)] text-[var(--success-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-ink)]'
                }`}
                title="View active styling mission"
              >
                <span className="font-semibold leading-tight">
                  {activeStylingBrief.brief.title}
                </span>
                <span className="shrink-0 font-mono-num text-[10px] font-bold opacity-80">
                  {activeStylingBrief.metCount}/{activeStylingBrief.checks.length}
                </span>
              </button>

              {activeStylingBrief.isComplete && onClaimStylingBrief && (
                <button
                  type="button"
                  onClick={handleClaimBrief}
                  className="play-btn-pop animate-free-wiggle shrink-0 inline-flex items-center gap-1 rounded-xl bg-gradient-to-b from-[#1EA956] to-[#15803D] px-2.5 py-1 text-[11px] font-extrabold text-white whitespace-nowrap cursor-pointer"
                >
                  <Gift className="h-3 w-3" />
                  <span>Unbox Pack</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Expandable Plain-Language Style Rating & Synergy Breakdown */}
        {showStyleBreakdown && (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] p-2.5 text-[10px] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-[11px] font-black text-[var(--text-ink)]">
                Outfit Style Rating ({effectiveStylePower})
              </span>
              <button
                type="button"
                onClick={() => setShowStyleBreakdown(false)}
                className="text-[10px] font-bold text-[var(--accent-ink)] hover:underline"
              >
                Hide
              </button>
            </div>
            <p className="leading-snug text-[var(--text-muted)]">
              Combines your worn fashion pieces and Salon hair &amp; glam:{' '}
              <span className="font-mono-num font-bold text-[var(--text-ink)]">
                {outfitStats.stylePower} Clothes + {effectiveSalonStyleBonus} Salon
              </span>
              {synergy.active ? (
                <span className="font-mono-num font-bold text-[var(--accent-ink)]">
                  {' '}× {synergy.multiplier}× {synergy.collectionName} Synergy
                </span>
              ) : (
                <span> (wear 2+ items from one Collection for a Synergy match!)</span>
              )}
            </p>
          </div>
        )}

        {/* Expandable Active Styling Brief Checklist */}
        {activeStylingBrief && showOrderDetails && (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-soft)] p-2">
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className="flex items-center gap-1 font-bold text-[var(--accent-ink)]">
                <Gift className="h-3 w-3" />
                Reward: {activeStylingBrief.brief.reward.packTitle}
              </span>
              {onSkipStylingBrief && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSkipStylingBrief();
                  }}
                  className="flex items-center gap-0.5 rounded-md bg-[var(--bg-card)] px-1.5 py-0.5 font-bold text-[var(--text-muted)] border border-[var(--border-hairline)] hover:text-[var(--text-ink)]"
                >
                  <SkipForward className="h-2.5 w-2.5" />
                  <span>New Brief</span>
                </button>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {activeStylingBrief.checks.map((req, idx) => {
                const reqKey = String(idx);
                const isActiveTip = (pinnedOrderTipId ?? activeOrderTipId) === reqKey;
                return (
                  <button
                    key={reqKey}
                    type="button"
                    onMouseEnter={() => setActiveOrderTipId(reqKey)}
                    onMouseLeave={() =>
                      setActiveOrderTipId((prev) => (prev === reqKey ? null : prev))
                    }
                    onClick={() => {
                      soundEngine.playClick();
                      setPinnedOrderTipId((prev) => (prev === reqKey ? null : reqKey));
                    }}
                    className={`flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                      req.met
                        ? 'border-emerald-500/35 bg-[var(--success-soft)] text-[var(--success-text)]'
                        : isActiveTip
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:border-[var(--border-hairline)]'
                    }`}
                  >
                    {req.met ? (
                      <CheckCircle2 className="h-3 w-3 shrink-0 text-[var(--success-text)]" />
                    ) : (
                      <Circle className="h-3 w-3 shrink-0 text-[var(--accent-ink)]" />
                    )}
                    <span>{req.label}</span>
                  </button>
                );
              })}
            </div>

            {(() => {
              const shownKey = pinnedOrderTipId ?? activeOrderTipId;
              const shownReq =
                shownKey !== null ? activeStylingBrief.checks[Number(shownKey)] ?? null : null;
              if (!shownReq) return null;
              const lower = shownReq.label.toLowerCase();
              let targetSlot: ItemCategory | null = null;
              if (lower.includes('shoe')) targetSlot = 'shoes';
              else if (lower.includes('dress') || lower.includes('full')) targetSlot = 'fullBody';
              else if (lower.includes('bag')) targetSlot = 'bag';
              else if (lower.includes('plush')) targetSlot = 'plushie';
              else if (lower.includes('aura')) targetSlot = 'aura';
              else if (lower.includes('hat')) targetSlot = 'hat';
              else if (lower.includes('top')) targetSlot = 'top';
              if (!targetSlot) return null;
              return (
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1 text-[10px] text-[var(--text-muted)]">
                  <span>Tap to jump straight to this wardrobe slot:</span>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setPinnedOrderTipId(null);
                      setIsFullScreen(false);
                      onSelectSlotShortcut(targetSlot!);
                    }}
                    className="shrink-0 rounded-md bg-[var(--accent)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-contrast)] hover:bg-[var(--accent-deep)]"
                  >
                    Open Slot
                  </button>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </aside>
  );
};
