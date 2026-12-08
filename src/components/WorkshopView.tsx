import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Coins,
  Hammer,
  Home,
  Plus,
  Recycle,
  Scissors,
  Sparkles,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  GEAR_DEFINITIONS,
  getCatalogItem,
  MASTERWORK_RECIPES,
  MasterworkRecipe,
  RARITY_META,
} from '../game/itemEngine';
import { DECOR_UPGRADES } from '../game/incentivesEngine';
import {
  CRAFT_TRIMS,
  DEFAULT_MAKER_SKILLS,
  getMakerSkillLevel,
  getUnlockedUiCapabilities,
  MAKER_SKILLS,
} from '../game/makerSkillsEngine';
import {
  CraftTrimId,
  GearUpgrades,
  MakerSkillsState,
  OwnedItem,
  Rarity,
} from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { ItemIllustration } from './ItemIllustration';
import { FoilCard } from './FoilCard';
import { AtelierDesignerPanel } from './AtelierDesignerPanel';
import type { HighriseItemBlueprint } from '../game/highriseLayerEngine';
import { useDisplayPrefs } from '../context/DisplayPrefsContext';

interface WorkshopViewProps {
  coins: number;
  stitchVouchers: number;
  threadButtons?: number;
  boutiqueLevel?: number;
  makerSkills?: MakerSkillsState;
  inventory: OwnedItem[];
  roomSlotIds: Set<string>;
  gear: GearUpgrades;
  craftedRecipes: string[];
  decorUnlocked: string[];
  onForgeThreeIntoOne: (consumedIds: string[], targetRarity: Rarity) => void;
  onCraftMasterwork: (recipe: MasterworkRecipe, consumedIds: [string, string]) => void;
  onUpgradeGear: (gearId: keyof GearUpgrades, cost: number) => void;
  onBuyDecor: (decorId: string, cost: number) => void;
  onMintCustomBlueprint?: (blueprint: HighriseItemBlueprint, catalogId: string) => void;
  onStartQuickStitch?: (item: OwnedItem) => void;
  onApplyCraftTrim?: (instanceId: string, trimId: Exclude<CraftTrimId, 'none'>) => void;
  onSignMakerPiece?: (instanceId: string) => void;
  onSalvageDuplicates?: (instanceIds: string[], threadYield: number) => void;
  onNavigateTab?: (tab: 'wardrobe' | 'runway' | 'pawn') => void;
}

const NEXT_RARITY: Partial<Record<Rarity, Rarity>> = {
  common: 'uncommon',
  uncommon: 'rare',
  rare: 'epic',
  epic: 'mythic',
};

