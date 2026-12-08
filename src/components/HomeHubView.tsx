import React from 'react';
import {
  Archive,
  ArrowRight,
  Compass,
  Crown,
  Gavel,
  Gift,
  Hammer,
  Lock,
  PackageOpen,
  Scissors,
  Shirt,
  Sparkles,
  Store,
  Swords,
  Table2,
  Target,
} from 'lucide-react';
import {
  FEATURE_UNLOCK_LEVEL,
  PITY_STAMPS_MAX,
  StyleRankInfo,
} from '../game/incentivesEngine';
import { getLevelStyleTier } from '../game/makerSkillsEngine';
import { getStudioBackdrop } from '../game/studioBackdrops';
import {
  AvatarLook,
  EquippedSlots,
  ItemCategory,
  OwnedItem,
  RoomThemeId,
} from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { CharacterId, CharacterPortrait } from './CharacterPortraits';
import { HighrisePaperDoll } from './HighrisePaperDoll';

export type HomeLocationDestination =
  | 'wardrobe'
  | 'storefront'
  | 'salon'
  | 'cabinet'
  | 'thrift'
  | 'pawn'
  | 'runway'
  | 'workshop'
  | 'auctions'
  | 'collections'
  | 'actions';

interface HomeHubViewProps {
  avatarName: string;
  avatarLook: AvatarLook;
  equipped: EquippedSlots;
  inventory: OwnedItem[];
  equippedWigId: string;
  layerOrder: ItemCategory[];
  activeCodexAuraId: string | null;
  roomTheme: RoomThemeId;
  catalogVersion: number;
  coins: number;
  prismGems: number;
  threadButtons: number;
  stylePower: number;
  equippedCount: number;
  ownedWigCount: number;
  discoveredCount: number;
  totalCatalogCount: number;
  rankInfo: StyleRankInfo;
  freeBinReady: boolean;
  freeBinWaitText: string;
  pityStamps: number;
  fleaLoyaltyStamps: number;
  duelsWon: number;
  auctionsWon: number;
  readyActionCount: number;
  dailySpinReady?: boolean;
  cabinetDisplayedCount?: number;
  cabinetLuckPct?: number;
  curatedDisplayCount?: number;
  storefrontStockedCount?: number;
  storefrontSalesCount?: number;
  nextMissionLabel: string | null;
  onNavigate: (dest: HomeLocationDestination) => void;
  onOpenLevelRoadmap: (highlightLevel?: number) => void;
  onDigFreeBin: () => void;
}

interface LocationCardSpec {
  id: HomeLocationDestination;
  title: string;
  subtitle: string;
  statusLine: string;
  highlightNote?: string;
  imageSrc: string;
  fallbackGradient: string;
  owner: CharacterId | 'player';
  ownerName: string;
  requiredLevel: number;
  icon: React.ReactNode;
}

