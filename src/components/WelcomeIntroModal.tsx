import React, { useState } from 'react';
import { Archive, ArrowRight, Dices, Gift, Shirt, Sparkles } from 'lucide-react';
import { AvatarLook, EquippedSlots, ItemCategory, OwnedItem, RoomThemeId } from '../game/types';
import { getStudioBackdrop } from '../game/studioBackdrops';
import { getWigById } from '../game/incentivesEngine';
import { soundEngine } from '../game/soundEngine';
import { HighrisePaperDoll } from './HighrisePaperDoll';
import { WigItemIllustration } from './BeautyItemIllustration';

interface WelcomeIntroModalProps {
  initialName: string;
  look: AvatarLook;
  equipped: EquippedSlots;
  inventory: OwnedItem[];
  equippedWigId: string;
  roomTheme: RoomThemeId;
  layerOrder: ItemCategory[];
  catalogVersion: number;
  onChangeLook: (next: AvatarLook) => void;
  onEquipWig?: (wigId: string) => void;
  onChangeTheme: (theme: RoomThemeId) => void;
  onCompleteNaming: (name: string, startTutorial: boolean) => void;
}

const SUGGESTED_NAMES = [
  'Nova',
  'Leo',
  'Kai',
  'Mochi',
  'Milo',
  'Rowan',
  'Sora',
  'Theo',
  'Juno',
  'Ezra',
  'Soren',
  'Cleo',
  'Yuki',
  'Jude',
  'Marlo',
];

const STARTER_HAIR_IDS: string[] = [
  'eboy_curtain',
  'textured_crop',
  'curly_taper',
  'skater_shag',
  'classic_lob',
  'clean_buzz',
];

const QUICK_SKIN_TONES = [
  { label: 'Porcelain', hex: '#FCE5D4' },
  { label: 'Warm Peach', hex: '#F7D9C4' },
  { label: 'Honey', hex: '#E3B48D' },
  { label: 'Caramel', hex: '#C68B5C' },
  { label: 'Chestnut', hex: '#8E5A3C' },
  { label: 'Espresso', hex: '#5D3928' },
];

const QUICK_HAIR_COLORS = [
  { label: 'Espresso', hex: '#4A2C20' },
  { label: 'Jet Noir', hex: '#1F1B24' },
  { label: 'Honey Blonde', hex: '#D9A760' },
  { label: 'Copper', hex: '#B45232' },
  { label: 'Sky Slate', hex: '#475569' },
  { label: 'Sage Teal', hex: '#0F766E' },
];

const QUICK_BACKDROPS: { id: RoomThemeId; label: string; swatch: string }[] = [
  { id: 'color_cream', label: 'Studio Light', swatch: '#EEF2F6' },
  { id: 'color_lavender', label: 'Lavender', swatch: '#E5DCFA' },
  { id: 'color_obsidian', label: 'Obsidian', swatch: '#262330' },
  { id: 'color_midnight', label: 'Midnight', swatch: '#1E2A4A' },
];

