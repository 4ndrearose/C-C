import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Check, Crown, Eye, Lock, Sparkles, X } from 'lucide-react';
import { COLLECTION_SERIES, DeterministicFoilSeries, resolveDeterministicFoilSeries } from '../game/foilSeries';
import { COLLECTION_SETS, getAllCatalogItems, RARITY_META, SERIES_CATALOG } from '../game/itemEngine';
import {
  getCollectionUnlockLevel,
  getSeriesCompletionInfo,
  getSeriesGrandPrizeItem,
  isCollectionUnlocked,
  MissionRewardPackSpec,
} from '../game/missionsEngine';
import { soundEngine } from '../game/soundEngine';
import { CatalogItem, CollectionId, Rarity } from '../game/types';
import { FoilCrestGlyph } from './FoilPackRipStage';
import { GameIcon, GameIconName, RARITY_GAME_ICON } from './GameIcon';
import { ItemIllustration } from './ItemIllustration';

export const COLLECTION_BANNER_ART: Record<CollectionId, string> = {
  everydayBasics: '/src/assets/images/col_banner_cozy_1796429024077.jpg',
  loungeIntimates: '/src/assets/images/col_banner_kawaii_1796429002710.jpg',
  fairycoreMushroom: '/src/assets/images/col_banner_fairycore_mushroom.jpg',
  cozyCafe: '/src/assets/images/col_banner_cozy_1796429024077.jpg',
  nostalgia90s: '/src/assets/images/col_banner_nostalgia_1796429004327.jpg',
  kawaiiStreet: '/src/assets/images/col_banner_kawaii_1796429002710.jpg',
  spaceAge: '/src/assets/images/col_banner_space_1796429025569.jpg',
  witchyThrift: '/src/assets/images/col_banner_witchy_twilight.jpg',
  grandCouture: '/src/assets/images/col_banner_grand_couture.jpg',
  thriftVault: '/src/assets/images/col_banner_grand_couture.jpg',
};

export const SALON_CAPSULE_SERIES: DeterministicFoilSeries = {
  id: 'series_salon_vanity',
  seriesCode: 'VANITY',
  seriesTitle: 'Salon Glam Capsule',
  editionTag: 'BEAUTY & WIGS',
  chaseOddsLabel: 'SALON CHASE',
  wrapperGradient: 'linear-gradient(150deg, #1E1B4B 0%, #4338CA 46%, #312E81 82%, #111827 100%)',
  rimGradient: 'linear-gradient(135deg, #E0E7FF 0%, #818CF8 48%, #F2C96B 100%)',
  crimpBg:
    'repeating-linear-gradient(90deg, rgba(224,231,255,0.5) 0px, rgba(224,231,255,0.5) 2px, rgba(30,27,75,0.6) 2px, rgba(30,27,75,0.6) 5px)',
  accentHex: '#A5B4FC',
  secondaryHex: '#EEF2FF',
  inkHex: '#1E1B4B',
  patternKind: 'vanity',
  crestKind: 'mirror',
};

export const COMPANION_CAPSULE_SERIES: DeterministicFoilSeries = {
  id: 'series_companion_curio',
  seriesCode: 'COMPANION',
  seriesTitle: 'Pets & Curios',
  editionTag: 'PLUSH & KEEPSAKES',
  chaseOddsLabel: 'COZY CHASE',
  wrapperGradient: 'linear-gradient(150deg, #134E4A 0%, #0F766E 46%, #115E59 82%, #082F2D 100%)',
  rimGradient: 'linear-gradient(135deg, #CCFBF1 0%, #5EEAD4 48%, #FDE68A 100%)',
  crimpBg:
    'repeating-linear-gradient(90deg, rgba(204,251,241,0.48) 0px, rgba(204,251,241,0.48) 2px, rgba(19,78,74,0.6) 2px, rgba(19,78,74,0.6) 5px)',
  accentHex: '#5EEAD4',
  secondaryHex: '#FEF3C7',
  inkHex: '#0F3D3A',
  patternKind: 'botanical',
  crestKind: 'blossom',
};

const RARITY_RANK: Record<Rarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  mythic: 4,
};

/**
 * Picks deterministic visible preview items + top-rarity Mystery Secret items for a series
 * so players immediately see exciting items they can hunt AND shadowed `?` secret chases!
 */
