export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'mythic';

export type ItemCategory =
  | 'hat'
  | 'eyewear'
  | 'top'
  | 'bottom'
  | 'fullBody'
  | 'shoes'
  | 'bag'
  | 'jewelry'
  | 'plushie'
  | 'aura'
  | 'hair'
  | 'beauty'
  | 'trinket';

export type PatternType =
  | 'solid'
  | 'dots'
  | 'stripes'
  | 'checker'
  | 'stars'
  | 'swirl'
  | 'botanical';

export type FabricStampId =
  | 'none'
  | 'plaid'
  | 'leopard'
  | 'holoFoil'
  | 'laceOverlay'
  | 'galaxyPrint';

export type EvolutionTier = 0 | 1 | 2; // 0 = Base, 1 = Refined, 2 = Couture

export type StickerType =
  | 'none'
  | 'priceTag'
  | 'star'
  | 'smiley'
  | 'heart'
  | 'bolt'
  | 'paw';

export type ShaderEffect = 'none' | 'gloss' | 'spookyMist' | 'goldLeaf' | 'holographic';

export type CollectionId =
  | 'everydayBasics'
  | 'loungeIntimates'
  | 'fairycoreMushroom'
  | 'nostalgia90s'
  | 'cozyCafe'
  | 'witchyThrift'
  | 'spaceAge'
  | 'kawaiiStreet'
  | 'grandCouture'
  | 'thriftVault';

export type SourceItemDomain = 'clothing' | 'furniture' | 'emote';

export type SourceItemRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythical';

export interface ColorPalette {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  highlight: string;
}

export interface ItemStats {
  stylePower: number;
  luckBonus: number; // % Epic/Mythic boost
  charmBonus: number; // % Haggle bar widen
  coinBonus: number; // % Sell/VIP value boost
  peekBonus: number; // Extra auction silhouette peek
}

export interface CatalogItem {
  catalogId: string;
  name: string;
  category: ItemCategory;
  silhouetteIndex: number; // 0..5
  silhouetteName: string;
  prefixId: string;
  prefixName: string;
  rarity: Rarity;
  rarityIndex: number; // Neopets-style r35..r101
  weightLbs: number;
  baseValue: number;
  palette: ColorPalette;
  pattern: PatternType;
  sticker: StickerType;
  shader: ShaderEffect;
  collectionId: CollectionId;
  flavorNote: string;
  stats: ItemStats;
  /** Optional metadata preserved from external Highrise-schema JSON packs */
  sourcePack?: string;
  sourceDomain?: SourceItemDomain;
  sourceCategory?: string;
  sourceRarity?: SourceItemRarity;
  isTradable?: boolean;
  layerOrder?: number;
  overridesCategories?: string[];
  colorSwatches?: string[];
  /** Monthly Limited Capsule & Vaulted Museum metadata (1=Jan .. 12=Dec) */
  vaultMonth?: number;
  vaultTag?: string; // e.g. 'LIMITED • DEC 2026'
  vaultWingName?: string; // e.g. 'December Frost & Velvet'
  /** Links catalog drops directly to Salon hairstyles or beauty/makeup unlocks */
  salonRef?: SalonItemRef;
  /** Non-wearable collectible curios/trinkets meant for the Curio Cabinet display */
  isDisplayOnly?: boolean;
  /** Inclusive silhouette fit tag (Masc / Boy, Femme / Girl, or Unisex / Non-Binary) */
  styleFit?: 'masc' | 'femme' | 'unisex';
  /** Exclusive Mythic Grand Prize awarded ONLY when 100% of its series is collected */
  isSeriesGrandPrize?: boolean;
  baseSilhouetteKey?: string;
  seriesId?: string;
  seriesName?: string;
  seriesNumber?: number;
  unlockMissionId?: string;
  unlockTier?: 'starter' | 'mid' | 'collector';
  themeColors?: [string, string] | string[];
}

export interface SalonItemRef {
  kind: 'wig' | 'beauty';
  wigId?: string;
  beautyUnlockId?: string;
  beautyKind?: string;
  beautyValue?: string;
  lookField?: keyof AvatarLook;
  swatch?: string;
  swatchSecondary?: string;
}