export const WelcomeIntroModal: React.FC<WelcomeIntroModalProps> = ({
  initialName,
  look,
  equipped,
  inventory,
  equippedWigId,
  roomTheme,
  layerOrder,
  catalogVersion,
  onChangeLook,
  onEquipWig,
  onChangeTheme,
  onCompleteNaming,
}) => {
  const [step, setStep] = useState<'intro' | 'name'>('intro');
  const [nameInput, setNameInput] = useState<string>(initialName);

  const activeBackdrop = getStudioBackdrop(roomTheme);
  const displayName = nameInput.trim() || 'Your Avatar';

  const handleRandomName = () => {
    soundEngine.playPop();
    const candidates = SUGGESTED_NAMES.filter(
      (n) => n.toLowerCase() !== nameInput.trim().toLowerCase()
    );
    const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? 'Nova';
    setNameInput(pick);
  };

  const handleSubmit = (startTutorial: boolean) => {
    const finalName = nameInput.trim() || 'Nova';
    if (startTutorial) {
      soundEngine.playUpgrade();
    } else {
      soundEngine.playClick();
    }
    onCompleteNaming(finalName, startTutorial);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Curio & Crate"
    >
      <div className="animate-equip-bounce relative flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-ink)] shadow-2xl">
        {/* Top Accent Strip */}
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-panel)] px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--accent)]" />
            <span className="font-display text-sm font-black tracking-tight text-[var(--text-ink)]">
              Curio <span className="text-[var(--accent)]">&amp;</span> Crate
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-6 rounded-full transition-colors ${
                step === 'intro' ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
              }`}
            />
            <span
              className={`h-2 w-6 rounded-full transition-colors ${
                step === 'name' ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
              }`}
            />
          </div>
        </div>

        {step === 'intro' ? (
          <div className="grid min-h-0 flex-1 grid-cols-1 items-center gap-3.5 overflow-y-auto p-4 sm:grid-cols-[190px_1fr] sm:p-5">
            {/* Live Avatar Preview Stage */}
            <div
              data-true-color="true"
              className="item-true-color relative mx-auto flex h-44 w-36 sm:h-56 sm:w-full items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-hairline)] shadow-inner"
              style={
                activeBackdrop.cssBackground
                  ? { background: activeBackdrop.cssBackground }
                  : undefined
              }
            >
              <div className="h-full w-full p-2 pb-6">
                <HighrisePaperDoll
                  look={look}
                  equipped={equipped}
                  inventory={inventory}
                  equippedWigId={equippedWigId}
                  angle="threeQuarter"
                  layerOrder={layerOrder}
                  catalogVersion={catalogVersion}
                />
              </div>
              <div className="absolute inset-x-2 bottom-2 rounded-xl bg-black/60 px-2.5 py-1 text-center backdrop-blur-xs">
                <span className="font-display block text-[11px] font-extrabold text-white">
                  Starter Look
                </span>
              </div>
            </div>

            {/* Editorial Boutique Welcome */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#0F766E]/30 bg-gradient-to-br from-[#0F172A] via-[#134E4A] to-[#0F766E] shadow-sm"
                  aria-hidden="true"
                >
                  <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
                    <path
                      d="M16 3L28 11.5L16 29L4 11.5L16 3Z"
                      stroke="#FDE68A"
                      strokeWidth="1.75"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M9.5 13.5C9.5 10.8 12.4 9 16 9C19.6 9 22.5 10.8 22.5 13.5C22.5 15.8 19.6 17.5 16 17.5V21"
                      stroke="#5EEAD4"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                    />
                    <circle cx="16" cy="23.5" r="1.4" fill="#FDE68A" />
                  </svg>
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-black leading-tight text-[var(--text-ink)]">
                  Your Fashion Studio
                </h1>
              </div>

              <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-muted)]">
                Unbox your first outfits, style your avatar, and curate themed displays.
              </p>

              {/* 3 Visual Gameplay Pillars */}
              <div className="grid grid-cols-3 gap-2">
                <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] p-2.5 text-center">
                  <Gift className="h-5 w-5 text-[var(--accent)]" />
                  <p className="mt-1.5 text-[11px] font-extrabold text-[var(--text-ink)] whitespace-nowrap">
                    Missions
                  </p>
                </div>
                <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] p-2.5 text-center">
                  <Shirt className="h-5 w-5 text-[var(--accent)]" />
                  <p className="mt-1.5 text-[11px] font-extrabold text-[var(--text-ink)] whitespace-nowrap">
                    Dress
                  </p>
                </div>
                <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] p-2.5 text-center">
                  <Archive className="h-5 w-5 text-[var(--accent)]" />
                  <p className="mt-1.5 text-[11px] font-extrabold text-[var(--text-ink)] whitespace-nowrap">
                    Curate
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  setStep('name');
                }}
                className="btn-boutique-primary w-full py-2.5 text-sm"
              >
                <span>Customize Avatar</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit(true);
            }}
            className="grid min-h-0 flex-1 grid-cols-1 items-center gap-3.5 overflow-y-auto p-4 sm:grid-cols-[190px_1fr] sm:p-5"
          >
            {/* Live Updating Avatar Stage */}
            <div className="flex flex-col items-center gap-2">
              <div
                data-true-color="true"
                className="item-true-color relative flex h-44 w-36 sm:h-56 sm:w-full items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-hairline)] shadow-inner"
                style={
                  activeBackdrop.cssBackground
                    ? { background: activeBackdrop.cssBackground }
                    : undefined
                }
              >
                <div className="h-full w-full p-2">
                  <HighrisePaperDoll
                    look={look}
                    equipped={equipped}
                    inventory={inventory}
                    equippedWigId={equippedWigId}
                    angle="threeQuarter"
                    layerOrder={layerOrder}
                    catalogVersion={catalogVersion}
                  />
                </div>
                <div className="absolute inset-x-2 bottom-2 rounded-xl bg-black/60 px-2.5 py-1 text-center backdrop-blur-xs">
                  <span className="font-display block text-xs font-extrabold text-white">
                    {displayName}
                  </span>
                </div>
              </div>

              {/* Quick Light/Dark Stage Swatch */}
              <div className="flex items-center gap-1.5">
                {QUICK_BACKDROPS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    title={bg.label}
                    aria-label={`${bg.label} backdrop`}
                    onClick={() => {
                      soundEngine.playClick();
                      onChangeTheme(bg.id);
                    }}
                    className={`play-icon-btn h-5 w-5 rounded-full border-2 ${
                      roomTheme === bg.id
                        ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                        : 'border-[var(--border-strong)]'
                    }`}
                    style={{ backgroundColor: bg.swatch }}
                  />
                ))}
              </div>
            </div>

            {/* Name Input + Quick Visual Look Tweak */}
            <div className="space-y-3">
              <h2 className="font-display text-xl font-black text-[var(--text-ink)]">
                Name &amp; Style
              </h2>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  autoFocus
                  maxLength={18}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Nova, Milo, Cleo..."
                  aria-label="Avatar name"
                  className="h-10 min-w-0 flex-1 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-panel)] px-3.5 text-sm font-bold text-[var(--text-ink)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleRandomName}
                  title="Random name"
                  aria-label="Suggest a random avatar name"
                  className="btn-boutique-secondary h-10 px-3"
                >
                  <Dices className="h-4 w-4 text-[var(--accent)]" />
                </button>
              </div>

              {/* Quick Skin, Hair Color & Visual Haircut Picker */}
              <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">Skin</span>
                  <div className="flex items-center gap-1.5">
                    {QUICK_SKIN_TONES.map((tone) => (
                      <button
                        key={tone.hex}
                        type="button"
                        title={tone.label}
                        aria-label={`Skin tone ${tone.label}`}
                        onClick={() => {
                          soundEngine.playClick();
                          onChangeLook({ ...look, skinTone: tone.hex });
                        }}
                        className={`play-icon-btn h-5 w-5 rounded-full border-2 ${
                          look.skinTone.toLowerCase() === tone.hex.toLowerCase()
                            ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                            : 'border-white/70'
                        }`}
                        style={{ backgroundColor: tone.hex }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">Shade</span>
                  <div className="flex items-center gap-1.5">
                    {QUICK_HAIR_COLORS.map((hair) => (
                      <button
                        key={hair.hex}
                        type="button"
                        title={hair.label}
                        aria-label={`Hair color ${hair.label}`}
                        onClick={() => {
                          soundEngine.playClick();
                          onChangeLook({ ...look, hairColor: hair.hex });
                        }}
                        className={`play-icon-btn h-5 w-5 rounded-full border-2 ${
                          look.hairColor.toLowerCase() === hair.hex.toLowerCase()
                            ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                            : 'border-white/70'
                        }`}
                        style={{ backgroundColor: hair.hex }}
                      />
                    ))}
                  </div>
                </div>

                {onEquipWig && (
                  <div className="space-y-1 pt-0.5">
                    <span className="block text-[11px] font-bold text-[var(--text-muted)]">
                      Hair
                    </span>
                    <div className="grid grid-cols-6 gap-1" role="radiogroup" aria-label="Starting haircut">
                    {STARTER_HAIR_IDS.map((wigId) => {
                      const wig = getWigById(wigId);
                      const active = equippedWigId === wigId;
                      return (
                        <button
                          key={wigId}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          title={wig.name}
                          aria-label={wig.name}
                          onClick={() => {
                            soundEngine.playClick();
                            onEquipWig(wigId);
                          }}
                          className={`flex items-center justify-center rounded-xl border p-0.5 transition-all cursor-pointer ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent)]/15 ring-2 ring-[var(--accent)]/35 scale-[1.04]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--accent)]/60'
                          }`}
                        >
                          <WigItemIllustration
                            wig={wig}
                            color={look.hairColor}
                            size={38}
                            priority
                          />
                        </button>
                      );
                    })}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1 pt-0.5">
                <button type="submit" className="btn-boutique-primary w-full py-2.5 text-sm">
                  <span>Start Studio</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmit(false)}
                  className="w-full py-1 text-center text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-ink)]"
                >
                  Skip tour
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
