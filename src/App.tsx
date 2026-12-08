import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Lock,
  Moon,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import {
  GameIcon,
  GameIconName,
  STUDIO_LEVEL_GAME_ICON,
  TAB_GAME_ICON,
} from './components/GameIcon';
import {
  CATEGORIES,
  createOwnedItem,
  getAllCatalogItems,
  getAllEquippedIdSet,
  getCatalogItem,
  getEquippedIdsForSlot,
  getTotalCatalogCount,
  registerExternalCatalogItems,
  SERIES_CATALOG,
  toggleEquippedSlot,
} from './game/itemEngine';
import { COLLECTION_SERIES } from './game/foilSeries';
import {
  createCatalogItemFromBlueprint,
  HighriseItemBlueprint,
} from './game/highriseLayerEngine';
import { isSalonOnlyCatalogId, loadFairycoreMushroomPack } from './game/packLoader';
import { computeSalonBonuses, SALON_MILESTONES } from './game/salonCatalog';
import { ensureSalonCatalogRegistered } from './game/salonCollectionCatalog';
import {
  CURIO_CABINET_SLOT_COUNT,
  ensureCurioCatalogRegistered,
} from './game/curioCatalog';
import { ensureBasicsAndIntimatesCatalogRegistered } from './game/basicsAndIntimatesCatalog';
import {
  ensureThriftVaultCatalogRegistered,
  getThriftVaultRegularIds,
} from './game/thriftVaultCatalog';
import {
  computeDollhouseScore,
  createDefaultDollhouseState,
  createOwnedMiniature,
  createStarterMiniatures,
  DOLLHOUSE_ROOMS,
  getMiniatureItem,
  getMiniSeriesGrandPrizeItem,
  isMiniSeriesGrandPrize,
  isMiniSeriesUnlocked,
  MINIATURE_CATALOG,
  rollCapsuleSphere,
} from './game/miniaturesCatalog';
import {
  advanceBingoProgress,
  BINGO_LINES,
  createBingoCard,
  evaluateBingoCard,
  evaluateStoryChapters,
  generateThriftBinPile,
  getLocalDateKey,
  getUnifiedDuplicateSummary,
  rollRafflePrize,
  STORY_CHAPTERS,
} from './game/treasureStoryEngine';
import { getWigById } from './game/incentivesEngine';
import { DEFAULT_MAKER_SKILLS } from './game/makerSkillsEngine';
import {
  CODEX_FASHION_SETS,
  computeSmartLayerOrder,
  DEFAULT_LAYER_ORDER,
} from './game/fashionSystems';
import {
  computePlayerLuckInfo,
  computeStudioLevelInfo,
  countReadyMissions,
  DUP_SWAP_TARGET,
  DUP_TICKET_TARGET,
  DUP_TOKEN_TARGET,
  getActiveCurationChallenge,
  getActiveStylingBrief,
  getDuplicateShardValue,
  getHobbyMissionMetricValue,
  getLevelUnlockHighlights,
  getSeriesGrandPrizeItem,
  isCollectionUnlocked,
  isStudioFeatureUnlocked,
  MAX_CURATED_COLLECTIONS,
  MILESTONE_MISSIONS,
  MISSION_TIER_UNLOCK_LEVEL,
  MissionRewardPackSpec,
  rollMissionRewardPack,
  STUDIO_FEATURE_UNLOCKS,
} from './game/missionsEngine';
import {
  buildSeriesBlindBoxPool,
  rollSeriesBlindBoxItem,
} from './game/seriesCatalog';
import {
  claimSeriesGrandPrize,
  HOBBY_UNLOCK_MISSIONS,
  HobbyUnlockMission,
  isHobbySeries,
  isHobbySeriesUnlocked,
  rollHobbyBoosterPack,
} from './game/hobbySeriesKit';
import {
  AvatarLook,
  CollectionId,
  CraftTrimId,
  CuratedDisplayCollection,
  CuratedDisplayMuseSnapshot,
  CurioCabinetThemeId,
  DollhouseLighting,
  DollhouseRoomId,
  EquippedSlots,
  FabricStampId,
  GearUpgrades,
  ItemCategory,
  OutfitPreset,
  OwnedItem,
  OwnedMiniature,
  PlacedMiniature,
  Rarity,
  RoomThemeId,
  SaveState,
  StoryChapterId,
  ThriftBinSpot,
} from './game/types';
import { soundEngine } from './game/soundEngine';
import { Avatar3DStageHandle, AvatarCameraFocus } from './components/Avatar3DStage';
import { FittingRoomPanel } from './components/FittingRoomPanel';
import { FloatingDollPreview } from './components/FloatingDollPreview';
import { NavigationDrawer } from './components/NavigationDrawer';
import {
  AvatarStudioView,
  WardrobeSlotFilter,
  WardrobeSubTab,
} from './components/AvatarStudioView';
import { ScrapbookView } from './components/ScrapbookView';
import { CurioCabinetView } from './components/CurioCabinetView';
import { MissionsView } from './components/MissionsView';
import { DesignStudioView } from './components/DesignStudioView';
import { HuntArcadeHubView, HuntSubTab } from './components/HuntArcadeHubView';
import { DollhouseView } from './components/DollhouseView';
import { StoryChapterMapView } from './components/StoryChapterMapView';
import { UnboxingModal } from './components/UnboxingModal';
import { MiniaturePackRevealModal } from './components/MiniaturePackRevealModal';
import { PackUpgradeTier } from './components/FoilPackRipStage';
import { WheelPackReward } from './components/BoutiqueLuckyWheel';
import { QuickGuideModal } from './components/QuickGuideModal';
import { SAVED_LOOK_SLOT_COUNT } from './components/SavedLooksModal';
import { ClickSparkleLayer } from './components/ClickSparkleLayer';
import { LongPressInfoLayer } from './components/LongPressInfoLayer';
import { WelcomeIntroModal } from './components/WelcomeIntroModal';
import {
  InteractiveTutorialOverlay,
  TutorialStepId,
} from './components/InteractiveTutorialOverlay';
import { RewardPackPickerModal } from './components/FoilSeriesPackVisual';
import { SeriesPreviewModal } from './components/SeriesPreviewModal';
import { DisplayPrefsProvider, useDisplayPrefs } from './context/DisplayPrefsContext';

// Register collectible hairstyles, salon beauty items, cute animal pets, curio trinkets, and exclusive Thrift Vault
ensureSalonCatalogRegistered();
ensureCurioCatalogRegistered();
ensureBasicsAndIntimatesCatalogRegistered();
ensureThriftVaultCatalogRegistered();

type ActiveTab =
  | 'dress'
  | 'catalog'
  | 'missions'
  | 'hunt'
  | 'curate'
  | 'story'
  | 'dollhouse'
  | 'design';
const TAB_ORDER: ActiveTab[] = [
  'dress',
  'catalog',
  'missions',
  'hunt',
  'curate',
  'story',
  'dollhouse',
  'design',
];

const SAVE_KEY = 'curio_and_crate_studio_v7';
const WHEEL_STORAGE_KEY = 'curio_lucky_wheel_v3';
const LEGACY_SAVE_KEYS = [
  'curio_and_crate_save_v1',
  'curio_and_crate_save_v2',
  'curio_and_crate_save_v3',
  'curio_and_crate_studio_v4',
  'curio_and_crate_studio_v5',
  'curio_and_crate_studio_v6',
  'curio_lucky_wheel_v1',
  'curio_lucky_wheel_v2',
];

const DEFAULT_LOOK: AvatarLook = {
  skinTone: '#F7D9C4',
  hairColor: '#3A2820',
  hairStyle: 21,
  eyeColor: '#3B3638',
  makeupStyle: 'natural',
  lashStyle: 'none',
  blushStyle: 'clean',
  lipBase: 'bare',
  lipOverlay: 'none',
  faceAccent: 'none',
  nailStyle: 'natural',
  nailShape: 'short',
};

const DEFAULT_GEAR: GearUpgrades = {
  flashlight: 0,
  magnet: 0,
  cloth: 0,
  pin: 0,
};

const STARTER_WIG_IDS = [
  'eboy_curtain',
  'textured_crop',
  'curly_taper',
  'skater_shag',
  'classic_lob',
  'clean_buzz',
];

function createDefaultCuratedCollections(
  legacySlots?: (string | null)[],
  legacyTheme?: CurioCabinetThemeId,
  starterSeedIds?: string[]
): CuratedDisplayCollection[] {
  const slots = Array.from({ length: CURIO_CABINET_SLOT_COUNT }, (_, idx) => {
    if (Array.isArray(legacySlots) && legacySlots[idx]) return legacySlots[idx];
    if (!legacySlots && Array.isArray(starterSeedIds) && starterSeedIds[idx]) {
      return starterSeedIds[idx];
    }
    return null;
  });
  return [
    {
      id: 'display_primary',
      title: 'My First Collection',
      subtitle: 'Curate favorite outfits, accessories, pets, and curio pieces',
      theme: legacyTheme ?? 'ivory',
      layout: 'galleryWall',
      slots,
      museSnapshot: null,
      createdAt: Date.now(),
    },
  ];
}

function removeFromEquipped(equipped: EquippedSlots, instanceIds: Set<string>): EquippedSlots {
  const next: EquippedSlots = { ...equipped };
  for (const cat of CATEGORIES) {
    const ids = getEquippedIdsForSlot(next, cat);
    if (ids.length === 0) continue;
    const remaining = ids.filter((id) => !instanceIds.has(id));
    if (remaining.length !== ids.length) {
      next[cat] =
        remaining.length === 0 ? null : remaining.length === 1 ? remaining[0] : remaining;
    }
  }
  return next;
}

function createInitialSave(): SaveState {
  const defaultDisplays = createDefaultCuratedCollections(undefined, 'ivory');

  return {
    version: 3,
    coins: 0,
    prismGems: 0,
    stitchVouchers: 0,
    inventory: [],
    discoveredIds: [],
    equipped: {},
    layerOrder: [...DEFAULT_LAYER_ORDER],
    avatarLook: DEFAULT_LOOK,
    roomTheme: 'color_cream',
    lastFreeBinAt: 0,
    lastRunwayAt: 0,
    soundEnabled: true,
    gear: { ...DEFAULT_GEAR },
    craftedRecipes: [],
    stats: {
      boxesOpened: 0,
      auctionsWon: 0,
      auctionsEntered: 0,
      vipDealsClosed: 0,
      fleaBargains: 0,
      runwayShows: 0,
      totalCoinsEarned: 0,
      appraisalsDone: 0,
      duelsWon: 0,
      itemsEvolved: 0,
    },
    pityStamps: 0,
    rankXp: 0,
    decorUnlocked: [],
    clientOrderSeed: 0,
    clientStreak: 0,
    ownedWigIds: [...STARTER_WIG_IDS],
    equippedWigId: 'eboy_curtain',
    ownedSalonItemIds: [],
    claimedSalonMilestoneIds: [],
    seenLevel: 0,
    ownedBackdropIds: [],
    activeLightingRig: 'daylight',
    activeStageEffect: 'none',
    autoSpinEnabled: false,
    wishlistCatalogIds: [],
    claimedCodexSetIds: [],
    activeCodexAuraId: null,
    unlockedFabricStamps: ['plaid', 'laceOverlay', 'leopard', 'holoFoil', 'galaxyPrint'],
    unlockedRareDyes: [],
    battlePoints: 0,
    claimedTrophyIds: [],
    outfitPresets: Array.from({ length: SAVED_LOOK_SLOT_COUNT }, () => null),
    magazineCovers: [],
    commissionIndex: 0,
    dailyCheckInDay: 0,
    lastCheckInDate: '',
    lastDailySpinDate: '',
    claimedAchievementIds: [],
    claimedBrandVipIds: [],
    claimedMuseumWingMonths: [],
    curatorFrameUnlocked: false,
    steamCharges: 0,
    lastSteamRechargeAt: Date.now(),
    foilCharges: 0,
    lastFoilRechargeAt: Date.now(),
    makerSkills: { ...DEFAULT_MAKER_SKILLS },
    threadButtons: 0,
    fleaLoyaltyStamps: 0,
    claimedSkillMilestones: [],
    curioCabinetSlots: defaultDisplays[0].slots,
    curioCabinetTheme: 'ivory',
    curatedDisplays: defaultDisplays,
    activeCuratedDisplayId: defaultDisplays[0].id,
    avatarName: '',
    onboardingCompleted: false,
    claimedMissionIds: [],
    claimedStudioLevels: [],
    stylingBriefSeed: 0,
    completedStylingBriefs: 0,
    curationChallengeSeed: 0,
    completedCurationChallenges: 0,
    customDesignsCount: 0,
    customRestylesCount: 0,
    lastInspirationPackAt: 0,
    claimedSeriesGrandPrizeIds: [],
    claimedMiniSeriesGrandPrizeIds: [],
    unlockedHobbySeriesIds: [],
    duplicateFusionsCount: 0,
    duplicateSwapsCount: 0,
    dupTokenShards: 0,
    dupSwapShards: 0,
    dupTicketShards: 0,
    savedLooks: [],
    arcadeTokens: 2,
    raffleTickets: 1,
    bingoWildStamps: 0,
    thriftBin: generateThriftBinPile(0, new Set()),
    thriftBinFreeRestockDate: '',
    thriftFindsCount: 0,
    thriftVaultFindsCount: 0,
    capsuleFreeCrankDate: '',
    capsulesPoppedCount: 0,
    clawPlaysCount: 0,
    clawWinsCount: 0,
    clawPityCount: 0,
    raffleSpinsCount: 0,
    duplicatesRecycledCount: 0,
    ...(() => {
      const starterMinis = createStarterMiniatures();
      return {
        ownedMiniatures: starterMinis,
        discoveredMiniatureIds: Array.from(new Set(starterMinis.map((m) => m.miniId))),
        dollhouse: createDefaultDollhouseState(starterMinis),
      };
    })(),
    bingoCard: createBingoCard(1, 0),
    claimedStoryChapterIds: [],
  };
}

function loadSaveState(): SaveState {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) {
      for (const oldKey of LEGACY_SAVE_KEYS) {
        window.localStorage.removeItem(oldKey);
      }
      return createInitialSave();
    }

    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const fallback = createInitialSave();

    const rawInventory: OwnedItem[] = Array.isArray(parsed.inventory)
      ? parsed.inventory.map((it) => ({
          ...it,
          serialNumber: typeof it.serialNumber === 'number' ? it.serialNumber : 101,
        }))
      : fallback.inventory;

    const removedLegacyIds = new Set<string>();
    const finalInventory = rawInventory.filter((it) => {
      if (isSalonOnlyCatalogId(it.catalogId)) {
        removedLegacyIds.add(it.instanceId);
        return false;
      }
      return true;
    });

    const loadedDiscovered = new Set<string>(
      (Array.isArray(parsed.discoveredIds) ? parsed.discoveredIds : fallback.discoveredIds).filter(
        (id) => !isSalonOnlyCatalogId(id)
      )
    );

    const rawEquipped: EquippedSlots =
      parsed.equipped && typeof parsed.equipped === 'object'
        ? { ...parsed.equipped }
        : { ...fallback.equipped };
    const cleanedEquipped =
      removedLegacyIds.size > 0 ? removeFromEquipped(rawEquipped, removedLegacyIds) : rawEquipped;

    const baseLayerOrder =
      Array.isArray(parsed.layerOrder) && parsed.layerOrder.length > 0
        ? [...parsed.layerOrder]
        : [...DEFAULT_LAYER_ORDER];
    if (!baseLayerOrder.includes('fullBody')) {
      const topIdx = baseLayerOrder.indexOf('top');
      if (topIdx >= 0) baseLayerOrder.splice(topIdx + 1, 0, 'fullBody');
      else baseLayerOrder.push('fullBody');
    }

    const loadedPresets = Array.from(
      { length: SAVED_LOOK_SLOT_COUNT },
      (_, idx) => (Array.isArray(parsed.outfitPresets) ? parsed.outfitPresets[idx] ?? null : null)
    );

    const loadedDisplays: CuratedDisplayCollection[] =
      Array.isArray(parsed.curatedDisplays) && parsed.curatedDisplays.length > 0
        ? parsed.curatedDisplays.map((d) => ({
            ...d,
            slots: Array.from(
              { length: CURIO_CABINET_SLOT_COUNT },
              (_, idx) => d.slots?.[idx] ?? null
            ),
            museSnapshot: d.museSnapshot ?? null,
          }))
        : createDefaultCuratedCollections(parsed.curioCabinetSlots, parsed.curioCabinetTheme);

    const mergedWigs = Array.from(
      new Set([
        ...STARTER_WIG_IDS,
        ...(Array.isArray(parsed.ownedWigIds) ? parsed.ownedWigIds : []),
      ])
    );

    return {
      ...fallback,
      ...parsed,
      inventory: finalInventory,
      discoveredIds: Array.from(loadedDiscovered),
      equipped: cleanedEquipped,
      layerOrder: baseLayerOrder,
      avatarLook: { ...DEFAULT_LOOK, ...(parsed.avatarLook ?? {}) },
      ownedWigIds: mergedWigs,
      equippedWigId:
        typeof parsed.equippedWigId === 'string' && mergedWigs.includes(parsed.equippedWigId)
          ? parsed.equippedWigId
          : 'eboy_curtain',
      ownedSalonItemIds: Array.isArray(parsed.ownedSalonItemIds) ? parsed.ownedSalonItemIds : [],
      claimedSalonMilestoneIds: Array.isArray(parsed.claimedSalonMilestoneIds)
        ? parsed.claimedSalonMilestoneIds
        : [],
      activeLightingRig: parsed.activeLightingRig ?? 'daylight',
      activeStageEffect: parsed.activeStageEffect ?? 'none',
      autoSpinEnabled: Boolean(parsed.autoSpinEnabled),
      wishlistCatalogIds: Array.isArray(parsed.wishlistCatalogIds) ? parsed.wishlistCatalogIds : [],
      claimedCodexSetIds: Array.isArray(parsed.claimedCodexSetIds) ? parsed.claimedCodexSetIds : [],
      activeCodexAuraId: parsed.activeCodexAuraId ?? null,
      claimedMuseumWingMonths: Array.isArray(parsed.claimedMuseumWingMonths)
        ? parsed.claimedMuseumWingMonths
        : [],
      curatorFrameUnlocked: Boolean(parsed.curatorFrameUnlocked),
      outfitPresets: loadedPresets,
      curioCabinetSlots: loadedDisplays[0].slots,
      curioCabinetTheme: loadedDisplays[0].theme ?? 'ivory',
      curatedDisplays: loadedDisplays,
      activeCuratedDisplayId:
        typeof parsed.activeCuratedDisplayId === 'string' &&
        loadedDisplays.some((d) => d.id === parsed.activeCuratedDisplayId)
          ? parsed.activeCuratedDisplayId
          : loadedDisplays[0].id,
      avatarName: typeof parsed.avatarName === 'string' ? parsed.avatarName : '',
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
      claimedMissionIds: Array.isArray(parsed.claimedMissionIds) ? parsed.claimedMissionIds : [],
      claimedStudioLevels: Array.isArray(parsed.claimedStudioLevels)
        ? parsed.claimedStudioLevels
        : [],
      stylingBriefSeed: typeof parsed.stylingBriefSeed === 'number' ? parsed.stylingBriefSeed : 0,
      completedStylingBriefs:
        typeof parsed.completedStylingBriefs === 'number' ? parsed.completedStylingBriefs : 0,
      curationChallengeSeed:
        typeof parsed.curationChallengeSeed === 'number' ? parsed.curationChallengeSeed : 0,
      completedCurationChallenges:
        typeof parsed.completedCurationChallenges === 'number'
          ? parsed.completedCurationChallenges
          : 0,
      customDesignsCount:
        typeof parsed.customDesignsCount === 'number' ? parsed.customDesignsCount : 0,
      customRestylesCount:
        typeof parsed.customRestylesCount === 'number' ? parsed.customRestylesCount : 0,
      lastInspirationPackAt:
        typeof parsed.lastInspirationPackAt === 'number' ? parsed.lastInspirationPackAt : 0,
      claimedSeriesGrandPrizeIds: Array.isArray(parsed.claimedSeriesGrandPrizeIds)
        ? parsed.claimedSeriesGrandPrizeIds
        : [],
      claimedMiniSeriesGrandPrizeIds: Array.isArray(parsed.claimedMiniSeriesGrandPrizeIds)
        ? parsed.claimedMiniSeriesGrandPrizeIds
        : [],
      unlockedHobbySeriesIds: (() => {
        const savedUnlocked = Array.isArray(parsed.unlockedHobbySeriesIds)
          ? parsed.unlockedHobbySeriesIds
          : [];
        const claimedIds = Array.isArray(parsed.claimedMissionIds) ? parsed.claimedMissionIds : [];
        const fromClaimed = HOBBY_UNLOCK_MISSIONS.filter((m) => claimedIds.includes(m.missionId)).map(
          (m) => m.seriesId
        );
        return Array.from(new Set([...savedUnlocked, ...fromClaimed]));
      })(),
      dupTokenShards: typeof parsed.dupTokenShards === 'number' ? parsed.dupTokenShards : 0,
      dupSwapShards: typeof parsed.dupSwapShards === 'number' ? parsed.dupSwapShards : 0,
      dupTicketShards: typeof parsed.dupTicketShards === 'number' ? parsed.dupTicketShards : 0,
      savedLooks: Array.isArray(parsed.savedLooks) ? parsed.savedLooks : [],
      arcadeTokens:
        typeof parsed.arcadeTokens === 'number' ? parsed.arcadeTokens : fallback.arcadeTokens,
      raffleTickets:
        typeof parsed.raffleTickets === 'number' ? parsed.raffleTickets : fallback.raffleTickets,
      bingoWildStamps:
        typeof parsed.bingoWildStamps === 'number'
          ? parsed.bingoWildStamps
          : fallback.bingoWildStamps,
      thriftBin:
        Array.isArray(parsed.thriftBin) && parsed.thriftBin.length > 0
          ? parsed.thriftBin
          : fallback.thriftBin,
      ownedMiniatures:
        Array.isArray(parsed.ownedMiniatures) && parsed.ownedMiniatures.length > 0
          ? parsed.ownedMiniatures
          : fallback.ownedMiniatures,
      discoveredMiniatureIds:
        Array.isArray(parsed.discoveredMiniatureIds) && parsed.discoveredMiniatureIds.length > 0
          ? parsed.discoveredMiniatureIds
          : fallback.discoveredMiniatureIds,
      dollhouse: parsed.dollhouse?.rooms ? parsed.dollhouse : fallback.dollhouse,
      bingoCard:
        parsed.bingoCard?.tiles?.length === 16 ? parsed.bingoCard : fallback.bingoCard,
      claimedStoryChapterIds: Array.isArray(parsed.claimedStoryChapterIds)
        ? parsed.claimedStoryChapterIds
        : [],
    };
  } catch {
    return createInitialSave();
  }
}