export type VaultAcquisitionSource =
  | 'Monthly Spotlight Banner'
  | 'Midnight Thrift Flash Pop-Up'
  | 'Live Thrift Auction'
  | 'Weekend Time-Capsule Grab'
  | 'Vault Archive';

export interface ItemProvenance {
  acquiredDate: string; // e.g. 'Dec 4, 2026'
  acquisitionSource: VaultAcquisitionSource;
  pricePaid: string; // e.g. '1,450 Coins' or '120 Coins' or '25 Prism Gems'
  note?: string; // e.g. 'Sniped at Live Thrift Auction for 1,450 Coins'
}

export interface AppraisalResult {
  appraiserTitle: string;
  backstory: string;
  provenanceYear: string;
  multiplier: number;
  verdict: string;
  appraisedAt: number;
}

export type CardVariant = 'standard' | 'reverseFoil' | 'holo' | 'goldPlated';

export interface ItemSecondaryTrait {
  id: string;
  name: string;
  description: string;
  statBonus: {
    stylePower: number;
    luckBonus: number;
    charmBonus: number;
    coinBonus: number;
  };
  visualMod: {
    shader?: ShaderEffect;
    pattern?: PatternType;
    badgeLabel: string;
    accentColor: string;
  };
}

export type MakerSkillId = 'sewing' | 'diy' | 'dyeCraft' | 'creative';

export type CraftTrimId = 'none' | 'lace' | 'ribbon' | 'goldPiping' | 'pearlStuds' | 'patchwork';

export type MakerSkillsState = Record<MakerSkillId, number>;

export interface OwnedItem {
  instanceId: string;
  catalogId: string;
  acquiredAt: number;
  source: string;
  serialNumber: number; // #001..#999 mint run
  cardVariant?: CardVariant;
  isFirstEdition?: boolean;
  slabGrade?: number; // Collector Display Case grade (7..10)
  locked?: boolean;
  polished?: boolean;
  appraisal?: AppraisalResult;
  secondaryTraits?: ItemSecondaryTrait[];
  // Custom Atelier Upgrades: Dye, Fabric Stamper, Evolution & Layering
  customDyeHex?: string | null;
  fabricStamp?: FabricStampId;
  evolutionTier?: EvolutionTier;
  // Vaulted Museum Provenance & Hunt History Tag
  provenance?: ItemProvenance;
  // Maker Skills, Mending & Handcrafted Artisan Flags
  needsMending?: boolean;
  isHandcrafted?: boolean;
  craftTrim?: CraftTrimId;
  makerSigned?: boolean;
}

export interface BlindBoxTier {
  id:
    | 'cardboard'
    | 'sakura'
    | 'estate'
    | 'victorianLace'
    | 'stainedGlass'
    | 'porcelain'
    | 'astroHolo'
    | 'velvet';
  name: string;
  subtitle: string;
  cost: number;
  accentColor: string;
  boxColor: string;
  lidColor: string;
  rates: Record<Rarity, number>;
}

export interface ShelfOffer {
  offerId: string;
  catalogId: string;
  price: number;
  sold: boolean;
}

export interface CollectionSet {
  id: CollectionId;
  name: string;
  description: string;
  bonusMultiplier: number;
  trophyName: string;
  accentColor: string;
  targetCatalogIds: string[];
}

export type RoomThemeId =
  | 'sunlitOak'
  | 'sakuraTerrace'
  | 'parisianLoft'
  | 'dreamyRooftop'
  | 'cozyBedroom'
  | 'midnightStudy'
  | 'sageCottage'
  | 'pastelStudio'
  | 'color_cream'
  | 'color_rose'
  | 'color_sage'
  | 'color_lavender'
  | 'color_sky'
  | 'color_peach'
  | 'color_midnight'
  | 'color_obsidian'
  | 'color_plum'
  | 'color_emerald'
  | 'color_espresso'
  | 'color_crimson'
  | 'color_gold'
  | 'goldenSkyline'
  | 'starlightObservatory'
  | 'zenBambooGarden';

export type AvatarExpression = 'smirk' | 'grin' | 'wink' | 'cool';

export type HairTechniqueId = 'solid' | 'ombre' | 'moneyPiece' | 'splitDye' | 'pearlShimmer';

