import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Crown,
  Download,
  Gem,
  Heart,
  Loader2,
  Play,
  RotateCw,
  Shirt,
  Sparkles,
  Star,
  Sun,
  Swords,
  Ticket,
  Trophy,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { getAllEquippedIdSet } from '../game/itemEngine';
import {
  ACHIEVEMENT_TROPHIES,
  computeBrandAffinity,
  DAILY_STAMP_REWARDS,
  evaluateStyleBattleOutfit,
  evaluateStylistCommission,
  FASHION_BATTLE_RANKS,
  FASHION_BRANDS,
  generateRivalDuelOutfit,
  getFashionBattleRank,
  STYLE_CHALLENGES,
  StyleChallengeDef,
  STYLIST_COMMISSIONS,
} from '../game/fashionSystems';
import { getItemCraftBonus } from '../game/makerSkillsEngine';
import {
  AvatarLook,
  EquippedSlots,
  ItemCategory,
  MagazineCoverEntry,
  OwnedItem,
} from '../game/types';
import { soundEngine } from '../game/soundEngine';
import { Avatar3DStageHandle } from './Avatar3DStage';
import { HighrisePaperDoll } from './HighrisePaperDoll';
import type { HighriseAngle } from '../services/avatarArtService';
import { CharacterPortrait } from './CharacterPortraits';
import { ItemIllustration } from './ItemIllustration';
import { useDisplayPrefs } from '../context/DisplayPrefsContext';

interface RunwayHubViewProps {
  coins: number;
  prismGems: number;
  stitchVouchers: number;
  inventory: OwnedItem[];
  discoveredIds: string[];
  equipped: EquippedSlots;
  equippedWigId?: string;
  layerOrder?: ItemCategory[];
  activeCodexAuraId?: string | null;
  avatarLook: AvatarLook;
  battlePoints: number;
  claimedTrophyIds: string[];
  magazineCovers: MagazineCoverEntry[];
  commissionIndex: number;
  dailyCheckInDay: number;
  lastCheckInDate: string;
  claimedAchievementIds: string[];
  claimedBrandVipIds: string[];
  stats: {
    boxesOpened: number;
    fleaAndVipDeals: number;
    duelsWon: number;
    cabinetDisplayedCount: number;
  };
  avatarStageRef: React.RefObject<Avatar3DStageHandle | null>;
  onCompleteStyleBattle: (result: {
    challenge: StyleChallengeDef;
    won: boolean;
    playerScore: number;
    rivalScore: number;
    pointsEarned: number;
    gemsEarned: number;
    coinsEarned: number;
    vouchersEarned: number;
    grantTrophy: boolean;
  }) => void;
  onSaveMagazineCover: (cover: MagazineCoverEntry) => void;
  onCompleteCommission: (result: {
    stars: 0 | 1 | 2 | 3;
    coinsEarned: number;
    vouchersEarned: number;
  }) => void;
  onClaimBrandVip: (
    rewardId: string,
    kind: 'lip' | 'hair' | 'aura' | 'vouchers',
    value: string
  ) => void;
  onClaimDailyStamp: (dayIndex: number) => void;
  onClaimAchievement: (achievementId: string) => void;
  onCompleteCatwalkWalk?: (result: {
    coinsEarned: number;
    creativeXp: number;
    boutiqueXp: number;
    score: number;
    hadHandmadeBonus: boolean;
  }) => void;
  onAdjustLookInCloset?: () => void;
}

interface JudgeApiResponse {
  reviewHeadline: string;
  magazineReview: string;
  standoutPiece: string;
  coverHeadline: string;
  coverSubHeadline: string;
  editorialBonus: number;
}

type SpotlightMood = 'champagne' | 'roseGold' | 'velvet' | 'moonlight';

const SPOTLIGHT_MOODS: { id: SpotlightMood; label: string; tint: string; beam: string }[] = [
  {
    id: 'champagne',
    label: 'Champagne',
    tint: 'rgba(255, 232, 185, 0.22)',
    beam: 'linear-gradient(180deg, rgba(255,244,214,0.42) 0%, rgba(255,244,214,0) 78%)',
  },
  {
    id: 'roseGold',
    label: 'Rose Gold',
    tint: 'rgba(244, 152, 184, 0.24)',
    beam: 'linear-gradient(180deg, rgba(249,168,212,0.44) 0%, rgba(249,168,212,0) 78%)',
  },
  {
    id: 'velvet',
    label: 'Velvet Noir',
    tint: 'rgba(167, 139, 250, 0.24)',
    beam: 'linear-gradient(180deg, rgba(196,181,253,0.44) 0%, rgba(196,181,253,0) 78%)',
  },
  {
    id: 'moonlight',
    label: 'Moonlight',
    tint: 'rgba(125, 211, 252, 0.22)',
    beam: 'linear-gradient(180deg, rgba(186,230,253,0.44) 0%, rgba(186,230,253,0) 78%)',
  },
];

const TWIRL_ANGLES: HighriseAngle[] = ['threeQuarter', 'front', 'side', 'back', 'threeQuarter'];

