import React, { useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Layers,
  Loader2,
  Palette,
  Shirt,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  HighriseItemBlueprint,
  processCustomBlueprintSheet,
  SpriteAngle,
  SpriteViewMap,
} from '../services/spriteGenerator';
import {
  getMasterCatalogFashionPresets,
  mapBlueprintSlotToItemCategory,
} from '../game/highriseLayerEngine';
import {
  getSlotViewport,
  pickOptimalDualChroma,
  renderPaperDollTemplateBase64,
} from '../game/paperdollTemplate';
import { soundEngine } from '../game/soundEngine';
import { useDisplayPrefs } from '../context/DisplayPrefsContext';

interface SavedBlueprintEntry {
  spriteKey: string;
  itemId: string;
  itemName: string;
  slot: string;
  appCategory: string;
  blueprint: HighriseItemBlueprint | null;
  hasAllViews: boolean;
  views?: Record<SpriteAngle, string>;
  createdAt: number;
}

interface AtelierDesignerPanelProps {
  onMintCustomBlueprint: (blueprint: HighriseItemBlueprint, catalogId: string) => void;
}

const SLOT_OPTIONS: { value: string; label: string }[] = [
  { value: 'auto', label: 'Auto Slot' },
  { value: 'shirt', label: 'Top' },
  { value: 'dress', label: 'Dress' },
  { value: 'fullsuit', label: 'Fullsuit' },
  { value: 'pants', label: 'Pants' },
  { value: 'skirt', label: 'Skirt' },
  { value: 'hat', label: 'Hat' },
  { value: 'shoes', label: 'Shoes' },
  { value: 'bag', label: 'Bag' },
  { value: 'plushie', label: 'Plushie' },
  { value: 'aura', label: 'Aura' },
];

const MASTER_FASHION_PRESETS = getMasterCatalogFashionPresets();

const DEFAULT_FEATURED_IDS = new Set([
  'shirt-boxy_workwear_chore_jacket',
  'shirt-oversized_graphic_hoodie',
  'pants-baggy_cargo_pants',
  'fullsuit-oversized_utility_jumpsuit',
  'hat-fisherman_ribbed_watch_cap',
  'shoes-chunky_lug_chelsea_boots',
  'bag-minimalist_crossbody_sling_chain',
  'plushie-sleepy_boba_plushie',
  'aura-monochrome_orbital_rings',
]);

const VIEW_CARDS: { angle: SpriteAngle; label: string }[] = [
  { angle: 'threeQuarter', label: '3/4' },
  { angle: 'front', label: 'Front' },
  { angle: 'side', label: 'Side' },
  { angle: 'back', label: 'Back' },
];

