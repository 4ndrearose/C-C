import React, { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Lock,
  Palette,
  RotateCcw,
  Scissors,
  Shirt,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  getCatalogItem,
  RARITY_META,
} from '../game/itemEngine';
import {
  CUSTOM_DYE_SWATCHES,
  FABRIC_STAMPS,
} from '../game/fashionSystems';
import { CRAFT_TRIMS } from '../game/makerSkillsEngine';
import { isStudioFeatureUnlocked, STUDIO_FEATURE_UNLOCKS } from '../game/missionsEngine';
import { soundEngine } from '../game/soundEngine';
import {
  CraftTrimId,
  FabricStampId,
  ItemCategory,
  OwnedItem,
} from '../game/types';
import { HighriseItemBlueprint } from '../services/spriteGenerator';
import { AtelierDesignerPanel } from './AtelierDesignerPanel';
import { ItemIllustration } from './ItemIllustration';

interface DesignStudioViewProps {
  inventory: OwnedItem[];
  equippedIds: Set<string>;
  studioLevel?: number;
  onRestyleItem: (
    instanceId: string,
    patch: {
      customDyeHex?: string | undefined;
      fabricStamp?: FabricStampId;
      craftTrim?: CraftTrimId;
    }
  ) => void;
  onEquipItem: (instanceId: string) => void;
  onAddToCurate: (instanceId: string) => void;
  onMintCustomBlueprint: (blueprint: HighriseItemBlueprint, catalogId: string) => void;
}

const RESTYLABLE_CATEGORIES: ItemCategory[] = [
  'top',
  'bottom',
  'fullBody',
  'shoes',
  'hat',
  'eyewear',
  'bag',
  'jewelry',
  'plushie',
  'aura',
];