export type MakeupStyle =
  | 'natural'
  | 'softGlam'
  | 'coquette'
  | 'editorial'
  | 'foxBronze'
  | 'fairyEmerald'
  | 'cyberGraphic'
  | 'celestialStarlight';

export type LashStyleId =
  | 'none'
  | 'natural'
  | 'mangaSpikes'
  | 'catEyeMink'
  | 'dollFlutter'
  | 'runwayFeathered';

export type BrowStyleId =
  | 'feathered'
  | 'highArch'
  | 'kBeautyStraight'
  | 'bleachedEditorial'
  | 'browSlit';

export type ContactStyleId =
  | 'classic'
  | 'starry'
  | 'heartPupil'
  | 'ringlight'
  | 'catSlit'
  | 'galaxyIris';

export type BlushStyleId =
  | 'clean'
  | 'rosyApple'
  | 'sunKissed'
  | 'igariDoll'
  | 'runwaySculpt'
  | 'glassPearl';

export type FaceAccent =
  | 'none'
  | 'freckles'
  | 'holoStickers'
  | 'beautyMark'
  | 'septumStud'
  | 'pearlGems'
  | 'glitterTears'
  | 'cheekBandage'
  | 'butterflyTattoo'
  | 'lipBrowPiercing';

export type NailStyleId =
  | 'natural'
  | 'frenchTip'
  | 'cherryStiletto'
  | 'pearlChrome'
  | 'gothCoffin'
  | 'pastelAura'
  | 'coquetteBows';

export type NailShapeId = 'short' | 'almond' | 'coffin' | 'stiletto';

export type AvatarPoseId =
  | 'classic'
  | 'runway'
  | 'cuteTilt'
  | 'handOnHip'
  | 'dreamyFloat'
  | 'wave';

export type LipBaseId =
  | 'bare'
  | 'roseNude'
  | 'berryTint'
  | 'crimsonVelvet'
  | 'vampirePlum'
  | 'peachSorbet'
  | 'cocoaMatte'
  | 'bubblegumPink'
  | 'terracottaSuede'
  | 'blackCherry'
  | 'mochaOmbre';

export type LipOverlayId =
  | 'none'
  | 'cherryGloss'
  | 'crystalClear'
  | 'goldShimmer'
  | 'holoGlaze'
  | 'sugarFrost'
  | 'juicyOmbre';

export type NoseStyleId =
  | 'softButton'
  | 'sculptedClassic'
  | 'upturnedPixie'
  | 'editorialBridge'
  | 'crystalStud'
  | 'silverSeptum'
  | 'noseBandage'
  | 'starChain';

export type LipShapeId =
  | 'classicPlush'
  | 'heartCupid'
  | 'poutyDoll'
  | 'editorialFull'
  | 'playfulFangs'
  | 'lipRingGlam';

export interface AvatarLook {
  skinTone: string;
  hairColor: string;
  hairHighlightColor?: string; // Secondary shade for ombré, money-piece, split-dye, shimmer
  hairTechnique?: HairTechniqueId;
  hairStyle: number; // 0..4 (legacy fallback; wigs drive active hairstyle)
  eyeColor: string;
  rightEyeColor?: string; // Optional heterochromia right eye color
  contactStyle?: ContactStyleId;
  lashStyle?: LashStyleId;
  browStyle?: BrowStyleId;
  noseStyle?: NoseStyleId;
  lipShape?: LipShapeId;
  lipBase?: LipBaseId;
  lipOverlay?: LipOverlayId;
  blushStyle?: BlushStyleId;
  expression?: AvatarExpression;
  pose?: AvatarPoseId;
  nailShape?: NailShapeId;
  makeupStyle?: MakeupStyle;
  faceAccent?: FaceAccent;
  nailStyle?: NailStyleId;
}

export type EquippedSlotValue = string | string[] | null;
export type EquippedSlots = Partial<Record<ItemCategory, EquippedSlotValue>>;

export interface OutfitPreset {
  id: string;
  name: string;
  savedAt: number;
  equipped: EquippedSlots;
  avatarLook: AvatarLook;
  equippedWigId: string;
  roomTheme: RoomThemeId;
  layerOrder?: ItemCategory[];
  styleTag?: string;
  isFavorite?: boolean;
}