export const AtelierDesignerPanel: React.FC<AtelierDesignerPanelProps> = ({
  onMintCustomBlueprint,
}) => {
  const { showDetailText } = useDisplayPrefs();
  const [idea, setIdea] = useState('');
  const [preferredSlot, setPreferredSlot] = useState('auto');
  const [isGenerating, setIsGenerating] = useState(false);
  const [stageText, setStageText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeBlueprint, setActiveBlueprint] = useState<HighriseItemBlueprint | null>(null);
  const [activeCatalogId, setActiveCatalogId] = useState<string | null>(null);
  const [activeViews, setActiveViews] = useState<SpriteViewMap | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [mintedId, setMintedId] = useState<string | null>(null);

  const [savedBlueprints, setSavedBlueprints] = useState<SavedBlueprintEntry[]>([]);

  const loadSavedBlueprints = async () => {
    try {
      const res = await fetch('/api/atelier/blueprints');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.blueprints)) {
        setSavedBlueprints(data.blueprints);
      }
    } catch {
      // Non-fatal
    }
  };

  useEffect(() => {
    void loadSavedBlueprints();
  }, []);

  const handleDesignItem = async (customIdea?: string, customSlot?: string) => {
    const promptIdea = (customIdea ?? idea).trim();
    const targetSlot = customSlot ?? preferredSlot;
    if (promptIdea.length < 2 || isGenerating) return;

    soundEngine.playClick();
    setIsGenerating(true);
    setErrorMsg(null);
    setMintedId(null);
    setStageText('Drafting pattern & 4-angle couture turnaround...');

    try {
      const slotToCategory: Record<string, string | undefined> = {
        shirt: 'top',
        pants: 'bottom',
        skirt: 'bottom',
        dress: 'fullBody',
        fullsuit: 'fullBody',
        hat: 'hat',
        shoes: 'shoes',
        bag: 'bag',
        plushie: 'plushie',
        aura: 'aura',
      };
      const templateViewportCategory = slotToCategory[targetSlot];
      const chromaPlan = pickOptimalDualChroma({ itemName: promptIdea });
      let templatePngBase64: string | undefined;
      try {
        templatePngBase64 = await renderPaperDollTemplateBase64(chromaPlan, templateViewportCategory);
      } catch {
        templatePngBase64 = undefined;
      }

      const res = await fetch('/api/atelier/design-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: promptIdea,
          preferredSlot: targetSlot,
          generateSheet: true,
          templatePngBase64,
          bgChromaName: chromaPlan.bg.name,
          bodyChromaName: chromaPlan.body.name,
          slotFraming: templateViewportCategory
            ? getSlotViewport(templateViewportCategory).framingDescription
            : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not design item blueprint.');
      }

      const bp = data.blueprint as HighriseItemBlueprint;
      const catalogId = String(data.catalogId || bp.item_id);
      setActiveBlueprint(bp);
      setActiveCatalogId(catalogId);

      if (data.hasAllViews && data.views) {
        setActiveViews(data.views as SpriteViewMap);
      } else if (data.sheetUrl && data.spriteKey) {
        setStageText('Slicing 4 transparent turnaround views...');
        const resolvedCategory =
          templateViewportCategory ?? mapBlueprintSlotToItemCategory(bp.slot);
        const sliced = await processCustomBlueprintSheet(
          data.spriteKey,
          data.sheetUrl,
          templatePngBase64 ? chromaPlan : undefined,
          resolvedCategory
        );
        if (sliced) {
          setActiveViews(sliced);
        }
      }

      soundEngine.playForge();
      void loadSavedBlueprints();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Design failed.');
    } finally {
      setIsGenerating(false);
      setStageText('');
    }
  };

  const handleCopyJson = () => {
    if (!activeBlueprint) return;
    void navigator.clipboard?.writeText(JSON.stringify(activeBlueprint, null, 2));
    setCopiedJson(true);
    soundEngine.playPop();
    window.setTimeout(() => setCopiedJson(false), 1800);
  };

  const handleWearBlueprint = (bp: HighriseItemBlueprint, catalogId: string) => {
    soundEngine.playForge();
    onMintCustomBlueprint(bp, catalogId);
    setMintedId(catalogId);
  };

  const planes = activeBlueprint?.lighting_and_material.shading_planes;

  return (
    <div className="space-y-5">
      <section className="cel-panel-cutting-mat p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">
              Custom Garment Designer
            </h2>
            {showDetailText && (
              <p className="text-xs text-[var(--text-muted)]">
                Describe any wearable piece to paint a permanent 4-angle cutout you can wear right away.
              </p>
            )}
          </div>
          <span className="rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent)]">
            4-View Turnaround
          </span>
        </div>

        {/* Master Catalog Inspiration Chips (filtered by selected slot) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(preferredSlot === 'auto'
            ? MASTER_FASHION_PRESETS.filter((p) => DEFAULT_FEATURED_IDS.has(p.itemId))
            : MASTER_FASHION_PRESETS.filter((p) => p.slot === preferredSlot)
          ).map((preset) => (
            <button
              key={preset.itemId}
              type="button"
              disabled={isGenerating}
              onClick={() => {
                soundEngine.playClick();
                setIdea(preset.idea);
                setPreferredSlot(preset.slot);
              }}
              className="btn-boutique-secondary px-2.5 py-1 text-[11px]"
              title={`z:${preset.zOrder} • ${preset.geometricPrimitive} • ${preset.material}`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Input & Slot Selector */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_140px_auto]">
          <input
            type="text"
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleDesignItem();
            }}
            placeholder='Describe your dream piece...'
            disabled={isGenerating}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3.5 py-2.5 text-sm font-medium text-[var(--text-ink)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
          <select
            value={preferredSlot}
            onChange={(e) => setPreferredSlot(e.target.value)}
            disabled={isGenerating}
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-2.5 text-xs font-bold text-[var(--text-ink)] focus:outline-none"
          >
            {SLOT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={isGenerating || idea.trim().length < 2}
            onClick={() => void handleDesignItem()}
            className="btn-boutique-primary px-4 py-2.5 text-xs"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Painting...</span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                <span>Create</span>
              </>
            )}
          </button>
        </div>

        {isGenerating && stageText && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--accent)]">
            <Sparkles className="h-4 w-4 animate-pulse shrink-0" />
            <span>{stageText}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-[var(--danger)]/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-[var(--danger)]">
            {errorMsg}
          </div>
        )}
      </section>

      {activeBlueprint && activeCatalogId && (
        <section className="cartoon-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-lg font-bold text-[var(--text-ink)]">
                  {activeBlueprint.item_name}
                </h3>
                <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--accent)]">
                  {activeBlueprint.slot}
                </span>
              </div>
              {showDetailText && (
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {activeBlueprint.silhouette_and_perspective.elliptical_wrap_notes}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {showDetailText && (
                <button
                  type="button"
                  onClick={() => setShowRawJson((v) => !v)}
                  className="btn-boutique-secondary px-3 py-1.5 text-xs"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>{showRawJson ? 'Hide JSON' : 'JSON'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleWearBlueprint(activeBlueprint, activeCatalogId)}
                className={`px-4 py-2 text-xs ${
                  mintedId === activeCatalogId ? 'btn-boutique-success' : 'btn-boutique-primary'
                }`}
              >
                {mintedId === activeCatalogId ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Equipped!</span>
                  </>
                ) : (
                  <>
                    <Shirt className="h-4 w-4" />
                    <span>Wear Now</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {activeViews && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {VIEW_CARDS.map(({ angle, label }) => (
                <div
                  key={angle}
                  className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)]"
                >
                  <div
                    data-true-color="true"
                    className="item-true-color boutique-pedestal flex aspect-square items-center justify-center p-3"
                  >
                    <img
                      src={activeViews[angle]}
                      alt={`${activeBlueprint.item_name} — ${label}`}
                      className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(30,26,29,0.2)]"
                    />
                  </div>
                  <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-soft)] px-2.5 py-1 text-center text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                    {label}
                  </div>
                </div>
              ))}
            </div>
          )}

          {showDetailText && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]">
                  <Layers className="h-3.5 w-3.5" />
                  <span>Perspective &amp; Z-Stack</span>
                </div>
                <div className="text-xs font-medium text-[var(--text-ink)] space-y-1">
                  <div>
                    <span className="text-[var(--text-muted)]">Layer:</span>{' '}
                    <span className="font-mono font-bold">{activeBlueprint.z_index_layer}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Primitive:</span>{' '}
                    <span className="font-mono font-bold">
                      {activeBlueprint.silhouette_and_perspective.geometric_primitive}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]">
                  <Palette className="h-3.5 w-3.5" />
                  <span>Shading ({activeBlueprint.lighting_and_material.discrete_tone_count} Tones)</span>
                </div>
                <div className="text-xs font-medium text-[var(--text-ink)]">
                  <span className="text-[var(--text-muted)]">Material:</span>{' '}
                  <span className="font-mono font-bold">
                    {activeBlueprint.lighting_and_material.material_type}
                  </span>
                </div>
                {planes && (
                  <div className="flex items-center gap-2 pt-0.5">
                    {[
                      { label: 'Highlight', hex: planes.highlight_hex },
                      { label: 'Base', hex: planes.base_hex },
                      { label: 'Shadow', hex: planes.shadow_hex },
                    ].map((sw) => (
                      <span
                        key={sw.label}
                        className="h-5 w-5 rounded-md border border-[var(--border-hairline)]"
                        style={{ backgroundColor: sw.hex }}
                        title={`${sw.label}: ${sw.hex}`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Pipeline</span>
                </div>
                <div className="text-xs font-medium text-[var(--text-ink)] space-y-1">
                  <div>
                    <span className="text-[var(--text-muted)]">Mode:</span>{' '}
                    <span className="font-mono font-bold">{activeBlueprint.color_pipeline.mode}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Companion:</span>{' '}
                    <span className="font-mono font-bold">
                      {activeBlueprint.validation_checks.requires_companion_slot}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {showRawJson && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[#1A1418] p-3.5 text-[#FAF8F5]">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold text-[#F5D38E]">
                  Highrise Blueprint JSON
                </span>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/20"
                >
                  {copiedJson ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedJson ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="max-h-72 overflow-auto font-mono text-[11px] leading-relaxed text-[#E5E7EB]">
                {JSON.stringify(activeBlueprint, null, 2)}
              </pre>
            </div>
          )}
        </section>
      )}

      {savedBlueprints.length > 0 && (
        <section className="cartoon-card p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
            Saved Designs ({savedBlueprints.length})
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedBlueprints.map((entry) => (
              <div
                key={entry.spriteKey}
                className="flex items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3"
              >
                <div
                  data-true-color="true"
                  className="item-true-color boutique-pedestal h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[var(--border-hairline)] p-1"
                >
                  {entry.views?.threeQuarter || entry.views?.front ? (
                    <img
                      src={entry.views.threeQuarter || entry.views.front}
                      alt={entry.itemName}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
                      <Wand2 className="h-5 w-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-[var(--text-ink)]">
                    {entry.itemName}
                  </div>
                  <div className="font-mono text-[10px] font-semibold text-[var(--accent)]">
                    {entry.slot}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {entry.blueprint && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setActiveBlueprint(entry.blueprint);
                            setActiveCatalogId(entry.itemId);
                            setActiveViews(entry.views ? (entry.views as SpriteViewMap) : null);
                          }}
                          className="btn-boutique-secondary px-2 py-0.5 text-[10px]"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => handleWearBlueprint(entry.blueprint!, entry.itemId)}
                          className="btn-boutique-primary px-2.5 py-0.5 text-[10px]"
                        >
                          Wear
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