export const DesignStudioView: React.FC<DesignStudioViewProps> = ({
  inventory,
  equippedIds,
  studioLevel = 7,
  onRestyleItem,
  onEquipItem,
  onAddToCurate,
  onMintCustomBlueprint,
}) => {
  const customDesignerUnlocked = isStudioFeatureUnlocked('customDesigner', studioLevel);
  const [subTab, setSubTab] = useState<'restyle' | 'create'>('restyle');
  const [catFilter, setCatFilter] = useState<'all' | ItemCategory>('all');
  const [savedFeedback, setSavedFeedback] = useState(false);

  const restylableItems = useMemo(() => {
    return inventory.filter((owned) => {
      const cat = getCatalogItem(owned.catalogId);
      if (cat.isDisplayOnly || cat.salonRef) return false;
      if (!RESTYLABLE_CATEGORIES.includes(cat.category)) return false;
      if (catFilter !== 'all' && cat.category !== catFilter) return false;
      return true;
    });
  }, [inventory, catFilter]);

  const [selectedId, setSelectedId] = useState<string | null>(() => restylableItems[0]?.instanceId ?? null);

  const selectedOwned = useMemo(() => {
    if (selectedId) {
      const found = inventory.find((it) => it.instanceId === selectedId);
      if (found) return found;
    }
    return restylableItems[0] ?? null;
  }, [inventory, restylableItems, selectedId]);

  const selectedCatalog = selectedOwned ? getCatalogItem(selectedOwned.catalogId) : null;

  const [draftDye, setDraftDye] = useState<string | undefined>(
    selectedOwned?.customDyeHex ?? undefined
  );
  const [draftStamp, setDraftStamp] = useState<FabricStampId>(selectedOwned?.fabricStamp ?? 'none');
  const [draftTrim, setDraftTrim] = useState<CraftTrimId>(selectedOwned?.craftTrim ?? 'none');

  const handleSelectItem = (item: OwnedItem) => {
    soundEngine.playClick();
    setSelectedId(item.instanceId);
    setDraftDye(item.customDyeHex ?? undefined);
    setDraftStamp(item.fabricStamp ?? 'none');
    setDraftTrim(item.craftTrim ?? 'none');
    setSavedFeedback(false);
  };

  const handleSaveRestyle = () => {
    if (!selectedOwned) return;
    soundEngine.playPop();
    onRestyleItem(selectedOwned.instanceId, {
      customDyeHex: draftDye,
      fabricStamp: draftStamp,
      craftTrim: draftTrim,
    });
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1800);
  };

  const handleResetOriginal = () => {
    soundEngine.playClick();
    setDraftDye(undefined);
    setDraftStamp('none');
    setDraftTrim('none');
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Studio Header & Mode Switch */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
            Free Atelier Workshop
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-0.5">
            Design &amp; Restyle Studio
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Turn duplicate pieces into one-of-a-kind colorways with custom dyes, stamps, and trims{customDesignerUnlocked ? ', or draft brand-new 4-angle garments' : ''}.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] self-start shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSubTab('restyle');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              subTab === 'restyle'
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            Dye &amp; Trim Studio
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSubTab('create');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              subTab === 'create'
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                : !customDesignerUnlocked
                  ? 'text-[var(--text-muted)] opacity-65 hover:opacity-100'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {customDesignerUnlocked ? <Wand2 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            Garment Designer
            {!customDesignerUnlocked && (
              <span className="rounded bg-[var(--bg-card)] px-1 py-0.5 font-mono text-[9px] font-black text-[var(--text-muted)]">
                Lv.{STUDIO_FEATURE_UNLOCKS.customDesigner}
              </span>
            )}
          </button>
        </div>
      </section>

      {subTab === 'create' ? (
        customDesignerUnlocked ? (
          <AtelierDesignerPanel onMintCustomBlueprint={onMintCustomBlueprint} />
        ) : (
          <section className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] p-6 shadow-sm text-center space-y-3">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--accent)]">
              <Lock className="w-5 h-5" />
            </span>
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[var(--accent)]">
                Reveals at Studio Lv.{STUDIO_FEATURE_UNLOCKS.customDesigner}
              </p>
              <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                Custom Garment Designer
              </h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Keep restyling pieces in Dye &amp; Trim Studio and completing briefs to reach Studio Lv.{STUDIO_FEATURE_UNLOCKS.customDesigner} and unlock full 4-angle custom garment drafting.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSubTab('restyle');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-95 cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5" />
              Back to Dye &amp; Trim Studio
            </button>
          </section>
        )
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Closet Garment Picker */}
          <div className="lg:col-span-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Pick a Piece to Customize
              </h2>
              <span className="text-xs font-mono text-[var(--text-muted)]">
                {restylableItems.length} pieces
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'top', label: 'Tops' },
                  { id: 'fullBody', label: 'Dresses' },
                  { id: 'bottom', label: 'Bottoms' },
                  { id: 'shoes', label: 'Shoes' },
                  { id: 'hat', label: 'Hats' },
                  { id: 'bag', label: 'Bags' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setCatFilter(c.id);
                  }}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                    catFilter === c.id
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 gap-2 max-h-[520px] overflow-y-auto pr-1">
              {restylableItems.map((owned) => {
                const cat = getCatalogItem(owned.catalogId);
                const isSelected = selectedOwned?.instanceId === owned.instanceId;
                const isCustomized =
                  Boolean(owned.customDyeHex) ||
                  (owned.fabricStamp && owned.fabricStamp !== 'none') ||
                  (owned.craftTrim && owned.craftTrim !== 'none');

                return (
                  <button
                    key={owned.instanceId}
                    type="button"
                    onClick={() => handleSelectItem(owned)}
                    className={`rounded-2xl border p-2 text-left transition-all cursor-pointer relative ${
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]/40 ring-1 ring-[var(--accent)]/30'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="aspect-square flex items-center justify-center">
                      <ItemIllustration
                        item={cat}
                        size={74}
                        owned={owned}
                      />
                    </div>
                    <p className="text-[11px] font-bold text-[var(--text-primary)] truncate mt-1">
                      {cat.name}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)] truncate">
                      {CATEGORY_LABELS[cat.category]}
                      {isCustomized ? ' · Custom' : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Live Customization Bench */}
          <div className="lg:col-span-7 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-sm space-y-5">
            {selectedOwned && selectedCatalog ? (
              <>
                <div className="flex flex-col sm:flex-row items-center gap-5 pb-4 border-b border-[var(--border-subtle)]">
                  <div className="w-40 h-40 rounded-3xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0 relative">
                    <ItemIllustration
                      item={selectedCatalog}
                      size={136}
                      owned={{
                        ...selectedOwned,
                        customDyeHex: draftDye,
                        fabricStamp: draftStamp,
                        craftTrim: draftTrim,
                      }}
                    />
                  </div>

                  <div className="flex-1 min-w-0 text-center sm:text-left">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      {RARITY_META[selectedCatalog.rarity].label} · {CATEGORY_LABELS[selectedCatalog.category]}
                    </p>
                    <h3 className="font-display text-xl font-bold text-[var(--text-primary)] mt-0.5">
                      {selectedCatalog.name}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                      {selectedCatalog.flavorNote}
                    </p>

                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-3.5">
                      <button
                        type="button"
                        onClick={handleSaveRestyle}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold shadow-sm hover:opacity-95 cursor-pointer"
                      >
                        {savedFeedback ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Restyle Saved!
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            Save Custom Restyle
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onEquipItem(selectedOwned.instanceId);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        <Shirt className="w-3.5 h-3.5" />
                        {equippedIds.has(selectedOwned.instanceId) ? 'Wearing' : 'Wear Now'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onAddToCurate(selectedOwned.instanceId);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        Curate
                      </button>

                      <button
                        type="button"
                        onClick={handleResetOriginal}
                        title="Reset to original colorway"
                        className="p-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* 1. Custom Color Dye */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      1. Color Dye Palette
                    </h4>
                    {draftDye && (
                      <button
                        type="button"
                        onClick={() => setDraftDye(undefined)}
                        className="text-[11px] font-bold text-[var(--accent)] hover:underline cursor-pointer"
                      >
                        Clear Dye
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setDraftDye(undefined);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                        !draftDye
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      Original
                    </button>
                    {CUSTOM_DYE_SWATCHES.map((sw) => {
                      const active = draftDye === sw.hex;
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.name}
                          onClick={() => {
                            soundEngine.playClick();
                            setDraftDye(sw.hex);
                          }}
                          className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer flex items-center justify-center ${
                            active ? 'scale-110 border-[var(--text-primary)] shadow-sm' : 'border-white/80 hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        >
                          {active && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                        </button>
                      );
                    })}
                    <label
                      title="Pick any custom color"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-secondary)] cursor-pointer hover:text-[var(--text-primary)]"
                    >
                      <span>Custom</span>
                      <input
                        type="color"
                        value={draftDye ?? '#C85A82'}
                        onChange={(e) => setDraftDye(e.target.value)}
                        className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                      />
                    </label>
                  </div>
                </div>

                {/* 2. Fabric Patterns */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    2. Couture Fabric Print
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setDraftStamp('none');
                      }}
                      className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        draftStamp === 'none'
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]/40'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <p className="text-xs font-bold text-[var(--text-primary)]">Solid Weave</p>
                      <p className="text-[10px] text-[var(--text-muted)]">No extra pattern</p>
                    </button>
                    {FABRIC_STAMPS.map((st) => {
                      const active = draftStamp === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setDraftStamp(st.id);
                          }}
                          className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]/40'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <span
                            className="w-8 h-8 rounded-xl border border-black/10 shrink-0"
                            style={{ background: st.previewCss }}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                              {st.name}
                            </p>
                            <p className="text-[10px] text-[var(--text-muted)] truncate">
                              Free Atelier Print
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Artisan Trims */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    3. Artisan Hem &amp; Trim
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setDraftTrim('none');
                      }}
                      className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        draftTrim === 'none'
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]/40'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <p className="text-xs font-bold text-[var(--text-primary)]">Clean Hem</p>
                      <p className="text-[10px] text-[var(--text-muted)]">No trim added</p>
                    </button>
                    {CRAFT_TRIMS.map((tr) => {
                      const active = draftTrim === tr.id;
                      return (
                        <button
                          key={tr.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setDraftTrim(tr.id);
                          }}
                          className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]/40'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <span
                            className="w-7 h-7 rounded-xl flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: tr.accentColor }}
                          >
                            <Scissors className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                              {tr.shortLabel}
                            </p>
                            <p className="text-[10px] text-[var(--text-muted)] truncate">
                              {tr.name}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
                Complete a Mission Pack to collect garments you can dye and restyle!
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