export interface GearUpgrades {
  flashlight: number; // 0..4
  magnet: number; // 0..4
  cloth: number; // 0..4
  pin: number; // 0..4
}

export interface GameStats {
  boxesOpened: number;
  auctionsWon: number;
  auctionsEntered: number;
  vipDealsClosed: number;
  fleaBargains: number;
  runwayShows: number;
  totalCoinsEarned: number;
  appraisalsDone: number;
  duelsWon?: number;
  itemsEvolved?: number;
}

export type StudioLightingRig = 'daylight' | 'goldenHour' | 'runwayRim' | 'moonlit';

export type StudioStageEffect = 'none' | 'petals' | 'goldDust' | 'stardust' | 'mist';

export interface MagazineCoverEntry {
  id: string;
  masthead: 'VOGUE-RISE' | 'PIXEL CHIC';
  headline: string;
  subHeadline: string;
  issueLabel: string;
  challengeTitle: string;
  score: number;
  imageDataUrl: string;
  createdAt: number;
}

export interface SaveState {
  version: number;
  coins: number;
  prismGems: number; // Awarded by Style Battles & Codex Set Completions
  stitchVouchers: number; // Spent on Custom Dyes, Fabric Stamping & Item Evolution
  inventory: OwnedItem[];
  discoveredIds: string[];
  equipped: EquippedSlots;
  layerOrder?: ItemCategory[];
  customLayerOrderEnabled?: boolean; // Custom front-to-back wardrobe layer stacking order
  avatarLook: AvatarLook;
  roomTheme: RoomThemeId;
  lastFreeBinAt: number;
  lastRunwayAt: number;
  soundEnabled: boolean;
  gear: GearUpgrades;
  craftedRecipes: string[];
  stats: GameStats;
  // Progression & Boutique Systems
  pityStamps: number; // 0..6 Lucky Stamp Card toward Chase Radar (Guaranteed Epic/Mythic!)
  rankXp: number; // Style Showdown Rank Ladder XP
  decorUnlocked: string[]; // Purchased Fitting Room physical decor props
  clientOrderSeed: number; // Current Client Styling Order index
  clientStreak: number; // Consecutive completed Client Orders (free mystery box every 3rd!)
  ownedWigIds: string[]; // Purchased boutique wigs
  equippedWigId: string; // Currently worn wig ID
  seenLevel?: number; // Highest boutique level whose unlock celebration has been shown
  // Progressive 360° Avatar Studio State
  ownedBackdropIds?: RoomThemeId[];
  activeLightingRig?: StudioLightingRig;
  activeStageEffect?: StudioStageEffect;
  autoSpinEnabled?: boolean;
  // Deep Collector, Codex, Battle, Crafting, Magazine Covers & Stylist Commissions
  wishlistCatalogIds?: string[]; // Starred "Grails" for Grail Radar
  claimedCodexSetIds?: string[]; // Completed 5-piece Codex sets whose milestone reward + aura unlocked
  activeCodexAuraId?: string | null; // Equipped bonus Codex Set Aura
  unlockedFabricStamps?: FabricStampId[]; // Unlocked Fabric Stamper patterns
  unlockedRareDyes?: string[]; // Exclusive rare dye hexes won from 3-Star NPC Stylist Commissions
  battlePoints?: number; // Style Battle duel ladder rating
  claimedTrophyIds?: string[]; // Trophy items won from Style Battles
  outfitPresets?: (OutfitPreset | null)[]; // 4 Wardrobe Lookbook Save Slots
  magazineCovers?: MagazineCoverEntry[]; // Saved "Look of the Week" Faux Fashion Magazine Covers
  commissionIndex?: number; // Active NPC Stylist Commission rotation index
  // Brand Reputation VIP, 7-Day Daily Stamp Card & Achievement Trophy Wall
  dailyCheckInDay?: number; // 0..7 claimed days
  lastCheckInDate?: string; // YYYY-MM-DD local date string
  lastDailySpinDate?: string; // YYYY-MM-DD local date string for Daily Spin Wheel
  claimedAchievementIds?: string[];
  claimedBrandVipIds?: string[]; // Claimed VIP rewards e.g. 'nocturnal_lv2'
  // Vaulted Collection Museum Wings & Curator Rewards
  claimedMuseumWingMonths?: number[]; // Completed 12-item Monthly Wings (1..12)
  curatorFrameUnlocked?: boolean; // Exclusive Photo Studio "Curator's Crown" Frame
  // Incentivized Beauty & Hair Salon Ownership & Mastery Milestones
  ownedSalonItemIds?: string[];
  claimedSalonMilestoneIds?: string[];
  // Scarce Rechargeable Atelier Care Charges (Steam Press + Foil Finish)
  steamCharges?: number;
  lastSteamRechargeAt?: number;
  foilCharges?: number;
  lastFoilRechargeAt?: number;
  // Claimed Interactive Tutorial & Item-Improvement Incentive Quests
  claimedGuideQuestIds?: string[];
  // Maker Skills, Crafting Materials & Sunday Flea Loyalty
  makerSkills?: MakerSkillsState;
  threadButtons?: number;
  fleaLoyaltyStamps?: number; // 0..4 stamps -> free Mystery Dust Bag
  claimedSkillMilestones?: string[];
  // First-Open Intro, Custom Avatar Name & Interactive Tutorial
  avatarName?: string;
  onboardingCompleted?: boolean;
  // Curio Cabinet & Curated Collection Displays
  curioCabinetSlots?: (string | null)[];
  curioCabinetTheme?: CurioCabinetThemeId;
  curatedDisplays?: CuratedDisplayCollection[];
  activeCuratedDisplayId?: string;
  // Player-Owned Boutique Storefront (legacy save compatibility)
  storefront?: StorefrontState;
  // Dressing, Curation & Design Missions Progress
  claimedMissionIds?: string[];
  claimedStudioLevels?: number[];
  stylingBriefSeed?: number;
  completedStylingBriefs?: number;
  curationChallengeSeed?: number;
  completedCurationChallenges?: number;
  customDesignsCount?: number;
  customRestylesCount?: number;
  lastInspirationPackAt?: number;
  // Series Completion Grand Prizes, Duplicate Gameplay & Style Collection
  claimedSeriesGrandPrizeIds?: string[];
  claimedMiniSeriesGrandPrizeIds?: CollectionId[];
  unlockedHobbySeriesIds?: string[];
  duplicateFusionsCount?: number;
  duplicateSwapsCount?: number;
  dupTokenShards?: number;
  dupSwapShards?: number;
  dupTicketShards?: number;
  savedLooks?: OutfitPreset[];
  // Grandma Clara's Thrift Hunt, Surprise Arcade, Expanding Dollhouse & Visual Storyline
  arcadeTokens?: number;
  raffleTickets?: number;
  bingoWildStamps?: number;
  thriftBin?: ThriftBinSpot[];
  thriftBinFreeRestockDate?: string;
  thriftFindsCount?: number;
  thriftVaultFindsCount?: number;
  capsuleFreeCrankDate?: string;
  capsulesPoppedCount?: number;
  clawPlaysCount?: number;
  clawWinsCount?: number;
  clawPityCount?: number;
  raffleSpinsCount?: number;
  duplicatesRecycledCount?: number;
  ownedMiniatures?: OwnedMiniature[];
  discoveredMiniatureIds?: string[];
  dollhouse?: DollhouseState;
  bingoCard?: BingoCardState;
  claimedStoryChapterIds?: StoryChapterId[];
}

