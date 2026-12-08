import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Award,
  RotateCcw,
  Search,
  Shuffle,
  X,
} from 'lucide-react';
import { getWigById, WIG_CATALOG, WigDef } from '../game/incentivesEngine';
import {
  computeSalonBonuses,
  isSalonUnlockOwned,
  SALON_BLUSH_STYLES,
  SALON_BROWS,
  SALON_CONTACT_LENSES,
  SALON_EXPRESSIONS,
  SALON_EYE_COLORS,
  SALON_EYE_MAKEUP,
  SALON_FACE_ART,
  SALON_GLAM_PRESETS,
  SALON_HAIR_DYES,
  SALON_HAIR_TECHNIQUES,
  SALON_LASHES,
  SALON_LIP_OVERLAYS,
  SALON_LIP_SHADES,
  SALON_LIP_SHAPES,
  SALON_MILESTONES,
  SALON_NAILS,
  SALON_NOSES,
  SALON_SKIN_TONES,
  SalonGlamPreset,
  SalonOptionDef,
} from '../game/salonCatalog';
import { AvatarLook, Rarity } from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { useShowItemNames } from '../context/DisplayPrefsContext';
import {
  BeautyItemCard,
  BeautyItemIllustration,
  BeautyItemKind,
  WigItemIllustration,
} from './BeautyItemIllustration';
import { GridSizeToggle, useGridDensity } from './GridSizeToggle';
import { NailStudioPanel } from './NailStudioPanel';
import type { AvatarCameraFocus } from './Avatar3DStage';

export type SalonStationTab =
  | 'all'
  | 'hair'
  | 'eyes'
  | 'brows'
  | 'nose'
  | 'lips'
  | 'blush'
  | 'nails'
  | 'presets';

type SalonSortOption =
  | 'wearing'
  | 'rarity_desc'
  | 'rarity_asc'
  | 'name_asc';

interface WigSalonPanelProps {
  avatarLook: AvatarLook;
  ownedWigIds: string[];
  equippedWigId: string;
  ownedSalonItemIds: string[];
  claimedSalonMilestoneIds: string[];
  controlsCollapsed?: boolean;
  onEquipWig: (wigId: string) => void;
  onChangeLook: (next: AvatarLook) => void;
  onClaimSalonMilestone: (milestoneId: string) => void;
  onChangeCameraFocus?: (focus: AvatarCameraFocus) => void;
  onNavigateToMissions?: () => void;
}

const STATION_TABS: { id: SalonStationTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'hair', label: 'Hair' },
  { id: 'eyes', label: 'Eyes' },
  { id: 'brows', label: 'Brows' },
  { id: 'nose', label: 'Nose' },
  { id: 'lips', label: 'Lips' },
  { id: 'blush', label: 'Face' },
  { id: 'nails', label: 'Nails' },
  { id: 'presets', label: 'Looks' },
];

const STATION_SUBSECTIONS: Partial<Record<SalonStationTab, { id: string; label: string }[]>> = {
  hair: [
    { id: 'all', label: 'All' },
    { id: 'styles', label: 'Styles' },
    { id: 'colors', label: 'Colors' },
    { id: 'fx', label: 'Effects' },
  ],
  eyes: [
    { id: 'all', label: 'All' },
    { id: 'colors', label: 'Colors' },
    { id: 'lenses', label: 'Lenses' },
    { id: 'makeup', label: 'Shadow' },
    { id: 'lashes', label: 'Lashes' },
  ],
  lips: [
    { id: 'all', label: 'All' },
    { id: 'mood', label: 'Mood' },
    { id: 'shapes', label: 'Shapes' },
    { id: 'shades', label: 'Shades' },
    { id: 'gloss', label: 'Gloss' },
  ],
  blush: [
    { id: 'all', label: 'All' },
    { id: 'blush', label: 'Blush' },
    { id: 'art', label: 'Face Art' },
  ],
  nails: [
    { id: 'all', label: 'All' },
    { id: 'manicure', label: 'Manicure' },
    { id: 'skin', label: 'Skin Tone' },
  ],
};

const RARITY_RANK: Record<Rarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  mythic: 5,
};

const HIGHLIGHT_SWATCHES: { hex: string; label: string }[] = [
  { hex: '#EFECE6', label: 'Pearl Streak' },
  { hex: '#F472B6', label: 'Bubblegum Streak' },
  { hex: '#38BDF8', label: 'Sky Frost Streak' },
  { hex: '#34D399', label: 'Mint Glow Streak' },
  { hex: '#A78BFA', label: 'Lilac Mist Streak' },
  { hex: '#E3B963', label: 'Honey Gold Streak' },
  { hex: '#FB9274', label: 'Peach Coral Streak' },
  { hex: '#B84A5E', label: 'Berry Rose Streak' },
];

function formatPerkLine(opt: {
  styleBonus: number;
}): string {
  return opt.styleBonus > 0 ? `+${opt.styleBonus} Style` : 'Classic Shade';
}

