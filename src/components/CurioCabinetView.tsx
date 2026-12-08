import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  Camera,
  Check,
  Crown,
  Edit3,
  Eye,
  Frame,
  Gift,
  Plus,
  Search,
  Shirt,
  Sparkles,
  Trash2,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  COLLECTION_SETS,
  getCatalogItem,
  RARITY_META,
} from '../game/itemEngine';
import { CURIO_CABINET_SLOT_COUNT } from '../game/curioCatalog';
import {
  analyzeCuratedCollection,
  EvaluatedCurationChallenge,
  MAX_CURATED_COLLECTIONS,
  MissionRewardPackSpec,
} from '../game/missionsEngine';
import {
  AvatarLook,
  CollectionId,
  CuratedDisplayCollection,
  CuratedDisplayLayout,
  CuratedDisplayMuseSnapshot,
  CurioCabinetThemeId,
  EquippedSlots,
  ItemCategory,
  OwnedItem,
  RoomThemeId,
} from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { HighrisePaperDoll } from './HighrisePaperDoll';
import { ItemIllustration } from './ItemIllustration';
import { GridSizeToggle, useGridDensity } from './GridSizeToggle';
import { CelVitrine } from './CelBox';

interface CurioCabinetViewProps {
  avatarName?: string;
  inventory: OwnedItem[];
  curatedDisplays: CuratedDisplayCollection[];
  activeDisplayId: string;
  currentEquipped: EquippedSlots;
  currentAvatarLook: AvatarLook;
  currentWigId: string;
  currentRoomTheme: RoomThemeId;
  activeCodexAuraId?: string | null;
  activeCurationChallenge?: EvaluatedCurationChallenge;
  pendingPlaceInstanceId?: string | null;
  onClearPendingPlace?: () => void;
  onSelectDisplay: (displayId: string) => void;
  onCreateDisplay: (title: string, subtitle: string) => void;
  onUpdateDisplayMeta: (
    displayId: string,
    patch: Partial<
      Pick<CuratedDisplayCollection, 'title' | 'subtitle' | 'theme' | 'layout' | 'museSnapshot'>
    >
  ) => void;
  onDeleteDisplay: (displayId: string) => void;
  onSetSlotItem: (displayId: string, slotIndex: number, instanceId: string | null) => void;
  onAutoCurate: (displayId: string, focusCollectionId?: CollectionId | 'all') => void;
  onClearDisplay: (displayId: string) => void;
  onAttachCurrentMuse: (displayId: string) => void;
  onWearMuseLook: (muse: CuratedDisplayMuseSnapshot) => void;
  onClaimCurationChallenge?: (reward: MissionRewardPackSpec) => void;
  onNavigateToMissions: () => void;
  onEquipFromCollection?: (instanceId: string) => void;
}

const CABINET_THEMES: Record<
  CurioCabinetThemeId,
  {
    label: string;
    frameBg: string;
    frameBorder: string;
    innerBg: string;
    shelfBg: string;
    shelfBorder: string;
    plaqueBg: string;
    plaqueText: string;
    swatch: string;
    isDark: boolean;
  }
> = {
  mahogany: {
    label: 'Warm Walnut',
    frameBg: 'linear-gradient(180deg, #9A6A3E 0%, #7C5029 58%, #5E3A1B 100%)',
    frameBorder: '#3C220E',
    innerBg:
      'radial-gradient(circle at 50% 8%, rgba(255,235,198,0.28), transparent 60%), linear-gradient(180deg, #6E4725 0%, #A87A4E 16%, #996C42 78%, #774F2B 100%)',
    shelfBg: 'linear-gradient(180deg, #C79462 0%, #9E6E41 100%)',
    shelfBorder: '#2A1E24',
    plaqueBg: '#FAF3E2',
    plaqueText: '#2A1E24',
    swatch: '#9A6A3E',
    isDark: true,
  },
  sakura: {
    label: 'Sakura Atelier',
    frameBg: 'linear-gradient(180deg, #FBE7F0 0%, #F4CFE0 100%)',
    frameBorder: '#DFA6C1',
    innerBg:
      'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.9), transparent 65%), linear-gradient(180deg, #FFF7FA 0%, #FCEBF2 100%)',
    shelfBg: 'linear-gradient(180deg, #F6D2E3 0%, #EAB9D0 100%)',
    shelfBorder: '#D897B6',
    plaqueBg: 'rgba(255,255,255,0.94)',
    plaqueText: '#6A2746',
    swatch: '#EAB9D0',
    isDark: false,
  },
  ivory: {
    label: 'Ivory Museum',
    frameBg: 'linear-gradient(180deg, #F9F6F0 0%, #ECE5D8 100%)',
    frameBorder: '#D6CBB8',
    innerBg:
      'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.95), transparent 65%), linear-gradient(180deg, #FFFDF9 0%, #F5EFE4 100%)',
    shelfBg: 'linear-gradient(180deg, #EAE0CE 0%, #D9CBB2 100%)',
    shelfBorder: '#C5B496',
    plaqueBg: 'rgba(255,255,255,0.95)',
    plaqueText: '#41352A',
    swatch: '#E5DCCB',
    isDark: false,
  },
  obsidian: {
    label: 'Obsidian Vault',
    frameBg: 'linear-gradient(180deg, #252230 0%, #16141D 100%)',
    frameBorder: '#3B354D',
    innerBg:
      'radial-gradient(circle at 50% 0%, rgba(196,181,253,0.16), transparent 60%), linear-gradient(180deg, #1E1B28 0%, #121018 100%)',
    shelfBg: 'linear-gradient(180deg, #353044 0%, #242030 100%)',
    shelfBorder: '#47405C',
    plaqueBg: 'rgba(30,27,40,0.92)',
    plaqueText: '#EDE9FE',
    swatch: '#272335',
    isDark: true,
  },
};