/** Refined boutique rose-gold & enamel tool medallions (replaces legacy thick-black comic SVGs) */
const AtelierToolEmblem: React.FC<{ id: keyof GearUpgrades }> = ({ id }) => {
  const uid = `tool_${id}`;
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" className="shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}_gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F9E5B4" />
          <stop offset="50%" stopColor="#D4A853" />
          <stop offset="100%" stopColor="#9A6B20" />
        </linearGradient>
        <linearGradient id={`${uid}_rose`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F4B2C9" />
          <stop offset="55%" stopColor="#C85A82" />
          <stop offset="100%" stopColor="#8A2B4F" />
        </linearGradient>
        <linearGradient id={`${uid}_sage`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#A7E3C6" />
          <stop offset="55%" stopColor="#3D8B68" />
          <stop offset="100%" stopColor="#225B41" />
        </linearGradient>
        <linearGradient id={`${uid}_sky`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="55%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>

      {id === 'flashlight' && (
        <g>
          <path d="M36 16 L58 8 V38 L36 30 Z" fill="#FDE68A" opacity="0.45" />
          <rect x="9" y="25" width="25" height="14" rx="5" fill={`url(#${uid}_sky)`} stroke="#1E3A8A" strokeWidth="1.4" />
          <path d="M33 21 L43 17 V43 L33 39 Z" fill={`url(#${uid}_gold)`} stroke="#785016" strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="17" y="22.5" width="7" height="4" rx="2" fill={`url(#${uid}_gold)`} />
          <line x1="13" y1="29" x2="29" y2="29" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
        </g>
      )}
      {id === 'magnet' && (
        <g>
          <path
            d="M18 18 v17 a14 14 0 0 0 28 0 V18 h-8.5 v17 a5.5 5.5 0 0 1 -11 0 V18 Z"
            fill={`url(#${uid}_rose)`}
            stroke="#732441"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect x="18" y="14" width="8.5" height="7" rx="1.5" fill={`url(#${uid}_gold)`} stroke="#785016" strokeWidth="1.2" />
          <rect x="37.5" y="14" width="8.5" height="7" rx="1.5" fill={`url(#${uid}_gold)`} stroke="#785016" strokeWidth="1.2" />
          <path d="M28 9 L32 13 L36 9" fill="none" stroke="#D4A853" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {id === 'cloth' && (
        <g>
          <path
            d="M14 24 C25 16 39 29 50 21 L54 46 C43 54 29 41 18 49 Z"
            fill={`url(#${uid}_sage)`}
            stroke="#1F523B"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M19 30 C28 24 38 34 47 28" fill="none" stroke="#D1FAE5" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
          <path d="M46 11 L48 16 L53 18 L48 20 L46 25 L44 20 L39 18 L44 16 Z" fill={`url(#${uid}_gold)`} />
        </g>
      )}
      {id === 'pin' && (
        <g>
          <circle cx="32" cy="32" r="20" fill={`url(#${uid}_gold)`} stroke="#785016" strokeWidth="1.5" />
          <circle cx="32" cy="32" r="14" fill="#FFFBF2" stroke="#D4A853" strokeWidth="1.4" />
          <path
            d="M32 21 L35 27.5 L42 28.5 L37 33.2 L38.2 40 L32 36.8 L25.8 40 L27 33.2 L22 28.5 L29 27.5 Z"
            fill={`url(#${uid}_rose)`}
          />
        </g>
      )}
    </svg>
  );
};

export const WorkshopView: React.FC<WorkshopViewProps> = ({
  coins,
  stitchVouchers,
  threadButtons = 0,
  boutiqueLevel = 3,
  makerSkills = DEFAULT_MAKER_SKILLS,
  inventory,
  roomSlotIds,
  gear,
  craftedRecipes,
  decorUnlocked,
  onForgeThreeIntoOne,
  onCraftMasterwork,
  onUpgradeGear,
  onBuyDecor,
  onMintCustomBlueprint,
  onStartQuickStitch,
  onApplyCraftTrim,
  onSignMakerPiece,
  onSalvageDuplicates,
  onNavigateTab,
}) => {
  const { showItemNames, showDetailText } = useDisplayPrefs();
  const caps = useMemo(() => getUnlockedUiCapabilities(boutiqueLevel), [boutiqueLevel]);

  const [subTab, setSubTab] = useState<'bench' | 'designer' | 'craft' | 'decor' | 'gear'>('bench');
  const [selectedTrimItemId, setSelectedTrimItemId] = useState<string | null>(null);
  const [forgeSlots, setForgeSlots] = useState<string[]>([]);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const flashToast = (msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => setStatusToast(null), 3200);
  };

  // Items needing Quick-Stitch mending (from Flea Fixer-Uppers)
  const mendingItems = useMemo(
    () => inventory.filter((it) => Boolean(it.needsMending)),
    [inventory]
  );

  // Eligible unlocked, non-shelved items for crafting & salvage
  const craftableItems = useMemo(
    () => inventory.filter((it) => !it.locked && !roomSlotIds.has(it.instanceId)),
    [inventory, roomSlotIds]
  );

  // Duplicate spare items that can be salvaged into Thread & Buttons
  const salvageableDuplicates = useMemo(() => {
    const seen = new Set<string>();
    const dupes: OwnedItem[] = [];
    for (const it of inventory) {
      if (!seen.has(it.catalogId)) {
        seen.add(it.catalogId);
        continue;
      }
      if (it.locked || roomSlotIds.has(it.instanceId) || it.isHandcrafted) continue;
      dupes.push(it);
    }
    return dupes;
  }, [inventory, roomSlotIds]);

  const diyLevel = getMakerSkillLevel(makerSkills.diy).level;
  const salvageYieldPerItem = 2 + Math.floor(diyLevel / 2);

  // Selected item for DIY Trim & Maker Seal bench
  const trimCandidates = useMemo(
    () => inventory.filter((it) => !it.needsMending).slice(0, 28),
    [inventory]
  );
  const activeTrimItem = useMemo(() => {
    if (selectedTrimItemId) {
      const found = inventory.find((i) => i.instanceId === selectedTrimItemId);
      if (found) return found;
    }
    return trimCandidates[0] ?? null;
  }, [selectedTrimItemId, inventory, trimCandidates]);

  const forgeableByRarity = useMemo(() => {
    const groups: Record<Rarity, OwnedItem[]> = {
      common: [],
      uncommon: [],
      rare: [],
      epic: [],
      mythic: [],
    };
    for (const it of craftableItems) {
      const r = getCatalogItem(it.catalogId).rarity;
      groups[r].push(it);
    }
    return groups;
  }, [craftableItems]);

  const activeForgeRarity: Rarity | null = useMemo(() => {
    if (forgeSlots.length === 0) return null;
    const first = inventory.find((i) => i.instanceId === forgeSlots[0]);
    return first ? getCatalogItem(first.catalogId).rarity : null;
  }, [forgeSlots, inventory]);

  const nextForgeRarity = activeForgeRarity ? NEXT_RARITY[activeForgeRarity] ?? null : null;

  const toggleForgeItem = (instanceId: string) => {
    soundEngine.playPop();
    if (forgeSlots.includes(instanceId)) {
      setForgeSlots((prev) => prev.filter((id) => id !== instanceId));
      return;
    }
    if (forgeSlots.length >= 3) return;
    const picked = inventory.find((i) => i.instanceId === instanceId);
    if (!picked) return;
    const pickedRarity = getCatalogItem(picked.catalogId).rarity;
    if (pickedRarity === 'mythic') return;
    if (activeForgeRarity && pickedRarity !== activeForgeRarity) {
      setForgeSlots([instanceId]);
      return;
    }
    setForgeSlots((prev) => [...prev, instanceId]);
  };

  const quickFillThree = (rarity: Rarity) => {
    const pool = forgeableByRarity[rarity];
    if (pool.length < 3) return;
    soundEngine.playPop();
    setForgeSlots(pool.slice(0, 3).map((i) => i.instanceId));
  };

  const handleTriggerForge = () => {
    if (forgeSlots.length !== 3 || !nextForgeRarity) return;
    soundEngine.playForge();
    onForgeThreeIntoOne(forgeSlots, nextForgeRarity);
    setForgeSlots([]);
    flashToast(`Forged a new ${RARITY_META[nextForgeRarity].label} piece!`);
  };

  const findRecipeIngredients = (recipe: MasterworkRecipe): [OwnedItem | null, OwnedItem | null] => {
    const itemA =
      craftableItems.find((i) => getCatalogItem(i.catalogId).category === recipe.slotA) ?? null;
    const itemB =
      craftableItems.find(
        (i) =>
          i.instanceId !== itemA?.instanceId &&
          getCatalogItem(i.catalogId).category === recipe.slotB
      ) ?? null;
    return [itemA, itemB];
  };

  const tabs: {
    id: 'bench' | 'designer' | 'craft' | 'decor' | 'gear';
    label: string;
    icon: React.ReactNode;
    badge?: number;
    visible: boolean;
  }[] = [
    {
      id: 'bench',
      label: 'Mend & DIY',
      icon: <Scissors className="h-3.5 w-3.5" />,
      badge: mendingItems.length > 0 ? mendingItems.length : undefined,
      visible: true,
    },
    {
      id: 'designer',
      label: 'Designer',
      icon: <Wand2 className="h-3.5 w-3.5" />,
      visible: caps.canAccessAtelierDesigner,
    },
    {
      id: 'craft',
      label: 'Forge',
      icon: <Hammer className="h-3.5 w-3.5" />,
      visible: true,
    },
    {
      id: 'decor',
      label: `Decor (${decorUnlocked.length}/${DECOR_UPGRADES.length})`,
      icon: <Home className="h-3.5 w-3.5" />,
      visible: true,
    },
    {
      id: 'gear',
      label: 'Tools',
      icon: <Wrench className="h-3.5 w-3.5" />,
      visible: true,
    },
  ];

  return (
    <div className="space-y-3">
      {/* Flat Craft Bar: Underline Tabs + Inline Materials */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-1.5">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
          {tabs
            .filter((t) => t.visible)
            .map((t) => {
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSubTab(t.id);
                  }}
                  className={`relative flex items-center gap-1 pb-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                    active
                      ? 'text-[var(--text-ink)] border-b-2 border-[var(--accent)] -mb-[7px]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  {t.icon}
                  <span>{t.id === 'bench' ? 'Mend' : t.id === 'decor' ? 'Decor' : t.label}</span>
                  {t.badge !== undefined && (
                    <span className="rounded bg-[var(--accent)] px-1 text-[9px] font-bold text-[var(--accent-contrast)]">
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
        </div>

        <div className="flex items-center gap-2.5 font-mono-num text-[11px] font-bold text-[var(--text-muted)]">
          <span title="Thread & Buttons">🧵 {threadButtons}</span>
          <span title="Stitch Vouchers">✦ {stitchVouchers}</span>
        </div>
      </div>

      {/* Razor-Thin 1-Row Maker Skills Strip */}
      <div className="grid grid-cols-4 gap-1.5">
        {MAKER_SKILLS.map((sk) => {
          const info = getMakerSkillLevel(makerSkills[sk.id] ?? 0);
          return (
            <button
              key={sk.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                if (sk.trainTarget === 'workshop') {
                  setSubTab('bench');
                } else if (onNavigateTab) {
                  onNavigateTab(sk.trainTarget);
                }
              }}
              title={`${sk.shortLabel} Lv.${info.level} · ${sk.perkPerLevel}`}
              className="flex flex-col gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1.5 text-left transition-colors hover:border-[var(--accent)]/60"
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                <span className="truncate text-[var(--text-ink)]">{sk.shortLabel}</span>
                <span className="font-mono-num text-[var(--text-muted)]">Lv.{info.level}</span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(10, Math.round(info.progressRatio * 100))}%`,
                    backgroundColor: sk.accentColor,
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {statusToast && (
        <div className="rounded-lg border border-[var(--success)]/40 bg-[var(--bg-card)] px-3 py-1.5 text-xs font-bold text-[var(--success)]">
          ✦ {statusToast}
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 1: MEND & DIY TRIM BENCH (Quick-Stitch, Couture Trims, Salvage) */}
      {/* ================================================================== */}
      {subTab === 'bench' ? (
        <div className="space-y-4">
          {/* 1A. Quick-Stitch Mending Queue (from Flea Market Fixer-Uppers) */}
          <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scissors className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="font-display text-sm font-bold text-[var(--text-ink)]">
                  Mending ({mendingItems.length})
                </h2>
              </div>
              {mendingItems.length === 0 && onNavigateTab && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onNavigateTab('pawn');
                  }}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] px-2.5 py-1 text-xs font-bold text-[var(--text-ink)] hover:border-[var(--accent)]"
                >
                  Market →
                </button>
              )}
            </div>
            {showDetailText && (
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Restore thrift Fixer-Uppers on the quilting mat to earn Sewing XP, Thread &amp; Buttons, and permanent Handmade (+20% Runway / +25% VIP) value.
              </p>
            )}

            {mendingItems.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {mendingItems.map((owned) => {
                  const cat = getCatalogItem(owned.catalogId);
                  return (
                    <div
                      key={owned.instanceId}
                      className="boutique-sheen-card flex flex-col items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3"
                    >
                      <div className="boutique-pedestal flex h-24 w-full items-center justify-center rounded-xl p-2">
                        <ItemIllustration item={cat} size={78} owned={owned} />
                      </div>
                      {showItemNames && (
                        <p className="mt-2 w-full truncate text-center text-xs font-bold text-[var(--text-ink)]">
                          {cat.name}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playPop();
                          onStartQuickStitch?.(owned);
                        }}
                        className="btn-boutique-primary mt-2.5 w-full py-1.5 text-xs"
                      >
                        <Scissors className="h-3.5 w-3.5" />
                        <span>Stitch Clean</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 1B. Couture Trim & Maker Seal Workbench */}
          <section className="cel-panel-cutting-mat p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--gold)]" />
                <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">
                  DIY Trim Bench
                </h2>
              </div>
              <span className="font-mono-num text-xs font-bold text-[var(--text-muted)]">
                🧵 {threadButtons} Thread &amp; Buttons
              </span>
            </div>
            {showDetailText && (
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Add visible lace, satin ribbon, pearl studs, patchwork or gold piping to any garment for permanent Style Power &amp; Handmade Original status.
              </p>
            )}

            {activeTrimItem ? (
              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[240px_1fr]">
                {/* Active Garment Showcase Pedestal */}
                <div className="flex flex-col items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4">
                  <div className="boutique-pedestal flex h-44 w-44 items-center justify-center rounded-2xl p-3">
                    <ItemIllustration
                      item={getCatalogItem(activeTrimItem.catalogId)}
                      size={146}
                      owned={activeTrimItem}
                      priority
                    />
                  </div>
                  <div className="mt-3 w-full text-center">
                    {showItemNames && (
                      <p className="truncate font-display text-sm font-bold text-[var(--text-ink)]">
                        {getCatalogItem(activeTrimItem.catalogId).name}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
                      {activeTrimItem.isHandcrafted && (
                        <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                          ✦ Handmade
                        </span>
                      )}
                      {activeTrimItem.makerSigned ? (
                        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                          ♛ Signed
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={threadButtons < 2}
                          onClick={() => {
                            soundEngine.playForge();
                            onSignMakerPiece?.(activeTrimItem.instanceId);
                            flashToast('Embossed your Maker Seal! (+12 Style)');
                          }}
                          className="btn-boutique-secondary px-2.5 py-1 text-[10px]"
                        >
                          Sign Seal · 2🧵
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Trim Swatches + Garment Strip */}
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {CRAFT_TRIMS.map((trim) => {
                      const alreadyApplied = activeTrimItem.craftTrim === trim.id;
                      const canAfford = !alreadyApplied && threadButtons >= trim.threadCost;
                      return (
                        <button
                          key={trim.id}
                          type="button"
                          disabled={!canAfford}
                          onClick={() => {
                            soundEngine.playForge();
                            onApplyCraftTrim?.(activeTrimItem.instanceId, trim.id);
                            flashToast(`Stitched ${trim.shortLabel}! (+${trim.styleBonus} Style · +${trim.diyXp} DIY XP)`);
                          }}
                          className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                            alreadyApplied
                              ? 'border-[var(--success)] bg-[var(--bg-soft)]'
                              : canAfford
                                ? 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--accent)] hover:-translate-y-0.5'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-panel)] opacity-55'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="h-6 w-6 rounded-lg border border-black/15 shadow-xs"
                              style={{ backgroundColor: trim.accentColor }}
                            />
                            <span className="font-mono-num text-[11px] font-bold text-[var(--text-ink)]">
                              {alreadyApplied ? '✓ Applied' : `${trim.threadCost}🧵`}
                            </span>
                          </div>
                          <div className="mt-2">
                            <div className="text-xs font-bold text-[var(--text-ink)]">
                              {trim.shortLabel}
                            </div>
                            <div className="text-[10px] font-semibold text-[var(--accent)]">
                              +{trim.styleBonus} Style · +{trim.coinBonusPct}% Value
                            </div>
                            {showDetailText && (
                              <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                                {trim.description}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Wrapping Garment Picker */}
                  <div className="flex flex-wrap gap-2">
                    {trimCandidates.map((it) => {
                      const cat = getCatalogItem(it.catalogId);
                      const isPicked = activeTrimItem.instanceId === it.instanceId;
                      return (
                        <button
                          key={it.instanceId}
                          type="button"
                          onClick={() => {
                            soundEngine.playPop();
                            setSelectedTrimItemId(it.instanceId);
                          }}
                          className={`boutique-pedestal flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border transition-all ${
                            isPicked
                              ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                              : 'border-[var(--border-hairline)] hover:border-[var(--accent)]/60'
                          }`}
                        >
                          <ItemIllustration item={cat} size={52} owned={it} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-3 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-panel)] py-6 text-center text-xs text-[var(--text-muted)]">
                Collect garments from Shop or Thrift Bins to start customizing!
              </div>
            )}
          </section>

          {/* 1C. Duplicate Salvage Station (1-Tap Thread & Buttons + DIY XP) */}
          <section className="cartoon-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <Recycle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
                  Salvage Spare Duplicates ({salvageableDuplicates.length})
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {salvageableDuplicates.length > 0
                    ? `Unstitch spares into +${salvageableDuplicates.length * salvageYieldPerItem} 🧵 Thread & DIY XP`
                    : 'No spare duplicates ready right now'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={salvageableDuplicates.length === 0}
              onClick={() => {
                const ids = salvageableDuplicates.map((d) => d.instanceId);
                const totalThread = ids.length * salvageYieldPerItem;
                soundEngine.playForge();
                onSalvageDuplicates?.(ids, totalThread);
                flashToast(`Salvaged ${ids.length} spares for +${totalThread} 🧵 Thread!`);
              }}
              className="btn-boutique-ink px-4 py-2 text-xs"
            >
              <Recycle className="h-3.5 w-3.5" />
              <span>
                Salvage All (+{salvageableDuplicates.length * salvageYieldPerItem}🧵)
              </span>
            </button>
          </section>
        </div>
      ) : subTab === 'designer' && caps.canAccessAtelierDesigner ? (
        <AtelierDesignerPanel
          onMintCustomBlueprint={(bp, cid) => onMintCustomBlueprint?.(bp, cid)}
        />
      ) : subTab === 'decor' ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-[var(--text-ink)]">
              Studio Decor
            </h2>
            {showDetailText && (
              <span className="text-xs text-[var(--text-muted)]">
                Mounts inside your Fitting Room with permanent passive boosts.
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {DECOR_UPGRADES.map((decor) => {
              const owned = decorUnlocked.includes(decor.id);
              const canAfford = !owned && coins >= decor.cost;
              return (
                <div
                  key={decor.id}
                  className="cartoon-card flex flex-col justify-between p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
                          {decor.name}
                        </h3>
                        <span
                          className="mt-1 inline-block rounded-md px-2 py-0.5 text-[10px] font-bold text-white"
                          style={{ backgroundColor: decor.accentColor }}
                        >
                          {decor.perkLabel}
                        </span>
                      </div>
                      {owned && (
                        <span className="flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-[var(--success)]">
                          <Check className="h-3 w-3" />
                          Mounted
                        </span>
                      )}
                    </div>
                    {showDetailText && (
                      <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                        {decor.description}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      soundEngine.playUpgrade();
                      onBuyDecor(decor.id, decor.cost);
                    }}
                    className={`mt-4 w-full py-2 text-xs ${
                      owned ? 'btn-boutique-success' : 'btn-boutique-primary'
                    }`}
                  >
                    {owned ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Active</span>
                      </>
                    ) : (
                      <>
                        <Coins className="h-3.5 w-3.5" />
                        <span>Install · {decor.cost}c</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : subTab === 'craft' ? (
        <div className="space-y-6">
          {/* 1. VISUAL 3-INTO-1 UPGRADE FORGE */}
          <section className="cartoon-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">
                3-to-1 Upcycle Forge
              </h2>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['common', 'uncommon', 'rare', 'epic'] as Rarity[]).map((r) => {
                  const count = forgeableByRarity[r].length;
                  return (
                    <button
                      key={r}
                      type="button"
                      disabled={count < 3}
                      onClick={() => quickFillThree(r)}
                      className="btn-boutique-secondary px-2.5 py-1 text-[11px]"
                    >
                      <span style={{ color: RARITY_META[r].color }}>
                        +3 {RARITY_META[r].label}
                      </span>
                      <span className="font-mono-num text-[var(--text-muted)]">({count})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visual 3 Slots -> Arrow -> Forged Output */}
            <div className="mt-4 flex flex-col items-center justify-center gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-5 md:flex-row">
              <div className="flex items-center gap-2.5 sm:gap-3">
                {[0, 1, 2].map((slotIdx) => {
                  const instId = forgeSlots[slotIdx];
                  const owned = instId
                    ? inventory.find((i) => i.instanceId === instId) ?? null
                    : null;
                  const cat = owned ? getCatalogItem(owned.catalogId) : null;
                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      onClick={() => instId && toggleForgeItem(instId)}
                      className="boutique-pedestal relative flex h-24 w-24 items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] transition-transform hover:-translate-y-0.5"
                    >
                      {cat ? (
                        <>
                          <ItemIllustration item={cat} size={74} owned={owned ?? undefined} />
                          <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--danger)] text-white">
                            <X className="h-3 w-3" />
                          </span>
                        </>
                      ) : (
                        <Plus className="h-5 w-5 text-[var(--text-muted)]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <ArrowRight className="h-6 w-6 rotate-90 text-[var(--text-muted)] md:rotate-0 shrink-0" />

              <div className="flex flex-col items-center gap-2.5">
                <div className="boutique-pedestal flex h-24 w-24 flex-col items-center justify-center rounded-2xl border border-[var(--border-hairline)]">
                  <Sparkles
                    className="h-7 w-7"
                    style={{
                      color: nextForgeRarity ? RARITY_META[nextForgeRarity].color : 'var(--text-muted)',
                    }}
                  />
                  <span
                    className="mt-1 text-[10px] font-bold"
                    style={{
                      color: nextForgeRarity ? RARITY_META[nextForgeRarity].color : 'var(--text-muted)',
                    }}
                  >
                    {nextForgeRarity ? RARITY_META[nextForgeRarity].label : 'Next Tier'}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={forgeSlots.length !== 3 || !nextForgeRarity}
                  onClick={handleTriggerForge}
                  className="btn-boutique-primary px-5 py-2 text-xs"
                >
                  <Hammer className="h-3.5 w-3.5" />
                  <span>Forge</span>
                </button>
              </div>
            </div>

            {craftableItems.filter((i) => getCatalogItem(i.catalogId).rarity !== 'mythic').length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {craftableItems
                  .filter((i) => getCatalogItem(i.catalogId).rarity !== 'mythic')
                  .slice(0, 20)
                  .map((owned) => {
                    const cat = getCatalogItem(owned.catalogId);
                    const selected = forgeSlots.includes(owned.instanceId);
                    return (
                      <button
                        key={owned.instanceId}
                        type="button"
                        onClick={() => toggleForgeItem(owned.instanceId)}
                        className={`flex w-20 shrink-0 flex-col items-center rounded-xl border p-1.5 transition-all ${
                          selected
                            ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40 bg-[var(--accent-soft)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-panel)]'
                        }`}
                      >
                        <div className="boutique-pedestal flex h-14 w-full items-center justify-center rounded-lg">
                          <ItemIllustration item={cat} size={46} owned={owned} />
                        </div>
                        <span
                          className="mt-1 text-[10px] font-bold"
                          style={{ color: RARITY_META[cat.rarity].color }}
                        >
                          {RARITY_META[cat.rarity].label}
                        </span>
                      </button>
                    );
                  })}
              </div>
            )}
          </section>

          {/* 2. MASTERWORK RELIC SYNTHESIS */}
          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">
              Masterwork Relics
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {MASTERWORK_RECIPES.map((recipe) => {
                const alreadyCrafted = craftedRecipes.includes(recipe.id);
                const [itemA, itemB] = findRecipeIngredients(recipe);
                const canCraft = !alreadyCrafted && Boolean(itemA && itemB);
                const rewardCat = getCatalogItem(recipe.rewardCatalogId);

                return (
                  <FoilCard
                    key={recipe.id}
                    rarity={alreadyCrafted ? 'mythic' : 'rare'}
                    shader={alreadyCrafted ? 'goldLeaf' : 'none'}
                    className="cartoon-card flex flex-col justify-between p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
                          {recipe.name}
                        </h3>
                        <span className="text-xs font-bold" style={{ color: recipe.accentColor }}>
                          {recipe.powerLabel}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3">
                        <div className="flex flex-col items-center text-center">
                          <div className="boutique-pedestal flex h-14 w-14 items-center justify-center rounded-xl border border-[var(--border-hairline)]">
                            {itemA ? (
                              <ItemIllustration item={getCatalogItem(itemA.catalogId)} size={48} owned={itemA} />
                            ) : (
                              <span className="text-[10px] font-bold text-[var(--text-muted)]">
                                {CATEGORY_LABELS[recipe.slotA]}
                              </span>
                            )}
                          </div>
                        </div>

                        <Plus className="h-4 w-4 text-[var(--text-muted)] shrink-0" />

                        <div className="flex flex-col items-center text-center">
                          <div className="boutique-pedestal flex h-14 w-14 items-center justify-center rounded-xl border border-[var(--border-hairline)]">
                            {itemB ? (
                              <ItemIllustration item={getCatalogItem(itemB.catalogId)} size={48} owned={itemB} />
                            ) : (
                              <span className="text-[10px] font-bold text-[var(--text-muted)]">
                                {CATEGORY_LABELS[recipe.slotB]}
                              </span>
                            )}
                          </div>
                        </div>

                        <ArrowRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" />

                        <div className="boutique-pedestal flex h-14 w-14 items-center justify-center rounded-xl border border-[var(--gold)]/60">
                          <ItemIllustration item={rewardCat} size={50} silhouetteOnly={!alreadyCrafted} />
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canCraft}
                      onClick={() => {
                        if (!itemA || !itemB) return;
                        soundEngine.playForge();
                        onCraftMasterwork(recipe, [itemA.instanceId, itemB.instanceId]);
                      }}
                      className={`mt-4 w-full py-2 text-xs ${
                        alreadyCrafted ? 'btn-boutique-success' : 'btn-boutique-ink'
                      }`}
                    >
                      {alreadyCrafted ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Active</span>
                        </>
                      ) : canCraft ? (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Craft Relic</span>
                        </>
                      ) : (
                        <span>
                          Need {CATEGORY_LABELS[recipe.slotA]} + {CATEGORY_LABELS[recipe.slotB]}
                        </span>
                      )}
                    </button>
                  </FoilCard>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        /* ---------------- ATELIER TOOLS (REFINED BOUTIQUE MEDALLIONS) ---------------- */
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {GEAR_DEFINITIONS.map((def) => {
            const level = gear[def.id];
            const isMax = level >= 4;
            const nextCost = isMax ? 0 : def.costs[level];
            const canAfford = !isMax && coins >= nextCost;

            return (
              <div
                key={def.id}
                className="cartoon-card flex flex-col justify-between p-4 sm:p-5"
              >
                <div className="flex items-center gap-4">
                  <div className="boutique-pedestal flex h-18 w-18 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-hairline)] p-1.5">
                    <AtelierToolEmblem id={def.id} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">
                        {def.name}
                      </h2>
                      <span className="font-mono-num text-xs font-bold text-[var(--text-muted)]">
                        Lv.{level}/4
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold" style={{ color: def.accentColor }}>
                      {def.effectShort}
                    </p>
                    <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                      {[0, 1, 2, 3].map((pip) => (
                        <div
                          key={pip}
                          className="h-2.5 rounded-full transition-colors"
                          style={{
                            backgroundColor: pip < level ? def.accentColor : 'var(--bg-soft)',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => {
                    soundEngine.playUpgrade();
                    onUpgradeGear(def.id, nextCost);
                  }}
                  className={`mt-4 w-full py-2.5 text-xs ${
                    isMax ? 'btn-boutique-success' : 'btn-boutique-primary'
                  }`}
                >
                  {isMax ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Mastered</span>
                    </>
                  ) : (
                    <>
                      <Coins className="h-3.5 w-3.5" />
                      <span>Upgrade Lv.{level + 1} · {nextCost}c</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
};
