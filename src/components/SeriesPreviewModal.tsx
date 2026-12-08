import React from 'react';
import { Check, Crown, Lock, Sparkles, Star, X } from 'lucide-react';
import {
  CatalogItem,
  CollectionId,
  MiniatureCatalogItem,
  Rarity,
} from '../game/types';
import {
  COLLECTION_SETS,
  RARITY_META,
  SERIES_CATALOG,
} from '../game/itemEngine';
import {
  getSeriesCompletionInfo,
} from '../game/missionsEngine';
import { computeSeriesProgress } from '../game/seriesCatalog';
import {
  HOBBY_UNLOCK_MISSIONS,
  isHobbySeries,
  isHobbySeriesUnlocked,
  isWearablePaperdollItem,
} from '../game/hobbySeriesKit';
import {
  getMiniSeriesCompletion,
  getMiniSeriesUnlockLevel,
  MINIATURE_CATEGORY_META,
} from '../game/miniaturesCatalog';
import { COLLECTION_SERIES, resolveDeterministicFoilSeries } from '../game/foilSeries';
import { ItemIllustration } from './ItemIllustration';
import { MiniatureArtwork } from './MiniatureArtwork';

export interface SeriesPreviewModalProps {
  kind: 'clothing' | 'miniature';
  seriesId: string;
  discoveredClothingSet: Set<string>;
  discoveredMiniSet: Set<string>;
  claimedClothingGrandPrizes: string[];
  claimedMiniGrandPrizes: string[];
  unlockedHobbySeriesIds?: string[];
  studioLevel: number;
  onClose: () => void;
  onClaimGrandPrize?: (seriesId: string) => void;
  onOpenPack?: (seriesId: string) => void;
  openPackLabel?: string;
  openPackDisabled?: boolean;
  onInspectClothing?: (item: CatalogItem) => void;
  onInspectMini?: (mini: MiniatureCatalogItem) => void;
}

const RARITY_STARS: Record<Rarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  mythic: 5,
};