export function getSeriesLineupPreview(
  collectionId: CollectionId,
  visibleCount = 3,
  mysteryCount = 2
): {
  totalInSeries: number;
  visibleItems: CatalogItem[];
  mysteryItems: CatalogItem[];
  grandPrizeItem: CatalogItem | null;
} {
  const all = getAllCatalogItems().filter(
    (it) =>
      it.collectionId === collectionId &&
      !it.catalogId.startsWith('atelier_') &&
      !it.vaultMonth &&
      !it.isSeriesGrandPrize
  );
  const grandPrizeItem = getSeriesGrandPrizeItem(collectionId);
  if (all.length === 0) {
    return { totalInSeries: 0, visibleItems: [], mysteryItems: [], grandPrizeItem };
  }

  // Mystery slots: pick highest-rarity signature pieces (prefer wearables/plushies with distinct categories)
  const byRarityDesc = [...all].sort((a, b) => {
    const rd = RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity];
    if (rd !== 0) return rd;
    return b.stats.stylePower - a.stats.stylePower;
  });

  const mysteryItems: CatalogItem[] = [];
  const usedIds = new Set<string>();
  const usedMysteryCats = new Set<string>();
  for (const item of byRarityDesc) {
    if (mysteryItems.length >= mysteryCount) break;
    if (usedMysteryCats.has(item.category) && byRarityDesc.length > mysteryCount * 2) continue;
    mysteryItems.push(item);
    usedIds.add(item.catalogId);
    usedMysteryCats.add(item.category);
  }
  for (const item of byRarityDesc) {
    if (mysteryItems.length >= mysteryCount) break;
    if (usedIds.has(item.catalogId)) continue;
    mysteryItems.push(item);
    usedIds.add(item.catalogId);
  }

  // Visible featured items: pick diverse silhouettes across categories
  const remaining = all.filter((it) => !usedIds.has(it.catalogId));
  const preferredOrder = [
    'fullBody',
    'top',
    'plushie',
    'bottom',
    'shoes',
    'bag',
    'hat',
    'hair',
    'jewelry',
    'trinket',
    'beauty',
  ];
  const visibleItems: CatalogItem[] = [];
  const usedVisCats = new Set<string>();

  for (const cat of preferredOrder) {
    if (visibleItems.length >= visibleCount) break;
    const match = remaining.find((it) => it.category === cat && !usedIds.has(it.catalogId));
    if (match) {
      visibleItems.push(match);
      usedIds.add(match.catalogId);
      usedVisCats.add(cat);
    }
  }
  for (const item of remaining) {
    if (visibleItems.length >= visibleCount) break;
    if (usedIds.has(item.catalogId)) continue;
    if (usedVisCats.has(item.category) && remaining.length > visibleCount * 2) continue;
    visibleItems.push(item);
    usedIds.add(item.catalogId);
    usedVisCats.add(item.category);
  }
  for (const item of remaining) {
    if (visibleItems.length >= visibleCount) break;
    if (usedIds.has(item.catalogId)) continue;
    visibleItems.push(item);
    usedIds.add(item.catalogId);
  }

  return {
    totalInSeries: all.length,
    visibleItems,
    mysteryItems,
    grandPrizeItem,
  };
}