interface UnifiedBeautyEntry {
  id: string;
  name: string;
  rarity: Rarity;
  owned: boolean;
  wearing: boolean;
  categoryTag: string;
  perkHint: string;
  searchKey: string;
  art: React.ReactNode;
  onClick: () => void;
}

export const WigSalonPanel: React.FC<WigSalonPanelProps> = ({
  avatarLook,
  ownedWigIds,
  equippedWigId,
  ownedSalonItemIds,
  claimedSalonMilestoneIds,
  controlsCollapsed = false,
  onEquipWig,
  onChangeLook,
  onClaimSalonMilestone,
  onChangeCameraFocus,
  onNavigateToMissions,
}) => {
  const { showItemNames } = useShowItemNames();
  const [activeStation, setActiveStation] = useState<SalonStationTab>('hair');
  const [subSection, setSubSection] = useState<string>('all');
  const [gridDensity, setGridDensity] = useGridDensity('cc_salon_density', 'md');
  const [salonFilter, setSalonFilter] = useState<'all' | 'owned' | 'locked'>('all');
  const [sortBy, setSortBy] = useState<SalonSortOption>('wearing');
  const [searchQuery, setSearchQuery] = useState('');
  const [showRewardsBar, setShowRewardsBar] = useState(false);

  // Sync stage camera focus whenever the active Salon station or sub-section changes:
  // Nails -> zoom cleanly onto Hands; Skin Tone -> Full complexion; Face stations -> Face close-up!
  useEffect(() => {
    if (!onChangeCameraFocus) return;
    if (activeStation === 'nails') {
      onChangeCameraFocus(subSection === 'skin' ? 'full' : 'hands');
    } else {
      onChangeCameraFocus('face');
    }
  }, [activeStation, subSection, onChangeCameraFocus]);

  const salonGridClass =
    gridDensity === 'lg'
      ? 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4'
      : gridDensity === 'sm'
        ? 'grid grid-cols-4 gap-1.5 sm:grid-cols-5 lg:grid-cols-6'
        : 'grid grid-cols-3 gap-2 sm:grid-cols-3 lg:grid-cols-4';
  const artSize = gridDensity === 'lg' ? 78 : gridDensity === 'sm' ? 46 : 64;
  const currentSubSections = STATION_SUBSECTIONS[activeStation];
  const showSub = (key: string) => subSection === 'all' || subSection === key;

  const activeWig = getWigById(equippedWigId);
  const ownedWigSet = useMemo(() => new Set(ownedWigIds), [ownedWigIds]);

  const bonuses = useMemo(
    () => computeSalonBonuses(avatarLook, equippedWigId, ownedWigIds, ownedSalonItemIds),
    [avatarLook, equippedWigId, ownedWigIds, ownedSalonItemIds]
  );

  const nextMilestone = useMemo(
    () =>
      SALON_MILESTONES.find((m) => !claimedSalonMilestoneIds.includes(m.id)) ??
      SALON_MILESTONES[SALON_MILESTONES.length - 1],
    [claimedSalonMilestoneIds]
  );
  const nextMilestoneReady =
    !claimedSalonMilestoneIds.includes(nextMilestone.id) &&
    bonuses.totalSalonOwned >= nextMilestone.requiredCount;

  const heterochromiaActive = Boolean(
    avatarLook.rightEyeColor && avatarLook.rightEyeColor !== avatarLook.eyeColor
  );

  const queryLower = searchQuery.trim().toLowerCase();

  const matchesFilter = (owned: boolean, searchText?: string) => {
    const ownershipOk =
      salonFilter === 'all' || (salonFilter === 'owned' ? owned : !owned);
    if (!ownershipOk) return false;
    if (!queryLower) return true;
    return (searchText ?? '').toLowerCase().includes(queryLower);
  };

  const sortItems = <
    T extends { name: string; rarity: Rarity; wearing: boolean; owned: boolean },
  >(
    list: T[]
  ): T[] => {
    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'wearing':
          if (a.wearing !== b.wearing) return a.wearing ? -1 : 1;
          if (a.owned !== b.owned) return a.owned ? -1 : 1;
          return RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity];
        case 'rarity_desc':
          if (RARITY_RANK[b.rarity] !== RARITY_RANK[a.rarity]) {
            return RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity];
          }
          return a.name.localeCompare(b.name);
        case 'rarity_asc':
          if (RARITY_RANK[a.rarity] !== RARITY_RANK[b.rarity]) {
            return RARITY_RANK[a.rarity] - RARITY_RANK[b.rarity];
          }
          return a.name.localeCompare(b.name);
        case 'name_asc':
          return a.name.localeCompare(b.name);
        default:
          return 0;
      }
    });
  };

  const handleSurpriseMe = () => {
    const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
    const ownedWigs = WIG_CATALOG.filter((w) => ownedWigSet.has(w.id));
    if (ownedWigs.length > 0) {
      onEquipWig(pick(ownedWigs).id);
    }
    const ownedDyes = SALON_HAIR_DYES.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedTechs = SALON_HAIR_TECHNIQUES.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedEyes = SALON_EYE_COLORS.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedMakeup = SALON_EYE_MAKEUP.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedLashes = SALON_LASHES.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedBrows = SALON_BROWS.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedLipShapes = SALON_LIP_SHAPES.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedLipShades = SALON_LIP_SHADES.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedLipGloss = SALON_LIP_OVERLAYS.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedBlush = SALON_BLUSH_STYLES.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedArt = SALON_FACE_ART.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));
    const ownedNails = SALON_NAILS.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds));

    soundEngine.playPop();
    onChangeLook({
      ...avatarLook,
      hairColor: pick(ownedDyes).value,
      hairTechnique: pick(ownedTechs).value,
      eyeColor: pick(ownedEyes).value,
      rightEyeColor: undefined,
      makeupStyle: pick(ownedMakeup).value,
      lashStyle: pick(ownedLashes).value,
      browStyle: pick(ownedBrows).value,
      lipShape: pick(ownedLipShapes).value,
      lipBase: pick(ownedLipShades).value,
      lipOverlay: pick(ownedLipGloss).value,
      blushStyle: pick(ownedBlush).value,
      faceAccent: pick(ownedArt).value,
      nailStyle: pick(ownedNails).value,
      expression: pick(SALON_EXPRESSIONS).id,
    });
  };

  const handleResetFace = () => {
    soundEngine.playClick();
    onChangeLook({
      ...avatarLook,
      hairTechnique: 'solid',
      rightEyeColor: undefined,
      contactStyle: 'classic',
      makeupStyle: 'natural',
      lashStyle: 'none',
      browStyle: 'feathered',
      noseStyle: 'softButton',
      lipShape: 'classicPlush',
      lipBase: 'bare',
      lipOverlay: 'none',
      blushStyle: 'clean',
      faceAccent: 'none',
      nailStyle: 'natural',
      expression: 'smirk',
    });
  };

  const handleSelectOption = <T extends string>(
    opt: SalonOptionDef<T>,
    applyPatch: Partial<AvatarLook>
  ) => {
    const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
    if (owned) {
      soundEngine.playPop();
      onChangeLook({ ...avatarLook, ...applyPatch });
      return;
    }
    soundEngine.playClick();
    onNavigateToMissions?.();
  };

  const handleSelectWig = (wig: WigDef) => {
    const owned = ownedWigSet.has(wig.id);
    const wearing = equippedWigId === wig.id;
    if (wearing) return;
    if (owned) {
      soundEngine.playPop();
      onEquipWig(wig.id);
    } else {
      soundEngine.playClick();
      onNavigateToMissions?.();
    }
  };

  const handleApplyPreset = (preset: SalonGlamPreset) => {
    const missing = preset.requiredUnlockIds.filter(
      (id) => !isSalonUnlockOwned(id, ownedSalonItemIds)
    );
    if (missing.length === 0) {
      soundEngine.playPop();
      onChangeLook({ ...avatarLook, ...preset.lookPatch });
      return;
    }
    soundEngine.playClick();
    onNavigateToMissions?.();
  };

  const renderOptionGrid = <T extends string>(
    title: string,
    kind: BeautyItemKind,
    options: SalonOptionDef<T>[],
    currentValue: T,
    buildPatch: (val: T) => Partial<AvatarLook>,
    categoryTag?: string
  ) => {
    const mapped = options
      .map((opt) => {
        const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
        const wearing = currentValue.toLowerCase() === opt.value.toLowerCase();
        return {
          opt,
          name: opt.label,
          rarity: opt.rarity,
          owned,
          wearing,
        };
      })
      .filter((entry) => matchesFilter(entry.owned, `${entry.name} ${title} ${entry.rarity}`));

    const sorted = sortItems(mapped);

    return (
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-xs font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
            {title}
          </h3>
          <span className="font-mono-num text-[10px] font-semibold text-[var(--text-muted)]">
            {options.filter((o) => isSalonUnlockOwned(o.unlockId, ownedSalonItemIds)).length}/
            {options.length}
          </span>
        </div>

        {sorted.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border-hairline)] py-3 text-center text-[11px] text-[var(--text-muted)]">
            {queryLower
              ? 'No matching items'
              : salonFilter === 'locked'
                ? 'All items collected'
                : 'None owned yet'}
          </p>
        ) : (
          <div className={salonGridClass}>
            {sorted.map(({ opt, owned, wearing }) => (
              <BeautyItemCard
                key={opt.unlockId}
                name={opt.label}
                rarity={opt.rarity}
                owned={owned}
                wearing={wearing}
                categoryTag={categoryTag}
                perkHint={formatPerkLine(opt)}
                showName={showItemNames}
                density={gridDensity}
                onClick={() => handleSelectOption(opt, buildPatch(opt.value))}
                art={
                  <BeautyItemIllustration
                    kind={kind}
                    swatch={opt.swatch}
                    swatchSecondary={opt.swatchSecondary}
                    valueKey={opt.value}
                    itemId={opt.unlockId}
                    itemName={opt.label}
                    skinTone={avatarLook.skinTone}
                    eyeColor={avatarLook.eyeColor}
                    priority={wearing}
                    size={artSize}
                  />
                }
              />
            ))}
          </div>
        )}
      </section>
    );
  };

  // Unified All-Items Collection (Hairs + Makeup + Colors + Styles together as sortable/filterable boutique items)
  const allUnifiedItems = useMemo<UnifiedBeautyEntry[]>(() => {
    if (activeStation !== 'all') return [];
    const list: UnifiedBeautyEntry[] = [];

    // Wigs
    for (const wig of WIG_CATALOG) {
      const owned = ownedWigSet.has(wig.id);
      const wearing = equippedWigId === wig.id;
      const previewColor = wearing ? avatarLook.hairColor : wig.signatureColor;
      list.push({
        id: `wig_${wig.id}`,
        name: wig.name,
        rarity: wig.rarity,
        owned,
        wearing,
        categoryTag: 'Hair',
        perkHint: wig.description,
        searchKey: `${wig.name} hair wig ${wig.rarity}`,
        art: <WigItemIllustration wig={wig} color={previewColor} size={66} priority />,
        onClick: () => handleSelectWig(wig),
      });
    }

    const pushGroup = <T extends string>(
      options: SalonOptionDef<T>[],
      kind: BeautyItemKind,
      categoryTag: string,
      currentValue: T,
      buildPatch: (val: T) => Partial<AvatarLook>
    ) => {
      for (const opt of options) {
        const owned = isSalonUnlockOwned(opt.unlockId, ownedSalonItemIds);
        const wearing = currentValue.toLowerCase() === opt.value.toLowerCase();
        list.push({
          id: opt.unlockId,
          name: opt.label,
          rarity: opt.rarity,
          owned,
          wearing,
          categoryTag,
          perkHint: formatPerkLine(opt),
          searchKey: `${opt.label} ${categoryTag} ${opt.rarity}`,
          art: (
            <BeautyItemIllustration
              kind={kind}
              swatch={opt.swatch}
              swatchSecondary={opt.swatchSecondary}
              valueKey={opt.value}
              itemId={opt.unlockId}
              itemName={opt.label}
              skinTone={avatarLook.skinTone}
              eyeColor={avatarLook.eyeColor}
              priority={wearing}
              size={64}
            />
          ),
          onClick: () => handleSelectOption(opt, buildPatch(opt.value)),
        });
      }
    };

    pushGroup(SALON_HAIR_DYES, 'hairDye', 'Hair Dye', avatarLook.hairColor, (v) => ({ hairColor: v }));
    pushGroup(SALON_HAIR_TECHNIQUES, 'hairTechnique', 'Hair FX', avatarLook.hairTechnique ?? 'solid', (v) => ({
      hairTechnique: v,
      hairHighlightColor: avatarLook.hairHighlightColor ?? '#F472B6',
    }));
    pushGroup(SALON_EYE_COLORS, 'eyeColor', 'Eyes', avatarLook.eyeColor, (v) => ({
      eyeColor: v,
      rightEyeColor: heterochromiaActive ? avatarLook.rightEyeColor : undefined,
    }));
    pushGroup(SALON_CONTACT_LENSES, 'contactLens', 'Lenses', avatarLook.contactStyle ?? 'classic', (v) => ({
      contactStyle: v,
    }));
    pushGroup(SALON_EYE_MAKEUP, 'eyeMakeup', 'Shadow', avatarLook.makeupStyle ?? 'natural', (v) => ({
      makeupStyle: v,
    }));
    pushGroup(SALON_LASHES, 'lash', 'Lashes', avatarLook.lashStyle ?? 'none', (v) => ({ lashStyle: v }));
    pushGroup(SALON_BROWS, 'brow', 'Brows', avatarLook.browStyle ?? 'feathered', (v) => ({ browStyle: v }));
    pushGroup(SALON_NOSES, 'nose', 'Nose', avatarLook.noseStyle ?? 'softButton', (v) => ({ noseStyle: v }));
    pushGroup(SALON_LIP_SHAPES, 'lipShape', 'Lip Shape', avatarLook.lipShape ?? 'classicPlush', (v) => ({
      lipShape: v,
    }));
    pushGroup(SALON_LIP_SHADES, 'lipBase', 'Lipstick', avatarLook.lipBase ?? 'bare', (v) => ({
      lipBase: v,
    }));
    pushGroup(SALON_LIP_OVERLAYS, 'lipOverlay', 'Gloss', avatarLook.lipOverlay ?? 'none', (v) => ({
      lipOverlay: v,
    }));
    pushGroup(SALON_BLUSH_STYLES, 'blush', 'Blush', avatarLook.blushStyle ?? 'clean', (v) => ({
      blushStyle: v,
    }));
    pushGroup(SALON_FACE_ART, 'faceArt', 'Face Art', avatarLook.faceAccent ?? 'none', (v) => ({
      faceAccent: v,
    }));
    pushGroup(SALON_NAILS, 'nail', 'Nails', avatarLook.nailStyle ?? 'natural', (v) => {
      onChangeCameraFocus?.('hands');
      return { nailStyle: v };
    });

    // Skin tones as free starter cushion items
    for (const st of SALON_SKIN_TONES) {
      const wearing = avatarLook.skinTone.toLowerCase() === st.hex.toLowerCase();
      list.push({
        id: `skin_${st.hex}`,
        name: st.label,
        rarity: 'common',
        owned: true,
        wearing,
        categoryTag: 'Skin',
        perkHint: 'Complexion Tone',
        searchKey: `${st.label} skin tone complexion face`,
        art: (
          <BeautyItemIllustration
            kind="skinTone"
            swatch={st.hex}
            itemId={`skin_${st.hex.replace('#', '')}`}
            itemName={`${st.label} Skin Tone`}
            priority={wearing}
            size={64}
          />
        ),
        onClick: () => {
          soundEngine.playPop();
          onChangeLook({ ...avatarLook, skinTone: st.hex });
        },
      });
    }

    const filtered = list.filter((item) => matchesFilter(item.owned, item.searchKey));
    return sortItems(filtered);
  }, [
    activeStation,
    ownedWigSet,
    equippedWigId,
    avatarLook,
    ownedSalonItemIds,
    heterochromiaActive,
    salonFilter,
    queryLower,
    sortBy,
  ]);

  const sortedWigs = useMemo(() => {
    const entries = WIG_CATALOG.map((wig) => ({
      wig,
      name: wig.name,
      rarity: wig.rarity,
      owned: ownedWigSet.has(wig.id),
      wearing: equippedWigId === wig.id,
    })).filter((e) => matchesFilter(e.owned, `${e.name} hair wig ${e.rarity}`));
    return sortItems(entries);
  }, [ownedWigSet, equippedWigId, salonFilter, queryLower, sortBy]);

  return (
    <div className="space-y-3">
      {/* Editorial Vanity Bar: Station Tabs + Search + Sort + Filter (Collapses with Hide button!) */}
      {!controlsCollapsed && (
      <div className="space-y-2">
        {/* Zero-Clipping Wrapping Station Bar */}
        <div className="flex flex-wrap gap-1">
          {STATION_TABS.map((tab) => {
            const active = activeStation === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveStation(tab.id);
                  setSubSection('all');
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-center text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)] shadow-2xs'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:border-[var(--accent)]/60 hover:text-[var(--text-ink)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Instant Sub-Section Jump Bar (Skip straight to Colors, Effects, Lashes, Gloss, etc. without vertical scrolling!) */}
        {currentSubSections && (
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-soft)] p-1">
            {currentSubSections.map((sec) => {
              const active = subSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSubSection(sec.id);
                  }}
                  className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer sm:flex-none ${
                    active
                      ? 'bg-[var(--bg-card)] text-[var(--text-ink)] shadow-2xs ring-1 ring-[var(--border-hairline)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  {sec.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Search + Sort + Grid Size Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="relative min-w-[120px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search hair, makeup, colors..."
              aria-label="Search beauty items"
              className="h-8 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] pl-8 pr-7 text-[11px] font-semibold text-[var(--text-ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear beauty search"
                className="absolute right-1.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <label className="relative flex h-8 shrink-0 items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 text-[11px] font-bold text-[var(--text-ink)]">
            <ArrowUpDown className="mr-1.5 h-3 w-3 shrink-0 text-[var(--accent)]" />
            <select
              value={sortBy}
              onChange={(e) => {
                soundEngine.playClick();
                setSortBy(e.target.value as SalonSortOption);
              }}
              aria-label="Sort beauty items"
              className="cursor-pointer bg-transparent pr-1 text-[11px] font-bold text-[var(--text-ink)] focus:outline-none"
            >
              <option value="wearing" className="bg-[var(--bg-card)] text-[var(--text-ink)]">
                Wearing First
              </option>
              <option value="rarity_desc" className="bg-[var(--bg-card)] text-[var(--text-ink)]">
                Rarity: High → Low
              </option>
              <option value="rarity_asc" className="bg-[var(--bg-card)] text-[var(--text-ink)]">
                Rarity: Low → High
              </option>
              <option value="name_asc" className="bg-[var(--bg-card)] text-[var(--text-ink)]">
                Name: A → Z
              </option>
            </select>
          </label>

          <GridSizeToggle value={gridDensity} onChange={setGridDensity} />
        </div>

        {/* Filter & Utility Row */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'owned', label: 'Owned' },
                { id: 'locked', label: 'Mission Drops' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSalonFilter(f.id);
                }}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                  salonFilter === f.id
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                    : 'bg-[var(--bg-soft)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {nextMilestoneReady ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playReveal('epic');
                  onClaimSalonMilestone(nextMilestone.id);
                }}
                className="flex items-center gap-1 rounded-lg bg-[#15803D] px-2 py-1 text-[11px] font-bold text-white whitespace-nowrap"
              >
                <Award className="h-3 w-3" />
                <span>Claim Pack</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowRewardsBar((v) => !v);
                }}
                title="View Salon Collector Progress"
                className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors ${
                  showRewardsBar
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                <Award className="h-3 w-3 text-[var(--accent)]" />
                <span className="font-mono-num">{bonuses.totalSalonOwned}</span>
                <span>Collected</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSurpriseMe}
              title="Randomize look"
              aria-label="Randomize look"
              data-info-title="Randomize Beauty Look"
              data-info-body="Mixes and matches hair, eyes, makeup, and nails from the beauty pieces you own."
              className="flex h-7 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 text-[10px] font-bold text-[var(--text-muted)] hover:text-[var(--accent)]"
            >
              <Shuffle className="h-3 w-3" />
              <span>Mix</span>
            </button>
            <button
              type="button"
              onClick={handleResetFace}
              title="Reset face"
              aria-label="Reset face"
              data-info-title="Reset Beauty Look"
              data-info-body="Restores your avatar's default soft-glam makeup, classic expression, and natural manicure."
              className="flex h-7 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 text-[10px] font-bold text-[var(--text-muted)] hover:text-[var(--text-ink)]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {showRewardsBar && (
          <div className="space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-xs font-black text-[var(--text-ink)]">
                Salon Collection Milestone
              </span>
              <span className="text-[10px] text-[var(--text-muted)]">
                Collect wigs &amp; beauty items in Missions
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1 pt-1 text-[10px] text-[var(--text-muted)]">
              <span>
                <strong className="text-[var(--text-ink)]">Next Rank · {nextMilestone.title}</strong>{' '}
                ({Math.min(bonuses.totalSalonOwned, nextMilestone.requiredCount)}/
                {nextMilestone.requiredCount} salon items collected)
              </span>
              <span className="font-bold text-[var(--accent-ink)]">
                Reward: Bonus Salon Pack
              </span>
            </div>
          </div>
        )}
      </div>
      )}

      {/* STATION 0: ALL BEAUTY ITEMS TOGETHER */}
      {activeStation === 'all' && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
              All Hair, Makeup &amp; Color Items
            </h3>
            <span className="font-mono-num text-[10px] font-semibold text-[var(--text-muted)]">
              {allUnifiedItems.length} items
            </span>
          </div>

          {allUnifiedItems.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border-hairline)] py-6 text-center text-xs text-[var(--text-muted)]">
              No beauty items match your current filter.
            </p>
          ) : (
            <div className={salonGridClass}>
              {allUnifiedItems.map((entry) => (
                <BeautyItemCard
                  key={entry.id}
                  name={entry.name}
                  rarity={entry.rarity}
                  owned={entry.owned}
                  wearing={entry.wearing}
                  categoryTag={entry.categoryTag}
                  perkHint={entry.perkHint}
                  showName={showItemNames}
                  density={gridDensity}
                  onClick={entry.onClick}
                  art={entry.art}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* STATION 1: HAIR (Wigs + Dye Bottles + Technique Brushes) */}
      {activeStation === 'hair' && (
        <div className="space-y-4">
          {/* Hairstyles as Collectible FoilCard Boutique Items */}
          {showSub('styles') && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                Hairstyles
              </h3>
              <span className="font-mono-num text-[10px] font-semibold text-[var(--text-muted)]">
                {ownedWigIds.length}/{WIG_CATALOG.length}
              </span>
            </div>

            {sortedWigs.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--border-hairline)] py-3 text-center text-[11px] text-[var(--text-muted)]">
                No hairstyles match your filter.
              </p>
            ) : (
              <div className={salonGridClass}>
                {sortedWigs.map(({ wig, owned, wearing }) => {
                  const previewColor = wearing ? avatarLook.hairColor : wig.signatureColor;
                  return (
                    <BeautyItemCard
                      key={wig.id}
                      name={wig.name}
                      rarity={wig.rarity}
                      owned={owned}
                      wearing={wearing}
                      categoryTag="Hairstyle"
                      seriesTag="Salon Glam"
                      perkHint={wig.description}
                      showName={showItemNames}
                      density={gridDensity}
                      onClick={() => handleSelectWig(wig)}
                      art={
                        <WigItemIllustration
                          wig={wig}
                          color={previewColor}
                          size={artSize}
                          priority
                        />
                      }
                    />
                  );
                })}
              </div>
            )}
          </section>
          )}

          {/* Hair Colors */}
          {showSub('colors') && (
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                Hair Colors
              </h3>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onChangeLook({ ...avatarLook, hairColor: activeWig.signatureColor });
                }}
                title="Reset to hairstyle signature shade"
                className="text-[10px] font-bold text-[var(--accent)] hover:underline"
              >
                Original Shade
              </button>
            </div>
            {renderOptionGrid(
              'Base Hair Shades',
              'hairDye',
              SALON_HAIR_DYES,
              avatarLook.hairColor,
              (val) => ({ hairColor: val })
            )}

            {(avatarLook.hairTechnique ?? 'solid') !== 'solid' && (
              <div className="space-y-2 pt-1">
                <h4 className="font-display text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                  Highlight &amp; Streak Shades
                </h4>
                <div className={salonGridClass}>
                  {HIGHLIGHT_SWATCHES.map((sw) => {
                    const active =
                      (avatarLook.hairHighlightColor ?? '#F472B6').toLowerCase() ===
                      sw.hex.toLowerCase();
                    return (
                      <BeautyItemCard
                        key={sw.hex}
                        name={sw.label}
                        rarity="uncommon"
                        owned
                        wearing={active}
                        showName={showItemNames}
                        density={gridDensity}
                        onClick={() => {
                          soundEngine.playPop();
                          onChangeLook({ ...avatarLook, hairHighlightColor: sw.hex });
                        }}
                        art={
                          <BeautyItemIllustration
                            kind="hairDye"
                            swatch={sw.hex}
                            itemId={`streak_${sw.hex.replace('#', '')}`}
                            itemName={sw.label}
                            skinTone={avatarLook.skinTone}
                            eyeColor={avatarLook.eyeColor}
                            priority={active}
                            size={artSize}
                          />
                        }
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </section>
          )}

          {showSub('fx') &&
            renderOptionGrid(
              'Highlights & Techniques',
              'hairTechnique',
              SALON_HAIR_TECHNIQUES,
              avatarLook.hairTechnique ?? 'solid',
              (val) => ({
                hairTechnique: val,
                hairHighlightColor: avatarLook.hairHighlightColor ?? '#F472B6',
              })
            )}
        </div>
      )}

      {/* STATION 2: EYES */}
      {activeStation === 'eyes' && (
        <div className="space-y-4">
          {showSub('colors') && (
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                Iris Jewel Colors
              </h3>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onChangeLook({
                    ...avatarLook,
                    rightEyeColor: heterochromiaActive ? undefined : '#38BDF8',
                  });
                }}
                className={`rounded-lg px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                  heterochromiaActive
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                    : 'bg-[var(--bg-soft)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                {heterochromiaActive ? 'L/R Split Active' : 'Mix L/R Eyes'}
              </button>
            </div>

            {renderOptionGrid(
              'Left / Both Eyes',
              'eyeColor',
              SALON_EYE_COLORS,
              avatarLook.eyeColor,
              (val) => ({
                eyeColor: val,
                rightEyeColor: heterochromiaActive ? avatarLook.rightEyeColor : undefined,
              })
            )}

            {heterochromiaActive && (
              <div className="space-y-2 pt-1">
                <h4 className="font-display text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                  Right Eye Color
                </h4>
                <div className={salonGridClass}>
                  {SALON_EYE_COLORS.filter((ec) =>
                    isSalonUnlockOwned(ec.unlockId, ownedSalonItemIds)
                  ).map((ec) => {
                    const active =
                      (avatarLook.rightEyeColor ?? avatarLook.eyeColor).toLowerCase() ===
                      ec.value.toLowerCase();
                    return (
                      <BeautyItemCard
                        key={`r_${ec.unlockId}`}
                        name={ec.label}
                        rarity={ec.rarity}
                        owned
                        wearing={active}
                        showName={showItemNames}
                        density={gridDensity}
                        onClick={() => {
                          soundEngine.playPop();
                          onChangeLook({ ...avatarLook, rightEyeColor: ec.value });
                        }}
                        art={
                          <BeautyItemIllustration
                            kind="eyeColor"
                            swatch={ec.swatch}
                            itemId={ec.unlockId}
                            itemName={ec.label}
                            skinTone={avatarLook.skinTone}
                            eyeColor={ec.swatch}
                            priority={active}
                            size={artSize}
                          />
                        }
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </section>
          )}

          {showSub('lenses') &&
            renderOptionGrid(
              'Starlight Lenses',
              'contactLens',
              SALON_CONTACT_LENSES,
              avatarLook.contactStyle ?? 'classic',
              (val) => ({ contactStyle: val })
            )}
          {showSub('makeup') &&
            renderOptionGrid(
              'Eyeshadow & Liner',
              'eyeMakeup',
              SALON_EYE_MAKEUP,
              avatarLook.makeupStyle ?? 'softGlam',
              (val) => ({ makeupStyle: val })
            )}
          {showSub('lashes') &&
            renderOptionGrid(
              'Eyelashes',
              'lash',
              SALON_LASHES,
              avatarLook.lashStyle ?? 'none',
              (val) => ({ lashStyle: val })
            )}
        </div>
      )}

      {/* STATION 3: BROWS */}
      {activeStation === 'brows' &&
        renderOptionGrid(
          'Eyebrow Shapes',
          'brow',
          SALON_BROWS,
          avatarLook.browStyle ?? 'feathered',
          (val) => ({ browStyle: val })
        )}

      {/* STATION 4: NOSE */}
      {activeStation === 'nose' &&
        renderOptionGrid(
          'Highlighter & Nose Styling',
          'nose',
          SALON_NOSES,
          avatarLook.noseStyle ?? 'softButton',
          (val) => ({ noseStyle: val })
        )}

      {/* STATION 5: LIPS */}
      {activeStation === 'lips' && (
        <div className="space-y-4">
          {showSub('mood') && (
          <section className="space-y-2">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
              Expression Charms
            </h3>
            <div className={salonGridClass}>
              {SALON_EXPRESSIONS.map((exp) => {
                const active = (avatarLook.expression ?? 'smirk') === exp.id;
                return (
                  <BeautyItemCard
                    key={exp.id}
                    name={exp.label}
                    rarity="common"
                    owned
                    wearing={active}
                    showName={showItemNames}
                    density={gridDensity}
                    onClick={() => {
                      soundEngine.playPop();
                      onChangeLook({ ...avatarLook, expression: exp.id });
                    }}
                    art={
                      <BeautyItemIllustration
                        kind="expression"
                        valueKey={exp.id}
                        itemId={`expr_${exp.id}`}
                        itemName={`${exp.label} Expression Charm`}
                        skinTone={avatarLook.skinTone}
                        eyeColor={avatarLook.eyeColor}
                        priority={active}
                        size={artSize}
                      />
                    }
                  />
                );
              })}
            </div>
          </section>
          )}

          {showSub('shapes') &&
            renderOptionGrid(
              'Lip Shapes',
              'lipShape',
              SALON_LIP_SHAPES,
              avatarLook.lipShape ?? 'classicPlush',
              (val) => ({ lipShape: val })
            )}
          {showSub('shades') &&
            renderOptionGrid(
              'Lip Shades',
              'lipBase',
              SALON_LIP_SHADES,
              avatarLook.lipBase ?? 'bare',
              (val) => ({ lipBase: val })
            )}
          {showSub('gloss') &&
            renderOptionGrid(
              'Lip Gloss & Shimmer',
              'lipOverlay',
              SALON_LIP_OVERLAYS,
              avatarLook.lipOverlay ?? 'none',
              (val) => ({ lipOverlay: val })
            )}
        </div>
      )}

      {/* STATION 6: BLUSH & FACE */}
      {activeStation === 'blush' && (
        <div className="space-y-4">
          {showSub('blush') &&
            renderOptionGrid(
              'Blush & Cheeks',
              'blush',
              SALON_BLUSH_STYLES,
              avatarLook.blushStyle ?? 'rosyApple',
              (val) => ({ blushStyle: val })
            )}
          {showSub('art') &&
            renderOptionGrid(
              'Face Art & Freckles',
              'faceArt',
              SALON_FACE_ART,
              avatarLook.faceAccent ?? 'none',
              (val) => ({ faceAccent: val })
            )}
        </div>
      )}

      {/* STATION 7: REALISTIC HAND & NAIL MANICURE STUDIO + SKIN TONES */}
      {activeStation === 'nails' && (
        <NailStudioPanel
          avatarLook={avatarLook}
          ownedSalonItemIds={ownedSalonItemIds}
          gridDensity={gridDensity}
          activeSubSection={subSection}
          onChangeLook={onChangeLook}
          onChangeCameraFocus={onChangeCameraFocus}
          onNavigateToMissions={onNavigateToMissions}
        />
      )}

      {/* STATION 8: GLAM PRESET BOXES */}
      {activeStation === 'presets' && (
        <div className={salonGridClass}>
          {SALON_GLAM_PRESETS.map((preset) => {
            const missingIds = preset.requiredUnlockIds.filter(
              (id) => !isSalonUnlockOwned(id, ownedSalonItemIds)
            );
            const owned = missingIds.length === 0;

            return (
              <BeautyItemCard
                key={preset.id}
                name={preset.name}
                rarity={owned ? 'epic' : 'rare'}
                owned={owned}
                wearing={false}
                categoryTag={owned ? 'Glam Kit' : `${missingIds.length} Left`}
                perkHint={preset.subtitle}
                showName
                density={gridDensity}
                onClick={() => handleApplyPreset(preset)}
                art={
                  <BeautyItemIllustration
                    kind="preset"
                    swatch={preset.accentColor}
                    swatchSecondary="#FCE7F3"
                    itemId={`preset_${preset.id}`}
                    itemName={preset.name}
                    skinTone={avatarLook.skinTone}
                    eyeColor={avatarLook.eyeColor}
                    size={artSize}
                  />
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
