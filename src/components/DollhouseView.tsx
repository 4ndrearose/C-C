import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  FlipHorizontal2,
  Home,
  LayoutGrid,
  Lock,
  Maximize2,
  PackageOpen,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
} from 'lucide-react';
import { COLLECTION_SERIES } from '../game/foilSeries';
import { CARD_VARIANT_META, RARITY_META } from '../game/itemEngine';
import {
  computeDollhouseScore,
  DOLLHOUSE_FLOORS,
  DOLLHOUSE_LIGHTING_META,
  DOLLHOUSE_ROOMS,
  DOLLHOUSE_WALLPAPERS,
  getMiniatureCardVariant,
  getMiniatureItem,
  getMiniatureSerial,
  getRoomUnlockStatus,
  isMiniSeriesUnlocked,
  MINIATURE_CATEGORY_META,
  MINIATURE_SERIES_ORDER,
} from '../game/miniaturesCatalog';
import { soundEngine } from '../game/soundEngine';
import {
  CollectionId,
  DollhouseLighting,
  DollhouseRoomId,
  DollhouseState,
  MiniatureCategory,
  OwnedMiniature,
  PlacedMiniature,
} from '../game/types';
import { FoilCard } from './FoilCard';
import { MiniatureArtwork } from './MiniatureArtwork';

interface DollhouseViewProps {
  dollhouse: DollhouseState;
  ownedMiniatures: OwnedMiniature[];
  discoveredMiniCount: number;
  completedBingoLines: number;
  onSelectRoom: (roomId: DollhouseRoomId) => void;
  onUnlockRoom: (roomId: DollhouseRoomId) => void;
  onPlaceMiniature: (roomId: DollhouseRoomId, mini: OwnedMiniature, xPct?: number, yPct?: number) => void;
  onMoveMiniature: (roomId: DollhouseRoomId, instanceId: string, xPct: number, yPct: number) => void;
  onUpdatePlacedMiniature: (
    roomId: DollhouseRoomId,
    instanceId: string,
    patch: Partial<PlacedMiniature>
  ) => void;
  onRemovePlacedMiniature: (roomId: DollhouseRoomId, instanceId: string) => void;
  onUpdateRoomStyle: (
    roomId: DollhouseRoomId,
    patch: { wallpaperId?: string; floorId?: string; lighting?: DollhouseLighting }
  ) => void;
  onJumpToCapsules: () => void;
  studioLevel?: number;
  onInspectMiniature?: (mini: OwnedMiniature) => void;
}

const SCALE_PX: Record<'sm' | 'md' | 'lg', number> = {
  sm: 50,
  md: 68,
  lg: 86,
};