/** Gleaming golden Spin Token coin visual badge */
export const SpinTokenCoinBadge: React.FC<{
  count?: number;
  compact?: boolean;
}> = ({ count = 1, compact = false }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#F4C549] text-[#2A1E24] font-mono-num font-black ${
      compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
    }`}
    style={{
      boxShadow: 'inset 0 1.5px 0 #FFF3BE, 0 1.5px 0 0 rgba(42,30,36,0.28)',
    }}
    title={`+${count} Lucky Spin Token${count > 1 ? 's' : ''}`}
  >
    <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#2A1E24]/15 text-[10px]">
      ✦
    </span>
    +{count}
  </span>
);

/**
 * Tactile miniature metallic Foil Booster Pack matching FoilPackRipStage's visual identity
 * so players immediately recognize and crave each Series pack!
 */
export const FoilBoosterPackThumb: React.FC<{
  collectionId?: CollectionId;
  seriesId?: string;
  seriesOverride?: DeterministicFoilSeries;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  count?: number;
  minRarity?: Rarity;
  locked?: boolean;
  className?: string;
}> = ({
  collectionId,
  seriesId,
  seriesOverride,
  size = 'sm',
  count,
  minRarity,
  locked = false,
  className = '',
}) => {
  const catalogSeriesBucket = seriesId ? SERIES_CATALOG.bySeriesId.get(seriesId) : undefined;
  const seriesSampleItem = catalogSeriesBucket?.items[0] ?? catalogSeriesBucket?.grandPrize;
  const fallbackItem = getAllCatalogItems()[0];
  const series =
    seriesOverride ??
    (seriesId
      ? seriesSampleItem
        ? resolveDeterministicFoilSeries(seriesSampleItem)
        : resolveDeterministicFoilSeries({
            ...fallbackItem,
            collectionId:
              (catalogSeriesBucket?.collectionId as CollectionId | undefined) ??
              collectionId ??
              'kawaiiStreet',
            seriesId,
            seriesName: catalogSeriesBucket?.seriesName,
            seriesNumber: catalogSeriesBucket?.seriesNumber,
            themeColors: catalogSeriesBucket?.themeColors as [string, string] | undefined,
          })
      : undefined) ??
    (collectionId ? COLLECTION_SERIES[collectionId] : COLLECTION_SERIES.kawaiiStreet) ??
    COLLECTION_SERIES.kawaiiStreet;
  const bannerArt = collectionId ? COLLECTION_BANNER_ART[collectionId] : undefined;

  const dims =
    size === 'xs'
      ? 'w-10 h-[52px] rounded-lg'
      : size === 'sm'
        ? 'w-14 h-[74px] rounded-xl'
        : size === 'md'
          ? 'w-[76px] h-[102px] rounded-xl'
          : 'w-[92px] h-[124px] rounded-2xl';

  const crestSize = size === 'xs' ? 18 : size === 'sm' ? 24 : size === 'md' ? 30 : 36;
  const rarityIcon: GameIconName | null = minRarity ? RARITY_GAME_ICON[minRarity] : null;

  return (
    <div className={`relative shrink-0 select-none ${size === 'xs' ? 'pt-1' : 'pt-2.5'} ${className}`}>
      {/* Peeking Holographic Collector Card Sticking Out Top Seam (Matches Sample Image 2) */}
      {!locked && size !== 'xs' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 z-0 h-5 w-[72%] -translate-x-1/2 rotate-[5deg] rounded-t-md border-2 border-[#2A1E24]"
          style={{
            background:
              'linear-gradient(135deg, #F5D0FE 0%, #BAE6FD 45%, #A7F3D0 75%, #FDE68A 100%)',
            boxShadow: 'inset 1.5px 1.5px 0 rgba(255,255,255,0.75)',
          }}
        />
      )}

      {/* Main Hand-Inked Matte Foil Pack Body */}
      <div
        className={`relative z-10 overflow-hidden border-[2.5px] border-[#2A1E24] flex flex-col items-center justify-between ${dims} ${
          locked ? 'grayscale opacity-75' : ''
        }`}
        style={{
          background: series.wrapperGradient,
          boxShadow:
            'inset 2px 2px 0 rgba(255,255,255,0.28), inset -2px -3px 0 rgba(0,0,0,0.42), 3px 4px 0 0 #2A1E24',
        }}
      >
        {/* Subtle Series Banner Art Texture */}
        {bannerArt && (
          <img
            src={bannerArt}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 mix-blend-luminosity"
          />
        )}

        {/* Bold Diagonal Metallic Gold/Accent Racing Stripe (Matches Arcanum TCG Sample) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-4 top-[24%] bottom-[22%] -skew-y-12 border-y-2 border-[#2A1E24]"
          style={{
            background: `linear-gradient(115deg, ${series.accentHex} 0%, #FCE08B 46%, ${series.accentHex} 78%, #B47818 100%)`,
            opacity: 0.92,
          }}
        />

        {/* Top Zigzag Serrated Crimp Seal */}
        <div
          className={`relative z-10 w-full shrink-0 border-b-2 border-[#2A1E24] ${
            size === 'xs' ? 'h-[6px]' : 'h-[8px]'
          }`}
          style={{
            backgroundColor: '#252934',
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 2px, transparent 2px, transparent 5px)',
          }}
        />

        {/* Center Series Badge + Crest */}
        <div className="relative z-10 flex flex-col items-center justify-center px-1 text-center my-auto">
          {size !== 'xs' && (
            <span
              className="rounded border border-[#2A1E24] px-1 py-[1px] text-[7px] font-black uppercase tracking-wider leading-none mb-1"
              style={{
                backgroundColor: '#FAF3E2',
                color: '#2A1E24',
              }}
            >
              {series.seriesCode}
            </span>
          )}
          <div className="flex items-center justify-center rounded-full bg-[#241E2B]/85 p-1 border-[1.5px] border-[#2A1E24]">
            {locked ? (
              <Lock className="w-4 h-4 text-white/85" />
            ) : (
              <FoilCrestGlyph
                kind={series.crestKind}
                color={series.accentHex}
                secondary={series.secondaryHex}
                size={crestSize}
              />
            )}
          </div>
          {(size === 'md' || size === 'lg') && (
            <span className="mt-1 rounded bg-[#241E2B]/85 px-1 py-0.5 text-[7.5px] font-black uppercase tracking-tight text-[#FAF4E6] leading-tight">
              {series.seriesTitle}
            </span>
          )}
        </div>

        {/* Bottom Zigzag Serrated Crimp Seal */}
        <div
          className={`relative z-10 w-full shrink-0 border-t-2 border-[#2A1E24] ${
            size === 'xs' ? 'h-[6px]' : 'h-[8px]'
          }`}
          style={{
            backgroundColor: '#252934',
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 2px, transparent 2px, transparent 5px)',
          }}
        />

        {/* Optional card count corner pip */}
        {typeof count === 'number' && count > 0 && (
          <span className="absolute right-1 top-2.5 z-20 rounded-md bg-[#2A1E24] px-1 py-0.5 font-mono text-[9px] font-black text-[#FCE08B] border border-[#FCE08B]/70 leading-none">
            ×{count}
          </span>
        )}

        {/* Optional rarity gem corner badge */}
        {rarityIcon && (
          <span className="absolute left-1 bottom-2.5 z-20 inline-flex items-center justify-center rounded-md bg-[#2A1E24]/85 p-0.5 border border-white/30">
            <GameIcon name={rarityIcon} size={11} />
          </span>
        )}
      </div>
    </div>
  );
};

/**
 * Displays real featured items from a Series PLUS shimmering `?` Mystery Secret silhouettes
 * so treasure hunting feels exciting and tangible!
 */
