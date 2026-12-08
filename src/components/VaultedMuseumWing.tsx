import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Check,
  Crown,
  Gift,
  Landmark,
  Shirt,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS, RARITY_META } from '../game/itemEngine';
import {
  ALL_VAULT_CATALOG_ITEMS,
  countOwnedVaultArtifacts,
  CURATOR_RANKS,
  getCuratorRank,
  getCurrentCalendarMonth,
  isVaultedMonth,
  MONTHLY_VAULT_CAPSULES,
} from '../game/monthlyVault';
import { CatalogItem, OwnedItem } from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { ItemIllustration } from './ItemIllustration';
import { useShowItemNames } from '../context/DisplayPrefsContext';
import { GridSizeToggle, useGridDensity } from './GridSizeToggle';

interface VaultedMuseumWingProps {
  inventory: OwnedItem[];
  discoveredIds: string[];
  equippedIdSet: Set<string>;
  wishlistCatalogIds: string[];
  claimedMuseumWingMonths: number[];
  curatorFrameUnlocked: boolean;
  onToggleWishlist: (catalogId: string) => void;
  onQuickWearItem: (instanceId: string) => void;
  onClaimMuseumWingReward: (month: number) => void;
}

export const VaultedMuseumWing: React.FC<VaultedMuseumWingProps> = ({
  inventory,
  discoveredIds,
  equippedIdSet,
  wishlistCatalogIds,
  claimedMuseumWingMonths,
  curatorFrameUnlocked,
  onToggleWishlist,
  onQuickWearItem,
  onClaimMuseumWingReward,
}) => {
  const { showItemNames } = useShowItemNames();
  const activeMonth = getCurrentCalendarMonth();
  const [selectedMonth, setSelectedMonth] = useState<number>(activeMonth);
  const [gridDensity, setGridDensity] = useGridDensity('cc_museum_density', 'md');
  const [inspectedArtifact, setInspectedArtifact] = useState<{
    catalog: CatalogItem;
    owned: OwnedItem;
  } | null>(null);

  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);
  const wishlistSet = useMemo(() => new Set(wishlistCatalogIds), [wishlistCatalogIds]);

  const ownedByCatalog = useMemo(() => {
    const map: Record<string, OwnedItem[]> = {};
    for (const it of inventory) {
      if (!map[it.catalogId]) map[it.catalogId] = [];
      map[it.catalogId].push(it);
    }
    return map;
  }, [inventory]);

  const totalOwnedVaulted = useMemo(
    () => countOwnedVaultArtifacts(inventory, discoveredIds),
    [inventory, discoveredIds]
  );
  const curatorRankInfo = useMemo(() => getCuratorRank(totalOwnedVaulted), [totalOwnedVaulted]);

  const activeWing = useMemo(
    () =>
      MONTHLY_VAULT_CAPSULES.find((c) => c.month === selectedMonth) ?? MONTHLY_VAULT_CAPSULES[0],
    [selectedMonth]
  );

  const wingRecoveredCount = useMemo(
    () =>
      activeWing.items.filter(
        (it) => discoveredSet.has(it.catalogId) || (ownedByCatalog[it.catalogId]?.length ?? 0) > 0
      ).length,
    [activeWing, discoveredSet, ownedByCatalog]
  );

  const wingComplete = wingRecoveredCount >= activeWing.items.length;
  const wingClaimed = claimedMuseumWingMonths.includes(activeWing.month);
  const wingIsRetired = isVaultedMonth(activeWing.month);

  return (
    <div className="space-y-4 rounded-3xl border-2 border-[#D4AF37]/50 bg-gradient-to-b from-[#130E1A] via-[#1B1426] to-[#110C17] p-4 sm:p-5 text-[#F8F5EE] shadow-2xl">
      {/* LUXURY DARK-VELVET MUSEUM CURATOR HEADER */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D4AF37]/30 pb-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#D4AF37]/60 bg-[#D4AF37]/15 px-2.5 py-0.5 font-mono-num text-[10px] font-black uppercase tracking-widest text-[#FDE047]">
              <Landmark className="h-3.5 w-3.5" />
              Vaulted Collection Museum
            </span>
            <span
              className="rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-[#130E1A]"
              style={{ backgroundColor: curatorRankInfo.current.accentColor }}
            >
              ♛ {curatorRankInfo.current.title}
            </span>
          </div>
          <h2 className="font-display mt-1.5 text-xl sm:text-2xl font-black tracking-tight text-[#FEF9C3]">
            Grand Velvet Archive · 12 Monthly Wings
          </h2>
          <p className="mt-0.5 text-xs text-[#CBD5E1]/85">
            Inspect discontinued Monthly Vault artifacts, view hunt provenance plaques, and star missing pieces for Grail Radar alerts.
          </p>
        </div>

        {/* Curator Rank Progress Box */}
        <div className="w-full sm:w-64 rounded-2xl border border-[#D4AF37]/40 bg-black/35 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#FDE047]">Artifacts Recovered</span>
            <span className="font-mono-num font-black text-white">
              {totalOwnedVaulted} / {ALL_VAULT_CATALOG_ITEMS.length}
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] via-[#FDE047] to-[#F59E0B] transition-all duration-300"
              style={{ width: `${Math.max(4, Math.round(curatorRankInfo.progress * 100))}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#CBD5E1]">
            <span>{curatorRankInfo.current.perk}</span>
          </div>
          {curatorRankInfo.next && (
            <p className="mt-1 text-[10px] font-bold text-[#FDE047]">
              Next Rank: {curatorRankInfo.next.title} at {curatorRankInfo.next.minArtifacts} artifacts
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-1 border-t border-white/10 pt-2">
            {CURATOR_RANKS.filter((r) => r.minArtifacts > 0).map((rank) => {
              const reached = totalOwnedVaulted >= rank.minArtifacts;
              return (
                <span
                  key={rank.id}
                  className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                    reached
                      ? 'bg-[#D4AF37]/25 text-[#FDE047] border border-[#D4AF37]/50'
                      : 'bg-white/5 text-[#94A3B8]'
                  }`}
                >
                  {rank.minArtifacts}: {rank.title.split(' ')[0]}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* 12 MONTHLY EXHIBITION WING SELECTOR TABS (JAN – DEC) */}
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-6">
        {MONTHLY_VAULT_CAPSULES.map((wing) => {
          const recovered = wing.items.filter(
            (it) => discoveredSet.has(it.catalogId) || (ownedByCatalog[it.catalogId]?.length ?? 0) > 0
          ).length;
          const active = wing.month === selectedMonth;
          const isLiveNow = wing.month === activeMonth;
          return (
            <button
              key={wing.month}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSelectedMonth(wing.month);
              }}
              className={`relative flex flex-col items-start rounded-xl border px-2.5 py-2 text-left transition-all ${
                active
                  ? 'border-[#FDE047] bg-gradient-to-br from-[#35234A] to-[#231733] shadow-[0_0_16px_rgba(253,224,71,0.2)]'
                  : 'border-white/10 bg-white/5 hover:border-[#D4AF37]/50 hover:bg-white/10'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className="font-mono-num text-[10px] font-black uppercase tracking-wider text-[#FDE047]">
                  {wing.shortMonth}
                </span>
                {isLiveNow && (
                  <span className="rounded bg-[#16A34A] px-1 text-[8px] font-black text-white">
                    LIVE
                  </span>
                )}
              </div>
              <span className="mt-0.5 w-full truncate text-[11px] font-bold text-white">
                {wing.monthName}
              </span>
              <span className="font-mono-num text-[10px] font-semibold text-[#CBD5E1]">
                {recovered}/12
              </span>
            </button>
          );
        })}
      </div>

      {/* ACTIVE EXHIBITION WING PLAQUE & COMPLETION REWARD */}
      <div
        className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/50 p-4"
        style={{ background: activeWing.bannerGradient }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-black/45 px-2 py-0.5 font-mono-num text-[10px] font-black uppercase tracking-widest text-[#FDE047]">
                {wingIsRetired ? 'VAULTED EXHIBITION WING' : 'ACTIVE MONTHLY CAPSULE WING'}
              </span>
              <span className="rounded bg-white/15 px-2 py-0.5 font-mono-num text-[10px] font-bold text-white">
                {activeWing.shortMonth} {activeWing.year}
              </span>
            </div>
            <h3 className="font-display mt-1 text-lg sm:text-xl font-black text-white">
              {activeWing.wingTitle} — {wingRecoveredCount}/12 Recovered
            </h3>
            <p className="mt-0.5 text-xs text-white/80">{activeWing.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <GridSizeToggle value={gridDensity} onChange={setGridDensity} tone="dark" />
            {wingClaimed ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#34D399]/60 bg-[#065F46]/80 px-3 py-2 text-xs font-black text-[#A7F3D0]">
                <Check className="h-4 w-4" />
                Wing Mastered · Archive Prize Claimed
              </span>
            ) : wingComplete ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playReveal('mythic');
                  onClaimMuseumWingReward(activeWing.month);
                }}
                className="flex items-center gap-1.5 rounded-xl bg-[#FBBF24] px-3.5 py-2 text-xs font-black text-[#130E1A] shadow-lg hover:brightness-105 whitespace-nowrap"
              >
                <Crown className="h-4 w-4" />
                <span>Claim Archive Pack + Curator&apos;s Crown Frame!</span>
              </button>
            ) : (
              <div className="rounded-xl border border-[#D4AF37]/40 bg-black/40 px-3 py-2 text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#FDE047]">
                  12/12 Wing Completion Prize
                </p>
                <p className="mt-0.5 flex items-center justify-end gap-1.5 text-xs font-extrabold text-white">
                  <Gift className="h-3.5 w-3.5 text-[#E879F9]" />
                  <span>Bonus Archive Pack + Curator&apos;s Crown Frame</span>
                </p>
              </div>
            )}
          </div>
        </div>
        {curatorFrameUnlocked && (
          <p className="mt-2 text-[11px] font-bold text-[#FDE047]">
            ♛ Curator&apos;s Crown Frame is unlocked in your Lookbook Photo Studio!
          </p>
        )}
      </div>

      {/* 12 ILLUMINATED VELVET DISPLAY PEDESTALS */}
      <div
        className={
          gridDensity === 'lg'
            ? 'grid grid-cols-2 gap-3 sm:grid-cols-2 xl:grid-cols-3'
            : gridDensity === 'sm'
              ? 'grid grid-cols-4 gap-1.5 sm:grid-cols-6'
              : 'grid grid-cols-3 gap-2 sm:grid-cols-4'
        }
      >
        {activeWing.items.map((item) => {
          const copies = ownedByCatalog[item.catalogId] ?? [];
          const ownedCopy = copies[0] ?? null;
          const isOwned = Boolean(ownedCopy) || discoveredSet.has(item.catalogId);
          const isStarred = wishlistSet.has(item.catalogId);
          const isWearing = copies.some((c) => equippedIdSet.has(c.instanceId));
          const rMeta = RARITY_META[item.rarity];
          const displayRarity =
            item.sourceRarity === 'mythical'
              ? 'Mythical'
              : item.sourceRarity === 'legendary'
                ? 'Legendary'
                : rMeta.label;

          return (
            <div
              key={item.catalogId}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border transition-all ${
                isOwned
                  ? 'border-[#D4AF37]/70 bg-gradient-to-b from-[#231932] via-[#181124] to-[#120D1A] shadow-[0_8px_24px_rgba(0,0,0,0.45)] hover:-translate-y-0.5'
                  : isStarred
                    ? 'border-[#FBBF24]/70 bg-[#1B1526]/90'
                    : 'border-white/10 bg-white/[0.03]'
              }`}
            >
              {/* Volumetric Overhead Museum Spotlight Cone for Owned Artifacts */}
              {isOwned && (
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-50"
                  style={{
                    background: `radial-gradient(ellipse 64% 72% at 50% 6%, ${rMeta.borderColor} 0%, transparent 74%)`,
                  }}
                />
              )}

              <div className={`relative z-10 ${gridDensity === 'sm' ? 'p-1.5' : gridDensity === 'md' ? 'p-2' : 'p-3'}`}>
                {gridDensity !== 'sm' && (
                  <div className="mb-1.5 flex items-center justify-between gap-1">
                    <span
                      className="truncate rounded px-1.5 py-0.5 font-mono-num text-[8.5px] font-black uppercase tracking-wider"
                      style={{
                        backgroundColor: isOwned ? `${rMeta.borderColor}30` : `${rMeta.silhouetteStroke}28`,
                        color: isOwned ? '#FEF08A' : rMeta.mutedBorder,
                        border: `1px solid ${isOwned ? `${rMeta.borderColor}80` : `${rMeta.mutedBorder}55`}`,
                      }}
                    >
                      {displayRarity}
                    </span>

                    {isOwned ? (
                      <span className="shrink-0 rounded bg-[#D4AF37]/20 px-1.5 py-0.5 font-mono-num text-[8.5px] font-black text-[#FDE047]">
                        {isWearing ? 'ON ✓' : `×${Math.max(1, copies.length)}`}
                      </span>
                    ) : (
                      <span
                        className="shrink-0 font-mono-num text-[8.5px] font-bold uppercase"
                        style={{ color: rMeta.mutedBorder }}
                      >
                        LOCKED
                      </span>
                    )}
                  </div>
                )}

                {/* Velvet Display Pedestal Stage */}
                <button
                  type="button"
                  disabled={!ownedCopy}
                  onClick={() => {
                    if (!ownedCopy) return;
                    soundEngine.playClick();
                    setInspectedArtifact({ catalog: item, owned: ownedCopy });
                  }}
                  className={`relative flex ${
                    gridDensity === 'lg'
                      ? 'h-32 sm:h-40 p-2'
                      : gridDensity === 'sm'
                        ? 'h-16 sm:h-20 p-1'
                        : 'h-24 sm:h-28 p-1.5'
                  } w-full flex-col items-center justify-center rounded-xl border bg-black/30 transition-transform disabled:cursor-default group-hover:border-[#D4AF37]/40`}
                  style={{
                    borderColor: isOwned ? 'rgba(255,255,255,0.12)' : `${rMeta.mutedBorder}38`,
                  }}
                >
                  <div className={isOwned ? 'drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]' : 'opacity-80'}>
                    <ItemIllustration
                      item={item}
                      size={gridDensity === 'lg' ? 116 : gridDensity === 'sm' ? 48 : 80}
                      owned={ownedCopy ?? undefined}
                      silhouetteOnly={!isOwned}
                      showGenerateButton={isOwned}
                    />
                  </div>
                  {/* Velvet Pedestal Base Plinth */}
                  <div
                    className={`mt-1 ${gridDensity === 'sm' ? 'h-1.5 w-12' : 'h-2 w-24'} rounded-full ${
                      isOwned
                        ? 'bg-gradient-to-r from-[#854D0E] via-[#FDE047] to-[#854D0E] shadow-[0_0_12px_rgba(253,224,71,0.45)]'
                        : ''
                    }`}
                    style={
                      !isOwned
                        ? { backgroundColor: `${rMeta.mutedBorder}40` }
                        : undefined
                    }
                  />
                </button>

                {/* Gold Museum Nameplate OR Frosted Missing Artifact Plaque */}
                {isOwned ? (
                  <div className="mt-3 rounded-xl border border-[#D4AF37]/50 bg-gradient-to-r from-[#2E2212] via-[#3F2E14] to-[#2E2212] px-3 py-2 text-center shadow-inner" title={item.name}>
                    {showItemNames && (
                      <p className="font-display truncate text-xs sm:text-sm font-black text-[#FEF08A]">
                        {item.name}
                      </p>
                    )}
                    <p className="mt-0.5 truncate text-[10px] font-semibold text-[#FDE68A]/80">
                      {ownedCopy?.provenance?.acquisitionSource ?? activeWing.title}
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-center backdrop-blur-xs" title={item.name}>
                    <p className="font-mono-num text-[9px] font-black uppercase tracking-widest text-[#94A3B8]">
                      MISSING ARTIFACT · {activeWing.shortMonth} VAULT
                    </p>
                    {showItemNames && (
                      <p className="font-display mt-0.5 truncate text-xs font-bold text-white/75">
                        {item.name}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Pedestal Action Footer */}
              <div className="relative z-10 border-t border-white/10 px-3.5 py-2.5">
                {ownedCopy ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setInspectedArtifact({ catalog: item, owned: ownedCopy });
                      }}
                      className="flex-1 rounded-lg border border-[#D4AF37]/60 bg-[#D4AF37]/15 py-1.5 text-[11px] font-extrabold text-[#FEF08A] hover:bg-[#D4AF37]/30 whitespace-nowrap"
                    >
                      Inspect Provenance
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        onQuickWearItem(ownedCopy.instanceId);
                      }}
                      className="rounded-lg bg-[#FBBF24] px-2.5 py-1.5 text-[11px] font-black text-[#130E1A] hover:brightness-105 whitespace-nowrap"
                    >
                      {isWearing ? 'Wearing' : 'Try On'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPop();
                      onToggleWishlist(item.catalogId);
                    }}
                    className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                      isStarred
                        ? 'bg-[#FBBF24] text-[#130E1A]'
                        : 'border border-white/15 bg-white/10 text-[#FDE047] hover:bg-white/20'
                    }`}
                  >
                    <Star className={`h-3.5 w-3.5 ${isStarred ? 'fill-[#130E1A]' : ''}`} />
                    <span>{isStarred ? 'On Grail Radar ★' : 'Add to Grail Radar'}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ARTIFACT INSPECTION CARD MODAL (PROVENANCE PLAQUE + TRY ON) */}
      {inspectedArtifact &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex h-[100dvh] items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-md"
            onClick={() => setInspectedArtifact(null)}
          >
            <div
              className="relative w-full max-w-md max-h-[86dvh] overflow-y-auto rounded-3xl border-2 border-[#D4AF37] bg-gradient-to-b from-[#231833] via-[#161021] to-[#0E0A14] p-5 text-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 rounded bg-[#D4AF37]/20 px-2 py-0.5 font-mono-num text-[10px] font-black uppercase tracking-widest text-[#FDE047]">
                    <Sparkles className="h-3 w-3" />
                    {inspectedArtifact.catalog.vaultTag}
                  </span>
                  <h3 className="font-display mt-1 text-xl font-black text-[#FEF08A]">
                    {inspectedArtifact.catalog.name}
                  </h3>
                  <p className="text-xs text-[#CBD5E1]">
                    {inspectedArtifact.catalog.vaultWingName} · Serial #
                    {String(inspectedArtifact.owned.serialNumber).padStart(3, '0')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedArtifact(null)}
                  aria-label="Close artifact inspection"
                  className="rounded-xl bg-white/10 p-1.5 text-white hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-[#D4AF37]/40 bg-black/35 py-5">
                <ItemIllustration
                  item={inspectedArtifact.catalog}
                  size={210}
                  owned={inspectedArtifact.owned}
                />
                <div className="mt-2 h-3 w-40 rounded-full bg-gradient-to-r from-[#854D0E] via-[#FDE047] to-[#854D0E] shadow-[0_0_18px_rgba(253,224,71,0.5)]" />
              </div>

              {/* Engraved Gold Museum Provenance Plaque */}
              <div className="mt-4 rounded-2xl border border-[#D4AF37]/60 bg-gradient-to-r from-[#2D200F] via-[#3E2C13] to-[#2D200F] p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#FBBF24]">
                  <Award className="h-3.5 w-3.5" />
                  <span>Curator&apos;s Provenance Plaque</span>
                </div>
                <p className="mt-1.5 text-xs font-bold text-[#FEF9C3] leading-relaxed">
                  {inspectedArtifact.owned.provenance?.note ??
                    `Recovered from ${inspectedArtifact.owned.source} on ${new Date(
                      inspectedArtifact.owned.acquiredAt
                    ).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-[#D4AF37]/30 pt-2 text-[10px] font-semibold text-[#FDE68A]">
                  <span>
                    Date: {inspectedArtifact.owned.provenance?.acquiredDate ?? 'Archival Record'}
                  </span>
                  <span>·</span>
                  <span>
                    Source: {inspectedArtifact.owned.provenance?.acquisitionSource ?? inspectedArtifact.owned.source}
                  </span>
                  {inspectedArtifact.owned.provenance?.pricePaid && (
                    <>
                      <span>·</span>
                      <span>Paid: {inspectedArtifact.owned.provenance.pricePaid}</span>
                    </>
                  )}
                </div>
              </div>

              <p className="mt-3 text-xs italic text-[#CBD5E1]/90">
                &ldquo;{inspectedArtifact.catalog.flavorNote}&rdquo;
              </p>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    onQuickWearItem(inspectedArtifact.owned.instanceId);
                    setInspectedArtifact(null);
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FBBF24] py-2.5 text-xs font-black text-[#130E1A] hover:brightness-105"
                >
                  <Shirt className="h-4 w-4" />
                  <span>Try On Avatar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedArtifact(null)}
                  className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