export const HomeHubView: React.FC<HomeHubViewProps> = ({
  avatarName,
  avatarLook,
  equipped,
  inventory,
  equippedWigId,
  layerOrder,
  activeCodexAuraId,
  roomTheme,
  catalogVersion,
  threadButtons,
  stylePower,
  equippedCount,
  ownedWigCount,
  discoveredCount,
  totalCatalogCount,
  rankInfo,
  freeBinReady,
  freeBinWaitText,
  pityStamps,
  fleaLoyaltyStamps,
  duelsWon,
  auctionsWon,
  readyActionCount,
  dailySpinReady = false,
  cabinetDisplayedCount = 0,
  cabinetLuckPct = 0,
  curatedDisplayCount = 1,
  storefrontStockedCount = 0,
  storefrontSalesCount = 0,
  nextMissionLabel,
  onNavigate,
  onOpenLevelRoadmap,
  onDigFreeBin,
}) => {
  const currentLevel = rankInfo.current.rank;
  const displayName = avatarName.trim() || 'Your Stylist';
  const activeBackdrop = getStudioBackdrop(roomTheme);
  const currentTier = getLevelStyleTier(currentLevel);
  const nextRank = rankInfo.next;
  const discoveryPct =
    totalCatalogCount > 0 ? Math.round((discoveredCount / totalCatalogCount) * 100) : 0;

  const locations: LocationCardSpec[] = [
    {
      id: 'wardrobe',
      title: 'Closet & Fitting Room',
      subtitle: 'Dress, style backdrops & curate signature looks',
      statusLine: `${equippedCount} worn · ${inventory.length} items owned`,
      imageSrc: '/src/assets/images/boutique_studio_stage_1796429000684.jpg',
      fallbackGradient: 'linear-gradient(135deg, #1E293B 0%, #0F766E 100%)',
      owner: 'celeste',
      ownerName: 'Lady Celeste',
      requiredLevel: 1,
      icon: <Shirt className="h-3.5 w-3.5" />,
    },
    {
      id: 'thrift',
      title: 'Curio Shop & Crates',
      subtitle: 'Rip mystery blind boxes & rotating stock rack',
      statusLine: freeBinReady
        ? `Free Pack ready · Radar ${pityStamps}/${PITY_STAMPS_MAX}`
        : `Free Pack in ${freeBinWaitText} · Radar ${pityStamps}/${PITY_STAMPS_MAX}`,
      highlightNote: freeBinReady ? 'Free Pack Ready' : pityStamps >= PITY_STAMPS_MAX ? 'Chase Radar Ready' : undefined,
      imageSrc: '/src/assets/images/boutique_counter_tray_1796428024916.jpg',
      fallbackGradient: 'linear-gradient(135deg, #27272A 0%, #B45309 100%)',
      owner: 'margo',
      ownerName: 'Madame Margo',
      requiredLevel: 1,
      icon: <Store className="h-3.5 w-3.5" />,
    },
    {
      id: 'actions',
      title: 'Actions & Daily Spin',
      subtitle: 'Daily spin wheel, check-in trail, unlock goals & quests',
      statusLine: dailySpinReady
        ? `Free Daily Spin ready · ${readyActionCount} reward${readyActionCount === 1 ? '' : 's'} waiting`
        : readyActionCount > 0
          ? `${readyActionCount} reward${readyActionCount === 1 ? '' : 's'} ready to claim`
          : nextMissionLabel
            ? `Up next: ${nextMissionLabel}`
            : 'Track level goals & set progress',
      highlightNote: dailySpinReady
        ? 'Daily Spin Ready'
        : readyActionCount > 0
          ? `${readyActionCount} Ready`
          : undefined,
      imageSrc: '/src/assets/images/frost_velvet_banner_1796528170611.jpg',
      fallbackGradient: 'linear-gradient(135deg, #1E293B 0%, #6D28D9 100%)',
      owner: 'countessCurio',
      ownerName: 'Countess Velvet',
      requiredLevel: 1,
      icon: <Target className="h-3.5 w-3.5" />,
    },
    {
      id: 'salon',
      title: 'Beauty & Wig Salon',
      subtitle: 'Collectible hairstyles, lip gloss & eye mixer',
      statusLine: `${ownedWigCount} wig${ownedWigCount === 1 ? '' : 's'} collected`,
      imageSrc: '/src/assets/images/wig_salon_banner_1796428025238.jpg',
      fallbackGradient: 'linear-gradient(135deg, #1E293B 0%, #4F46E5 100%)',
      owner: 'baronessVinyl',
      ownerName: 'Baroness Couture',
      requiredLevel: FEATURE_UNLOCK_LEVEL.wigSalon,
      icon: <Sparkles className="h-3.5 w-3.5" />,
    },
    {
      id: 'storefront',
      title: 'My Boutique Storefront',
      subtitle: 'Stock your sales racks, tag prices & sell to visiting shoppers',
      statusLine: `${storefrontStockedCount}/8 stocked · ${storefrontSalesCount} sale${storefrontSalesCount === 1 ? '' : 's'} closed`,
      highlightNote: storefrontStockedCount > 0 ? 'Shop Open' : 'Open Store',
      imageSrc: '/src/assets/images/boutique_storefront_awning_1796586093453.jpg',
      fallbackGradient: 'linear-gradient(135deg, #0F172A 0%, #0D9488 100%)',
      owner: 'player',
      ownerName: displayName,
      requiredLevel: 1,
      icon: <Store className="h-3.5 w-3.5" />,
    },
    {
      id: 'cabinet',
      title: 'Curated Displays & Cabinet',
      subtitle: 'Curate custom collections in glass vitrines & framed gallery walls',
      statusLine: `${curatedDisplayCount} display${curatedDisplayCount === 1 ? '' : 's'} · ${cabinetDisplayedCount}/12 shown · +${cabinetLuckPct}% Luck`,
      highlightNote: cabinetDisplayedCount === 0 ? 'Curate Now' : undefined,
      imageSrc: '/src/assets/images/curated_gallery_exhibition_1796586094007.jpg',
      fallbackGradient: 'linear-gradient(135deg, #3A1F18 0%, #7C3F2C 100%)',
      owner: 'profStardust',
      ownerName: 'Prof. Starlight',
      requiredLevel: 1,
      icon: <Archive className="h-3.5 w-3.5" />,
    },
    {
      id: 'pawn',
      title: 'Flea Market & VIP Counter',
      subtitle: 'Dig thrift bins, weekend stalls & estate trunks',
      statusLine: `Loyalty ${fleaLoyaltyStamps}/5 · ${currentLevel >= 3 ? 'VIP Counter Open' : 'Thrift Bins Open'}`,
      imageSrc: '/src/assets/images/flea_canopy_hero_1796531327751.jpg',
      fallbackGradient: 'linear-gradient(135deg, #3D2B1F 0%, #B45309 100%)',
      owner: 'barnaby',
      ownerName: 'Big Barn',
      requiredLevel: FEATURE_UNLOCK_LEVEL.pawnMarket,
      icon: <Crown className="h-3.5 w-3.5" />,
    },
    {
      id: 'runway',
      title: 'Runway & Style Battles',
      subtitle: 'Walk the catwalk, rival duels & cover shoots',
      statusLine: `${duelsWon} duel${duelsWon === 1 ? '' : 's'} won · Earn Gems & XP`,
      imageSrc: '/src/assets/images/runway_stage_backdrop_1796531331032.jpg',
      fallbackGradient: 'linear-gradient(135deg, #1E1B4B 0%, #7C3AED 100%)',
      owner: 'sid',
      ownerName: 'Skater Sid',
      requiredLevel: 1,
      icon: <Swords className="h-3.5 w-3.5" />,
    },
    {
      id: 'workshop',
      title: 'Craft & DIY Atelier',
      subtitle: 'Sew trims, mend thrift finds & design boutique pieces',
      statusLine:
        currentLevel >= FEATURE_UNLOCK_LEVEL.workshop
          ? `${threadButtons} Thread & Buttons ready`
          : `Unlocks at Level ${FEATURE_UNLOCK_LEVEL.workshop}`,
      imageSrc: '/src/assets/images/atelier_sewing_banner_1796531329015.jpg',
      fallbackGradient: 'linear-gradient(135deg, #1E3A2F 0%, #2E7D5E 100%)',
      owner: 'pip',
      ownerName: 'Tailor Pip',
      requiredLevel: FEATURE_UNLOCK_LEVEL.workshop,
      icon: <Hammer className="h-3.5 w-3.5" />,
    },
    {
      id: 'auctions',
      title: 'Storage Locker Auctions',
      subtitle: 'Peek inside sealed lockers & outbid rivals',
      statusLine:
        currentLevel >= FEATURE_UNLOCK_LEVEL.auctions
          ? `${auctionsWon} locker${auctionsWon === 1 ? '' : 's'} won`
          : `Unlocks at Level ${FEATURE_UNLOCK_LEVEL.auctions}`,
      imageSrc: '/src/assets/images/storage_auction_locker_1796426405425.jpg',
      fallbackGradient: 'linear-gradient(135deg, #172554 0%, #1D4ED8 100%)',
      owner: 'quirk',
      ownerName: 'Auctioneer Quirk',
      requiredLevel: FEATURE_UNLOCK_LEVEL.auctions,
      icon: <Gavel className="h-3.5 w-3.5" />,
    },
    {
      id: 'collections',
      title: 'Sets & Fashion Catalog',
      subtitle: 'Complete 5-piece sets for animated auras',
      statusLine: `${discoveredCount}/${totalCatalogCount} discovered (${discoveryPct}%)`,
      imageSrc: '/src/assets/images/chase_display_banner_1796426404866.jpg',
      fallbackGradient: 'linear-gradient(135deg, #27273F 0%, #9333EA 100%)',
      owner: 'profStardust',
      ownerName: 'Prof. Starlight',
      requiredLevel: 1,
      icon: <Table2 className="h-3.5 w-3.5" />,
    },
  ];

  const handleLocationClick = (loc: LocationCardSpec) => {
    soundEngine.playPop();
    if (currentLevel < loc.requiredLevel) {
      onOpenLevelRoadmap(loc.requiredLevel);
      return;
    }
    onNavigate(loc.id);
  };

  return (
    <div className="space-y-6">
      {/* HERO: Boutique Welcome, Live Avatar Portrait & Immediate Working-Toward CTA */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] items-stretch">
          {/* Live Avatar Medallion Frame */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              onNavigate('wardrobe');
            }}
            aria-label={`Style ${displayName} in Closet`}
            className="group relative flex min-h-[190px] md:min-h-[210px] items-center justify-center overflow-hidden border-b md:border-b-0 md:border-r border-[var(--border-hairline)] bg-[var(--bg-panel)]"
            style={
              activeBackdrop.cssBackground
                ? { background: activeBackdrop.cssBackground }
                : undefined
            }
          >
            {activeBackdrop.imageSrc && (
              <img
                src={activeBackdrop.imageSrc}
                alt={activeBackdrop.label}
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-90 transition-transform duration-500 group-hover:scale-105"
                style={{ filter: activeBackdrop.imageFilter ?? 'none' }}
              />
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
            <div className="relative z-10 h-[196px] w-full px-1 pointer-events-none transition-transform duration-300 group-hover:scale-[1.03]">
              <HighrisePaperDoll
                look={avatarLook}
                equipped={equipped}
                inventory={inventory}
                equippedWigId={equippedWigId}
                angle="threeQuarter"
                layerOrder={layerOrder}
                activeCodexAuraId={activeCodexAuraId}
                catalogVersion={catalogVersion}
              />
            </div>
            <span className="absolute bottom-2 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap font-display text-xs font-extrabold text-white drop-shadow">
              {displayName}
            </span>
          </button>

          {/* Boutique District Header + Next Goal Progress */}
          <div className="flex flex-col justify-between gap-4 p-4 sm:p-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                <span className="font-mono-num font-bold text-[var(--accent)]">
                  Lv.{currentLevel}
                </span>
                <span aria-hidden="true">·</span>
                <span>{rankInfo.current.title}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">Style {stylePower}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {discoveredCount}/{totalCatalogCount} Collected
                </span>
              </div>

              <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-ink)] [text-wrap:balance]">
                Curio &amp; Crate District
              </h1>

              <p className="mt-1 max-w-2xl text-sm text-[var(--text-muted)]">
                Visit any boutique destination below, or open your Actions board to track visual unlock goals and claim rewards.
              </p>

              {/* Next Level Progress Strip */}
              <div className="mt-3.5 max-w-xl">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--text-ink)]">
                    {nextRank
                      ? `Working toward Lv.${nextRank.rank}: ${nextRank.title}`
                      : `Active Tier: ${currentTier.name}`}
                  </span>
                  <span className="font-mono-num shrink-0 font-bold text-[var(--text-muted)]">
                    {nextRank
                      ? `${rankInfo.xpToNext} XP to go`
                      : `${rankInfo.xp} XP`}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(6, Math.round(rankInfo.progressRatio * 100))}%`,
                      backgroundColor: rankInfo.current.color,
                    }}
                  />
                </div>
                {nextRank && (
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Unlocks {nextRank.unlockLabel}
                  </p>
                )}
              </div>
            </div>

            {/* Primary Action Row (Clean 1 primary + 1–2 secondary actions) */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  onNavigate('actions');
                }}
                className="btn-boutique-primary px-4 py-2 text-xs sm:text-sm whitespace-nowrap"
              >
                {readyActionCount > 0 ? (
                  <Gift className="h-4 w-4" />
                ) : (
                  <Target className="h-4 w-4" />
                )}
                <span>
                  {dailySpinReady
                    ? 'Spin Daily Wheel'
                    : readyActionCount > 0
                      ? `Claim ${readyActionCount} Reward${readyActionCount === 1 ? '' : 's'}`
                      : 'View Actions & Goals'}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              {freeBinReady ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    onDigFreeBin();
                  }}
                  className="btn-boutique-success px-3.5 py-2 text-xs sm:text-sm whitespace-nowrap"
                >
                  <PackageOpen className="h-4 w-4" />
                  <span>Open Free Pack</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onNavigate('wardrobe');
                  }}
                  className="btn-boutique-secondary px-3.5 py-2 text-xs sm:text-sm whitespace-nowrap"
                >
                  <Shirt className="h-4 w-4" />
                  <span>Style {displayName}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigate('storefront');
                }}
                className="btn-boutique-secondary px-3.5 py-2 text-xs sm:text-sm whitespace-nowrap"
              >
                <Store className="h-3.5 w-3.5" />
                <span>My Storefront</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigate('cabinet');
                }}
                className="btn-boutique-secondary px-3.5 py-2 text-xs sm:text-sm whitespace-nowrap"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>Curated Displays</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenLevelRoadmap();
                }}
                className="btn-boutique-secondary px-3.5 py-2 text-xs sm:text-sm whitespace-nowrap"
              >
                <Scissors className="h-3.5 w-3.5" />
                <span>Level Roadmap</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ALL LOCATIONS DIRECTORY */}
      <section aria-labelledby="home-locations-heading" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2
              id="home-locations-heading"
              className="flex items-center gap-2 font-display text-lg sm:text-xl font-extrabold text-[var(--text-ink)]"
            >
              <Compass className="h-5 w-5 text-[var(--accent)]" />
              <span>All Boutique Locations</span>
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tap any storefront or studio to travel there directly.
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold text-[var(--text-muted)] whitespace-nowrap">
            {locations.filter((l) => currentLevel >= l.requiredLevel).length}/{locations.length} Open
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {locations.map((loc) => {
            const locked = currentLevel < loc.requiredLevel;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => handleLocationClick(loc)}
                className={`group relative flex flex-col overflow-hidden rounded-2xl border text-left transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  locked
                    ? 'border-[var(--border-hairline)] bg-[var(--bg-panel)] opacity-85 hover:opacity-100'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--accent)] shadow-xs hover:shadow-md'
                }`}
              >
                {/* Illustrated Storefront Banner */}
                <div
                  className="relative h-32 w-full overflow-hidden"
                  style={{ background: loc.fallbackGradient }}
                >
                  <img
                    src={loc.imageSrc}
                    alt={loc.title}
                    referrerPolicy="no-referrer"
                    className={`item-true-color h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                      locked ? 'grayscale-[45%] brightness-75' : ''
                    }`}
                  />
                  {/* Measured contrast scrim */}
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"
                    aria-hidden="true"
                  />

                  {/* Shop Owner Portrait */}
                  <div className="absolute right-3 top-2.5 z-10">
                    {loc.owner === 'player' ? (
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/85 bg-gradient-to-br from-[#0F172A] via-[#134E4A] to-[#0D9488] shadow-md"
                        title={loc.ownerName}
                      >
                        <Store className="h-5 w-5 text-[#FDE68A]" />
                      </div>
                    ) : (
                      <CharacterPortrait
                        character={loc.owner}
                        size={44}
                        mood={loc.highlightNote ? 'excited' : 'neutral'}
                      />
                    )}
                  </div>

                  {/* Lock Indicator OR Ready Highlight */}
                  {locked ? (
                    <div className="absolute left-3 top-2.5 z-10 inline-flex items-center gap-1 rounded-lg bg-black/75 px-2 py-1 font-mono-num text-[11px] font-bold text-white backdrop-blur-xs">
                      <Lock className="h-3 w-3 text-amber-300" />
                      <span>Lv.{loc.requiredLevel}</span>
                    </div>
                  ) : loc.highlightNote ? (
                    <div className="absolute left-3 top-2.5 z-10 inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2 py-1 text-[11px] font-extrabold text-[var(--accent-contrast)] shadow-sm">
                      <Sparkles className="h-3 w-3" />
                      <span>{loc.highlightNote}</span>
                    </div>
                  ) : null}

                  {/* Location Title & Host over Scrim */}
                  <div className="absolute inset-x-3 bottom-2.5 z-10 pr-12">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white/80">
                      {loc.icon}
                      <span>{loc.ownerName}</span>
                    </div>
                    <h3 className="font-display text-base font-extrabold leading-tight text-white drop-shadow-xs">
                      {loc.title}
                    </h3>
                  </div>
                </div>

                {/* Clean Unboxed Info Footer */}
                <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
                  <p className="text-xs leading-snug text-[var(--text-muted)]">
                    {loc.subtitle}
                  </p>
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2 text-xs">
                    <span className="font-semibold text-[var(--text-ink)]">
                      {loc.statusLine}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-bold text-[var(--accent)] transition-transform group-hover:translate-x-0.5 whitespace-nowrap">
                      <span>{locked ? 'Preview' : 'Enter'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