export const SeriesPreviewModal: React.FC<SeriesPreviewModalProps> = ({
  kind,
  seriesId,
  discoveredClothingSet,
  discoveredMiniSet,
  claimedClothingGrandPrizes,
  claimedMiniGrandPrizes,
  unlockedHobbySeriesIds = [],
  studioLevel,
  onClose,
  onClaimGrandPrize,
  onOpenPack,
  openPackLabel,
  openPackDisabled = false,
  onInspectClothing,
  onInspectMini,
}) => {
  const subSeriesDef =
    kind === 'clothing' ? SERIES_CATALOG.bySeriesId.get(seriesId) ?? null : null;
  const subSeriesProgress =
    kind === 'clothing' && subSeriesDef
      ? computeSeriesProgress(
          SERIES_CATALOG,
          seriesId,
          discoveredClothingSet,
          claimedClothingGrandPrizes
        )
      : null;

  const foilMeta = subSeriesDef
    ? resolveDeterministicFoilSeries({
        collectionId: subSeriesDef.collectionId,
        seriesId: subSeriesDef.seriesId,
        seriesName: subSeriesDef.seriesName,
        seriesNumber: subSeriesDef.seriesNumber,
        themeColors: subSeriesDef.themeColors as [string, string] | undefined,
        palette: {
          primary: subSeriesDef.themeColors?.[0] || '#0F766E',
          secondary: '#E2E8F0',
          accent: subSeriesDef.themeColors?.[1] || '#D97706',
        },
      } as CatalogItem)
    : (COLLECTION_SERIES[seriesId as CollectionId] ?? COLLECTION_SERIES.everydayBasics);

  const collectionDef = COLLECTION_SETS.find((c) => c.id === seriesId);
  const seriesName =
    subSeriesDef?.seriesName ?? collectionDef?.name ?? foilMeta.seriesTitle;

  const clothingInfo =
    kind === 'clothing' && !subSeriesDef
      ? getSeriesCompletionInfo(seriesId, discoveredClothingSet, claimedClothingGrandPrizes)
      : null;

  const miniInfo =
    kind === 'miniature'
      ? getMiniSeriesCompletion(
          seriesId as CollectionId,
          discoveredMiniSet,
          claimedMiniGrandPrizes as CollectionId[]
        )
      : null;

  const foundCount =
    kind === 'clothing'
      ? (subSeriesProgress?.collectedCount ?? clothingInfo?.foundCount ?? 0)
      : (miniInfo?.found ?? 0);
  const totalCount =
    kind === 'clothing'
      ? (subSeriesProgress?.requiredCount ?? clothingInfo?.totalCount ?? 0)
      : (miniInfo?.total ?? 0);
  const pct =
    kind === 'clothing'
      ? subSeriesProgress
        ? Math.round(subSeriesProgress.progressRatio * 100)
        : (clothingInfo?.pct ?? 0)
      : (miniInfo?.pct ?? 0);
  const isComplete =
    kind === 'clothing'
      ? subSeriesProgress
        ? subSeriesProgress.collectedCount >= subSeriesProgress.requiredCount &&
          subSeriesProgress.requiredCount > 0
        : Boolean(clothingInfo?.isComplete)
      : Boolean(miniInfo?.isComplete);
  const isGrandPrizeClaimed =
    kind === 'clothing'
      ? subSeriesProgress
        ? subSeriesProgress.isClaimed
        : Boolean(clothingInfo?.isGrandPrizeClaimed)
      : Boolean(miniInfo?.isGrandPrizeClaimed);
  const canClaimNow = isComplete && !isGrandPrizeClaimed && Boolean(onClaimGrandPrize);

  const isHobby = kind === 'clothing' && isHobbySeries(seriesId);
  const hobbyMission = isHobby
    ? HOBBY_UNLOCK_MISSIONS.find((m) => m.seriesId === seriesId) ?? null
    : null;
  const hobbyUnlocked = isHobby
    ? isHobbySeriesUnlocked(seriesId, unlockedHobbySeriesIds)
    : true;

  const miniUnlockLv =
    kind === 'miniature' ? getMiniSeriesUnlockLevel(seriesId as CollectionId) : 0;
  const isLocked =
    kind === 'clothing'
      ? isHobby
        ? !hobbyUnlocked
        : Boolean(clothingInfo && !clothingInfo.isUnlocked)
      : studioLevel < miniUnlockLv && foundCount === 0;

  const regularClothingItems =
    kind === 'clothing'
      ? (subSeriesDef?.items ?? clothingInfo?.regularItems ?? [])
      : [];
  const grandPrizeClothing =
    kind === 'clothing'
      ? (subSeriesDef?.grandPrize ?? clothingInfo?.grandPrizeItem ?? null)
      : null;
  const grandPrizeMini = miniInfo?.grandPrizeItem ?? null;
  const grandPrizeName =
    kind === 'clothing'
      ? (grandPrizeClothing?.name ?? 'Series Grand Prize')
      : (grandPrizeMini?.name ?? 'Series Grand Prize');
  const grandPrizeRarity: Rarity =
    kind === 'clothing'
      ? (grandPrizeClothing?.rarity ?? 'mythic')
      : (grandPrizeMini?.rarity ?? 'mythic');

  const remaining = Math.max(0, totalCount - foundCount);

  return (
    <div
      className="fixed inset-0 z-[72] flex items-center justify-center bg-black/75 p-2.5 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-card)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Compact Header */}
        <div
          className="flex shrink-0 items-center justify-between gap-2 px-4 py-2.5 text-white"
          style={{
            background: foilMeta.wrapperGradient,
          }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold tracking-wider uppercase text-white/85">
              <span>{foilMeta.editionTag}</span>
              <span aria-hidden="true">·</span>
              <span>
                {kind === 'clothing'
                  ? isHobby
                    ? 'Hobby Mini-Series'
                    : subSeriesDef
                      ? `Series #${subSeriesDef.seriesNumber}`
                      : 'Clothing Series Grab'
                  : 'Miniature Series Grab'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {foundCount}/{totalCount} ({pct}%)
              </span>
            </div>
            <h2 className="font-display text-base sm:text-lg font-extrabold leading-tight text-white drop-shadow-sm">
              {seriesName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close series preview"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/25 text-white transition hover:bg-black/45"
          >
            <X size={17} />
          </button>
        </div>

        {/* Highlighted Enticing Grand Prize Showcase Banner (Always Pinned Near Top!) */}
        {(grandPrizeClothing || grandPrizeMini) && (
          <div
            className="relative shrink-0 overflow-hidden border-b border-amber-400/40 px-3.5 py-2.5 sm:px-4"
            style={{
              background:
                'linear-gradient(120deg, #1E1308 0%, #3E2408 42%, #5C3609 64%, #1A120A 100%)',
            }}
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-45"
              style={{
                background:
                  'radial-gradient(circle at 18% 50%, rgba(251, 191, 36, 0.38), transparent 55%), radial-gradient(circle at 88% 30%, rgba(253, 224, 71, 0.25), transparent 50%)',
              }}
            />
            <div className="relative z-10 flex items-center gap-3">
              {/* Glowing Pedestal Artwork */}
              <div
                className="relative flex h-16 w-16 sm:h-[72px] sm:w-[72px] shrink-0 items-center justify-center rounded-xl border-2 border-amber-300/80 shadow-[0_0_24px_rgba(251,191,36,0.45)]"
                style={{
                  background:
                    'radial-gradient(circle at 50% 35%, #FFFBEB 0%, #FDE68A 55%, #B45309 100%)',
                }}
              >
                {kind === 'clothing' && grandPrizeClothing ? (
                  <ItemIllustration item={grandPrizeClothing} size={58} />
                ) : grandPrizeMini ? (
                  <MiniatureArtwork item={grandPrizeMini} finish="gold" size={56} />
                ) : null}
                <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full border border-amber-200 bg-gradient-to-br from-amber-400 to-amber-600 text-amber-950 shadow">
                  <Crown size={12} strokeWidth={2.6} />
                </span>
              </div>

              {/* Enticing Copy + Live Series Completion Bar */}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black tracking-wider uppercase text-amber-300">
                  <Sparkles size={11} className="shrink-0" />
                  <span>Series Completion Grand Prize</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-100">{RARITY_META[grandPrizeRarity].label}</span>
                </div>
                <div className="font-display text-sm sm:text-base font-extrabold text-white">
                  {grandPrizeName}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/50 ring-1 ring-amber-300/30">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        background:
                          'linear-gradient(90deg, #F59E0B 0%, #FDE047 65%, #FFFBEB 100%)',
                      }}
                    />
                  </div>
                  <span className="shrink-0 font-mono-num text-[11px] font-extrabold text-amber-200">
                    {isComplete
                      ? '100% Complete!'
                      : `${remaining} left`}
                  </span>
                </div>
              </div>

              {/* Claim / Status CTA */}
              <div className="shrink-0">
                {canClaimNow ? (
                  <button
                    type="button"
                    onClick={() => onClaimGrandPrize?.(seriesId)}
                    className="flex h-10 items-center gap-1.5 rounded-xl border border-amber-200 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 px-3.5 text-xs font-black text-amber-950 shadow-[0_0_20px_rgba(251,191,36,0.55)] transition hover:brightness-105 active:scale-95 whitespace-nowrap"
                  >
                    <Crown size={14} />
                    Claim Prize
                  </button>
                ) : isGrandPrizeClaimed ? (
                  <div className="flex h-9 items-center gap-1 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-2.5 text-[11px] font-extrabold text-emerald-200 whitespace-nowrap">
                    <Check size={13} />
                    Claimed
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-300/35 bg-black/35 px-2.5 py-1.5 text-right">
                    <div className="text-[10px] font-bold text-amber-200/90 whitespace-nowrap">
                      Finish Series
                    </div>
                    <div className="font-mono-num text-[11px] font-black text-amber-300 whitespace-nowrap">
                      {foundCount} / {totalCount}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Lock Notice (if prerequisite series, hobby milestone, or level not yet met) */}
        {isLocked && (
          <div className="flex shrink-0 items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-1.5 text-xs font-semibold text-[var(--text-muted)]">
            <Lock size={13} className="shrink-0 text-[var(--accent)]" />
            <span>
              {isHobby && hobbyMission
                ? `Unlock via "${hobbyMission.title}" (${hobbyMission.description}) in Missions → Hobbies.`
                : kind === 'clothing' && clothingInfo?.prerequisiteName
                  ? `Complete ${clothingInfo.prerequisiteName} (${clothingInfo.prerequisiteFoundCount}/${clothingInfo.prerequisiteTotalCount}) to unlock packs for this series.`
                  : `Unlocks at Studio Lv.${miniUnlockLv} — previewing all items ahead of time.`}
            </span>
          </div>
        )}

        {/* Complete Series Roster Grid — Every Item Visible in Full Color! */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-2.5 sm:px-4">
          <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span className="font-bold text-[var(--text-ink)]">
              All {totalCount} Items in This Series
            </span>
            <span className="font-mono-num">
              {foundCount} owned · {remaining} needed
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {kind === 'clothing'
              ? regularClothingItems.map((item) => {
                  const owned = discoveredClothingSet.has(item.catalogId);
                  const rMeta = RARITY_META[item.rarity];
                  const stars = RARITY_STARS[item.rarity];
                  const isWearable = isWearablePaperdollItem(item);
                  const isMythicChase = item.rarity === 'mythic';
                  return (
                    <button
                      key={item.catalogId}
                      type="button"
                      onClick={() => onInspectClothing?.(item)}
                      className={`group relative flex flex-col items-center rounded-xl border p-2 text-center transition ${
                        owned
                          ? 'border-emerald-400/70 bg-emerald-50/40 hover:border-emerald-500'
                          : isMythicChase
                            ? 'border-amber-400/60 bg-amber-500/8 hover:border-amber-500'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between text-[9px] font-bold">
                        <span className="inline-flex items-center gap-0.5" style={{ color: rMeta.color }}>
                          {Array.from({ length: stars }).map((_, idx) => (
                            <Star key={idx} size={8} fill="currentColor" strokeWidth={1.5} />
                          ))}
                        </span>
                        {owned ? (
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white">
                            <Check size={10} strokeWidth={3} />
                          </span>
                        ) : isMythicChase ? (
                          <span className="rounded bg-amber-400/90 px-1 py-0.5 text-[8px] font-black text-amber-950">
                            Chase
                          </span>
                        ) : (
                          <span className="text-[9px] font-bold text-[var(--text-muted)]">Need</span>
                        )}
                      </div>
                      <div className="my-1 flex h-14 w-14 items-center justify-center">
                        <ItemIllustration item={item} size={52} />
                      </div>
                      <div className="w-full text-[10px] font-bold leading-tight text-[var(--text-ink)]">
                        {item.name}
                      </div>
                      <div className="mt-0.5 text-[9px] font-semibold" style={{ color: rMeta.color }}>
                        {rMeta.label} · {isWearable ? 'Wearable' : 'Curio'}
                      </div>
                    </button>
                  );
                })
              : miniInfo?.regularItems.map((mini) => {
                  const owned = discoveredMiniSet.has(mini.id);
                  const rMeta = RARITY_META[mini.rarity];
                  const stars = RARITY_STARS[mini.rarity];
                  const catLabel = MINIATURE_CATEGORY_META[mini.category]?.label ?? mini.category;
                  return (
                    <button
                      key={mini.id}
                      type="button"
                      onClick={() => onInspectMini?.(mini)}
                      className={`group relative flex flex-col items-center rounded-xl border p-2 text-center transition ${
                        owned
                          ? 'border-emerald-400/70 bg-emerald-50/40 hover:border-emerald-500'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between text-[9px] font-bold">
                        <span className="inline-flex items-center gap-0.5" style={{ color: rMeta.color }}>
                          {Array.from({ length: stars }).map((_, idx) => (
                            <Star key={idx} size={8} fill="currentColor" strokeWidth={1.5} />
                          ))}
                        </span>
                        {owned ? (
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white">
                            <Check size={10} strokeWidth={3} />
                          </span>
                        ) : (
                          <span className="text-[9px] font-bold text-[var(--text-muted)]">Need</span>
                        )}
                      </div>
                      <div className="my-1 flex h-14 w-14 items-center justify-center">
                        <MiniatureArtwork item={mini} finish="standard" size={50} />
                      </div>
                      <div className="w-full text-[10px] font-bold leading-tight text-[var(--text-ink)]">
                        {mini.name}
                      </div>
                      <div className="mt-0.5 text-[9px] font-semibold text-[var(--text-muted)]">
                        {catLabel} · <span style={{ color: rMeta.color }}>{rMeta.label}</span>
                      </div>
                    </button>
                  );
                })}
          </div>
        </div>

        {/* Pinned Bottom Action Bar — Always Visible Without Scrolling */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-2.5">
          <div className="text-[11px] text-[var(--text-muted)]">
            {isComplete
              ? isGrandPrizeClaimed
                ? 'Series complete & Grand Prize claimed!'
                : 'Series complete — claim your Grand Prize above!'
              : `Collect all ${totalCount} regular pieces to unlock ${grandPrizeName}.`}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenPack && (
              <button
                type="button"
                disabled={openPackDisabled || isLocked}
                onClick={() => {
                  onOpenPack(seriesId);
                  onClose();
                }}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-extrabold text-white shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
              >
                <Sparkles size={14} />
                {openPackLabel ?? 'Open Pack'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 items-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-xs font-bold text-[var(--text-ink)] transition hover:bg-[var(--bg-canvas)] whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