export type CurioCabinetThemeId = 'mahogany' | 'sakura' | 'ivory' | 'obsidian';

export type CuratedDisplayLayout = 'vitrine' | 'galleryWall' | 'pedestalSpotlight';

export interface CuratedDisplayMuseSnapshot {
  equipped: EquippedSlots;
  avatarLook: AvatarLook;
  equippedWigId: string;
  roomTheme: RoomThemeId;
  capturedAt: number;
}

export interface CuratedDisplayCollection {
  id: string;
  title: string;
  subtitle: string;
  theme: CurioCabinetThemeId;
  layout: CuratedDisplayLayout;
  slots: (string | null)[]; // 12 curated slots
  museSnapshot?: CuratedDisplayMuseSnapshot | null;
  createdAt: number;
}

export type StorefrontThemeId =
  | 'roseVelvet'
  | 'sageApothecary'
  | 'midnightStar'
  | 'warmPatisserie';

export interface StorefrontListing {
  slotIndex: number; // 0..7
  instanceId: string;
  askingPrice: number;
  listedAt: number;
}

export interface StorefrontSaleRecord {
  id: string;
  catalogId: string;
  itemName: string;
  buyerName: string;
  buyerCharacter: string;
  soldPrice: number;
  fairValue: number;
  soldAt: number;
}