const LAYOUT_OPTIONS: { id: CuratedDisplayLayout; label: string; desc: string }[] = [
  { id: 'vitrine', label: 'Glass Vitrine', desc: '3 velvet museum shelves' },
  { id: 'galleryWall', label: 'Gallery Wall', desc: 'Framed editorial exhibition' },
  { id: 'pedestalSpotlight', label: 'Spotlight', desc: 'Hero centerpiece + pedestals' },
];

const COLLECTION_TITLE_IDEAS = [
  { title: 'Fairycore Meadow Capsule', subtitle: 'Botanical silhouettes, mossy knits & woodland companions' },
  { title: 'Pastel Patisserie Edit', subtitle: 'Warm café layers, sweet bows & cozy keepsakes' },
  { title: 'Midnight Vintage Archive', subtitle: 'Velvet drama, heirloom lockets & starlight glints' },
  { title: 'Harajuku Ribbon Moodboard', subtitle: 'Playful street layers, plushies & statement accessories' },
  { title: 'Celestial Runway Gallery', subtitle: 'Holographic highlights, rare couture & glowing auras' },
];

export const CurioCabinetView: React.FC<CurioCabinetViewProps> = ({
  avatarName,
  inventory,
  curatedDisplays,
  activeDisplayId,
  currentEquipped,
  currentAvatarLook,
  currentWigId,
  activeCodexAuraId,
  activeCurationChallenge,
  pendingPlaceInstanceId,
  onClearPendingPlace,
  onSelectDisplay,
  onCreateDisplay,
  onUpdateDisplayMeta,
  onDeleteDisplay,
  onSetSlotItem,
  onAutoCurate,
  onClearDisplay,
  onAttachCurrentMuse,
  onWearMuseLook,
  onClaimCurationChallenge,
  onNavigateToMissions,
  onEquipFromCollection,
}) => {
  const activeDisplay = useMemo(
    () => curatedDisplays.find((d) => d.id === activeDisplayId) ?? curatedDisplays[0],
    [curatedDisplays, activeDisplayId]
  );

  const [pickingSlotIndex, setPickingSlotIndex] = useState<number | null>(null);
  const [inspectSlotIndex, setInspectSlotIndex] = useState<number | null>(null);
  const [exhibitionMode, setExhibitionMode] = useState(false);
  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSubtitle, setDraftSubtitle] = useState('');
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [pickerFilter, setPickerFilter] = useState<
    'all' | 'clothing' | 'accessories' | 'petsCurios' | 'salon'
  >('all');
  const [pickerCollection, setPickerCollection] = useState<'all' | CollectionId>('all');
  const [pickerQuery, setPickerQuery] = useState('');
  const [autoCurateTheme, setAutoCurateTheme] = useState<'all' | CollectionId>('all');
  const [gridDensity, setGridDensity] = useGridDensity('cc_curate_density', 'md');
  const [pickerDensity, setPickerDensity] = useGridDensity('cc_curate_picker_density', 'md');

  const inventoryById = useMemo(() => {
    const map = new Map<string, OwnedItem>();
    for (const it of inventory) map.set(it.instanceId, it);
    return map;
  }, [inventory]);

  const analysis = useMemo(
    () => analyzeCuratedCollection(activeDisplay, inventory),
    [activeDisplay, inventory]
  );

  const pendingOwned = pendingPlaceInstanceId
    ? inventoryById.get(pendingPlaceInstanceId) ?? null
    : null;
  const pendingCatalog = pendingOwned ? getCatalogItem(pendingOwned.catalogId) : null;

  useEffect(() => {
    if (activeDisplay) {
      setDraftTitle(activeDisplay.title);
      setDraftSubtitle(activeDisplay.subtitle);
    }
  }, [activeDisplay?.id]);

  const placedInActiveSet = useMemo(() => {
    const s = new Set<string>();
    if (activeDisplay) {
      for (const id of activeDisplay.slots) if (id) s.add(id);
    }
    return s;
  }, [activeDisplay]);

  const pickerCandidates = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return inventory.filter((owned) => {
      const cat = getCatalogItem(owned.catalogId);
      if (pickerCollection !== 'all' && cat.collectionId !== pickerCollection) return false;
      if (q && !cat.name.toLowerCase().includes(q) && !cat.silhouetteName.toLowerCase().includes(q)) {
        return false;
      }
      if (pickerFilter === 'clothing') {
        return ['top', 'bottom', 'fullBody', 'shoes'].includes(cat.category);
      }
      if (pickerFilter === 'accessories') {
        return ['hat', 'eyewear', 'bag', 'jewelry', 'aura'].includes(cat.category);
      }
      if (pickerFilter === 'petsCurios') {
        return cat.category === 'plushie' || cat.category === 'trinket' || Boolean(cat.isDisplayOnly);
      }
      if (pickerFilter === 'salon') {
        return cat.category === 'hair' || cat.category === 'beauty' || Boolean(cat.salonRef);
      }
      return true;
    });
  }, [inventory, pickerFilter, pickerCollection, pickerQuery]);

  if (!activeDisplay) return null;

  const theme = CABINET_THEMES[activeDisplay.theme] ?? CABINET_THEMES.ivory;
  const slots = Array.from({ length: CURIO_CABINET_SLOT_COUNT }, (_, i) => activeDisplay.slots[i] ?? null);

  const handleSlotClick = (slotIdx: number) => {
    soundEngine.playClick();
    if (pendingPlaceInstanceId) {
      onSetSlotItem(activeDisplay.id, slotIdx, pendingPlaceInstanceId);
      onClearPendingPlace?.();
      return;
    }
    if (slots[slotIdx]) {
      setInspectSlotIndex(slotIdx);
    } else {
      setPickingSlotIndex(slotIdx);
    }
  };

  const inspectedOwned =
    inspectSlotIndex !== null && slots[inspectSlotIndex]
      ? inventoryById.get(slots[inspectSlotIndex]!) ?? null
      : null;
  const inspectedCatalog = inspectedOwned ? getCatalogItem(inspectedOwned.catalogId) : null;

  const handleSaveMeta = () => {
    const cleanTitle = draftTitle.trim() || 'Untitled Collection';
    onUpdateDisplayMeta(activeDisplay.id, {
      title: cleanTitle,
      subtitle: draftSubtitle.trim(),
    });
    setIsEditingMeta(false);
    soundEngine.playPop();
  };

  const handleCreateSubmit = () => {
    const cleanTitle = newTitle.trim() || `Collection #${curatedDisplays.length + 1}`;
    onCreateDisplay(cleanTitle, newSubtitle.trim() || 'A handpicked personal capsule');
    setNewTitle('');
    setNewSubtitle('');
    setIsCreatingNew(false);
    soundEngine.playPop();
  };

  const renderSlotCard = (slotIdx: number, isHero = false) => {
    const instId = slots[slotIdx];
    const owned = instId ? inventoryById.get(instId) ?? null : null;
    const cat = owned ? getCatalogItem(owned.catalogId) : null;
    const rarityMeta = cat ? RARITY_META[cat.rarity] : null;
    const isTargeting = Boolean(pendingPlaceInstanceId);

    const seriesName = cat
      ? COLLECTION_SETS.find((c) => c.id === cat.collectionId)?.name ?? 'Studio Series'
      : undefined;

    const slotPaddingHeight = isHero
      ? gridDensity === 'sm'
        ? 'p-2.5 min-h-[132px] col-span-2 row-span-2'
        : 'p-4 min-h-[190px] sm:col-span-2 sm:row-span-2'
      : gridDensity === 'lg'
        ? 'p-2.5 min-h-[126px]'
        : gridDensity === 'sm'
          ? 'p-1.5 min-h-[76px]'
          : 'p-2 min-h-[98px]';
    const artSize = isHero
      ? gridDensity === 'sm'
        ? 86
        : 128
      : gridDensity === 'lg'
        ? 76
        : gridDensity === 'sm'
          ? 42
          : 58;

    return (
      <button
        key={slotIdx}
        type="button"
        data-tutorial-target={slotIdx === 0 ? 'curate-slot-0' : undefined}
        data-info-title={cat ? cat.name : `Pedestal ${slotIdx + 1}`}
        data-info-badge={cat ? `${rarityMeta?.label ?? ''} · ${CATEGORY_LABELS[cat.category]}` : 'Empty Pedestal'}
        data-info-series={seriesName}
        data-info-meta={cat ? `+${cat.stats.stylePower} Style · Pedestal ${slotIdx + 1}` : undefined}
        data-info-body={cat ? cat.flavorNote : 'Tap to place an item.'}
        onClick={() => handleSlotClick(slotIdx)}
        className={`group relative w-full h-full min-w-0 overflow-visible transition-all text-left flex flex-col items-center justify-end cursor-pointer ${
          gridDensity === 'sm' ? 'rounded-xl' : 'rounded-2xl'
        } ${slotPaddingHeight} ${
          owned
            ? theme.isDark
              ? 'bg-white/[0.04] hover:bg-white/[0.1] border border-white/15'
              : 'bg-white/70 hover:bg-white/90 border border-black/15 shadow-xs'
            : isTargeting
              ? 'border-2 border-dashed border-[var(--accent)] bg-[var(--accent-soft)]/50 animate-pulse'
              : theme.isDark
                ? 'border-2 border-dashed border-white/25 hover:border-white/50 bg-black/15'
                : 'border-2 border-dashed border-black/25 hover:border-black/45 bg-black/[0.03]'
        }`}
      >
        {owned && cat ? (
          <>
            <div className="cel-box-art-stage relative z-10 -mb-1.5 flex flex-1 items-center justify-center drop-shadow-[0_4px_4px_rgba(24,12,4,0.35)]">
              <ItemIllustration
                item={cat}
                size={artSize}
                owned={owned}
              />
            </div>
            {/* 2-Step Wooden Display Pedestal Base (Matches Sample Image 3) */}
            <div className="relative z-10 flex w-full flex-col items-center">
              <div
                className="cel-pedestal-step h-2 w-[84%] rounded-t-[5px]"
                style={{ background: theme.shelfBg }}
              />
              <div
                className={`cel-pedestal-step -mt-[2px] w-full text-center ${
                  gridDensity === 'sm' ? 'rounded-md px-1 py-0.5' : 'rounded-lg px-2 py-1'
                }`}
                style={{
                  background: theme.shelfBg,
                }}
              >
                <div
                  className={`flex items-center justify-center gap-1 rounded-[5px] border-[1.5px] border-[var(--cel-ink)] ${
                    gridDensity === 'sm' ? 'px-1 py-0.5' : 'px-1.5 py-0.5'
                  }`}
                  style={{
                    backgroundColor: theme.plaqueBg,
                    color: theme.plaqueText,
                  }}
                >
                  {rarityMeta && (
                    <span
                      className="h-2 w-2 shrink-0 rounded-full border border-[var(--cel-ink)]/50"
                      style={{ backgroundColor: rarityMeta.color }}
                      title={`${rarityMeta.label} · ${CATEGORY_LABELS[cat.category]}`}
                    />
                  )}
                  <p
                    className={`font-bold leading-tight ${
                      gridDensity === 'sm' ? 'text-[9px]' : 'text-[10.5px]'
                    }`}
                  >
                    {cat.name}
                  </p>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-0.5 text-center opacity-75 group-hover:opacity-100">
            <Plus
              className={`${gridDensity === 'sm' ? 'w-3.5 h-3.5' : 'w-5 h-5'} ${
                theme.isDark ? 'text-white/75' : 'text-[var(--text-secondary)]'
              }`}
            />
            <span
              className={`${gridDensity === 'sm' ? 'text-[9px]' : 'text-[10px]'} font-bold ${
                theme.isDark ? 'text-white/75' : 'text-[var(--text-secondary)]'
              }`}
            >
              {isTargeting ? 'Place' : gridDensity === 'sm' ? `#${slotIdx + 1}` : `Pedestal ${slotIdx + 1}`}
            </span>
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Pending placement banner */}
      {pendingOwned && pendingCatalog && (
        <div className="rounded-2xl border-2 border-[var(--accent)] bg-[var(--accent-soft)]/45 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ItemIllustration
              item={pendingCatalog}
              size={44}
              owned={pendingOwned}
            />
            <div>
              <p className="text-xs font-bold text-[var(--text-primary)]">
                Placing: {pendingCatalog.name}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Tap any pedestal below to curate this piece into &ldquo;{activeDisplay.title}&rdquo;.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onClearPendingPlace?.()}
            className="px-3 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Active Curation Mission Live Strip */}
      {activeCurationChallenge && !exhibitionMode && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: activeCurationChallenge.challenge.accentColor }}
            >
              <Archive className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Active Curation Mission · {activeCurationChallenge.metCount}/
                {activeCurationChallenge.checks.length} ready
              </p>
              <p className="text-xs font-bold text-[var(--text-primary)]">
                {activeCurationChallenge.challenge.title} —{' '}
                <span className="font-normal text-[var(--text-secondary)]">
                  {activeCurationChallenge.checks
                    .map((c) => `${c.met ? '✓' : '○'} ${c.label}`)
                    .join(' · ')}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeCurationChallenge.isComplete && onClaimCurationChallenge ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  onClaimCurationChallenge(activeCurationChallenge.challenge.reward);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--accent)] text-white text-xs font-bold shadow-xs hover:opacity-95 cursor-pointer"
              >
                <Gift className="w-3.5 h-3.5" />
                Unbox Reward Pack
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigateToMissions();
                }}
                className="text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer"
              >
                All Missions
              </button>
            )}
          </div>
        </div>
      )}

      {/* Collection Switcher Bar */}
      {!exhibitionMode && (
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
                Collection Curation Studio
              </p>
              <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                {avatarName ? `${avatarName}'s Curated Galleries` : 'Curated Collections'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setExhibitionMode(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Exhibition View
              </button>

              {curatedDisplays.length < MAX_CURATED_COLLECTIONS && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    const idea =
                      COLLECTION_TITLE_IDEAS[
                        curatedDisplays.length % COLLECTION_TITLE_IDEAS.length
                      ];
                    setNewTitle(idea.title);
                    setNewSubtitle(idea.subtitle);
                    setIsCreatingNew(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold shadow-xs hover:opacity-95 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Collection ({curatedDisplays.length}/{MAX_CURATED_COLLECTIONS})
                </button>
              )}
            </div>
          </div>

          {/* Collection Selector Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {curatedDisplays.map((disp) => {
              const isSelected = disp.id === activeDisplay.id;
              const filled = disp.slots.filter((id) => Boolean(id && inventoryById.has(id))).length;
              return (
                <button
                  key={disp.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSelectDisplay(disp.id);
                    setIsEditingMeta(false);
                  }}
                  className={`px-3.5 py-2 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]/55 text-[var(--text-primary)] shadow-xs'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                    style={{ backgroundColor: CABINET_THEMES[disp.theme]?.swatch ?? '#E5DCCB' }}
                  />
                  <span className="text-xs font-bold whitespace-nowrap">{disp.title}</span>
                  <span className="font-mono text-[10px] opacity-70">{filled}/12</span>
                  {disp.museSnapshot && <Crown className="w-3 h-3 text-[var(--accent)]" />}
                </button>
              );
            })}
          </div>

          {/* Create New Collection Inline Form */}
          {isCreatingNew && (
            <div className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--bg-subtle)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[var(--text-primary)]">
                  Create a New Curated Collection
                </p>
                <button
                  type="button"
                  onClick={() => setIsCreatingNew(false)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  maxLength={42}
                  placeholder="Collection Title (e.g. Autumn Café Capsule)"
                  className="px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
                <input
                  type="text"
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  maxLength={90}
                  placeholder="Curator note or mood..."
                  className="px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingNew(false)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-[var(--text-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateSubmit}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[var(--accent)] text-white text-xs font-bold cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Create Collection
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Main Gallery Stage + Muse Panel */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left/Center: Riveted Wooden Curated Gallery Shadowbox */}
        <CelVitrine
          frameBg={theme.frameBg}
          frameBorder={theme.frameBorder}
          isDark={theme.isDark}
          displayOnlyLabel="DISPLAY ONLY"
          className={exhibitionMode ? 'xl:col-span-9' : 'xl:col-span-8'}
        >
          {/* Plaque Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div className="min-w-0 flex-1">
              {isEditingMeta && !exhibitionMode ? (
                <div className="space-y-2 max-w-md">
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    maxLength={42}
                    className="w-full px-3 py-1.5 rounded-xl bg-white text-[#241B22] text-sm font-bold outline-none"
                  />
                  <input
                    type="text"
                    value={draftSubtitle}
                    onChange={(e) => setDraftSubtitle(e.target.value)}
                    maxLength={90}
                    placeholder="Curator note..."
                    className="w-full px-3 py-1.5 rounded-xl bg-white/95 text-[#3D313A] text-xs outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveMeta}
                      className="px-3 py-1 rounded-lg bg-[var(--accent)] text-white text-xs font-bold cursor-pointer"
                    >
                      Save Plaque
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingMeta(false)}
                      className="px-3 py-1 rounded-lg bg-black/20 text-white text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-2">
                    <h2
                      className={`font-display text-xl sm:text-2xl font-bold leading-tight ${
                        theme.isDark ? 'text-white' : 'text-[#241B22]'
                      }`}
                    >
                      {activeDisplay.title}
                    </h2>
                    {!exhibitionMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftTitle(activeDisplay.title);
                          setDraftSubtitle(activeDisplay.subtitle);
                          setIsEditingMeta(true);
                        }}
                        title="Rename collection & curator note"
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          theme.isDark
                            ? 'text-white/70 hover:text-white hover:bg-white/10'
                            : 'text-black/60 hover:text-black hover:bg-black/5'
                        }`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p
                    className={`text-xs mt-0.5 ${
                      theme.isDark ? 'text-white/75' : 'text-[#52434D]'
                    }`}
                  >
                    {activeDisplay.subtitle || 'Hand-curated wardrobe & collectible capsule'}
                  </p>
                </div>
              )}
            </div>

            {exhibitionMode ? (
              <button
                type="button"
                onClick={() => setExhibitionMode(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/90 text-[#241B22] text-xs font-bold shadow-sm cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Exit Exhibition
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                {curatedDisplays.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onDeleteDisplay(activeDisplay.id);
                    }}
                    title="Delete this collection"
                    className={`p-2 rounded-xl transition-colors cursor-pointer ${
                      theme.isDark
                        ? 'text-white/65 hover:text-amber-300 hover:bg-white/10'
                        : 'text-black/55 hover:text-amber-600 hover:bg-black/5'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Curator Insights & Palette Swatch Ribbon */}
          <div
            className="rounded-2xl px-3.5 py-2.5 mb-4 flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: theme.plaqueBg,
              color: theme.plaqueText,
            }}
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
              <span className="font-display font-bold">{analysis.curatorRank}</span>
              <span className="opacity-35">·</span>
              <span>
                <strong className="font-mono">{analysis.itemCount}/12</strong> pieces
                {analysis.uniqueCount < analysis.itemCount && (
                  <span className="opacity-70"> ({analysis.uniqueCount} unique)</span>
                )}
              </span>
              {analysis.dominantCollectionName && (
                <>
                  <span className="opacity-35">·</span>
                  <span>
                    <strong className="font-mono">{analysis.coherencePct}%</strong>{' '}
                    {analysis.dominantCollectionName}
                  </span>
                </>
              )}
              <span className="opacity-35">·</span>
              <span>
                Curator Score <strong className="font-mono">{analysis.curatorScore}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {analysis.paletteSwatches.length > 0 && (
                <div className="flex items-center gap-1.5" title="Extracted Collection Palette">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-65">
                    Palette
                  </span>
                  <div className="flex items-center -space-x-1">
                    {analysis.paletteSwatches.map((hex, i) => (
                      <span
                        key={`${hex}-${i}`}
                        className="w-4 h-4 rounded-full border border-white shadow-xs"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              )}
              <GridSizeToggle
                value={gridDensity}
                onChange={setGridDensity}
                tone={theme.isDark ? 'dark' : 'light'}
              />
            </div>
          </div>

          {/* Inner Showcase Area */}
          <div
            className={`rounded-2xl ${gridDensity === 'sm' ? 'p-2.5 sm:p-3.5' : 'p-3.5 sm:p-4'}`}
            style={{
              background: theme.innerBg,
              border: `1px solid ${theme.shelfBorder}`,
            }}
          >
            {activeDisplay.layout === 'vitrine' && (
              <div className={gridDensity === 'sm' ? 'space-y-2.5' : 'space-y-4'}>
                {(gridDensity === 'md' ? [0, 1, 2, 3] : [0, 1, 2]).map((rowIdx) => {
                  const perRow = gridDensity === 'md' ? 3 : 4;
                  const rowIndices = Array.from({ length: perRow }, (_, c) => rowIdx * perRow + c).filter(
                    (idx) => idx < slots.length
                  );
                  return (
                    <div key={rowIdx}>
                      <div
                        className={
                          gridDensity === 'lg'
                            ? 'grid grid-cols-2 sm:grid-cols-4 gap-2.5'
                            : gridDensity === 'sm'
                              ? 'grid grid-cols-4 gap-1.5 sm:gap-2'
                              : 'grid grid-cols-3 sm:grid-cols-4 gap-2'
                        }
                      >
                        {rowIndices.map((slotIdx) => renderSlotCard(slotIdx))}
                      </div>
                      <div
                        className={`${gridDensity === 'sm' ? 'h-2.5 mt-1' : 'h-3.5 mt-1.5'} cel-pedestal-step rounded-md`}
                        style={{
                          background: theme.shelfBg,
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {activeDisplay.layout === 'galleryWall' && (
              <div
                className={
                  gridDensity === 'lg'
                    ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3'
                    : gridDensity === 'sm'
                      ? 'grid grid-cols-4 sm:grid-cols-6 gap-1.5'
                      : 'grid grid-cols-3 sm:grid-cols-4 gap-2'
                }
              >
                {slots.map((_, idx) => (
                  <div
                    key={idx}
                    className={`min-w-0 flex ${
                      gridDensity === 'sm' ? 'p-1 rounded-xl' : 'p-1.5 rounded-2xl'
                    }`}
                    style={{
                      background: theme.shelfBg,
                      border: `1px solid ${theme.shelfBorder}`,
                    }}
                  >
                    {renderSlotCard(idx)}
                  </div>
                ))}
              </div>
            )}

            {activeDisplay.layout === 'pedestalSpotlight' && (
              <div
                className={
                  gridDensity === 'lg'
                    ? 'grid grid-cols-2 sm:grid-cols-4 gap-2.5'
                    : gridDensity === 'sm'
                      ? 'grid grid-cols-4 sm:grid-cols-6 gap-1.5'
                      : 'grid grid-cols-3 sm:grid-cols-4 gap-2'
                }
              >
                {renderSlotCard(0, true)}
                {slots.slice(1).map((_, i) => renderSlotCard(i + 1))}
              </div>
            )}
          </div>

          {/* Bottom Controls: Theme, Layout, Auto-Curate */}
          {!exhibitionMode && (
            <div className="mt-4 pt-3.5 border-t border-black/10 flex flex-wrap items-center justify-between gap-3">
              {/* Theme Swatches */}
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    theme.isDark ? 'text-white/70' : 'text-[#52434D]'
                  }`}
                >
                  Frame
                </span>
                {(Object.keys(CABINET_THEMES) as CurioCabinetThemeId[]).map((tid) => {
                  const active = activeDisplay.theme === tid;
                  return (
                    <button
                      key={tid}
                      type="button"
                      title={CABINET_THEMES[tid].label}
                      onClick={() => {
                        soundEngine.playClick();
                        onUpdateDisplayMeta(activeDisplay.id, { theme: tid });
                      }}
                      className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                        active ? 'scale-115 border-[var(--accent)] shadow-sm' : 'border-white/75'
                      }`}
                      style={{ backgroundColor: CABINET_THEMES[tid].swatch }}
                    />
                  );
                })}

                <span
                  className={`ml-2 text-[10px] font-bold uppercase tracking-wider ${
                    theme.isDark ? 'text-white/70' : 'text-[#52434D]'
                  }`}
                >
                  Layout
                </span>
                {LAYOUT_OPTIONS.map((lo) => {
                  const active = activeDisplay.layout === lo.id;
                  return (
                    <button
                      key={lo.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onUpdateDisplayMeta(activeDisplay.id, { layout: lo.id });
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--accent)] text-white'
                          : theme.isDark
                            ? 'bg-white/10 text-white/80 hover:bg-white/20'
                            : 'bg-black/5 text-[#3D313A] hover:bg-black/10'
                      }`}
                    >
                      {lo.label}
                    </button>
                  );
                })}
              </div>

              {/* Smart Theme Auto-Curate + Clear */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={autoCurateTheme}
                  onChange={(e) => setAutoCurateTheme(e.target.value as 'all' | CollectionId)}
                  aria-label="Auto-curate theme focus"
                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-white/90 text-[#241B22] border border-black/15 outline-none cursor-pointer"
                >
                  <option value="all">Best Rarities</option>
                  {COLLECTION_SETS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} Theme
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    onAutoCurate(activeDisplay.id, autoCurateTheme);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 text-[#241B22] text-xs font-bold shadow-xs hover:bg-white cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                  Auto-Curate
                </button>
                {analysis.itemCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onClearDisplay(activeDisplay.id);
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                      theme.isDark
                        ? 'text-white/70 hover:text-white hover:bg-white/10'
                        : 'text-[#52434D] hover:bg-black/5'
                    }`}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          )}
        </CelVitrine>

        {/* Right: Collection Muse Lookbook Panel */}
        <aside
          className={`${exhibitionMode ? 'xl:col-span-3' : 'xl:col-span-4'} rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5 shadow-sm space-y-4`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
                Collection Muse
              </p>
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Featured Lookbook Model
              </h3>
            </div>
            <Frame className="w-4 h-4 text-[var(--text-muted)]" />
          </div>

          {/* Muse Paperdoll Preview Stage */}
          <div
            className="rounded-2xl border border-[var(--border-subtle)] flex flex-col items-center justify-end h-[360px] sm:h-[400px] relative overflow-hidden"
            style={{
              background:
                'radial-gradient(ellipse 72% 66% at 50% 42%, rgba(255,228,196,0.16) 0%, rgba(35,28,32,0.06) 62%, rgba(16,12,16,0.22) 100%), var(--bg-subtle)',
            }}
          >
            {activeDisplay.museSnapshot ? (
              <>
                <div className="w-full h-full flex items-end justify-center pt-1 pb-6">
                  <div className="w-full h-full max-w-[330px] flex items-center justify-center scale-[1.14] origin-bottom">
                    <HighrisePaperDoll
                      look={activeDisplay.museSnapshot.avatarLook}
                      equipped={activeDisplay.museSnapshot.equipped}
                      inventory={inventory}
                      equippedWigId={activeDisplay.museSnapshot.equippedWigId}
                      angle="front"
                      activeCodexAuraId={activeCodexAuraId}
                    />
                  </div>
                </div>
                <p className="absolute bottom-2 inset-x-3 text-center text-[11px] font-semibold text-[var(--text-primary)] bg-[var(--bg-card)]/80 backdrop-blur-xs rounded-full px-3 py-1 border border-[var(--border-subtle)]">
                  Captured Muse for &ldquo;{activeDisplay.title}&rdquo;
                </p>
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-end text-center px-4 pb-4 relative">
                <div className="w-full h-[300px] max-w-[280px] flex items-center justify-center opacity-45 grayscale scale-[1.08] origin-bottom">
                  <HighrisePaperDoll
                    look={currentAvatarLook}
                    equipped={currentEquipped}
                    inventory={inventory}
                    equippedWigId={currentWigId}
                    angle="front"
                    activeCodexAuraId={activeCodexAuraId}
                  />
                </div>
                <p className="relative z-10 text-xs font-semibold text-[var(--text-secondary)] bg-[var(--bg-card)]/85 backdrop-blur-xs rounded-xl px-3 py-1.5 border border-[var(--border-subtle)]">
                  Attach your currently dressed avatar as the Muse of this curated collection!
                </p>
              </div>
            )}
          </div>

          {!exhibitionMode && (
            <div className="space-y-2">
              <button
                type="button"
                data-tutorial-target="curate-muse"
                data-info-title="Collection Muse"
                data-info-badge="Lookbook Snapshot"
                data-info-body="Save your currently dressed avatar as the featured Muse for this curated collection. You can re-wear the full look anytime."
                onClick={() => {
                  soundEngine.playPop();
                  onAttachCurrentMuse(activeDisplay.id);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-bold shadow-xs hover:opacity-95 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                {activeDisplay.museSnapshot ? 'Update Muse with Current Outfit' : 'Set Current Outfit as Muse'}
              </button>

              {activeDisplay.museSnapshot && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPop();
                      onWearMuseLook(activeDisplay.museSnapshot!);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Wear Muse Look
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onUpdateDisplayMeta(activeDisplay.id, { museSnapshot: null });
                    }}
                    className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    Remove Muse
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Collection Composition Breakdown */}
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Curation Notes
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-[var(--bg-subtle)] px-3 py-2">
                <span className="text-[10px] text-[var(--text-muted)] block">Outfits</span>
                <strong className="font-mono text-[var(--text-primary)]">
                  {analysis.wearableCount}
                </strong>
              </div>
              <div className="rounded-xl bg-[var(--bg-subtle)] px-3 py-2">
                <span className="text-[10px] text-[var(--text-muted)] block">Accessories</span>
                <strong className="font-mono text-[var(--text-primary)]">
                  {analysis.accessoryCount}
                </strong>
              </div>
              <div className="rounded-xl bg-[var(--bg-subtle)] px-3 py-2">
                <span className="text-[10px] text-[var(--text-muted)] block">Pets &amp; Curios</span>
                <strong className="font-mono text-[var(--text-primary)]">
                  {analysis.petCount + analysis.trinketCount}
                </strong>
              </div>
              <div className="rounded-xl bg-[var(--bg-subtle)] px-3 py-2">
                <span className="text-[10px] text-[var(--text-muted)] block">Salon Glam</span>
                <strong className="font-mono text-[var(--text-primary)]">
                  {analysis.salonCount}
                </strong>
              </div>
            </div>

            {analysis.curationBadges.length > 0 && (
              <p className="text-[11px] font-semibold text-[var(--accent)] pt-1">
                Highlights: {analysis.curationBadges.join(' · ')}
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onNavigateToMissions();
              }}
              className="w-full mt-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
              Collect More Pieces in Missions
            </button>
          </div>
        </aside>
      </section>

      {/* Inspect Placed Item Modal */}
      {inspectSlotIndex !== null &&
        inspectedOwned &&
        inspectedCatalog &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex h-[100dvh] items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs"
            onClick={() => setInspectSlotIndex(null)}
          >
            <div
              className="w-full max-w-md max-h-[84dvh] overflow-y-auto rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
                    Pedestal {inspectSlotIndex + 1} · {RARITY_META[inspectedCatalog.rarity].label}
                  </p>
                  <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                    {inspectedCatalog.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectSlotIndex(null)}
                  className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-2xl bg-[var(--bg-subtle)] p-6 flex items-center justify-center">
                <ItemIllustration
                  item={inspectedCatalog}
                  size={140}
                  owned={inspectedOwned}
                />
              </div>

              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {inspectedCatalog.flavorNote}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                {!inspectedCatalog.isDisplayOnly &&
                  !inspectedCatalog.salonRef &&
                  onEquipFromCollection && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        onEquipFromCollection(inspectedOwned.instanceId);
                        setInspectSlotIndex(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold cursor-pointer"
                    >
                      <Shirt className="w-3.5 h-3.5" />
                      Wear Piece
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => {
                    const target = inspectSlotIndex;
                    setInspectSlotIndex(null);
                    setPickingSlotIndex(target);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
                >
                  Swap Piece
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSetSlotItem(activeDisplay.id, inspectSlotIndex, null);
                    setInspectSlotIndex(null);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-amber-500/30 text-xs font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 cursor-pointer ml-auto"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Collectible Picker Modal */}
      {pickingSlotIndex !== null &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex h-[100dvh] items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs"
            onClick={() => setPickingSlotIndex(null)}
          >
            <div
              className="w-full max-w-2xl max-h-[84dvh] rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5 shadow-xl flex flex-col gap-3.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
                    Curate Pedestal {pickingSlotIndex + 1}
                  </p>
                  <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                    Select a Collectible for &ldquo;{activeDisplay.title}&rdquo;
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPickingSlotIndex(null)}
                  className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Search & Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    placeholder="Search your closet & curios..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <select
                  value={pickerCollection}
                  onChange={(e) => setPickerCollection(e.target.value as 'all' | CollectionId)}
                  className="px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-primary)] outline-none"
                >
                  <option value="all">All Aesthetics</option>
                  {COLLECTION_SETS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'All Pieces' },
                        { id: 'clothing', label: 'Outfits' },
                        { id: 'accessories', label: 'Accessories' },
                        { id: 'petsCurios', label: 'Pets & Curios' },
                        { id: 'salon', label: 'Hair & Beauty' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setPickerFilter(f.id)}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer ${
                          pickerFilter === f.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <GridSizeToggle value={pickerDensity} onChange={setPickerDensity} />
                </div>

              {/* Grid */}
              <div
                className={`flex-1 overflow-y-auto pr-1 ${
                  pickerDensity === 'lg'
                    ? 'grid grid-cols-2 sm:grid-cols-3 gap-2.5'
                    : pickerDensity === 'sm'
                      ? 'grid grid-cols-4 sm:grid-cols-5 gap-1.5'
                      : 'grid grid-cols-3 sm:grid-cols-4 gap-2'
                }`}
              >
                {pickerCandidates.map((owned) => {
                  const cat = getCatalogItem(owned.catalogId);
                  const alreadyPlaced = placedInActiveSet.has(owned.instanceId);
                  return (
                    <button
                      key={owned.instanceId}
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        onSetSlotItem(activeDisplay.id, pickingSlotIndex, owned.instanceId);
                        setPickingSlotIndex(null);
                      }}
                      className={`border text-left transition-all cursor-pointer relative ${
                        pickerDensity === 'sm' ? 'rounded-xl p-1.5' : 'rounded-2xl p-2'
                      } ${
                        alreadyPlaced
                          ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]/25'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 hover:border-[var(--accent)]'
                      }`}
                    >
                      <div className="aspect-square flex items-center justify-center">
                        <ItemIllustration
                          item={cat}
                          size={pickerDensity === 'lg' ? 84 : pickerDensity === 'sm' ? 46 : 64}
                          owned={owned}
                        />
                      </div>
                      <p
                        className={`font-bold text-[var(--text-primary)] mt-1 ${
                          pickerDensity === 'sm' ? 'text-[9.5px]' : 'text-[11px]'
                        }`}
                      >
                        {cat.name}
                      </p>
                      {pickerDensity !== 'sm' && (
                        <p className="text-[10px] text-[var(--text-muted)]">
                          {RARITY_META[cat.rarity].label} · {CATEGORY_LABELS[cat.category]}
                        </p>
                      )}
                      {alreadyPlaced && (
                        <span className="absolute top-1 right-1 text-[8.5px] font-bold px-1 py-0.5 rounded-md bg-[var(--accent)] text-white">
                          Shown
                        </span>
                      )}
                    </button>
                  );
                })}

                {pickerCandidates.length === 0 && (
                  <div className="col-span-full py-10 text-center text-xs text-[var(--text-secondary)]">
                    No matching items in your collection yet. Complete Missions to unbox fresh pieces!
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