export const DollhouseView: React.FC<DollhouseViewProps> = ({
  dollhouse,
  ownedMiniatures,
  discoveredMiniCount,
  completedBingoLines,
  onSelectRoom,
  onUnlockRoom,
  onPlaceMiniature,
  onMoveMiniature,
  onUpdatePlacedMiniature,
  onRemovePlacedMiniature,
  onUpdateRoomStyle,
  onJumpToCapsules,
  studioLevel = 7,
  onInspectMiniature,
}) => {
  const [viewMode, setViewMode] = useState<'room' | 'house'>('room');
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null);
  const [traySeries, setTraySeries] = useState<CollectionId | 'all'>('all');
  const [trayCategory, setTrayCategory] = useState<MiniatureCategory | 'all'>('all');
  const [stylePanel, setStylePanel] = useState<'wall' | 'floor' | 'light'>('wall');
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingIdRef = useRef<string | null>(null);

  const activeRoomDef = useMemo(
    () => DOLLHOUSE_ROOMS.find((r) => r.id === dollhouse.activeRoomId) ?? DOLLHOUSE_ROOMS[0],
    [dollhouse.activeRoomId]
  );
  const activeRoomState = dollhouse.rooms[activeRoomDef.id];
  const scoreInfo = useMemo(() => computeDollhouseScore(dollhouse), [dollhouse]);

  const placedIdsSet = useMemo(() => {
    const s = new Set<string>();
    for (const r of Object.values(dollhouse.rooms)) {
      for (const p of r.placed) s.add(p.instanceId);
    }
    return s;
  }, [dollhouse.rooms]);

  const ownedMiniIdSet = useMemo(
    () => new Set(ownedMiniatures.map((m) => m.miniId)),
    [ownedMiniatures]
  );

  const unlockedSeriesList = useMemo(
    () =>
      MINIATURE_SERIES_ORDER.filter((sId) =>
        isMiniSeriesUnlocked(sId, studioLevel, ownedMiniIdSet)
      ),
    [studioLevel, ownedMiniIdSet]
  );

  const unplacedMinis = useMemo(() => {
    return ownedMiniatures.filter((m) => {
      if (placedIdsSet.has(m.instanceId)) return false;
      const cat = getMiniatureItem(m.miniId);
      if (!cat) return false;
      if (traySeries !== 'all' && cat.seriesId !== traySeries) return false;
      if (trayCategory !== 'all' && cat.category !== trayCategory) return false;
      return true;
    });
  }, [ownedMiniatures, placedIdsSet, traySeries, trayCategory]);

  const selectedPlaced = useMemo(
    () => activeRoomState?.placed.find((p) => p.instanceId === selectedInstanceId) ?? null,
    [activeRoomState, selectedInstanceId]
  );
  const selectedPlacedCat = selectedPlaced ? getMiniatureItem(selectedPlaced.miniId) : undefined;
  const selectedOwnedMini = useMemo(
    () =>
      selectedPlaced
        ? ownedMiniatures.find((m) => m.instanceId === selectedPlaced.instanceId) ?? null
        : null,
    [ownedMiniatures, selectedPlaced]
  );

  const unlockableCount = useMemo(() => {
    return DOLLHOUSE_ROOMS.filter(
      (def) =>
        getRoomUnlockStatus(
          def,
          dollhouse.unlockedRoomIds,
          discoveredMiniCount,
          completedBingoLines
        ).canUnlockNow
    ).length;
  }, [dollhouse.unlockedRoomIds, discoveredMiniCount, completedBingoLines]);

  const activeWallpaper =
    DOLLHOUSE_WALLPAPERS.find((w) => w.id === activeRoomState?.wallpaperId) ??
    DOLLHOUSE_WALLPAPERS[0];
  const activeFloor =
    DOLLHOUSE_FLOORS.find((f) => f.id === activeRoomState?.floorId) ?? DOLLHOUSE_FLOORS[0];
  const activeLighting = DOLLHOUSE_LIGHTING_META[activeRoomState?.lighting ?? 'morning'];

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingIdRef.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const xPct = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(16, Math.min(88, ((e.clientY - rect.top) / rect.height) * 100));
    onMoveMiniature(activeRoomDef.id, draggingIdRef.current, Math.round(xPct), Math.round(yPct));
  };

  const handleStagePointerUp = () => {
    if (draggingIdRef.current) {
      soundEngine.playWoodPlace();
      draggingIdRef.current = null;
    }
  };

  // Rooms ordered top-story to ground-story for architectural cutaway facade
  const facadeRows: [DollhouseRoomId, DollhouseRoomId][] = [
    ['vinylLounge', 'rooftopTerrace'],
    ['boutiqueCloset', 'botanicalConservatory'],
    ['starterLoft', 'patisserieKitchen'],
  ];

  return (
    <div className="space-y-4">
      {/* Unified Header & View Mode Switcher */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 px-4 py-2.5"
        style={{
          background: 'var(--bg-card)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-soft)',
        }}
      >
        <div className="flex items-center gap-1 rounded-xl p-1" style={{ background: 'var(--bg-soft)' }}>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setViewMode('room');
            }}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
            style={{
              background: viewMode === 'room' ? 'var(--accent)' : 'transparent',
              color: viewMode === 'room' ? '#FFFFFF' : 'var(--text-ink)',
            }}
          >
            <Home size={14} />
            <span>{activeRoomDef.name}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setViewMode('house');
            }}
            className="relative flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
            style={{
              background: viewMode === 'house' ? 'var(--accent)' : 'transparent',
              color: viewMode === 'house' ? '#FFFFFF' : 'var(--text-ink)',
            }}
          >
            <LayoutGrid size={14} />
            <span>Full House ({dollhouse.unlockedRoomIds.length}/6)</span>
            {unlockableCount > 0 && (
              <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 font-mono text-[10px] font-extrabold text-slate-950">
                {unlockableCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold">
          <div className="flex items-center gap-2 font-mono tabular-nums" style={{ color: 'var(--text-ink)' }}>
            <span>Cozy {scoreInfo.totalCozyScore}</span>
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            <span>{scoreInfo.totalPlacedCount} Placed</span>
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            <span>{discoveredMiniCount}/60 Minis</span>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onJumpToCapsules();
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
            style={{ background: 'var(--accent)', color: '#FFFFFF' }}
          >
            <PackageOpen size={14} />
            <span>Pop Minis</span>
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* FULL 6-ROOM ARCHITECTURAL CUTAWAY VIEW                              */}
      {/* =================================================================== */}
      {viewMode === 'house' ? (
        <div
          className="rounded-2xl border-2 p-4"
          style={{
            background: 'var(--bg-card)',
            borderColor: 'var(--border-strong)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          {/* Pitched Heirloom Roofline SVG */}
          <div className="mx-auto max-w-4xl">
            <svg viewBox="0 0 800 72" className="w-full h-14 select-none">
              <path
                d="M16 70 L400 8 L784 70 Z"
                fill="#7D2433"
                stroke="#1E2230"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <circle cx="400" cy="44" r="16" fill="#FEF3C7" stroke="#1E2230" strokeWidth="3" />
              <line x1="400" y1="28" x2="400" y2="60" stroke="#1E2230" strokeWidth="2" />
              <line x1="384" y1="44" x2="416" y2="44" stroke="#1E2230" strokeWidth="2" />
            </svg>

            <div
              className="grid grid-cols-1 gap-2 rounded-b-2xl border-4 p-2.5 sm:grid-cols-2"
              style={{ borderColor: '#1E2230', background: '#4B3629' }}
            >
              {facadeRows.flat().map((roomId) => {
                const def = DOLLHOUSE_ROOMS.find((r) => r.id === roomId)!;
                const rState = dollhouse.rooms[roomId];
                const status = getRoomUnlockStatus(
                  def,
                  dollhouse.unlockedRoomIds,
                  discoveredMiniCount,
                  completedBingoLines
                );
                const wp =
                  DOLLHOUSE_WALLPAPERS.find((w) => w.id === rState?.wallpaperId) ??
                  DOLLHOUSE_WALLPAPERS[0];
                const fl =
                  DOLLHOUSE_FLOORS.find((f) => f.id === rState?.floorId) ?? DOLLHOUSE_FLOORS[0];

                return (
                  <div
                    key={roomId}
                    className="relative h-44 overflow-hidden rounded-xl border-2"
                    style={{
                      borderColor:
                        dollhouse.activeRoomId === roomId ? '#F59E0B' : '#1E2230',
                      background: status.isUnlocked ? wp.bgCss : '#2B2729',
                    }}
                  >
                    {status.isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onSelectRoom(roomId);
                          setSelectedInstanceId(null);
                          setViewMode('room');
                        }}
                        className="relative h-full w-full text-left cursor-pointer group"
                      >
                        {/* Floor Strip */}
                        <div
                          className="absolute inset-x-0 bottom-0 h-[32%] border-t-2 border-[#1E2230]/40"
                          style={{ background: fl.bgCss }}
                        />
                        {/* Live Placed Miniatures Preview */}
                        {rState.placed.map((p) => {
                          const cat = getMiniatureItem(p.miniId);
                          if (!cat) return null;
                          return (
                            <div
                              key={p.instanceId}
                              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                              style={{
                                left: `${p.xPct}%`,
                                top: `${p.yPct}%`,
                                zIndex: p.zIndex,
                                transform: `translate(-50%, -50%) scaleX(${p.flipped ? -1 : 1})`,
                              }}
                            >
                              <MiniatureArtwork item={cat} finish={p.finish} size={36} />
                            </div>
                          );
                        })}

                        {/* Clean Corner Room Label */}
                        <div className="absolute left-2.5 top-2 flex items-center gap-1.5 rounded-lg bg-slate-950/75 px-2.5 py-1 text-[11px] font-bold text-white">
                          <span>{def.name}</span>
                          <span className="font-mono text-amber-300">· {rState.placed.length}</span>
                        </div>
                        <div className="absolute right-2.5 top-2 rounded-lg bg-white/90 px-2 py-0.5 text-[10px] font-extrabold text-slate-900 opacity-0 transition-opacity group-hover:opacity-100">
                          Decorate
                        </div>
                      </button>
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center p-4 text-center text-stone-200">
                        <Lock size={22} className="mb-1.5 text-amber-300" />
                        <div className="font-display text-sm font-bold">{def.name}</div>
                        <div className="mt-1 font-mono text-[11px] text-stone-300 tabular-nums">
                          {discoveredMiniCount}/{def.unlockMinisRequired} Minis · or {completedBingoLines}/{def.unlockBingoLinesRequired} Bingo
                        </div>
                        <div className="mt-2 h-2 w-36 overflow-hidden rounded-full bg-black/45">
                          <div
                            className="h-full rounded-full bg-amber-400"
                            style={{ width: `${status.miniProgressPct}%` }}
                          />
                        </div>
                        {status.canUnlockNow && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playReveal('epic');
                              onUnlockRoom(roomId);
                              onSelectRoom(roomId);
                              setViewMode('room');
                            }}
                            className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow cursor-pointer"
                          >
                            <Unlock size={13} />
                            <span>Unlock Room</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* ================================================================= */
        /* FOCUSED ROOM DECORATING WORKBENCH                                 */
        /* ================================================================= */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Interactive Room Canvas + Styling Swatches */}
          <div
            className="rounded-2xl border-2 p-4 lg:col-span-8"
            style={{
              background: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {/* Quick Unlocked Room Tabs */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {DOLLHOUSE_ROOMS.filter((r) => dollhouse.unlockedRoomIds.includes(r.id)).map(
                  (r) => {
                    const active = r.id === activeRoomDef.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onSelectRoom(r.id);
                          setSelectedInstanceId(null);
                        }}
                        className="rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer"
                        style={{
                          background: active ? r.accentHex : 'var(--bg-soft)',
                          borderColor: active ? r.accentHex : 'var(--border-hairline)',
                          color: active ? '#FFFFFF' : 'var(--text-ink)',
                        }}
                      >
                        {r.shortName}
                      </button>
                    );
                  }
                )}
              </div>

              {/* Compact Selected Object Transform Bar */}
              {selectedPlaced ? (
                <div
                  className="flex flex-wrap items-center gap-1 rounded-lg border px-2 py-1"
                  style={{
                    background: 'var(--bg-soft)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  {selectedPlacedCat && (
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedOwnedMini && onInspectMiniature) {
                          soundEngine.playClick();
                          onInspectMiniature(selectedOwnedMini);
                        }
                      }}
                      className="mr-1 flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-bold hover:bg-black/5 cursor-pointer"
                      style={{ color: 'var(--text-ink)' }}
                      title="Inspect Foil Card"
                    >
                      <span>{selectedPlacedCat.name}</span>
                      <span
                        className="font-mono text-[9px] font-black uppercase"
                        style={{ color: COLLECTION_SERIES[selectedPlacedCat.seriesId].accentHex }}
                      >
                        {COLLECTION_SERIES[selectedPlacedCat.seriesId].seriesCode}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    title="Flip"
                    onClick={() => {
                      soundEngine.playClick();
                      onUpdatePlacedMiniature(activeRoomDef.id, selectedPlaced.instanceId, {
                        flipped: !selectedPlaced.flipped,
                      });
                    }}
                    className="rounded p-1.5 hover:bg-black/10 cursor-pointer"
                    style={{ color: 'var(--text-ink)' }}
                  >
                    <FlipHorizontal2 size={14} />
                  </button>
                  <button
                    type="button"
                    title="Bring Forward"
                    onClick={() => {
                      soundEngine.playClick();
                      onUpdatePlacedMiniature(activeRoomDef.id, selectedPlaced.instanceId, {
                        zIndex: Math.min(40, selectedPlaced.zIndex + 1),
                      });
                    }}
                    className="rounded p-1.5 hover:bg-black/10 cursor-pointer"
                    style={{ color: 'var(--text-ink)' }}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    title="Send Back"
                    onClick={() => {
                      soundEngine.playClick();
                      onUpdatePlacedMiniature(activeRoomDef.id, selectedPlaced.instanceId, {
                        zIndex: Math.max(1, selectedPlaced.zIndex - 1),
                      });
                    }}
                    className="rounded p-1.5 hover:bg-black/10 cursor-pointer"
                    style={{ color: 'var(--text-ink)' }}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    title="Cycle Size"
                    onClick={() => {
                      soundEngine.playClick();
                      const next =
                        selectedPlaced.scale === 'sm'
                          ? 'md'
                          : selectedPlaced.scale === 'lg'
                            ? 'sm'
                            : 'lg';
                      onUpdatePlacedMiniature(activeRoomDef.id, selectedPlaced.instanceId, {
                        scale: next,
                      });
                    }}
                    className="rounded p-1.5 hover:bg-black/10 cursor-pointer"
                    style={{ color: 'var(--text-ink)' }}
                  >
                    <Maximize2 size={14} />
                  </button>
                  <button
                    type="button"
                    title="Put Away"
                    onClick={() => {
                      soundEngine.playPop();
                      onRemovePlacedMiniature(activeRoomDef.id, selectedPlaced.instanceId);
                      setSelectedInstanceId(null);
                    }}
                    className="rounded p-1.5 text-amber-600 hover:bg-amber-500/15 cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ) : (
                <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Drag minis anywhere · Tap to flip/resize
                </span>
              )}
            </div>

            {/* Architectural Cutaway Room Interior */}
            <div
              ref={stageRef}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerLeave={handleStagePointerUp}
              onClick={() => setSelectedInstanceId(null)}
              className="relative h-[360px] w-full overflow-hidden rounded-xl border-4 select-none touch-none"
              style={{
                borderColor: '#1E2230',
                background: activeWallpaper.bgCss,
              }}
            >
              {/* Architectural Room Window */}
              <div
                className="pointer-events-none absolute left-1/2 top-6 h-32 w-40 -translate-x-1/2 rounded-t-full border-4 border-[#FFFDF8] shadow-inner"
                style={{
                  background:
                    activeRoomState.lighting === 'starlight'
                      ? 'linear-gradient(180deg, #1E293B 0%, #312E81 100%)'
                      : activeRoomState.lighting === 'golden'
                        ? 'linear-gradient(180deg, #FDE68A 0%, #FB923C 100%)'
                        : 'linear-gradient(180deg, #BAE6FD 0%, #E0F2FE 100%)',
                }}
              >
                <div className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 bg-[#FFFDF8]" />
                <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-[#FFFDF8]" />
              </div>

              {/* Floating Wall Display Shelf */}
              <div
                className="pointer-events-none absolute left-[10%] top-[44%] h-2.5 w-[26%] rounded-sm border border-[#1E2230]/50 shadow"
                style={{ background: '#C49A6C' }}
              />
              <div
                className="pointer-events-none absolute right-[10%] top-[44%] h-2.5 w-[26%] rounded-sm border border-[#1E2230]/50 shadow"
                style={{ background: '#C49A6C' }}
              />

              {/* Baseboard Trim & Perspective Floor */}
              <div
                className="pointer-events-none absolute inset-x-0 bottom-[32%] h-3 border-y border-[#1E2230]/35"
                style={{ background: '#F8F4EC' }}
              />
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[32%]"
                style={{ background: activeFloor.bgCss }}
              />

              {/* Placed Miniatures */}
              {activeRoomState.placed.map((placed) => {
                const cat = getMiniatureItem(placed.miniId);
                if (!cat) return null;
                const isSelected = selectedInstanceId === placed.instanceId;
                const px = SCALE_PX[placed.scale ?? 'md'];
                return (
                  <div
                    key={placed.instanceId}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedInstanceId(placed.instanceId);
                      draggingIdRef.current = placed.instanceId;
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedInstanceId(placed.instanceId);
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing"
                    style={{
                      left: `${placed.xPct}%`,
                      top: `${placed.yPct}%`,
                      zIndex: isSelected ? 45 : placed.zIndex,
                    }}
                  >
                    <div
                      className="rounded-xl p-1 transition-shadow"
                      style={{
                        boxShadow: isSelected
                          ? '0 0 0 2.5px #F59E0B, 0 8px 18px rgba(0,0,0,0.28)'
                          : 'none',
                        transform: `scaleX(${placed.flipped ? -1 : 1})`,
                      }}
                    >
                      <MiniatureArtwork item={cat} finish={placed.finish} size={px} />
                    </div>
                  </div>
                );
              })}

              {/* Ambient Room Lighting Overlay */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{ background: activeLighting.overlayCss }}
              />
            </div>

            {/* Clean Swatch Strip: Wallpaper / Flooring / Lighting */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 rounded-lg p-1" style={{ background: 'var(--bg-soft)' }}>
                {(
                  [
                    { id: 'wall', label: 'Wallpaper' },
                    { id: 'floor', label: 'Floor' },
                    { id: 'light', label: 'Light' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStylePanel(s.id)}
                    className="rounded-md px-2.5 py-1 text-xs font-bold cursor-pointer"
                    style={{
                      background: stylePanel === s.id ? 'var(--bg-card)' : 'transparent',
                      color: 'var(--text-ink)',
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {stylePanel === 'wall' &&
                  DOLLHOUSE_WALLPAPERS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      title={w.label}
                      onClick={() => {
                        soundEngine.playClick();
                        onUpdateRoomStyle(activeRoomDef.id, { wallpaperId: w.id });
                      }}
                      className="h-7 w-7 rounded-lg border-2 transition-transform hover:scale-110 cursor-pointer"
                      style={{
                        background: w.previewHex,
                        borderColor:
                          activeRoomState.wallpaperId === w.id ? '#D97706' : '#1E2230',
                      }}
                    />
                  ))}
                {stylePanel === 'floor' &&
                  DOLLHOUSE_FLOORS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      title={f.label}
                      onClick={() => {
                        soundEngine.playClick();
                        onUpdateRoomStyle(activeRoomDef.id, { floorId: f.id });
                      }}
                      className="h-7 w-7 rounded-lg border-2 transition-transform hover:scale-110 cursor-pointer"
                      style={{
                        background: f.previewHex,
                        borderColor: activeRoomState.floorId === f.id ? '#D97706' : '#1E2230',
                      }}
                    />
                  ))}
                {stylePanel === 'light' &&
                  (Object.keys(DOLLHOUSE_LIGHTING_META) as DollhouseLighting[]).map((lId) => (
                    <button
                      key={lId}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onUpdateRoomStyle(activeRoomDef.id, { lighting: lId });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer"
                      style={{
                        background:
                          activeRoomState.lighting === lId ? 'var(--accent)' : 'var(--bg-soft)',
                        borderColor: 'var(--border-strong)',
                        color:
                          activeRoomState.lighting === lId ? '#FFFFFF' : 'var(--text-ink)',
                      }}
                    >
                      <Sun size={12} />
                      <span>{DOLLHOUSE_LIGHTING_META[lId].label}</span>
                    </button>
                  ))}
              </div>
            </div>
          </div>

          {/* Right: Miniatures Tray (Tap to Place) */}
          <div
            className="flex flex-col rounded-2xl border-2 p-4 lg:col-span-4"
            style={{
              background: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="font-display text-base font-bold" style={{ color: 'var(--text-ink)' }}>
                Miniatures Tray
              </h3>
              <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {unplacedMinis.length} Ready
              </span>
            </div>

            {/* Series Filter Strip */}
            <div className="mb-2 flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setTraySeries('all')}
                className="rounded-lg px-2 py-1 text-[10px] font-extrabold cursor-pointer"
                style={{
                  background: traySeries === 'all' ? 'var(--ink-btn-bg)' : 'var(--bg-soft)',
                  color: traySeries === 'all' ? 'var(--ink-btn-text)' : 'var(--text-ink)',
                }}
              >
                All Series
              </button>
              {unlockedSeriesList.map((sId) => {
                const series = COLLECTION_SERIES[sId];
                const active = traySeries === sId;
                return (
                  <button
                    key={sId}
                    type="button"
                    onClick={() => setTraySeries(sId)}
                    className="rounded-lg px-2 py-1 text-[10px] font-extrabold cursor-pointer"
                    style={{
                      background: active ? series.accentHex : 'var(--bg-soft)',
                      color: active ? series.inkHex : 'var(--text-ink)',
                    }}
                  >
                    {series.seriesTitle.split(' ')[0]}
                  </button>
                );
              })}
            </div>

            {/* Category Filter Strip */}
            <div className="mb-3 flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setTrayCategory('all')}
                className="rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer"
                style={{
                  background: trayCategory === 'all' ? 'var(--accent)' : 'var(--bg-soft)',
                  color: trayCategory === 'all' ? '#FFFFFF' : 'var(--text-ink)',
                }}
              >
                All
              </button>
              {(Object.keys(MINIATURE_CATEGORY_META) as MiniatureCategory[]).map((catKey) => (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setTrayCategory(catKey)}
                  className="rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer"
                  style={{
                    background: trayCategory === catKey ? 'var(--accent)' : 'var(--bg-soft)',
                    color: trayCategory === catKey ? '#FFFFFF' : 'var(--text-ink)',
                  }}
                >
                  {MINIATURE_CATEGORY_META[catKey].label}
                </button>
              ))}
            </div>

            {unplacedMinis.length === 0 ? (
              <div
                className="flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}
              >
                <Sparkles size={24} className="mb-2 opacity-50" />
                <div className="text-xs font-bold">No unplaced minis here</div>
                <button
                  type="button"
                  onClick={onJumpToCapsules}
                  className="mt-3 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
                  style={{ background: 'var(--accent)', color: '#FFFFFF' }}
                >
                  Rip Mini Packs →
                </button>
              </div>
            ) : (
              <div className="grid max-h-[340px] grid-cols-3 gap-2 overflow-y-auto pr-1">
                {unplacedMinis.map((owned) => {
                  const cat = getMiniatureItem(owned.miniId);
                  if (!cat) return null;
                  const variant = getMiniatureCardVariant(owned);
                  const variantMeta = CARD_VARIANT_META[variant];
                  const serial = getMiniatureSerial(owned);
                  return (
                    <button
                      key={owned.instanceId}
                      type="button"
                      onClick={() => {
                        soundEngine.playWoodPlace();
                        const defaultY =
                          cat.surface === 'wall' ? 28 : cat.surface === 'shelf' ? 40 : 74;
                        const defaultX = 24 + Math.round(Math.random() * 52);
                        onPlaceMiniature(activeRoomDef.id, owned, defaultX, defaultY);
                        setSelectedInstanceId(owned.instanceId);
                      }}
                      className="text-left transition-transform hover:scale-[1.03] active:scale-95 cursor-pointer"
                    >
                      <FoilCard
                        rarity={cat.rarity}
                        cardVariant={variant}
                        serialNumber={serial}
                        compactSlab
                        className="flex flex-col items-center rounded-xl border-2 p-2 text-center"
                      >
                        <div
                          className="absolute inset-0 -z-10"
                          style={{
                            background: 'var(--bg-soft)',
                            borderColor: RARITY_META[cat.rarity].borderColor,
                          }}
                        />
                        <MiniatureArtwork
                          item={cat}
                          finish={owned.finish}
                          cardVariant={variant}
                          size={46}
                        />
                        <span
                          className="mt-1 text-[10px] font-bold"
                          style={{ color: 'var(--text-ink)' }}
                        >
                          {cat.name}
                        </span>
                        <span
                          className="font-mono text-[9px] font-extrabold"
                          style={{
                            color:
                              variant !== 'standard'
                                ? variantMeta.color
                                : RARITY_META[cat.rarity].color,
                          }}
                        >
                          {variant !== 'standard'
                            ? variantMeta.label
                            : RARITY_META[cat.rarity].label}
                        </span>
                      </FoilCard>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
