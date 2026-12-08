import React from 'react';
import { Check, Lock } from 'lucide-react';
import {
  isSalonUnlockOwned,
  SALON_NAILS,
  SALON_SKIN_TONES,
} from '../game/salonCatalog';
import { RARITY_META } from '../game/itemEngine';
import { AvatarLook, NailShapeId, NailStyleId } from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { BeautyItemIllustration } from './BeautyItemIllustration';
import type { AvatarCameraFocus } from './Avatar3DStage';
import type { GridDensity } from './GridSizeToggle';

interface NailStudioPanelProps {
  avatarLook: AvatarLook;
  ownedSalonItemIds: string[];
  gridDensity?: GridDensity;
  activeSubSection?: string;
  onChangeLook: (next: AvatarLook) => void;
  onChangeCameraFocus?: (focus: AvatarCameraFocus) => void;
  onNavigateToMissions?: () => void;
}

const NAIL_SHAPES: { id: NailShapeId; label: string }[] = [
  { id: 'short', label: 'Short' },
  { id: 'almond', label: 'Almond' },
  { id: 'coffin', label: 'Coffin' },
  { id: 'stiletto', label: 'Stiletto' },
];

/**
 * Highrise-style Nails & Complexion selector:
 * Automatically frames the avatar's manicured hands when styling nails,
 * and shows the full complexion when picking skin tones.
 */