function AppContent() {
  const { showItemNames, toggleShowItemNames, isDarkTheme, toggleZenDark } = useDisplayPrefs();
  const [save, setSave] = useState<SaveState>(() => loadSaveState());
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [activeTab, setActiveTabState] = useState<ActiveTab>('dress');
  const [navHistory, setNavHistory] = useState<ActiveTab[]>([]);
  const [wardrobeSubTab, setWardrobeSubTab] = useState<WardrobeSubTab>('wardrobe');
  const [selectedWardrobeSlot, setSelectedWardrobeSlot] = useState<WardrobeSlotFilter>('all');
  const [openedCollectionId, setOpenedCollectionId] = useState<CollectionId | 'all' | null>(null);
  const [pendingCabinetItemId, setPendingCabinetItemId] = useState<string | null>(null);
  const [openLayersSignal, setOpenLayersSignal] = useState(0);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [toast, setToast] = useState<{ key: number; text: string } | null>(null);
  const [huntSubTab, setHuntSubTab] = useState<HuntSubTab>('thrift');
  const [showLuckPopover, setShowLuckPopover] = useState(false);
  const [previewSeriesModal, setPreviewSeriesModal] = useState<{
    kind: 'clothing' | 'miniature';
    seriesId: string;
  } | null>(null);

  const [onboardingPhase, setOnboardingPhase] = useState<'intro' | 'tutorial' | 'done'>(() =>
    save.onboardingCompleted ? 'done' : 'intro'
  );
  const [tutorialStep, setTutorialStep] = useState<TutorialStepId>('unboxFirst');
  const tutorialBaselineRef = useRef<{
    inventoryCount: number;
    equippedSig: string;
    curatedCount: number;
    museCount: number;
  }>({
    inventoryCount: save.inventory.length,
    equippedSig: JSON.stringify(save.equipped),
    curatedCount: 0,
    museCount: 0,
  });

  const [modalState, setModalState] = useState<{
    instanceId: string;
    extraCaseItems?: OwnedItem[];
    packTitle?: string;
    claimedSummaryNote?: string;
    initialStage?: 'foil' | 'summary';
    newlyDiscoveredIds?: string[];
    packUpgradeTier?: PackUpgradeTier;
    isChaseRadar?: boolean;
    luckyBoost?: {
      headline: string;
      detail: string;
      luckPct: number;
      bonusSpinToken?: boolean;
    } | null;
    isNew: boolean;
    skipShake?: boolean;
  } | null>(null);

  const [miniModalState, setMiniModalState] = useState<{
    minis: OwnedMiniature[];
    packTitle?: string;
    packUpgradeTier?: PackUpgradeTier;
    newlyDiscoveredMiniIds?: string[];
    skipShake?: boolean;
    targetSeriesId?: CollectionId | 'any';
  } | null>(null);

  const [pendingRewardChoice, setPendingRewardChoice] = useState<{
    reward: MissionRewardPackSpec;
    bonusSpinTokenGranted: boolean;
  } | null>(null);

  const [wheelState, setWheelState] = useState<{
    bonusSpins: number;
    feverPips: number;
    lastFreeSpinAt: number;
    bonusLuckPct: number;
  }>(() => {
    try {
      const raw = window.localStorage.getItem(WHEEL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            bonusSpins: typeof parsed.bonusSpins === 'number' ? parsed.bonusSpins : 0,
            feverPips: typeof parsed.feverPips === 'number' ? parsed.feverPips : 0,
            lastFreeSpinAt: typeof parsed.lastFreeSpinAt === 'number' ? parsed.lastFreeSpinAt : 0,
            bonusLuckPct: typeof parsed.bonusLuckPct === 'number' ? parsed.bonusLuckPct : 0,
          };
        }
      }
      // Gently migrate old v2 saves so bloated 40-token starter hoards become scarce & desirable (cap at 3)
      const legacyRaw = window.localStorage.getItem('curio_lucky_wheel_v2');
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw);
        if (parsed && typeof parsed === 'object') {
          return {
            bonusSpins:
              typeof parsed.bonusSpins === 'number' ? Math.min(3, Math.max(0, parsed.bonusSpins)) : 0,
            feverPips: typeof parsed.feverPips === 'number' ? parsed.feverPips : 0,
            lastFreeSpinAt: typeof parsed.lastFreeSpinAt === 'number' ? parsed.lastFreeSpinAt : 0,
            bonusLuckPct: typeof parsed.bonusLuckPct === 'number' ? parsed.bonusLuckPct : 0,
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return { bonusSpins: 0, feverPips: 0, lastFreeSpinAt: 0, bonusLuckPct: 0 };
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(WHEEL_STORAGE_KEY, JSON.stringify(wheelState));
    } catch {
      // ignore storage errors
    }
  }, [wheelState]);

  const grantBonusWheelSpins = useCallback((count = 1) => {
    if (count <= 0) return;
    setWheelState((prev) => ({
      ...prev,
      bonusSpins: prev.bonusSpins + count,
    }));
  }, []);

  const avatarStageRef = useRef<Avatar3DStageHandle | null>(null);
  const workspaceScrollRef = useRef<HTMLDivElement | null>(null);
  const [salonCameraFocus, setSalonCameraFocus] = useState<AvatarCameraFocus>('face');

  const [tabSlideDir, setTabSlideDir] = useState<'left' | 'right' | null>(null);
  const [swipeHint, setSwipeHint] = useState<{
    dir: 'left' | 'right';
    targetLabel: string;
    targetIcon: GameIconName;
    progress: number;
  } | null>(null);
  const swipeStartRef = useRef<{
    x: number;
    y: number;
    lockedAxis: 'none' | 'horizontal' | 'vertical';
  } | null>(null);

  const pushToast = useCallback((text: string) => {
    setToast({ key: Date.now(), text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const studioLevelRef = useRef<number>(0);

  const setActiveTab = useCallback(
    (next: ActiveTab, explicitDir?: 'left' | 'right') => {
      const lv = studioLevelRef.current;
      if (next === 'hunt' && !isStudioFeatureUnlocked('huntTab', lv)) {
        pushToast(`🔒 Hunt unlocks at Studio Lv.${STUDIO_FEATURE_UNLOCKS.huntTab} — complete missions to level up`);
        return;
      }
      if (next === 'curate' && !isStudioFeatureUnlocked('curateTab', lv)) {
        pushToast(`🔒 Curio unlocks at Studio Lv.${STUDIO_FEATURE_UNLOCKS.curateTab}`);
        return;
      }
      if (next === 'story' && !isStudioFeatureUnlocked('storyMap', lv)) {
        pushToast(`🔒 Story Map unlocks at Studio Lv.${STUDIO_FEATURE_UNLOCKS.storyMap}`);
        return;
      }
      if (next === 'dollhouse' && !isStudioFeatureUnlocked('dollhouse', lv)) {
        pushToast(`🔒 Dollhouse unlocks at Studio Lv.${STUDIO_FEATURE_UNLOCKS.dollhouse}`);
        return;
      }
      if (next === 'design' && !isStudioFeatureUnlocked('designTab', lv)) {
        pushToast(`🔒 Design Atelier unlocks at Studio Lv.${STUDIO_FEATURE_UNLOCKS.designTab}`);
        return;
      }
      setActiveTabState((prev) => {
        if (prev === next) return prev;
        const prevIdx = TAB_ORDER.indexOf(prev);
        const nextIdx = TAB_ORDER.indexOf(next);
        setTabSlideDir(explicitDir ?? (nextIdx > prevIdx ? 'right' : 'left'));
        setNavHistory((hist) => [...hist.slice(-12), prev]);
        return next;
      });
    },
    [pushToast]
  );

  const handleGoBack = useCallback(() => {
    soundEngine.playClick();
    setNavHistory((hist) => {
      if (hist.length === 0) return hist;
      const target = hist[hist.length - 1];
      setActiveTabState(target);
      return hist.slice(0, -1);
    });
  }, []);

  const handleOpenCollectionPage = useCallback(
    (collectionId: CollectionId | 'all' | null) => {
      setOpenedCollectionId(collectionId);
      setActiveTab('catalog');
    },
    [setActiveTab]
  );

  // Load Fairycore Mushroom pack & saved Atelier Designer blueprints on mount
  useEffect(() => {
    let active = true;
    loadFairycoreMushroomPack().then((added) => {
      if (active && added > 0) {
        setCatalogVersion((v) => v + 1);
      }
    });
    fetch('/api/atelier/blueprints')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.blueprints)) return;
        const customItems = data.blueprints
          .filter((b: { blueprint?: HighriseItemBlueprint | null }) => Boolean(b.blueprint))
          .map((b: { blueprint: HighriseItemBlueprint; itemId?: string }) =>
            createCatalogItemFromBlueprint(b.blueprint, b.itemId)
          );
        if (customItems.length > 0) {
          const added = registerExternalCatalogItems(customItems);
          if (added > 0) setCatalogVersion((v) => v + 1);
        }
      })
      .catch(() => {
        // Non-fatal
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    soundEngine.enabled = save.soundEnabled;
  }, [save.soundEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage quota errors
    }
  }, [save]);

  useEffect(() => {
    workspaceScrollRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  // Auto-unlock any hairstyles or beauty salon items pulled from mission packs!
  useEffect(() => {
    const ownedWigs = new Set(save.ownedWigIds);
    const ownedSalon = new Set(save.ownedSalonItemIds ?? []);
    const newWigs: string[] = [];
    const newSalon: string[] = [];
    for (const owned of save.inventory) {
      const cat = getCatalogItem(owned.catalogId);
      if (!cat.salonRef) continue;
      if (cat.salonRef.kind === 'wig' && cat.salonRef.wigId && !ownedWigs.has(cat.salonRef.wigId)) {
        ownedWigs.add(cat.salonRef.wigId);
        newWigs.push(cat.salonRef.wigId);
      }
      if (
        cat.salonRef.kind === 'beauty' &&
        cat.salonRef.beautyUnlockId &&
        !ownedSalon.has(cat.salonRef.beautyUnlockId)
      ) {
        ownedSalon.add(cat.salonRef.beautyUnlockId);
        newSalon.push(cat.salonRef.beautyUnlockId);
      }
    }
    if (newWigs.length > 0 || newSalon.length > 0) {
      setSave((prev) => ({
        ...prev,
        ownedWigIds: Array.from(new Set([...prev.ownedWigIds, ...newWigs])),
        ownedSalonItemIds: Array.from(new Set([...(prev.ownedSalonItemIds ?? []), ...newSalon])),
      }));
    }
  }, [save.inventory, save.ownedWigIds, save.ownedSalonItemIds]);

  const totalCatalogCount = useMemo(() => {
    void catalogVersion;
    return getTotalCatalogCount();
  }, [catalogVersion]);

  const discoveredSet = useMemo(() => new Set(save.discoveredIds), [save.discoveredIds]);
  const equippedIdSet = useMemo(() => getAllEquippedIdSet(save.equipped), [save.equipped]);

  const salonBonuses = useMemo(
    () =>
      computeSalonBonuses(
        save.avatarLook,
        save.equippedWigId,
        save.ownedWigIds,
        save.ownedSalonItemIds ?? []
      ),
    [save.avatarLook, save.equippedWigId, save.ownedWigIds, save.ownedSalonItemIds]
  );

  const curatedDisplays = useMemo<CuratedDisplayCollection[]>(() => {
    if (Array.isArray(save.curatedDisplays) && save.curatedDisplays.length > 0) {
      return save.curatedDisplays;
    }
    return createDefaultCuratedCollections(save.curioCabinetSlots, save.curioCabinetTheme);
  }, [save.curatedDisplays, save.curioCabinetSlots, save.curioCabinetTheme]);

  const activeCuratedDisplay = useMemo(
    () =>
      curatedDisplays.find((d) => d.id === save.activeCuratedDisplayId) ?? curatedDisplays[0],
    [curatedDisplays, save.activeCuratedDisplayId]
  );

  const cabinetSlots = useMemo(
    () =>
      Array.from(
        { length: CURIO_CABINET_SLOT_COUNT },
        (_, i) => activeCuratedDisplay?.slots?.[i] ?? null
      ),
    [activeCuratedDisplay]
  );

  const allDisplayedIdSet = useMemo(() => {
    const s = new Set<string>();
    for (const disp of curatedDisplays) {
      for (const id of disp.slots) {
        if (id) s.add(id);
      }
    }
    return s;
  }, [curatedDisplays]);

  const effectiveLayerOrder = useMemo(
    () =>
      save.customLayerOrderEnabled
        ? (save.layerOrder ?? DEFAULT_LAYER_ORDER)
        : computeSmartLayerOrder(save.equipped, save.inventory),
    [save.customLayerOrderEnabled, save.layerOrder, save.equipped, save.inventory]
  );

  // Live evaluated missions
  const activeStylingBrief = useMemo(
    () => getActiveStylingBrief(save.stylingBriefSeed ?? 0, save.equipped, save.inventory, save),
    [save]
  );

  const activeCurationChallenge = useMemo(
    () =>
      getActiveCurationChallenge(
        save.curationChallengeSeed ?? 0,
        curatedDisplays,
        save.inventory,
        save
      ),
    [save, curatedDisplays]
  );

  const studioLevelInfo = useMemo(() => computeStudioLevelInfo(save), [save]);
  studioLevelRef.current = studioLevelInfo.level;
  const prevStudioLevelRef = useRef<number>(studioLevelInfo.level);

  useEffect(() => {
    if (studioLevelInfo.level > prevStudioLevelRef.current) {
      const highlights = getLevelUnlockHighlights(studioLevelInfo.level);
      const preview = highlights.slice(0, 2).join(' · ');
      pushToast(`🎉 Studio Lv.${studioLevelInfo.level}! Revealed: ${preview}`);
    }
    prevStudioLevelRef.current = studioLevelInfo.level;
  }, [studioLevelInfo.level, pushToast]);

  const playerLuckInfo = useMemo(() => computePlayerLuckInfo(save), [save]);
  const readyMissionsCount = useMemo(() => countReadyMissions(save), [save]);

  // ============================================================================
  // MISSION & COLLECTIBLE PACK REWARD ENGINE
  // ============================================================================

  const openMissionRewardPack = useCallback(
    (
      spec: MissionRewardPackSpec,
      options?: {
        packUpgradeTier?: PackUpgradeTier;
        isChaseRadar?: boolean;
        initialStage?: 'foil' | 'summary';
        claimedSummaryNote?: string;
      }
    ) => {
      const created = rollMissionRewardPack(
        spec,
        save.discoveredIds,
        playerLuckInfo,
        studioLevelInfo.level
      );
      if (created.length === 0) return;

      const rarityRank: Record<Rarity, number> = {
        common: 0,
        uncommon: 1,
        rare: 2,
        epic: 3,
        mythic: 4,
      };
      const sorted = [...created].sort((a, b) => {
        const catA = getCatalogItem(a.catalogId);
        const catB = getCatalogItem(b.catalogId);
        if (rarityRank[catB.rarity] !== rarityRank[catA.rarity]) {
          return rarityRank[catB.rarity] - rarityRank[catA.rarity];
        }
        return catB.stats.stylePower - catA.stats.stylePower;
      });

      const highlight = sorted[0];
      const highlightCatalog = getCatalogItem(highlight.catalogId);
      const extras = sorted.slice(1);
      const isHighlightNew = !discoveredSet.has(highlight.catalogId);
      const newlyDiscoveredIds = Array.from(
        new Set(created.filter((c) => !discoveredSet.has(c.catalogId)).map((c) => c.catalogId))
      );

      // Make Collector Luck procs a BIG DEAL!
      const minRankFloor = spec.minRarity ? rarityRank[spec.minRarity] : 0;
      const topRank = rarityRank[highlightCatalog.rarity];
      const beatRarityFloor = topRank >= Math.max(2, minRankFloor + 1);
      const luckySurgeRoll =
        playerLuckInfo.totalLuckPct > 0 &&
        (beatRarityFloor ||
          topRank >= 3 ||
          Math.random() < 0.14 + playerLuckInfo.luckFactor * 0.42);

      let luckyBoost: {
        headline: string;
        detail: string;
        luckPct: number;
        bonusSpinToken?: boolean;
      } | null = null;

      if (luckySurgeRoll) {
        const wheelReady = isStudioFeatureUnlocked('luckyWheel', studioLevelInfo.level);
        const wonBonusToken =
          wheelReady && Math.random() < 0.34 + playerLuckInfo.luckFactor * 0.32;
        if (wonBonusToken) {
          grantBonusWheelSpins(1);
        }
        const topRarityLabel =
          highlightCatalog.rarity === 'mythic'
            ? 'Mythic'
            : highlightCatalog.rarity === 'epic'
              ? 'Epic'
              : highlightCatalog.rarity === 'rare'
                ? 'Rare'
                : 'Collector';
        luckyBoost = {
          headline: wonBonusToken
            ? 'JACKPOT CLOVER LUCK SURGE!!'
            : topRank >= 3
              ? `CLOVER LUCK · ${topRarityLabel.toUpperCase()} PULL!!`
              : 'LUCKY CLOVER SURGE!!',
          detail: wonBonusToken
            ? `Your +${playerLuckInfo.totalLuckPct.toFixed(1)}% Collector Luck sparked a ${topRarityLabel} hit AND dropped a golden Spin Token!`
            : `Your +${playerLuckInfo.totalLuckPct.toFixed(1)}% Collector Luck supercharged this ${spec.packTitle}!`,
          luckPct: playerLuckInfo.totalLuckPct,
          bonusSpinToken: wonBonusToken,
        };
      }

      setSave((prev) => {
        const nextDiscovered = new Set(prev.discoveredIds);
        created.forEach((c) => nextDiscovered.add(c.catalogId));
        return {
          ...prev,
          inventory: [...created, ...prev.inventory],
          discoveredIds: Array.from(nextDiscovered),
          stats: {
            ...prev.stats,
            boxesOpened: prev.stats.boxesOpened + created.length,
          },
        };
      });

      setModalState({
        instanceId: highlight.instanceId,
        extraCaseItems: extras.length > 0 ? extras : undefined,
        packTitle: spec.packTitle,
        claimedSummaryNote: options?.claimedSummaryNote,
        initialStage: options?.initialStage,
        newlyDiscoveredIds,
        packUpgradeTier: options?.packUpgradeTier,
        isChaseRadar: options?.isChaseRadar,
        luckyBoost,
        isNew: isHighlightNew,
        skipShake: false,
      });
    },
    [save.discoveredIds, discoveredSet, playerLuckInfo, studioLevelInfo.level, grantBonusWheelSpins]
  );

  const openRewardPickerOrPack = useCallback(
    (reward: MissionRewardPackSpec, bonusSpinTokenGranted: boolean) => {
      // Let players choose WHICH unlocked Series Foil Pack to rip open for exciting treasure hunting!
      setPendingRewardChoice({ reward, bonusSpinTokenGranted });
    },
    []
  );

  const handleClaimStylingBrief = useCallback(
    (reward: MissionRewardPackSpec) => {
      soundEngine.playReveal('rare');
      const nextCompleted = (save.completedStylingBriefs ?? 0) + 1;
      const wheelUnlockedNow = isStudioFeatureUnlocked('luckyWheel', studioLevelInfo.level);
      const earnedSpinToken = wheelUnlockedNow && nextCompleted % 3 === 0;
      setSave((prev) => ({
        ...prev,
        stylingBriefSeed: (prev.stylingBriefSeed ?? 0) + 1,
        completedStylingBriefs: (prev.completedStylingBriefs ?? 0) + 1,
      }));
      if (earnedSpinToken) {
        grantBonusWheelSpins(1);
      }
      openRewardPickerOrPack(reward, earnedSpinToken);
    },
    [
      save.completedStylingBriefs,
      studioLevelInfo.level,
      openRewardPickerOrPack,
      grantBonusWheelSpins,
    ]
  );

  const handleSkipStylingBrief = useCallback(() => {
    soundEngine.playClick();
    setSave((prev) => ({
      ...prev,
      stylingBriefSeed: (prev.stylingBriefSeed ?? 0) + 1,
    }));
  }, []);

  const handleClaimCurationChallenge = useCallback(
    (reward: MissionRewardPackSpec) => {
      soundEngine.playReveal('epic');
      const earnedSpinToken = isStudioFeatureUnlocked('luckyWheel', studioLevelInfo.level);
      setSave((prev) => ({
        ...prev,
        curationChallengeSeed: (prev.curationChallengeSeed ?? 0) + 1,
        completedCurationChallenges: (prev.completedCurationChallenges ?? 0) + 1,
      }));
      if (earnedSpinToken) {
        grantBonusWheelSpins(1);
      }
      openRewardPickerOrPack(reward, earnedSpinToken);
    },
    [studioLevelInfo.level, openRewardPickerOrPack, grantBonusWheelSpins]
  );

  const handleSkipCurationChallenge = useCallback(() => {
    soundEngine.playClick();
    setSave((prev) => ({
      ...prev,
      curationChallengeSeed: (prev.curationChallengeSeed ?? 0) + 1,
    }));
  }, []);

  const handleClaimMilestoneMission = useCallback(
    (missionId: string, reward: MissionRewardPackSpec) => {
      if ((save.claimedMissionIds ?? []).includes(missionId)) return;
      soundEngine.playReveal('rare');
      const earnedSpinToken =
        isStudioFeatureUnlocked('luckyWheel', studioLevelInfo.level) &&
        ((save.claimedMissionIds?.length ?? 0) + 1) % 2 === 0;
      setSave((prev) => ({
        ...prev,
        claimedMissionIds: Array.from(new Set([...(prev.claimedMissionIds ?? []), missionId])),
      }));
      if (earnedSpinToken) {
        grantBonusWheelSpins(1);
      }
      openRewardPickerOrPack(reward, earnedSpinToken);
    },
    [save.claimedMissionIds, studioLevelInfo.level, openRewardPickerOrPack, grantBonusWheelSpins]
  );

  const handleClaimStudioLevelReward = useCallback(
    (level: number, reward: MissionRewardPackSpec) => {
      if ((save.claimedStudioLevels ?? []).includes(level)) return;
      soundEngine.playReveal('epic');
      const earnedSpinToken = level >= STUDIO_FEATURE_UNLOCKS.luckyWheel;
      setSave((prev) => ({
        ...prev,
        claimedStudioLevels: Array.from(new Set([...(prev.claimedStudioLevels ?? []), level])),
      }));
      if (earnedSpinToken) {
        grantBonusWheelSpins(1);
      }
      openRewardPickerOrPack(reward, earnedSpinToken);
    },
    [save.claimedStudioLevels, openRewardPickerOrPack, grantBonusWheelSpins]
  );

  const handleClaimHobbyMission = useCallback(
    (mission: HobbyUnlockMission) => {
      const alreadyUnlocked =
        (save.unlockedHobbySeriesIds ?? []).includes(mission.seriesId) ||
        (save.claimedMissionIds ?? []).includes(mission.missionId);
      if (alreadyUnlocked) return;

      const rolledCatalogItems = rollHobbyBoosterPack(
        SERIES_CATALOG,
        mission.seriesId,
        mission.boosterCardCount
      );
      if (rolledCatalogItems.length === 0) return;

      const created: OwnedItem[] = rolledCatalogItems.map((cat, idx) => {
        const owned = createOwnedItem(cat.catalogId, mission.boosterPackTitle);
        if (idx === rolledCatalogItems.length - 1 && (!owned.cardVariant || owned.cardVariant === 'standard')) {
          owned.cardVariant = cat.rarity === 'mythic' ? 'holo' : 'reverseFoil';
        }
        owned.provenance = {
          acquiredDate: new Date().toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }),
          acquisitionSource: 'Vault Archive',
          pricePaid: 'Hobby Milestone Booster',
          note: `Unlocked ${mission.boosterPackTitle}`,
        };
        return owned;
      });

      const rarityRank: Record<Rarity, number> = {
        common: 0,
        uncommon: 1,
        rare: 2,
        epic: 3,
        mythic: 4,
      };
      const sorted = [...created].sort((a, b) => {
        const catA = getCatalogItem(a.catalogId);
        const catB = getCatalogItem(b.catalogId);
        if (rarityRank[catB.rarity] !== rarityRank[catA.rarity]) {
          return rarityRank[catB.rarity] - rarityRank[catA.rarity];
        }
        return catB.stats.stylePower - catA.stats.stylePower;
      });

      const highlight = sorted[0];
      const extras = sorted.slice(1);
      const topRarity = getCatalogItem(highlight.catalogId).rarity;
      const newlyDiscoveredIds = Array.from(
        new Set(created.filter((c) => !discoveredSet.has(c.catalogId)).map((c) => c.catalogId))
      );

      soundEngine.playReveal(topRarity === 'mythic' ? 'mythic' : 'epic');

      const earnedSpinToken = isStudioFeatureUnlocked('luckyWheel', studioLevelInfo.level);
      if (earnedSpinToken) {
        grantBonusWheelSpins(1);
      }

      setSave((prev) => {
        const nextDiscovered = new Set(prev.discoveredIds);
        created.forEach((c) => nextDiscovered.add(c.catalogId));
        return {
          ...prev,
          inventory: [...created, ...prev.inventory],
          discoveredIds: Array.from(nextDiscovered),
          claimedMissionIds: Array.from(
            new Set([...(prev.claimedMissionIds ?? []), mission.missionId])
          ),
          unlockedHobbySeriesIds: Array.from(
            new Set([...(prev.unlockedHobbySeriesIds ?? []), mission.seriesId])
          ),
          stats: {
            ...prev.stats,
            boxesOpened: prev.stats.boxesOpened + created.length,
          },
        };
      });

      setModalState({
        instanceId: highlight.instanceId,
        extraCaseItems: extras.length > 0 ? extras : undefined,
        packTitle: mission.boosterPackTitle,
        claimedSummaryNote: 'Hobby Mini-Series Unlocked in Catalog & Blind Boxes!',
        newlyDiscoveredIds,
        isNew: !discoveredSet.has(highlight.catalogId),
        packUpgradeTier: topRarity === 'mythic' ? 'mythic' : 'epic',
        skipShake: false,
      });
    },
    [save.unlockedHobbySeriesIds, save.claimedMissionIds, discoveredSet, studioLevelInfo.level, grantBonusWheelSpins]
  );

  const handleClaimAllMissions = useCallback(() => {
    const unclaimedLevels = studioLevelInfo.unclaimedLevelRewards.filter((d) => Boolean(d.reward));
    const readyMilestones = MILESTONE_MISSIONS.filter((m) => {
      const unlockLv = MISSION_TIER_UNLOCK_LEVEL[m.tier] ?? 0;
      if (studioLevelInfo.level < unlockLv) return false;
      if ((save.claimedMissionIds ?? []).includes(m.id)) return false;
      const prog = m.getProgress(save);
      return prog.current >= prog.target;
    });
    const readyHobbies = HOBBY_UNLOCK_MISSIONS.filter((hm) => {
      if ((save.claimedMissionIds ?? []).includes(hm.missionId)) return false;
      if ((save.unlockedHobbySeriesIds ?? []).includes(hm.seriesId)) return false;
      return getHobbyMissionMetricValue(save, hm.checkMetric) >= hm.targetValue;
    });
    const claimStyling = activeStylingBrief.isComplete;
    const claimCuration =
      isStudioFeatureUnlocked('curateTab', studioLevelInfo.level) &&
      activeCurationChallenge.isComplete;

    const specs: MissionRewardPackSpec[] = [];
    for (const lv of unclaimedLevels) {
      if (lv.reward) specs.push(lv.reward);
    }
    if (claimStyling) specs.push(activeStylingBrief.brief.reward);
    if (claimCuration) specs.push(activeCurationChallenge.challenge.reward);
    for (const ms of readyMilestones) {
      specs.push(ms.reward);
    }

    if (specs.length === 0 && readyHobbies.length === 0) return;

    const runningDiscovered = new Set(save.discoveredIds);
    const allCreated: OwnedItem[] = [];
    for (const spec of specs) {
      const rolled = rollMissionRewardPack(
        spec,
        Array.from(runningDiscovered),
        playerLuckInfo,
        studioLevelInfo.level
      );
      for (const item of rolled) {
        allCreated.push(item);
        runningDiscovered.add(item.catalogId);
      }
    }
    for (const hm of readyHobbies) {
      const boosterItems = rollHobbyBoosterPack(
        SERIES_CATALOG,
        hm.seriesId,
        hm.boosterCardCount
      );
      boosterItems.forEach((cat, idx) => {
        const owned = createOwnedItem(cat.catalogId, hm.boosterPackTitle);
        if (idx === boosterItems.length - 1 && (!owned.cardVariant || owned.cardVariant === 'standard')) {
          owned.cardVariant = cat.rarity === 'mythic' ? 'holo' : 'reverseFoil';
        }
        allCreated.push(owned);
        runningDiscovered.add(owned.catalogId);
      });
    }

    if (allCreated.length === 0) return;

    const rarityRank: Record<Rarity, number> = {
      common: 0,
      uncommon: 1,
      rare: 2,
      epic: 3,
      mythic: 4,
    };
    const sorted = [...allCreated].sort((a, b) => {
      const catA = getCatalogItem(a.catalogId);
      const catB = getCatalogItem(b.catalogId);
      if (rarityRank[catB.rarity] !== rarityRank[catA.rarity]) {
        return rarityRank[catB.rarity] - rarityRank[catA.rarity];
      }
      return catB.stats.stylePower - catA.stats.stylePower;
    });

    const highlight = sorted[0];
    const extras = sorted.slice(1);
    const newlyDiscoveredIds = Array.from(
      new Set(allCreated.filter((c) => !discoveredSet.has(c.catalogId)).map((c) => c.catalogId))
    );
    const topRar = getCatalogItem(highlight.catalogId).rarity;
    soundEngine.playReveal(topRar);

    const newClaimedLevels = unclaimedLevels.map((l) => l.level);
    const newClaimedMissionIds = [
      ...readyMilestones.map((m) => m.id),
      ...readyHobbies.map((h) => h.missionId),
    ];
    const newUnlockedHobbyIds = readyHobbies.map((h) => h.seriesId);
    const totalClaimedRewards = specs.length + readyHobbies.length;

    setSave((prev) => {
      const nextDiscovered = new Set(prev.discoveredIds);
      allCreated.forEach((c) => nextDiscovered.add(c.catalogId));
      return {
        ...prev,
        inventory: [...allCreated, ...prev.inventory],
        discoveredIds: Array.from(nextDiscovered),
        claimedStudioLevels: Array.from(
          new Set([...(prev.claimedStudioLevels ?? []), ...newClaimedLevels])
        ),
        claimedMissionIds: Array.from(
          new Set([...(prev.claimedMissionIds ?? []), ...newClaimedMissionIds])
        ),
        unlockedHobbySeriesIds: Array.from(
          new Set([...(prev.unlockedHobbySeriesIds ?? []), ...newUnlockedHobbyIds])
        ),
        stylingBriefSeed: claimStyling
          ? (prev.stylingBriefSeed ?? 0) + 1
          : prev.stylingBriefSeed,
        completedStylingBriefs: claimStyling
          ? (prev.completedStylingBriefs ?? 0) + 1
          : prev.completedStylingBriefs,
        curationChallengeSeed: claimCuration
          ? (prev.curationChallengeSeed ?? 0) + 1
          : prev.curationChallengeSeed,
        completedCurationChallenges: claimCuration
          ? (prev.completedCurationChallenges ?? 0) + 1
          : prev.completedCurationChallenges,
        stats: {
          ...prev.stats,
          boxesOpened: prev.stats.boxesOpened + allCreated.length,
        },
      };
    });

    const earnedTokens = isStudioFeatureUnlocked('luckyWheel', studioLevelInfo.level)
      ? Math.max(1, Math.ceil(totalClaimedRewards / 2))
      : 0;
    if (earnedTokens > 0) {
      grantBonusWheelSpins(earnedTokens);
    }

    setModalState({
      instanceId: highlight.instanceId,
      extraCaseItems: extras.length > 0 ? extras : undefined,
      packTitle: `Claimed ${allCreated.length} Collectible${allCreated.length === 1 ? '' : 's'}`,
      claimedSummaryNote:
        earnedTokens > 0
          ? `${totalClaimedRewards} Reward${totalClaimedRewards === 1 ? '' : 's'} Claimed · +${earnedTokens} Spin Token${earnedTokens === 1 ? '' : 's'}`
          : `${totalClaimedRewards} Reward${totalClaimedRewards === 1 ? '' : 's'} Claimed`,
      initialStage: 'summary',
      newlyDiscoveredIds,
      isNew: !discoveredSet.has(highlight.catalogId),
      skipShake: false,
    });
  }, [
    studioLevelInfo.level,
    studioLevelInfo.unclaimedLevelRewards,
    save,
    activeStylingBrief,
    activeCurationChallenge,
    playerLuckInfo,
    discoveredSet,
    grantBonusWheelSpins,
  ]);

  const handleConsumeWheelSpin = useCallback(
    (usedBonusToken: boolean, nextFeverPips: number) => {
      setWheelState((prev) => ({
        ...prev,
        bonusSpins: usedBonusToken ? Math.max(0, prev.bonusSpins - 1) : prev.bonusSpins,
        lastFreeSpinAt: usedBonusToken ? prev.lastFreeSpinAt : Date.now(),
        feverPips: nextFeverPips,
      }));
    },
    []
  );

  const handleGrantWheelLuck = useCallback(
    (deltaPct: number, grantSpinTokens?: boolean | number) => {
      const addTokens =
        typeof grantSpinTokens === 'number' ? grantSpinTokens : grantSpinTokens ? 1 : 0;
      setWheelState((prev) => ({
        ...prev,
        bonusLuckPct: Number((prev.bonusLuckPct + deltaPct).toFixed(1)),
        bonusSpins: prev.bonusSpins + addTokens,
      }));
    },
    []
  );

  const handleClaimWheelPack = useCallback(
    (reward: WheelPackReward) => {
      openMissionRewardPack(reward.spec, {
        packUpgradeTier: reward.packUpgradeTier,
        isChaseRadar: reward.isChaseRadar,
      });
    },
    [openMissionRewardPack]
  );

  // ============================================================================
  // DRESSING, SALON, LOOKBOOK & LAYERS HANDLERS
  // ============================================================================

  const applySalonEquipUpdate = (
    prev: SaveState,
    category: ItemCategory,
    instanceId: string | null
  ): SaveState => {
    const nextEquipped = toggleEquippedSlot(prev.equipped, category, instanceId);
    if (!instanceId) {
      if (category === 'hair') {
        const fallbackWig = getWigById('classic_lob');
        return {
          ...prev,
          equipped: nextEquipped,
          equippedWigId: 'classic_lob',
          avatarLook: { ...prev.avatarLook, hairColor: fallbackWig.signatureColor },
        };
      }
      if (category === 'beauty') {
        return {
          ...prev,
          equipped: nextEquipped,
          avatarLook: {
            ...DEFAULT_LOOK,
            skinTone: prev.avatarLook.skinTone,
            hairColor: prev.avatarLook.hairColor,
          },
        };
      }
      return { ...prev, equipped: nextEquipped };
    }

    const owned = prev.inventory.find((i: OwnedItem) => i.instanceId === instanceId);
    if (!owned) return { ...prev, equipped: nextEquipped };
    const cat = getCatalogItem(owned.catalogId);
    const isNowEquipped = getEquippedIdsForSlot(nextEquipped, category).includes(instanceId);

    if (cat.salonRef?.kind === 'wig' && cat.salonRef.wigId) {
      const targetWigId = isNowEquipped ? cat.salonRef.wigId : 'classic_lob';
      const targetWig = getWigById(targetWigId);
      const nextOwnedWigs = prev.ownedWigIds.includes(cat.salonRef.wigId)
        ? prev.ownedWigIds
        : [...prev.ownedWigIds, cat.salonRef.wigId];
      return {
        ...prev,
        equipped: nextEquipped,
        ownedWigIds: nextOwnedWigs,
        equippedWigId: targetWigId,
        avatarLook: {
          ...prev.avatarLook,
          hairColor: isNowEquipped
            ? owned.customDyeHex || targetWig.signatureColor
            : targetWig.signatureColor,
        },
      };
    }

    if (
      cat.salonRef?.kind === 'beauty' &&
      cat.salonRef.lookField &&
      cat.salonRef.beautyValue !== undefined
    ) {
      const unlockId = cat.salonRef.beautyUnlockId;
      const prevSalon = prev.ownedSalonItemIds ?? [];
      const nextSalon =
        unlockId && !prevSalon.includes(unlockId) ? [...prevSalon, unlockId] : prevSalon;
      const field = cat.salonRef.lookField;

      // Multi-equip beauty: keep all beauty items for OTHER lookFields (e.g. brows + lashes + lips + bangs/hair finish),
      // while replacing only any previously equipped beauty item targeting the exact SAME lookField!
      const rawBeautyIds = getEquippedIdsForSlot(nextEquipped, 'beauty');
      const dedupedBeautyIds = isNowEquipped
        ? rawBeautyIds.filter((id) => {
            if (id === instanceId) return true;
            const otherOwned = prev.inventory.find((it) => it.instanceId === id);
            if (!otherOwned) return false;
            const otherCat = getCatalogItem(otherOwned.catalogId);
            return otherCat.salonRef?.lookField !== field;
          })
        : rawBeautyIds;

      const finalEquipped: EquippedSlots = {
        ...nextEquipped,
        beauty: dedupedBeautyIds.length > 0 ? dedupedBeautyIds : null,
      };

      const nextLook: AvatarLook = { ...prev.avatarLook };
      const lookRecord = nextLook as unknown as Record<string, unknown>;
      const defaultRecord = DEFAULT_LOOK as unknown as Record<string, unknown>;
      if (isNowEquipped) {
        lookRecord[field] = cat.salonRef.beautyValue;
      } else {
        lookRecord[field] = defaultRecord[field];
      }

      return {
        ...prev,
        equipped: finalEquipped,
        ownedSalonItemIds: nextSalon,
        avatarLook: nextLook,
      };
    }

    return { ...prev, equipped: nextEquipped };
  };

  const handleEquipItem = (category: ItemCategory, instanceId: string | null) => {
    setSave((prev) => applySalonEquipUpdate(prev, category, instanceId));
  };

  const handleQuickWearItem = (instanceId: string) => {
    const owned = save.inventory.find((i) => i.instanceId === instanceId);
    if (!owned) return;
    const cat = getCatalogItem(owned.catalogId);
    if (cat.isDisplayOnly || cat.category === 'trinket') {
      handlePlaceInCabinet(instanceId);
      return;
    }
    setSave((prev) => applySalonEquipUpdate(prev, cat.category, instanceId));
  };

  const handleEquipWig = (wigId: string) => {
    const wig = getWigById(wigId);
    setSave((prev) => {
      if (!prev.ownedWigIds.includes(wigId)) return prev;
      // Also sync equipped.hair slot if player owns a collectible hair card for this wig
      const matchingHairCard = prev.inventory.find((it) => {
        const c = getCatalogItem(it.catalogId);
        return c.salonRef?.kind === 'wig' && c.salonRef.wigId === wigId;
      });
      const nextEquipped: EquippedSlots = { ...prev.equipped };
      if (matchingHairCard) {
        nextEquipped.hair = matchingHairCard.instanceId;
      } else {
        delete nextEquipped.hair;
      }
      return {
        ...prev,
        equipped: nextEquipped,
        equippedWigId: wigId,
        avatarLook: {
          ...prev.avatarLook,
          hairColor: wig.signatureColor,
        },
      };
    });
  };

  const handleClaimSalonMilestone = (milestoneId: string) => {
    const milestone = SALON_MILESTONES.find((m) => m.id === milestoneId);
    if (!milestone) return;
    if ((save.claimedSalonMilestoneIds ?? []).includes(milestoneId)) return;
    const totalOwned = save.ownedWigIds.length + (save.ownedSalonItemIds ?? []).length;
    if (totalOwned < milestone.requiredCount) return;

    setSave((prev) => ({
      ...prev,
      claimedSalonMilestoneIds: [...(prev.claimedSalonMilestoneIds ?? []), milestoneId],
    }));
    openMissionRewardPack({
      packTitle: `${milestone.title} Salon Pack`,
      packSubtitle: '3 salon hair & beauty drops (Rare+)',
      count: 3,
      pool: 'salon',
      minRarity: 'rare',
    });
  };

  const handleClearAllClothes = () => {
    soundEngine.playPop();
    setSave((prev) => ({
      ...prev,
      equipped: {},
      activeCodexAuraId: null,
    }));
  };

  const handleRestoreEquipped = (targetEquipped: EquippedSlots) => {
    setSave((prev) => {
      const ownedIds = new Set(prev.inventory.map((i) => i.instanceId));
      const cleanEquipped: EquippedSlots = {};
      for (const cat of CATEGORIES) {
        const ids = getEquippedIdsForSlot(targetEquipped, cat).filter((id) => ownedIds.has(id));
        if (ids.length === 1) cleanEquipped[cat] = ids[0];
        else if (ids.length > 1) cleanEquipped[cat] = ids;
      }
      return { ...prev, equipped: cleanEquipped };
    });
  };

  const handleSavePreset = (slotIdx: number, name: string) => {
    setSave((prev) => {
      const next = Array.from(
        { length: SAVED_LOOK_SLOT_COUNT },
        (_, i) => prev.outfitPresets?.[i] ?? null
      );
      const preset: OutfitPreset = {
        id: `preset_${slotIdx}_${Date.now()}`,
        name: name.trim() || `Look ${slotIdx + 1}`,
        savedAt: Date.now(),
        equipped: { ...prev.equipped },
        avatarLook: { ...prev.avatarLook },
        equippedWigId: prev.equippedWigId,
        roomTheme: prev.roomTheme,
        layerOrder: [...effectiveLayerOrder],
      };
      next[slotIdx] = preset;
      return { ...prev, outfitPresets: next };
    });
  };

  const handleRenamePreset = (slotIdx: number, name: string) => {
    setSave((prev) => {
      const next = Array.from(
        { length: SAVED_LOOK_SLOT_COUNT },
        (_, i) => prev.outfitPresets?.[i] ?? null
      );
      const existing = next[slotIdx];
      if (!existing) return prev;
      next[slotIdx] = { ...existing, name: name.trim() || existing.name };
      return { ...prev, outfitPresets: next };
    });
  };

  const handleDeletePreset = (slotIdx: number) => {
    setSave((prev) => {
      const next = Array.from(
        { length: SAVED_LOOK_SLOT_COUNT },
        (_, i) => prev.outfitPresets?.[i] ?? null
      );
      next[slotIdx] = null;
      return { ...prev, outfitPresets: next };
    });
  };

  const handleLoadPreset = (slotIdx: number) => {
    setSave((prev) => {
      const preset = prev.outfitPresets?.[slotIdx];
      if (!preset) return prev;
      const ownedIds = new Set(prev.inventory.map((i) => i.instanceId));
      const cleanEquipped: EquippedSlots = {};
      for (const cat of CATEGORIES) {
        const ids = getEquippedIdsForSlot(preset.equipped, cat).filter((id) => ownedIds.has(id));
        if (ids.length === 1) cleanEquipped[cat] = ids[0];
        else if (ids.length > 1) cleanEquipped[cat] = ids;
      }
      return {
        ...prev,
        equipped: cleanEquipped,
        avatarLook: { ...DEFAULT_LOOK, ...preset.avatarLook },
        equippedWigId: prev.ownedWigIds.includes(preset.equippedWigId)
          ? preset.equippedWigId
          : prev.equippedWigId,
        roomTheme: preset.roomTheme,
        layerOrder: preset.layerOrder?.length ? preset.layerOrder : prev.layerOrder,
        customLayerOrderEnabled: false,
      };
    });
  };

  const handleReorderLayer = (slot: ItemCategory, direction: 'up' | 'down') => {
    setSave((prev) => {
      const base = prev.customLayerOrderEnabled
        ? (prev.layerOrder ?? DEFAULT_LAYER_ORDER)
        : computeSmartLayerOrder(prev.equipped, prev.inventory);
      const current = [...base];
      const idx = current.indexOf(slot);
      if (idx < 0) return prev;
      const swapIdx = direction === 'up' ? idx + 1 : idx - 1;
      if (swapIdx < 0 || swapIdx >= current.length) return prev;
      [current[idx], current[swapIdx]] = [current[swapIdx], current[idx]];
      return { ...prev, layerOrder: current, customLayerOrderEnabled: true };
    });
  };

  const handleResetLayerOrderToAuto = () => {
    setSave((prev) => ({
      ...prev,
      customLayerOrderEnabled: false,
      layerOrder: [...DEFAULT_LAYER_ORDER],
    }));
  };

  const handleToggleLock = (instanceId: string) => {
    setSave((prev) => ({
      ...prev,
      inventory: prev.inventory.map((it) =>
        it.instanceId === instanceId ? { ...it, locked: !it.locked } : it
      ),
    }));
  };

  // ============================================================================
  // COLLECTION CURATION STUDIO HANDLERS
  // ============================================================================

  const handleSetCuratedDisplaySlot = (
    displayId: string,
    slotIndex: number,
    instanceId: string | null
  ) => {
    if (slotIndex < 0 || slotIndex >= CURIO_CABINET_SLOT_COUNT) return;
    setSave((prev) => {
      const baseDisplays =
        Array.isArray(prev.curatedDisplays) && prev.curatedDisplays.length > 0
          ? prev.curatedDisplays
          : createDefaultCuratedCollections(prev.curioCabinetSlots, prev.curioCabinetTheme);
      const updatedDisplays = baseDisplays.map((disp) => {
        if (disp.id !== displayId) return disp;
        const nextSlots = Array.from(
          { length: CURIO_CABINET_SLOT_COUNT },
          (_, i) => disp.slots[i] ?? null
        );
        if (instanceId) {
          for (let i = 0; i < nextSlots.length; i++) {
            if (nextSlots[i] === instanceId) nextSlots[i] = null;
          }
        }
        nextSlots[slotIndex] = instanceId;
        return { ...disp, slots: nextSlots };
      });
      return {
        ...prev,
        curatedDisplays: updatedDisplays,
        curioCabinetSlots: updatedDisplays[0]?.slots ?? prev.curioCabinetSlots,
      };
    });
  };

  const handlePlaceInCabinet = (instanceId: string) => {
    const owned = save.inventory.find((i) => i.instanceId === instanceId);
    if (!owned) return;
    const cat = getCatalogItem(owned.catalogId);
    const targetDispId = activeCuratedDisplay.id;
    const existingIdx = cabinetSlots.indexOf(instanceId);
    if (existingIdx >= 0) {
      setModalState(null);
      setActiveTab('curate');
      pushToast(`🖼️ #${existingIdx + 1}`);
      return;
    }
    const emptyIdx = cabinetSlots.findIndex((s) => !s);
    if (emptyIdx >= 0) {
      handleSetCuratedDisplaySlot(targetDispId, emptyIdx, instanceId);
      setModalState(null);
      setActiveTab('curate');
      pushToast(`🖼️ ✨`);
    } else {
      setPendingCabinetItemId(instanceId);
      setModalState(null);
      setActiveTab('curate');
    }
  };

  const handleSelectCuratedDisplay = (displayId: string) => {
    setSave((prev) => ({ ...prev, activeCuratedDisplayId: displayId }));
  };

  const handleCreateCuratedDisplay = (title: string, subtitle: string) => {
    setSave((prev) => {
      const baseDisplays =
        Array.isArray(prev.curatedDisplays) && prev.curatedDisplays.length > 0
          ? prev.curatedDisplays
          : createDefaultCuratedCollections(prev.curioCabinetSlots, prev.curioCabinetTheme);
      if (baseDisplays.length >= MAX_CURATED_COLLECTIONS) return prev;
      const newDisp: CuratedDisplayCollection = {
        id: `display_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        subtitle,
        theme: 'ivory',
        layout: 'galleryWall',
        slots: Array.from({ length: CURIO_CABINET_SLOT_COUNT }, () => null),
        museSnapshot: null,
        createdAt: Date.now(),
      };
      return {
        ...prev,
        curatedDisplays: [...baseDisplays, newDisp],
        activeCuratedDisplayId: newDisp.id,
      };
    });
    pushToast(`🖼️ +1`);
  };

  const handleUpdateCuratedDisplayMeta = (
    displayId: string,
    patch: Partial<
      Pick<CuratedDisplayCollection, 'title' | 'subtitle' | 'theme' | 'layout' | 'museSnapshot'>
    >
  ) => {
    setSave((prev) => {
      const baseDisplays =
        Array.isArray(prev.curatedDisplays) && prev.curatedDisplays.length > 0
          ? prev.curatedDisplays
          : createDefaultCuratedCollections(prev.curioCabinetSlots, prev.curioCabinetTheme);
      const updated = baseDisplays.map((d) => (d.id === displayId ? { ...d, ...patch } : d));
      return {
        ...prev,
        curatedDisplays: updated,
        curioCabinetTheme: updated[0]?.theme ?? prev.curioCabinetTheme,
      };
    });
  };

  const handleDeleteCuratedDisplay = (displayId: string) => {
    setSave((prev) => {
      const baseDisplays =
        Array.isArray(prev.curatedDisplays) && prev.curatedDisplays.length > 0
          ? prev.curatedDisplays
          : createDefaultCuratedCollections(prev.curioCabinetSlots, prev.curioCabinetTheme);
      if (baseDisplays.length <= 1) return prev;
      const remaining = baseDisplays.filter((d) => d.id !== displayId);
      const nextActive =
        prev.activeCuratedDisplayId === displayId ? remaining[0].id : prev.activeCuratedDisplayId;
      return {
        ...prev,
        curatedDisplays: remaining,
        activeCuratedDisplayId: nextActive,
        curioCabinetSlots: remaining[0].slots,
      };
    });
  };

  const handleClearCuratedDisplay = (displayId: string) => {
    setSave((prev) => {
      const baseDisplays =
        Array.isArray(prev.curatedDisplays) && prev.curatedDisplays.length > 0
          ? prev.curatedDisplays
          : createDefaultCuratedCollections(prev.curioCabinetSlots, prev.curioCabinetTheme);
      const emptySlots = Array.from({ length: CURIO_CABINET_SLOT_COUNT }, () => null);
      const updated = baseDisplays.map((d) =>
        d.id === displayId ? { ...d, slots: emptySlots } : d
      );
      return {
        ...prev,
        curatedDisplays: updated,
        curioCabinetSlots: updated[0]?.slots ?? emptySlots,
      };
    });
    pushToast('🧹');
  };

  const handleAutoCurateDisplay = (
    displayId: string,
    focusCollectionId: CollectionId | 'all' = 'all'
  ) => {
    const rarityScore: Record<Rarity, number> = {
      common: 1,
      uncommon: 2,
      rare: 3,
      epic: 4,
      mythic: 5,
    };
    const seenCatalog = new Set<string>();
    const ranked = [...save.inventory].sort((a, b) => {
      const catA = getCatalogItem(a.catalogId);
      const catB = getCatalogItem(b.catalogId);
      if (focusCollectionId !== 'all') {
        const matchA = catA.collectionId === focusCollectionId ? 1 : 0;
        const matchB = catB.collectionId === focusCollectionId ? 1 : 0;
        if (matchB !== matchA) return matchB - matchA;
      }
      if (rarityScore[catB.rarity] !== rarityScore[catA.rarity]) {
        return rarityScore[catB.rarity] - rarityScore[catA.rarity];
      }
      return catB.stats.stylePower - catA.stats.stylePower;
    });

    const chosen: (string | null)[] = [];
    for (const item of ranked) {
      if (chosen.length >= CURIO_CABINET_SLOT_COUNT) break;
      if (seenCatalog.has(item.catalogId)) continue;
      seenCatalog.add(item.catalogId);
      chosen.push(item.instanceId);
    }
    while (chosen.length < CURIO_CABINET_SLOT_COUNT) chosen.push(null);

    setSave((prev) => {
      const baseDisplays =
        Array.isArray(prev.curatedDisplays) && prev.curatedDisplays.length > 0
          ? prev.curatedDisplays
          : createDefaultCuratedCollections(prev.curioCabinetSlots, prev.curioCabinetTheme);
      const updated = baseDisplays.map((d) =>
        d.id === displayId ? { ...d, slots: chosen } : d
      );
      return {
        ...prev,
        curatedDisplays: updated,
        curioCabinetSlots: updated[0]?.slots ?? chosen,
      };
    });
    const count = chosen.filter(Boolean).length;
    pushToast(`✨ ×${count}`);
  };

  const handleAttachCurrentMuse = (displayId: string) => {
    const snapshot: CuratedDisplayMuseSnapshot = {
      equipped: { ...save.equipped },
      avatarLook: { ...save.avatarLook },
      equippedWigId: save.equippedWigId,
      roomTheme: save.roomTheme,
      capturedAt: Date.now(),
    };
    handleUpdateCuratedDisplayMeta(displayId, { museSnapshot: snapshot });
    pushToast('👑 📸');
  };

  const handleWearMuseLook = (muse: CuratedDisplayMuseSnapshot) => {
    setSave((prev) => {
      const ownedIds = new Set(prev.inventory.map((i) => i.instanceId));
      const cleanEquipped: EquippedSlots = {};
      for (const cat of CATEGORIES) {
        const ids = getEquippedIdsForSlot(muse.equipped, cat).filter((id) => ownedIds.has(id));
        if (ids.length === 1) cleanEquipped[cat] = ids[0];
        else if (ids.length > 1) cleanEquipped[cat] = ids;
      }
      return {
        ...prev,
        equipped: cleanEquipped,
        avatarLook: { ...DEFAULT_LOOK, ...muse.avatarLook },
        equippedWigId: prev.ownedWigIds.includes(muse.equippedWigId)
          ? muse.equippedWigId
          : prev.equippedWigId,
        roomTheme: muse.roomTheme,
      };
    });
    pushToast('👗 👑');
  };

  // ============================================================================
  // DESIGN STUDIO HANDLERS (DYE/TRIM RESTYLE & CUSTOM GARMENT BLUEPRINTS)
  // ============================================================================

  const handleRestyleItem = (
    instanceId: string,
    patch: {
      customDyeHex?: string | undefined;
      fabricStamp?: FabricStampId;
      craftTrim?: CraftTrimId;
    }
  ) => {
    setSave((prev) => ({
      ...prev,
      customRestylesCount: (prev.customRestylesCount ?? 0) + 1,
      inventory: prev.inventory.map((it) =>
        it.instanceId === instanceId
          ? {
              ...it,
              customDyeHex: patch.customDyeHex,
              fabricStamp: patch.fabricStamp,
              craftTrim: patch.craftTrim,
              isHandcrafted: true,
            }
          : it
      ),
    }));
    pushToast('🎨 ✓');
  };

  const handleMintCustomBlueprint = (blueprint: HighriseItemBlueprint, catalogId: string) => {
    const customCatalogItem = createCatalogItemFromBlueprint(blueprint, catalogId);
    registerExternalCatalogItems([customCatalogItem]);
    setCatalogVersion((v) => v + 1);

    setSave((prev) => {
      const existing = prev.inventory.find((it) => it.catalogId === customCatalogItem.catalogId);
      const targetOwned: OwnedItem =
        existing ?? {
          ...createOwnedItem(customCatalogItem.catalogId, 'Atelier Design Studio'),
          cardVariant: 'holo',
          locked: true,
        };

      const nextInventory = existing ? prev.inventory : [targetOwned, ...prev.inventory];
      const nextDiscovered = prev.discoveredIds.includes(customCatalogItem.catalogId)
        ? prev.discoveredIds
        : [...prev.discoveredIds, customCatalogItem.catalogId];
      const nextEquipped = toggleEquippedSlot(
        prev.equipped,
        customCatalogItem.category,
        targetOwned.instanceId,
        true
      );
      return {
        ...prev,
        customDesignsCount: existing
          ? (prev.customDesignsCount ?? 0)
          : (prev.customDesignsCount ?? 0) + 1,
        inventory: nextInventory,
        discoveredIds: nextDiscovered,
        equipped: nextEquipped,
      };
    });
    pushToast('✨ 👗');
  };

  // ============================================================================
  // CATALOG, WISHLIST, CODEX & MUSEUM WING HANDLERS
  // ============================================================================

  const handleToggleWishlist = (catalogId: string) => {
    setSave((prev) => {
      const current = prev.wishlistCatalogIds ?? [];
      const exists = current.includes(catalogId);
      return {
        ...prev,
        wishlistCatalogIds: exists
          ? current.filter((id) => id !== catalogId)
          : [...current, catalogId],
      };
    });
  };

  const handleClaimCodexSet = (setId: string) => {
    const setDef = CODEX_FASHION_SETS.find((s) => s.id === setId);
    if (!setDef) return;
    if ((save.claimedCodexSetIds ?? []).includes(setId)) return;
    setSave((prev) => ({
      ...prev,
      claimedCodexSetIds: [...(prev.claimedCodexSetIds ?? []), setId],
      activeCodexAuraId: setId,
    }));
    openMissionRewardPack({
      packTitle: `${setDef.name} Completion Pack`,
      packSubtitle: '3 epic+ set collectibles',
      count: 3,
      pool: 'mixed',
      minRarity: 'epic',
    });
  };

  const handleEquipCodexAura = (setId: string | null) => {
    setSave((prev) => ({ ...prev, activeCodexAuraId: setId }));
  };

  const handleClaimMuseumWingReward = (month: number) => {
    if ((save.claimedMuseumWingMonths ?? []).includes(month)) return;
    setSave((prev) => ({
      ...prev,
      claimedMuseumWingMonths: [...(prev.claimedMuseumWingMonths ?? []), month],
      curatorFrameUnlocked: true,
    }));
    openMissionRewardPack({
      packTitle: 'Grand Archive Wing Pack',
      packSubtitle: '4 epic+ archive collectibles',
      count: 4,
      pool: 'mixed',
      minRarity: 'epic',
    });
  };

  // ============================================================================
  // ONBOARDING, TUTORIAL & RESET HANDLERS
  // ============================================================================

  const handleCompleteNaming = useCallback(
    (chosenName: string, startTutorial: boolean) => {
      const cleaned = chosenName.trim() || 'Nova';
      setSave((prev) => ({
        ...prev,
        avatarName: cleaned,
        onboardingCompleted: !startTutorial,
      }));
      if (startTutorial) {
        tutorialBaselineRef.current = {
          inventoryCount: save.inventory.length,
          equippedSig: JSON.stringify(save.equipped),
          curatedCount: (save.wishlistCatalogIds ?? []).length,
          museCount: curatedDisplays.filter((d) => Boolean(d.museSnapshot)).length,
        };
        setTutorialStep('unboxFirst');
        setOnboardingPhase('tutorial');
        setWardrobeSubTab('wigs');
        setActiveTab('dress');
      } else {
        setOnboardingPhase('done');
        pushToast(`✨ ${cleaned}`);
      }
    },
    [save.inventory.length, save.equipped, save.wishlistCatalogIds, curatedDisplays, setActiveTab, pushToast]
  );

  const handleTutorialQuickAction = useCallback(() => {
    if (tutorialStep === 'unboxFirst') {
      if (activeStylingBrief.isComplete) {
        handleClaimStylingBrief(activeStylingBrief.brief.reward);
      } else {
        setWardrobeSubTab('wigs');
        setActiveTab('dress');
        pushToast('Pick a hair, makeup, nail, pose, or backdrop to complete your first brief!');
      }
    } else if (tutorialStep === 'dressFirst') {
      setWardrobeSubTab('wardrobe');
      setSelectedWardrobeSlot('all');
      setActiveTab('dress');
    } else if (tutorialStep === 'curateFirst') {
      setActiveTab('catalog');
    }
  }, [tutorialStep, activeStylingBrief, handleClaimStylingBrief, setActiveTab, pushToast]);

  const handleAdvanceTutorialStep = useCallback(() => {
    setTutorialStep((curr) => {
      if (curr === 'unboxFirst') {
        tutorialBaselineRef.current.equippedSig = JSON.stringify(save.equipped);
        setWardrobeSubTab('wardrobe');
        setSelectedWardrobeSlot('all');
        setActiveTab('dress');
        return 'dressFirst';
      }
      if (curr === 'dressFirst') {
        tutorialBaselineRef.current.curatedCount = (save.wishlistCatalogIds ?? []).length;
        setActiveTab('catalog');
        return 'curateFirst';
      }
      return 'complete';
    });
  }, [save.equipped, save.wishlistCatalogIds, setActiveTab]);

  // Auto-advance the guided tour live as the player earns their first piece, wears it, and stars a wishlist piece!
  useEffect(() => {
    if (onboardingPhase !== 'tutorial') return;

    if (tutorialStep === 'unboxFirst') {
      if (!modalState && save.inventory.length > tutorialBaselineRef.current.inventoryCount) {
        tutorialBaselineRef.current.equippedSig = JSON.stringify(save.equipped);
        setWardrobeSubTab('wardrobe');
        setSelectedWardrobeSlot('all');
        setActiveTab('dress');
        setTutorialStep('dressFirst');
        pushToast('🎁 → 👗');
      }
      return;
    }

    if (tutorialStep === 'dressFirst') {
      const currentSig = JSON.stringify(save.equipped);
      if (!modalState && currentSig !== tutorialBaselineRef.current.equippedSig && equippedIdSet.size > 0) {
        tutorialBaselineRef.current.curatedCount = (save.wishlistCatalogIds ?? []).length;
        setActiveTab('catalog');
        setTutorialStep('curateFirst');
        pushToast('👗 → ⭐');
      }
      return;
    }

    if (tutorialStep === 'curateFirst') {
      const wishlistCount = (save.wishlistCatalogIds ?? []).length;
      if (!modalState && wishlistCount > tutorialBaselineRef.current.curatedCount) {
        setTutorialStep('complete');
        pushToast('⭐ → 🎉');
      }
    }
  }, [
    onboardingPhase,
    tutorialStep,
    modalState,
    save.inventory.length,
    save.equipped,
    save.wishlistCatalogIds,
    equippedIdSet.size,
    setActiveTab,
    pushToast,
  ]);

  const handleFinishTutorialClaim = useCallback(() => {
    setSave((prev) => ({ ...prev, onboardingCompleted: true }));
    setOnboardingPhase('done');
    setActiveTab('missions');
    pushToast('✨ Complete Styling Briefs & Milestones to earn packs and reveal new series!');
  }, [setActiveTab, pushToast]);

  const handleSkipTutorial = useCallback(() => {
    setSave((prev) => ({ ...prev, onboardingCompleted: true }));
    setOnboardingPhase('done');
  }, []);

  const handleReplayOnboarding = useCallback(() => {
    setModalState(null);
    setShowGuideModal(false);
    setOnboardingPhase('intro');
    setTutorialStep('unboxFirst');
  }, []);

  const handleStartOverGame = useCallback(() => {
    try {
      window.localStorage.removeItem(SAVE_KEY);
      window.localStorage.removeItem(WHEEL_STORAGE_KEY);
      for (const oldKey of LEGACY_SAVE_KEYS) {
        window.localStorage.removeItem(oldKey);
      }
    } catch {
      // Ignore storage errors
    }
    const fresh = createInitialSave();
    setSave(fresh);
    setWheelState({ bonusSpins: 0, feverPips: 0, lastFreeSpinAt: 0, bonusLuckPct: 0 });
    prevStudioLevelRef.current = 0;
    setActiveTabState('dress');
    setNavHistory([]);
    setOpenedCollectionId(null);
    setSelectedWardrobeSlot('all');
    setModalState(null);
    setNavDrawerOpen(false);
    setOnboardingPhase('intro');
    setTutorialStep('unboxFirst');
    soundEngine.playClick();
  }, []);

  // ============================================================================
  // DERIVED UI PROPS
  // ============================================================================

  const todayKey = getLocalDateKey();
  const ownedMiniatures = save.ownedMiniatures ?? [];
  const discoveredMiniIds = save.discoveredMiniatureIds ?? [];
  const discoveredMiniSet = useMemo(() => new Set(discoveredMiniIds), [discoveredMiniIds]);
  const dollhouseState = useMemo(
    () => save.dollhouse ?? createDefaultDollhouseState(ownedMiniatures),
    [save.dollhouse, ownedMiniatures]
  );
  const bingoCardState = useMemo(
    () => save.bingoCard ?? createBingoCard(1, 0),
    [save.bingoCard]
  );
  const thriftBinState = useMemo(
    () => save.thriftBin ?? generateThriftBinPile(playerLuckInfo.totalLuckPct, discoveredSet),
    [save.thriftBin, playerLuckInfo.totalLuckPct, discoveredSet]
  );

  const placedMiniInstanceIds = useMemo(() => {
    const ids = new Set<string>();
    for (const r of Object.values(dollhouseState.rooms)) {
      for (const p of r.placed) ids.add(p.instanceId);
    }
    return ids;
  }, [dollhouseState.rooms]);

  const duplicateSummary = useMemo(
    () =>
      getUnifiedDuplicateSummary(
        save.inventory,
        save.equipped,
        ownedMiniatures,
        placedMiniInstanceIds
      ),
    [save.inventory, save.equipped, ownedMiniatures, placedMiniInstanceIds]
  );

  const dollhouseScore = useMemo(() => computeDollhouseScore(dollhouseState), [dollhouseState]);
  const bingoEval = useMemo(() => evaluateBingoCard(bingoCardState), [bingoCardState]);
  const savedLooksList = useMemo(() => {
    const direct = save.savedLooks ?? [];
    const legacy = (save.outfitPresets ?? []).filter((p): p is OutfitPreset => Boolean(p));
    const seen = new Set(direct.map((l) => l.id));
    return [...direct, ...legacy.filter((l) => !seen.has(l.id))];
  }, [save.savedLooks, save.outfitPresets]);

  const storyChapters = useMemo(
    () =>
      evaluateStoryChapters(save, {
        equippedCount: equippedIdSet.size,
        placedMiniCount: dollhouseScore.totalPlacedCount,
        bingoLinesCount: bingoCardState.claimedLineIds.length + bingoCardState.blackoutsCompleted * 4,
        hasChaseMini: ownedMiniatures.some((m) => m.finish !== 'standard'),
        decoratedRoomsCount: dollhouseScore.decoratedRoomsCount,
        savedLooksCount: savedLooksList.length,
      }),
    [
      save,
      equippedIdSet.size,
      dollhouseScore.totalPlacedCount,
      dollhouseScore.decoratedRoomsCount,
      bingoCardState.claimedLineIds.length,
      bingoCardState.blackoutsCompleted,
      ownedMiniatures,
      savedLooksList.length,
    ]
  );

  const readyStoryChaptersCount = useMemo(
    () => storyChapters.filter((c) => c.isUnlocked && c.isComplete && !c.isClaimed).length,
    [storyChapters]
  );
  const freeThriftRestockAvailable = (save.thriftBinFreeRestockDate ?? '') !== todayKey;
  const freeCapsuleCrankAvailable = (save.capsuleFreeCrankDate ?? '') !== todayKey;
  const huntReadyBadgeCount =
    (freeThriftRestockAvailable ? 1 : 0) +
    (freeCapsuleCrankAvailable ? 1 : 0) +
    bingoEval.readyToStampCount +
    bingoEval.claimableLines.length +
    (bingoEval.isBlackoutReady ? 1 : 0);

  // --- THRIFT BIN HANDLERS ---
  const handleBrushThriftSpot = (spotId: string) => {
    setSave((prev) => ({
      ...prev,
      thriftBin: (prev.thriftBin ?? thriftBinState).map((s) =>
        s.id === spotId ? { ...s, depth: Math.max(0, s.depth - 1) } : s
      ),
    }));
  };

  const handleRestoreThriftSpot = (spot: ThriftBinSpot) => {
    const cat = getCatalogItem(spot.catalogId);
    const isNew = !discoveredSet.has(cat.catalogId);
    const isVault = cat.collectionId === 'thriftVault';
    const created = createOwnedItem(cat.catalogId, 'Thrift Bin');
    setSave((prev) => {
      let nextBingo = advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'thriftDig', 1);
      if (isVault) {
        nextBingo = advanceBingoProgress(nextBingo, 'vaultFind', 1);
      }
      return {
        ...prev,
        inventory: [created, ...prev.inventory],
        discoveredIds: Array.from(new Set([...prev.discoveredIds, cat.catalogId])),
        thriftFindsCount: (prev.thriftFindsCount ?? 0) + 1,
        thriftVaultFindsCount: (prev.thriftVaultFindsCount ?? 0) + (isVault ? 1 : 0),
        thriftBin: (prev.thriftBin ?? thriftBinState).map((s) =>
          s.id === spot.id ? { ...s, excavated: true } : s
        ),
        bingoCard: nextBingo,
      };
    });
    return { item: cat, instanceId: created.instanceId, isNew, isVault };
  };

  const handleRestockThriftBin = (useFree: boolean) => {
    setSave((prev) => {
      const tokens = prev.arcadeTokens ?? 0;
      if (!useFree && tokens < 2) return prev;
      return {
        ...prev,
        arcadeTokens: useFree ? tokens : tokens - 2,
        thriftBinFreeRestockDate: useFree ? todayKey : prev.thriftBinFreeRestockDate,
        thriftBin: generateThriftBinPile(
          playerLuckInfo.totalLuckPct,
          new Set(prev.discoveredIds),
          Math.floor(Math.random() * 100)
        ),
      };
    });
    pushToast('Fresh Thrift Bin restocked');
  };

  // --- MINI SERIES FOIL PACK HANDLER (SAME REVEAL FLOW AS CLOTHING) ---
  const handleCrankCapsuleMachine = (
    useFree: boolean,
    targetSeriesId: CollectionId | 'any' = 'any'
  ) => {
    if (!useFree && (save.arcadeTokens ?? 0) < 3) return null;
    const roll = rollCapsuleSphere(
      playerLuckInfo.totalLuckPct,
      discoveredMiniSet,
      false,
      targetSeriesId
    );
    setSave((prev) => {
      const nextMinis = [...roll.minis, ...(prev.ownedMiniatures ?? [])];
      const nextDiscovered = Array.from(
        new Set([...(prev.discoveredMiniatureIds ?? []), ...roll.minis.map((m) => m.miniId)])
      );
      return {
        ...prev,
        arcadeTokens: useFree ? (prev.arcadeTokens ?? 0) : Math.max(0, (prev.arcadeTokens ?? 0) - 3),
        capsuleFreeCrankDate: useFree ? todayKey : prev.capsuleFreeCrankDate,
        capsulesPoppedCount: (prev.capsulesPoppedCount ?? 0) + 1,
        ownedMiniatures: nextMinis,
        discoveredMiniatureIds: nextDiscovered,
        bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'capsulePop', 1),
      };
    });
    const seriesTitle =
      targetSeriesId !== 'any'
        ? `${COLLECTION_SERIES[targetSeriesId].seriesTitle} Mini Pack`
        : `${COLLECTION_SERIES[roll.seriesId].seriesTitle} Mini Pack`;
    setMiniModalState({
      minis: roll.minis,
      packTitle: seriesTitle,
      packUpgradeTier: roll.packUpgradeTier,
      newlyDiscoveredMiniIds: roll.newlyDiscoveredMiniIds,
      skipShake: false,
      targetSeriesId,
    });
    return roll;
  };

  // --- MULTI-DUPLICATE SHARD METER TRADE HANDLERS (8 DUP -> 1 TOKEN, 5 DUP -> SWAP, 4 DUP -> TICKET) ---
  const dupMeters = useMemo(
    () => ({
      tokenShards: save.dupTokenShards ?? 0,
      swapShards: save.dupSwapShards ?? 0,
      ticketShards: save.dupTicketShards ?? 0,
    }),
    [save.dupTokenShards, save.dupSwapShards, save.dupTicketShards]
  );

  const handleTradeDuplicateItem = (
    instanceId: string,
    option: 'swap' | 'tokens' | 'tickets'
  ): {
    ok: boolean;
    label: string;
    swappedItem?: OwnedItem;
  } | null => {
    const target = save.inventory.find((i) => i.instanceId === instanceId);
    if (!target) return null;
    const copies = save.inventory.filter((i) => i.catalogId === target.catalogId);
    if (copies.length < 2) return null;

    const cat = getCatalogItem(target.catalogId);
    const shardGain = getDuplicateShardValue(cat.rarity);

    if (option === 'tokens') {
      const nextTotal = (save.dupTokenShards ?? 0) + shardGain;
      const tokensWon = Math.floor(nextTotal / DUP_TOKEN_TARGET);
      const remShards = nextTotal % DUP_TOKEN_TARGET;
      setSave((prev) => ({
        ...prev,
        inventory: prev.inventory.filter((i) => i.instanceId !== instanceId),
        arcadeTokens: (prev.arcadeTokens ?? 0) + tokensWon,
        dupTokenShards: remShards,
        duplicatesRecycledCount: (prev.duplicatesRecycledCount ?? 0) + 1,
        bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'recycleDup', 1),
      }));
      if (tokensWon > 0) {
        const msg = `+${tokensWon} Arcade Token${tokensWon === 1 ? '' : 's'}! (${remShards}/${DUP_TOKEN_TARGET})`;
        pushToast(`Duplicate meter filled → ${msg}`);
        return { ok: true, label: msg };
      }
      const msg = `+${shardGain} Token Shard${shardGain === 1 ? '' : 's'} (${remShards}/${DUP_TOKEN_TARGET})`;
      pushToast(msg);
      return { ok: true, label: msg };
    }

    if (option === 'tickets') {
      const nextTotal = (save.dupTicketShards ?? 0) + shardGain;
      const ticketsWon = Math.floor(nextTotal / DUP_TICKET_TARGET);
      const remShards = nextTotal % DUP_TICKET_TARGET;
      setSave((prev) => ({
        ...prev,
        inventory: prev.inventory.filter((i) => i.instanceId !== instanceId),
        raffleTickets: (prev.raffleTickets ?? 0) + ticketsWon,
        dupTicketShards: remShards,
        duplicatesRecycledCount: (prev.duplicatesRecycledCount ?? 0) + 1,
        bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'recycleDup', 1),
      }));
      if (ticketsWon > 0) {
        const msg = `+${ticketsWon} Raffle Ticket${ticketsWon === 1 ? '' : 's'}! (${remShards}/${DUP_TICKET_TARGET})`;
        pushToast(`Ticket meter filled → ${msg}`);
        return { ok: true, label: msg };
      }
      const msg = `+${shardGain} Ticket Shard${shardGain === 1 ? '' : 's'} (${remShards}/${DUP_TICKET_TARGET})`;
      pushToast(msg);
      return { ok: true, label: msg };
    }

    // option === 'swap': requires DUP_SWAP_TARGET (5) shards to swap into a guaranteed missing piece
    const nextSwapTotal = (save.dupSwapShards ?? 0) + shardGain;
    if (nextSwapTotal < DUP_SWAP_TARGET) {
      setSave((prev) => ({
        ...prev,
        inventory: prev.inventory.filter((i) => i.instanceId !== instanceId),
        dupSwapShards: nextSwapTotal,
        duplicatesRecycledCount: (prev.duplicatesRecycledCount ?? 0) + 1,
        bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'recycleDup', 1),
      }));
      const msg = `+${shardGain} Swap Shard${shardGain === 1 ? '' : 's'} (${nextSwapTotal}/${DUP_SWAP_TARGET} toward Swap)`;
      pushToast(msg);
      return { ok: true, label: msg };
    }

    const remSwapShards = nextSwapTotal - DUP_SWAP_TARGET;
    const allUnlocked = getAllCatalogItems().filter(
      (it) =>
        !it.vaultMonth &&
        !it.isSeriesGrandPrize &&
        !it.catalogId.startsWith('atelier_') &&
        isCollectionUnlocked(it.collectionId, studioLevelInfo.level, discoveredSet)
    );
    const missingSameSeries = allUnlocked.filter(
      (it) => it.collectionId === cat.collectionId && !discoveredSet.has(it.catalogId)
    );
    const missingAny = allUnlocked.filter((it) => !discoveredSet.has(it.catalogId));
    const pool = missingSameSeries.length > 0 ? missingSameSeries : missingAny;

    if (pool.length === 0) {
      setSave((prev) => ({
        ...prev,
        inventory: prev.inventory.filter((i) => i.instanceId !== instanceId),
        arcadeTokens: (prev.arcadeTokens ?? 0) + 1,
        raffleTickets: (prev.raffleTickets ?? 0) + 1,
        dupSwapShards: remSwapShards,
        duplicateSwapsCount: (prev.duplicateSwapsCount ?? 0) + 1,
        duplicatesRecycledCount: (prev.duplicatesRecycledCount ?? 0) + 1,
        bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'recycleDup', 1),
      }));
      pushToast('Unlocked catalog complete! +1 Token & +1 Ticket');
      return { ok: true, label: 'All Owned · +1 Token +1 Ticket' };
    }

    const sameRarityPool = pool.filter((it) => it.rarity === cat.rarity);
    const pickPool = sameRarityPool.length > 0 ? sameRarityPool : pool;
    const chosen = pickPool[Math.floor(Math.random() * pickPool.length)];
    const swapped = createOwnedItem(chosen.catalogId, 'Duplicate Trade');

    setSave((prev) => ({
      ...prev,
      inventory: [swapped, ...prev.inventory.filter((i) => i.instanceId !== instanceId)],
      discoveredIds: Array.from(new Set([...prev.discoveredIds, chosen.catalogId])),
      dupSwapShards: remSwapShards,
      duplicateSwapsCount: (prev.duplicateSwapsCount ?? 0) + 1,
      duplicatesRecycledCount: (prev.duplicatesRecycledCount ?? 0) + 1,
      bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'recycleDup', 1),
    }));
    pushToast(`Swap Meter Filled → NEW ${chosen.name}`);
    return { ok: true, label: `Swapped → ${chosen.name}`, swappedItem: swapped };
  };

  const handleTradeDuplicateMini = (
    instanceId: string,
    option: 'swap' | 'tokens' | 'tickets'
  ): {
    ok: boolean;
    label: string;
    swappedMini?: OwnedMiniature;
  } | null => {
    const currentList = save.ownedMiniatures ?? ownedMiniatures;
    const target = currentList.find((m) => m.instanceId === instanceId);
    if (!target) return null;
    const copies = currentList.filter((m) => m.miniId === target.miniId);
    if (copies.length < 2) return null;
    const cat = getMiniatureItem(target.miniId);
    if (!cat) return null;

    const shardGain = getDuplicateShardValue(cat.rarity);

    if (option === 'tokens') {
      const nextTotal = (save.dupTokenShards ?? 0) + shardGain;
      const tokensWon = Math.floor(nextTotal / DUP_TOKEN_TARGET);
      const remShards = nextTotal % DUP_TOKEN_TARGET;
      setSave((prev) => ({
        ...prev,
        ownedMiniatures: (prev.ownedMiniatures ?? []).filter((m) => m.instanceId !== instanceId),
        arcadeTokens: (prev.arcadeTokens ?? 0) + tokensWon,
        dupTokenShards: remShards,
        duplicatesRecycledCount: (prev.duplicatesRecycledCount ?? 0) + 1,
        bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'recycleDup', 1),
      }));
      if (tokensWon > 0) {
        const msg = `+${tokensWon} Arcade Token${tokensWon === 1 ? '' : 's'}! (${remShards}/${DUP_TOKEN_TARGET})`;
        pushToast(`Duplicate meter filled → ${msg}`);
        return { ok: true, label: msg };
      }
      const msg = `+${shardGain} Token Shard${shardGain === 1 ? '' : 's'} (${remShards}/${DUP_TOKEN_TARGET})`;
      pushToast(msg);
      return { ok: true, label: msg };
    }

    if (option === 'tickets') {
      const nextTotal = (save.dupTicketShards ?? 0) + shardGain;
      const ticketsWon = Math.floor(nextTotal / DUP_TICKET_TARGET);
      const remShards = nextTotal % DUP_TICKET_TARGET;
      setSave((prev) => ({
        ...prev,
        ownedMiniatures: (prev.ownedMiniatures ?? []).filter((m) => m.instanceId !== instanceId),
        raffleTickets: (prev.raffleTickets ?? 0) + ticketsWon,
        dupTicketShards: remShards,
        duplicatesRecycledCount: (prev.duplicatesRecycledCount ?? 0) + 1,
        bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'recycleDup', 1),
      }));
      if (ticketsWon > 0) {
        const msg = `+${ticketsWon} Raffle Ticket${ticketsWon === 1 ? '' : 's'}! (${remShards}/${DUP_TICKET_TARGET})`;
        pushToast(`Ticket meter filled → ${msg}`);
        return { ok: true, label: msg };
      }
      const msg = `+${shardGain} Ticket Shard${shardGain === 1 ? '' : 's'} (${remShards}/${DUP_TICKET_TARGET})`;
      pushToast(msg);
      return { ok: true, label: msg };
    }

    const nextSwapTotal = (save.dupSwapShards ?? 0) + shardGain;
    if (nextSwapTotal < DUP_SWAP_TARGET) {
      setSave((prev) => ({
        ...prev,
        ownedMiniatures: (prev.ownedMiniatures ?? []).filter((m) => m.instanceId !== instanceId),
        dupSwapShards: nextSwapTotal,
        duplicatesRecycledCount: (prev.duplicatesRecycledCount ?? 0) + 1,
        bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'recycleDup', 1),
      }));
      const msg = `+${shardGain} Swap Shard${shardGain === 1 ? '' : 's'} (${nextSwapTotal}/${DUP_SWAP_TARGET} toward Swap)`;
      pushToast(msg);
      return { ok: true, label: msg };
    }

    const remSwapShards = nextSwapTotal - DUP_SWAP_TARGET;
    const unlockedMinis = MINIATURE_CATALOG.filter(
      (m) =>
        !isMiniSeriesGrandPrize(m.id) &&
        isMiniSeriesUnlocked(m.seriesId, studioLevelInfo.level, discoveredMiniSet)
    );
    const missingSameSeries = unlockedMinis.filter(
      (m) => m.seriesId === cat.seriesId && !discoveredMiniSet.has(m.id)
    );
    const missingAny = unlockedMinis.filter((m) => !discoveredMiniSet.has(m.id));
    const pool = missingSameSeries.length > 0 ? missingSameSeries : missingAny;

    if (pool.length === 0) {
      setSave((prev) => ({
        ...prev,
        ownedMiniatures: (prev.ownedMiniatures ?? []).filter((m) => m.instanceId !== instanceId),
        arcadeTokens: (prev.arcadeTokens ?? 0) + 1,
        raffleTickets: (prev.raffleTickets ?? 0) + 1,
        dupSwapShards: remSwapShards,
        duplicateSwapsCount: (prev.duplicateSwapsCount ?? 0) + 1,
        duplicatesRecycledCount: (prev.duplicatesRecycledCount ?? 0) + 1,
        bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'recycleDup', 1),
      }));
      pushToast('All unlocked minis owned! +1 Token & +1 Ticket');
      return { ok: true, label: 'All Owned · +1 Token +1 Ticket' };
    }

    const pick = pool[Math.floor(Math.random() * pool.length)];
    const swappedMini = createOwnedMiniature(pick.id, target.finish, 'capsule');
    setSave((prev) => ({
      ...prev,
      ownedMiniatures: [
        swappedMini,
        ...(prev.ownedMiniatures ?? []).filter((m) => m.instanceId !== instanceId),
      ],
      discoveredMiniatureIds: Array.from(
        new Set([...(prev.discoveredMiniatureIds ?? []), pick.id])
      ),
      dupSwapShards: remSwapShards,
      duplicateSwapsCount: (prev.duplicateSwapsCount ?? 0) + 1,
      duplicatesRecycledCount: (prev.duplicatesRecycledCount ?? 0) + 1,
      bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'recycleDup', 1),
    }));
    pushToast(`Swap Meter Filled → NEW ${pick.name}`);
    return { ok: true, label: `Swapped → ${pick.name}`, swappedMini };
  };

  // --- ARCADE CLAW MACHINE HANDLERS ---
  const handleSpendClawToken = (): boolean => {
    if ((save.arcadeTokens ?? 0) < 3) return false;
    setSave((prev) => ({
      ...prev,
      arcadeTokens: Math.max(0, (prev.arcadeTokens ?? 0) - 3),
      clawPlaysCount: (prev.clawPlaysCount ?? 0) + 1,
      bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'clawPlay', 1),
    }));
    return true;
  };

  const handleRollClawPrize = (kind: 'vault' | 'mini' | 'plush') => {
    if (kind === 'mini') {
      const unlockedPool = MINIATURE_CATALOG.filter((m) =>
        isMiniSeriesUnlocked(m.seriesId, studioLevelInfo.level, discoveredMiniSet)
      );
      const pool = unlockedPool.length > 0 ? unlockedPool : MINIATURE_CATALOG;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const finish = Math.random() < 0.25 ? 'gold' : Math.random() < 0.5 ? 'flocked' : 'standard';
      return { mini: createOwnedMiniature(pick.id, finish, 'claw') };
    }
    const vaultIds = getThriftVaultRegularIds();
    const targetIds =
      kind === 'vault'
        ? vaultIds
        : vaultIds.filter((id) => getCatalogItem(id).category === 'plushie');
    const pool = targetIds.length > 0 ? targetIds : vaultIds;
    const chosenId = pool[Math.floor(Math.random() * pool.length)];
    return { catalogId: chosenId };
  };

  const handleFinishClawGrab = (outcome: {
    won: boolean;
    prizeKind?: 'vault' | 'mini' | 'plush';
    catalogId?: string;
    mini?: OwnedMiniature;
  }) => {
    const isNewMini = outcome.mini ? !discoveredMiniSet.has(outcome.mini.miniId) : false;
    setSave((prev) => {
      if (!outcome.won) {
        return {
          ...prev,
          raffleTickets: (prev.raffleTickets ?? 0) + 1,
          clawPityCount: Math.min(4, (prev.clawPityCount ?? 0) + 1),
        };
      }
      let nextInv = prev.inventory;
      let nextDisc = prev.discoveredIds;
      let nextMinis = prev.ownedMiniatures ?? [];
      let nextMiniDisc = prev.discoveredMiniatureIds ?? [];
      let nextVaultCount = prev.thriftVaultFindsCount ?? 0;
      let nextBingo = prev.bingoCard ?? bingoCardState;

      if (outcome.catalogId) {
        const cat = getCatalogItem(outcome.catalogId);
        nextInv = [createOwnedItem(cat.catalogId, 'Arcade Claw'), ...nextInv];
        nextDisc = Array.from(new Set([...nextDisc, cat.catalogId]));
        if (cat.collectionId === 'thriftVault') {
          nextVaultCount += 1;
          nextBingo = advanceBingoProgress(nextBingo, 'vaultFind', 1);
        }
      }
      if (outcome.mini) {
        nextMinis = [outcome.mini, ...nextMinis];
        nextMiniDisc = Array.from(new Set([...nextMiniDisc, outcome.mini.miniId]));
      }
      return {
        ...prev,
        inventory: nextInv,
        discoveredIds: nextDisc,
        ownedMiniatures: nextMinis,
        discoveredMiniatureIds: nextMiniDisc,
        thriftVaultFindsCount: nextVaultCount,
        clawWinsCount: (prev.clawWinsCount ?? 0) + 1,
        clawPityCount: 0,
        bingoCard: nextBingo,
      };
    });
    if (outcome.won && outcome.mini) {
      setMiniModalState({
        minis: [outcome.mini],
        packTitle: "Pip's Claw Machine Prize",
        packUpgradeTier: outcome.mini.finish === 'gold' ? 'mythic' : 'standard',
        newlyDiscoveredMiniIds: isNewMini ? [outcome.mini.miniId] : [],
        skipShake: false,
      });
    }
  };

  // --- COLLECTOR BINGO & RAFFLE HANDLERS ---
  const handleStampBingoTile = (tileId: string) => {
    setSave((prev) => {
      const card = prev.bingoCard ?? bingoCardState;
      return {
        ...prev,
        bingoCard: {
          ...card,
          tiles: card.tiles.map((t) =>
            t.id === tileId && t.progress >= t.target ? { ...t, stamped: true } : t
          ),
        },
      };
    });
  };

  const handleUseWildStampOnTile = (tileId: string) => {
    setSave((prev) => {
      if ((prev.bingoWildStamps ?? 0) < 1) return prev;
      const card = prev.bingoCard ?? bingoCardState;
      return {
        ...prev,
        bingoWildStamps: Math.max(0, (prev.bingoWildStamps ?? 0) - 1),
        bingoCard: {
          ...card,
          tiles: card.tiles.map((t) =>
            t.id === tileId ? { ...t, progress: t.target, stamped: true, wildStamped: true } : t
          ),
        },
      };
    });
  };

  const handleClaimBingoLine = (lineId: string) => {
    const line = BINGO_LINES.find((l) => l.id === lineId);
    if (!line) return;
    setSave((prev) => {
      const card = prev.bingoCard ?? bingoCardState;
      if (card.claimedLineIds.includes(lineId)) return prev;
      return {
        ...prev,
        arcadeTokens: (prev.arcadeTokens ?? 0) + line.rewardTokens,
        raffleTickets: (prev.raffleTickets ?? 0) + line.rewardTickets,
        bingoCard: {
          ...card,
          claimedLineIds: [...card.claimedLineIds, lineId],
        },
      };
    });
    pushToast(`Bingo ${line.label} · +${line.rewardTokens} Tokens · +${line.rewardTickets} Tickets`);
  };

  const handleClaimBingoBlackout = () => {
    const vaultIds = getThriftVaultRegularIds();
    const missing = vaultIds.filter((id) => !discoveredSet.has(id));
    const pool = missing.length > 0 ? missing : vaultIds;
    const rewardId = pool[Math.floor(Math.random() * pool.length)];
    const cat = getCatalogItem(rewardId);
    setSave((prev) => {
      const card = prev.bingoCard ?? bingoCardState;
      const nextBlackouts = card.blackoutsCompleted + 1;
      return {
        ...prev,
        inventory: [createOwnedItem(cat.catalogId, 'Bingo Blackout'), ...prev.inventory],
        discoveredIds: Array.from(new Set([...prev.discoveredIds, cat.catalogId])),
        thriftVaultFindsCount: (prev.thriftVaultFindsCount ?? 0) + 1,
        arcadeTokens: (prev.arcadeTokens ?? 0) + 5,
        bingoCard: createBingoCard(card.seed + 1, nextBlackouts),
      };
    });
    pushToast(`Bingo Blackout! Won ${cat.name}`);
    return { catalogId: rewardId };
  };

  const handleSpinRaffle = (count: 1 | 5) => {
    if ((save.raffleTickets ?? 0) < count) return [];
    const results = Array.from({ length: count }, () =>
      rollRafflePrize(playerLuckInfo.totalLuckPct, discoveredSet)
    );
    setSave((prev) => {
      let nextTokens = prev.arcadeTokens ?? 0;
      let nextWild = prev.bingoWildStamps ?? 0;
      let nextInv = [...prev.inventory];
      let nextDisc = new Set(prev.discoveredIds);
      let nextMinis = [...(prev.ownedMiniatures ?? [])];
      let nextMiniDisc = new Set(prev.discoveredMiniatureIds ?? []);
      let nextVaultCount = prev.thriftVaultFindsCount ?? 0;
      let nextBingo = advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'raffleSpin', count);

      for (const r of results) {
        if (r.kind === 'tokens') nextTokens += r.amount;
        if (r.kind === 'wildStamp') nextWild += r.amount;
        if (r.kind === 'vaultItem' && r.catalogId) {
          const cat = getCatalogItem(r.catalogId);
          nextInv = [createOwnedItem(cat.catalogId, 'Lucky Raffle'), ...nextInv];
          nextDisc.add(cat.catalogId);
          nextVaultCount += 1;
          nextBingo = advanceBingoProgress(nextBingo, 'vaultFind', 1);
        }
        if (r.kind === 'goldSphere') {
          const sphere = rollCapsuleSphere(playerLuckInfo.totalLuckPct, nextMiniDisc, true);
          nextMinis = [...sphere.minis, ...nextMinis];
          sphere.minis.forEach((m) => nextMiniDisc.add(m.miniId));
        }
      }

      return {
        ...prev,
        raffleTickets: Math.max(0, (prev.raffleTickets ?? 0) - count),
        raffleSpinsCount: (prev.raffleSpinsCount ?? 0) + count,
        arcadeTokens: nextTokens,
        bingoWildStamps: nextWild,
        inventory: nextInv,
        discoveredIds: Array.from(nextDisc),
        ownedMiniatures: nextMinis,
        discoveredMiniatureIds: Array.from(nextMiniDisc),
        thriftVaultFindsCount: nextVaultCount,
        bingoCard: nextBingo,
      };
    });
    return results;
  };

  // --- UNIFIED DUPLICATE ALCHEMY HANDLERS ---
  const consumeSparesFromState = (prev: SaveState, maxToConsume: number) => {
    const summary = getUnifiedDuplicateSummary(
      prev.inventory,
      prev.equipped,
      prev.ownedMiniatures ?? [],
      placedMiniInstanceIds
    );
    const fashionRemove = new Set<string>();
    const miniRemove = new Set<string>();
    let taken = 0;
    for (const f of summary.spareFashionInstances) {
      if (taken >= maxToConsume) break;
      fashionRemove.add(f.instanceId);
      taken += 1;
    }
    for (const m of summary.spareMiniInstances) {
      if (taken >= maxToConsume) break;
      miniRemove.add(m.instanceId);
      taken += 1;
    }
    return {
      taken,
      nextInventory: prev.inventory.filter((it) => !fashionRemove.has(it.instanceId)),
      nextMiniatures: (prev.ownedMiniatures ?? []).filter((m) => !miniRemove.has(m.instanceId)),
      totalShardValue: summary.totalShardValue,
    };
  };

  const handleRecycleAllToTokens = () => {
    if (duplicateSummary.totalSpareCount < 1) return;
    const prevShards = save.dupTokenShards ?? 0;
    const combined = prevShards + duplicateSummary.totalShardValue;
    const tokensWon = Math.floor(combined / DUP_TOKEN_TARGET);
    const remShards = combined % DUP_TOKEN_TARGET;
    setSave((prev) => {
      const res = consumeSparesFromState(prev, 999);
      if (res.taken < 1) return prev;
      const total = (prev.dupTokenShards ?? 0) + res.totalShardValue;
      const gained = Math.floor(total / DUP_TOKEN_TARGET);
      const rem = total % DUP_TOKEN_TARGET;
      return {
        ...prev,
        inventory: res.nextInventory,
        ownedMiniatures: res.nextMiniatures,
        arcadeTokens: (prev.arcadeTokens ?? 0) + gained,
        dupTokenShards: rem,
        duplicatesRecycledCount: (prev.duplicatesRecycledCount ?? 0) + res.taken,
        bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'recycleDup', res.taken),
      };
    });
    if (tokensWon > 0) {
      pushToast(`Recycled ${duplicateSummary.totalSpareCount} spares → +${tokensWon} Token${tokensWon === 1 ? '' : 's'} (${remShards}/${DUP_TOKEN_TARGET})`);
    } else {
      pushToast(`Added +${duplicateSummary.totalShardValue} Token Shards (${remShards}/${DUP_TOKEN_TARGET})`);
    }
  };

  const handleCraftWildStamp = () => {
    if (duplicateSummary.totalSpareCount < 5) return;
    setSave((prev) => {
      const res = consumeSparesFromState(prev, 5);
      if (res.taken < 5) return prev;
      return {
        ...prev,
        inventory: res.nextInventory,
        ownedMiniatures: res.nextMiniatures,
        bingoWildStamps: (prev.bingoWildStamps ?? 0) + 1,
        duplicatesRecycledCount: (prev.duplicatesRecycledCount ?? 0) + 5,
        bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'recycleDup', 5),
      };
    });
    pushToast('Recycled 5 spares → +1 Bingo Wild Stamp');
  };

  const handleRecycleToRaffleTickets = () => {
    if (duplicateSummary.totalSpareCount < 4) return;
    setSave((prev) => {
      const res = consumeSparesFromState(prev, 4);
      if (res.taken < 4) return prev;
      return {
        ...prev,
        inventory: res.nextInventory,
        ownedMiniatures: res.nextMiniatures,
        raffleTickets: (prev.raffleTickets ?? 0) + 1,
        duplicatesRecycledCount: (prev.duplicatesRecycledCount ?? 0) + 4,
        bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'recycleDup', 4),
      };
    });
    pushToast('Recycled 4 spares → +1 Raffle Ticket');
  };

  // --- EXPANDING DOLLHOUSE HANDLERS ---
  const handleSelectDollhouseRoom = (roomId: DollhouseRoomId) => {
    setSave((prev) => ({
      ...prev,
      dollhouse: { ...(prev.dollhouse ?? dollhouseState), activeRoomId: roomId },
    }));
  };

  const handleUnlockDollhouseRoom = (roomId: DollhouseRoomId) => {
    setSave((prev) => {
      const dh = prev.dollhouse ?? dollhouseState;
      if (dh.unlockedRoomIds.includes(roomId)) return prev;
      return {
        ...prev,
        dollhouse: {
          ...dh,
          unlockedRoomIds: [...dh.unlockedRoomIds, roomId],
          activeRoomId: roomId,
        },
      };
    });
    const rName = DOLLHOUSE_ROOMS.find((r) => r.id === roomId)?.name ?? 'New Room';
    pushToast(`Unlocked ${rName}!`);
  };

  const handlePlaceMiniature = (
    roomId: DollhouseRoomId,
    mini: OwnedMiniature,
    xPct = 50,
    yPct = 72
  ) => {
    setSave((prev) => {
      const dh = prev.dollhouse ?? dollhouseState;
      const room = dh.rooms[roomId];
      if (!room) return prev;
      const maxZ = room.placed.reduce((m, p) => Math.max(m, p.zIndex), 1);
      const nextPlaced: PlacedMiniature = {
        instanceId: mini.instanceId,
        miniId: mini.miniId,
        finish: mini.finish,
        xPct,
        yPct,
        scale: 'md',
        zIndex: maxZ + 1,
      };
      return {
        ...prev,
        dollhouse: {
          ...dh,
          rooms: {
            ...dh.rooms,
            [roomId]: { ...room, placed: [...room.placed, nextPlaced] },
          },
        },
        bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'dollhousePlace', 1),
      };
    });
  };

  const handleMoveMiniature = (
    roomId: DollhouseRoomId,
    instanceId: string,
    xPct: number,
    yPct: number
  ) => {
    setSave((prev) => {
      const dh = prev.dollhouse ?? dollhouseState;
      const room = dh.rooms[roomId];
      if (!room) return prev;
      return {
        ...prev,
        dollhouse: {
          ...dh,
          rooms: {
            ...dh.rooms,
            [roomId]: {
              ...room,
              placed: room.placed.map((p) =>
                p.instanceId === instanceId ? { ...p, xPct, yPct } : p
              ),
            },
          },
        },
      };
    });
  };

  const handleUpdatePlacedMiniature = (
    roomId: DollhouseRoomId,
    instanceId: string,
    patch: Partial<PlacedMiniature>
  ) => {
    setSave((prev) => {
      const dh = prev.dollhouse ?? dollhouseState;
      const room = dh.rooms[roomId];
      if (!room) return prev;
      return {
        ...prev,
        dollhouse: {
          ...dh,
          rooms: {
            ...dh.rooms,
            [roomId]: {
              ...room,
              placed: room.placed.map((p) =>
                p.instanceId === instanceId ? { ...p, ...patch } : p
              ),
            },
          },
        },
      };
    });
  };

  const handleRemovePlacedMiniature = (roomId: DollhouseRoomId, instanceId: string) => {
    setSave((prev) => {
      const dh = prev.dollhouse ?? dollhouseState;
      const room = dh.rooms[roomId];
      if (!room) return prev;
      return {
        ...prev,
        dollhouse: {
          ...dh,
          rooms: {
            ...dh.rooms,
            [roomId]: {
              ...room,
              placed: room.placed.filter((p) => p.instanceId !== instanceId),
            },
          },
        },
      };
    });
  };

  const handleUpdateRoomStyle = (
    roomId: DollhouseRoomId,
    patch: { wallpaperId?: string; floorId?: string; lighting?: DollhouseLighting }
  ) => {
    setSave((prev) => {
      const dh = prev.dollhouse ?? dollhouseState;
      const room = dh.rooms[roomId];
      if (!room) return prev;
      return {
        ...prev,
        dollhouse: {
          ...dh,
          rooms: {
            ...dh.rooms,
            [roomId]: { ...room, ...patch },
          },
        },
      };
    });
  };

  // --- STORY CHAPTER CLAIM HANDLER ---
  const handleClaimStoryChapter = (chapterId: StoryChapterId) => {
    const def = STORY_CHAPTERS.find((c) => c.id === chapterId);
    if (!def) return;
    setSave((prev) => {
      const claimed = prev.claimedStoryChapterIds ?? [];
      if (claimed.includes(chapterId)) return prev;
      const dh = prev.dollhouse ?? dollhouseState;
      const nextRooms =
        def.unlocksRoomId && !dh.unlockedRoomIds.includes(def.unlocksRoomId)
          ? [...dh.unlockedRoomIds, def.unlocksRoomId]
          : dh.unlockedRoomIds;
      let nextInv = [...prev.inventory];
      let nextDisc = new Set(prev.discoveredIds);
      let nextMinis = [...(prev.ownedMiniatures ?? [])];
      let nextMiniDisc = new Set(prev.discoveredMiniatureIds ?? []);

      if (def.rewardVaultItem) {
        const vaultIds = getThriftVaultRegularIds();
        const missing = vaultIds.filter((id) => !nextDisc.has(id));
        const pool = missing.length > 0 ? missing : vaultIds;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        nextInv = [createOwnedItem(pick, 'Story Chapter'), ...nextInv];
        nextDisc.add(pick);
      }
      if (def.rewardGoldSphere) {
        const sphere = rollCapsuleSphere(playerLuckInfo.totalLuckPct, nextMiniDisc, true);
        nextMinis = [...sphere.minis, ...nextMinis];
        sphere.minis.forEach((m) => nextMiniDisc.add(m.miniId));
      }

      return {
        ...prev,
        claimedStoryChapterIds: [...claimed, chapterId],
        arcadeTokens: (prev.arcadeTokens ?? 0) + def.rewardTokens,
        raffleTickets: (prev.raffleTickets ?? 0) + def.rewardTickets,
        bingoWildStamps: (prev.bingoWildStamps ?? 0) + def.rewardWildStamps,
        inventory: nextInv,
        discoveredIds: Array.from(nextDisc),
        ownedMiniatures: nextMinis,
        discoveredMiniatureIds: Array.from(nextMiniDisc),
        dollhouse: { ...dh, unlockedRoomIds: nextRooms },
      };
    });
    pushToast(`Chapter ${def.chapterNum} Restored!`);
  };

  // --- SAVED LOOKS & MYTHIC SERIES GRAND PRIZE HANDLERS ---
  const handleSaveCurrentLook = (name: string, styleTag = 'Boutique') => {
    const newLook: OutfitPreset = {
      id: `look_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      styleTag,
      isFavorite: false,
      savedAt: Date.now(),
      equipped: { ...save.equipped },
      avatarLook: { ...save.avatarLook },
      equippedWigId: save.equippedWigId,
      roomTheme: save.roomTheme,
      layerOrder: [...effectiveLayerOrder],
    };
    setSave((prev) => ({
      ...prev,
      savedLooks: [newLook, ...(prev.savedLooks ?? [])],
      bingoCard: advanceBingoProgress(prev.bingoCard ?? bingoCardState, 'saveLook', 1),
    }));
    pushToast(`Saved “${name}” to Style Collection`);
  };

  const handleApplySavedLook = (look: OutfitPreset) => {
    setSave((prev) => ({
      ...prev,
      equipped: { ...look.equipped },
      avatarLook: { ...prev.avatarLook, ...look.avatarLook },
      equippedWigId: prev.ownedWigIds.includes(look.equippedWigId)
        ? look.equippedWigId
        : prev.equippedWigId,
      roomTheme: look.roomTheme ?? prev.roomTheme,
      layerOrder: look.layerOrder ?? prev.layerOrder,
    }));
    setActiveTab('dress');
    pushToast(`Wearing “${look.name}”`);
  };

  const handleDeleteSavedLook = (lookId: string) => {
    setSave((prev) => ({
      ...prev,
      savedLooks: (prev.savedLooks ?? []).filter((l) => l.id !== lookId),
      outfitPresets: (prev.outfitPresets ?? []).map((p) => (p?.id === lookId ? null : p)),
    }));
  };

  const handleToggleFavoriteLook = (lookId: string) => {
    setSave((prev) => ({
      ...prev,
      savedLooks: (prev.savedLooks ?? []).map((l) =>
        l.id === lookId ? { ...l, isFavorite: !l.isFavorite } : l
      ),
    }));
  };

  const handleOpenHobbyBlindBox = useCallback(
    (seriesId: string, useChaseRadar = false) => {
      if (!isHobbySeriesUnlocked(seriesId, save.unlockedHobbySeriesIds ?? [])) {
        pushToast('Complete the Hobby Milestone Mission first to unlock this Blind Box!');
        return;
      }
      const tokenCost = useChaseRadar ? 3 : 2;
      if ((save.arcadeTokens ?? 0) < tokenCost) {
        pushToast(`Need ${tokenCost} Arcade Tokens to open this Blind Box.`);
        return;
      }

      const pool = buildSeriesBlindBoxPool(SERIES_CATALOG, {
        seriesIds: [seriesId],
        includeGrandPrizes: false,
      });
      if (pool.length === 0) return;

      const drops = [0, 1, 2]
        .map((idx) =>
          rollSeriesBlindBoxItem(pool, {
            tier: {
              rates:
                idx === 2
                  ? { common: 0.1, uncommon: 0.35, rare: 0.38, epic: 0.13, mythic: 0.04 }
                  : { common: 0.45, uncommon: 0.32, rare: 0.16, epic: 0.05, mythic: 0.02 },
            },
            isChaseRadar: useChaseRadar && idx === 2,
          })
        )
        .filter((it): it is NonNullable<typeof it> => Boolean(it));

      if (drops.length === 0) return;

      const seriesDef = SERIES_CATALOG.bySeriesId.get(seriesId);
      const cleanName = (seriesDef?.seriesName ?? 'Hobby Mini-Series').replace(
        /^Hobby \d+:\s*/i,
        ''
      );
      const boxTitle = useChaseRadar
        ? `${cleanName} · Chase Radar Box`
        : `${cleanName} · Hobby Blind Box`;

      const created = drops.map((cat, idx) => {
        const owned = createOwnedItem(cat.catalogId, boxTitle);
        if (idx === drops.length - 1 && (!owned.cardVariant || owned.cardVariant === 'standard')) {
          owned.cardVariant = useChaseRadar || cat.rarity === 'mythic' ? 'holo' : 'reverseFoil';
        }
        return owned;
      });

      const rarityRank: Record<Rarity, number> = {
        common: 0,
        uncommon: 1,
        rare: 2,
        epic: 3,
        mythic: 4,
      };
      const sorted = [...created].sort((a, b) => {
        const catA = getCatalogItem(a.catalogId);
        const catB = getCatalogItem(b.catalogId);
        if (rarityRank[catB.rarity] !== rarityRank[catA.rarity]) {
          return rarityRank[catB.rarity] - rarityRank[catA.rarity];
        }
        return catB.stats.stylePower - catA.stats.stylePower;
      });

      const highlight = sorted[0];
      const extras = sorted.slice(1);
      const topRarity = getCatalogItem(highlight.catalogId).rarity;
      const newlyDiscoveredIds = Array.from(
        new Set(created.filter((c) => !discoveredSet.has(c.catalogId)).map((c) => c.catalogId))
      );

      soundEngine.playReveal(topRarity === 'mythic' ? 'mythic' : topRarity === 'epic' ? 'epic' : 'rare');

      setSave((prev) => {
        const nextDiscovered = new Set(prev.discoveredIds);
        created.forEach((c) => nextDiscovered.add(c.catalogId));
        return {
          ...prev,
          arcadeTokens: Math.max(0, (prev.arcadeTokens ?? 0) - tokenCost),
          inventory: [...created, ...prev.inventory],
          discoveredIds: Array.from(nextDiscovered),
          stats: {
            ...prev.stats,
            boxesOpened: prev.stats.boxesOpened + created.length,
          },
        };
      });

      setModalState({
        instanceId: highlight.instanceId,
        extraCaseItems: extras.length > 0 ? extras : undefined,
        packTitle: boxTitle,
        newlyDiscoveredIds,
        isChaseRadar: useChaseRadar,
        packUpgradeTier: useChaseRadar
          ? 'mythic'
          : topRarity === 'mythic' || topRarity === 'epic'
            ? 'epic'
            : 'standard',
        isNew: !discoveredSet.has(highlight.catalogId),
        skipShake: false,
      });
    },
    [save.unlockedHobbySeriesIds, save.arcadeTokens, discoveredSet, pushToast]
  );

  const handleClaimSeriesGrandPrize = (colId: string) => {
    if (SERIES_CATALOG.bySeriesId.has(colId)) {
      const res = claimSeriesGrandPrize(
        SERIES_CATALOG,
        colId,
        save.discoveredIds,
        save.claimedSeriesGrandPrizeIds ?? []
      );
      if (!res.claimed || !res.grandPrizeItem) return;
      const owned = createOwnedItem(res.grandPrizeItem.catalogId, 'Series Grand Prize');
      setSave((prev) => ({
        ...prev,
        inventory: [owned, ...prev.inventory],
        discoveredIds: Array.from(new Set([...prev.discoveredIds, res.grandPrizeItem!.catalogId])),
        claimedSeriesGrandPrizeIds: res.nextClaimedIds,
      }));
      setPreviewSeriesModal(null);
      setModalState({
        instanceId: owned.instanceId,
        isNew: true,
        skipShake: false,
        packUpgradeTier: 'mythic',
        packTitle: `${res.progress?.seriesName.replace(/^Hobby \d+:\s*/i, '') ?? 'Series'} Grand Prize`,
      });
      return;
    }

    const prize = getSeriesGrandPrizeItem(colId);
    if (!prize) return;
    if ((save.claimedSeriesGrandPrizeIds ?? []).includes(colId)) return;
    const owned = createOwnedItem(prize.catalogId, 'Series Grand Prize');
    setSave((prev) => ({
      ...prev,
      inventory: [owned, ...prev.inventory],
      discoveredIds: Array.from(new Set([...prev.discoveredIds, prize.catalogId])),
      claimedSeriesGrandPrizeIds: [...(prev.claimedSeriesGrandPrizeIds ?? []), colId],
    }));
    setPreviewSeriesModal(null);
    setModalState({
      instanceId: owned.instanceId,
      isNew: true,
      skipShake: false,
      packUpgradeTier: 'mythic',
      packTitle: 'Mythic Series Grand Prize',
    });
  };

  const handleClaimMiniSeriesGrandPrize = (seriesId: CollectionId) => {
    const prize = getMiniSeriesGrandPrizeItem(seriesId);
    if (!prize) return;
    if ((save.claimedMiniSeriesGrandPrizeIds ?? []).includes(seriesId)) return;
    const owned = createOwnedMiniature(prize.id, 'gold', 'capsule');
    setSave((prev) => ({
      ...prev,
      ownedMiniatures: [owned, ...(prev.ownedMiniatures ?? [])],
      discoveredMiniatureIds: Array.from(
        new Set([...(prev.discoveredMiniatureIds ?? []), prize.id])
      ),
      claimedMiniSeriesGrandPrizeIds: [
        ...(prev.claimedMiniSeriesGrandPrizeIds ?? []),
        seriesId,
      ],
    }));
    setPreviewSeriesModal(null);
    setMiniModalState({
      minis: [owned],
      packTitle: `${COLLECTION_SERIES[seriesId].seriesTitle} Grand Prize`,
      packUpgradeTier: 'mythic',
      newlyDiscoveredMiniIds: [prize.id],
      skipShake: false,
      targetSeriesId: seriesId,
    });
  };

  const handleQuickWearCatalogId = (catalogId: string) => {
    const match = save.inventory.find((i) => i.catalogId === catalogId);
    if (match) {
      handleQuickWearItem(match.instanceId);
      pushToast('Equipped');
    }
  };

  const activeModalItem = modalState
    ? save.inventory.find((i) => i.instanceId === modalState.instanceId) ?? null
    : null;

  const isSalonActive = activeTab === 'dress' && wardrobeSubTab === 'wigs';

  const huntUnlocked = isStudioFeatureUnlocked('huntTab', studioLevelInfo.level);
  const curateUnlocked = isStudioFeatureUnlocked('curateTab', studioLevelInfo.level);
  const dollhouseUnlocked = isStudioFeatureUnlocked('dollhouse', studioLevelInfo.level);
  const storyMapUnlocked = isStudioFeatureUnlocked('storyMap', studioLevelInfo.level);
  const designUnlocked = isStudioFeatureUnlocked('designTab', studioLevelInfo.level);

  const allNavItems: {
    id: ActiveTab;
    label: string;
    icon: GameIconName;
    infoBody: string;
    badge?: number;
    locked?: boolean;
    unlockLevel?: number;
  }[] = [
    {
      id: 'dress',
      label: 'Dress',
      icon: TAB_GAME_ICON.dress,
      infoBody: 'Style your avatar, change wigs, makeup, poses, and save favorite looks.',
    },
    {
      id: 'catalog',
      label: 'Catalog',
      icon: TAB_GAME_ICON.catalog,
      infoBody: 'Preview all Series Collections, Grand Prizes, Thrift Vault, Miniatures & Saved Looks.',
    },
    {
      id: 'missions',
      label: 'Missions',
      icon: TAB_GAME_ICON.missions,
      infoBody: 'Complete Styling Briefs, Milestones, Studio Levels & Lucky Wheel.',
      badge: readyMissionsCount,
    },
    {
      id: 'hunt',
      label: 'Hunt',
      icon: TAB_GAME_ICON.hunt,
      infoBody: 'Dig Clara’s Thrift Bins, rip Mini Series Packs, play Claw Machine & Collector Bingo.',
      badge: huntUnlocked ? huntReadyBadgeCount : 0,
      locked: !huntUnlocked,
      unlockLevel: STUDIO_FEATURE_UNLOCKS.huntTab,
    },
    {
      id: 'curate',
      label: 'Curio',
      icon: TAB_GAME_ICON.curate,
      infoBody: 'Arrange themed Curio Cabinet displays with your Muse snapshot.',
      locked: !curateUnlocked,
      unlockLevel: STUDIO_FEATURE_UNLOCKS.curateTab,
    },
    {
      id: 'story',
      label: 'Story',
      icon: TAB_GAME_ICON.story,
      infoBody: 'Restore Grandma Clara’s 6-Chapter Memory Postcards & use Duplicate Alchemy.',
      badge: storyMapUnlocked ? readyStoryChaptersCount : 0,
      locked: !storyMapUnlocked,
      unlockLevel: STUDIO_FEATURE_UNLOCKS.storyMap,
    },
    {
      id: 'dollhouse',
      label: 'Dollhouse',
      icon: TAB_GAME_ICON.dollhouse,
      infoBody: 'Decorate your expanding 6-room Miniature Dollhouse with collected minis.',
      locked: !dollhouseUnlocked,
      unlockLevel: STUDIO_FEATURE_UNLOCKS.dollhouse,
    },
    {
      id: 'design',
      label: 'Design',
      icon: TAB_GAME_ICON.design,
      infoBody: 'Custom-dye garments, stamp fabrics, and craft bespoke pieces in the Atelier.',
      locked: !designUnlocked,
      unlockLevel: STUDIO_FEATURE_UNLOCKS.designTab,
    },
  ];

  // Show all unlocked top-level tabs + at most 1 next upcoming locked tab preview (so progression rolls out smoothly!)
  const navItems = useMemo(() => {
    const unlocked = allNavItems.filter((n) => !n.locked);
    const nextLocked = allNavItems
      .filter((n) => n.locked)
      .sort((a, b) => (a.unlockLevel ?? 99) - (b.unlockLevel ?? 99))[0];
    return nextLocked ? [...unlocked, nextLocked] : unlocked;
  }, [
    readyMissionsCount,
    huntUnlocked,
    huntReadyBadgeCount,
    curateUnlocked,
    storyMapUnlocked,
    readyStoryChaptersCount,
    dollhouseUnlocked,
    designUnlocked,
  ]);

  // Swipe Left / Swipe Right section navigation (respects horizontal scrollers, avatar turntable, modals & inputs)
  const isTargetInsideHorizontalScroller = (target: EventTarget | null): boolean => {
    let el = target as HTMLElement | null;
    while (el && el !== document.body) {
      if (
        el.getAttribute('data-no-swipe') === 'true' ||
        el.tagName === 'INPUT' ||
        el.tagName === 'TEXTAREA' ||
        el.tagName === 'SELECT'
      ) {
        return true;
      }
      const style = window.getComputedStyle(el);
      if (
        (style.overflowX === 'auto' || style.overflowX === 'scroll') &&
        el.scrollWidth > el.clientWidth + 6
      ) {
        return true;
      }
      el = el.parentElement;
    }
    return false;
  };

  const handleWorkspaceTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    if (modalState || showGuideModal || navDrawerOpen || onboardingPhase === 'intro') return;
    if (isTargetInsideHorizontalScroller(e.target)) return;
    const t = e.touches[0];
    swipeStartRef.current = { x: t.clientX, y: t.clientY, lockedAxis: 'none' };
  };

  const handleWorkspaceTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    if (!start || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (start.lockedAxis === 'none') {
      if (Math.abs(dx) < 14 && Math.abs(dy) < 14) return;
      if (Math.abs(dy) >= Math.abs(dx) * 0.9) {
        start.lockedAxis = 'vertical';
        setSwipeHint(null);
        return;
      }
      start.lockedAxis = 'horizontal';
    }

    if (start.lockedAxis !== 'horizontal') return;

    const unlockedNav = navItems.filter((n) => !n.locked);
    const curUnlockedIdx = unlockedNav.findIndex((n) => n.id === activeTab);
    const nextUnlockedIdx = dx < 0 ? curUnlockedIdx + 1 : curUnlockedIdx - 1;
    if (curUnlockedIdx === -1 || nextUnlockedIdx < 0 || nextUnlockedIdx >= unlockedNav.length) {
      setSwipeHint(null);
      return;
    }
    const targetNav = unlockedNav[nextUnlockedIdx];
    const progress = Math.min(1, Math.abs(dx) / 72);
    setSwipeHint({
      dir: dx < 0 ? 'right' : 'left',
      targetLabel: targetNav.label,
      targetIcon: targetNav.icon,
      progress,
    });
  };

  const handleWorkspaceTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    setSwipeHint(null);
    if (!start || start.lockedAxis !== 'horizontal') return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 58 || Math.abs(dx) < Math.abs(dy) * 1.2) return;

    const unlockedNav = navItems.filter((n) => !n.locked);
    const curUnlockedIdx = unlockedNav.findIndex((n) => n.id === activeTab);
    const nextUnlockedIdx = dx < 0 ? curUnlockedIdx + 1 : curUnlockedIdx - 1;
    if (curUnlockedIdx !== -1 && nextUnlockedIdx >= 0 && nextUnlockedIdx < unlockedNav.length) {
      soundEngine.playClick();
      setActiveTab(unlockedNav[nextUnlockedIdx].id, dx < 0 ? 'right' : 'left');
    }
  };

  const fittingRoomProps = {
    inventory: save.inventory,
    equipped: save.equipped,
    layerOrder: effectiveLayerOrder,
    activeCodexAuraId: save.activeCodexAuraId ?? null,
    avatarName: save.avatarName,
    avatarLook: save.avatarLook,
    equippedWigId: save.equippedWigId,
    ownedWigCount: save.ownedWigIds.length,
    ownedSalonItemIds: save.ownedSalonItemIds ?? [],
    salonStyleBonus: salonBonuses.styleBonus,
    roomTheme: save.roomTheme,
    activeLightingRig: save.activeLightingRig ?? 'daylight',
    activeStageEffect: save.activeStageEffect ?? 'none',
    autoSpinEnabled: Boolean(save.autoSpinEnabled),
    outfitPresets: save.outfitPresets ?? Array.from({ length: SAVED_LOOK_SLOT_COUNT }, () => null),
    decorUnlocked: save.decorUnlocked,
    studioLevel: studioLevelInfo.level,
    activeStylingBrief,
    catalogVersion,
    salonAutoZoom: isSalonActive,
    salonCameraFocus: isSalonActive ? salonCameraFocus : ('full' as AvatarCameraFocus),
    stageRef: avatarStageRef,
    onChangeLook: (next: AvatarLook) => setSave((prev) => ({ ...prev, avatarLook: next })),
    onChangeTheme: (theme: RoomThemeId) => setSave((prev) => ({ ...prev, roomTheme: theme })),
    onChangeLightingRig: (rig: SaveState['activeLightingRig']) =>
      setSave((prev) => ({ ...prev, activeLightingRig: rig })),
    onChangeStageEffect: (effect: SaveState['activeStageEffect']) =>
      setSave((prev) => ({ ...prev, activeStageEffect: effect })),
    onToggleAutoSpin: () =>
      setSave((prev) => ({ ...prev, autoSpinEnabled: !prev.autoSpinEnabled })),
    onSavePreset: handleSavePreset,
    onLoadPreset: handleLoadPreset,
    onRenamePreset: handleRenamePreset,
    onDeletePreset: handleDeletePreset,
    onClaimStylingBrief: handleClaimStylingBrief,
    onSkipStylingBrief: handleSkipStylingBrief,
    onSelectSlotShortcut: (slot: ItemCategory) => {
      setSelectedWardrobeSlot(slot);
      setWardrobeSubTab('wardrobe');
      setActiveTab('dress');
    },
    onOpenWigSalon: () => {
      setWardrobeSubTab('wigs');
      setActiveTab('dress');
    },
    onClearAllClothes: handleClearAllClothes,
    onRestoreEquipped: handleRestoreEquipped,
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-ink)]">
      <ClickSparkleLayer />
      <LongPressInfoLayer />

      {/* CLEAN 3-ZONE TOP HEADER (ZERO CURRENCY) */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-card)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-2 shrink-0">
            {navHistory.length > 0 && (
              <button
                type="button"
                onClick={handleGoBack}
                aria-label="Go back"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-ink)]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('dress');
              }}
              title="Curio & Crate"
              aria-label="Curio & Crate Home"
              className="flex items-center gap-1.5 text-left cursor-pointer"
            >
              <GameIcon name="ribbon" size={26} />
              <span className="font-display text-sm sm:text-base font-black tracking-tight text-[var(--text-ink)] whitespace-nowrap">
                C<span className="text-[var(--accent)]">&amp;</span>C
              </span>
            </button>
          </div>

          {/* Zone 2: 5 Clearly Labeled Primary Navigation Tabs (Desktop) */}
          <nav
            aria-label="Primary studio navigation"
            className="hidden md:flex items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-1"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  data-tutorial-target={`nav-${item.id}`}
                  data-info-title={item.label}
                  data-info-badge="Studio Section"
                  data-info-body={item.infoBody}
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveTab(item.id);
                  }}
                  className={`relative flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-2.5 whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] ring-1 ring-[var(--accent)]/60 shadow-xs'
                      : item.locked
                        ? 'text-[var(--text-muted)] opacity-55 hover:opacity-80'
                        : 'text-[var(--text-muted)] opacity-90 hover:opacity-100 hover:bg-[var(--bg-card)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  {item.locked ? (
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <GameIcon name={item.icon} size={20} />
                  )}
                  <span className="text-[11px] font-extrabold tracking-tight whitespace-nowrap">
                    {item.label}
                  </span>
                  {item.locked && item.unlockLevel ? (
                    <span className="rounded bg-[var(--bg-card)] px-1 py-0.5 font-mono-num text-[9px] font-black text-[var(--text-muted)]">
                      Lv.{item.unlockLevel}
                    </span>
                  ) : item.badge && item.badge > 0 ? (
                    <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent)] px-1 font-mono-num text-[10px] font-black text-[var(--accent-contrast)]">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Studio Level + Growing Luck + Collection Progress + Clear Theme & Menu Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowLuckPopover((v) => !v);
                }}
                title={`Lv.${studioLevelInfo.level} · Luck +${playerLuckInfo.totalLuckPct.toFixed(1)}%`}
                aria-label={`Studio Level ${studioLevelInfo.level}, Luck plus ${playerLuckInfo.totalLuckPct.toFixed(1)} percent`}
                className="flex items-center gap-1.5 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 py-1.5 font-mono-num text-xs font-black text-[var(--text-ink)] hover:border-[var(--accent)] whitespace-nowrap cursor-pointer"
              >
                <GameIcon
                  name={STUDIO_LEVEL_GAME_ICON[studioLevelInfo.level] ?? 'sparkle'}
                  size={18}
                />
                <span className="text-[var(--accent)]">Lv.{studioLevelInfo.level}</span>
                <span className="ml-0.5 flex items-center gap-0.5 border-l border-[var(--border-strong)] pl-1.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                  <GameIcon name="clover" size={14} />
                  <span>+{Math.round(playerLuckInfo.totalLuckPct)}%</span>
                </span>
              </button>

              {showLuckPopover && (
                <div
                  className="absolute right-0 top-12 z-50 w-72 rounded-2xl border-2 p-4 shadow-xl"
                  style={{
                    background: 'var(--bg-card)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <GameIcon name="clover" size={18} />
                      <span className="font-display text-sm font-bold text-[var(--text-ink)]">
                        Collector Luck · {playerLuckInfo.tierLabel}
                      </span>
                    </div>
                    <span className="font-mono-num text-xs font-black text-emerald-600 dark:text-emerald-400">
                      +{playerLuckInfo.totalLuckPct.toFixed(1)}% / {playerLuckInfo.maxLuckPct}%
                    </span>
                  </div>

                  {/* Luck Gauge */}
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((playerLuckInfo.totalLuckPct / playerLuckInfo.maxLuckPct) * 100)
                        )}%`,
                      }}
                    />
                  </div>

                  {/* 3 Visual Boost Tiles */}
                  <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
                    <div className="rounded-xl bg-[var(--bg-soft)] p-2">
                      <div className="font-mono-num text-xs font-black text-amber-600">
                        +{playerLuckInfo.rareOddsBoostPct}%
                      </div>
                      <div className="text-[10px] font-bold text-[var(--text-muted)]">Rare+</div>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-soft)] p-2">
                      <div className="font-mono-num text-xs font-black text-emerald-600">
                        -{playerLuckInfo.dupReductionPct}%
                      </div>
                      <div className="text-[10px] font-bold text-[var(--text-muted)]">Dupes</div>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-soft)] p-2">
                      <div className="font-mono-num text-xs font-black text-purple-600">
                        {playerLuckInfo.foilChancePct}%
                      </div>
                      <div className="text-[10px] font-bold text-[var(--text-muted)]">Foil</div>
                    </div>
                  </div>

                  {/* Source Breakdown */}
                  <div className="mt-3 space-y-1.5 border-t border-[var(--border-hairline)] pt-2.5 text-[11px] font-semibold">
                    {[
                      { label: 'Studio Level', val: playerLuckInfo.levelBonusPct },
                      { label: 'Packs & Missions', val: playerLuckInfo.playBonusPct },
                      { label: 'Completed Series', val: playerLuckInfo.seriesBonusPct },
                      { label: 'Foil & Fusions', val: playerLuckInfo.styleAndFoilBonusPct },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">{row.label}</span>
                        <span className="font-mono-num font-bold text-[var(--text-ink)]">
                          +{row.val.toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShowLuckPopover(false);
                      setActiveTab('missions');
                    }}
                    className="mt-3 w-full rounded-xl bg-[var(--accent)] py-1.5 text-xs font-extrabold text-white cursor-pointer"
                  >
                    Open Story &amp; Missions
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('catalog');
              }}
              title="Catalog Progress"
              aria-label={`Catalog ${save.discoveredIds.length} of ${totalCatalogCount}`}
              data-info-title="Catalog Progress"
              data-info-badge={`${save.discoveredIds.length} / ${totalCatalogCount} Discovered`}
              data-info-body="Track every discovered piece across all fashion collections, claim Set Completion bonuses, and manage your wishlist."
              className="hidden sm:flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1.5 font-mono-num text-xs font-bold text-[var(--text-ink)] hover:border-[var(--accent)] whitespace-nowrap cursor-pointer"
            >
              <GameIcon name="catalog" size={18} />
              <span>
                {save.discoveredIds.length}/{totalCatalogCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                toggleZenDark();
              }}
              aria-label={isDarkTheme ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              title={isDarkTheme ? 'Light Theme' : 'Dark Theme'}
              data-info-title={isDarkTheme ? 'Light Mode' : 'Dark Mode'}
              data-info-body="Quickly toggle between bright Alabaster Slate studio mode and calming Zen Dark mode."
              className="flex h-9 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2 text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-ink)] cursor-pointer"
            >
              {isDarkTheme ? (
                <Sun className="h-4 w-4 text-amber-400 shrink-0" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--accent)] shrink-0" />
              )}
              <span className="hidden sm:inline text-[11px] font-bold">
                {isDarkTheme ? 'Light' : 'Dark'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setNavDrawerOpen(true);
              }}
              aria-label="Open Studio Settings"
              title="Studio Settings & Menu"
              data-info-title="Studio Menu"
              data-info-body="Open display themes, sound toggle, item name visibility, avatar rename, quick guide, and tutorial replay."
              className="flex h-9 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2 text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-ink)] cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span className="text-[11px] font-bold">Menu</span>
            </button>
          </div>
        </div>
      </header>

      {/* SUBTLE FEEDBACK TOAST */}
      {toast && (
        <div
          key={toast.key}
          className="pointer-events-none fixed left-1/2 top-16 z-40 -translate-x-1/2 animate-equip-bounce rounded-full border border-[var(--accent)]/40 bg-[var(--bg-card)]/95 px-4 py-1.5 text-xs font-extrabold text-[var(--text-ink)] shadow-lg backdrop-blur-md whitespace-nowrap"
        >
          {toast.text}
        </div>
      )}

      {/* LIVE SWIPE EDGE PREVIEW INDICATOR */}
      {swipeHint && (
        <div
          className={`pointer-events-none fixed top-1/2 z-50 -translate-y-1/2 flex items-center gap-1.5 rounded-2xl border-2 border-[var(--accent)] bg-[var(--bg-card)]/95 px-3 py-2 text-xs font-black text-[var(--text-ink)] shadow-xl backdrop-blur-md transition-transform ${
            swipeHint.dir === 'right' ? 'right-3' : 'left-3'
          }`}
          style={{
            opacity: Math.max(0.35, swipeHint.progress),
            transform: `translateY(-50%) scale(${0.88 + swipeHint.progress * 0.14})`,
          }}
        >
          {swipeHint.dir === 'left' && <span className="text-[var(--accent)]">←</span>}
          <GameIcon name={swipeHint.targetIcon} size={18} />
          <span>{swipeHint.targetLabel}</span>
          {swipeHint.dir === 'right' && <span className="text-[var(--accent)]">→</span>}
        </div>
      )}

      {/* MAIN WORKSPACE (Swipe Left or Right to Glide Between Studio Sections) */}
      <main
        ref={workspaceScrollRef}
        onTouchStart={handleWorkspaceTouchStart}
        onTouchMove={handleWorkspaceTouchMove}
        onTouchEnd={handleWorkspaceTouchEnd}
        onTouchCancel={() => {
          swipeStartRef.current = null;
          setSwipeHint(null);
        }}
        className="mx-auto w-full max-w-[1440px] flex-1 px-3 pb-24 pt-3 sm:px-5 md:pb-8"
      >
        <div
          key={activeTab}
          className={
            tabSlideDir === 'right'
              ? 'animate-tab-slide-right'
              : tabSlideDir === 'left'
                ? 'animate-tab-slide-left'
                : undefined
          }
        >
        {activeTab === 'dress' && (
          <div className="space-y-3">
            {/* Compact Action Bar inside Dress (No hidden nested sub-tabs) */}
            <div className="cartoon-card-sm flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
              <span className="font-display text-xs font-black text-[var(--text-ink)]">
                Style Studio · {save.avatarName || 'Your Avatar'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    handleSaveCurrentLook(`Look #${savedLooksList.length + 1}`, 'Boutique');
                  }}
                  className="play-btn-pop rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                >
                  + Save Look
                </button>
                {huntUnlocked && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveTab('hunt');
                    }}
                    className="play-chip rounded-lg border-2 border-[var(--cel-ink)] bg-[var(--cel-paper)] px-3 py-1.5 text-xs font-black text-[var(--text-ink)] cursor-pointer"
                  >
                    Hunt Arcade →
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[410px_1fr] xl:grid-cols-[440px_1fr] items-start">
              <div className="lg:sticky lg:top-[72px]">
                <FittingRoomPanel {...fittingRoomProps} compactCloset />
              </div>

              <div className="min-w-0">
                <AvatarStudioView
                  inventory={save.inventory}
                  discoveredIds={save.discoveredIds}
                  equipped={save.equipped}
                  layerOrder={effectiveLayerOrder}
                  isCustomLayerOrder={Boolean(save.customLayerOrderEnabled)}
                  wishlistCatalogIds={save.wishlistCatalogIds ?? []}
                  claimedCodexSetIds={save.claimedCodexSetIds ?? []}
                  activeCodexAuraId={save.activeCodexAuraId ?? null}
                  claimedMuseumWingMonths={save.claimedMuseumWingMonths ?? []}
                  curatorFrameUnlocked={Boolean(save.curatorFrameUnlocked)}
                  ownedWigIds={save.ownedWigIds}
                  equippedWigId={save.equippedWigId}
                  avatarLook={save.avatarLook}
                  ownedSalonItemIds={save.ownedSalonItemIds ?? []}
                  claimedSalonMilestoneIds={save.claimedSalonMilestoneIds ?? []}
                  catalogVersion={catalogVersion}
                  selectedSlot={selectedWardrobeSlot}
                  activeSubTab={wardrobeSubTab}
                  onChangeSubTab={setWardrobeSubTab}
                  onSelectSlot={setSelectedWardrobeSlot}
                  onEquipItem={handleEquipItem}
                  onQuickWearItem={handleQuickWearItem}
                  curioCabinetSlots={cabinetSlots}
                  onOpenCabinet={(focusId) => {
                    if (focusId) {
                      handlePlaceInCabinet(focusId);
                    } else {
                      setActiveTab('curate');
                    }
                  }}
                  onNavigateToMissions={() => setActiveTab('missions')}
                  openLayersSignal={openLayersSignal}
                  onReorderLayer={handleReorderLayer}
                  onResetLayerOrder={handleResetLayerOrderToAuto}
                  onEquipWig={handleEquipWig}
                  onChangeLook={(next) => setSave((prev) => ({ ...prev, avatarLook: next }))}
                  onClaimSalonMilestone={handleClaimSalonMilestone}
                  onInspectItem={(item) =>
                    setModalState({
                      instanceId: item.instanceId,
                      isNew: false,
                      skipShake: true,
                    })
                  }
                  onToggleWishlist={handleToggleWishlist}
                  onClaimCodexSet={handleClaimCodexSet}
                  onEquipCodexAura={handleEquipCodexAura}
                  onClaimMuseumWingReward={handleClaimMuseumWingReward}
                  onChangeCameraFocus={setSalonCameraFocus}
                  onOpenCollectionPage={handleOpenCollectionPage}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'hunt' && (
          <HuntArcadeHubView
            activeSubTab={huntSubTab}
            onChangeSubTab={setHuntSubTab}
            arcadeTokens={save.arcadeTokens ?? 0}
            raffleTickets={save.raffleTickets ?? 0}
            bingoWildStamps={save.bingoWildStamps ?? 0}
            luckBonusPct={playerLuckInfo.totalLuckPct}
            discoveredSet={discoveredSet}
            discoveredMiniSet={discoveredMiniSet}
            thriftBin={thriftBinState}
            freeThriftRestockAvailable={freeThriftRestockAvailable}
            freeCapsuleCrankAvailable={freeCapsuleCrankAvailable}
            clawPityCount={save.clawPityCount ?? 0}
            bingoCard={bingoCardState}
            duplicateSummary={duplicateSummary}
            dupMeters={dupMeters}
            studioLevel={studioLevelInfo.level}
            claimedMiniSeriesGrandPrizeIds={save.claimedMiniSeriesGrandPrizeIds ?? []}
            onClaimMiniSeriesGrandPrize={handleClaimMiniSeriesGrandPrize}
            unlockedHobbySeriesIds={save.unlockedHobbySeriesIds ?? []}
            claimedSeriesGrandPrizeIds={save.claimedSeriesGrandPrizeIds ?? []}
            onOpenHobbyBlindBox={handleOpenHobbyBlindBox}
            onClaimSeriesGrandPrize={handleClaimSeriesGrandPrize}
            onPreviewSeries={(kind, seriesId) =>
              setPreviewSeriesModal({ kind, seriesId })
            }
            onBrushThriftSpot={handleBrushThriftSpot}
            onRestoreThriftSpot={handleRestoreThriftSpot}
            onTradeDuplicateItem={handleTradeDuplicateItem}
            onRestockThriftBin={handleRestockThriftBin}
            onCrankCapsuleMachine={handleCrankCapsuleMachine}
            onFinishClawGrab={handleFinishClawGrab}
            onSpendClawToken={handleSpendClawToken}
            onRollClawPrize={handleRollClawPrize}
            onStampBingoTile={handleStampBingoTile}
            onUseWildStampOnTile={handleUseWildStampOnTile}
            onClaimBingoLine={handleClaimBingoLine}
            onClaimBingoBlackout={handleClaimBingoBlackout}
            onSpinRaffle={handleSpinRaffle}
            onRecycleAllToTokens={handleRecycleAllToTokens}
            onCraftWildStamp={handleCraftWildStamp}
            onInspectMiniature={(mini) =>
              setMiniModalState({
                minis: [mini],
                skipShake: true,
              })
            }
            onNavigateToMissions={() => setActiveTab('missions')}
            onJumpToDollhouse={() =>
              setActiveTab(dollhouseUnlocked ? 'dollhouse' : 'curate')
            }
            onQuickWearItem={handleQuickWearCatalogId}
          />
        )}

        {activeTab === 'missions' && (
          <MissionsView
            save={save}
            onClaimStylingBrief={handleClaimStylingBrief}
            onSkipStylingBrief={handleSkipStylingBrief}
            onClaimCurationChallenge={handleClaimCurationChallenge}
            onSkipCurationChallenge={handleSkipCurationChallenge}
            onClaimMilestoneMission={handleClaimMilestoneMission}
            onClaimHobbyMission={handleClaimHobbyMission}
            onClaimStudioLevelReward={handleClaimStudioLevelReward}
            onClaimAllReady={handleClaimAllMissions}
            bonusWheelSpins={wheelState.bonusSpins}
            wheelFeverPips={wheelState.feverPips}
            wheelLastFreeSpinAt={wheelState.lastFreeSpinAt}
            wheelBonusLuckPct={wheelState.bonusLuckPct}
            onConsumeWheelSpin={handleConsumeWheelSpin}
            onGrantWheelLuck={handleGrantWheelLuck}
            onClaimWheelPack={handleClaimWheelPack}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onPreviewSeries={(seriesId) =>
              setPreviewSeriesModal({ kind: 'clothing', seriesId })
            }
          />
        )}

        {activeTab === 'story' && (
          <StoryChapterMapView
            chapters={storyChapters}
            duplicateSummary={duplicateSummary}
            onClaimStoryChapter={handleClaimStoryChapter}
            onRecycleAllToTokens={handleRecycleAllToTokens}
            onCraftWildStamp={handleCraftWildStamp}
            onRecycleToRaffleTickets={handleRecycleToRaffleTickets}
            onNavigateTarget={(target) => {
              if (target === 'dress') {
                setActiveTab('dress');
              } else if (target === 'dollhouse') {
                setActiveTab('dollhouse');
              } else {
                setHuntSubTab(target);
                setActiveTab('hunt');
              }
            }}
          />
        )}

        {activeTab === 'curate' && (
          <CurioCabinetView
            avatarName={save.avatarName}
            inventory={save.inventory}
            curatedDisplays={curatedDisplays}
            activeDisplayId={activeCuratedDisplay.id}
            currentEquipped={save.equipped}
            currentAvatarLook={save.avatarLook}
            currentWigId={save.equippedWigId}
            currentRoomTheme={save.roomTheme}
            activeCodexAuraId={save.activeCodexAuraId ?? null}
            activeCurationChallenge={activeCurationChallenge}
            pendingPlaceInstanceId={pendingCabinetItemId}
            onClearPendingPlace={() => setPendingCabinetItemId(null)}
            onSelectDisplay={handleSelectCuratedDisplay}
            onCreateDisplay={handleCreateCuratedDisplay}
            onUpdateDisplayMeta={handleUpdateCuratedDisplayMeta}
            onDeleteDisplay={handleDeleteCuratedDisplay}
            onSetSlotItem={handleSetCuratedDisplaySlot}
            onAutoCurate={handleAutoCurateDisplay}
            onClearDisplay={handleClearCuratedDisplay}
            onAttachCurrentMuse={handleAttachCurrentMuse}
            onWearMuseLook={handleWearMuseLook}
            onClaimCurationChallenge={handleClaimCurationChallenge}
            onNavigateToMissions={() => setActiveTab('missions')}
            onEquipFromCollection={(id) => {
              handleQuickWearItem(id);
              pushToast('Equipped from curated collection');
            }}
          />
        )}

        {activeTab === 'dollhouse' && (
          <DollhouseView
            dollhouse={dollhouseState}
            ownedMiniatures={ownedMiniatures}
            discoveredMiniCount={discoveredMiniSet.size}
            completedBingoLines={
              bingoCardState.claimedLineIds.length + bingoCardState.blackoutsCompleted * 4
            }
            studioLevel={studioLevelInfo.level}
            onInspectMiniature={(mini) =>
              setMiniModalState({
                minis: [mini],
                skipShake: true,
              })
            }
            onSelectRoom={handleSelectDollhouseRoom}
            onUnlockRoom={handleUnlockDollhouseRoom}
            onPlaceMiniature={handlePlaceMiniature}
            onMoveMiniature={handleMoveMiniature}
            onUpdatePlacedMiniature={handleUpdatePlacedMiniature}
            onRemovePlacedMiniature={handleRemovePlacedMiniature}
            onUpdateRoomStyle={handleUpdateRoomStyle}
            onJumpToCapsules={() => {
              setHuntSubTab('capsules');
              setActiveTab('hunt');
            }}
          />
        )}

        {activeTab === 'catalog' && (
          <ScrapbookView
            inventory={save.inventory}
            discoveredIds={save.discoveredIds}
            roomSlotIds={equippedIdSet}
            studioLevel={studioLevelInfo.level}
            catalogVersion={catalogVersion}
            wishlistCatalogIds={save.wishlistCatalogIds ?? []}
            claimedCodexSetIds={save.claimedCodexSetIds ?? []}
            activeCodexAuraId={save.activeCodexAuraId ?? null}
            claimedMuseumWingMonths={save.claimedMuseumWingMonths ?? []}
            curatorFrameUnlocked={Boolean(save.curatorFrameUnlocked)}
            initialCollectionId={openedCollectionId}
            onOpenCollectionPage={setOpenedCollectionId}
            onInspectItem={(item) =>
              setModalState({
                instanceId: item.instanceId,
                isNew: false,
                skipShake: true,
              })
            }
            onQuickWearItem={(id) => {
              handleQuickWearItem(id);
              pushToast('Updated outfit');
            }}
            onToggleWishlist={handleToggleWishlist}
            onClaimCodexSet={handleClaimCodexSet}
            onEquipCodexAura={handleEquipCodexAura}
            onClaimMuseumWingReward={handleClaimMuseumWingReward}
            onNavigateToMissions={() => setActiveTab('missions')}
            claimedSeriesGrandPrizeIds={save.claimedSeriesGrandPrizeIds ?? []}
            onClaimSeriesGrandPrize={handleClaimSeriesGrandPrize}
            claimedMiniSeriesGrandPrizeIds={save.claimedMiniSeriesGrandPrizeIds ?? []}
            onClaimMiniSeriesGrandPrize={handleClaimMiniSeriesGrandPrize}
            unlockedHobbySeriesIds={save.unlockedHobbySeriesIds ?? []}
            onOpenHobbyBlindBox={handleOpenHobbyBlindBox}
            arcadeTokens={save.arcadeTokens ?? 0}
            onPreviewSeries={(kind, seriesId) =>
              setPreviewSeriesModal({ kind, seriesId })
            }
            discoveredMiniatureIds={discoveredMiniIds}
            ownedMiniatures={ownedMiniatures}
            onInspectMiniature={(mini) =>
              setMiniModalState({
                minis: [mini],
                skipShake: true,
              })
            }
            savedLooks={savedLooksList}
            onSaveCurrentLook={handleSaveCurrentLook}
            onApplySavedLook={handleApplySavedLook}
            onDeleteSavedLook={handleDeleteSavedLook}
            onToggleFavoriteLook={handleToggleFavoriteLook}
            onJumpToHunt={() => {
              setHuntSubTab('capsules');
              setActiveTab('hunt');
            }}
            onJumpToDollhouse={() =>
              setActiveTab(dollhouseUnlocked ? 'dollhouse' : 'curate')
            }
          />
        )}

        {activeTab === 'design' && (
          <DesignStudioView
            inventory={save.inventory}
            equippedIds={equippedIdSet}
            studioLevel={studioLevelInfo.level}
            onRestyleItem={handleRestyleItem}
            onEquipItem={(id) => {
              handleQuickWearItem(id);
              pushToast('Updated outfit');
            }}
            onAddToCurate={handlePlaceInCabinet}
            onMintCustomBlueprint={handleMintCustomBlueprint}
          />
        )}
        </div>
      </main>

      {/* FLOATING AVATAR PREVIEW ON NON-DRESS TABS */}
      {activeTab !== 'dress' && (
        <FloatingDollPreview
          {...fittingRoomProps}
          equippedCount={equippedIdSet.size}
          orderReady={activeStylingBrief.isComplete}
          onGoToCloset={() => {
            setWardrobeSubTab('wardrobe');
            setActiveTab('dress');
          }}
        />
      )}

      {/* MOBILE BOTTOM NAVIGATION (PROGRESSIVE FLAT TOP-LEVEL TABS — SWIPE LEFT/RIGHT ALSO SUPPORTED) */}
      <nav
        aria-label="Mobile studio navigation"
        className="mobile-safe-bottom fixed inset-x-0 bottom-0 z-30 flex items-center gap-1 overflow-x-auto border-t border-[var(--border-hairline)] bg-[var(--bg-card)]/96 px-2 pt-1.5 pb-1.5 backdrop-blur-md md:hidden"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={item.label}
              data-tutorial-target={`nav-${item.id}`}
              data-info-title={item.label}
              data-info-badge="Studio Section"
              data-info-body={`${item.infoBody} You can also swipe left or right across the screen to move between sections.`}
              onClick={() => {
                soundEngine.playClick();
                setActiveTab(item.id);
              }}
              className={`relative flex min-w-[60px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1.5 py-1 transition-all cursor-pointer ${
                active
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] ring-1 ring-[var(--accent)]/55'
                  : item.locked
                    ? 'text-[var(--text-muted)] opacity-50'
                    : 'text-[var(--text-muted)] opacity-85 hover:opacity-100'
              }`}
            >
              <span className="relative flex items-center justify-center leading-none">
                {item.locked ? (
                  <span className="flex h-6 w-6 items-center justify-center">
                    <Lock className="h-4 w-4" />
                  </span>
                ) : (
                  <GameIcon name={item.icon} size={22} />
                )}
                {item.locked && item.unlockLevel ? (
                  <span className="absolute -right-2.5 -top-1 rounded bg-[var(--bg-panel)] border border-[var(--border-hairline)] px-1 font-mono-num text-[8px] font-black text-[var(--text-muted)]">
                    Lv.{item.unlockLevel}
                  </span>
                ) : item.badge && item.badge > 0 ? (
                  <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent)] px-1 font-mono-num text-[9px] font-black text-[var(--accent-contrast)]">
                    {item.badge}
                  </span>
                ) : null}
              </span>
              <span className="whitespace-nowrap text-[10px] font-extrabold leading-none tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* STUDIO SETTINGS DRAWER */}
      <NavigationDrawer
        open={navDrawerOpen}
        discoveredCount={save.discoveredIds.length}
        totalCatalogCount={totalCatalogCount}
        curatedCollectionsCount={curatedDisplays.length}
        curatedItemsCount={allDisplayedIdSet.size}
        studioLevel={studioLevelInfo.level}
        studioLevelTitle={studioLevelInfo.currentDef.title}
        studioLevelProgressPct={studioLevelInfo.progressPct}
        showItemNames={showItemNames}
        soundEnabled={save.soundEnabled}
        avatarName={save.avatarName}
        onRenameAvatar={(nextName) => {
          setSave((prev) => ({ ...prev, avatarName: nextName }));
          pushToast(`✨ ${nextName}`);
        }}
        onReplayTutorial={handleReplayOnboarding}
        onClose={() => setNavDrawerOpen(false)}
        onOpenCollections={() => setActiveTab('catalog')}
        onOpenCabinet={() => setActiveTab('curate')}
        onOpenMissions={() => setActiveTab('missions')}
        onToggleItemNames={toggleShowItemNames}
        onToggleSound={() => setSave((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
        onOpenGuide={() => setShowGuideModal(true)}
        onResetGame={handleStartOverGame}
      />

      {/* INTERACTIVE SERIES REWARD PACK PICKER MODAL */}
      {pendingRewardChoice && (
        <RewardPackPickerModal
          reward={pendingRewardChoice.reward}
          studioLevel={studioLevelInfo.level}
          discoveredSet={discoveredSet}
          bonusSpinTokenGranted={pendingRewardChoice.bonusSpinTokenGranted}
          onPreviewSeries={(seriesId) =>
            setPreviewSeriesModal({ kind: 'clothing', seriesId })
          }
          onChoosePack={(chosenSpec) => {
            setPendingRewardChoice(null);
            openMissionRewardPack(chosenSpec);
          }}
          onCancel={() => {
            const fallback = pendingRewardChoice.reward;
            setPendingRewardChoice(null);
            openMissionRewardPack(fallback);
          }}
        />
      )}

      {/* FULL SERIES GRAB PREVIEW & GRAND PRIZE SHOWCASE MODAL */}
      {previewSeriesModal && (
        <SeriesPreviewModal
          kind={previewSeriesModal.kind}
          seriesId={previewSeriesModal.seriesId}
          studioLevel={studioLevelInfo.level}
          discoveredClothingSet={discoveredSet}
          discoveredMiniSet={discoveredMiniSet}
          claimedClothingGrandPrizes={save.claimedSeriesGrandPrizeIds ?? []}
          claimedMiniGrandPrizes={save.claimedMiniSeriesGrandPrizeIds ?? []}
          unlockedHobbySeriesIds={save.unlockedHobbySeriesIds ?? []}
          onClose={() => setPreviewSeriesModal(null)}
          onClaimGrandPrize={(sId) => {
            if (previewSeriesModal.kind === 'miniature') {
              handleClaimMiniSeriesGrandPrize(sId as CollectionId);
            } else {
              handleClaimSeriesGrandPrize(sId);
            }
          }}
          onOpenPack={
            previewSeriesModal.kind === 'miniature' &&
            huntUnlocked &&
            isMiniSeriesUnlocked(
              previewSeriesModal.seriesId as CollectionId,
              studioLevelInfo.level,
              discoveredMiniSet
            ) &&
            (freeCapsuleCrankAvailable || (save.arcadeTokens ?? 0) >= 3)
              ? (sId) => {
                  setPreviewSeriesModal(null);
                  handleCrankCapsuleMachine(freeCapsuleCrankAvailable, sId as CollectionId);
                }
              : previewSeriesModal.kind === 'clothing' &&
                  isHobbySeries(previewSeriesModal.seriesId) &&
                  isHobbySeriesUnlocked(
                    previewSeriesModal.seriesId,
                    save.unlockedHobbySeriesIds ?? []
                  ) &&
                  (save.arcadeTokens ?? 0) >= 2
                ? (sId) => {
                    setPreviewSeriesModal(null);
                    handleOpenHobbyBlindBox(sId, false);
                  }
                : undefined
          }
          openPackLabel={
            previewSeriesModal.kind === 'clothing'
              ? 'Open Blind Box (2 Tokens)'
              : freeCapsuleCrankAvailable
                ? 'Rip Free Mini Pack'
                : 'Rip Mini Pack (3 Tokens)'
          }
        />
      )}

      {/* COLLECTIBLE PACK UNBOXING / ITEM INSPECTOR MODAL */}
      {modalState && activeModalItem && (
        <UnboxingModal
          ownedItem={activeModalItem}
          extraCaseItems={modalState.extraCaseItems}
          packTitle={modalState.packTitle}
          claimedSummaryNote={modalState.claimedSummaryNote}
          initialStage={modalState.initialStage}
          newlyDiscoveredIds={modalState.newlyDiscoveredIds}
          packUpgradeTier={modalState.packUpgradeTier}
          isChaseRadar={modalState.isChaseRadar}
          luckyBoost={modalState.luckyBoost}
          isNew={modalState.isNew}
          skipShake={modalState.skipShake}
          isEquipped={equippedIdSet.has(activeModalItem.instanceId)}
          isDisplayedInCabinet={allDisplayedIdSet.has(activeModalItem.instanceId)}
          equippedIdSet={equippedIdSet}
          displayedIdSet={allDisplayedIdSet}
          inventory={save.inventory}
          avatarLook={save.avatarLook}
          equipped={save.equipped}
          equippedWigId={save.equippedWigId}
          layerOrder={effectiveLayerOrder}
          catalogVersion={catalogVersion}
          dupMeters={dupMeters}
          onClose={() => setModalState(null)}
          onGoToWardrobe={() => {
            setModalState(null);
            setWardrobeSubTab('wardrobe');
            setActiveTab('dress');
          }}
          onPlaceInCabinet={handlePlaceInCabinet}
          onToggleLock={handleToggleLock}
          onEquipNow={(id) => {
            handleQuickWearItem(id);
          }}
          onTradeDuplicate={handleTradeDuplicateItem}
        />
      )}

      {/* DOLLHOUSE MINIATURE SERIES FOIL PACK REVEAL / INSPECTOR MODAL */}
      {miniModalState && miniModalState.minis.length > 0 && (
        <MiniaturePackRevealModal
          minis={miniModalState.minis}
          packTitle={miniModalState.packTitle}
          packUpgradeTier={miniModalState.packUpgradeTier}
          newlyDiscoveredMiniIds={miniModalState.newlyDiscoveredMiniIds}
          discoveredMiniSet={discoveredMiniSet}
          ownedMiniatures={ownedMiniatures}
          skipShake={miniModalState.skipShake}
          dupMeters={dupMeters}
          onClose={() => setMiniModalState(null)}
          onPlaceInDollhouse={(mini) => {
            const cat = getMiniatureItem(mini.miniId);
            const y = cat?.surface === 'wall' ? 28 : cat?.surface === 'shelf' ? 40 : 74;
            const x = 24 + Math.round(Math.random() * 52);
            handlePlaceMiniature(dollhouseState.activeRoomId, mini, x, y);
            pushToast(`Placed ${cat?.name ?? 'Mini'} in Dollhouse`);
          }}
          onGoToDollhouse={
            dollhouseUnlocked
              ? () => {
                  setActiveTab('dollhouse');
                }
              : undefined
          }
          onPopAnother={
            !miniModalState.skipShake &&
            (freeCapsuleCrankAvailable || (save.arcadeTokens ?? 0) >= 3)
              ? () => {
                  handleCrankCapsuleMachine(
                    freeCapsuleCrankAvailable,
                    miniModalState.targetSeriesId ?? 'any'
                  );
                }
              : undefined
          }
          onTradeDuplicateMini={handleTradeDuplicateMini}
        />
      )}

      {/* STUDIO GUIDE MODAL */}
      {showGuideModal && (
        <QuickGuideModal
          onClose={() => setShowGuideModal(false)}
          onJumpToMissions={() => setActiveTab('missions')}
          onJumpToCurate={() => setActiveTab('curate')}
          onJumpToCollection={() => setActiveTab('catalog')}
          onJumpToWigs={() => {
            setWardrobeSubTab('wigs');
            setActiveTab('dress');
          }}
        />
      )}

      {/* FIRST-TIME WELCOME MODAL */}
      {onboardingPhase === 'intro' && (
        <WelcomeIntroModal
          initialName={save.avatarName ?? ''}
          look={save.avatarLook}
          equipped={save.equipped}
          inventory={save.inventory}
          equippedWigId={save.equippedWigId}
          roomTheme={save.roomTheme}
          layerOrder={effectiveLayerOrder}
          catalogVersion={catalogVersion}
          onChangeLook={(next) => setSave((prev) => ({ ...prev, avatarLook: next }))}
          onEquipWig={(wigId) => setSave((prev) => ({ ...prev, equippedWigId: wigId }))}
          onChangeTheme={(theme) => setSave((prev) => ({ ...prev, roomTheme: theme }))}
          onCompleteNaming={handleCompleteNaming}
        />
      )}

      {/* GUIDED 3-STEP INTERACTIVE TUTORIAL (EARNED-ONLY & LV.0 READY) */}
      {onboardingPhase === 'tutorial' && (
        <InteractiveTutorialOverlay
          step={tutorialStep}
          avatarName={save.avatarName ?? ''}
          inventoryCount={save.inventory.length}
          equippedCount={equippedIdSet.size}
          curatedCount={(save.wishlistCatalogIds ?? []).length}
          hasMuse={activeStylingBrief.isComplete}
          hiddenForModal={Boolean(modalState) || showGuideModal}
          onQuickAction={handleTutorialQuickAction}
          onNextStep={handleAdvanceTutorialStep}
          onFinishClaim={handleFinishTutorialClaim}
          onSkip={handleSkipTutorial}
        />
      )}
    </div>
  );
}

export function App() {
  return (
    <DisplayPrefsProvider>
      <AppContent />
    </DisplayPrefsProvider>
  );
}

export default App;