export const SeriesItemsTeaserStrip: React.FC<{
  collectionId: CollectionId;
  discoveredSet: Set<string>;
  visibleCount?: number;
  mysteryCount?: number;
  thumbSize?: number;
  compact?: boolean;
}> = ({
  collectionId,
  discoveredSet,
  visibleCount = 3,
  mysteryCount = 2,
  thumbSize = 36,
  compact = false,
}) => {
  const lineup = useMemo(
    () => getSeriesLineupPreview(collectionId, visibleCount, mysteryCount),
    [collectionId, visibleCount, mysteryCount]
  );

  if (lineup.totalInSeries === 0) return null;

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {lineup.visibleItems.map((item) => {
        const owned = discoveredSet.has(item.catalogId);
        const rMeta = RARITY_META[item.rarity];
        return (
          <div
            key={item.catalogId}
            title={item.name}
            className="relative flex items-center justify-center rounded-lg border-2 border-[var(--cel-ink)] bg-[var(--cel-paper-well)] overflow-hidden shrink-0"
            style={{
              width: thumbSize + 8,
              height: thumbSize + 8,
              boxShadow: owned
                ? 'inset 0 0 0 1.5px #2F7D5C, 1.5px 2px 0 0 rgba(42,30,36,0.28)'
                : `inset 0 0 0 1.5px ${rMeta.borderColor}, 1.5px 2px 0 0 rgba(42,30,36,0.28)`,
            }}
          >
            <ItemIllustration item={item} size={thumbSize} />
            {owned && (
              <span className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[var(--cel-ink)] bg-[#2F7D5C] text-white">
                <Check className="h-2.5 w-2.5" strokeWidth={3} />
              </span>
            )}
          </div>
        );
      })}

      {/* High-Rarity Chase Preview Items (full color preview) */}
      {lineup.mysteryItems.map((item) => {
        const revealed = discoveredSet.has(item.catalogId);
        const rMeta = RARITY_META[item.rarity];
        return (
          <div
            key={item.catalogId}
            title={`${item.name} (${rMeta.label})`}
            className={`relative flex items-center justify-center rounded-lg border-2 border-[var(--cel-ink)] overflow-hidden shrink-0 ${
              revealed ? 'bg-[#D8F3E5] dark:bg-[#194032]' : 'bg-[#342646]'
            }`}
            style={{
              width: thumbSize + 8,
              height: thumbSize + 8,
              boxShadow: '1.5px 2px 0 0 rgba(42,30,36,0.32)',
            }}
          >
            <ItemIllustration item={item} size={thumbSize} />
            {revealed ? (
              <span className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[var(--cel-ink)] bg-[#2F7D5C] text-white">
                <Check className="h-2.5 w-2.5" strokeWidth={3} />
              </span>
            ) : (
              <span className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[var(--cel-ink)] bg-[#F4C549] text-[#2A1E24]">
                <Sparkles className="h-2.5 w-2.5" />
              </span>
            )}
          </div>
        );
      })}

      {/* Exclusive Mythic Grand Prize Preview Slot */}
      {lineup.grandPrizeItem && (
        <div
          title={`100% Series Mythic Grand Prize: ${lineup.grandPrizeItem.name}`}
          className="relative flex items-center justify-center rounded-lg border-2 border-[var(--cel-ink)] bg-[#342646] overflow-hidden shrink-0"
          style={{
            width: thumbSize + 10,
            height: thumbSize + 10,
            boxShadow: 'inset 0 0 0 2px #E6A826, 2px 2.5px 0 0 rgba(42,30,36,0.38)',
          }}
        >
          <ItemIllustration item={lineup.grandPrizeItem} size={thumbSize} />
          <span className="absolute left-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[var(--cel-ink)] bg-[#F4C549] text-[#2A1E24]">
            <Crown className="h-2.5 w-2.5" strokeWidth={2.5} />
          </span>
          {discoveredSet.has(lineup.grandPrizeItem.catalogId) && (
            <span className="absolute right-0.5 bottom-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[var(--cel-ink)] bg-[#2F7D5C] text-white">
              <Check className="h-2.5 w-2.5" strokeWidth={3} />
            </span>
          )}
        </div>
      )}

      {!compact && lineup.totalInSeries > visibleCount + mysteryCount && (
        <span className="text-[10px] font-mono-num font-black text-[var(--text-muted)] pl-0.5">
          +{lineup.totalInSeries - visibleCount - mysteryCount}
        </span>
      )}
    </div>
  );
};

/**
 * Horizontal gleaming "Series Booster Packs" shelf showing unlocked foil packs,
 * featured item teasers, and `?` mystery secrets so players build instant excitement
 * and familiarity with every collectible series!
 */
export const SeriesPackShowcaseShelf: React.FC<{
  studioLevel: number;
  discoveredSet: Set<string>;
  claimedGrandPrizeIds?: string[];
  onSelectSeries?: (collectionId: CollectionId) => void;
  title?: string;
}> = ({
  studioLevel,
  discoveredSet,
  claimedGrandPrizeIds = [],
  onSelectSeries,
  title = 'Series Foil Packs & Mythic Prizes',
}) => {
  const seriesCards = useMemo(() => {
    const infos = COLLECTION_SETS.map((col) => ({
      col,
      info: getSeriesCompletionInfo(col.id, discoveredSet, claimedGrandPrizeIds),
    }));
    const unlocked = infos.filter((x) => x.info.isUnlocked);
    const lockedNext = infos.filter((x) => !x.info.isUnlocked).slice(0, 2);
    return [...unlocked, ...lockedNext];
  }, [discoveredSet, claimedGrandPrizeIds]);

  return (
    <section className="cel-panel-canvas p-4 space-y-3">
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <h3 className="font-display text-sm sm:text-base font-black leading-tight text-[var(--text-ink)]">
            {title}
          </h3>
        </div>
        <span
          className="inline-flex items-center gap-1 rounded-full border-[1.75px] border-[var(--cel-ink)] bg-[#F4C549] px-2.5 py-0.5 font-mono-num text-[10px] font-black text-[#2A1E24] shrink-0 whitespace-nowrap"
          style={{ boxShadow: 'inset 0 1px 0 #FFF3BE, 0 1.5px 0 rgba(42,30,36,0.25)' }}
          title="Complete 100% of a series to win its Mythic Grand Prize & unlock the next pack!"
        >
          <Crown className="w-3 h-3" />
          <span>100% → Mythic</span>
        </span>
      </div>

      <div className="relative z-10 flex gap-3 overflow-x-auto pb-2 pt-0.5 -mx-1 px-1">
        {seriesCards.map(({ col, info }) => {
          const unlocked = info.isUnlocked;
          const readyToClaim = info.isComplete && !info.isGrandPrizeClaimed;
          return (
            <button
              key={col.id}
              type="button"
              disabled={!onSelectSeries}
              onClick={() => {
                if (!onSelectSeries) return;
                soundEngine.playPop();
                onSelectSeries(col.id);
              }}
              className={`cel-box ${onSelectSeries ? 'cel-box-interactive' : ''} group shrink-0 w-[254px] rounded-2xl p-3 text-left flex flex-col gap-2.5 ${
                readyToClaim
                  ? 'bg-[#342646] text-[#FAF5EA]'
                  : unlocked
                    ? 'bg-[var(--cel-ledger-row)] text-[var(--text-ink)]'
                    : 'bg-[var(--cel-paper-well)] text-[var(--text-ink)] opacity-85 hover:opacity-100'
              }`}
              style={{
                borderWidth: '2.5px',
                borderStyle: unlocked || readyToClaim ? 'solid' : 'dashed',
                boxShadow: readyToClaim
                  ? 'inset 0 0 0 2.5px #E6A826, 3.5px 4.5px 0 0 var(--cel-shadow)'
                  : 'inset 2px 2px 0 var(--cel-bevel-light), inset -2px -2.5px 0 var(--cel-bevel-dark), 3px 4px 0 0 var(--cel-shadow)',
              }}
            >
              <div className="flex items-center gap-2.5">
                <FoilBoosterPackThumb
                  collectionId={col.id}
                  size="sm"
                  locked={!unlocked}
                  className={unlocked ? 'transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-2' : ''}
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-start justify-between gap-1">
                    <p
                      className={`font-display text-xs font-black leading-tight ${
                        readyToClaim ? 'text-[#FBE39A]' : 'text-[var(--text-ink)]'
                      }`}
                    >
                      {col.name}
                    </p>
                    {readyToClaim && (
                      <span className="inline-flex items-center gap-0.5 rounded-full border-[1.5px] border-[var(--cel-ink)] bg-[#F4C549] px-1.5 py-0.5 text-[9px] font-black text-[#2A1E24] shrink-0">
                        <Crown className="w-2.5 h-2.5" />
                        Claim
                      </span>
                    )}
                  </div>
                  {unlocked ? (
                    <div className="flex items-center gap-1.5">
                      <div className="h-2.5 flex-1 rounded-md bg-[#2B2127] border-[1.5px] border-[var(--cel-ink)] p-[1.5px] overflow-hidden">
                        <div
                          className="h-full rounded-[3px] transition-all"
                          style={{
                            width: `${Math.max(6, info.pct)}%`,
                            backgroundColor: info.isComplete ? '#F4C549' : col.accentColor,
                            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45)',
                          }}
                        />
                      </div>
                      <span
                        className={`font-mono-num text-[10px] font-black ${
                          readyToClaim ? 'text-[#FAF5EA]' : 'text-[var(--text-ink)]'
                        }`}
                      >
                        {info.foundCount}/{info.totalCount}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold leading-tight text-[var(--text-muted)]">
                        <Lock className="w-2.5 h-2.5 shrink-0 text-[var(--accent)]" />
                        <span>
                          {info.prerequisiteName} {info.prerequisiteFoundCount}/{info.prerequisiteTotalCount}
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <SeriesItemsTeaserStrip
                collectionId={col.id}
                discoveredSet={discoveredSet}
                visibleCount={unlocked ? 2 : 1}
                mysteryCount={1}
                thumbSize={30}
                compact
              />
            </button>
          );
        })}
      </div>
    </section>
  );
};

export interface RewardPackChoiceOption {
  id: string;
  label: string;
  subtitle: string;
  collectionId?: CollectionId;
  seriesOverride?: DeterministicFoilSeries;
  poolOverride?: MissionRewardPackSpec['pool'];
  foundCount?: number;
  totalCount?: number;
}

/**
 * Interactive "Choose Your Treasure Pack!" modal triggered when claiming mission rewards.
 * Lets the player pick WHICH unlocked Series Foil Pack (or specialty capsule) to open,
 * showing gleaming foil pack artwork, featured items in each series, and `?` mystery secrets!
 */
export const RewardPackPickerModal: React.FC<{
  reward: MissionRewardPackSpec;
  studioLevel: number;
  discoveredSet: Set<string>;
  bonusSpinTokenGranted?: boolean;
  onChoosePack: (chosenSpec: MissionRewardPackSpec) => void;
  onPreviewSeries?: (collectionId: CollectionId) => void;
  onCancel: () => void;
}> = ({
  reward,
  studioLevel,
  discoveredSet,
  bonusSpinTokenGranted = false,
  onChoosePack,
  onPreviewSeries,
  onCancel,
}) => {
  const allItems = useMemo(() => getAllCatalogItems(), []);

  const { unlockedOptions, lockedSeries } = useMemo(() => {
    const unlockedCols = COLLECTION_SETS.filter((c) =>
      isCollectionUnlocked(c.id, studioLevel, discoveredSet)
    );
    const lockedCols = COLLECTION_SETS.filter(
      (c) => !isCollectionUnlocked(c.id, studioLevel, discoveredSet)
    ).map((col) => ({
      col,
      info: getSeriesCompletionInfo(col.id, discoveredSet),
    }));

    const list: RewardPackChoiceOption[] = [];

    if (reward.pool === 'salon') {
      const salonItems = allItems.filter(
        (it) =>
          !it.isSeriesGrandPrize &&
          (Boolean(it.salonRef) || it.category === 'hair' || it.category === 'beauty')
      );
      const found = salonItems.filter((i) => discoveredSet.has(i.catalogId)).length;
      list.push({
        id: 'specialty_salon',
        label: 'Salon Glam Capsule',
        subtitle: 'Wigs, bangs, brows, lashes, makeup & nail art',
        seriesOverride: SALON_CAPSULE_SERIES,
        poolOverride: 'salon',
        foundCount: found,
        totalCount: salonItems.length,
      });
    } else if (reward.pool === 'petsAndCurios') {
      const petItems = allItems.filter(
        (it) =>
          !it.isSeriesGrandPrize &&
          (it.category === 'plushie' || it.category === 'trinket' || Boolean(it.isDisplayOnly))
      );
      const found = petItems.filter((i) => discoveredSet.has(i.catalogId)).length;
      list.push({
        id: 'specialty_pets',
        label: 'Pets & Curios Capsule',
        subtitle: 'Plush companions, glass terrariums & shelf keepsakes',
        seriesOverride: COMPANION_CAPSULE_SERIES,
        poolOverride: 'petsAndCurios',
        foundCount: found,
        totalCount: petItems.length,
      });
    }

    for (const col of unlockedCols) {
      const info = getSeriesCompletionInfo(col.id, discoveredSet);
      list.push({
        id: `series_${col.id}`,
        label: col.name,
        subtitle: col.description,
        collectionId: col.id,
        poolOverride: 'collection',
        foundCount: info.foundCount,
        totalCount: info.totalCount,
      });
    }

    return { unlockedOptions: list, lockedSeries: lockedCols };
  }, [allItems, discoveredSet, reward.pool, studioLevel]);

  const content = (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Choose your reward foil pack"
    >
      <div className="relative w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden rounded-3xl border-2 border-[var(--border-strong)] bg-[var(--bg-page)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-[var(--border-strong)]/70 bg-[var(--bg-card)] px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h2 className="font-display text-base sm:text-lg font-black text-[var(--text-primary)] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span>Pick a Pack</span>
            </h2>
            <span className="rounded-full bg-[var(--bg-subtle)] border border-[var(--border-strong)] px-2 py-0.5 font-mono text-xs font-black text-[var(--text-primary)]">
              ×{reward.count}
            </span>
            {reward.minRarity && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-primary)]">
                <GameIcon name={RARITY_GAME_ICON[reward.minRarity]} size={12} />
                {RARITY_META[reward.minRarity].label}+
              </span>
            )}
            {bonusSpinTokenGranted && <SpinTokenCoinBadge count={1} compact />}
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onCancel();
            }}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
            aria-label="Close pack picker"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Selectable Unlocked Packs + Upcoming Series-Gated Locked Packs */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-3.5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {unlockedOptions.map((opt) => {
              const pct =
                opt.totalCount && opt.totalCount > 0
                  ? Math.round(((opt.foundCount ?? 0) / opt.totalCount) * 100)
                  : 0;
              const isPreferred = Boolean(
                reward.collectionId && opt.collectionId === reward.collectionId
              );
              const grandPrize = opt.collectionId
                ? getSeriesGrandPrizeItem(opt.collectionId)
                : null;
              return (
                <div
                  key={opt.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    soundEngine.playReveal('rare');
                    onChoosePack({
                      ...reward,
                      pool: opt.poolOverride ?? reward.pool,
                      collectionId: opt.collectionId,
                      packTitle: `${opt.label} Pack`,
                      guaranteedCategories: reward.guaranteedCategories,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      soundEngine.playReveal('rare');
                      onChoosePack({
                        ...reward,
                        pool: opt.poolOverride ?? reward.pool,
                        collectionId: opt.collectionId,
                        packTitle: `${opt.label} Pack`,
                        guaranteedCategories: reward.guaranteedCategories,
                      });
                    }
                  }}
                  className={`group relative flex flex-col gap-2 rounded-2xl border-2 p-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-lg cursor-pointer ${
                    isPreferred
                      ? 'border-[var(--accent)] bg-[var(--bg-card)] shadow-md'
                      : 'border-[var(--border-strong)]/80 bg-[var(--bg-card)]'
                  }`}
                >
                  {isPreferred && (
                    <span className="absolute right-2 top-2 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">
                      Mission Pick
                    </span>
                  )}
                  <div className="flex items-center gap-2.5">
                    <FoilBoosterPackThumb
                      collectionId={opt.collectionId}
                      seriesOverride={opt.seriesOverride}
                      size="sm"
                      count={reward.count}
                      minRarity={reward.minRarity}
                      className="transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-2"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <h3 className="font-display text-sm font-black text-[var(--text-primary)] leading-tight group-hover:text-[var(--accent)] transition-colors pr-16">
                        {opt.label}
                      </h3>
                      {typeof opt.totalCount === 'number' && opt.totalCount > 0 && (
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 rounded-full bg-[var(--bg-page)] border border-[var(--border-subtle)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--accent)]"
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                          <span className="font-mono text-[10px] font-extrabold text-[var(--text-primary)]">
                            {opt.foundCount}/{opt.totalCount}
                          </span>
                        </div>
                      )}
                      {grandPrize && (
                        <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/12 px-2 py-1 text-[10px] font-extrabold leading-tight text-amber-200">
                          <Crown className="h-3 w-3 shrink-0 text-amber-400" />
                          <span>100% Prize: {grandPrize.name}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {opt.collectionId && (
                    <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-1.5">
                      <SeriesItemsTeaserStrip
                        collectionId={opt.collectionId}
                        discoveredSet={discoveredSet}
                        visibleCount={2}
                        mysteryCount={1}
                        thumbSize={30}
                        compact
                      />
                      {onPreviewSeries && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            soundEngine.playClick();
                            onPreviewSeries(opt.collectionId!);
                          }}
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 text-[11px] font-extrabold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview All
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {lockedSeries.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                <Lock className="w-3.5 h-3.5 text-amber-400" />
                <span>Complete a Series to Unlock</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {lockedSeries.slice(0, 4).map(({ col, info }) => (
                  <div
                    key={col.id}
                    className="flex flex-col gap-1.5 rounded-2xl border-2 border-dashed border-[var(--border-strong)]/55 bg-[var(--bg-card)]/60 p-2.5 opacity-85"
                  >
                    <div className="flex items-center gap-2.5">
                      <FoilBoosterPackThumb collectionId={col.id} size="xs" locked />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="font-display text-xs font-black leading-tight text-[var(--text-primary)]">
                          {col.name}
                        </p>
                        <p className="inline-flex items-center gap-1 text-[10px] font-bold leading-tight text-amber-300">
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span>
                            {info.prerequisiteName} ({info.prerequisiteFoundCount}/
                            {info.prerequisiteTotalCount})
                          </span>
                        </p>
                      </div>
                      {onPreviewSeries && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onPreviewSeries(col.id);
                          }}
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 text-[10px] font-extrabold text-[var(--text-primary)] hover:border-[var(--accent)]"
                        >
                          <Eye className="h-3 w-3" />
                          Preview
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
};

const MYTHIC_CHASE_SERIES: DeterministicFoilSeries = {
  id: 'series_mythic_24k',
  seriesCode: '24K MYTHIC',
  seriesTitle: 'Mythic Chase',
  editionTag: '24K GOLD FOIL',
  chaseOddsLabel: 'MYTHIC CHASE',
  wrapperGradient: 'linear-gradient(148deg, #4B3110 0%, #B57F22 36%, #7E4816 68%, #2D1B0B 100%)',
  rimGradient: 'linear-gradient(135deg, #FFF8DC 0%, #F2C96B 36%, #2DD4BF 70%, #8AB4F0 100%)',
  crimpBg:
    'repeating-linear-gradient(90deg, rgba(255,248,220,0.56) 0px, rgba(255,248,220,0.56) 2px, rgba(90,56,14,0.6) 2px, rgba(90,56,14,0.6) 5px)',
  accentHex: '#F6D379',
  secondaryHex: '#FFF6D6',
  inkHex: '#2C1A08',
  patternKind: 'brocade',
  crestKind: 'crown',
};

/**
 * Picks enticing showcase items + mystery secrets unlocked at a given Studio Level (0..7)
 * so players immediately SEE the gorgeous outfits, pets, hair & foil packs they can work towards!
 */
export function getLevelShowcasePreview(
  targetLevel: number,
  visibleCount = 5,
  mysteryCount = 2
): {
  unlockedCollections: CollectionId[];
  isMythicTier: boolean;
  visibleItems: CatalogItem[];
  mysteryItems: CatalogItem[];
} {
  const unlockedCollections: CollectionId[] = COLLECTION_SETS.filter(
    (col) => getCollectionUnlockLevel(col.id) === targetLevel
  ).map((col) => col.id);
  const isMythicTier = targetLevel >= 10;
  const all = getAllCatalogItems().filter((it) => !it.catalogId.startsWith('atelier_'));

  let pool: CatalogItem[];
  if (unlockedCollections.length > 0) {
    const colSet = new Set(unlockedCollections);
    pool = all.filter((it) => colSet.has(it.collectionId));
  } else if (targetLevel >= 10) {
    pool = all.filter((it) => it.rarity === 'mythic' || it.collectionId === 'grandCouture');
    if (pool.length < visibleCount + mysteryCount) {
      pool = all.filter((it) => it.rarity === 'mythic' || it.rarity === 'epic');
    }
  } else if (targetLevel >= 7) {
    pool = all.filter((it) => it.rarity === 'epic' || it.rarity === 'mythic');
  } else {
    pool = all.filter((it) => it.rarity === 'rare' || it.rarity === 'uncommon');
  }

  // Sort by visual excitement: dresses, hair, pets, shoes, tops, bags, high rarity & stylePower
  const byExcitement = [...pool].sort((a, b) => {
    const rd = RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity];
    if (rd !== 0) return rd;
    return b.stats.stylePower - a.stats.stylePower;
  });

  const usedIds = new Set<string>();
  const mysteryItems: CatalogItem[] = [];
  const usedMysteryCats = new Set<string>();
  for (const item of byExcitement) {
    if (mysteryItems.length >= mysteryCount) break;
    if (usedMysteryCats.has(item.category) && byExcitement.length > mysteryCount * 2) continue;
    mysteryItems.push(item);
    usedIds.add(item.catalogId);
    usedMysteryCats.add(item.category);
  }
  for (const item of byExcitement) {
    if (mysteryItems.length >= mysteryCount) break;
    if (usedIds.has(item.catalogId)) continue;
    mysteryItems.push(item);
    usedIds.add(item.catalogId);
  }

  const preferredCats = [
    'fullBody',
    'plushie',
    'hair',
    'top',
    'shoes',
    'bag',
    'bottom',
    'hat',
    'aura',
    'jewelry',
    'trinket',
  ];
  const remaining = byExcitement.filter((it) => !usedIds.has(it.catalogId));
  const visibleItems: CatalogItem[] = [];

  // Interleave across unlocked collections when a level unlocks 2 series (e.g. Lv.2 90s + Kawaii, Lv.4 Space + Witchy)
  for (const cat of preferredCats) {
    if (visibleItems.length >= visibleCount) break;
    const match = remaining.find((it) => it.category === cat && !usedIds.has(it.catalogId));
    if (match) {
      visibleItems.push(match);
      usedIds.add(match.catalogId);
    }
  }
  for (const item of remaining) {
    if (visibleItems.length >= visibleCount) break;
    if (usedIds.has(item.catalogId)) continue;
    visibleItems.push(item);
    usedIds.add(item.catalogId);
  }

  return {
    unlockedCollections,
    isMythicTier,
    visibleItems,
    mysteryItems,
  };
}

/**
 * Clean, image-first visual showcase of the Foil Packs, droppable items, and `?` Mystery Secrets
 * players unlock by reaching a future Studio Level — making progression visually irresistible!
 */
export const LevelGoalItemsShowcase: React.FC<{
  targetLevel: number;
  currentLevel: number;
  discoveredSet?: Set<string>;
  compact?: boolean;
}> = ({ targetLevel, currentLevel, discoveredSet, compact = false }) => {
  const safeDiscovered = discoveredSet ?? new Set<string>();
  const isReached = currentLevel >= targetLevel;

  const showcase = useMemo(
    () => getLevelShowcasePreview(targetLevel, compact ? 4 : 5, compact ? 1 : 2),
    [targetLevel, compact]
  );

  const thumbSize = compact ? 38 : 52;
  const tileSize = thumbSize + 10;

  return (
    <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
      {/* Gleaming Foil Series Pack(s) unlocked at this level */}
      {showcase.unlockedCollections.length > 0 ? (
        <div className="flex items-center -space-x-2 shrink-0 pr-1">
          {showcase.unlockedCollections.slice(0, 2).map((colId, idx) => (
            <div
              key={colId}
              className={idx === 1 ? 'rotate-6 translate-y-0.5' : '-rotate-3'}
              title={COLLECTION_SERIES[colId]?.seriesTitle}
            >
              <FoilBoosterPackThumb
                collectionId={colId}
                size={compact ? 'xs' : 'sm'}
              />
            </div>
          ))}
        </div>
      ) : showcase.isMythicTier ? (
        <div className="shrink-0 -rotate-2">
          <FoilBoosterPackThumb
            seriesOverride={MYTHIC_CHASE_SERIES}
            size={compact ? 'xs' : 'sm'}
            minRarity="mythic"
          />
        </div>
      ) : null}

      {/* Visual Divider */}
      <span className="h-8 w-[2px] shrink-0 rounded-full bg-[var(--cel-ink)]/25" aria-hidden="true" />

      {/* Crisp Hand-Inked Visual Item Tiles to Work Towards */}
      <div className="flex items-center gap-2 shrink-0">
        {showcase.visibleItems.map((item) => {
          const owned = safeDiscovered.has(item.catalogId);
          const rMeta = RARITY_META[item.rarity];
          return (
            <div
              key={item.catalogId}
              title={`${item.name} (${rMeta.label})`}
              className="relative flex items-center justify-center rounded-xl border-2 border-[var(--cel-ink)] bg-[var(--cel-paper)] overflow-hidden shrink-0"
              style={{
                width: tileSize,
                height: tileSize,
                backgroundColor: rMeta.softBg,
                boxShadow: owned
                  ? 'inset 0 0 0 1.5px #2F7D5C, 2px 2.5px 0 0 rgba(42,30,36,0.32)'
                  : 'inset 1.5px 1.5px 0 rgba(255,255,255,0.55), 2px 2.5px 0 0 rgba(42,30,36,0.32)',
              }}
            >
              <ItemIllustration item={item} size={thumbSize} />
              <span
                className="absolute left-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[var(--cel-ink)] bg-[#2A1E24]/85"
                aria-hidden="true"
              >
                <GameIcon name={RARITY_GAME_ICON[item.rarity]} size={9} />
              </span>
              {owned ? (
                <span className="absolute right-0.5 bottom-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[var(--cel-ink)] bg-[#2F7D5C] text-white">
                  <Check className="h-2.5 w-2.5" strokeWidth={3} />
                </span>
              ) : !isReached ? (
                <span className="absolute right-0.5 bottom-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[var(--cel-ink)] bg-[#2A1E24] text-[#F4C549]">
                  <Lock className="h-2 w-2" />
                </span>
              ) : null}
            </div>
          );
        })}

        {/* Mystery Secret Chase Silhouettes */}
        {showcase.mysteryItems.map((item) => {
          const revealed = isReached && safeDiscovered.has(item.catalogId);
          const rMeta = RARITY_META[item.rarity];
          return (
            <div
              key={item.catalogId}
              title={
                revealed
                  ? `Secret Found: ${item.name}`
                  : `Lv.${targetLevel} Mystery ${rMeta.label} Secret`
              }
              className={`relative flex items-center justify-center rounded-xl border-2 border-[var(--cel-ink)] overflow-hidden shrink-0 ${
                revealed ? 'bg-[#F9EED7] dark:bg-[#402E17]' : 'bg-[#342646]'
              }`}
              style={{
                width: tileSize,
                height: tileSize,
                boxShadow: 'inset 0 0 0 1.75px #E6A826, 2px 2.5px 0 0 rgba(42,30,36,0.38)',
              }}
            >
              <div className={revealed ? '' : 'opacity-65 scale-95'}>
                <ItemIllustration item={item} size={thumbSize} silhouetteOnly={!revealed} />
              </div>
              {!revealed ? (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] border-[var(--cel-ink)] bg-[#F4C549] text-[#2A1E24] font-black text-xs">
                    ?
                  </span>
                </span>
              ) : (
                <span className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[var(--cel-ink)] bg-[#F4C549] text-[#2A1E24]">
                  <Sparkles className="h-2.5 w-2.5" />
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