export const NailStudioPanel: React.FC<NailStudioPanelProps> = ({
  avatarLook,
  ownedSalonItemIds,
  gridDensity = 'md',
  activeSubSection = 'all',
  onChangeLook,
  onChangeCameraFocus,
  onNavigateToMissions,
}) => {
  const skin = avatarLook.skinTone || '#F7D9C4';
  const activeStyle: NailStyleId = avatarLook.nailStyle ?? 'natural';
  const activeShape: NailShapeId = avatarLook.nailShape ?? 'almond';
  const activeLabel = SALON_NAILS.find((n) => n.value === activeStyle)?.label ?? 'Clean Sheer';

  const showManicure = activeSubSection === 'all' || activeSubSection === 'manicure';
  const showSkin = activeSubSection === 'all' || activeSubSection === 'skin';

  const nailGridClass =
    gridDensity === 'lg'
      ? 'grid grid-cols-2 gap-2.5 sm:grid-cols-3'
      : gridDensity === 'sm'
        ? 'grid grid-cols-4 gap-1.5 sm:grid-cols-5'
        : 'grid grid-cols-3 gap-2 sm:grid-cols-4';
  const nailStageHeight =
    gridDensity === 'lg' ? 'h-24' : gridDensity === 'sm' ? 'h-14' : 'h-20';
  const nailArtSize = gridDensity === 'lg' ? 84 : gridDensity === 'sm' ? 48 : 70;

  return (
    <div className="space-y-3.5">
      {showManicure && (
        <>
          {/* Compact Nail Shape Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2">
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-soft)] p-0.5">
              {NAIL_SHAPES.map((shape) => {
                const selected = activeShape === shape.id;
                return (
                  <button
                    key={shape.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onChangeLook({ ...avatarLook, nailShape: shape.id });
                      onChangeCameraFocus?.('hands');
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                      selected
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                    }`}
                  >
                    {shape.label}
                  </button>
                );
              })}
            </div>

            <span className="text-[11px] font-bold text-[var(--text-muted)] truncate">
              {activeLabel}
            </span>
          </div>

          {/* Manicure Styles Grid */}
          <section className="space-y-2">
            <div className={nailGridClass}>
              {SALON_NAILS.map((nail) => {
                const owned = isSalonUnlockOwned(nail.unlockId, ownedSalonItemIds);
                const active = activeStyle === nail.value;
                const meta = RARITY_META[nail.rarity];

                return (
                  <button
                    key={nail.unlockId}
                    type="button"
                    onClick={() => {
                      if (!owned) {
                        soundEngine.playClick();
                        onNavigateToMissions?.();
                        return;
                      }
                      soundEngine.playPop();
                      onChangeLook({ ...avatarLook, nailStyle: nail.value });
                      onChangeCameraFocus?.('hands');
                    }}
                    title={`${nail.label}${!owned ? ' · Unlock in Missions' : ''}`}
                    data-info-title={nail.label}
                    data-info-series="Salon Glam"
                    data-info-badge={`${meta.label} · Nails`}
                    data-info-meta={owned ? (active ? 'Wearing' : 'Owned') : 'Locked · Mission Drop'}
                    data-info-body={
                      nail.description ||
                      `${nail.label} manicure applied directly on your avatar's hands.`
                    }
                    className={`play-item-tile relative flex flex-col items-center rounded-2xl border ${
                      gridDensity === 'sm' ? 'p-1' : 'p-1.5'
                    } text-center transition-all cursor-pointer ${
                      active
                        ? 'border-[#2F7D5C] bg-[var(--bg-card)] ring-1 ring-[#2F7D5C]/40'
                        : owned
                          ? 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--accent)]/65'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-panel)] hover:border-[var(--accent)]/60'
                    }`}
                  >
                    {active && (
                      <span className="absolute left-1.5 top-1.5 z-20 flex h-4 w-4 items-center justify-center rounded-full bg-[#2F7D5C] text-white">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                    {!owned && (
                      <span
                        className="absolute right-1.5 top-1.5 z-20 flex h-4 w-4 items-center justify-center rounded-full text-white"
                        style={{ backgroundColor: meta.silhouetteStroke }}
                      >
                        <Lock className="h-2.5 w-2.5" />
                      </span>
                    )}

                    <div
                      className={`flex ${nailStageHeight} w-full items-center justify-center rounded-xl overflow-hidden`}
                      style={{
                        backgroundColor: owned ? meta.softBg : meta.mutedBg,
                        borderBottom: `2.5px solid ${owned ? meta.borderColor : meta.mutedBorder}`,
                      }}
                    >
                      <div className={owned ? '' : 'saturate-[0.34] contrast-[0.92] opacity-75'}>
                        <BeautyItemIllustration
                          kind="nail"
                          swatch={nail.swatch}
                          swatchSecondary={nail.swatchSecondary}
                          valueKey={nail.value}
                          itemId={nail.unlockId}
                          itemName={nail.label}
                          skinTone={skin}
                          size={nailArtSize}
                        />
                      </div>
                    </div>

                    <span
                      className={`mt-1 w-full truncate font-display text-[10px] font-bold ${
                        owned ? 'text-[var(--text-ink)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {nail.label}
                    </span>
                    <div className="mt-0.5 flex w-full items-center justify-between px-0.5">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: owned ? meta.color : meta.mutedColor }}
                      />
                      <span
                        className="text-[9px] font-bold"
                        style={{ color: owned ? '#2F7D5C' : meta.mutedColor }}
                      >
                        {active ? 'On' : !owned ? meta.label : ''}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* Complexion Tone Selector */}
      {showSkin && (
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-display text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Complexion Tone
            </span>
            <span className="text-[10px] font-bold text-[var(--text-ink)]">
              {SALON_SKIN_TONES.find(
                (s) => s.hex.toLowerCase() === skin.toLowerCase()
              )?.label ?? 'Custom'}
            </span>
          </div>
          <div
            className={
              gridDensity === 'lg'
                ? 'grid grid-cols-4 gap-2'
                : gridDensity === 'sm'
                  ? 'grid grid-cols-6 gap-1.5'
                  : 'grid grid-cols-5 gap-2'
            }
          >
            {SALON_SKIN_TONES.map((st) => {
              const active = skin.toLowerCase() === st.hex.toLowerCase();
              return (
                <button
                  key={st.hex}
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    onChangeLook({ ...avatarLook, skinTone: st.hex });
                    onChangeCameraFocus?.('full');
                  }}
                  title={st.label}
                  aria-label={st.label}
                  data-info-title={st.label}
                  data-info-series="Salon Glam"
                  data-info-badge="Complexion Tone"
                  data-info-body="Applies this complexion tone across your avatar's face, body, and hands."
                  className={`relative flex flex-col items-center rounded-xl border p-1 transition-all cursor-pointer ${
                    active
                      ? 'border-[#2F7D5C] bg-[var(--accent-soft)]/50 ring-1 ring-[#2F7D5C]/35'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-panel)] hover:border-[var(--accent)]/60'
                  }`}
                >
                  {active && (
                    <span className="absolute left-1 top-1 z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#2F7D5C] text-white">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                  <BeautyItemIllustration
                    kind="skinTone"
                    swatch={st.hex}
                    itemId={`nail_skin_${st.hex.replace('#', '')}`}
                    itemName={st.label}
                    size={gridDensity === 'lg' ? 54 : gridDensity === 'sm' ? 36 : 44}
                  />
                  <span className="mt-0.5 w-full truncate text-[9px] font-bold text-[var(--text-muted)]">
                    {st.label.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