export interface StorefrontState {
  shopName: string;
  theme: StorefrontThemeId;
  listings: (StorefrontListing | null)[]; // 8 sales rack pedestals
  totalSalesCount: number;
  totalRevenueCoins: number;
  recentSales: StorefrontSaleRecord[];
  featuredDisplayId?: string | null;
}

// ============================================================================
// THRIFT HUNT, CAPSULE MINIATURES, DOLLHOUSE, BINGO & STORYLINE TYPES
// ============================================================================

export type MiniatureCategory =
  | 'furniture'
  | 'tinyBrands'
  | 'botanical'
  | 'lighting'
  | 'boutique'
  | 'vintageTech';

export type MiniatureFinish = 'standard' | 'flocked' | 'glow' | 'gold';

export type MiniatureSurface = 'floor' | 'shelf' | 'wall' | 'table';

export interface MiniatureCatalogItem {
  id: string;
  name: string;
  category: MiniatureCategory;
  seriesId: CollectionId;
  rarity: Rarity;
  surface: MiniatureSurface;
  accentHex: string;
  secondaryHex: string;
  cozyPoints: number;
  iconKind: string;
  roomAffinity: DollhouseRoomId;
}

export interface OwnedMiniature {
  instanceId: string;
  miniId: string;
  finish: MiniatureFinish;
  cardVariant?: CardVariant;
  serialNumber?: number;
  isFirstEdition?: boolean;
  slabGrade?: number;
  acquiredAt: number;
  source: 'capsule' | 'claw' | 'raffle' | 'story' | 'starter';
}

export type DollhouseRoomId =
  | 'starterLoft'
  | 'patisserieKitchen'
  | 'boutiqueCloset'
  | 'botanicalConservatory'
  | 'vinylLounge'
  | 'rooftopTerrace';

export type DollhouseLighting = 'morning' | 'golden' | 'cozyLamp' | 'starlight';

export interface PlacedMiniature {
  instanceId: string;
  miniId: string;
  finish: MiniatureFinish;
  xPct: number; // 8..92
  yPct: number; // 14..88
  flipped?: boolean;
  scale?: 'sm' | 'md' | 'lg';
  zIndex: number;
}

export interface DollhouseRoomState {
  roomId: DollhouseRoomId;
  wallpaperId: string;
  floorId: string;
  lighting: DollhouseLighting;
  placed: PlacedMiniature[];
}

export interface DollhouseState {
  unlockedRoomIds: DollhouseRoomId[];
  activeRoomId: DollhouseRoomId;
  rooms: Record<DollhouseRoomId, DollhouseRoomState>;
}

export type ThriftTagTier = 'paper' | 'satin' | 'waxSeal';

export interface ThriftBinSpot {
  id: string;
  catalogId: string;
  xPct: number;
  yPct: number;
  rotDeg: number;
  depth: number; // 0 = uncovered ready to inspect, 1..2 = buried
  tagTier: ThriftTagTier;
  swatchHex: string;
  accentHex: string;
  excavated: boolean;
  provenanceNote: string;
  provenanceYear: string;
}

export type BingoGoalKind =
  | 'thriftDig'
  | 'capsulePop'
  | 'clawPlay'
  | 'dollhousePlace'
  | 'recycleDup'
  | 'vaultFind'
  | 'saveLook'
  | 'raffleSpin';

export interface BingoTile {
  id: string;
  kind: BingoGoalKind;
  shortLabel: string;
  target: number;
  progress: number;
  stamped: boolean;
  wildStamped?: boolean;
}

export interface BingoCardState {
  seed: number;
  tiles: BingoTile[]; // 16 tiles (4x4)
  claimedLineIds: string[];
  blackoutClaimed: boolean;
  blackoutsCompleted: number;
}

export type StoryChapterId =
  | 'ch1_shutters'
  | 'ch2_crank'
  | 'ch3_claw'
  | 'ch4_wax'
  | 'ch5_midnight'
  | 'ch6_heirloom';