export const RunwayHubView: React.FC<RunwayHubViewProps> = ({
  prismGems,
  stitchVouchers,
  inventory,
  discoveredIds,
  equipped,
  equippedWigId = 'classic_lob',
  layerOrder,
  activeCodexAuraId,
  avatarLook,
  battlePoints,
  claimedTrophyIds,
  magazineCovers,
  commissionIndex,
  dailyCheckInDay,
  lastCheckInDate,
  claimedAchievementIds,
  claimedBrandVipIds,
  stats,
  avatarStageRef,
  onCompleteStyleBattle,
  onSaveMagazineCover,
  onCompleteCommission,
  onClaimBrandVip,
  onClaimDailyStamp,
  onClaimAchievement,
  onCompleteCatwalkWalk,
  onAdjustLookInCloset,
}) => {
  const { showDetailText } = useDisplayPrefs();
  const [subTab, setSubTab] = useState<'catwalk' | 'battles' | 'commissions' | 'brands' | 'daily'>('catwalk');
  const [selectedChallengeIdx, setSelectedChallengeIdx] = useState(0);
  const [duelSeed, setDuelSeed] = useState(1);
  const [isJudging, setIsJudging] = useState(false);

  // ---- INTERACTIVE CATWALK STAGE STATE ----
  const [catwalkPhase, setCatwalkPhase] = useState<'idle' | 'walking' | 'posing' | 'scored'>('idle');
  const [dollAngle, setDollAngle] = useState<HighriseAngle>('threeQuarter');
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [poseTilt, setPoseTilt] = useState(0);
  const [flashActive, setFlashActive] = useState(false);
  const [cheers, setCheers] = useState<{ id: number; left: number; kind: 'heart' | 'sparkle' }[]>([]);
  const [judgeScores, setJudgeScores] = useState<{
    theme: number;
    craft: number;
    flair: number;
    coins: number;
    creativeXp: number;
    hadHandmade: boolean;
  } | null>(null);
  const [snapToast, setSnapToast] = useState<string | null>(null);
  const catwalkSvgRef = useRef<SVGSVGElement | null>(null);
  const twirlTimerRef = useRef<number | null>(null);

  const [duelOutcome, setDuelOutcome] = useState<{
    won: boolean;
    playerScore: number;
    rivalScore: number;
    rivalItems: ReturnType<typeof generateRivalDuelOutfit>['items'];
    review: JudgeApiResponse;
    challenge: StyleChallengeDef;
    snapshotUrl: string | null;
    gemsEarned: number;
    coinsEarned: number;
    vouchersEarned: number;
    wonTrophy: boolean;
  } | null>(null);
  const [coverMasthead, setCoverMasthead] = useState<'VOGUE-RISE' | 'PIXEL CHIC'>('VOGUE-RISE');
  const [coverSavedToast, setCoverSavedToast] = useState(false);

  const [isSubmittingCommission, setIsSubmittingCommission] = useState(false);
  const [commissionFeedback, setCommissionFeedback] = useState<{
    stars: number;
    clientQuote: string;
    coinsEarned: number;
    vouchersEarned: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (twirlTimerRef.current) window.clearTimeout(twirlTimerRef.current);
    };
  }, []);

  const activeChallenge = STYLE_CHALLENGES[selectedChallengeIdx] ?? STYLE_CHALLENGES[0];
  const rankInfo = useMemo(() => getFashionBattleRank(battlePoints), [battlePoints]);
  const liveBreakdown = useMemo(
    () => evaluateStyleBattleOutfit(activeChallenge, equipped, inventory, avatarLook),
    [activeChallenge, equipped, inventory, avatarLook]
  );

  // Detect Handmade Original bonus from equipped mended/trimmed/dyed/signed pieces
  const equippedHandmadeCount = useMemo(() => {
    const ids = getAllEquippedIdSet(equipped);
    let count = 0;
    for (const it of inventory) {
      if (!ids.has(it.instanceId)) continue;
      if (getItemCraftBonus(it).isArtisanal) count++;
    }
    return count;
  }, [equipped, inventory]);

  const activeCommission =
    STYLIST_COMMISSIONS[commissionIndex % STYLIST_COMMISSIONS.length] ?? STYLIST_COMMISSIONS[0];
  const commissionEval = useMemo(
    () => evaluateStylistCommission(activeCommission, equipped, inventory, avatarLook),
    [activeCommission, equipped, inventory, avatarLook]
  );

  const todayStr = new Date().toISOString().slice(0, 10);
  const alreadyCheckedInToday = lastCheckInDate === todayStr;
  const nextClaimDayIndex = Math.min(6, dailyCheckInDay % 7);

  const spotlight = SPOTLIGHT_MOODS[spotlightIdx] ?? SPOTLIGHT_MOODS[0];

  const triggerCameraFlashAndCheers = () => {
    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 260);
    const batch = Array.from({ length: 6 }, (_, i) => ({
      id: Date.now() + i,
      left: 12 + Math.random() * 76,
      kind: (i % 2 === 0 ? 'heart' : 'sparkle') as 'heart' | 'sparkle',
    }));
    setCheers(batch);
    window.setTimeout(() => setCheers([]), 1500);
  };

  const handleWalkCatwalk = () => {
    if (catwalkPhase === 'walking') return;
    soundEngine.playPop();
    setJudgeScores(null);
    setCatwalkPhase('walking');
    setDollAngle('front');
    setPoseTilt(0);

    window.setTimeout(() => {
      setCatwalkPhase('posing');
      setDollAngle('threeQuarter');
      setPoseTilt(-3);
      triggerCameraFlashAndCheers();
      soundEngine.playReveal(equippedHandmadeCount > 0 ? 'epic' : 'rare');

      const themeScore = Math.max(5, Math.min(10, Math.round(liveBreakdown.totalScore / 10)));
      const craftScore = Math.min(
        10,
        5 + Math.min(3, equippedHandmadeCount * 2) + (liveBreakdown.craftBonus > 0 ? 2 : 0)
      );
      const flairScore = Math.max(
        6,
        Math.min(10, Math.round((liveBreakdown.layerScore + liveBreakdown.rarityScore) / 5) + 4)
      );
      const avg100 = Math.round(((themeScore + craftScore + flairScore) / 30) * 100);
      const hadHandmade = equippedHandmadeCount > 0;
      const baseCoins = Math.max(25, Math.round(32 + avg100 * 0.55));
      const coinsEarned = hadHandmade ? Math.round(baseCoins * 1.2) : baseCoins;
      const creativeXp = hadHandmade ? 34 : 24;
      const boutiqueXp = 28;

      setJudgeScores({
        theme: themeScore,
        craft: craftScore,
        flair: flairScore,
        coins: coinsEarned,
        creativeXp,
        hadHandmade,
      });
      setCatwalkPhase('scored');

      onCompleteCatwalkWalk?.({
        coinsEarned,
        creativeXp,
        boutiqueXp,
        score: avg100,
        hadHandmadeBonus: hadHandmade,
      });
    }, 1050);
  };

  const handleStrikePose = () => {
    soundEngine.playPop();
    setPoseTilt((prev) => (prev === 0 ? -4 : prev < 0 ? 4 : 0));
    setDollAngle((prev) => (prev === 'threeQuarter' ? 'front' : 'threeQuarter'));
    triggerCameraFlashAndCheers();
  };

  const handleTwirl360 = () => {
    soundEngine.playPop();
    let idx = 0;
    const step = () => {
      setDollAngle(TWIRL_ANGLES[idx]);
      idx++;
      if (idx < TWIRL_ANGLES.length) {
        twirlTimerRef.current = window.setTimeout(step, 260);
      }
    };
    step();
  };

  const handleCycleSpotlight = () => {
    soundEngine.playClick();
    setSpotlightIdx((i) => (i + 1) % SPOTLIGHT_MOODS.length);
  };

  const handleSnapCatwalkCover = () => {
    triggerCameraFlashAndCheers();
    soundEngine.playCoin();
    const snap = avatarStageRef.current?.captureSnapshot() ?? '';
    const score = judgeScores
      ? Math.round(((judgeScores.theme + judgeScores.craft + judgeScores.flair) / 30) * 100)
      : Math.max(72, liveBreakdown.totalScore);
    const entry: MagazineCoverEntry = {
      id: `cov_${Date.now().toString(36)}`,
      masthead: coverMasthead,
      headline: `${activeChallenge.title.toUpperCase()} RUNWAY ICON`,
      subHeadline:
        equippedHandmadeCount > 0
          ? 'Handcrafted Atelier Original · Live Catwalk Edition'
          : 'Live Catwalk Edition · Curio & Crate',
      issueLabel: `ISSUE #${String(magazineCovers.length + 1).padStart(2, '0')}`,
      challengeTitle: activeChallenge.title,
      score,
      imageDataUrl: snap,
      createdAt: Date.now(),
    };
    onSaveMagazineCover(entry);
    setSnapToast('Saved Cover to Gallery!');
    window.setTimeout(() => setSnapToast(null), 2600);
  };

  const handleEnterDuel = async () => {
    if (isJudging) return;
    setIsJudging(true);
    setCoverSavedToast(false);
    soundEngine.playPop();

    const rival = generateRivalDuelOutfit(activeChallenge, duelSeed + battlePoints);
    const snapshotUrl = avatarStageRef.current?.captureSnapshot() ?? null;

    let review: JudgeApiResponse = {
      reviewHeadline: `${activeChallenge.title} Runway Triumph`,
      magazineReview:
        'Effortless silhouette balance and high-fashion texture play. Straight off a Parisian boutique editorial spread.',
      standoutPiece: liveBreakdown.wornDescriptions[0] ?? 'Layered Boutique Silhouette',
      coverHeadline: `${activeChallenge.title.toUpperCase()} TAKES OVER THE RUNWAY!`,
      coverSubHeadline: 'Exclusive Look of the Week · Collector Edition',
      editorialBonus: 4,
    };

    try {
      const resp = await fetch('/api/style-battle/judge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeTitle: activeChallenge.title,
          challengeBrief: activeChallenge.brief,
          requiredTags: activeChallenge.requiredTags,
          wornItems: liveBreakdown.wornDescriptions,
          baseScore: liveBreakdown.totalScore,
          rivalName: activeChallenge.rivalName,
          rivalScore: rival.score,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as Partial<JudgeApiResponse>;
        if (data.magazineReview && data.coverHeadline) {
          review = {
            reviewHeadline: data.reviewHeadline ?? review.reviewHeadline,
            magazineReview: data.magazineReview,
            standoutPiece: data.standoutPiece ?? review.standoutPiece,
            coverHeadline: data.coverHeadline,
            coverSubHeadline: data.coverSubHeadline ?? review.coverSubHeadline,
            editorialBonus:
              typeof data.editorialBonus === 'number'
                ? Math.max(0, Math.min(8, Math.round(data.editorialBonus)))
                : 4,
          };
        }
      }
    } catch {
      // Fall back smoothly
    }

    const handmadeBonus = equippedHandmadeCount > 0 ? 6 : 0;
    const finalPlayerScore = Math.min(100, liveBreakdown.totalScore + review.editorialBonus + handmadeBonus);
    const won = finalPlayerScore >= rival.score;
    const rankGemBonus = battlePoints >= 650 ? activeChallenge.rewardGems : battlePoints >= 120 ? 2 : 0;
    const rankVoucherBonus = battlePoints >= 320 ? 1 : 0;
    const gemsEarned = won ? activeChallenge.rewardGems + rankGemBonus : Math.max(3, Math.round(activeChallenge.rewardGems * 0.3));
    const coinsEarned = won ? activeChallenge.rewardCoins : Math.round(activeChallenge.rewardCoins * 0.4);
    const vouchersEarned = won ? activeChallenge.rewardVouchers + rankVoucherBonus : 1;
    const pointsEarned = won ? 45 : 15;
    const wonTrophy = won && !claimedTrophyIds.includes(activeChallenge.id);

    if (won) soundEngine.playReveal('epic');
    else soundEngine.playClick();

    onCompleteStyleBattle({
      challenge: activeChallenge,
      won,
      playerScore: finalPlayerScore,
      rivalScore: rival.score,
      pointsEarned,
      gemsEarned,
      coinsEarned,
      vouchersEarned,
      grantTrophy: wonTrophy,
    });

    setDuelOutcome({
      won,
      playerScore: finalPlayerScore,
      rivalScore: rival.score,
      rivalItems: rival.items,
      review,
      challenge: activeChallenge,
      snapshotUrl,
      gemsEarned,
      coinsEarned,
      vouchersEarned,
      wonTrophy,
    });
    setDuelSeed((s) => s + 1);
    setIsJudging(false);
  };

  const handleSaveCover = () => {
    if (!duelOutcome) return;
    const snap = duelOutcome.snapshotUrl ?? avatarStageRef.current?.captureSnapshot() ?? '';
    const entry: MagazineCoverEntry = {
      id: `cov_${Date.now().toString(36)}`,
      masthead: coverMasthead,
      headline: duelOutcome.review.coverHeadline,
      subHeadline: duelOutcome.review.coverSubHeadline,
      issueLabel: `ISSUE #${String(magazineCovers.length + 1).padStart(2, '0')}`,
      challengeTitle: duelOutcome.challenge.title,
      score: duelOutcome.playerScore,
      imageDataUrl: snap,
      createdAt: Date.now(),
    };
    soundEngine.playPop();
    onSaveMagazineCover(entry);
    setCoverSavedToast(true);
  };

  const handleDownloadCoverPng = (cover: {
    masthead: string;
    headline: string;
    subHeadline: string;
    issueLabel: string;
    score: number;
    imageDataUrl: string;
  }) => {
    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 1020;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 760, 1020);
    grad.addColorStop(0, '#1B1424');
    grad.addColorStop(0.5, '#331F3F');
    grad.addColorStop(1, '#140E1C');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 760, 1020);

    ctx.strokeStyle = '#D4A853';
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, 720, 980);

    ctx.fillStyle = '#F9E5B4';
    ctx.font = '900 72px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(cover.masthead, 380, 118);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText(`${cover.issueLabel}  ·  RUNWAY SCORE ${cover.score}/100`, 380, 154);

    const finalize = () => {
      ctx.fillStyle = 'rgba(15,12,24,0.82)';
      ctx.fillRect(40, 790, 680, 180);
      ctx.strokeStyle = '#D4A853';
      ctx.lineWidth = 2;
      ctx.strokeRect(40, 790, 680, 180);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cover.headline.slice(0, 42), 380, 855);
      ctx.fillStyle = '#F9E5B4';
      ctx.font = '600 19px system-ui, sans-serif';
      ctx.fillText(cover.subHeadline.slice(0, 56), 380, 905);

      const link = document.createElement('a');
      link.download = `${cover.masthead.toLowerCase().replace(/\s+/g, '-')}-cover.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };

    if (cover.imageDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 110, 180, 540, 600);
        finalize();
      };
      img.onerror = finalize;
      img.src = cover.imageDataUrl;
    } else {
      finalize();
    }
  };

  const handleSubmitCommission = async () => {
    if (isSubmittingCommission) return;
    setIsSubmittingCommission(true);
    soundEngine.playPop();

    let clientQuote =
      commissionEval.stars === 3
        ? 'Obsessed! Pure 3-star perfection — here is your full boutique commission payout!'
        : commissionEval.stars === 2
          ? 'Super cute styling! Almost every box checked.'
          : 'Not quite my brief yet — try matching more tags!';

    try {
      const resp = await fetch('/api/stylist-commission/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: activeCommission.clientName,
          clientRole: activeCommission.clientRole,
          requestQuote: activeCommission.requestQuote,
          stars: commissionEval.stars,
          forbiddenViolation: commissionEval.forbiddenViolation,
          wornSummary: liveBreakdown.wornDescriptions.join(', '),
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { reaction?: string };
        if (data.reaction) clientQuote = data.reaction;
      }
    } catch {
      // Fallback quote ready
    }

    const mult = commissionEval.stars === 3 ? 1 : commissionEval.stars === 2 ? 0.65 : commissionEval.stars === 1 ? 0.3 : 0.1;
    const coinsEarned = Math.round(activeCommission.rewardCoins * mult);
    const vouchersEarned = commissionEval.stars >= 2 ? activeCommission.rewardVouchers : 0;

    if (commissionEval.stars === 3) soundEngine.playReveal('epic');
    else soundEngine.playCoin();

    onCompleteCommission({
      stars: commissionEval.stars,
      coinsEarned,
      vouchersEarned,
    });

    setCommissionFeedback({
      stars: commissionEval.stars,
      clientQuote,
      coinsEarned,
      vouchersEarned,
    });
    setIsSubmittingCommission(false);
  };

  return (
    <div className="space-y-3">
      {/* FLAT HAIRLINE RUNWAY HEADER + UNDERLINE SUB-TABS */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-1.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {(
            [
              { id: 'catwalk', label: 'Catwalk', icon: <Play className="h-3.5 w-3.5" /> },
              { id: 'battles', label: 'Duels', icon: <Swords className="h-3.5 w-3.5" /> },
              { id: 'commissions', label: 'Clients', icon: <UserCheck className="h-3.5 w-3.5" /> },
              { id: 'brands', label: 'Brands', icon: <Crown className="h-3.5 w-3.5" /> },
              { id: 'daily', label: 'Daily', icon: <CalendarCheck className="h-3.5 w-3.5" /> },
            ] as const
          ).map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSubTab(t.id);
                }}
                className={`relative flex items-center gap-1 pb-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'text-[var(--text-ink)] border-b-2 border-[var(--accent)] -mb-[7px]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <span
          className="rounded px-2 py-0.5 font-mono-num text-[10px] font-bold text-white"
          style={{ backgroundColor: rankInfo.current.color }}
        >
          {rankInfo.current.title} · {battlePoints}
        </span>
      </div>

      {/* ==================================================================== */}
      {/* SUBTAB 0: INTERACTIVE VISUAL COUTURE CATWALK STAGE                   */}
      {/* ==================================================================== */}
      {subTab === 'catwalk' && (
        <div className="space-y-3">
          {/* Theme Picker Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {STYLE_CHALLENGES.slice(0, 4).map((ch, idx) => {
                const active = idx === selectedChallengeIdx;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedChallengeIdx(idx);
                      setJudgeScores(null);
                    }}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                      active
                        ? 'bg-[var(--text-ink)] text-[var(--bg-card)]'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: ch.accentColor }}
                    />
                    <span>{ch.title}</span>
                  </button>
                );
              })}
            </div>

            {onAdjustLookInCloset && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onAdjustLookInCloset();
                }}
                className="flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-bold text-[var(--text-ink)] hover:border-[var(--accent)]"
              >
                <Shirt className="h-3.5 w-3.5" />
                <span>Closet</span>
              </button>
            )}
          </div>

          {/* LIVE INTERACTIVE RUNWAY STAGE */}
          <section className="relative overflow-hidden rounded-[24px] border border-[var(--border-hairline)] bg-[#140F16] shadow-xl">
            {/* Parisian Haute Couture Hall Backdrop */}
            <div className="relative min-h-[430px] sm:min-h-[470px] w-full overflow-hidden">
              <img
                src="/src/assets/images/runway_stage_backdrop_1796531331032.jpg"
                alt="Parisian haute couture illuminated catwalk stage"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover object-center opacity-92"
              />
              {/* Atmospheric Lighting Mood Tint */}
              <div
                className="pointer-events-none absolute inset-0 transition-all duration-500"
                style={{ backgroundColor: spotlight.tint }}
              />
              {/* Overhead Spotlight Cone */}
              <div
                className="pointer-events-none absolute inset-x-1/4 top-0 h-full transition-all duration-500"
                style={{
                  background: spotlight.beam,
                  clipPath: 'polygon(30% 0%, 70% 0%, 100% 100%, 0% 100%)',
                }}
              />
              {/* Camera Flash Overlay */}
              {flashActive && (
                <div className="pointer-events-none absolute inset-0 z-30 bg-white/55 transition-opacity duration-200" />
              )}

              {/* Top Stage HUD: Theme + Readiness + Handmade Bonus */}
              <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 p-3.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-white shadow-xs"
                    style={{ backgroundColor: activeChallenge.accentColor }}
                  >
                    {activeChallenge.title}
                  </span>
                  <span className="rounded-lg bg-black/55 px-2.5 py-1 font-mono-num text-[11px] font-bold text-white backdrop-blur-xs">
                    Readiness {liveBreakdown.totalScore}%
                  </span>
                  {equippedHandmadeCount > 0 && (
                    <span className="rounded-lg bg-violet-600/85 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                      ✦ Handmade +20%
                    </span>
                  )}
                </div>

                <span className="rounded-lg bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-white/90 backdrop-blur-xs">
                  {spotlight.label} Rig
                </span>
              </div>

              {/* Floating Audience Cheers */}
              <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
                {cheers.map((c) => (
                  <div
                    key={c.id}
                    className="animate-float-gentle absolute bottom-16 text-violet-300 drop-shadow-md"
                    style={{ left: `${c.left}%` }}
                  >
                    {c.kind === 'heart' ? (
                      <Heart className="h-5 w-5 fill-violet-400 text-violet-200" />
                    ) : (
                      <Sparkles className="h-5 w-5 text-amber-200" />
                    )}
                  </div>
                ))}
              </div>

              {/* LIVE DRESSED PAPERDOLL ON THE PERSPECTIVE CATWALK */}
              <div className="relative z-10 flex h-[320px] sm:h-[360px] flex-col items-center justify-end pb-4">
                <div
                  data-true-color="true"
                  className="item-true-color relative transition-all duration-1000 ease-out"
                  style={{
                    transform:
                      catwalkPhase === 'walking'
                        ? 'translateY(-36px) scale(0.84)'
                        : `translateY(0px) scale(1.06) rotate(${poseTilt}deg)`,
                  }}
                >
                  <div className="h-[275px] w-[275px] sm:h-[310px] sm:w-[310px]">
                    <HighrisePaperDoll
                      svgRef={catwalkSvgRef}
                      look={avatarLook}
                      equipped={equipped}
                      inventory={inventory}
                      equippedWigId={equippedWigId}
                      angle={dollAngle}
                      layerOrder={layerOrder}
                      activeCodexAuraId={activeCodexAuraId}
                    />
                  </div>
                  {/* Soft Runway Floor Reflection Pool */}
                  <div className="mx-auto -mt-3 h-4 w-28 rounded-full bg-white/30 blur-md" />
                </div>
              </div>

              {/* LIVE 3-JUDGE SCORE PADDLES */}
              {judgeScores && (
                <div className="relative z-20 mx-3 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/20 bg-black/68 px-4 py-2.5 text-white backdrop-blur-md">
                  <div className="flex items-center gap-3 sm:gap-5">
                    {[
                      { char: 'baronessVinyl' as const, label: 'Theme', val: judgeScores.theme },
                      { char: 'countessCurio' as const, label: 'Craft', val: judgeScores.craft },
                      { char: 'drRetro' as const, label: 'Flair', val: judgeScores.flair },
                    ].map((j) => (
                      <div key={j.label} className="flex items-center gap-2">
                        <CharacterPortrait character={j.char} size={36} mood="excited" />
                        <div>
                          <span className="block text-[9px] font-bold uppercase tracking-wider text-white/70">
                            {j.label}
                          </span>
                          <span className="font-mono-num text-base font-black text-amber-300">
                            {j.val}/10
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 font-mono-num text-xs font-bold">
                    <span className="rounded-lg bg-amber-400/20 px-2.5 py-1 text-amber-200">
                      +{judgeScores.coins}c
                    </span>
                    <span className="rounded-lg bg-sky-400/20 px-2.5 py-1 text-sky-200">
                      +{judgeScores.creativeXp} Styling XP
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* ON-STAGE ICON-LED INTERACTIVE CONTROLS */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#1B141E] px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={catwalkPhase === 'walking'}
                  onClick={handleWalkCatwalk}
                  className="btn-boutique-primary px-4 py-2 text-xs"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{catwalkPhase === 'walking' ? 'Walking...' : 'Walk Catwalk'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleStrikePose}
                  className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  <span>Pose</span>
                </button>
                <button
                  type="button"
                  onClick={handleTwirl360}
                  className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20"
                >
                  <RotateCw className="h-3.5 w-3.5 text-sky-300" />
                  <span>360°</span>
                </button>
                <button
                  type="button"
                  onClick={handleCycleSpotlight}
                  className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20"
                >
                  <Sun className="h-3.5 w-3.5 text-violet-300" />
                  <span>Lights</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleSnapCatwalkCover}
                className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-[#1A1418] hover:brightness-105"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>{snapToast ?? 'Snap Cover'}</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUBTAB 1: STYLE BATTLES & MAGAZINE COVERS                            */}
      {/* ==================================================================== */}
      {subTab === 'battles' && (
        <div className="space-y-4">
          {/* Fashion Rank Ladder Strip */}
          <div className="cartoon-card p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-display font-bold text-[var(--text-ink)]">
                Rank Ladder · {rankInfo.current.perk}
              </span>
              <div className="flex items-center gap-3 font-mono-num font-bold text-[var(--text-muted)]">
                <span className="flex items-center gap-1 text-purple-600 dark:text-purple-300">
                  <Gem className="h-3.5 w-3.5" />
                  {prismGems}
                </span>
                <span className="flex items-center gap-1 text-[var(--accent)]">
                  <Ticket className="h-3.5 w-3.5" />
                  {stitchVouchers}
                </span>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {FASHION_BATTLE_RANKS.map((tier) => {
                const reached = battlePoints >= tier.minPoints;
                return (
                  <div
                    key={tier.id}
                    className={`rounded-xl border px-2 py-1.5 text-center ${
                      reached
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-panel)] opacity-60'
                    }`}
                  >
                    <span
                      className="block font-display text-[11px] font-bold"
                      style={{ color: tier.color }}
                    >
                      {tier.title}
                    </span>
                    <span className="font-mono-num text-[9px] font-bold text-[var(--text-muted)]">
                      {tier.minPoints}+
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rotating Runway Challenge Prompts */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STYLE_CHALLENGES.map((ch, idx) => {
              const active = idx === selectedChallengeIdx;
              const hasTrophy = claimedTrophyIds.includes(ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedChallengeIdx(idx);
                    setDuelOutcome(null);
                  }}
                  className={`rounded-2xl border p-2.5 text-left transition-all ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-xs'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--accent)]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: ch.accentColor }}
                    />
                    {hasTrophy && <Trophy className="h-3.5 w-3.5 text-amber-500" />}
                  </div>
                  <p className="font-display mt-1 text-xs font-bold text-[var(--text-ink)]">
                    {ch.title}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                    {ch.requiredTags.join(' · ')}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Runway Challenge Brief */}
          <section className="cartoon-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span
                  className="inline-block rounded-md px-2 py-0.5 text-[10px] font-bold uppercase text-white"
                  style={{ backgroundColor: activeChallenge.accentColor }}
                >
                  vs. {activeChallenge.rivalName}
                </span>
                <h3 className="font-display mt-1 text-lg font-bold text-[var(--text-ink)]">
                  {activeChallenge.title}
                </h3>
                {showDetailText && (
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">{activeChallenge.brief}</p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {activeChallenge.requiredTags.map((tag) => {
                    const hit = liveBreakdown.matchedTags.includes(tag);
                    return (
                      <span
                        key={tag}
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          hit
                            ? 'bg-emerald-500/15 text-[var(--success)]'
                            : 'bg-[var(--bg-soft)] text-[var(--text-muted)]'
                        }`}
                      >
                        {hit ? '✓' : '○'} {tag}
                      </span>
                    );
                  })}
                  {equippedHandmadeCount > 0 && (
                    <span className="rounded-lg bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                      ✦ Handmade +6
                    </span>
                  )}
                </div>
              </div>

              <div className="w-full sm:w-44 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3 text-center">
                <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Score Est.</p>
                <p className="font-mono-num mt-0.5 text-2xl font-extrabold text-[var(--text-ink)]">
                  {liveBreakdown.totalScore}
                  <span className="text-xs font-bold text-[var(--text-muted)]">/100</span>
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
              <div className="text-xs font-semibold text-[var(--text-muted)]">
                Win: <strong className="text-purple-600 dark:text-purple-300">+{activeChallenge.rewardGems} Gems</strong> ·{' '}
                <strong className="text-amber-700 dark:text-amber-300">+{activeChallenge.rewardCoins}c</strong> ·{' '}
                <strong className="text-[var(--accent)]">+{activeChallenge.rewardVouchers}V</strong>
              </div>

              <button
                type="button"
                disabled={isJudging}
                onClick={handleEnterDuel}
                className="btn-boutique-ink px-4 py-2.5 text-xs"
              >
                {isJudging ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Judging...</span>
                  </>
                ) : (
                  <>
                    <Swords className="h-4 w-4 text-amber-400" />
                    <span>Enter Duel</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {duelOutcome && (
            <section className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-gradient-to-b from-[#171220] to-[#231932] p-4 text-white shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <span
                    className={`rounded px-2.5 py-0.5 font-display text-xs font-bold uppercase ${
                      duelOutcome.won ? 'bg-emerald-400 text-[#130E1A]' : 'bg-violet-500 text-white'
                    }`}
                  >
                    {duelOutcome.won ? '★ Victory' : 'Close Finish'}
                  </span>
                  <h3 className="font-display mt-1 text-lg font-bold text-amber-200">
                    {duelOutcome.review.reviewHeadline}
                  </h3>
                </div>

                <div className="flex items-center gap-4 text-center">
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-slate-400">You</span>
                    <span className="font-mono-num text-2xl font-black text-emerald-400">
                      {duelOutcome.playerScore}
                    </span>
                  </div>
                  <span className="font-display text-sm font-bold text-amber-300">VS</span>
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-slate-400">
                      {duelOutcome.challenge.rivalName}
                    </span>
                    <span className="font-mono-num text-2xl font-black text-violet-400">
                      {duelOutcome.rivalScore}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                <div className="rounded-xl border border-white/15 bg-white/5 p-3.5">
                  <p className="text-xs leading-relaxed text-slate-100">
                    &ldquo;{duelOutcome.review.magazineReview}&rdquo;
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-bold">
                    <span className="rounded bg-purple-600/40 px-2 py-0.5 text-purple-200">
                      +{duelOutcome.gemsEarned} Gems
                    </span>
                    <span className="rounded bg-amber-600/40 px-2 py-0.5 text-amber-200">
                      +{duelOutcome.coinsEarned}c
                    </span>
                    <span className="rounded bg-violet-600/40 px-2 py-0.5 text-violet-200">
                      +{duelOutcome.vouchersEarned}V
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-white/15 bg-white/5 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                    {duelOutcome.challenge.rivalName}’s Look
                  </p>
                  <div className="mt-2 grid grid-cols-5 gap-1.5">
                    {duelOutcome.rivalItems.map((rit) => (
                      <div
                        key={rit.catalogId}
                        className="flex flex-col items-center rounded-lg border border-white/10 bg-black/30 p-1"
                        title={rit.name}
                      >
                        <ItemIllustration item={rit} size={42} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {duelOutcome.won && (
                <div className="rounded-2xl border border-amber-400/50 bg-black/35 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-amber-300" />
                      <h4 className="font-display text-sm font-bold text-amber-200">
                        Magazine Cover Press
                      </h4>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-white/10 p-0.5">
                      {(['VOGUE-RISE', 'PIXEL CHIC'] as const).map((mast) => (
                        <button
                          key={mast}
                          type="button"
                          onClick={() => setCoverMasthead(mast)}
                          className={`rounded px-2.5 py-1 text-[10px] font-bold ${
                            coverMasthead === mast ? 'bg-amber-400 text-[#130E1A]' : 'text-white/75'
                          }`}
                        >
                          {mast}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={coverSavedToast}
                      onClick={handleSaveCover}
                      className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-[#130E1A] disabled:opacity-60"
                    >
                      {coverSavedToast ? <Check className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                      <span>{coverSavedToast ? 'Saved ✓' : 'Save Cover'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleDownloadCoverPng({
                          masthead: coverMasthead,
                          headline: duelOutcome.review.coverHeadline,
                          subHeadline: duelOutcome.review.coverSubHeadline,
                          issueLabel: `ISSUE #${String(magazineCovers.length + 1).padStart(2, '0')}`,
                          score: duelOutcome.playerScore,
                          imageDataUrl: duelOutcome.snapshotUrl ?? '',
                        })
                      }
                      className="flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20"
                    >
                      <Download className="h-4 w-4" />
                      <span>Download PNG</span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {magazineCovers.length > 0 && (
            <section className="cartoon-card p-4">
              <h3 className="font-display text-sm font-bold text-[var(--text-ink)]">
                Saved Covers ({magazineCovers.length})
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {magazineCovers.map((cov) => (
                  <div
                    key={cov.id}
                    className="flex flex-col items-center justify-between rounded-xl border border-amber-500/50 bg-[#191324] p-2.5 text-center text-white"
                  >
                    <span className="font-serif text-xs font-bold tracking-widest text-amber-200">
                      {cov.masthead}
                    </span>
                    {cov.imageDataUrl && (
                      <img
                        src={cov.imageDataUrl}
                        alt={cov.headline}
                        className="my-1.5 h-24 w-auto object-contain"
                      />
                    )}
                    <p className="line-clamp-2 text-[10px] font-bold leading-tight text-white">
                      {cov.headline}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleDownloadCoverPng(cov)}
                      className="mt-1.5 w-full rounded bg-white/10 py-1 text-[9px] font-bold text-amber-200 hover:bg-white/20"
                    >
                      PNG
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUBTAB 2: STYLIST COMMISSIONS                                        */}
      {/* ==================================================================== */}
      {subTab === 'commissions' && (
        <section className="cartoon-card space-y-4 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <CharacterPortrait
                character={
                  activeCommission.clientName.includes('Celeste')
                    ? 'celeste'
                    : activeCommission.clientName.includes('Dante')
                      ? 'quirk'
                      : activeCommission.clientName.includes('Pippa')
                        ? 'pip'
                        : 'baronessVinyl'
                }
                size={52}
                mood={commissionEval.stars >= 2 ? 'excited' : 'neutral'}
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg font-bold text-[var(--text-ink)]">
                    {activeCommission.clientName}
                  </h3>
                  <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-ink)]">
                    {activeCommission.clientRole}
                  </span>
                </div>
                <p className="mt-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-2 text-xs italic text-[var(--text-ink)]">
                  &ldquo;{activeCommission.requestQuote}&rdquo;
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-soft)] px-3 py-2 text-right">
              <span className="font-mono-num text-xs font-bold text-[var(--text-ink)]">
                +{activeCommission.rewardCoins}c · +{activeCommission.rewardVouchers}V
              </span>
              <span className="mt-0.5 flex items-center justify-end gap-1 text-[10px] font-bold text-[var(--accent-ink)]">
                <Sparkles className="h-3 w-3" />
                3★ Style Bonus
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {commissionEval.checks.map((chk) => (
              <div
                key={chk.id}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold ${
                  chk.passed
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-[var(--success)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--text-muted)]'
                }`}
              >
                {chk.passed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{chk.label}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
            <div className="flex items-center gap-1">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`h-4 w-4 ${
                    n <= commissionEval.stars ? 'fill-amber-400 text-amber-400' : 'text-[var(--border-strong)]'
                  }`}
                />
              ))}
              <span className="ml-1 font-mono-num text-xs font-bold text-[var(--text-ink)]">
                {commissionEval.stars}/3
              </span>
            </div>

            <button
              type="button"
              disabled={isSubmittingCommission}
              onClick={handleSubmitCommission}
              className="btn-boutique-primary px-4 py-2 text-xs"
            >
              {isSubmittingCommission ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Reviewing...</span>
                </>
              ) : (
                <>
                  <UserCheck className="h-4 w-4" />
                  <span>Submit Look</span>
                </>
              )}
            </button>
          </div>

          {commissionFeedback && (
            <div className="rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)] p-3 text-xs text-[var(--text-ink)]">
              <p className="font-bold">
                {'★'.repeat(commissionFeedback.stars)} (+{commissionFeedback.coinsEarned}c
                {commissionFeedback.vouchersEarned > 0 ? `, +${commissionFeedback.vouchersEarned}V` : ''})
              </p>
              <p className="mt-1 italic">&ldquo;{commissionFeedback.clientQuote}&rdquo;</p>
            </div>
          )}
        </section>
      )}

      {/* ==================================================================== */}
      {/* SUBTAB 3: BRAND VIP                                                  */}
      {/* ==================================================================== */}
      {subTab === 'brands' && (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {FASHION_BRANDS.map((brand) => {
            const aff = computeBrandAffinity(brand, discoveredIds, equipped, inventory);
            return (
              <section key={brand.id} className="cartoon-card flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold" style={{ color: brand.accentColor }}>
                        {brand.name}
                      </h3>
                      {showDetailText && (
                        <p className="text-[11px] text-[var(--text-muted)]">{brand.tagline}</p>
                      )}
                    </div>
                    <span
                      className="rounded-lg px-2.5 py-1 font-mono-num text-xs font-bold text-white"
                      style={{ backgroundColor: brand.accentColor }}
                    >
                      VIP Lv.{aff.level}
                    </span>
                  </div>

                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(8, Math.round(aff.progress * 100))}%`,
                        backgroundColor: brand.accentColor,
                      }}
                    />
                  </div>

                  <div className="mt-3 space-y-1.5">
                    {brand.vipRewards.map((rew) => {
                      const unlocked = aff.level >= rew.level;
                      const claimed = claimedBrandVipIds.includes(rew.rewardId);
                      return (
                        <div
                          key={rew.rewardId}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <span className="block text-[10px] font-bold uppercase text-[var(--text-muted)]">
                              Lv.{rew.level}
                            </span>
                            <span className="block truncate text-xs font-bold text-[var(--text-ink)]">
                              {rew.label}
                            </span>
                          </div>
                          {claimed ? (
                            <span className="shrink-0 rounded-lg bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-[var(--success)]">
                              Claimed ✓
                            </span>
                          ) : unlocked ? (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playReveal('rare');
                                onClaimBrandVip(rew.rewardId, rew.kind, rew.value);
                              }}
                              className="btn-boutique-ink shrink-0 px-2.5 py-1 text-[10px]"
                            >
                              Claim
                            </button>
                          ) : (
                            <span className="shrink-0 text-[10px] font-semibold text-[var(--text-muted)]">
                              Locked
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUBTAB 4: DAILY CHECK-IN & ACHIEVEMENTS                              */}
      {/* ==================================================================== */}
      {subTab === 'daily' && (
        <div className="space-y-4">
          <section className="cartoon-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
                7-Day Check-In
              </h3>
              <button
                type="button"
                disabled={alreadyCheckedInToday}
                onClick={() => {
                  soundEngine.playReveal(nextClaimDayIndex === 6 ? 'mythic' : 'rare');
                  onClaimDailyStamp(nextClaimDayIndex);
                }}
                className="btn-boutique-primary px-3.5 py-1.5 text-xs"
              >
                {alreadyCheckedInToday ? 'Checked In ✓' : `Claim Day ${nextClaimDayIndex + 1}`}
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {DAILY_STAMP_REWARDS.map((rew, idx) => {
                const stamped =
                  idx < dailyCheckInDay % 7 || (dailyCheckInDay >= 7 && idx < 7 && alreadyCheckedInToday);
                const isToday = !alreadyCheckedInToday && idx === nextClaimDayIndex;
                return (
                  <div
                    key={rew.day}
                    className={`flex flex-col justify-between rounded-xl border p-2.5 text-center ${
                      isToday
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : stamped
                          ? 'border-emerald-500/35 bg-emerald-500/10'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-panel)]'
                    }`}
                  >
                    <span className="font-mono-num text-[10px] font-bold text-[var(--text-muted)]">
                      Day {rew.day}
                    </span>
                    <p className="font-display mt-1 text-[11px] font-bold leading-tight text-[var(--text-ink)]">
                      {rew.title}
                    </p>
                    <span className="mt-1 text-[9px] font-bold text-[var(--accent)]">
                      {stamped ? '✓' : isToday ? 'Ready' : rew.subtitle}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="cartoon-card p-4">
            <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
              Trophies ({claimedAchievementIds.length}/{ACHIEVEMENT_TROPHIES.length})
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ACHIEVEMENT_TROPHIES.map((ach) => {
                const prog = ach.getProgress({
                  discoveredCount: discoveredIds.length,
                  boxesOpened: stats.boxesOpened,
                  fleaAndVipDeals: stats.fleaAndVipDeals,
                  duelsWon: stats.duelsWon,
                  cabinetDisplayedCount: stats.cabinetDisplayedCount,
                  coversSaved: magazineCovers.length,
                });
                const done = prog >= ach.target;
                const claimed = claimedAchievementIds.includes(ach.id);
                const pct = Math.min(100, Math.round((prog / ach.target) * 100));

                return (
                  <div
                    key={ach.id}
                    className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[var(--text-ink)]">
                          <Award className="h-4 w-4" style={{ color: ach.accentColor }} />
                          {ach.title}
                        </span>
                        <span className="font-mono-num text-xs font-bold text-[var(--text-muted)]">
                          {Math.min(prog, ach.target)}/{ach.target}
                        </span>
                      </div>
                      {showDetailText && (
                        <p className="mt-1 text-xs text-[var(--text-muted)]">{ach.description}</p>
                      )}
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: ach.accentColor }}
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-mono-num text-[11px] font-bold text-[var(--text-muted)]">
                        <span className="flex items-center gap-0.5 text-[var(--gold)]">
                          <Coins className="h-3 w-3" />+{ach.rewardCoins}c
                        </span>
                        <span className="flex items-center gap-0.5 text-purple-600 dark:text-purple-300">
                          <Gem className="h-3 w-3" />+{ach.rewardGems}
                        </span>
                        <span className="flex items-center gap-0.5 text-[var(--accent-ink)]">
                          <Ticket className="h-3 w-3" />+{ach.rewardVouchers}
                        </span>
                      </span>

                      {claimed ? (
                        <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-[var(--success)]">
                          Claimed ✓
                        </span>
                      ) : done ? (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playReveal('rare');
                            onClaimAchievement(ach.id);
                          }}
                          className="btn-boutique-ink px-3 py-1 text-[11px]"
                        >
                          Claim
                        </button>
                      ) : (
                        <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                          In Progress
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
